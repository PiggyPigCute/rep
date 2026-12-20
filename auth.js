const crypto = require('crypto');
const express = require('express');
const fs = require('fs');
const path = require('path');

const dataDir = path.join(__dirname, 'data');
const hashPath = path.join(dataDir, 'password-hash');
const secretPath = path.join(dataDir, 'session-secret');
const loginPage = fs.readFileSync(path.join(__dirname, 'views', 'login.html'), 'utf8');

const COOKIE = 'rep_session';
const SESSION_MS = 30 * 24 * 60 * 60 * 1000; // 30 jours
const MAX_ATTEMPTS = 6;
const WINDOW_MS = 15 * 60 * 1000;

fs.mkdirSync(dataDir, { recursive: true });
if (!fs.existsSync(secretPath)) {
  fs.writeFileSync(secretPath, crypto.randomBytes(32).toString('hex'), { mode: 0o600 });
}
const secret = fs.readFileSync(secretPath, 'utf8').trim();

function readHash() {
  try {
    return fs.readFileSync(hashPath, 'utf8').trim() || null;
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
}

function safeEqual(a, b) {
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function checkPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  return safeEqual(crypto.scryptSync(password, salt, 64), Buffer.from(hash, 'hex'));
}

function sign(expires, stored) {
  return crypto.createHmac('sha256', secret).update(`${expires}|${stored}`).digest('hex');
}

// cookie = "dateExpiration.signature"
function isLoggedIn(req) {
  const match = (req.headers.cookie || '').match(/(?:^|;\s*)rep_session=(\d+)\.([0-9a-f]{64})(?:;|$)/);
  const stored = readHash();
  if (!match || !stored || Number(match[1]) < Date.now()) return false;
  return safeEqual(Buffer.from(match[2]), Buffer.from(sign(match[1], stored)));
}

const attempts = new Map();

function isBlocked(ip) {
  const entry = attempts.get(ip);
  if (entry && Date.now() - entry.since > WINDOW_MS) attempts.delete(ip);
  return (attempts.get(ip)?.count || 0) >= MAX_ATTEMPTS;
}

function recordFailure(ip) {
  const entry = attempts.get(ip) || { count: 0, since: Date.now() };
  entry.count++;
  attempts.set(ip, entry);
}

function sendLogin(res, status = 200, error = '') {
  res.status(status).type('html').send(loginPage.replace('{{erreur}}', error));
}

const router = express.Router();

router.get('/login', (req, res) => {
  if (isLoggedIn(req)) return res.redirect('/');
  sendLogin(res);
});

router.post('/login', express.urlencoded({ extended: false }), (req, res) => {
  if (isBlocked(req.ip)) return sendLogin(res, 429, 'Trop de tentatives, réessaie dans 15 minutes');

  const stored = readHash();
  if (!stored) return sendLogin(res, 503, 'Aucun mot de passe défini sur le serveur');

  const { password } = req.body;
  if (typeof password !== 'string' || !checkPassword(password, stored)) {
    recordFailure(req.ip);
    return sendLogin(res, 401, 'Mot de passe incorrect');
  }

  attempts.delete(req.ip);
  const expires = Date.now() + SESSION_MS;
  res.cookie(COOKIE, `${expires}.${sign(expires, stored)}`, {
    httpOnly: true, // illisible depuis le JavaScript de la page
    sameSite: 'lax', // pas envoyé avec les POST/DELETE venant d'autres sites
    secure: req.secure, // https uniquement, sauf en test local en http
    maxAge: SESSION_MS,
  });
  res.redirect('/');
});

router.post('/logout', (req, res) => {
  res.clearCookie(COOKIE);
  res.redirect('/login');
});

router.use((req, res, next) => {
  if (isLoggedIn(req)) return next();
  if (req.path.startsWith('/api/')) return res.status(401).json({ error: 'Non connecté' });
  res.redirect('/login');
});

module.exports = router;

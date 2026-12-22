const express = require('express');
const fs = require('fs');
const path = require('path');
const db = require('./db');
const auth = require('./auth');

const app = express();

// nginx tourne sur la même machine : on lui fait confiance pour l'IP et le https
app.set('trust proxy', 'loopback');

app.use(auth); // doit rester avant tout ce qui est à protéger
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const iconsDir = path.join(__dirname, 'public', 'icons');
fs.mkdirSync(iconsDir, { recursive: true });

app.use('/icons', express.static(iconsDir, {
  setHeaders: (res) => res.set('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; img-src data:"),
}));


const listGens = db.prepare('SELECT * FROM gens ORDER BY pseudo ASC');
const listGensSearch = db.prepare('SELECT * FROM gens WHERE pseudo LIKE @q OR prenom LIKE @q OR nom LIKE @q OR discord LIKE @q ORDER BY id DESC');
const getQqun = db.prepare('SELECT * FROM gens WHERE id = ?');
const insertQqun = db.prepare('INSERT INTO gens (pseudo, prenom, nom, tel, mail, discord, insta, anniv, ville, travail, plus) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
const deleteQqun = db.prepare('DELETE FROM gens WHERE id = ?');
const listTags = db.prepare('SELECT * FROM tags ORDER BY niveau ASC');
const listTagsSearch = db.prepare('SELECT * FROM tags WHERE code LIKE @r OR nom LIKE @r ORDER BY CASE WHEN code = @q OR nom = @q THEN 0 ELSE 1 END, niveau ASC, id ASC');
const getTag = db.prepare('SELECT * FROM tags WHERE id = ?');
const getTagByCode = db.prepare('SELECT id FROM tags WHERE code = ?');
const insertTag = db.prepare('INSERT INTO tags (code, nom, niveau) VALUES (?, ?, ?)');
const deleteTag = db.prepare('DELETE FROM tags WHERE id = ?');
const listLiensGensTags = db.prepare('SELECT * FROM liens_gens_tags ORDER BY id ASC');
const listTagsOfQqun = db.prepare('SELECT * FROM liens_gens_tags WHERE qqun_id = ?');
const listGensOfTag = db.prepare('SELECT * FROM liens_gens_tags WHERE tag_id = ?');
const deleteLiensOfQqun = db.prepare('DELETE * FROM liens_gens_tags WHERE qqun_id = ?');
const deleteLiensOfTag = db.prepare('DELETE * FROM liens_gens_tags WHERE tag_id = ?');
const insertLienQqunTag = db.prepare('INSERT INTO liens_gens_tags (qqun_id, tag_id) VALUES (?, ?)');

app.get('/api/gens', (req, res) => {
  const search = req.query.search;
  if (!search) {
    res.json(listGens.all());
  } else {
    res.json(listGensSearch.all({ q: `%${search}%` }));
  }
});

app.post('/api/gens', (req, res) => {
  const { pseudo, prenom = null, nom = null, tel = null, mail = null, discord = null, insta = null, anniv = null, ville = null, travail = null, plus = null } = req.body;
  if (
       typeof pseudo !== 'string'
    || !pseudo.trim()
    || typeof prenom  !== 'string' && prenom  !== null
    || typeof nom     !== 'string' && nom     !== null
    || typeof tel     !== 'string' && tel     !== null
    || typeof mail    !== 'string' && mail    !== null
    || typeof discord !== 'string' && discord !== null
    || typeof insta   !== 'string' && insta   !== null
    || typeof anniv   !== 'string' && anniv   !== null
    || typeof ville   !== 'string' && ville   !== null
    || typeof travail !== 'string' && travail !== null
    || typeof plus    !== 'string' && plus    !== null
  ) {
    return res.status(400).json({ error: 'Pseudo manquant, ou un des champs non string' });
  }
  const result = insertQqun.run(pseudo.trim(), prenom?.trim() || null, nom?.trim() || null, tel?.trim() || null, mail?.trim() || null, discord?.trim() || null, insta?.trim() || null, anniv?.trim() || null, ville?.trim() || null, travail?.trim() || null, plus?.trim() || null);
  res.status(201).json(getQqun.get(result.lastInsertRowid));
});

app.delete('/api/gens/:id', (req, res) => {
  const result = deleteQqun.run(req.params.id);
  if (result.changes === 0) return res.status(404).json({ error: 'J\'connais pas' });
  deleteLiensOfQqun.run(req.params.id);
  res.status(204).end();
});

app.get('/api/tags', (req, res) => {
  const search = req.query.search;
  if (search) {
    res.json(listTags.all())
  } else {
    res.json(listTagsSearch.all({ q: search, r: `%${search}%` }));
  }
});

const CODE_RE = /^[a-z0-9_-]{1,32}$/;

const createTag = db.transaction((code, nom, niveau, icone) => {
  const result = insertTag.run(code, nom, niveau);
  fs.writeFileSync(path.join(iconsDir, `${code}.svg`), icone);
  return result.lastInsertRowid;
});

app.post('/api/tags', (req, res) => {
  const { nom, niveau, icone } = req.body;
  const code = typeof req.body.code === 'string' ? req.body.code.trim().toLowerCase() : '';

  if (!CODE_RE.test(code)) {
    return res.status(400).json({ error: 'Code invalide : doit satisfaire [a-z0-9_-]{1,32}' });
  }
  if (nom != null && typeof nom !== 'string') {
    return res.status(400).json({ error: 'Nom invalide' });
  }
  if (!/^-?\d+$/.test(String(niveau ?? '').trim()) || !Number.isSafeInteger(Number(niveau))) {
    return res.status(400).json({ error: 'Le niveau doit être un entier' });
  }
  if (typeof icone !== 'string' || !/<svg[\s>]/i.test(icone)) {
    return res.status(400).json({ error: 'L\'icône doit être un fichier SVG' });
  }
  if (getTagByCode.get(code)) {
    return res.status(409).json({ error: `Le code « ${code} » est déjà utilisé` });
  }

  const id = createTag(code, nom?.trim() || code, Number(niveau), icone);
  res.status(201).json(getTag.get(id));
});

app.delete('/api/tags/:id', (req, res) => {
  const result = deleteTag.run(req.params.id);
  if (result.changes === 0) return res.status(404).json({ error: 'J\'connais pas ce tag' });
  deleteLiensOfTag.run(req.params.id);
  res.status(204).end();
});

app.get('/api/liens-gens-tags', (req, res) => {
  const qqun_id = req.query.qqun_id;
  const tag_id = req.query.tag_id;
  if (qqun_id) {
    res.json(listTagsOfQqun.all(qqun_id))
  } else {
    if (tag_id) {
      res.json(listGensOfTag.all(tag_id))
    } else {
      res.json(listLiensGensTags.all());
    }
  }
});

app.post('/api/liens-gens-tags', (req, res) => {
  const { qqun_id, tag_id } = req.body;
  insertLienQqunTag.run(qqun_id, tag_id);
  res.status(201).json(getQqun.get(result.lastInsertRowid));
});


const PORT = process.env.PORT || 3011;
app.listen(PORT, () => {
  console.log(`rep lancé sur http://localhost:${PORT}`);
});

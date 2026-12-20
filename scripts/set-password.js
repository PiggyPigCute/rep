// Set password (node scrips/set-password.js and it'll ask in the terminal)
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const readline = require('readline');

const dataDir = path.join(__dirname, '..', 'data');
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

rl.question('Nouveau mot de passe : ', (password) => {
  rl.close();
  if (!password) {
    console.error('Mot de passe vide');
    process.exitCode = 1;
    return;
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(path.join(dataDir, 'password-hash'), `${salt}:${hash}\n`, { mode: 0o600 });
  console.log('mdp modifié');
});

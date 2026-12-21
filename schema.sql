
CREATE TABLE IF NOT EXISTS gens (
  id INTEGER PRIMARY KEY,
  pseudo TEXT NOT NULL,
  prenom TEXT,
  nom TEXT,
  tel TEXT,
  mail TEXT,
  discord TEXT,
  insta TEXT,
  anniv TEXT,
  ville TEXT,
  travail TEXT,
  plus TEXT
);

CREATE TABLE IF NOT EXISTS tags (
  id INTEGER PRIMARY KEY,
  code TEXT NOT NULL,
  nom TEXT,
  niveau INTEGER NOT NULL,
  icone TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS liens_gens_tags (
  qqun_id INTEGER REFERENCES gens(id),
  tag_id INTEGER REFERENCES tags(id),
  PRIMARY KEY (qqun_id, tag_id)
);

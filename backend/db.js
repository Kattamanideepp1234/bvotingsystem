import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

const dataDir = path.join(process.cwd(), 'data');
const dbPath = path.join(dataDir, 'voting.db');

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const db = new Database(dbPath);
db.pragma('foreign_keys = ON');
db.pragma('journal_mode = MEMORY');

const seedCandidates = [
  {
    name: 'Rahul Gandhi',
    party: 'Indian National Congress',
    photoUrl:
      'https://tse4.mm.bing.net/th/id/OIP.9iHTFkpFjUtv6HprebtXIgHaGV?rs=1&pid=ImgDetMain&o=7&rm=3',
  },
  {
    name: 'Narendra Modi',
    party: 'Bharatiya Janata Party',
    photoUrl:
      'https://s7d1.scene7.com/is/image/wbcollab/India_PM_Narendra_Modi-2?qlt=90&fmt=webp&resMode=sharp2',
  },
  {
    name: 'Pawan Kalyan',
    party: 'Jana Sena Party',
    photoUrl:
      'https://wallpapers.com/images/hd/janasena-party-kalyan-art-black-background-ph5xbhyxl5xvutlq.jpg',
  },
  {
    name: 'K. Chandrashekar Rao',
    party: 'Bharat Rashtra Samithi',
    photoUrl:
      'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEhx4FsxRod40uQCmlbFXWiJbYY2zw6bzpUWIZXr0JcDTX9mY0FjXzs451pcr7hgewavwxzsVLkLd6Gjy3cnDsxdUnZkeI3X79XTvn8NP5fQfzoLU2sp7mRBcVq3a6OIQ_lCEJz9JibfGZIdH-GDwLsWyh9pmVKQlRNiaaJrpbA9km7a0weDFdIIdPqmzw/s1500/KCR%20SIR%20HD%20PHOTOS%2020.png',
  },
];

const seedVoters = [
  { voterId: '001', password: 'pass123', name: 'Aarav Sharma' },
  { voterId: '002', password: 'pass456', name: 'Diya Reddy' },
  { voterId: '003', password: 'pass789', name: 'Karthik Rao' },
];

export function initializeDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS voters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      voter_id TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      name TEXT NOT NULL,
      has_voted INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS candidates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      party TEXT NOT NULL,
      photo_url TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      voter_id INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      FOREIGN KEY (voter_id) REFERENCES voters(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS vote_blocks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      block_index INTEGER NOT NULL UNIQUE,
      voter_id INTEGER NOT NULL UNIQUE,
      candidate_id INTEGER NOT NULL,
      previous_hash TEXT NOT NULL,
      block_hash TEXT NOT NULL UNIQUE,
      payload_hash TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (voter_id) REFERENCES voters(id) ON DELETE CASCADE,
      FOREIGN KEY (candidate_id) REFERENCES candidates(id) ON DELETE CASCADE
    );
  `);

  const candidateCount = db
    .prepare('SELECT COUNT(*) AS count FROM candidates')
    .get().count;

  if (candidateCount === 0) {
    const insertCandidate = db.prepare(
      'INSERT INTO candidates (name, party, photo_url) VALUES (?, ?, ?)'
    );

    const insertManyCandidates = db.transaction((rows) => {
      for (const row of rows) {
        insertCandidate.run(row.name, row.party, row.photoUrl);
      }
    });

    insertManyCandidates(seedCandidates);
  }

  const voterCount = db.prepare('SELECT COUNT(*) AS count FROM voters').get().count;

  if (voterCount === 0) {
    const insertVoter = db.prepare(
      'INSERT INTO voters (voter_id, password, name) VALUES (?, ?, ?)'
    );

    const insertManyVoters = db.transaction((rows) => {
      for (const row of rows) {
        insertVoter.run(row.voterId, row.password, row.name);
      }
    });

    insertManyVoters(seedVoters);
  }
}

export function getDb() {
  return db;
}

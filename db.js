import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, chmodSync } from 'node:fs';
import { join } from 'node:path';
import { DEFAULT_TEMPLATES } from './templates.js';

export function openDb(dir) {
  let file = ':memory:';
  if (dir !== ':memory:') { mkdirSync(dir, { recursive: true, mode: 0o700 }); file = join(dir, 'rh.sqlite'); }
  const db = new DatabaseSync(file);
  if (file !== ':memory:') chmodSync(file, 0o600);
  db.exec(`
  PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
  CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, pass TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS vacancies(id INTEGER PRIMARY KEY, title TEXT NOT NULL, department TEXT NOT NULL DEFAULT '', quantity INTEGER NOT NULL DEFAULT 1,
    contract_type TEXT NOT NULL DEFAULT 'CLT', priority TEXT NOT NULL DEFAULT 'Média', reason TEXT NOT NULL DEFAULT 'Aumento de quadro', salary REAL,
    opened_at TEXT NOT NULL, deadline TEXT, status TEXT NOT NULL DEFAULT 'Aberta', notes TEXT NOT NULL DEFAULT '');
  CREATE TABLE IF NOT EXISTS templates(id INTEGER PRIMARY KEY, name TEXT NOT NULL, contract_type TEXT NOT NULL, body TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS employees(id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', birth_date TEXT,
    cpf TEXT NOT NULL DEFAULT '', department TEXT NOT NULL DEFAULT '', role TEXT NOT NULL DEFAULT '', contract_type TEXT NOT NULL DEFAULT 'CLT', salary REAL,
    hired_at TEXT, status TEXT NOT NULL DEFAULT 'Ativo', left_at TEXT, data TEXT NOT NULL DEFAULT '{}');
  CREATE UNIQUE INDEX IF NOT EXISTS employees_cpf ON employees(cpf) WHERE cpf<>'' AND status='Ativo';
  CREATE TABLE IF NOT EXISTS admissions(id INTEGER PRIMARY KEY, token TEXT NOT NULL UNIQUE, origin TEXT NOT NULL, status TEXT NOT NULL, name TEXT NOT NULL,
    email TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', job TEXT NOT NULL, data TEXT NOT NULL DEFAULT '{}', template_id INTEGER REFERENCES templates(id),
    vacancy_id INTEGER REFERENCES vacancies(id), contract TEXT, contract_hash TEXT, missing TEXT NOT NULL DEFAULT '[]', submitted_at TEXT, signature TEXT,
    expires_at TEXT NOT NULL, created_at TEXT NOT NULL, finished_at TEXT, employee_id INTEGER REFERENCES employees(id));
  CREATE TABLE IF NOT EXISTS announcements(id INTEGER PRIMARY KEY, title TEXT NOT NULL, body TEXT NOT NULL, audience TEXT NOT NULL, author TEXT NOT NULL, created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS recipients(id INTEGER PRIMARY KEY, announcement_id INTEGER NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
    employee_id INTEGER NOT NULL REFERENCES employees(id), token TEXT NOT NULL UNIQUE, email_status TEXT NOT NULL DEFAULT 'pendente', read_at TEXT, confirmed_at TEXT);
  `);
  if (!db.prepare('SELECT 1 FROM settings WHERE key=?').get('seeded')) {
    const ins = db.prepare('INSERT INTO templates(name,contract_type,body) VALUES(?,?,?)');
    for (const t of DEFAULT_TEMPLATES) ins.run(t.name, t.contract_type, t.body);
    db.prepare("INSERT INTO settings VALUES('seeded','1')").run();
  }
  return db;
}

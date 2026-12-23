import http from 'node:http';
import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import nodemailer from 'nodemailer';
import { openDb } from './db.js';
import {
  CONTRACT_TYPES, MASKS, addDays, cleanPerson, contractVars, esc, fillTemplate, fmtDate, nextAnnual,
  parseMoney, daysBetween, renderText, sameName, today, unknownVars, validCNPJ, validCPF, validDate,
} from './public/shared.js';

const ROOT = dirname(fileURLToPath(import.meta.url));
const kdf = promisify(scrypt);
const sha = s => createHash('sha256').update(s).digest('hex');
const newToken = () => randomBytes(24).toString('base64url');
const now = () => new Date().toISOString();

class Fail extends Error { constructor(status, message, fields) { super(message); this.status = status; this.fields = fields; } }
const bad = (m, f) => new Fail(400, m, f);

async function hashPass(p) { const s = randomBytes(16); return s.toString('hex') + ':' + (await kdf(p, s, 64)).toString('hex'); }
async function checkPass(p, h) { const [s, k] = h.split(':'); return timingSafeEqual(await kdf(p, Buffer.from(s, 'hex'), 64), Buffer.from(k, 'hex')); }

const str = (v, max = 200) => String(v ?? '').trim().slice(0, max);
const need = (v, label, max) => { const s = str(v, max); if (!s) throw bad(`Preencha: ${label}`); return s; };
const oneOf = (v, list, label) => { if (!list.includes(v)) throw bad(`Valor inválido: ${label}`); return v; };
const dateOr = (v, label, required) => { if (!v) { if (required) throw bad(`Preencha: ${label}`); return null; } if (!validDate(v)) throw bad(`Data inválida: ${label}`); return v; };
const intIn = (v, a, b, label) => { const n = Number(v); if (!Number.isInteger(n) || n < a || n > b) throw bad(`${label}: informe um número de ${a} a ${b}`); return n; };
const moneyOr = (v, label) => { if (v === '' || v == null) return null; const n = parseMoney(v); if (n === null) throw bad(`Valor inválido: ${label}`); return n; };
const emailOr = v => { const s = str(v).toLowerCase(); if (s && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) throw bad(`E-mail inválido: ${s}`); return s; };

export function createApp({ dataDir = './data', baseUrl = '', trustProxy = false, smtp = null, setupCode = randomBytes(6).toString('hex') } = {}) {
  const db = openDb(dataDir);
  const q = {
    all: (s, ...p) => db.prepare(s).all(...p), get: (s, ...p) => db.prepare(s).get(...p), run: (s, ...p) => db.prepare(s).run(...p),
  };
  const tx = fn => { db.exec('BEGIN IMMEDIATE'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };
  baseUrl = baseUrl.replace(/\/+$/, '');
  const mailer = smtp?.host ? nodemailer.createTransport({ host: smtp.host, port: +smtp.port || 587, secure: +smtp.port === 465, auth: smtp.user ? { user: smtp.user, pass: smtp.pass } : undefined }) : null;
  const hasUsers = () => !!q.get('SELECT 1 FROM users LIMIT 1');
  const company = () => JSON.parse(q.get("SELECT value FROM settings WHERE key='company'")?.value || '{}');
  const linkBase = req => baseUrl || `http://${req.headers.host}`;

  /* ----- limite de tentativas ----- */
  const hits = new Map();
  const attempts = (key, max) => {
    const t = Date.now();
    if (hits.size > 5000) for (const [k, v] of hits) if (v.until < t) hits.delete(k);
    let h = hits.get(key);
    if (!h || h.until < t) hits.set(key, h = { n: 0, until: t + 15 * 60e3 });
    if (++h.n > max) throw new Fail(429, 'Muitas tentativas. Aguarde 15 minutos e tente de novo.');
  };
  const ipOf = req => (trustProxy && String(req.headers['x-forwarded-for'] || '').split(',').pop().trim()) || req.socket.remoteAddress;

  /* ----- sessão ----- */
  const cookie = (v, age) => `rh=${v}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${age}${baseUrl.startsWith('https') ? '; Secure' : ''}`;
  const rawSession = req => /(?:^|;\s*)rh=([\w-]+)/.exec(req.headers.cookie || '')?.[1];
  const userOf = req => {
    const s = rawSession(req);
    return s ? q.get('SELECT u.id,u.name,u.email FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.hash=? AND s.expires>?', sha(s), Date.now()) : null;
  };
  const startSession = (res, id) => {
    const t = newToken();
    q.run('DELETE FROM sessions WHERE expires<?', Date.now());
    q.run('INSERT INTO sessions VALUES(?,?,?)', sha(t), id, Date.now() + 7 * 864e5);
    res.setHeader('Set-Cookie', cookie(t, 7 * 86400));
  };
  const createUser = async b => {
    const name = need(b.name, 'nome'), email = emailOr(need(b.email, 'e-mail'));
    if (String(b.password ?? '').length < 10) throw bad('A senha precisa ter pelo menos 10 caracteres');
    const pass = await hashPass(String(b.password));
    if (q.get('SELECT 1 FROM users WHERE email=?', email)) throw bad('Já existe um usuário com esse e-mail');
    return { name, email, pass };
  };
  const insertUser = u => Number(q.run('INSERT INTO users(name,email,pass) VALUES(?,?,?)', u.name, u.email, u.pass).lastInsertRowid);
  const dummyPass = hashPass('x');

  /* ----- vagas ----- */
  const VAC = `SELECT v.*, (SELECT count(*) FROM admissions a WHERE a.vacancy_id=v.id AND a.status='efetivado') filled,
    (SELECT count(*) FROM admissions a WHERE a.vacancy_id=v.id AND a.status NOT IN('efetivado','cancelado')) in_progress FROM vacancies v`;
  const vacancies = () => q.all(VAC + ' ORDER BY v.opened_at DESC, v.id DESC').map(v => ({
    ...v, remaining: v.status === 'Aberta' || v.status === 'Pausada' ? Math.max(0, v.quantity - v.filled) : 0,
    days_open: Math.max(0, daysBetween(v.opened_at, today())), overdue: v.status === 'Aberta' && !!v.deadline && v.deadline < today(),
  }));
  const vacancyInput = b => [need(b.title, 'cargo'), str(b.department), intIn(b.quantity, 1, 999, 'Quantidade'), oneOf(b.contract_type, CONTRACT_TYPES, 'vínculo'),
    oneOf(b.priority, ['Alta', 'Média', 'Baixa'], 'prioridade'), oneOf(b.reason, ['Aumento de quadro', 'Substituição', 'Temporária'], 'motivo'), moneyOr(b.salary, 'salário'),
    dateOr(b.opened_at, 'data de abertura', true), dateOr(b.deadline, 'prazo'), oneOf(b.status, ['Aberta', 'Pausada', 'Preenchida', 'Cancelada'], 'situação'), str(b.notes, 2000)];

  /* ----- colaboradores ----- */
  const empOut = e => ({ ...e, data: JSON.parse(e.data) });
  function employeeInput(b, prev = {}) {
    const contract_type = oneOf(b.contract_type || 'CLT', CONTRACT_TYPES, 'vínculo');
    const { data, errors } = cleanPerson(b.data, contract_type, { minimal: true, needCpf: false });
    if (Object.keys(errors).length) throw bad('Confira os campos destacados', errors);
    const status = oneOf(b.status || 'Ativo', ['Ativo', 'Desligado'], 'situação');
    return { name: data.nome, email: data.email.toLowerCase(), phone: data.telefone, birth_date: data.nascimento || null, cpf: data.cpf, department: str(b.department), role: str(b.role),
      contract_type, salary: moneyOr(b.salary, 'salário'), hired_at: dateOr(b.hired_at, 'admissão'), status,
      left_at: status === 'Desligado' ? dateOr(b.left_at, 'desligamento') || today() : null, data: JSON.stringify({ ...prev, ...data }) };
  }
  const cpfFree = (cpf, id = 0) => { if (cpf && q.get("SELECT 1 FROM employees WHERE cpf=? AND status='Ativo' AND id<>?", cpf, id)) throw new Fail(409, 'Já existe um colaborador ativo com esse CPF', { cpf: 'CPF já cadastrado' }); };
  function saveEmployee(e, id) {
    if (e.status === 'Ativo') cpfFree(e.cpf, id);
    const k = Object.keys(e);
    if (id) { q.run(`UPDATE employees SET ${k.map(x => x + '=?').join(',')} WHERE id=?`, ...Object.values(e), id); return id; }
    return Number(q.run(`INSERT INTO employees(${k}) VALUES(${k.map(() => '?')})`, ...Object.values(e)).lastInsertRowid);
  }

  /* ----- admissões ----- */
  const admOut = a => ({ ...a, job: JSON.parse(a.job), data: JSON.parse(a.data), missing: JSON.parse(a.missing), signature: a.signature && JSON.parse(a.signature),
    expired: a.expires_at < now() && ['aguardando_dados', 'aguardando_assinatura'].includes(a.status) });
  const getAdm = id => { const a = q.get('SELECT * FROM admissions WHERE id=?', id); if (!a) throw new Fail(404, 'Contratação não encontrada'); return admOut(a); };
  function jobInput(b) {
    const template = q.get('SELECT * FROM templates WHERE id=?', Number(b.template_id) || 0);
    if (!template) throw bad('Escolha um modelo de contrato');
    const vacancy = b.vacancy_id ? q.get('SELECT id FROM vacancies WHERE id=?', Number(b.vacancy_id)) : null;
    if (b.vacancy_id && !vacancy) throw bad('Vaga não encontrada');
    const usesTrial = /\{\{\s*(dias|fim)_experiencia\s*\}\}/.test(template.body);
    const job = { role: need(b.role, 'cargo'), department: str(b.department), salary: moneyOr(b.salary, 'salário'), start_date: dateOr(b.start_date, 'data de início', true),
      contract_type: template.contract_type, workload: str(b.workload, 300), workplace: str(b.workplace, 300), trial_days: usesTrial ? intIn(b.trial_days, 1, 90, 'Dias de experiência') : null };
    return { job, template_id: template.id, vacancy_id: vacancy?.id ?? null };
  }
  function buildContract(id) {
    const a = getAdm(id), t = q.get('SELECT body FROM templates WHERE id=?', a.template_id);
    const { text, missing } = fillTemplate(t.body, contractVars(a.data, a.job, company()));
    q.run("UPDATE admissions SET contract=?,contract_hash=?,missing=?,signature=NULL,status='aguardando_assinatura' WHERE id=?", text, sha(text), JSON.stringify(missing), id);
  }
  const setPerson = (id, d) => q.run('UPDATE admissions SET data=?,name=?,email=?,phone=?,submitted_at=? WHERE id=?', JSON.stringify(d), d.nome, d.email, d.telefone, now(), id);
  const personOrFail = (input, type, opt) => { const { data, errors } = cleanPerson(input, type, opt); if (Object.keys(errors).length) throw bad('Confira os campos destacados', errors); return data; };
  const expiry = d => new Date(Date.now() + intIn(d ?? 7, 1, 60, 'Validade do link') * 864e5).toISOString();
  const publicAdm = tk => {
    const r = q.get('SELECT * FROM admissions WHERE token=?', tk);
    if (!r || r.status === 'cancelado') throw new Fail(404, 'Este link não é válido. Peça um novo ao RH.');
    const a = admOut(r);
    if (a.expired) throw new Fail(410, 'Este link expirou. Peça um novo ao RH.');
    // Depois de assinado, o link só mostra o contrato até a validade original.
    if (a.expires_at < now()) throw new Fail(410, 'Este link expirou.');
    return a;
  };
  const pubOut = a => ({ company: company().razao || '', status: a.status, name: a.name, job: a.job, contract: a.contract, contract_hash: a.contract_hash,
    data: ['aguardando_dados', 'aguardando_assinatura'].includes(a.status) ? { nome: a.name, email: a.email, telefone: a.phone, ...a.data } : {},
    signature: a.signature && { name: a.signature.name, at: a.signature.at } });

  /* ----- e-mail ----- */
  const mail = (to, subject, html) => mailer.sendMail({ from: smtp.from || smtp.user, to, subject, html });
  const mailBox = (inner, link, label) => `<div style="font:16px/1.5 Arial,sans-serif;color:#1b2a30;max-width:560px">${inner}<p><a href="${esc(link)}" style="background:#0f4c5c;color:#fff;padding:12px 18px;text-decoration:none;border-radius:6px;display:inline-block">${label}</a></p></div>`;
  const sending = new Set();
  async function sendAnnouncement(id, base) {
    if (!mailer || sending.has(id)) return;
    sending.add(id);
    try {
      const an = q.get('SELECT * FROM announcements WHERE id=?', id);
      for (const r of q.all("SELECT r.*,e.email FROM recipients r JOIN employees e ON e.id=r.employee_id WHERE announcement_id=? AND email_status<>'enviado' AND e.email<>''", id)) {
        let st = 'enviado';
        try { await mail(r.email, an.title, mailBox(`<h2>${esc(an.title)}</h2>${renderText(an.body)}`, `${base}/comunicado/${r.token}`, 'Confirmar leitura')); }
        catch (e) { st = 'erro'; console.error('Falha ao enviar e-mail:', e.code || e.message); }
        q.run('UPDATE recipients SET email_status=? WHERE id=?', st, r.id);
      }
    } finally { sending.delete(id); }
  }

  const csv = (head, rows) => '\ufeff' + [head, ...rows].map(r => r.map(v => {
    let s = String(v ?? ''); if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return `"${s.replace(/"/g, '""')}"`;
  }).join(';')).join('\r\n');
  const file = (name, type, body) => ({ __file: true, name, type, body });
  const dec = n => n == null ? '' : n.toFixed(2).replace('.', ',');

  /* ----- rotas ----- */
  const routes = [];
  const on = (method, path, fn, open = false) => routes.push({ method, open, fn, re: new RegExp('^/api' + path.replace(/:id/g, '(\\d+)').replace(/:token/g, '([\\w-]{20,64})') + '$') });

  on('GET', '/me', ({ req }) => ({ user: userOf(req) || null, needsSetup: !hasUsers(), company: userOf(req) ? company() : {}, mail: !!mailer, linkBase: baseUrl }), true);
  on('POST', '/setup', async ({ req, res, b }) => {
    attempts('setup' + ipOf(req), 20);
    if (hasUsers()) throw new Fail(403, 'O sistema já foi configurado');
    if (str(b.code) !== setupCode) throw bad('Código de instalação incorreto. Ele aparece no terminal onde o sistema foi iniciado.');
    const u = await createUser(b);
    if (hasUsers()) throw new Fail(403, 'O sistema já foi configurado');
    startSession(res, insertUser(u)); return { ok: true };
  }, true);
  on('POST', '/login', async ({ req, res, b }) => {
    const email = str(b.email).toLowerCase();
    attempts('ip' + ipOf(req), 30); attempts('login' + ipOf(req) + email, 8);
    const u = q.get('SELECT * FROM users WHERE email=?', email);
    const ok = await checkPass(String(b.password ?? ''), u?.pass || await dummyPass);
    if (!u || !ok) throw new Fail(401, 'E-mail ou senha incorretos');
    hits.delete('login' + ipOf(req) + email);
    startSession(res, u.id); return { ok: true };
  }, true);
  on('POST', '/logout', ({ req, res }) => { const s = rawSession(req); if (s) q.run('DELETE FROM sessions WHERE hash=?', sha(s)); res.setHeader('Set-Cookie', cookie('', 0)); return { ok: true }; }, true);

  on('GET', '/users', () => q.all('SELECT id,name,email FROM users ORDER BY name'));
  on('POST', '/users', async ({ b }) => ({ id: insertUser(await createUser(b)) }));
  on('DELETE', '/users/:id', ({ p, user }) => { if (+p[0] === user.id) throw bad('Você não pode remover o próprio acesso'); q.run('DELETE FROM users WHERE id=?', p[0]); return { ok: true }; });
  on('POST', '/password', async ({ req, res, b, user }) => {
    attempts('pass' + user.id, 10);
    if (!await checkPass(String(b.current ?? ''), q.get('SELECT pass FROM users WHERE id=?', user.id).pass)) throw bad('A senha atual está incorreta');
    if (String(b.password ?? '').length < 10) throw bad('A senha precisa ter pelo menos 10 caracteres');
    const h = await hashPass(String(b.password));
    q.run('UPDATE users SET pass=? WHERE id=?', h, user.id); q.run('DELETE FROM sessions WHERE user_id=?', user.id); startSession(res, user.id); return { ok: true };
  });
  on('PUT', '/company', ({ b }) => {
    const c = { razao: need(b.razao, 'razão social'), cnpj: MASKS.cnpj(b.cnpj), endereco: str(b.endereco, 300), cidade: str(b.cidade), representante: str(b.representante), representante_cpf: MASKS.cpf(b.representante_cpf) };
    if (c.cnpj && !validCNPJ(c.cnpj)) throw bad('CNPJ inválido');
    if (c.representante_cpf && !validCPF(c.representante_cpf)) throw bad('CPF do representante inválido');
    q.run("INSERT INTO settings VALUES('company',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", JSON.stringify(c)); return c;
  });

  on('GET', '/vacancies', vacancies);
  on('POST', '/vacancies', ({ b }) => ({ id: Number(q.run('INSERT INTO vacancies(title,department,quantity,contract_type,priority,reason,salary,opened_at,deadline,status,notes) VALUES(?,?,?,?,?,?,?,?,?,?,?)', ...vacancyInput(b)).lastInsertRowid) }));
  on('PUT', '/vacancies/:id', ({ b, p }) => { q.run('UPDATE vacancies SET title=?,department=?,quantity=?,contract_type=?,priority=?,reason=?,salary=?,opened_at=?,deadline=?,status=?,notes=? WHERE id=?', ...vacancyInput(b), p[0]); return { ok: true }; });
  on('DELETE', '/vacancies/:id', ({ p }) => { if (q.get('SELECT 1 FROM admissions WHERE vacancy_id=?', p[0])) throw new Fail(409, 'Esta vaga tem contratações ligadas a ela. Mude a situação para Cancelada.'); q.run('DELETE FROM vacancies WHERE id=?', p[0]); return { ok: true }; });
  on('GET', '/vacancies.csv', () => file('relatorio-vagas.csv', 'text/csv; charset=utf-8', csv(['Cargo', 'Departamento', 'Vínculo', 'Prioridade', 'Motivo', 'Situação', 'Quantidade', 'Preenchidas', 'Faltam', 'Em contratação', 'Abertura', 'Prazo', 'Dias em aberto', 'Atrasada', 'Salário'],
    vacancies().map(v => [v.title, v.department, v.contract_type, v.priority, v.reason, v.status, v.quantity, v.filled, v.remaining, v.in_progress, fmtDate(v.opened_at), fmtDate(v.deadline), v.remaining ? v.days_open : '', v.overdue ? 'Sim' : 'Não', dec(v.salary)]))));

  on('GET', '/employees', () => q.all('SELECT * FROM employees ORDER BY name COLLATE NOCASE').map(empOut));
  on('POST', '/employees', ({ b }) => ({ id: saveEmployee(employeeInput(b)) }));
  on('PUT', '/employees/:id', ({ b, p }) => {
    const e = q.get('SELECT data FROM employees WHERE id=?', p[0]); if (!e) throw new Fail(404, 'Colaborador não encontrado');
    saveEmployee(employeeInput(b, JSON.parse(e.data)), +p[0]); return { ok: true };
  });
  on('POST', '/employees/import', ({ b }) => {
    if (!Array.isArray(b.rows) || !b.rows.length || b.rows.length > 5000) throw bad('Envie de 1 a 5000 linhas');
    const errors = []; let ok = 0;
    b.rows.forEach((r, i) => { try { saveEmployee(employeeInput(r)); ok++; } catch (e) { if (!(e instanceof Fail)) throw e; errors.push(`Linha ${i + 2}: ${Object.entries(e.fields || {}).map(([k, v]) => `${k}: ${v}`).join(', ') || e.message}`); } });
    return { ok, errors };
  });
  on('GET', '/employees.csv', () => file('colaboradores.csv', 'text/csv; charset=utf-8', csv(['Nome', 'CPF', 'E-mail', 'Telefone', 'Nascimento', 'Cargo', 'Departamento', 'Vínculo', 'Salário', 'Admissão', 'Situação', 'Desligamento'],
    q.all('SELECT * FROM employees ORDER BY name COLLATE NOCASE').map(e => [e.name, e.cpf, e.email, e.phone, fmtDate(e.birth_date), e.role, e.department, e.contract_type, dec(e.salary), fmtDate(e.hired_at), e.status, fmtDate(e.left_at)]))));
  on('GET', '/birthdays.ics', () => {
    const t = s => s.replace(/[\\;,]/g, c => '\\' + c).replace(/\n/g, ' ');
    const stamp = now().replace(/[-:]|\.\d+/g, '');
    const ev = q.all("SELECT id,name,birth_date FROM employees WHERE status='Ativo' AND birth_date IS NOT NULL").map(e => {
      const d = nextAnnual(e.birth_date).date, c = s => s.replace(/-/g, '');
      const leapDay = e.birth_date.endsWith('02-29');
      return ['BEGIN:VEVENT', `UID:aniversario-${e.id}@gestao-rh`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${c(d)}`, `DTEND;VALUE=DATE:${c(addDays(d, 1))}`,
        leapDay ? 'RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1' : 'RRULE:FREQ=YEARLY', `SUMMARY:Aniversário: ${t(e.name)}`, 'TRANSP:TRANSPARENT', 'END:VEVENT'].join('\r\n');
    });
    return file('aniversarios.ics', 'text/calendar; charset=utf-8', ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Gestao RH//PT-BR', ...ev, 'END:VCALENDAR', ''].join('\r\n'));
  });

  on('GET', '/templates', () => q.all('SELECT * FROM templates ORDER BY name'));
  const tplInput = b => {
    const v = [need(b.name, 'nome do modelo'), oneOf(b.contract_type, CONTRACT_TYPES, 'vínculo'), need(String(b.body ?? '').replace(/\r\n/g, '\n'), 'texto do contrato', 100000)];
    const u = unknownVars(v[2]); if (u.length) throw bad(`Campos que não existem: ${u.map(x => `{{${x}}}`).join(', ')}`);
    return v;
  };
  on('POST', '/templates', ({ b }) => ({ id: Number(q.run('INSERT INTO templates(name,contract_type,body) VALUES(?,?,?)', ...tplInput(b)).lastInsertRowid) }));
  on('PUT', '/templates/:id', ({ b, p }) => { q.run('UPDATE templates SET name=?,contract_type=?,body=? WHERE id=?', ...tplInput(b), p[0]); return { ok: true }; });
  on('DELETE', '/templates/:id', ({ p }) => {
    if (q.get("SELECT 1 FROM admissions WHERE template_id=? AND status NOT IN('efetivado','cancelado')", p[0])) throw new Fail(409, 'Há contratações em andamento usando este modelo');
    tx(() => { q.run('UPDATE admissions SET template_id=NULL WHERE template_id=?', p[0]); q.run('DELETE FROM templates WHERE id=?', p[0]); }); return { ok: true };
  });

  on('GET', '/admissions', () => q.all('SELECT * FROM admissions ORDER BY id DESC').map(admOut).map(({ contract, data, ...a }) => a));
  on('GET', '/admissions/:id', ({ p }) => getAdm(p[0]));
  on('POST', '/admissions', ({ b }) => {
    const j = jobInput(b), manual = oneOf(b.origin, ['link', 'manual'], 'forma') === 'manual';
    const person = manual ? personOrFail(b.data, j.job.contract_type, { minimal: true }) : null;
    const name = manual ? person.nome : need(b.name, 'nome da pessoa'), email = manual ? person.email : emailOr(b.email), phone = manual ? person.telefone : MASKS.phone(b.phone);
    return tx(() => {
      const id = Number(q.run('INSERT INTO admissions(token,origin,status,name,email,phone,job,template_id,vacancy_id,expires_at,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
        newToken(), b.origin, 'aguardando_dados', name, email, phone, JSON.stringify(j.job), j.template_id, j.vacancy_id, expiry(b.days), now()).lastInsertRowid);
      if (manual) { setPerson(id, person); buildContract(id); }
      return { id };
    });
  });
  const open = a => { if (['efetivado', 'cancelado'].includes(a.status)) throw new Fail(409, 'Esta contratação já foi encerrada'); };
  on('PUT', '/admissions/:id', ({ b, p }) => {
    const a = getAdm(p[0]); open(a);
    if (a.status === 'assinado') throw new Fail(409, 'O contrato já foi assinado. Use "Reabrir" antes de alterar.');
    const j = jobInput(b), fill = b.data != null, person = fill ? personOrFail(b.data, j.job.contract_type, { minimal: true }) : null;
    tx(() => {
      q.run('UPDATE admissions SET job=?,template_id=?,vacancy_id=? WHERE id=?', JSON.stringify(j.job), j.template_id, j.vacancy_id, a.id);
      if (fill) setPerson(a.id, person);
      if (fill || a.contract) buildContract(a.id);
    });
    return { ok: true };
  });
  on('POST', '/admissions/:id/renew', ({ b, p }) => { const a = getAdm(p[0]); open(a); q.run('UPDATE admissions SET token=?,expires_at=? WHERE id=?', newToken(), expiry(b.days), a.id); return { ok: true }; });
  on('POST', '/admissions/:id/reopen', ({ p }) => {
    const a = getAdm(p[0]); open(a);
    q.run("UPDATE admissions SET status='aguardando_dados',contract=NULL,contract_hash=NULL,missing='[]',signature=NULL,token=?,expires_at=? WHERE id=?", newToken(), expiry(7), a.id); return { ok: true };
  });
  on('POST', '/admissions/:id/cancel', ({ p }) => { const a = getAdm(p[0]); open(a); q.run("UPDATE admissions SET status='cancelado',finished_at=? WHERE id=?", now(), a.id); return { ok: true }; });
  on('POST', '/admissions/:id/email', async ({ req, p }) => {
    const a = getAdm(p[0]); open(a);
    if (!mailer) throw bad('O envio de e-mail não está configurado');
    if (!a.email) throw bad('Esta contratação não tem e-mail');
    if (a.expired) throw bad('O link expirou. Gere um novo antes de enviar.');
    const c = company().razao || 'nossa empresa';
    try { await mail(a.email, `Sua contratação - ${c}`, mailBox(`<p>Olá, ${esc(a.name.split(' ')[0])}!</p><p>Para seguir com sua contratação em ${esc(c)}, abra o link, preencha seus dados e confira o contrato. O link vale até ${new Date(a.expires_at).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}.</p>`, `${linkBase(req)}/admissao/${a.token}`, 'Abrir minha contratação')); }
    catch (e) { console.error('Falha ao enviar e-mail:', e.code || e.message); throw new Fail(502, 'O servidor de e-mail recusou o envio'); }
    return { ok: true };
  });
  on('POST', '/admissions/:id/finish', ({ b, p }) => {
    const a = getAdm(p[0]); open(a);
    if (a.status === 'aguardando_dados') throw new Fail(409, 'Os dados ainda não foram preenchidos');
    if (a.status !== 'assinado' && b.paper !== true) throw new Fail(409, 'Confirme que o contrato foi assinado em papel');
    return tx(() => {
      const d = a.data, j = a.job;
      const eid = saveEmployee({ name: d.nome, email: (d.email || '').toLowerCase(), phone: d.telefone || '', birth_date: d.nascimento || null, cpf: d.cpf || '', department: j.department, role: j.role, contract_type: j.contract_type,
        salary: j.salary, hired_at: j.start_date, status: 'Ativo', left_at: null, data: JSON.stringify(d) });
      q.run("UPDATE admissions SET status='efetivado',employee_id=?,finished_at=? WHERE id=?", eid, now(), a.id);
      const v = a.vacancy_id && q.get(VAC + ' WHERE v.id=?', a.vacancy_id);
      if (v && v.status === 'Aberta' && v.filled >= v.quantity) q.run("UPDATE vacancies SET status='Preenchida' WHERE id=?", v.id);
      return { employee_id: eid };
    });
  });

  on('GET', '/announcements', () => q.all(`SELECT a.*,count(r.id) total,count(r.read_at) opened,count(r.confirmed_at) confirmed FROM announcements a LEFT JOIN recipients r ON r.announcement_id=a.id GROUP BY a.id ORDER BY a.id DESC`));
  on('GET', '/announcements/:id', ({ p }) => {
    const a = q.get('SELECT * FROM announcements WHERE id=?', p[0]); if (!a) throw new Fail(404, 'Comunicado não encontrado');
    return { ...a, sending: sending.has(a.id), recipients: q.all('SELECT r.*,e.name,e.email,e.phone,e.department FROM recipients r JOIN employees e ON e.id=r.employee_id WHERE r.announcement_id=? ORDER BY e.name COLLATE NOCASE', a.id) };
  });
  on('POST', '/announcements', ({ req, b, user }) => {
    const title = need(b.title, 'título').replace(/\s+/g, ' '), body = need(String(b.body ?? '').replace(/\r\n/g, '\n'), 'mensagem', 20000);
    const act = q.all("SELECT id,department FROM employees WHERE status='Ativo'");
    const deps = Array.isArray(b.departments) ? b.departments.map(String) : [], ids = Array.isArray(b.employees) ? b.employees.map(Number) : [];
    const mode = oneOf(b.mode, ['all', 'departments', 'employees'], 'destinatários');
    const to = act.filter(e => mode === 'all' || (mode === 'departments' ? deps.includes(e.department) : ids.includes(e.id)));
    if (!to.length) throw bad('Nenhum colaborador ativo nessa seleção');
    const id = tx(() => {
      const n = Number(q.run('INSERT INTO announcements(title,body,audience,author,created_at) VALUES(?,?,?,?,?)', title, body, mode === 'all' ? 'Todos' : mode === 'departments' ? deps.join(', ').slice(0, 500) : 'Pessoas escolhidas', user.name, now()).lastInsertRowid);
      for (const e of to) q.run('INSERT INTO recipients(announcement_id,employee_id,token) VALUES(?,?,?)', n, e.id, newToken());
      return n;
    });
    sendAnnouncement(id, linkBase(req)).catch(console.error);
    return { id };
  });
  on('POST', '/announcements/:id/send', ({ req, p }) => { if (!mailer) throw bad('O envio de e-mail não está configurado'); if (!q.get('SELECT 1 FROM announcements WHERE id=?', p[0])) throw new Fail(404, 'Comunicado não encontrado'); sendAnnouncement(+p[0], linkBase(req)).catch(console.error); return { ok: true }; });
  on('DELETE', '/announcements/:id', ({ p }) => { q.run('DELETE FROM announcements WHERE id=?', p[0]); return { ok: true }; });

  /* ----- páginas abertas por link ----- */
  on('GET', '/public/admission/:token', ({ p }) => pubOut(publicAdm(p[0])), true);
  on('POST', '/public/admission/:token', ({ p, b }) => {
    const a = publicAdm(p[0]);
    if (!['aguardando_dados', 'aguardando_assinatura'].includes(a.status)) throw new Fail(409, 'Os dados já foram enviados e o contrato assinado');
    if (b.consent !== true) throw bad('Confirme a ciência sobre o uso dos seus dados');
    const d = personOrFail(b.data, a.job.contract_type);
    tx(() => { setPerson(a.id, d); buildContract(a.id); });
    return pubOut(publicAdm(p[0]));
  }, true);
  on('POST', '/public/admission/:token/sign', ({ req, p, b }) => {
    const a = publicAdm(p[0]);
    if (a.status !== 'aguardando_assinatura') throw new Fail(409, 'Este contrato não está aguardando assinatura');
    if (b.hash !== a.contract_hash) throw new Fail(409, 'O contrato foi atualizado. Recarregue a página e leia a nova versão.');
    if (b.agree !== true) throw bad('Marque que leu e concorda com o contrato');
    if (!sameName(b.name, a.data.nome)) throw bad('Digite seu nome completo igual ao do contrato', { sign_name: 'O nome não confere' });
    q.run("UPDATE admissions SET status='assinado',signature=? WHERE id=?", JSON.stringify({ name: str(b.name), cpf: a.data.cpf, at: now(), ip: ipOf(req), ua: str(req.headers['user-agent'], 300), hash: a.contract_hash }), a.id);
    return pubOut(publicAdm(p[0]));
  }, true);
  const pubAnn = tk => {
    const r = q.get('SELECT r.id rid,r.read_at,r.confirmed_at,a.title,a.body,a.created_at,e.name FROM recipients r JOIN announcements a ON a.id=r.announcement_id JOIN employees e ON e.id=r.employee_id WHERE r.token=?', tk);
    if (!r) throw new Fail(404, 'Este comunicado não está mais disponível'); return r;
  };
  on('GET', '/public/announcement/:token', ({ p }) => { const r = pubAnn(p[0]); if (!r.read_at) q.run('UPDATE recipients SET read_at=? WHERE id=?', now(), r.rid); return { ...r, rid: undefined, company: company().razao || '' }; }, true);
  on('POST', '/public/announcement/:token', ({ p }) => { const r = pubAnn(p[0]); if (!r.confirmed_at) q.run('UPDATE recipients SET confirmed_at=? WHERE id=?', now(), r.rid); return { ok: true }; }, true);

  /* ----- HTTP ----- */
  const TYPES = { '.woff2': 'font/woff2', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
  const STATIC = { '/': 'index.html', '/app.js': 'app.js', '/public.js': 'public.js', '/shared.js': 'shared.js', '/ui.js': 'ui.js', '/icons.js': 'icons.js', '/charts.js': 'charts.js', '/inter.woff2': 'inter.woff2', '/style.css': 'style.css' };
  async function body(req) {
    if (!/^application\/json/i.test(req.headers['content-type'] || '')) throw new Fail(415, 'Formato não aceito');
    const parts = []; let n = 0;
    for await (const c of req) { n += c.length; if (n > 4e6) throw new Fail(413, 'Conteúdo grande demais'); parts.push(c); }
    try { const v = JSON.parse(Buffer.concat(parts).toString() || '{}'); if (v && typeof v === 'object') return v; } catch { /* abaixo */ }
    throw bad('Conteúdo inválido');
  }
  const sameOrigin = req => {
    const o = req.headers.origin; if (!o) return true;
    if (baseUrl && o === new URL(baseUrl).origin) return true;
    try { return new URL(o).host === req.headers.host; } catch { return false; }
  };
  const server = http.createServer(async (req, res) => {
    const H = { 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store',
      'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'" };
    for (const k in H) res.setHeader(k, H[k]);
    const json = (s, o) => { res.writeHead(s, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(o)); };
    try {
      const path = new URL(req.url, 'http://x').pathname;
      if (!path.startsWith('/api/')) {
        if (req.method !== 'GET' && req.method !== 'HEAD') throw new Fail(405, 'Método não aceito');
        const f = /^\/(admissao|comunicado)\/[\w-]+$/.test(path) ? 'public.html' : Object.hasOwn(STATIC, path) ? STATIC[path] : null;
        if (!f) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Página não encontrada'); }
        const c = await readFile(join(ROOT, 'public', f));
        res.writeHead(200, { 'Content-Type': TYPES[extname(f)] }); return res.end(c);
      }
      for (const r of routes) {
        const m = r.method === req.method && r.re.exec(path);
        if (!m) continue;
        const user = r.open ? null : userOf(req);
        if (!r.open && !user) throw new Fail(401, 'Entre novamente para continuar');
        const write = req.method !== 'GET';
        if (write && !sameOrigin(req)) throw new Fail(403, 'Origem não permitida');
        const out = await r.fn({ req, res, user, p: m.slice(1), b: write && req.method !== 'DELETE' ? await body(req) : {} });
        if (out?.__file) { res.writeHead(200, { 'Content-Type': out.type, 'Content-Disposition': `attachment; filename="${out.name}"` }); return res.end(out.body); }
        return json(200, out);
      }
      throw new Fail(404, 'Não encontrado');
    } catch (e) {
      if (!(e instanceof Fail)) console.error(e);
      if (!res.headersSent) json(e.status || 500, { error: e instanceof Fail ? e.message : 'Erro interno. Tente novamente.', fields: e.fields });
      else res.end();
    }
  });
  return { server, db, setupCode, hasUsers };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (existsSync('.env')) process.loadEnvFile('.env');
  const e = process.env, port = +e.PORT || 3000;
  const app = createApp({ dataDir: e.DATA_DIR || './data', baseUrl: e.BASE_URL || '', trustProxy: e.TRUST_PROXY === '1',
    smtp: { host: e.SMTP_HOST, port: e.SMTP_PORT, user: e.SMTP_USER, pass: e.SMTP_PASS, from: e.SMTP_FROM } });
  app.server.listen(port, () => {
    const u = e.BASE_URL || `http://localhost:${port}`;
    console.log(`Gestão de RH no ar: ${u}`);
    if (!app.hasUsers()) console.log(`\nPrimeiro acesso. Abra este endereço para criar seu usuário:\n${u}/#/instalar/${app.setupCode}\n`);
  });
}

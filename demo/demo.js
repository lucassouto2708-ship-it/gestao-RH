// Demonstração: responde às chamadas /api no próprio navegador, com dados fictícios em memória.
import * as S from '../shared.js';
globalThis.DEMO = true;
const T = S.today(), iso = (d, y) => { const x = S.addDays(T, d); return y ? (y + x.slice(4)).replace(/^(\d{4})-02-29$/, '$1-02-28') : x; };
const now = () => new Date().toISOString(), tok = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
const fail = (error, status = 400, fields) => { throw { status, error, fields }; };
let seq = 100; const nid = () => ++seq;
const body = tipo => `# Contrato ${tipo}\n\n**EMPRESA:** {{empresa_razao}}, CNPJ {{empresa_cnpj}}, com sede em {{empresa_endereco}}, representada por {{empresa_representante}}.\n\n**${tipo.includes('serviços') ? 'CONTRATADA:** {{razao_social}}, CNPJ {{cnpj}}, representada por {{nome}}' : 'EMPREGADO(A):** {{nome}}, {{nacionalidade}}, RG {{rg}} {{rg_orgao}}'}, CPF {{cpf}}, residente em {{endereco_completo}}.\n\n## 1. Função\nSerá exercida a função de {{cargo}}, com início em {{data_inicio}}.\n\n${tipo.includes('experiência') ? '## 2. Prazo\nO contrato vigora por {{dias_experiencia}} dias, até {{fim_experiencia}}, e pode ser prorrogado uma vez, limitado o total a 90 dias.' : '## 2. Prazo\nO contrato vigora por prazo indeterminado.'}\n\n## 3. Valor\nO valor mensal é de {{salario}} ({{salario_extenso}}).\n\n## 4. Jornada e local\nJornada: {{jornada}}. Local: {{local_trabalho}}.\n\n{{empresa_cidade}}, {{data_hoje}}.`;
const PERSON = { nome: 'Marina Costa', cpf: '529.982.247-25', nascimento: '1996-08-14', rg: '12.345.678-9', rg_orgao: 'SSP/SP', estado_civil: 'Solteiro(a)', nacionalidade: 'Brasileira', nome_mae: 'Lúcia Costa', email: 'marina@exemplo.com', telefone: '(11) 90000-0000', cep: '01001-000', logradouro: 'Rua Modelo', numero: '120', complemento: 'Apto 31', bairro: 'Centro', cidade: 'São Paulo', uf: 'SP', razao_social: 'Marina Costa Serviços Ltda', cnpj: '11.222.333/0001-81' };

function mkCompany(razao, cnpj, cidade, person, people, vacs) {
  const c = { id: nid(), active: true, company: { razao, cnpj, cidade, endereco: `Av. Principal, 500, Centro, ${cidade}`, representante: person, representante_cpf: '111.444.777-35' }, users: [{ id: nid(), name: person, email: `gestor${seq}@exemplo.com`, role: 'gestor' }], emp: [], vac: [], adm: [], ann: [], off: [], log: [], doc: [] };
  c.tpl = [['CLT com experiência', 'CLT', 'individual de trabalho por experiência'], ['CLT por prazo indeterminado', 'CLT', 'individual de trabalho'], ['Prestação de serviços (PJ)', 'PJ', 'de prestação de serviços']].map(([name, contract_type, t]) => ({ id: nid(), name, contract_type, body: body(t) }));
  c.emp = people.map(([name, department, role, bd, salary], i) => { const birth_date = iso(bd, 1985 + i * 2), email = `pessoa${i + 1}@exemplo.com`, phone = '(11) 90000-0000'; return { id: nid(), name, email, phone, birth_date, cpf: '', department, role, contract_type: 'CLT', salary, hired_at: iso(bd + 11, 2019 + i % 6), status: 'Ativo', left_at: null, data: { nome: name, email, telefone: phone, nascimento: birth_date } }; });
  c.vac = vacs.map(([title, department, quantity, priority, op, dl, salary]) => ({ id: nid(), title, department, quantity, priority, contract_type: 'CLT', reason: 'Aumento de quadro', salary, opened_at: iso(op), deadline: dl == null ? null : iso(dl), status: 'Aberta', notes: '' }));
  return c;
}
// Equipe com entradas e saídas nos últimos anos. [cargo, setor, salário, meses atrás em que entrou, meses atrás em que saiu]
function historico(c, linhas) {
  const N = 'Ana Lima,Bruno Reis,Célia Matos,Davi Porto,Eva Rangel,Flávio Couto,Gil Santana,Helena Braga,Igor Pires,Joana Melo,Kleber Dutra,Lara Pinto,Mário Sales,Nina Barros,Otávio Luz,Paula Neri,Rui Castro,Sara Vidal,Tito Moraes,Úrsula Paz,Vítor Leal,Wanda Cruz,Yara Campos,Zeca Franco'.split(',');
  linhas.forEach(([role, department, salary, entrou, saiu], i) => { const nome = N[i % N.length], hired_at = iso(-entrou * 30 - i % 9), left_at = saiu == null ? null : iso(-saiu * 30 - i % 5), birth_date = iso(38 + i * 13, 1976 + i * 5 % 27), email = `equipe${i + 1}@exemplo.com`, phone = '(11) 90000-0000';
    c.emp.push({ id: nid(), name: nome, email, phone, birth_date, cpf: '', department, role, contract_type: i % 9 === 4 ? 'Aprendiz' : i % 11 === 7 ? 'PJ' : 'CLT', salary, hired_at, status: left_at ? 'Desligado' : 'Ativo', left_at, data: { nome, email, telefone: phone, nascimento: birth_date } }); });
}
const DB = [
  mkCompany('Padaria Trigo Bom Ltda', '11.222.333/0001-81', 'São Paulo/SP', 'Sônia Ribeiro', [['Carla Nunes', 'Atendimento', 'Atendente', 0, 2100], ['Diego Rocha', 'Produção', 'Padeiro', 4, 3200], ['Elisa Prado', 'Produção', 'Confeiteira', 12, 3400], ['Fábio Teles', 'Administrativo', 'Assistente', 90, 2600], ['Gabriela Moura', 'Atendimento', 'Gerente de loja', 200, 4800], ['Hugo Lins', 'Produção', 'Auxiliar', 27, 1950]], [['Padeiro(a)', 'Produção', 2, 'Alta', -40, -3, 3200], ['Atendente', 'Atendimento', 3, 'Média', -12, 30, 2100], ['Assistente financeiro', 'Administrativo', 1, 'Baixa', -5, null, 2800]]),
  mkCompany('Clínica Vida Leve S/S', '12.ABC.345/01DE-35', 'Campinas/SP', 'Paulo Freitas', [['Ivo Martins', 'Recepção', 'Recepcionista', 2, 2300], ['Júlia Porto', 'Enfermagem', 'Enfermeira', 45, 5200], ['Kátia Souza', 'Enfermagem', 'Técnica', 19, 3100]], [['Técnico(a) de enfermagem', 'Enfermagem', 2, 'Alta', -20, 10, 3100]]),
  mkCompany('Transportes Rota Sul Ltda', '11.222.333/0001-81', 'Curitiba/PR', 'Lia Borges', [['Leandro Dias', 'Operação', 'Motorista', 8, 3600], ['Mônica Reis', 'Operação', 'Coordenadora', 120, 5400]], [['Motorista categoria E', 'Operação', 4, 'Alta', -33, 5, 3600]]),
];
let role = 'admin', active = null; // visão escolhida na barra
const MASTER = [{ id: 1, name: 'Você', email: 'voce@exemplo.com', role: 'master' }];
{ const e = DB[0].emp[0]; DB[0].users.push({ id: nid(), name: e.name, email: e.email, role: 'funcionario', employee_id: e.id }); }
const eu = () => DB[0].emp[0]; // quem aparece na visão "Funcionário"
const allUsers = () => [...MASTER.map(u => ({ ...u, company: '' })), ...DB.flatMap(c => c.users.map(u => ({ ...u, company_id: c.id, company: c.company.razao })))];
const senhaOk = p => String(p ?? '').length >= 10 || fail('A senha precisa ter pelo menos 10 caracteres');
function saveUser(b, id) {
  need(b.name, 'nome'); need(b.email, 'e-mail'); if (allUsers().some(u => u.email === b.email && u.id !== id)) fail('Já existe um usuário com esse e-mail');
  if (id === 1 && b.role !== 'master') fail('Você não pode tirar o próprio acesso de master');
  const c = b.role === 'master' ? null : DB.find(x => x.id === +b.company_id) || fail('Escolha a empresa'), employee_id = b.role === 'funcionario' ? (c.emp.find(e => e.id === +b.employee_id) || fail('Escolha o colaborador')).id : null;
  if (employee_id && allUsers().some(u => u.employee_id === employee_id && u.id !== id)) fail('Este colaborador já tem um acesso', 409);
  const old = id && allUsers().find(u => u.id === id), u = { id: id || nid(), name: b.name, email: b.email, role: b.role, employee_id, blocked: old?.blocked || false, must_change: old ? old.must_change : true };
  for (const l of [MASTER, ...DB.map(x => x.users)]) { const i = l.findIndex(x => x.id === id); if (i >= 0) l.splice(i, 1); }
  (c ? c.users : MASTER).push(u);
}
const setUser = (id, o) => { for (const l of [MASTER, ...DB.map(x => x.users)]) { const u = l.find(x => x.id === +id); if (u) return Object.assign(u, o); } fail('Usuário não encontrado', 404); };
const meuCom = id => { const a = DB[0].ann.find(x => x.id === +id), r = a?.recipients.find(x => x.eid === eu().id); return r ? { a, r } : fail('Comunicado não encontrado', 404); };
const cur = () => DB.find(c => c.id === (role !== 'admin' ? DB[0].id : active)) || fail('Abra uma empresa', 409);
const find = (l, id) => l.find(x => x.id === +id) || fail('Não encontrado', 404);
const vacOut = (c, v) => { const on = c.adm.filter(a => a.vacancy_id === v.id), filled = on.filter(a => a.status === 'efetivado').length; return { ...v, filled, in_progress: on.filter(a => !['efetivado', 'cancelado'].includes(a.status)).length, remaining: ['Aberta', 'Pausada'].includes(v.status) ? Math.max(0, v.quantity - filled) : 0, days_open: Math.max(0, S.daysBetween(v.opened_at, T)), overdue: v.status === 'Aberta' && !!v.deadline && v.deadline < T }; };
const num = (v, l) => { if (v == null || v === '') return null; const n = S.parseMoney(v); return n ?? fail(`Valor inválido: ${l}`); };
const need = (v, l) => String(v ?? '').trim() || fail(`Preencha: ${l}`);
const person = (d, type, o) => { const r = S.cleanPerson(d, type, o); if (Object.keys(r.errors).length) fail('Confira os campos destacados', 400, r.errors); return r.data; };
const expires = d => new Date(Date.now() + (+d || 7) * 864e5).toISOString();
function job(c, b) {
  const t = find(c.tpl, b.template_id), trial = /(dias|fim)_experiencia/.test(t.body);
  if (trial && !(+b.trial_days >= 1 && +b.trial_days <= 90)) fail('Dias de experiência: informe um número de 1 a 90');
  return { template_id: t.id, vacancy_id: +b.vacancy_id || null, job: { role: need(b.role, 'cargo'), department: b.department || '', salary: num(b.salary, 'salário'), start_date: need(b.start_date, 'data de início'), contract_type: t.contract_type, workload: b.workload || '', workplace: b.workplace || '', trial_days: trial ? +b.trial_days : null } };
}
function build(c, a, d) { if (d) Object.assign(a, { data: d, name: d.nome, email: d.email, phone: d.telefone }); const r = S.fillTemplate(find(c.tpl, a.template_id).body, S.contractVars(a.data, a.job, c.company)); Object.assign(a, { contract: r.text, missing: r.missing, contract_hash: tok() + tok(), signature: null, status: 'aguardando_assinatura' }); }
function admit(c, b) {
  const j = job(c, b), manual = b.origin === 'manual', d = manual ? person(b.data, j.job.contract_type, { minimal: true }) : null;
  const a = { id: nid(), token: tok(), origin: b.origin, status: 'aguardando_dados', name: manual ? d.nome : need(b.name, 'nome da pessoa'), email: b.email || '', phone: S.MASKS.phone(b.phone), ...j, data: {}, contract: null, missing: [], signature: null, expired: false, expires_at: expires(b.days), employee_id: null };
  c.adm.unshift(a); if (manual) build(c, a, d); return a;
}
function announce(c, b, author) {
  const title = need(b.title, 'título'), text = need(b.body, 'mensagem'), to = c.emp.filter(e => e.status === 'Ativo' && (b.mode === 'all' || (b.mode === 'departments' ? b.departments.includes(e.department) : b.employees.map(Number).includes(e.id))));
  if (!to.length) fail('Nenhum colaborador ativo nessa seleção');
  const a = { id: nid(), title, body: text, author, audience: b.mode === 'all' ? 'Todos' : b.mode === 'departments' ? b.departments.join(', ') : 'Pessoas escolhidas', created_at: now(), recipients: to.map(e => ({ eid: e.id, token: tok(), name: e.name, email: e.email, phone: e.phone, department: e.department, email_status: 'pendente', read_at: null, confirmed_at: null })) };
  c.ann.unshift(a); return a;
}
const saveEmp = (c, b, e) => { const type = b.contract_type || 'CLT', d = person(b.data, type, { minimal: true, needCpf: false }), status = b.status || 'Ativo'; if (status === 'Ativo' && d.cpf && c.emp.some(x => x !== e && x.cpf === d.cpf && x.status === 'Ativo')) fail('Já existe um colaborador ativo com esse CPF', 409, { cpf: 'CPF já cadastrado' }); const n = { name: d.nome, email: d.email, phone: d.telefone, birth_date: d.nascimento || null, cpf: d.cpf, department: b.department || '', role: b.role || '', contract_type: type, salary: num(b.salary, 'salário'), hired_at: b.hired_at || null, status, left_at: status === 'Ativo' ? null : b.left_at || T, trial_days: +b.trial_days || null, trial_extra: e?.trial_extra || null, trial_closed: e?.trial_closed || false, vac_settled: e?.vac_settled ?? (b.hired_at > iso(-365) ? 0 : null), data: { ...e?.data, ...d } }; if (e) Object.assign(e, n); else c.emp.push(e = { id: nid(), ...n }); return e; };
{ const A = ['Atendente', 'Atendimento', 2100], P = ['Padeiro', 'Produção', 3200], X = ['Auxiliar', 'Produção', 1950], F = ['Confeiteira', 'Produção', 3400], D = ['Assistente', 'Administrativo', 2600], E = ['Entregador', 'Logística', 2200], M = ['Estoquista', 'Logística', 2300];
  historico(DB[0], [[...A, 1], [...A, 2], [...P, 3], [...E, 4], [...X, 4], [...A, 5, 1], [...M, 7], [...F, 8], [...A, 9], [...X, 10, 3], [...E, 11], [...P, 14], [...D, 15, 6], [...A, 17, 8], [...X, 19], [...M, 21, 13], [...A, 23], [...P, 26, 15], [...E, 28, 10], [...A, 30], [...X, 33, 20]]);
  historico(DB[1], [['Enfermeira', 'Enfermagem', 5200, 3], ['Técnica', 'Enfermagem', 3100, 7], ['Recepcionista', 'Recepção', 2300, 9, 2], ['Médico', 'Clínico', 12000, 16], ['Técnica', 'Enfermagem', 3100, 20]]);
  historico(DB[2], [['Motorista', 'Operação', 3600, 2], ['Motorista', 'Operação', 3600, 5], ['Mecânico', 'Oficina', 3900, 8], ['Motorista', 'Operação', 3600, 12, 4], ['Ajudante', 'Operação', 2000, 18], ['Motorista', 'Operação', 3600, 25]]);
  DB[0].vac.push({ ...DB[0].vac[1], id: nid(), title: 'Entregador(a)', department: 'Logística', quantity: 1, opened_at: iso(-140), deadline: iso(-100), status: 'Preenchida' }); }
// experiência e férias: alguns casos para mostrar cada aviso
for (const c of DB) c.emp.forEach((e, i) => { const n = e.hired_at <= T ? S.fullYears(e.hired_at) : 0; Object.assign(e, { trial_days: e.contract_type === 'CLT' && e.hired_at > iso(-90) ? 45 : null, trial_extra: null, trial_closed: false, vac_settled: !n ? 0 : i % 9 === 3 ? null : i % 11 === 1 ? n - 1 : n }); if (e.trial_days && e.hired_at < iso(-44)) e.trial_extra = 45; });
Object.assign(DB[0].emp[1], { hired_at: iso(-650), vac_settled: 0 }); Object.assign(DB[0].emp[2], { hired_at: iso(-745), vac_settled: 0 });
const log = (c, entity, op, target, changes = {}, at = now(), user = role === 'admin' ? MASTER[0].name : c.users[0].name) => c.log.push({ id: nid(), at, user_name: user, entity, op, target, changes, company_id: c.id });
const V6 = ['salary', 'role', 'department', 'status', 'hired_at', 'left_at', 'contract_type', 'trial_days', 'trial_extra', 'trial_closed', 'vac_settled', 'title', 'quantity', 'priority', 'deadline', 'blocked', 'active'];
const muda = (a, b) => { const r = {}; for (const k of V6) if (k in b && String(a[k] ?? '') !== String(b[k] ?? '')) r[k] = [a[k] ?? null, b[k]]; for (const k in b.data || {}) if ((a.data?.[k] || '') !== (b.data[k] || '')) r[k] ??= null; return r; };
/** Registra no histórico o que mudou entre antes e depois de uma chamada. */
const foto = () => DB.map(c => JSON.parse(JSON.stringify({ employees: c.emp, vacancies: c.vac, admissions: c.adm, templates: c.tpl, announcements: c.ann.map(a => ({ id: a.id, title: a.title })), profiles: c.users, time_off: c.off, documents: c.doc })));
function registra(antes, quem) { foto().forEach((f, i) => { const c = DB[i]; for (const k in f) { const o = new Map((antes[i]?.[k] || []).map(x => [x.id, x])), nm = x => k === 'documents' ? (find(x.admission_id ? c.adm : c.emp, x.admission_id || x.employee_id)).name : k === 'time_off' ? c.emp.find(e => e.id === x.employee_id).name : x.name || x.title, fer = x => k === 'documents' ? { kind: [null, x.kind] } : k === 'time_off' ? { start_date: [null, x.start_date], days: [null, x.days] } : {};
  for (const x of f[k]) { const p = o.get(x.id); o.delete(x.id); if (!p) log(c, k, 'INSERT', nm(x), fer(x), now(), quem); else { const m = muda(p, x); if (Object.keys(m).length) log(c, k, 'UPDATE', nm(x), m, now(), quem); } } for (const x of o.values()) log(c, k, 'DELETE', nm(x), fer(x), now(), quem); } }); }
{ const c = DB[0], at = (d, h) => iso(d) + `T${h}:00Z`; log(c, 'employees', 'UPDATE', 'Elisa Prado', { salary: [3100, 3400] }, at(-9, '14:12')); log(c, 'employees', 'UPDATE', 'Hugo Lins', { banco: null, conta: null }, at(-6, '18:40')); log(c, 'vacancies', 'UPDATE', 'Atendente', { quantity: [2, 3] }, at(-3, '13:05')); log(c, 'profiles', 'PASSWORD', 'Carla Nunes', {}, at(-2, '12:31'), 'Você'); }
// exemplos já em andamento
for (const c of DB) { const v = c.vac[0]; admit(c, { origin: 'link', name: 'Marina Costa', email: 'marina@exemplo.com', phone: '11900000000', template_id: c.tpl[0].id, vacancy_id: v.id, role: v.title, department: v.department, salary: v.salary, start_date: iso(12), trial_days: 45, workload: 'Segunda a sexta, das 8h às 17h48', workplace: 'Sede da empresa' }); }
{ const c = DB[0], e = eu(), a = admit(c, { origin: 'manual', template_id: c.tpl[1].id, role: e.role, department: e.department, salary: e.salary, start_date: e.hired_at, workload: '44 horas semanais', workplace: 'Loja', data: { ...PERSON, cpf: '111.444.777-35', nome: e.name, email: e.email, nascimento: e.birth_date } }); Object.assign(a, { status: 'efetivado', employee_id: e.id, created_at: e.hired_at + 'T12:00:00Z', signature: { name: e.name, at: e.hired_at + 'T12:00:00Z' } }); e.data = { ...a.data }; e.cpf = a.data.cpf; c.adm.push(c.adm.shift()); }
{ const a = announce(DB[0], { title: 'Novo horário de funcionamento', body: 'Pessoal,\n\nA partir da próxima semana, a loja abre às **6h30**. Confiram a nova escala com a gerência.', mode: 'all' }, 'Sônia Ribeiro'); a.recipients.slice(1, 4).forEach(r => r.read_at = r.confirmed_at = now()); a.recipients[4].read_at = now(); a.recipients[1].reply = 'Combinado, já avisei a equipe da manhã.'; }
{ const a = announce(DB[0], { title: 'Campanha de vacinação', body: 'A equipe de saúde estará na loja na sexta-feira.', mode: 'all' }, 'Sônia Ribeiro'); a.created_at = iso(-75) + 'T12:00:00Z'; a.recipients.forEach(r => r.read_at = r.confirmed_at = a.created_at); DB[0].ann.reverse(); }

const docOut = ({ id, kind, name, mime, size, by_link }) => ({ id, kind, name, mime, size, by_link }), docsDe = (c, a) => c.doc.filter(d => d.admission_id === a.id).map(docOut);
const novoDoc = (c, dono, blob, q, by_link) => { const d = { id: nid(), ...dono, kind: q.get('tipo'), name: q.get('nome'), mime: blob.type, size: blob.size, by_link }; Object.defineProperty(d, 'blob', { value: blob }); c.doc.push(d); return docOut(d); };
{ const c = DB[0], a = c.adm.at(-1); for (const [kind, name, size] of [['identidade', 'RG frente e verso.jpg', 412000], ['residencia', 'Conta de luz.jpg', 288000]]) c.doc.push({ id: nid(), admission_id: a.id, kind, name, mime: 'image/jpeg', size, by_link: true }); }
/** Imagem de exemplo para os documentos que já vêm na demonstração. */
const exemplo = t => new Promise(r => { const c = document.createElement('canvas'); c.width = 900; c.height = 560; const g = c.getContext('2d'); g.fillStyle = '#e8effa'; g.fillRect(0, 0, 900, 560); g.fillStyle = '#1e4e8c'; g.font = '600 44px sans-serif'; g.textAlign = 'center'; g.fillText(t, 450, 260); g.font = '28px sans-serif'; g.fillText('Documento fictício de exemplo', 450, 320); c.toBlob(r, 'image/jpeg'); });
const byToken = (k, t) => { for (const c of DB) { const x = k === 'adm' ? c.adm.find(a => a.token === t) : c.ann.flatMap(a => a.recipients.map(r => ({ a, r }))).find(o => o.r.token === t); if (x) return { c, x }; } fail('Este link não é válido', 404); };
const pubAdm = (c, a) => a.status === 'cancelado' ? fail('Este link não é válido. Peça um novo ao RH.', 404) : { docs: docsDe(c, a), company: c.company.razao, status: a.status, name: a.name, job: a.job, contract: a.contract, contract_hash: a.contract_hash, data: { nome: a.name, email: a.email, telefone: a.phone, ...a.data }, signature: a.signature };
const audit = (l, q) => { const b = (q.get('busca') || '').toLowerCase(), f = l.filter(r => (!q.get('tipo') || r.entity === q.get('tipo')) && (!b || `${r.target} ${r.user_name}`.toLowerCase().includes(b)) && (!q.get('antes') || r.id < +q.get('antes'))).sort((a, b) => b.id - a.id); return { rows: f.slice(0, 50), more: f.length > 50 }; };
const R = [
  ['GET', '/me', () => { const c = role === 'admin' ? DB.find(x => x.id === active) : DB[0]; return { user: role === 'admin' ? MASTER[0] : c.users.find(u => u.role === (role === 'func' ? 'funcionario' : 'gestor')) || { name: eu().name, role: 'funcionario' }, admin: role === 'admin', companyId: c?.id || null, companies: role === 'admin' ? DB.map(x => ({ id: x.id, razao: x.company.razao })) : [], company: c?.company || {}, mail: false, linkBase: 'https://rh.exemplo.com.br' }; }],
  ['GET', '/users', () => allUsers().sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))], ['POST', '/users', b => { senhaOk(b.password); saveUser(b); return {}; }], ['PUT', '/users/:', (b, id) => { saveUser(b, +id); return {}; }],
  ['POST', '/users/:/password', (b, id) => { senhaOk(b.password); setUser(id, { must_change: true }); return {}; }], ['POST', '/users/:/block', (b, id) => { setUser(id, { blocked: b.blocked }); return {}; }],
  ['GET', '/companies/:/employees', (b, id) => find(DB, id).emp.filter(e => e.status === 'Ativo')],
  ['GET', '/portal', () => { const e = eu(), a = DB[0].adm.find(x => x.employee_id === e.id && x.contract); return { employee: e, contract: a ? { text: a.contract, hash: a.contract_hash, signature: a.signature } : null, announcements: DB[0].ann.flatMap(x => x.recipients.filter(r => r.eid === e.id).map(r => ({ id: x.id, title: x.title, created_at: x.created_at, read_at: r.read_at, confirmed_at: r.confirmed_at }))) }; }],
  ['GET', '/portal/announcements/:', (b, id) => { const { a, r } = meuCom(id); r.read_at ??= now(); return { id: a.id, title: a.title, body: a.body, author: a.author, created_at: a.created_at, confirmed_at: r.confirmed_at, reply: r.reply }; }],
  ['POST', '/portal/announcements/:', (b, id) => { const { r } = meuCom(id); r.read_at ??= now(); Object.assign(r, { confirmed_at: now(), reply: b.reply || '' }); return {}; }],
  ['GET', '/companies', () => DB.map(c => ({ id: c.id, active: c.active, razao: c.company.razao, cnpj: c.company.cnpj, employees: c.emp.filter(e => e.status === 'Ativo').length, vacancies: c.vac.reduce((s, v) => s + vacOut(c, v).remaining, 0), admissions: c.adm.filter(a => !['efetivado', 'cancelado'].includes(a.status)).length }))],
  ['POST', '/companies/enter', b => { active = b.id; return {}; }],
  ['PUT', '/companies/:', (b, id) => { find(DB, id).active = b.active; return {}; }],
  ['POST', '/companies', b => { need(b.razao, 'razão social'); if (!S.validCNPJ(b.cnpj)) fail('CNPJ inválido', 400, { cnpj: 'CNPJ inválido' }); need(b.name, 'nome do responsável'); need(b.email, 'e-mail'); if (b.password.length < 10) fail('A senha precisa ter pelo menos 10 caracteres'); const c = mkCompany(b.razao, b.cnpj, '', b.name, [], []); c.company.endereco = ''; c.company.representante_cpf = ''; c.users[0].email = b.email; c.users[0].must_change = true; DB.push(c); return {}; }],
  ['POST', '/password', () => fail('A troca de senha não faz parte da demonstração')],
  ['PUT', '/company', b => { need(b.razao, 'razão social'); if (b.cnpj && !S.validCNPJ(b.cnpj)) fail('CNPJ inválido'); return cur().company = b; }],
  ['GET', '/vacancies', () => { const c = cur(); return c.vac.map(v => vacOut(c, v)); }],
  ['POST', '/vacancies', b => { need(b.title, 'cargo'); cur().vac.unshift({ ...b, id: nid(), quantity: +b.quantity || 1, salary: num(b.salary, 'salário') }); return {}; }],
  ['PUT', '/vacancies/:', (b, id) => { need(b.title, 'cargo'); Object.assign(find(cur().vac, id), b, { quantity: +b.quantity || 1, salary: num(b.salary, 'salário') }); return {}; }],
  ['DELETE', '/vacancies/:', (b, id) => { const c = cur(); if (c.adm.some(a => a.vacancy_id === +id)) fail('Esta vaga tem contratações ligadas a ela. Mude a situação para Cancelada.', 409); c.vac = c.vac.filter(v => v.id !== +id); return {}; }],
  ['GET', '/employees', () => cur().emp.slice().sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))], ['POST', '/employees', b => ({ id: saveEmp(cur(), b).id })], ['PUT', '/employees/:', (b, id) => { const c = cur(); saveEmp(c, b, find(c.emp, id)); return {}; }],
  ['POST', '/employees/import', b => { const c = cur(), errors = []; let ok = 0; b.rows.forEach((r, i) => { try { saveEmp(c, r); ok++; } catch (e) { errors.push(`Linha ${i + 2}: ${Object.values(e.fields || {}).join(', ') || e.error}`); } }); return { ok, errors }; }],
  ['GET', '/time-off', () => cur().off],
  ['PUT', '/employees/:/settled', (b, id) => { find(cur().emp, id).vac_settled = b.settled; return {}; }],
  ['POST', '/employees/:/trial', (b, id) => { const e = find(cur().emp, id); if (b.action === 'close') e.trial_closed = true; else { if (!(+b.days >= 1 && +b.days <= 90 - e.trial_days)) fail(`Dias de prorrogação: informe um número de 1 a ${90 - e.trial_days}`); e.trial_extra = +b.days; } return {}; }],
  ['POST', '/employees/:/time-off', (b, id) => { const c = cur(), e = find(c.emp, id); need(b.start_date, 'início das férias'); const days = +b.days, sold = +b.sold || 0, rest = 30 - c.off.filter(t => t.employee_id === e.id && t.period === b.period).reduce((s, t) => s + t.days + t.sold, 0); if (!(days >= 5 && days <= 30)) fail('Dias de férias: informe um número de 5 a 30'); if (sold > 10) fail('Dias vendidos: informe um número de 0 a 10'); if (days + sold > rest) fail('Confira os campos destacados', 400, { days: `Restam ${rest} dias neste período` }); if (b.start_date < S.addYears(e.hired_at, b.period + 1)) fail('Confira os campos destacados', 400, { start_date: 'Antes de completar um ano deste período' }); c.off.push({ id: nid(), employee_id: e.id, period: b.period, start_date: b.start_date, days, sold, closes: b.closes }); return {}; }],
  ['DELETE', '/time-off/:', (b, id) => { const c = cur(); c.off = c.off.filter(t => t.id !== +id); return {}; }],
  ['GET', '/audit', (b, q) => audit(cur().log, q)], ['GET', '/audit/all', (b, q) => audit(DB.flatMap(c => c.log), q)],
  ['GET', '/templates', () => cur().tpl], ['POST', '/templates', b => { need(b.name, 'nome do modelo'); need(b.body, 'texto do contrato'); cur().tpl.push({ id: nid(), ...b }); return {}; }], ['PUT', '/templates/:', (b, id) => { Object.assign(find(cur().tpl, id), b); return {}; }],
  ['DELETE', '/templates/:', (b, id) => { const c = cur(); if (c.adm.some(a => a.template_id === +id && !['efetivado', 'cancelado'].includes(a.status))) fail('Há contratações em andamento usando este modelo', 409); c.tpl = c.tpl.filter(t => t.id !== +id); return {}; }],
  ['GET', '/admissions', () => cur().adm], ['GET', '/admissions/:', (b, id) => find(cur().adm, id)], ['POST', '/admissions', b => ({ id: admit(cur(), b).id })],
  ['PUT', '/admissions/:', (b, id) => { const c = cur(), a = find(c.adm, id), j = job(c, b), d = b.data ? person(b.data, j.job.contract_type, { minimal: true }) : null; Object.assign(a, j); if (d || a.contract) build(c, a, d); return {}; }],
  ['POST', '/admissions/:/finish', (b, id) => { const c = cur(), a = find(c.adm, id); if (a.status !== 'assinado' && !b.paper) fail('Confirme que o contrato foi assinado em papel', 409); a.employee_id = saveEmp(c, { ...a.job, hired_at: a.job.start_date, data: a.data }).id; a.status = 'efetivado'; const v = c.vac.find(x => x.id === a.vacancy_id); if (v && vacOut(c, v).filled >= v.quantity) v.status = 'Preenchida'; return {}; }],
  ['POST', '/admissions/:/reopen', (b, id) => { Object.assign(find(cur().adm, id), { status: 'aguardando_dados', contract: null, signature: null, missing: [], token: tok(), expires_at: expires() }); return {}; }],
  ['POST', '/admissions/:/cancel', (b, id) => { find(cur().adm, id).status = 'cancelado'; return {}; }],
  ['GET', '/admissions/:/docs', (b, id) => docsDe(cur(), find(cur().adm, id))], ['POST', '/admissions/:/docs', (b, id, q) => novoDoc(cur(), { admission_id: +id }, b, q, false)],
  ['GET', '/employees/:/docs', (b, id) => { const c = cur(), l = c.adm.filter(a => a.employee_id === +id).map(a => a.id); return c.doc.filter(d => d.employee_id === +id || l.includes(d.admission_id)).map(docOut); }], ['POST', '/employees/:/docs', (b, id, q) => novoDoc(cur(), { employee_id: +id }, b, q, false)],
  ['GET', '/docs/:', async (b, id) => { const c = cur(), d = find(c.doc, id); log(c, 'documents', 'READ', find(d.admission_id ? c.adm : c.emp, d.admission_id || d.employee_id).name, { kind: [null, d.kind] }); return d.blob || exemplo(d.name); }], ['DELETE', '/docs/:', (b, id) => { const c = cur(); c.doc = c.doc.filter(d => d.id !== +id); return {}; }],
  ['POST', '/public/admission/:/docs', (b, t, q) => { const { c, x } = byToken('adm', t); return novoDoc(c, { admission_id: x.id }, b, q, true); }], ['DELETE', '/public/admission/:/docs/:', (b, t, id) => { const { c } = byToken('adm', t); c.doc = c.doc.filter(d => d.id !== +id); return {}; }],
  ['GET', '/announcements', () => cur().ann.map(a => ({ ...a, total: a.recipients.length, opened: a.recipients.filter(r => r.read_at).length, confirmed: a.recipients.filter(r => r.confirmed_at).length }))],
  ['GET', '/announcements/:', (b, id) => find(cur().ann, id)], ['POST', '/announcements', b => ({ id: announce(cur(), b, role === 'admin' ? 'Master' : DB[0].users[0].name).id })], ['DELETE', '/announcements/:', (b, id) => { const c = cur(); c.ann = c.ann.filter(a => a.id !== +id); return {}; }],
  ['GET', '/public/admission/:', (b, t) => { const { c, x } = byToken('adm', t); return pubAdm(c, x); }],
  ['POST', '/public/admission/:', (b, t) => { const { c, x } = byToken('adm', t); if (!b.consent) fail('Confirme a ciência sobre o uso dos seus dados'); build(c, x, person(b.data, x.job.contract_type)); return pubAdm(c, x); }],
  ['POST', '/public/admission/:/sign', (b, t) => { const { c, x } = byToken('adm', t); if (!b.agree) fail('Marque que leu e concorda com o contrato'); if (!S.sameName(b.name, x.data.nome)) fail('Digite seu nome completo igual ao do contrato', 400, { sign_name: 'O nome não confere' }); x.signature = { name: b.name, cpf: x.data.cpf, at: now() }; x.status = 'assinado'; return pubAdm(c, x); }],
  ['GET', '/public/announcement/:', (b, t) => { const { c, x: { a, r } } = byToken('ann', t); r.read_at ??= now(); return { company: c.company.razao, title: a.title, body: a.body, created_at: a.created_at, name: r.name, confirmed_at: r.confirmed_at, reply: r.reply }; }],
  ['POST', '/public/announcement/:', (b, t) => { Object.assign(byToken('ann', t).x.r, { confirmed_at: now(), reply: b.reply || '' }); return {}; }],
].map(([m, p, f]) => ({ m, f, re: new RegExp('^/api' + p.replace(/:/g, '([\\w-]+)') + '$') }));
const real = window.fetch.bind(window);
window.fetch = async (u, o = {}) => {
  if (typeof u !== 'string' || !u.startsWith('/api/')) return real(u, o);
  let status = 200, out; const [p, qs] = u.split('?');
  try { const r = R.find(x => x.m === (o.method || 'GET') && x.re.test(p)); if (!r) fail('Isto não faz parte da demonstração', 404); const antes = r.m === 'GET' ? null : foto(); out = await r.f(o.body instanceof Blob ? o.body : o.body ? JSON.parse(o.body) : {}, ...r.re.exec(p).slice(1), new URLSearchParams(qs)); if (antes) registra(antes, p.includes('/public/') ? 'Pessoa do link' : undefined); }
  catch (e) { if (!e.error) console.error(e); status = e.status || 500; out = { error: e.error || 'Erro na demonstração', fields: e.fields }; }
  if (out instanceof Blob) return new Response(out, { headers: { 'Content-Type': out.type } });
  return new Response(JSON.stringify(out), { status, headers: { 'Content-Type': 'application/json' } });
};

const { $, html, toast } = await import('../ui.js'), { mount } = await import('../public.js');
window.print = () => toast('A impressão funciona na versão instalada');
document.addEventListener('click', e => {
  const a = e.target.closest('a[href]'); if (!a) return; const h = a.getAttribute('href');
  if (h.startsWith('mailto:')) { e.preventDefault(); toast('E-mail: ' + h.slice(7)); }
  else if (h.startsWith('https://wa.me/')) { e.preventDefault(); toast('Mensagem que iria pelo WhatsApp: ' + new URL(h).searchParams.get('text')); }
}, true);
const redraw = () => dispatchEvent(new HashChangeEvent('hashchange'));
// O link do candidato ou colaborador abre em uma tela de celular sobre o sistema.
function phone(kind) {
  const [, page, id] = location.hash.split('/'), c = role !== 'admin' ? DB[0] : DB.find(x => x.id === active) || DB[0];
  const open = c.adm.filter(a => a.status !== 'cancelado');
  const token = kind === 'admissao' ? ((page === 'contratacoes' && open.find(a => a.id === +id)) || open.find(a => a.status !== 'efetivado') || open[0])?.token : (c.ann.find(a => page === 'comunicados' && a.id === +id) || c.ann[0])?.recipients.find((r, i, l) => !r.confirmed_at || i === l.length - 1).token;
  if (!token) return toast(kind === 'admissao' ? 'Crie uma contratação primeiro' : 'Crie um comunicado primeiro');
  const d = document.createElement('div'); d.className = 'phone public'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Tela do celular');
  d.innerHTML = String(html`<div class="bar">${kind === 'admissao' ? html`<button class="btn" id="fill">Preencher com exemplo</button>` : ''}<button class="btn pri" id="cl">Voltar ao sistema</button></div><div class="in"><main></main></div>`);
  document.body.append(d); mount($('main', d), kind, token); $('#cl', d).focus();
  $('#cl', d).onclick = () => { d.remove(); redraw(); };
  if ($('#fill', d)) $('#fill', d).onclick = () => { const f = $('form', d); if (!f) return; for (const i of f.elements) { if (i.type === 'checkbox') i.checked = true; else if (i.name === 'sign_name') i.value = c.adm.find(a => a.token === token).data.nome; else if (i.name && !i.value && PERSON[i.name]) i.value = PERSON[i.name]; } $('button.pri:not([type=button])', f).scrollIntoView({ block: 'center' }); };
}
const bar = () => {
  $('#who').innerHTML = String(html`${[['admin', 'Master'], ['client', 'Gestor'], ['func', 'Funcionário']].map(([k, l]) => html`<button data-r="${k}" aria-pressed="${k === role}">${l}</button>`)}<button data-p="admissao">Candidato</button>`);
  document.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { role = b.dataset.r; active = null; bar(); boot(); });
  document.querySelectorAll('[data-p]').forEach(b => b.onclick = () => phone(b.dataset.p));
};
const app = await import('../app.js');
const boot = async () => { await app.refresh(); location.hash = '#/'; redraw(); };
bar();

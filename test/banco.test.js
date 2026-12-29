// Testa o banco e a função de verdade, contra um Supabase local vazio (veja o README).
// Precisa de SB_URL, SB_ANON e SB_SERVICE. NUNCA rode contra o projeto em uso: o teste cria dados.
import test from 'node:test';
import assert from 'node:assert/strict';
const { SB_URL, SB_ANON, SB_SERVICE } = process.env;
if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(SB_URL || '')) throw new Error('Defina SB_URL com um Supabase local');
const person = { nome: 'João da Silva', cpf: '52998224725', nascimento: '1990-02-28', rg: '1', rg_orgao: 'SSP/SP', estado_civil: 'Casado(a)', nacionalidade: 'Brasileira', nome_mae: 'Ana', email: 'joao@exemplo.com', telefone: '11988887777', cep: '01001000', logradouro: 'Rua A', numero: '10', bairro: 'Centro', cidade: 'São Paulo', uf: 'SP' };
const req = async (path, { method = 'GET', body, key = SB_ANON, token, headers } = {}) => {
  const r = await fetch(SB_URL + path, { method, headers: { apikey: key, ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers }, body: body && JSON.stringify(body) });
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; } return { s: r.status, j };
};
const svc = (path, o) => req(path, { ...o, key: SB_SERVICE, token: SB_SERVICE });
const login = async (email, password) => { const r = await req('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } }); return r.j.access_token || null; };
const as = (token, emp) => {
  const f = (m, p, b) => req('/functions/v1/api' + p, { method: m, body: b ?? (m === 'POST' ? {} : undefined), token, headers: emp ? { 'x-empresa': String(emp) } : {} });
  f.ok = async (...a) => { const r = await f(...a); assert.equal(r.s, 200, `${a[0]} ${a[1]}: ${JSON.stringify(r.j)}`); return r.j; };
  f.no = async (s, ...a) => { const r = await f(...a); assert.equal(r.s, s, `${a[0]} ${a[1]}: ${r.s} ${JSON.stringify(r.j)}`); return r.j; };
  return f;
};
const arq = async (path, bytes, { token, method = 'POST', emp } = {}) => { const r = await fetch(SB_URL + '/functions/v1/api' + path, { method, headers: { apikey: SB_ANON, ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(emp ? { 'x-empresa': String(emp) } : {}), ...(bytes ? { 'Content-Type': 'image/jpeg' } : {}) }, body: bytes }); const b = Buffer.from(await r.arrayBuffer()); let j; try { j = JSON.parse(b); } catch { j = null; } return { s: r.status, j, b, t: r.headers.get('content-type') }; };
const anon = as(null), SENHA = 'senha-forte-1', PROV = 'provisoria-1';
const primeiroAcesso = async email => { const t = await login(email, PROV); assert(t); await as(t).no(403, 'GET', '/employees'); assert.equal((await as(t).ok('GET', '/me')).mustChange, true); await as(t).ok('POST', '/password', { password: SENHA }); await as(t).no(401, 'GET', '/me'); return login(email, SENHA); };
const job = (tpl, o) => ({ template_id: tpl, role: 'Analista', department: 'Fiscal', salary: '3.500,00', start_date: '2027-01-04', trial_days: 45, workload: '44h', workplace: 'Sede', ...o });
const vaga = { title: 'Analista', department: 'Fiscal', quantity: 2, contract_type: 'CLT', priority: 'Alta', reason: 'Substituição', salary: '3.500,00', opened_at: '2026-01-01', deadline: '2026-01-10', status: 'Aberta' };
const G = {}; // contas criadas no caminho

test('o primeiro usuário vira master; quem aparece depois não entra', async () => {
  assert.equal((await svc('/auth/v1/admin/users', { method: 'POST', body: { email: 'dono@exemplo.com', password: SENHA, email_confirm: true } })).s, 200);
  const t = await login('dono@exemplo.com', SENHA); G.master = as(t); const me = await G.master.ok('GET', '/me'); G.masterId = me.user.id;
  assert.equal(me.user.role, 'master'); assert.equal(me.admin, true); assert.equal(me.mustChange, false);
  const r = await req('/auth/v1/signup', { method: 'POST', body: { email: 'intruso@exemplo.com', password: SENHA, data: { role: 'master', name: 'x' } } });
  const it = r.j.access_token || await login('intruso@exemplo.com', SENHA);
  if (it) { G.intruso = it; for (const p of ['/me', '/companies', '/users', '/employees', '/portal']) await as(it, 1).no(403, 'GET', p); }
  for (const p of ['/me', '/companies', '/users', '/employees', '/admissions', '/portal']) await anon.no(401, 'GET', p);
  await as(SB_ANON).no(401, 'GET', '/me'); await as('a.b.c').no(401, 'GET', '/me');
  await G.master.no(409, 'GET', '/employees');
});

test('master cria empresas e gestores', async () => {
  const c = (razao, email) => ({ razao, cnpj: '11222333000181', name: 'Gestor ' + razao, email, password: PROV });
  await G.master.no(400, 'POST', '/companies', { ...c('X', 'a@exemplo.com'), cnpj: '1' }); await G.master.no(400, 'POST', '/companies', { ...c('X', 'a@exemplo.com'), password: 'curta' });
  G.A = (await G.master.ok('POST', '/companies', c('Empresa A', 'a@exemplo.com'))).id; G.B = (await G.master.ok('POST', '/companies', c('Empresa B', 'b@exemplo.com'))).id;
  await G.master.no(400, 'POST', '/companies', c('Repetida', 'a@exemplo.com')); assert.equal((await G.master.ok('GET', '/companies')).length, 2, 'empresa sem gestor não pode sobrar');
  G.ta = await primeiroAcesso('a@exemplo.com'); G.tb = await primeiroAcesso('b@exemplo.com'); G.a = as(G.ta); G.b = as(G.tb);
  assert.equal((await G.a.ok('GET', '/me')).company.razao, 'Empresa A'); assert.equal((await G.a.ok('GET', '/me')).companies.length, 0);
  assert.equal((await G.a.ok('GET', '/templates')).length, 3);
  await G.a.ok('PUT', '/company', { razao: 'Empresa A Ltda', cnpj: '11222333000181', cidade: 'São Paulo/SP', endereco: 'Rua B', representante: 'Rita', representante_cpf: '52998224725' });
  assert.equal((await G.b.ok('GET', '/me')).company.razao, 'Empresa B');
});

test('contratação por link, do convite à equipe', async () => {
  const { a } = G; G.vA = (await a.ok('POST', '/vacancies', vaga)).id; G.tA = (await a.ok('GET', '/templates')).find(x => x.name === 'CLT com experiência').id; const j = job(G.tA, { vacancy_id: G.vA });
  const { id } = await a.ok('POST', '/admissions', { ...j, origin: 'link', name: 'João da Silva', days: 7 }); G.admA = id; let x = await a.ok('GET', '/admissions/' + id); const pub = '/public/admission/' + x.token;
  await a.no(409, 'POST', `/admissions/${id}/finish`, { paper: true }); assert((await anon.no(400, 'POST', pub, { data: { ...person, cpf: '1' }, consent: true })).fields.cpf); await anon.no(400, 'POST', pub, { data: person });
  let c = await anon.ok('POST', pub, { data: { ...person, complemento: '# **x** {{salario}}' }, consent: true });
  assert.match(c.contract, /João da Silva/); assert.match(c.contract, /R\$ 3\.500,00 \(três mil e quinhentos reais\)/); assert.match(c.contract, /04\/01\/2027 a 17\/02\/2027/); assert(!c.contract.includes('**x**')); assert.deepEqual((await a.ok('GET', '/admissions/' + id)).missing, []);
  const sign = { name: 'joao da silva', agree: true, hash: c.contract_hash }; await anon.no(400, 'POST', pub + '/sign', { ...sign, name: 'Outro' });
  await a.ok('PUT', '/admissions/' + id, { ...j, salary: '4.000,00' }); await anon.no(409, 'POST', pub + '/sign', sign);
  c = await anon.ok('GET', pub); const S2 = { ...sign, hash: c.contract_hash };
  const par = await Promise.all([1, 2, 3].map(() => anon('POST', pub + '/sign', S2))); assert.equal(par.filter(r => r.s === 200).length, 1, 'assina uma vez só');
  c = await anon.ok('GET', pub); assert.equal(c.status, 'assinado'); assert.deepEqual(c.data, {}); assert.equal(c.signature.ip, undefined); assert((await a.ok('GET', '/admissions/' + id)).signature.ip);
  await anon.no(409, 'POST', pub, { data: person, consent: true }); await a.no(409, 'PUT', '/admissions/' + id, j);
  const fin = await Promise.all([1, 2].map(() => a('POST', `/admissions/${id}/finish`, {}))); assert.equal(fin.filter(r => r.s === 200).length, 1, 'efetiva uma vez só'); G.eA = fin.find(r => r.s === 200).j.employee_id;
  let v = (await a.ok('GET', '/vacancies'))[0]; assert.deepEqual([v.remaining, v.overdue, v.status, v.salary], [1, true, 'Aberta', 3500]);
  // preenchida pelo RH
  const m = await a.ok('POST', '/admissions', { ...j, origin: 'manual', data: { nome: 'Bia Reis', cpf: '11144477735' } }); x = await a.ok('GET', '/admissions/' + m.id); assert.equal(x.status, 'aguardando_assinatura'); assert(x.missing.includes('rg'));
  await a.no(409, 'POST', `/admissions/${m.id}/finish`, {}); await a.ok('POST', `/admissions/${m.id}/finish`, { paper: true }); v = (await a.ok('GET', '/vacancies'))[0]; assert.deepEqual([v.status, v.remaining], ['Preenchida', 0]);
  const d = await a.ok('POST', '/admissions', { ...j, origin: 'manual', data: { nome: 'Bia Reis', cpf: '11144477735' } }); await a.no(409, 'POST', `/admissions/${d.id}/finish`, { paper: true }); assert.equal((await a.ok('GET', '/employees')).length, 2); assert.equal((await a.ok('GET', '/admissions/' + d.id)).status, 'aguardando_assinatura');
  await a.no(409, 'DELETE', '/vacancies/' + G.vA); await a.no(409, 'DELETE', '/templates/' + G.tA);
  // link vencido, renovado e cancelado
  const y = await a.ok('POST', '/admissions', { ...j, origin: 'link', name: 'Caio' }); x = await a.ok('GET', '/admissions/' + y.id); await svc('/rest/v1/admissions?id=eq.' + y.id, { method: 'PATCH', body: { expires_at: '2020-01-01' } });
  await anon.no(410, 'GET', '/public/admission/' + x.token); await a.ok('POST', `/admissions/${y.id}/renew`); await anon.no(404, 'GET', '/public/admission/' + x.token); x = await a.ok('GET', '/admissions/' + y.id); await anon.ok('GET', '/public/admission/' + x.token); await a.ok('POST', `/admissions/${y.id}/cancel`); await anon.no(404, 'GET', '/public/admission/' + x.token);
});

test('comunicados, importação e mais de 1000 pessoas', async () => {
  const { a } = G, n = await a.ok('POST', '/announcements', { title: 'Recesso', body: 'Texto', mode: 'departments', departments: ['Fiscal'] }); G.anA = n.id; const an = await a.ok('GET', '/announcements/' + n.id); assert.equal(an.recipients.length, 2);
  const pt = '/public/announcement/' + an.recipients.find(r => r.name === 'Bia Reis').token; await anon.ok('GET', pt); await anon.ok('POST', pt, { reply: 'Combinado' }); await anon.ok('POST', pt, { reply: 'outra' });
  const [li] = await a.ok('GET', '/announcements'); assert.deepEqual([li.total, li.opened, li.confirmed], [2, 1, 1]); assert.equal((await a.ok('GET', '/announcements/' + n.id)).recipients.find(r => r.name === 'Bia Reis').reply, 'Combinado');
  await a.no(400, 'POST', '/announcements', { title: 'x', body: 'x', mode: 'departments', departments: [] }); assert.equal((await a.ok('GET', '/announcements')).length, 1);
  const im = await a.ok('POST', '/employees/import', { rows: [{ data: { nome: 'Zé Um', nascimento: '2000-02-29' } }, { data: { nome: 'Zé', cpf: '123' } }, { data: { nome: 'Bia outra', cpf: '11144477735' } }] }); assert.equal(im.ok, 1); assert.match(im.errors[0], /Linha 3.*CPF/); assert.match(im.errors[1], /Linha 4.*CPF/);
  await a.no(400, 'POST', '/templates', { name: 'x', contract_type: 'CLT', body: '{{nada}}' });
  assert.equal((await G.b.ok('POST', '/employees/import', { rows: Array.from({ length: 1200 }, (_, i) => ({ role: 'Op', data: { nome: 'Pessoa ' + i } })) })).ok, 1200);
  assert.equal((await G.b.ok('GET', '/employees')).length, 1200); const g = await G.b.ok('POST', '/announcements', { title: 'Geral', body: 'x', mode: 'all' }); assert.equal((await G.b.ok('GET', '/announcements/' + g.id)).recipients.length, 1200);
});

test('um cliente não vê nem altera nada do outro', async () => {
  const { a, b, A, B, ta } = G, aB = as(G.tb, A), tB = (await b.ok('GET', '/templates'))[0].id;
  // o cabeçalho de empresa não vale para gestor
  assert.equal((await aB.ok('GET', '/me')).company.razao, 'Empresa B'); assert(!(await aB.ok('GET', '/employees')).some(e => e.name === 'Bia Reis')); assert.equal((await aB.ok('GET', '/admissions')).length, 0); assert.equal((await aB.ok('GET', '/vacancies')).length, 0);
  for (const [m, p, body] of [['GET', '/admissions/' + G.admA], ['PUT', '/admissions/' + G.admA, job(tB)], ['POST', `/admissions/${G.admA}/reopen`], ['POST', `/admissions/${G.admA}/cancel`], ['POST', `/admissions/${G.admA}/finish`, { paper: true }], ['PUT', '/vacancies/' + G.vA, vaga], ['PUT', '/templates/' + G.tA, { name: 'x', contract_type: 'CLT', body: 'x' }], ['PUT', '/employees/' + G.eA, { data: { nome: 'Invadido' } }], ['GET', '/announcements/' + G.anA]]) await b.no(404, m, p, body);
  for (const p of ['/vacancies/' + G.vA, '/templates/' + G.tA, '/announcements/' + G.anA]) await b('DELETE', p);
  await b.no(400, 'POST', '/admissions', { ...job(G.tA), origin: 'link', name: 'x' }); await b.no(400, 'POST', '/admissions', { ...job(tB, { vacancy_id: G.vA }), origin: 'link', name: 'x' }); await b.no(400, 'POST', '/announcements', { title: 'x', body: 'x', mode: 'employees', employees: [G.eA] });
  assert.equal((await a.ok('GET', '/vacancies')).length, 1); assert.equal((await a.ok('GET', '/announcements')).length, 1); assert((await a.ok('GET', '/employees')).some(e => e.name === 'João da Silva')); assert.equal((await a.ok('GET', '/templates')).length, 3);
  // gestor não administra usuários nem empresas
  for (const [m, p, body] of [['GET', '/users'], ['GET', '/companies'], ['GET', `/companies/${A}/employees`], ['POST', '/users', { name: 'x', email: 'x@exemplo.com', role: 'master', password: PROV }], ['PUT', '/users/' + G.masterId, {}], ['POST', `/users/${G.masterId}/password`, { password: SENHA }], ['POST', `/users/${G.masterId}/block`, { blocked: true }], ['PUT', '/companies/' + B, { active: false }], ['GET', '/portal']]) await a.no(403, m, p, body);
  // direto no banco, sem passar pela função
  for (const t of ['employees', 'admissions', 'vacancies', 'templates', 'announcements', 'recipients', 'vacancy_stats', 'announcement_stats']) {
    const r = await req(`/rest/v1/${t}?select=company_id&limit=1000`, { token: G.tb }); assert.equal(r.s, 200); assert(r.j.every(x => x.company_id === B), t);
    assert.deepEqual((await req(`/rest/v1/${t}?company_id=eq.${B}`, { token: ta })).j, [], t);
    const n = await req('/rest/v1/' + t); assert(n.s >= 400, `${t} aberto sem login`); if (G.intruso) assert.deepEqual((await req('/rest/v1/' + t, { token: G.intruso })).j, []);
  }
  assert.deepEqual((await req('/rest/v1/companies?select=id', { token: ta })).j, [{ id: A }]); assert.equal((await req('/rest/v1/profiles?select=id', { token: ta })).j.length, 1);
  for (const [t, body] of [['profiles', { role: 'master', company_id: null }], ['admissions', { status: 'assinado' }], ['companies', { active: true }], ['employees', { name: 'x' }]]) assert((await req(`/rest/v1/${t}?id=not.is.null`, { method: 'PATCH', token: ta, body })).s >= 400, `gravou em ${t}`);
  for (const [f, body] of [['end_sessions', { p_user: G.masterId }], ['finish_admission', { p_company: A, p_id: 1, p_rev: 0, p_employee: {} }], ['create_announcement', { p_company: A, p_title: 'x', p_body: 'x', p_audience: 'x', p_author: 'x', p_mode: 'all', p_departments: [], p_employees: [] }]]) assert((await req('/rest/v1/rpc/' + f, { method: 'POST', token: ta, body })).s >= 400, `chamou ${f}`);
});

test('master administra usuários, níveis e senhas; funcionário só vê o que é dele', async () => {
  const { master, A, B } = G; assert((await as(await login('dono@exemplo.com', SENHA), A).ok('GET', '/employees')).some(e => e.id === G.eA));
  const f = { name: 'João da Silva', email: 'joao@exemplo.com', role: 'funcionario', company_id: A, employee_id: G.eA, password: PROV };
  await master.no(404, 'POST', '/users', { ...f, company_id: B }); await master.ok('POST', '/users', f); await master.no(409, 'POST', '/users', { ...f, email: 'j2@exemplo.com' }); await master.no(400, 'POST', '/users', { name: 'x', email: 'joao@exemplo.com', role: 'master', password: PROV });
  assert.equal(await login('j2@exemplo.com', PROV), null, 'usuário incompleto não pode sobrar');
  const tj = await primeiroAcesso('joao@exemplo.com'), jo = as(tj, A), p = await jo.ok('GET', '/portal');
  assert.equal(p.employee.name, 'João da Silva'); assert.match(p.contract.text, /João da Silva/); assert.equal(p.contract.signature.ip, undefined); assert.equal(p.announcements.length, 1); assert.equal(p.announcements[0].read_at, null);
  await jo.ok('GET', '/portal/announcements/' + G.anA); await jo.ok('POST', '/portal/announcements/' + G.anA, { reply: 'Ciente' }); assert.equal((await jo.ok('GET', '/portal/announcements/' + G.anA)).reply, 'Ciente'); await jo.no(404, 'GET', '/portal/announcements/' + (await G.b.ok('GET', '/announcements'))[0].id);
  for (const x of ['/employees', '/admissions', '/vacancies', '/templates', '/announcements', '/users', '/companies']) await jo.no(403, 'GET', x); assert.deepEqual((await req('/rest/v1/employees', { token: tj })).j, []); assert.deepEqual((await jo.ok('GET', '/me')).company, { razao: 'Empresa A Ltda' });
  const us = await master.ok('GET', '/users'); assert.equal(us.length, 4); const id = e => us.find(u => u.email === e).id;
  // senha: a antiga e a sessão aberta param de valer
  await master.ok('POST', `/users/${id('joao@exemplo.com')}/password`, { password: PROV }); await jo.no(401, 'GET', '/portal'); assert.equal(await login('joao@exemplo.com', SENHA), null); await as(await login('joao@exemplo.com', PROV)).no(403, 'GET', '/portal');
  const tj2 = await primeiroAcesso('joao@exemplo.com'); await as(tj2).no(400, 'POST', '/password', { current: 'errada-errada', password: 'outra-senha-1' });
  // bloqueio vale na hora, inclusive direto no banco
  await master.ok('POST', `/users/${id('b@exemplo.com')}/block`, { blocked: true }); assert.equal((await G.b('GET', '/employees')).s, 401); assert.deepEqual((await req('/rest/v1/employees', { token: G.tb })).j, []); await as(await login('b@exemplo.com', SENHA)).no(403, 'GET', '/me');
  await master.ok('POST', `/users/${id('b@exemplo.com')}/block`, { blocked: false }); await as(await login('b@exemplo.com', SENHA)).ok('GET', '/me');
  await master.no(400, 'POST', `/users/${G.masterId}/block`, { blocked: true }); await master.no(400, 'PUT', '/users/' + G.masterId, { name: 'x', email: 'dono@exemplo.com', role: 'gestor', company_id: A }); assert((await svc('/rest/v1/profiles?id=eq.' + G.masterId, { method: 'DELETE' })).s >= 400, 'ficou sem master');
  // trocar nível e e-mail
  await master.ok('PUT', '/users/' + id('joao@exemplo.com'), { name: 'João', email: 'joao.novo@exemplo.com', role: 'gestor', company_id: A }); await as(await login('joao.novo@exemplo.com', SENHA)).ok('GET', '/employees'); assert.equal(await login('joao@exemplo.com', SENHA), null);
  await master.ok('PUT', '/users/' + id('joao@exemplo.com'), { ...f, email: 'joao.novo@exemplo.com' });
  // desligado e empresa suspensa perdem o acesso
  const fu = as(await login('joao.novo@exemplo.com', SENHA)); await fu.ok('GET', '/portal'); await G.a.ok('PUT', '/employees/' + G.eA, { status: 'Desligado', data: person }); await fu.no(403, 'GET', '/portal');
  await master.ok('PUT', '/companies/' + A, { active: false }); await G.a.no(403, 'GET', '/employees'); assert.deepEqual((await req('/rest/v1/employees', { token: G.ta })).j, []); await as((await login('dono@exemplo.com', SENHA)), A).ok('GET', '/employees'); await master.ok('PUT', '/companies/' + A, { active: true }); await G.a.ok('GET', '/employees');
});

test('experiência, férias e histórico de ações', async () => {
  G.tb = await login('b@exemplo.com', SENHA); G.b = as(G.tb);
  const { a, b, master, A, B } = G, T = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date()), D = n => new Date(Date.parse(T + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  const emp = async (nome, o, f = a) => { const { id } = await f.ok('POST', '/employees', { role: 'Aux', data: { nome }, ...o }); return id; }, get = async id => (await a.ok('GET', '/employees')).find(e => e.id === id);
  const exp = await emp('Experiência', { hired_at: D(-40), trial_days: 45 }); assert.deepEqual((({ trial_days, vac_settled }) => [trial_days, vac_settled])(await get(exp)), [45, 0]);
  await a.no(400, 'POST', `/employees/${exp}/trial`, { action: 'extend', days: 46 }); await a.ok('POST', `/employees/${exp}/trial`, { action: 'extend', days: 45 }); await a.no(409, 'POST', `/employees/${exp}/trial`, { action: 'extend', days: 1 });
  await a.no(400, 'PUT', '/employees/' + exp, { data: { nome: 'Experiência' }, hired_at: D(-40), trial_days: 60 }); await a.ok('POST', `/employees/${exp}/trial`, { action: 'close' }); await a.no(409, 'POST', `/employees/${exp}/trial`, { action: 'close' });
  const old = await emp('Antigo', { hired_at: D(-800), salary: '2.000,00' }); assert.equal((await get(old)).vac_settled, null); const v = { period: 1, start_date: D(10), days: 20, sold: 10 };
  await a.no(400, 'POST', `/employees/${old}/time-off`, v); await a.no(400, 'PUT', `/employees/${old}/settled`, { settled: 3 }); await a.ok('PUT', `/employees/${old}/settled`, { settled: 1 });
  await a.no(400, 'POST', `/employees/${old}/time-off`, { ...v, period: 0 }); await a.no(400, 'POST', `/employees/${old}/time-off`, { ...v, period: 2 }); await a.no(400, 'POST', `/employees/${old}/time-off`, { ...v, days: 25 });
  const t = await a.ok('POST', `/employees/${old}/time-off`, v); await a.no(400, 'POST', `/employees/${old}/time-off`, { ...v, days: 5, sold: 0 }); assert.equal((await a.ok('GET', '/time-off')).length, 1);
  // o outro cliente não enxerga nem mexe
  assert.equal((await b.ok('GET', '/time-off')).length, 0); await b('DELETE', '/time-off/' + t.id); assert.equal((await a.ok('GET', '/time-off')).length, 1); for (const [p, x] of [['trial', { action: 'close' }], ['time-off', v]]) await b.no(404, 'POST', `/employees/${old}/${p}`, x); await b.no(404, 'PUT', `/employees/${old}/settled`, { settled: 0 });
  await a.ok('PUT', '/employees/' + old, { data: { nome: 'Antigo', cpf: '39053344705', pix: 'segredo-pix' }, hired_at: D(-800), salary: '2.500,00', role: 'Chefe' }); await a.ok('DELETE', '/time-off/' + t.id);
  // histórico
  const H = (await a.ok('GET', '/audit?busca=Antigo')).rows, up = H.find(x => x.entity === 'employees' && x.changes.salary); assert.deepEqual(up.changes.salary, [2000, 2500]); assert.equal(up.user_name, 'Gestor Empresa A'); assert('pix' in up.changes); assert(!JSON.stringify(H).includes('segredo-pix') && !JSON.stringify(H).includes('390.533')); assert(H.some(x => x.op === 'DELETE' && x.entity === 'time_off'));
  const ad = (await a.ok('GET', '/audit?tipo=admissions&busca=' + encodeURIComponent('João'))).rows; assert(ad.some(x => x.changes.status?.[1] === 'assinado' && x.user_name === 'Pessoa do link')); assert(ad.some(x => x.changes.status?.[1] === 'efetivado' && x.user_name === 'Gestor Empresa A'));
  const p1 = await a.ok('GET', '/audit'); if (p1.more) assert((await a.ok('GET', '/audit?antes=' + p1.rows.at(-1).id)).rows.every(x => x.id < p1.rows.at(-1).id)); assert(p1.rows.every(x => x.company_id === A)); assert((await b.ok('GET', '/audit')).rows.every(x => x.company_id === B));
  assert((await b.ok('GET', '/audit')).rows.some(x => x.changes.total === 500), 'importação vira uma linha por lote'); await a.no(403, 'GET', '/audit/all'); await a.ok('GET', '/audit?busca=' + encodeURIComponent('x",company_id.gt.0,(')); 
  const m = as(await login('dono@exemplo.com', SENHA)), all = (await m.ok('GET', '/audit/all?tipo=profiles')).rows; assert(all.some(x => x.op === 'PASSWORD')); assert(all.some(x => x.changes.blocked)); assert(!JSON.stringify(all).includes(SENHA));
  for (const [method, body] of [['PATCH', { target: 'x' }], ['DELETE']]) { assert((await svc('/rest/v1/audit_log?id=gt.0', { method, body })).s >= 400, 'histórico alterável'); assert((await req('/rest/v1/audit_log?id=gt.0', { method, body, token: G.ta })).s >= 400); }
  assert((await req('/rest/v1/audit_log?select=company_id', { token: G.tb })).j.every(x => x.company_id === B)); assert((await req('/rest/v1/rpc/write_audit', { method: 'POST', token: G.ta, body: { p_entity: 'x', p_op: 'x', p_row: {}, p_target: 'x', p_changes: {} } })).s >= 400);
});

test('documentos: envio pelo link, leitura só pelo RH da empresa', async () => {
  const { a, b, ta, tb, A } = G, jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from('foto de teste')]), pdf = Buffer.from('%PDF-1.7 teste');
  const { id } = await a.ok('POST', '/admissions', { ...job((await a.ok('GET', '/templates'))[0].id), origin: 'link', name: 'Duda Documentos' }), adm = await a.ok('GET', '/admissions/' + id), pub = `/public/admission/${adm.token}/docs`, q = (k, n = 'x.jpg') => `?tipo=${k}&nome=${encodeURIComponent(n)}`;
  const d = await arq(pub + q('identidade', '../../RG "frente".exe'), jpg); assert.equal(d.s, 200, JSON.stringify(d.j)); assert.equal(d.j.name, '....RG frente.jpg'); assert.equal(d.j.mime, 'image/jpeg'); assert.equal(d.j.path, undefined);
  const d2 = (await arq(pub + q('residencia'), pdf)).j; assert.equal(d2.mime, 'application/pdf', 'vale o conteúdo, não o nome');
  for (const [p, x, s] of [[q('identidade'), Buffer.from('<html><script>'), 400], [q('inventado'), jpg, 400], [q('identidade'), Buffer.alloc(0), 400], [q('identidade'), Buffer.concat([jpg, Buffer.alloc(8 * 1048576)]), 413]]) assert.equal((await arq(pub + p, x)).s, s, p + x.length);
  assert.equal((await anon.ok('GET', '/public/admission/' + adm.token)).docs.length, 2);
  // quem abre
  const r = await arq('/docs/' + d.j.id, null, { token: ta, method: 'GET' }); assert.equal(r.s, 200); assert(r.b.equals(jpg)); assert.equal(r.t, 'image/jpeg');
  assert.equal((await arq('/docs/' + d.j.id, null, { method: 'GET' })).s, 401); assert.equal((await arq('/docs/' + d.j.id, null, { token: tb, method: 'GET' })).s, 404); assert.equal((await arq('/docs/' + d.j.id, null, { token: tb, method: 'DELETE' })).s, 404);
  await b.no(404, 'GET', `/admissions/${id}/docs`); assert.equal((await arq(`/admissions/${id}/docs` + q('cpf'), jpg, { token: tb })).s, 404); assert.equal((await arq(`/employees/${G.eA}/docs` + q('cpf'), jpg, { token: tb })).s, 404);
  assert.equal((await req('/rest/v1/documents?select=id', { token: tb })).j.length, 0); assert((await req('/rest/v1/documents', { method: 'POST', token: ta, body: { company_id: A } })).s >= 400);
  // direto no Storage, por fora da função
  const { path } = (await svc('/rest/v1/documents?id=eq.' + d.j.id)).j[0]; assert.equal((await svc('/storage/v1/object/documentos/' + path)).s, 200);
  for (const token of [undefined, ta, tb]) { for (const u of ['object/', 'object/public/', 'object/authenticated/']) assert((await req(`/storage/v1/${u}documentos/${path}`, { token })).s >= 400, u); assert.equal([(await req('/storage/v1/object/list/documentos', { method: 'POST', token, body: { prefix: String(A) } })).j].flat().filter(x => x.name).length, 0); }
  // excluir: o link só apaga o que ele mesmo enviou
  const rh = (await arq(`/admissions/${id}/docs` + q('ctps'), jpg, { token: ta })).j; assert.equal((await arq(`${pub}/${rh.id}`, null, { method: 'DELETE' })).s, 404); assert.equal((await arq(`${pub}/${d.j.id}`, null, { method: 'DELETE' })).s, 200); assert((await svc('/storage/v1/object/documentos/' + path)).s >= 400, 'o arquivo sai do Storage');
  // efetivado: o link para, o RH segue vendo pelo colaborador
  await anon.ok('POST', '/public/admission/' + adm.token, { data: { ...person, nome: 'Duda Documentos', cpf: '15350946056' }, consent: true }); const { employee_id } = await a.ok('POST', `/admissions/${id}/finish`, { paper: true }); assert.equal((await arq(pub + q('cpf'), jpg)).s, 409);
  assert.equal((await arq(`/employees/${employee_id}/docs` + q('outro'), pdf, { token: ta })).s, 200); assert.equal((await a.ok('GET', `/employees/${employee_id}/docs`)).length, 3);
  await as(await login('dono@exemplo.com', SENHA)).ok('POST', '/users', { name: 'Duda', email: 'duda@exemplo.com', role: 'funcionario', company_id: A, employee_id, password: PROV }); const f = await primeiroAcesso('duda@exemplo.com');
  await as(f).ok('GET', '/portal'); assert.equal((await arq('/docs/' + d2.id, null, { token: f, method: 'GET' })).s, 403); assert.equal((await req('/rest/v1/documents?select=id', { token: f })).j.length, 0);
  const h = (await a.ok('GET', '/audit?tipo=documents')).rows, tem = (op, quem) => h.some(x => x.op === op && x.target === 'Duda Documentos' && x.user_name === quem); assert(tem('INSERT', 'Pessoa do link') && tem('DELETE', 'Pessoa do link') && tem('READ', 'Gestor Empresa A')); assert(!JSON.stringify(h).includes(path));
});

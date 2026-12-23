import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server.js';
import * as S from '../public/shared.js';

const person = { nome: 'João da Silva', cpf: '52998224725', nascimento: '1990-02-28', rg: '1', rg_orgao: 'SSP/SP', estado_civil: 'Casado(a)', nacionalidade: 'Brasileira', nome_mae: 'Ana', email: 'joao@exemplo.com', telefone: '11988887777', cep: '01001000', logradouro: 'Rua A', numero: '10', bairro: 'Centro', cidade: 'São Paulo', uf: 'SP' };

test('regras: documentos, dinheiro e datas', () => {
  assert(S.validCPF('529.982.247-25')); assert(!S.validCPF('111.111.111-11')); assert(!S.validCPF('529.982.247-26'));
  assert(S.validCNPJ('11.222.333/0001-81')); assert(!S.validCNPJ('11.222.333/0001-82')); assert(S.validCNPJ('12.ABC.345/01DE-35'));
  assert.equal(S.MASKS.cnpj('12ABC34501DE35'), '12.ABC.345/01DE-35');
  assert.equal(S.parseMoney('3.500,50'), 3500.5); assert.equal(S.parseMoney('3500'), 3500); assert.equal(S.parseMoney('3.500'), 3500); assert.equal(S.parseMoney('abc'), null);
  assert.equal(S.moneyWords(3500), 'três mil, quinhentos reais'.replace(',', ' e')); assert.equal(S.moneyWords(1), 'um real'); assert.equal(S.moneyWords(1000000), 'um milhão de reais');
  assert.equal(S.moneyWords(1621.35), 'mil, seiscentos e vinte e um reais e trinta e cinco centavos'); assert.equal(S.moneyWords(2100), 'dois mil e cem reais'); assert.equal(S.moneyWords(0.5), 'cinquenta centavos');
  assert.deepEqual(S.nextAnnual('2000-02-29', '2027-02-01'), { date: '2027-02-28', days: 27, years: 27 });
  assert.equal(S.nextAnnual('2000-02-29', '2028-02-01').date, '2028-02-29'); assert.equal(S.nextAnnual('1990-12-23', '2026-12-23').days, 0); assert.equal(S.nextAnnual('1990-01-02', '2026-12-31').date, '2027-01-02');
  assert(!S.renderText('<img src=x>').includes('<img'));
});

test('fluxos completos', async t => {
  const app = createApp({ dataDir: ':memory:', setupCode: 'abc' });
  await new Promise(r => app.server.listen(0, r)); t.after(() => app.server.close());
  const root = `http://127.0.0.1:${app.server.address().port}`; let ck = '';
  const call = async (m, p, b, { anon, headers } = {}) => {
    const r = await fetch(root + '/api' + p, { method: m, headers: { ...(b ? { 'Content-Type': 'application/json' } : {}), ...(anon ? {} : { cookie: ck }), ...headers }, body: b && JSON.stringify(b) });
    const c = r.headers.get('set-cookie'); if (c && !anon) ck = c.split(';')[0];
    const x = await r.text(); let j; try { j = JSON.parse(x); } catch { j = x; } return { s: r.status, j };
  };
  const ok = async (...a) => { const r = await call(...a); assert.equal(r.s, 200, JSON.stringify(r.j)); return r.j; };

  const u = { name: 'RH', email: 'rh@exemplo.com', password: 'senha-forte-1' };
  assert.equal((await call('POST', '/setup', { ...u, code: 'x' })).s, 400); await ok('POST', '/setup', { ...u, code: 'abc' });
  assert.equal((await call('POST', '/setup', { ...u, code: 'abc' })).s, 403);
  for (const p of ['/employees', '/admissions', '/vacancies.csv', '/users', '/templates']) assert.equal((await call('GET', p, null, { anon: true })).s, 401);
  assert.equal((await call('POST', '/vacancies', {}, { headers: { origin: 'https://outro.site' } })).s, 403);
  assert.equal((await call('POST', '/login', { email: u.email, password: 'errada' }, { anon: true })).s, 401);
  await ok('PUT', '/company', { razao: 'Empresa Teste Ltda', cnpj: '11222333000181', cidade: 'São Paulo/SP', endereco: 'Rua B', representante: 'Rita', representante_cpf: '52998224725' });

  const vac = { title: 'Analista', department: 'Fiscal', quantity: 2, contract_type: 'CLT', priority: 'Alta', reason: 'Substituição', salary: '3.500,00', opened_at: '2026-01-01', deadline: '2026-01-10', status: 'Aberta' };
  const v = await ok('POST', '/vacancies', vac), tpl = (await ok('GET', '/templates')).find(x => x.name === 'CLT com experiência');
  const job = { template_id: tpl.id, vacancy_id: v.id, role: 'Analista', department: 'Fiscal', salary: '3.500,00', start_date: '2027-01-04', trial_days: 45, workload: '44h', workplace: 'Sede' };

  // por link
  const { id } = await ok('POST', '/admissions', { ...job, origin: 'link', name: 'João da Silva', days: 7 });
  let a = await ok('GET', '/admissions/' + id); const pub = '/public/admission/' + a.token, anon = { anon: true };
  assert.equal((await call('POST', `/admissions/${id}/finish`, { paper: true })).s, 409);
  const e = await call('POST', pub, { data: { ...person, cpf: '1' }, consent: true }, anon); assert.equal(e.s, 400); assert(e.j.fields.cpf);
  assert.equal((await call('POST', pub, { data: person }, anon)).s, 400);
  let c = await ok('POST', pub, { data: { ...person, complemento: '# **x** {{salario}}' }, consent: true }, anon);
  assert.match(c.contract, /João da Silva/); assert.match(c.contract, /R\$ 3\.500,00 \(três mil e quinhentos reais\)/); assert.match(c.contract, /04\/01\/2027 a 17\/02\/2027/); assert(!c.contract.includes('**x**')); assert.deepEqual((await ok('GET', '/admissions/' + id)).missing, []);
  const sign = { name: 'joao da silva', agree: true, hash: c.contract_hash };
  assert.equal((await call('POST', pub + '/sign', { ...sign, name: 'Outro' }, anon)).s, 400);
  await ok('PUT', '/admissions/' + id, { ...job, salary: '4.000,00' });
  assert.equal((await call('POST', pub + '/sign', sign, anon)).s, 409, 'contrato mudou depois da leitura');
  c = await ok('GET', pub, null, anon); c = await ok('POST', pub + '/sign', { ...sign, hash: c.contract_hash }, anon);
  assert.equal(c.status, 'assinado'); assert.deepEqual(c.data, {}); assert.equal(c.signature.ip, undefined);
  assert.equal((await call('POST', pub, { data: person, consent: true }, anon)).s, 409); assert.equal((await call('PUT', '/admissions/' + id, job)).s, 409);
  await ok('POST', `/admissions/${id}/finish`, {}); assert.equal((await call('POST', `/admissions/${id}/finish`, {})).s, 409);
  let vs = (await ok('GET', '/vacancies'))[0]; assert.equal(vs.remaining, 1); assert.equal(vs.overdue, true); assert.equal(vs.status, 'Aberta');

  // preenchida pelo RH
  const m = await ok('POST', '/admissions', { ...job, origin: 'manual', data: { nome: 'Bia Reis', cpf: '11144477735' } });
  a = await ok('GET', '/admissions/' + m.id); assert.equal(a.status, 'aguardando_assinatura'); assert(a.missing.includes('rg'));
  assert.equal((await call('POST', `/admissions/${m.id}/finish`, {})).s, 409); await ok('POST', `/admissions/${m.id}/finish`, { paper: true });
  vs = (await ok('GET', '/vacancies'))[0]; assert.equal(vs.status, 'Preenchida'); assert.equal(vs.remaining, 0);
  const dup = await ok('POST', '/admissions', { ...job, origin: 'manual', data: { nome: 'Bia Reis', cpf: '11144477735' } });
  assert.equal((await call('POST', `/admissions/${dup.id}/finish`, { paper: true })).s, 409); assert.equal((await ok('GET', '/employees')).length, 2);

  // link vencido e cancelado
  const x = await ok('POST', '/admissions', { ...job, origin: 'link', name: 'Caio' }); a = await ok('GET', '/admissions/' + x.id);
  app.db.prepare("UPDATE admissions SET expires_at='2020-01-01' WHERE id=?").run(x.id); assert.equal((await call('GET', '/public/admission/' + a.token, null, anon)).s, 410);
  await ok('POST', `/admissions/${x.id}/renew`, {}); assert.equal((await call('GET', '/public/admission/' + a.token, null, anon)).s, 404);
  a = await ok('GET', '/admissions/' + x.id); await ok('GET', '/public/admission/' + a.token, null, anon); await ok('POST', `/admissions/${x.id}/cancel`, {}); assert.equal((await call('GET', '/public/admission/' + a.token, null, anon)).s, 404);

  // comunicados
  const n = await ok('POST', '/announcements', { title: 'Recesso', body: 'Texto', mode: 'departments', departments: ['Fiscal'] }); let an = await ok('GET', '/announcements/' + n.id); assert.equal(an.recipients.length, 2);
  const pt = '/public/announcement/' + an.recipients[0].token; await ok('GET', pt, null, anon); await ok('POST', pt, {}, anon);
  const [li] = await ok('GET', '/announcements'); assert.deepEqual([li.total, li.opened, li.confirmed], [2, 1, 1]);
  assert.equal((await call('POST', '/announcements', { title: 'x', body: 'x', mode: 'departments', departments: [] })).s, 400);

  // importação, planilha e agenda
  const im = await ok('POST', '/employees/import', { rows: [{ data: { nome: '=SOMA(1)', nascimento: '2000-02-29' } }, { data: { nome: 'Zé', cpf: '123' } }] }); assert.equal(im.ok, 1); assert.match(im.errors[0], /Linha 3.*CPF/);
  assert.match(await ok('GET', '/employees.csv'), /"'=SOMA/); assert.match(await ok('GET', '/birthdays.ics'), /BYMONTHDAY=-1/);
  assert.equal((await call('POST', '/templates', { name: 'x', contract_type: 'CLT', body: '{{nada}}' })).s, 400); await ok('DELETE', '/templates/' + (await ok('GET', '/templates')).find(z => z.contract_type === 'PJ').id);
  assert.equal((await fetch(root + '/../server.js')).status, 404); assert.equal((await fetch(root + '/%2e%2e/data/rh.sqlite')).status, 404);
  let last; for (let i = 0; i < 9; i++) last = await call('POST', '/login', { email: u.email, password: 'errada' }, anon); assert.equal(last.s, 429);
});

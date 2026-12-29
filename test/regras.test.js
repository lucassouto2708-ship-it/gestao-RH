import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { bundle } from '../supabase/build.mjs';
import * as S from '../public/shared.js';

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

test('o arquivo da função enviado ao Supabase está atualizado', async () => {
  assert.equal(await readFile(new URL('../supabase/functions/api/index.ts', import.meta.url), 'utf8'), await bundle(), 'rode "npm run build"');
});

test('prazos: experiência e férias', () => {
  const e = { id: 1, status: 'Ativo', contract_type: 'CLT', hired_at: '2027-01-04', trial_days: 45 };
  assert.deepEqual(S.trialInfo(e, '2027-02-10'), { end: '2027-02-17', days: 7, total: 45, canExtend: true });
  assert.deepEqual(S.trialInfo({ ...e, trial_extra: 45 }, '2027-02-10'), { end: '2027-04-03', days: 52, total: 90, canExtend: false });
  assert.equal(S.trialInfo(e, '2027-02-18').canExtend, false); assert.equal(S.trialInfo({ ...e, trial_closed: true }, '2027-02-10'), null); assert.equal(S.trialInfo({ ...e, status: 'Desligado' }, '2027-02-10'), null);
  assert.equal(S.addYears('2024-02-29', 1), '2025-02-28'); assert.equal(S.addYears('2024-02-29', 4), '2028-02-29'); assert.equal(S.fullYears('2025-03-10', '2026-03-09'), 0); assert.equal(S.fullYears('2025-03-10', '2026-03-10'), 1);
  const f = { id: 1, status: 'Ativo', contract_type: 'CLT', hired_at: '2025-03-10', vac_settled: 0 }, V = (r, t = [], x = {}) => S.vacationInfo({ ...f, ...x }, t, r), t = (start_date, days, o) => ({ employee_id: 1, period: 0, start_date, days, sold: 0, closes: false, ...o });
  assert.equal(V('2026-03-09').state, 'none'); let v = V('2026-03-10'); assert.deepEqual([v.state, v.rest, v.limit, v.lastStart, v.from, v.to], ['ok', 30, '2027-03-09', '2027-02-08', '2025-03-10', '2026-03-09']);
  assert.equal(V('2026-11-10').state, 'soon'); assert.equal(V('2027-02-08').state, 'soon'); assert.equal(V('2027-02-09').state, 'late', 'não cabe mais inteira no prazo'); assert.equal(V('2027-03-10').state, 'late');
  assert.equal(V('2026-11-10', [t('2026-05-01', 20, { sold: 10 })]).state, 'none'); v = V('2026-11-10', [t('2026-05-01', 15)]); assert.deepEqual([v.rest, v.lastStart], [15, '2027-02-23']); assert.equal(V('2026-11-10', [t('2026-05-01', 15, { closes: true })]).state, 'none');
  assert.equal(V('2026-11-10', [t('2027-02-20', 30)]).state, 'late', 'marcada para terminar depois do limite'); assert.equal(V('2027-01-10', [t('2027-02-01', 30)]).next.start_date, '2027-02-01');
  assert.equal(V('2026-11-10', [], { vac_settled: null }).state, 'unknown'); assert.equal(V('2026-11-10', [], { contract_type: 'PJ' }), null); assert.equal(V('2029-01-01', [], { vac_settled: 3 }).state, 'none');
});

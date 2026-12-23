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

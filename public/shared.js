// Regras usadas tanto no navegador quanto no servidor.

export const CONTRACT_TYPES = ['CLT', 'PJ', 'Estágio', 'Temporário', 'Aprendiz'];
export const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');

export const PERSON_SECTIONS = [
  { title: 'Dados pessoais', fields: [
    { k: 'nome', label: 'Nome completo', req: true, wide: true, ac: 'name' },
    { k: 'cpf', label: 'CPF', type: 'cpf', req: true },
    { k: 'nascimento', label: 'Data de nascimento', type: 'date', req: true, ac: 'bday' },
    { k: 'rg', label: 'RG', req: true },
    { k: 'rg_orgao', label: 'Órgão emissor / UF', req: true, ph: 'SSP/SP' },
    { k: 'estado_civil', label: 'Estado civil', type: 'select', req: true, options: ['Solteiro(a)', 'Casado(a)', 'União estável', 'Divorciado(a)', 'Separado(a)', 'Viúvo(a)'] },
    { k: 'nacionalidade', label: 'Nacionalidade', req: true, def: 'Brasileira' },
    { k: 'naturalidade', label: 'Cidade onde nasceu / UF' },
    { k: 'nome_mae', label: 'Nome da mãe', req: true, wide: true },
    { k: 'email', label: 'E-mail', type: 'email', req: true, ac: 'email' },
    { k: 'telefone', label: 'Celular com DDD', type: 'phone', req: true, ac: 'tel-national' },
  ] },
  { title: 'Endereço', fields: [
    { k: 'cep', label: 'CEP', type: 'cep', req: true, ac: 'postal-code' },
    { k: 'logradouro', label: 'Rua / avenida', req: true, wide: true },
    { k: 'numero', label: 'Número', req: true },
    { k: 'complemento', label: 'Complemento' },
    { k: 'bairro', label: 'Bairro', req: true },
    { k: 'cidade', label: 'Cidade', req: true },
    { k: 'uf', label: 'UF', type: 'select', req: true, options: UFS },
  ] },
  { title: 'Dados da empresa', only: 'PJ', fields: [
    { k: 'razao_social', label: 'Razão social', req: true, wide: true },
    { k: 'cnpj', label: 'CNPJ', type: 'cnpj', req: true },
  ] },
  { title: 'Documentos de trabalho', not: 'PJ', fields: [
    { k: 'pis', label: 'PIS / PASEP / NIS' },
    { k: 'ctps', label: 'CTPS (número e série)', ph: 'Deixe vazio se for digital' },
  ] },
  { title: 'Dados bancários', fields: [
    { k: 'banco', label: 'Banco' },
    { k: 'agencia', label: 'Agência' },
    { k: 'conta', label: 'Conta com dígito' },
    { k: 'pix', label: 'Chave Pix' },
  ] },
  { title: 'Contato de emergência', fields: [
    { k: 'emergencia_nome', label: 'Nome' },
    { k: 'emergencia_telefone', label: 'Telefone', type: 'phone' },
  ] },
];
export const sectionsFor = type => PERSON_SECTIONS.filter(s => (!s.only || s.only === type) && s.not !== type);

export const TEMPLATE_VARS = {
  'Pessoa': PERSON_SECTIONS.flatMap(s => s.fields.map(f => f.k)).concat('nascimento', 'endereco_completo').filter((v, i, a) => a.indexOf(v) === i),
  'Contratação': ['cargo', 'departamento', 'salario', 'salario_extenso', 'data_inicio', 'jornada', 'local_trabalho', 'tipo_contrato', 'dias_experiencia', 'fim_experiencia', 'data_hoje'],
  'Empresa': ['empresa_razao', 'empresa_cnpj', 'empresa_endereco', 'empresa_cidade', 'empresa_representante', 'empresa_representante_cpf'],
};

/* ---------- datas ---------- */
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
export function validDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s || '')) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !isNaN(d) && d.toISOString().slice(0, 10) === s && s >= '1900-01-01' && s <= '2100-12-31';
}
export const addDays = (s, n) => new Date(Date.parse(s + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
export const daysBetween = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);
export const fmtDate = s => s ? s.slice(0, 10).split('-').reverse().join('/') : '';
export const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const longDate = s => { const [y, m, d] = s.split('-'); return `${+d === 1 ? '1º' : +d} de ${MONTHS[m - 1]} de ${y}`; };
const leap = y => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
/** Próxima ocorrência de uma data anual. 29/02 é comemorado em 28/02 nos anos comuns. */
export function nextAnnual(date, ref = today()) {
  const on = y => date.slice(5) === '02-29' && !leap(y) ? `${y}-02-28` : `${y}-${date.slice(5)}`;
  const y = +ref.slice(0, 4);
  const next = on(y) >= ref ? on(y) : on(y + 1);
  return { date: next, days: daysBetween(ref, next), years: +next.slice(0, 4) - +date.slice(0, 4) };
}

/* ---------- documentos da contratação ---------- */
export const DOC_MIMES = ['image/jpeg', 'image/png', 'application/pdf'], DOC_MAX = 8 * 1024 * 1024;
const IDENT = { k: 'identidade', label: 'RG ou CNH', hint: 'Frente e verso' }, RESID = { k: 'residencia', label: 'Comprovante de endereço', hint: 'Conta de luz, água ou internet recente' }, OUTRO = { k: 'outro', label: 'Outros documentos', opt: true };
const DOCS = {
  PJ: [IDENT, { k: 'cnpj', label: 'Cartão CNPJ', hint: 'PDF do site da Receita' }, RESID, OUTRO],
  outros: [IDENT, { k: 'cpf', label: 'CPF', hint: 'Só se o número não estiver no RG ou na CNH', opt: true }, RESID, { k: 'ctps', label: 'Carteira de trabalho', hint: 'PDF ou print do aplicativo Carteira de Trabalho Digital' }, OUTRO],
};
export const docsFor = type => DOCS[type === 'PJ' ? 'PJ' : 'outros'];
export const DOC_LABEL = Object.fromEntries(Object.values(DOCS).flat().map(d => [d.k, d.label]));
export const docsMissing = (type, list) => docsFor(type).filter(d => !d.opt && !list.some(x => x.kind === d.k)).map(d => d.label);

/* ---------- prazos trabalhistas ---------- */
export const addYears = (s, n) => { const y = +s.slice(0, 4) + n; return s.slice(5) === '02-29' && !leap(y) ? `${y}-02-28` : `${y}${s.slice(4)}`; };
/** Contrato de experiência: até 90 dias somando a única prorrogação (CLT, arts. 445 e 451). */
export function trialInfo(e, ref = today()) {
  if (!e.trial_days || !e.hired_at || e.status !== 'Ativo' || e.trial_closed) return null;
  const total = e.trial_days + (e.trial_extra || 0), end = addDays(e.hired_at, total - 1);
  return { end, days: daysBetween(ref, end), total, canExtend: !e.trial_extra && total < 90 && end >= ref };
}
export const hasVacation = e => ['CLT', 'Aprendiz'].includes(e.contract_type);
/** Quantos anos completos de casa (períodos aquisitivos fechados). */
export const fullYears = (hired, ref = today()) => { let n = 0; while (n < 80 && addYears(hired, n + 1) <= ref) n++; return n; };
/**
 * Férias (CLT, arts. 129 a 137): 30 dias por ano de casa, a tirar nos 12 meses seguintes.
 * Olha o período mais antigo em aberto. `limit` é o último dia para as férias TERMINAREM.
 */
export function vacationInfo(e, taken, ref = today()) {
  if (e.status !== 'Ativo' || !hasVacation(e) || !e.hired_at || e.hired_at > ref) return null;
  const full = fullYears(e.hired_at, ref), mine = taken.filter(t => t.employee_id === e.id);
  const next = mine.filter(t => addDays(t.start_date, t.days - 1) >= ref).sort((a, b) => a.start_date.localeCompare(b.start_date))[0] || null;
  if (e.vac_settled == null) return full ? { state: 'unknown', full, next } : { state: 'none', full, next, from: addYears(e.hired_at, 1) };
  for (let p = e.vac_settled; p < full; p++) {
    const t = mine.filter(x => x.period === p), rest = t.some(x => x.closes) ? 0 : 30 - t.reduce((s, x) => s + x.days + x.sold, 0), limit = addDays(addYears(e.hired_at, p + 2), -1);
    const late = t.some(x => addDays(x.start_date, x.days - 1) >= ref && addDays(x.start_date, x.days - 1) > limit);
    if (rest <= 0 && !late) continue;
    const lastStart = addDays(limit, 1 - Math.max(rest, 0)), days = daysBetween(ref, lastStart);
    return { state: late || days < 0 ? 'late' : days <= 90 ? 'soon' : 'ok', full, next, period: p, rest: Math.max(rest, 0), limit, lastStart, days, from: addYears(e.hired_at, p), to: addDays(addYears(e.hired_at, p + 1), -1) };
  }
  return { state: 'none', full, next, from: addYears(e.hired_at, Math.max(full, e.vac_settled) + 1) };
}

/* ---------- documentos, dinheiro ---------- */
export const digits = s => String(s ?? '').replace(/\D/g, '');
export function validCPF(v) {
  const c = digits(v);
  if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
  for (const n of [9, 10]) {
    let s = 0;
    for (let i = 0; i < n; i++) s += +c[i] * (n + 1 - i);
    if ((s * 10) % 11 % 10 !== +c[n]) return false;
  }
  return true;
}
/** Aceita o CNPJ numérico e o alfanumérico (em vigor desde julho de 2026). */
export function validCNPJ(v) {
  const c = String(v ?? '').toUpperCase().replace(/[^0-9A-Z]/g, '');
  if (!/^[0-9A-Z]{12}\d{2}$/.test(c) || /^(.)\1+$/.test(c)) return false;
  for (const n of [12, 13]) {
    let s = 0;
    for (let i = 0; i < n; i++) s += (c.charCodeAt(i) - 48) * ((n - 1 - i) % 8 + 2);
    const r = s % 11;
    if ((r < 2 ? 0 : 11 - r) !== +c[n]) return false;
  }
  return true;
}
export const MASKS = {
  cpf: v => digits(v).slice(0, 11).replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2'),
  cnpj: v => String(v ?? '').toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 14)
    .replace(/^(.{2})(.)/, '$1.$2').replace(/^(.{6})(.)/, '$1.$2').replace(/^(.{10})(.)/, '$1/$2').replace(/^(.{15})(.)/, '$1-$2'),
  cep: v => digits(v).slice(0, 8).replace(/(\d{5})(\d)/, '$1-$2'),
  phone: v => {
    let d = digits(v);
    if (d.length > 11 && d.startsWith('55')) d = d.slice(2);
    d = d.slice(0, 11);
    if (d.length < 3) return d;
    const cut = d.length > 10 ? 7 : 6;
    return `(${d.slice(0, 2)}) ${d.slice(2, cut)}${d.length > cut ? '-' + d.slice(cut) : ''}`;
  },
};
export function parseMoney(v) {
  if (typeof v === 'number') return Number.isFinite(v) && v >= 0 ? Math.round(v * 100) / 100 : null;
  let s = String(v ?? '').replace(/[R$\s]/g, '');
  if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (!/^\d+\.\d{1,2}$/.test(s)) s = s.replace(/\./g, '');
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 && n < 1e9 ? Math.round(n * 100) / 100 : null;
}
export const money = n => n == null || n === '' ? '' : Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/\u00a0/g, ' ');

const U = ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
const T = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
const C = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];
function hundreds(n) {
  if (n === 100) return 'cem';
  const p = [], r = n % 100;
  if (n >= 100) p.push(C[Math.floor(n / 100)]);
  if (r > 0 && r < 20) p.push(U[r]);
  else if (r) { p.push(T[Math.floor(r / 10)]); if (r % 10) p.push(U[r % 10]); }
  return p.join(' e ');
}
export function moneyWords(v) {
  const cents = Math.round(v * 100), int = Math.floor(cents / 100), c = cents % 100;
  const g = [[Math.floor(int / 1e6), 'milhão', 'milhões'], [Math.floor(int / 1000) % 1000, 'mil', 'mil'], [int % 1000, '', '']];
  const parts = g.filter(([n]) => n).map(([n, s, p]) => ({ n, t: n === 1 && s === 'mil' ? 'mil' : (hundreds(n) + ' ' + (n === 1 ? s : p)).trim() }));
  let out = '';
  parts.forEach((p, i) => {
    const last = i === parts.length - 1;
    out += i === 0 ? p.t : (last && (p.n <= 100 || p.n % 100 === 0) ? ' e ' : ', ') + p.t;
  });
  if (int) out += int === 1 ? ' real' : (int % 1e6 === 0 ? ' de reais' : ' reais');
  if (c) out += (int ? ' e ' : '') + hundreds(c) + (c === 1 ? ' centavo' : ' centavos');
  return out || 'zero real';
}

/* ---------- validação ---------- */
/** Limpa e valida os dados da pessoa. `minimal` exige só nome e CPF. */
export function cleanPerson(input, type, { minimal = false, needCpf = true } = {}) {
  const data = {}, errors = {};
  for (const f of sectionsFor(type).flatMap(s => s.fields)) {
    let v = String(input?.[f.k] ?? '').replace(/\s+/g, ' ').trim().slice(0, 200);
    if (MASKS[f.type]) v = MASKS[f.type](v);
    const req = minimal ? f.k === 'nome' || (f.k === 'cpf' && needCpf) : f.req;
    if (!v) { if (req) errors[f.k] = 'Preencha este campo'; data[f.k] = ''; continue; }
    if (f.type === 'cpf' && !validCPF(v)) errors[f.k] = 'CPF inválido';
    if (f.type === 'cnpj' && !validCNPJ(v)) errors[f.k] = 'CNPJ inválido';
    if (f.type === 'cep' && digits(v).length !== 8) errors[f.k] = 'CEP incompleto';
    if (f.type === 'phone' && digits(v).length < 10) errors[f.k] = 'Inclua o DDD';
    if (f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) errors[f.k] = 'E-mail inválido';
    if (f.type === 'date' && (!validDate(v) || v > today())) errors[f.k] = 'Data inválida';
    if (f.type === 'select' && !f.options.includes(v)) errors[f.k] = 'Escolha uma opção';
    data[f.k] = v;
  }
  return { data, errors };
}

/* ---------- contrato ---------- */
export function contractVars(p, job, company, date = today()) {
  const v = {
    ...p,
    nascimento: fmtDate(p.nascimento),
    endereco_completo: p.logradouro ? [`${p.logradouro}, ${p.numero || 's/n'}`, p.complemento, p.bairro, [p.cidade, p.uf].filter(Boolean).join('/'), p.cep && `CEP ${p.cep}`].filter(Boolean).join(', ') : '',
    cargo: job.role, departamento: job.department,
    salario: money(job.salary), salario_extenso: job.salary != null ? moneyWords(job.salary) : '',
    data_inicio: fmtDate(job.start_date), jornada: job.workload, local_trabalho: job.workplace, tipo_contrato: job.contract_type,
    dias_experiencia: job.trial_days ? String(job.trial_days) : '',
    fim_experiencia: job.trial_days && job.start_date ? fmtDate(addDays(job.start_date, job.trial_days - 1)) : '',
    data_hoje: longDate(date),
    empresa_razao: company.razao, empresa_cnpj: company.cnpj, empresa_endereco: company.endereco,
    empresa_cidade: company.cidade, empresa_representante: company.representante, empresa_representante_cpf: company.representante_cpf,
  };
  return v;
}
const ALL_VARS = new Set(Object.values(TEMPLATE_VARS).flat());
export const unknownVars = body => [...new Set([...body.matchAll(/\{\{\s*([^{}]*?)\s*\}\}/g)].map(m => m[1]).filter(k => !ALL_VARS.has(k)))];
export function fillTemplate(body, vars) {
  const missing = new Set();
  const text = body.replace(/\{\{\s*([^{}]*?)\s*\}\}/g, (_, k) => {
    const v = ALL_VARS.has(k) ? String(vars[k] ?? '').replace(/\s+/g, ' ').replace(/\*/g, '').trim() : '';
    if (!v) { missing.add(k); return '______________'; }
    return v;
  });
  return { text, missing: [...missing] };
}
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
/** Formatação simples: "# título", "## subtítulo", **negrito**. */
export const renderText = text => esc(text).split(/\n{2,}/).map(b => {
  const bold = s => s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>');
  if (b.startsWith('## ')) { const [h, ...r] = b.slice(3).split('\n'); return `<h3>${h}</h3>` + (r.length ? `<p>${bold(r.join('\n'))}</p>` : ''); }
  if (b.startsWith('# ')) { const [h, ...r] = b.slice(2).split('\n'); return `<h2>${h}</h2>` + (r.length ? `<p>${bold(r.join('\n'))}</p>` : ''); }
  return b.trim() ? `<p>${bold(b)}</p>` : '';
}).join('');
export const sameName = (a, b) => { const n = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(); return n(a) !== '' && n(a) === n(b); };

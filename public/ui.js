import { MASKS, esc, renderText, fmtDate } from './shared.js';
import { chamar } from './nuvem.js';

class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = s => new Raw(s);
const out = v => v == null || v === false ? '' : Array.isArray(v) ? v.map(out).join('') : v instanceof Raw ? v.s : esc(v);
/** Todo valor interpolado é escapado, exceto o que já veio de html`` ou raw(). */
export const html = (s, ...v) => new Raw(s.map((x, i) => x + (i < v.length ? out(v[i]) : '')).join(''));
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export async function api(method, path, body) {
  const r = await chamar(method, path, body), j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || 'Não foi possível concluir'), { status: r.status, fields: j.fields });
  return j;
}
/** Baixa um arquivo guardado (documentos). */
export async function apiArquivo(path) { const r = await chamar('GET', path); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Não foi possível abrir o arquivo'); return r.blob(); }
let timer;
export function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(timer); timer = setTimeout(() => t.classList.remove('on'), 4000); }

export function field(f, value) {
  const v = value ?? f.def ?? '';
  const a = html`name="${f.k}" ${f.ph ? html`placeholder="${f.ph}"` : ''} ${f.ac ? html`autocomplete="${f.ac}"` : ''}`;
  let c;
  if (f.type === 'select') {
    const o = f.options.map(x => Array.isArray(x) ? x : [x, x]);
    c = html`<select ${a}>${f.noBlank ? '' : html`<option value="">${f.blank || 'Selecione'}</option>`}${o.map(([k, l]) => html`<option value="${k}" ${String(k) === String(v) ? raw('selected') : ''}>${l}</option>`)}</select>`;
  } else if (f.type === 'textarea') c = html`<textarea ${a} rows="${f.rows || 6}">${raw('\n')}${v}</textarea>`;
  else {
    const t = { date: 'date', email: 'email', password: 'password', number: 'number' }[f.type] || 'text';
    const mode = { cpf: 'numeric', cep: 'numeric', phone: 'tel', money: 'decimal' }[f.type];
    c = html`<input type="${t}" ${a} value="${v}" ${MASKS[f.type] ? html`data-mask="${f.type}"` : ''} ${mode ? html`inputmode="${mode}"` : ''} ${f.min != null ? html`min="${f.min}"` : ''} ${f.max != null ? html`max="${f.max}"` : ''}>`;
  }
  return html`<label class="f ${f.wide ? 'wide' : ''}" data-f="${f.k}"><span>${f.label}${f.opt ? html` <i>(opcional)</i>` : ''}</span>${c}${f.hint ? html`<span class="hint">${f.hint}</span>` : ''}</label>`;
}
export const values = form => Object.fromEntries(new FormData(form));
export function showErrors(form, e) {
  $$('.f.bad', form).forEach(x => { x.classList.remove('bad'); $('.msg', x)?.remove(); $('[name]', x)?.removeAttribute('aria-invalid'); });
  const box = $('[data-error]', form); if (box) { box.hidden = !e; box.textContent = e?.message || ''; }
  let first;
  for (const [k, m] of Object.entries(e?.fields || {})) {
    const x = $(`[data-f="${k}"]`, form); if (!x) continue;
    x.classList.add('bad'); x.insertAdjacentHTML('beforeend', `<span class="msg">${esc(m)}</span>`);
    const i = $('[name]', x); i.setAttribute('aria-invalid', 'true');
    if (!first || i.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING) first = i;
  }
  if (first) first.focus(); else if (e) box?.scrollIntoView({ block: 'nearest' });
}
export const errorBox = html`<div class="note err" data-error role="alert" hidden></div>`;
document.addEventListener('input', e => {
  const m = e.target.dataset?.mask; if (!m) return;
  const end = e.target.selectionStart === e.target.value.length;
  if (end) e.target.value = MASKS[m](e.target.value);
});
document.addEventListener('focusout', e => { const m = e.target.dataset?.mask; if (m) e.target.value = MASKS[m](e.target.value); });

/** Baixa um arquivo montado no navegador. */
export function baixar(nome, tipo, texto) { const a = document.createElement('a'); a.href = URL.createObjectURL(texto instanceof Blob ? texto : new Blob([texto], { type: tipo })); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); }
/** Campos que começam com = + - @ ganham um apóstrofo para o Excel não tratar como fórmula. */
export const csv = (head, rows) => '\ufeff' + [head, ...rows].map(r => r.map(v => { let s = String(v ?? ''); if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; }).join(';')).join('\r\n');

export const dateTime = s => s ? new Date(s).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }) : '';
export const paper = (text, sig, hash, parties) => html`<div class="paper">${raw(renderText(text))}
  <div class="signs"><div>${parties[0] || 'Empresa'}</div><div>${parties[1]}${sig ? html`<br>Assinado eletronicamente em ${dateTime(sig.at)}` : ''}</div></div>
  ${sig ? html`<div class="proof"><strong>Registro da assinatura eletrônica</strong><br>Nome digitado: ${sig.name}${sig.cpf ? html`<br>CPF: ${sig.cpf}` : ''}<br>Data e hora: ${dateTime(sig.at)} (horário de Brasília)${sig.ip ? html`<br>Endereço IP: ${sig.ip}` : ''}<br>Código do documento (SHA-256): ${hash}</div>` : ''}</div>`;
export { fmtDate };

// No celular cada linha de tabela vira um bloco; o rótulo de cada valor vem do cabeçalho da coluna.
new MutationObserver(() => {
  for (const td of $$('td:not([data-l])')) td.dataset.l = td.closest('table').tHead?.rows[0].cells[td.cellIndex]?.textContent.trim() || '';
}).observe(document.body, { childList: true, subtree: true });

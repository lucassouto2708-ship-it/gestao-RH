// Gráficos em SVG, sem biblioteca. Todo valor também aparece na legenda ou em "Ver números".
import { html, raw, $, $$ } from './ui.js';
export const CORES = ['#2a6fc4', '#d9731a', '#1a9c86', '#8a55b5', '#c79a10', '#c8406a'], OUTROS = '#8b95a3';
const pct = (n, t) => (n / t * 100).toLocaleString('pt-BR', { maximumFractionDigits: 0 }) + '%';

/* dica que acompanha o mouse ou o teclado */
let tip;
function dica(texto, x, y) {
  if (!tip || !tip.isConnected) { tip = document.createElement('div'); tip.className = 'tip'; tip.setAttribute('aria-hidden', 'true'); document.body.append(tip); }
  tip.hidden = !texto; if (!texto) return;
  tip.innerHTML = String(texto); const r = tip.getBoundingClientRect();
  tip.style.left = Math.max(8, Math.min(innerWidth - r.width - 8, x - r.width / 2)) + 'px'; tip.style.top = (y - r.height - 12 < 8 ? y + 16 : y - r.height - 12) + 'px';
}
addEventListener('scroll', () => dica(), true); addEventListener('hashchange', () => dica());

const tabela = (cab, linhas) => html`<details class="nums"><summary>Ver números</summary><table><thead><tr>${cab.map((c, i) => html`<th class="${i ? 'num' : ''}">${c}</th>`)}</tr></thead><tbody>${linhas.map(l => html`<tr>${l.map((c, i) => html`<td class="${i ? 'num' : ''}">${c}</td>`)}</tr>`)}</tbody></table></details>`;
const redesenhar = (el, f) => { let w = 0; f(); new ResizeObserver(() => { if (el.isConnected && Math.abs(el.clientWidth - w) > 4) { w = el.clientWidth; f(); } }).observe(el); };

/** Junta nomes iguais (sem diferenciar maiúsculas) e reúne o que passa de 6 em "Outros". */
export function agrupar(lista, vazio) {
  const m = new Map();
  for (const s of lista) { const n = (s || '').trim() || vazio, k = n.toLowerCase(), g = m.get(k) || { nome: n, n: 0 }; g.n++; m.set(k, g); }
  const o = [...m.values()].sort((a, b) => b.n - a.n || a.nome.localeCompare(b.nome, 'pt-BR'));
  const top = o.length > 6 ? o.slice(0, 5) : o, resto = o.slice(top.length);
  const r = top.map((g, i) => ({ ...g, cor: CORES[i] }));
  if (resto.length) r.push({ nome: `Outros (${resto.length})`, n: resto.reduce((s, g) => s + g.n, 0), cor: OUTROS, partes: resto });
  return r;
}
export function pizza(el, itens, rotulo) {
  const total = itens.reduce((s, i) => s + i.n, 0), R = 90, r = 56, p = (a, q) => `${(100 + q * Math.sin(a)).toFixed(2)} ${(100 - q * Math.cos(a)).toFixed(2)}`;
  let a = 0;
  const fatias = itens.map((it, i) => {
    const b = a + it.n / total * Math.PI * 2, g = a; a = b;
    const d = itens.length === 1 ? `M100 10A90 90 0 1 1 99.99 10ZM100 44A56 56 0 1 0 100.01 44Z` : `M${p(g, R)}A${R} ${R} 0 ${b - g > Math.PI ? 1 : 0} 1 ${p(b, R)}L${p(b, r)}A${r} ${r} 0 ${b - g > Math.PI ? 1 : 0} 0 ${p(g, r)}Z`;
    return html`<path d="${d}" fill="${it.cor}" fill-rule="evenodd" data-i="${i}"/>`;
  });
  el.innerHTML = String(html`<div class="pizza"><svg viewBox="0 0 200 200" role="img" aria-label="${itens.map(i => `${i.nome}: ${i.n}, ${pct(i.n, total)}`).join('; ')}"><g stroke="#fff" stroke-width="2">${fatias}</g><text x="100" y="102" class="tot">${total}</text><text x="100" y="121" class="sub">${rotulo}</text></svg>
    <ul>${itens.map((it, i) => html`<li data-i="${i}"><i style="background:${it.cor}"></i><span class="grow">${it.nome}</span><b>${it.n}</b><span class="mute">${pct(it.n, total)}</span></li>`)}</ul></div>
    ${itens.at(-1)?.partes ? tabela(['Outros', 'Pessoas'], itens.at(-1).partes.map(g => [g.nome, g.n])) : ''}`);
  $$('[data-i]', el).forEach(n => {
    const it = itens[n.dataset.i], liga = on => $$('[data-i]', el).forEach(o => o.classList.toggle('apagado', on && o.dataset.i !== n.dataset.i));
    n.onpointermove = e => { liga(true); if (n.tagName === 'path') dica(html`<b>${it.nome}</b>${it.n} de ${total} (${pct(it.n, total)})`, e.clientX, e.clientY); };
    n.onpointerleave = () => { liga(false); dica(); };
  });
}

function eixo(max) { const passo = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000, 10000].find(s => max / s <= 4) || Math.ceil(max / 4); const topo = Math.max(passo, Math.ceil(max / passo) * passo); return Array.from({ length: topo / passo + 1 }, (_, i) => i * passo); }
/** Base comum: grade, meses no eixo e leitura por mouse ou setas do teclado. */
function plano(el, pontos, max, resumo, marcas, texto) {
  const W = Math.max(260, el.clientWidth), H = 250, e = 34, d = 14, t = 16, b = 26, ys = eixo(max), topo = ys.at(-1), w = (W - e - d) / pontos.length;
  const X = i => e + w * (i + .5), Y = v => t + (H - t - b) * (1 - v / topo), pula = Math.ceil(pontos.length / Math.floor((W - e - d) / 34));
  el.innerHTML = String(html`<svg class="plano" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" tabindex="0" aria-label="${resumo}">${ys.map(v => html`<line x1="${e}" x2="${W - d}" y1="${Y(v)}" y2="${Y(v)}" class="${v ? 'grade' : 'base'}"/><text x="${e - 8}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`)}
    ${pontos.map((p, i) => (pontos.length - 1 - i) % pula ? '' : html`<text x="${X(i)}" y="${H - 7}" text-anchor="middle">${p.curto}</text>`)}<rect class="faixa" y="${t}" width="${w}" height="${H - t - b}" hidden/>${marcas({ X, Y, w, zero: Y(0) })}</svg>`);
  const svg = $('svg', el), faixa = $('.faixa', el); let at = -1;
  const mostra = i => { at = i; faixa.toggleAttribute('hidden', i < 0); if (i < 0) return dica(); faixa.setAttribute('x', X(i) - w / 2); const r = svg.getBoundingClientRect(); dica(texto(pontos[i]), r.left + X(i), r.top + t + 18); };
  svg.onpointermove = ev => { const i = Math.floor((ev.clientX - svg.getBoundingClientRect().left - e) / w); mostra(i >= 0 && i < pontos.length ? i : -1); };
  svg.onpointerleave = svg.onblur = () => mostra(-1);
  svg.onkeydown = ev => { const k = { ArrowRight: 1, ArrowLeft: -1 }[ev.key]; if (!k) return; ev.preventDefault(); mostra(Math.max(0, Math.min(pontos.length - 1, at < 0 ? pontos.length - 1 : at + k))); };
}
export function linha(el, pontos) {
  el.innerHTML = '<div></div><div></div>'; const [g, t] = el.children;
  t.innerHTML = String(tabela(['Mês', 'Ativos'], pontos.map(p => [p.longo, p.v])));
  redesenhar(g, () => plano(g, pontos, Math.max(1, ...pontos.map(p => p.v)), `Colaboradores ativos por mês, de ${pontos[0].v} em ${pontos[0].longo} a ${pontos.at(-1).v} em ${pontos.at(-1).longo}`, ({ X, Y, zero }) => {
    const c = pontos.map((p, i) => `${X(i).toFixed(1)} ${Y(p.v).toFixed(1)}`).join('L'), u = pontos.length - 1;
    return html`<path d="M${X(0)} ${zero}L${c}L${X(u)} ${zero}Z" fill="${CORES[0]}" opacity=".1"/><path d="M${c}" fill="none" stroke="${CORES[0]}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${X(u)}" cy="${Y(pontos[u].v)}" r="5" fill="${CORES[0]}" stroke="#fff" stroke-width="2"/><text class="valor" x="${X(u)}" y="${Y(pontos[u].v) - 10}" text-anchor="middle">${pontos[u].v}</text>`;
  }, p => html`<b>${p.longo}</b>${p.v} ${p.v === 1 ? 'ativo' : 'ativos'}`));
}
export function colunas(el, pontos, nomes) {
  el.innerHTML = '<div class="leg"></div><div></div><div></div>'; const [l, g, t] = el.children;
  l.innerHTML = String(html`${nomes.map((n, i) => html`<span><i style="background:${CORES[i]}"></i>${n}</span>`)}`);
  t.innerHTML = String(tabela(['Mês', ...nomes], pontos.map(p => [p.longo, ...p.v])));
  const soma = i => pontos.reduce((s, p) => s + p.v[i], 0);
  redesenhar(g, () => plano(g, pontos, Math.max(1, ...pontos.flatMap(p => p.v)), `Por mês. ${nomes.map((n, i) => `${n}: ${soma(i)} no período`).join('; ')}`, ({ X, Y, w, zero }) => {
    const c = Math.min(14, (w - 8) / 2);
    return html`${pontos.map((p, i) => p.v.map((v, k) => { if (!v) return ''; const x = X(i) + (k ? 1 : -c - 1), y = Y(v), r = Math.min(4, c / 2, zero - y); return html`<path fill="${CORES[k]}" d="M${x} ${zero}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + c - r}Q${x + c} ${y} ${x + c} ${y + r}V${zero}Z"/>`; }))}`;
  }, p => html`<b>${p.longo}</b>${nomes.map((n, i) => html`<span><i style="background:${CORES[i]}"></i>${n}: ${p.v[i]}</span>`)}`));
}

import { sectionsFor, cleanPerson, docsMissing, money, renderText } from './shared.js';
import { quadroDocs } from './docs.js';
import { html, raw, $ as find, api, field, values, showErrors, errorBox, paper, fmtDate, dateTime } from './ui.js';
export const REPLY = { k: 'reply', label: 'Resposta para o RH', type: 'textarea', rows: 3, opt: true };
let app, token, url;
const $ = (s, r = app) => find(s, r);
const show = h => { app.innerHTML = String(h); scrollTo(0, 0); };
const head = c => c ? html`<div class="co noprint">${c}</div>` : '';
const fail = e => show(html`<div class="card"><h1>Não foi possível abrir</h1><p>${e.message}</p></div>`);
async function busy(form, fn) {
  const b = $('button:not([type=button])', form); b.disabled = true; showErrors(form);
  try { await fn(); } catch (e) { showErrors(form, e); } finally { b.disabled = false; }
}

const steps = n => html`<ol class="steps noprint">${['Seus dados', 'Documentos', 'Contrato', 'Pronto'].map((s, i) => html`<li class="${i < n ? 'done' : i === n ? 'cur' : ''}" ${i === n ? raw('aria-current="step"') : ''}>${s}</li>`)}</ol>`;
const enviarDocs = (a, el) => quadroDocs(el, { type: a.job.contract_type, list: a.docs, enviar: (k, f) => api('POST', `${url}/docs?tipo=${k}&nome=${encodeURIComponent(f.name)}`, f), remover: id => api('DELETE', `${url}/docs/${id}`), mudou: l => { a.docs = l; const b = $('#seg'); if (b) b.textContent = rotulo(a); } });
const rotulo = a => docsMissing(a.job.contract_type, a.docs).length ? 'Enviar depois e ver o contrato' : 'Continuar para o contrato';
const docsAviso = 'Os arquivos ficam guardados em local privado e servem só para a sua contratação.';
function documentos(a) {
  show(html`${head(a.company)}${steps(1)}<h1>Envie seus documentos</h1><p>Tire uma foto bem nítida ou escolha um PDF. Se faltar algum, siga em frente e volte por este mesmo link enquanto ele valer.</p><div class="card" id="docs"></div><p class="mute">${docsAviso}</p><button class="btn pri" id="seg">${rotulo(a)}</button>`);
  enviarDocs(a, $('#docs')); $('#seg').onclick = () => { a.visto = true; admission(a); };
}
function admission(a, edit) {
  document.title = `Contratação - ${a.name}`;
  const j = a.job;
  if (a.status === 'aguardando_dados' || edit) {
    show(html`${head(a.company)}${steps(0)}<h1>Olá, ${a.name.split(' ')[0]}!</h1><p>Preencha seus dados para gerar o contrato. Você vai ler tudo antes de assinar.</p>
      <div class="card"><h2>Sua contratação</h2><dl><dt>Cargo</dt><dd>${j.role}</dd>${j.department ? html`<dt>Departamento</dt><dd>${j.department}</dd>` : ''}${j.salary != null ? html`<dt>${j.contract_type === 'PJ' ? 'Valor mensal' : 'Salário'}</dt><dd>${money(j.salary)}</dd>` : ''}<dt>Início</dt><dd>${fmtDate(j.start_date)}</dd>${j.workload ? html`<dt>Jornada</dt><dd>${j.workload}</dd>` : ''}${j.workplace ? html`<dt>Local</dt><dd>${j.workplace}</dd>` : ''}</dl></div>
      <form class="card" novalidate>${sectionsFor(j.contract_type).map(s => html`<fieldset><legend>${s.title}</legend><div class="grid">${s.fields.map(f => field({ ...f, opt: !f.req }, a.data[f.k] || undefined))}</div></fieldset>`)}
      <label class="check"><input type="checkbox" name="consent"><span>Estou ciente de que ${a.company || 'a empresa'} usará estes dados e os documentos enviados para minha contratação e para cumprir obrigações legais, conforme a LGPD.</span></label><br>
      ${errorBox}<button class="btn pri">Enviar e ver o contrato</button></form>`);
    $('form').onsubmit = e => { e.preventDefault(); busy(e.target, async () => {
      const v = values(e.target), { data, errors } = cleanPerson(v, j.contract_type);
      if (Object.keys(errors).length) throw Object.assign(new Error('Confira os campos destacados'), { fields: errors });
      const r = await api('POST', url, { data, consent: v.consent === 'on' }); documentos(r);
    }); };
  } else if (a.status === 'aguardando_assinatura') {
    if (!a.visto && !a.docs.length) return documentos(a);
    show(html`${head(a.company)}${steps(2)}<h1>Leia e assine o contrato</h1><p>Se algum dado estiver errado, <button class="link" id="fix">corrija seus dados</button> antes de assinar. <button class="link" id="ds">Ver ou enviar documentos</button></p>
      <div class="card mat">${paper(a.contract, null, a.contract_hash, [a.company, a.data.nome])}</div>
      <form class="card noprint" novalidate><h2>Assinatura eletrônica</h2><label class="check"><input type="checkbox" name="agree"><span>Li o contrato e concordo com todas as cláusulas.</span></label><br>
      ${field({ k: 'sign_name', label: 'Digite seu nome completo', wide: true, hint: 'Vamos registrar seu nome, CPF, a data, a hora e o endereço IP.' })}<br>${errorBox}<button class="btn pri">Assinar contrato</button></form>`);
    $('#fix').onclick = () => admission(a, true); $('#ds').onclick = () => documentos(a);
    $('form').onsubmit = e => { e.preventDefault(); busy(e.target, async () => { const v = values(e.target); admission(await api('POST', url + '/sign', { name: v.sign_name, agree: v.agree === 'on', hash: a.contract_hash })); }); };
  } else {
    show(html`${head(a.company)}${steps(4)}<div class="noprint"><h1>Contrato assinado</h1><p>O RH já recebeu. Guarde uma cópia: na janela de impressão, escolha “Salvar como PDF”.</p><p><button class="btn pri" id="pr">Imprimir ou salvar PDF</button></p>${a.status === 'assinado' && docsMissing(j.contract_type, a.docs).length ? html`<section class="card"><h2>Faltam documentos</h2><div id="docs"></div><p class="mute">${docsAviso}</p></section>` : ''}</div>
      <div class="card mat">${paper(a.contract, a.signature, a.contract_hash, [a.company, a.signature?.name || a.name])}</div>`);
    $('#pr').onclick = () => print(); if ($('#docs')) enviarDocs(a, $('#docs'));
  }
}
function announcement(a) {
  document.title = a.title;
  show(html`${head(a.company)}<article><h1>${a.title}</h1><p class="mute">Para ${a.name}, em ${dateTime(a.created_at)}</p><div class="body">${raw(renderText(a.body))}</div></article>
    ${a.confirmed_at ? html`<div class="note ok">Leitura confirmada em ${dateTime(a.confirmed_at)}.${a.reply ? html`<br>Sua resposta: ${a.reply}` : ''}</div>` : html`<form>${field(REPLY)}<br>${errorBox}<button class="btn pri">Li e estou ciente</button></form>`}`);
  if (!a.confirmed_at) $('form').onsubmit = e => { e.preventDefault(); busy(e.target, async () => { const reply = values(e.target).reply.trim(); await api('POST', '/public/announcement/' + token, { reply }); announcement({ ...a, reply, confirmed_at: new Date().toISOString() }); }); };
}
export async function mount(root, kind, tk) {
  app = root; token = tk; url = '/public/admission/' + tk;
  try { if (kind === 'admissao') admission(await api('GET', url)); else announcement(await api('GET', '/public/announcement/' + tk)); } catch (e) { fail(e); }
}
const at = () => /^#\/(admissao|comunicado)\/([\w-]+)$/.exec(location.hash);
const abrir = () => { const a = at(); if (a) mount(find('#app'), a[1], a[2]); else { app = find('#app'); fail(new Error('Este link está incompleto. Copie o endereço inteiro que você recebeu.')); } };
if (/\/link(\.html)?$/.test(location.pathname)) { abrir(); addEventListener('hashchange', abrir); }

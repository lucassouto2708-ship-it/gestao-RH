import { CONTRACT_TYPES, DOC_LABEL, MONTHS, TEMPLATE_VARS, addDays, sectionsFor, cleanPerson, contractVars, digits, docsMissing, fillTemplate, money, nextAnnual, renderText, today, daysBetween, fullYears, trialInfo, vacationInfo } from './shared.js';
import { html, raw, $, $$, api, toast, field, values, showErrors, errorBox, apiArquivo, paper, fmtDate, dateTime, baixar, csv } from './ui.js';
import { REPLY } from './public.js';
import { quadroDocs } from './docs.js';
import { abrirEmpresa, conectado, demo, entrar, esquecer, sair, temSessao } from './nuvem.js';
import { ICONS } from './icons.js';
import { agrupar, pizza, linha, colunas } from './charts.js';

const app = $('#app'), dlg = $('#dlg');
let me = {}, view = 0;
const NAV = [['', 'Painel'], ['contratacoes', 'Contratações', 'Admissão'], ['vagas', 'Vagas', 'Admissão'], ['modelos', 'Modelos de contrato', 'Admissão'], ['colaboradores', 'Colaboradores', 'Equipe'], ['comunicados', 'Comunicados', 'Equipe'], ['prazos', 'Férias e prazos', 'Equipe', 'relogio'], ['aniversarios', 'Aniversários', 'Equipe'], ['historico', 'Histórico', 'Empresa', 'historia'], ['ajustes', 'Ajustes', 'Empresa']];
// Funcionário: só o que é dele.
const NAV_F = [['meus', 'Comunicados', '', 'comunicados'], ['meusdados', 'Meus dados', '', 'pessoa'], ['meucontrato', 'Meu contrato', '', 'modelos']];
const NIVEL = { master: 'Master', gestor: 'Gestor', funcionario: 'Funcionário' };
const icon = k => raw(`<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg>`);
const navLink = (k, l, page, ic = k) => html`<a href="#/${k}" ${k === page ? raw('aria-current="page"') : ''}>${icon(ic || 'inicio')}${l}</a>`;
// Administrador geral (me.admin): vê todas as empresas clientes e entra em uma por vez (me.companyId).
const enter = async id => { abrirEmpresa(id); if (demo) await api('POST', '/companies/enter', { id }); me = await api('GET', '/me'); };
const base = () => me.linkBase || new URL('link.html#', location.href.split('#')[0]).href;
const first = n => n.split(' ')[0];
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
const wa = (phone, text) => { const d = digits(phone); return d.length >= 10 ? `https://wa.me/55${d}?text=${encodeURIComponent(text)}` : null; };
const waBtn = (phone, text, label = 'WhatsApp') => { const u = wa(phone, text); return u ? html`<a class="btn sm" target="_blank" rel="noopener" href="${u}">${icon('whats')}${label}</a>` : ''; };
async function copy(t) { try { await navigator.clipboard.writeText(t); toast('Link copiado'); } catch { prompt('Copie o link:', t); } }
const nome = (n, sub, tag = 'strong') => html`<span class="quem"><span class="av" aria-hidden="true">${n.trim().split(/\s+/).filter((_, i, a) => !i || i === a.length - 1).map(x => x[0]).join('').toUpperCase()}</span><span class="grow">${tag instanceof Object ? tag : html`<strong>${n}</strong>`}${sub ? html`<small>${sub}</small>` : ''}</span></span>`;
const kpi = (ic, n, label, extra = '', href) => { const c = html`<span class="ki">${icon(ic)}</span><span><b>${n}</b><span>${label}</span>${extra}</span>`; return href ? html`<a href="${href}">${c}</a>` : html`<div>${c}</div>`; };
const tit = (ic, t, x = '') => html`<h2>${icon(ic)}<span class="grow">${t}</span>${x}</h2>`;
const empty = t => html`<div class="empty">${t}</div>`;
const uniq = a => [...new Set(a.filter(Boolean))].sort((x, y) => x.localeCompare(y, 'pt-BR'));
const sel = (k, label, options, x = {}) => ({ k, label, type: 'select', options, noBlank: true, ...x });

/* ---------- janela ---------- */
function modal(title, body, { ok = 'Salvar', onOk, left } = {}) {
  dlg.innerHTML = String(html`<form novalidate><div class="dh"><h2 id="dlg-title">${title}</h2><button type="button" class="btn sm" data-x>Fechar</button></div><div class="db">${body}</div><div class="df">${left ? html`<span class="left">${left}</span>` : ''}${errorBox}${onOk ? html`<button class="btn pri">${ok}</button>` : ''}</div></form>`);
  const form = $('form', dlg);
  $('[data-x]', dlg).onclick = () => dlg.close();
  form.onsubmit = async e => {
    e.preventDefault(); if (!onOk) return;
    const b = $('.df .pri', form); b.disabled = true; showErrors(form);
    try { await onOk(values(form), form); dlg.close(); } catch (x) { showErrors(form, x); } finally { b.disabled = false; }
  };
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
  return form;
}
const confirmBox = (title, text, ok, fn) => modal(title, html`<p>${text}</p>`, { ok, onOk: fn });
const reload = msg => { if (msg) toast(msg); return route(); };

/* ---------- telas ---------- */
const VAC_FIELDS = () => [
  { k: 'title', label: 'Cargo', wide: true }, { k: 'department', label: 'Departamento', opt: true }, { k: 'quantity', label: 'Quantidade de vagas', type: 'number', min: 1, def: 1 },
  sel('contract_type', 'Vínculo', CONTRACT_TYPES), sel('priority', 'Prioridade', ['Alta', 'Média', 'Baixa'], { def: 'Média' }), sel('reason', 'Motivo', ['Aumento de quadro', 'Substituição', 'Temporária']),
  { k: 'salary', label: 'Salário previsto', type: 'money', opt: true, ph: '3.500,00' }, { k: 'opened_at', label: 'Abertura', type: 'date', def: today() }, { k: 'deadline', label: 'Preencher até', type: 'date', opt: true },
  sel('status', 'Situação', ['Aberta', 'Pausada', 'Preenchida', 'Cancelada']), { k: 'notes', label: 'Observações', type: 'textarea', rows: 3, wide: true, opt: true }];
const dec = n => n == null ? '' : n.toFixed(2).replace('.', ',');
const moneyIn = n => n == null ? '' : n.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
function vacancyForm(v) {
  const form = modal(v ? 'Editar vaga' : 'Nova vaga', html`<div class="grid">${VAC_FIELDS().map(f => field(f, v ? (f.k === 'salary' ? moneyIn(v.salary) : v[f.k]) : undefined))}</div>`, {
    left: v && html`<button type="button" class="btn del" id="rm">${icon('lixo')}Excluir</button>`,
    onOk: async b => { await api(v ? 'PUT' : 'POST', '/vacancies' + (v ? '/' + v.id : ''), b); reload('Vaga salva'); } });
  if (v) $('#rm', form).onclick = () => confirmBox('Excluir vaga', `A vaga de ${v.title} será apagada.`, 'Excluir vaga', async () => { await api('DELETE', '/vacancies/' + v.id); reload('Vaga excluída'); });
}
const vacTag = v => v.overdue ? html`<span class="tag bad">Atrasada</span>` : html`<span class="tag ${{ Preenchida: 'ok', Pausada: 'warn', Cancelada: 'off' }[v.status] || ''}">${v.status}</span>`;

const ST = { aguardando_dados: ['Aguardando dados', 'warn'], aguardando_assinatura: ['Aguardando assinatura', 'warn'], assinado: ['Assinado, falta efetivar', ''], efetivado: ['Contratado', 'ok'], cancelado: ['Cancelada', 'off'] };
const admTag = a => a.expired ? html`<span class="tag bad">Link expirado</span>` : html`<span class="tag ${ST[a.status][1]}">${ST[a.status][0]}</span>`;
const admMsg = a => `Olá, ${first(a.name)}! Para seguir com sua contratação${me.company.razao ? ' em ' + me.company.razao : ''}, abra este link, preencha seus dados, envie os documentos e confira o contrato: ${base()}/admissao/${a.token}`;
const docMsg = (a, l) => `Olá, ${first(a.name)}! Para concluir sua contratação${me.company.razao ? ' em ' + me.company.razao : ''}, falta enviar: ${docsMissing(a.job.contract_type, l).join(', ')}. Envie por este link: ${base()}/admissao/${a.token}`;
/** Documentos guardados: abre foto na tela e baixa PDF. */
async function abrirDoc(d) {
  const b = await apiArquivo('/docs/' + d.id); if (!d.mime.startsWith('image/')) return baixar(d.name, d.mime, b);
  const u = URL.createObjectURL(b), v = $('#ver'); v.innerHTML = String(html`<div class="dh"><h2>${d.name}</h2><div class="row"><button class="btn sm" data-bx>${icon('baixar')}Baixar</button><button class="btn sm" data-fx>Fechar</button></div></div><img src="${u}" alt="${DOC_LABEL[d.kind]}">`);
  $('[data-bx]', v).onclick = () => baixar(d.name, d.mime, b); $('[data-fx]', v).onclick = () => v.close(); v.onclose = () => { URL.revokeObjectURL(u); v.innerHTML = ''; }; v.showModal();
}
const docsDe = (el, url, type, list, mudou) => quadroDocs(el, { type, list, mudou, abrir: abrirDoc, enviar: (k, f) => api('POST', `${url}/docs?tipo=${k}&nome=${encodeURIComponent(f.name)}`, f), remover: id => api('DELETE', '/docs/' + id) });
async function docsColaborador(e) { const l = await api('GET', `/employees/${e.id}/docs`); docsDe($('#dc', modal(`Documentos de ${e.name}`, html`<div id="dc"></div>`)), '/employees/' + e.id, e.contract_type, l); }
const bday = e => ({ e, ...nextAnnual(e.birth_date) });
const bdayMsg = e => `Feliz aniversário, ${first(e.name)}! ${me.company.razao ? 'Toda a equipe ' + me.company.razao : 'Toda a equipe'} deseja a você um ótimo dia.`;
const bdayItem = (b, curto) => { const [, m, d] = b.date.split('-'); return html`<li><div class="day ${b.days === 0 ? 'now' : ''}"><i>${MONTHS[m - 1].slice(0, 3)}</i><b>${+d}</b></div><div class="grow"><strong>${b.e.name}</strong><small>${curto ? '' : `${b.years} anos, `}${b.days === 0 ? 'é hoje!' : b.days === 1 ? 'amanhã' : `em ${b.days} dias`}</small></div>${b.days === 0 && !curto ? waBtn(b.e.phone, bdayMsg(b.e), 'Parabéns') : ''}</li>`; };

let periodo = '12m';
const pages = {
  async clientes() {
    const l = await api('GET', '/companies'), sum = k => l.reduce((s, c) => s + c[k], 0);
    return [html`<div class="top"><h1>Empresas clientes</h1><button class="btn pri" id="nc">${icon('mais')}Nova empresa</button></div>
      <div class="kpis">${kpi('clientes', l.filter(c => c.active).length, 'empresas ativas')}${kpi('colaboradores', sum('employees'), 'colaboradores')}${kpi('vagas', sum('vacancies'), 'vagas a preencher')}${kpi('contratacoes', sum('admissions'), 'contratações em andamento')}</div>
      <div class="filters"><input id="q" type="search" placeholder="Buscar por nome ou CNPJ" aria-label="Buscar empresa"></div><section class="card scroll" id="out"></section>`, () => {
      const draw = () => {
        const t = $('#q').value.toLowerCase(), f = l.filter(c => `${c.razao} ${c.cnpj}`.toLowerCase().includes(t));
        $('#out').innerHTML = String(f.length ? html`<table><thead><tr><th>Empresa</th><th class="num">Colaboradores</th><th class="num">Vagas</th><th class="num">Contratações</th><th>Situação</th><th></th></tr></thead><tbody>${f.map(c => html`<tr><td><button class="link" data-in="${c.id}">${c.razao}</button><small>${c.cnpj}</small></td><td class="num">${c.employees}</td><td class="num">${c.vacancies}</td><td class="num">${c.admissions}</td><td><span class="tag ${c.active ? 'ok' : 'off'}">${c.active ? 'Ativa' : 'Suspensa'}</span></td><td><button class="btn sm" data-sus="${c.id}">${c.active ? 'Suspender' : 'Reativar'}</button></td></tr>`)}</tbody></table>` : empty(l.length ? 'Nenhuma empresa encontrada.' : 'Cadastre sua primeira empresa cliente.'));
        $$('[data-in]').forEach(b => b.onclick = async () => { await enter(+b.dataset.in); location.hash = '#/'; });
        $$('[data-sus]').forEach(b => b.onclick = () => { const c = l.find(x => x.id === +b.dataset.sus); confirmBox(c.active ? 'Suspender empresa' : 'Reativar empresa', c.active ? `A equipe de ${c.razao} não conseguirá entrar. Os dados ficam guardados.` : `A equipe de ${c.razao} volta a ter acesso.`, c.active ? 'Suspender' : 'Reativar', async () => { await api('PUT', '/companies/' + c.id, { active: !c.active }); reload('Empresa atualizada'); }); });
      };
      draw(); $('#q').oninput = draw;
      $('#nc').onclick = () => modal('Nova empresa', html`<fieldset><legend>Empresa</legend><div class="grid">${[{ k: 'razao', label: 'Razão social', wide: true }, { k: 'cnpj', label: 'CNPJ', type: 'cnpj' }].map(f => field(f))}</div></fieldset><fieldset><legend>Primeiro acesso do cliente</legend><div class="grid">${[{ k: 'name', label: 'Nome do responsável' }, { k: 'email', label: 'E-mail', type: 'email' }, { k: 'password', label: 'Senha provisória', type: 'password', ac: 'new-password', hint: 'Mínimo de 10 caracteres' }].map(f => field(f))}</div></fieldset><p class="mute">Esta pessoa verá somente os dados da própria empresa.</p>`, { ok: 'Cadastrar empresa', onOk: async b => { await api('POST', '/companies', b); reload('Empresa cadastrada'); } });
    }];
  },
  async ''() {
    const [emp, vac, adm, ann, off] = await Promise.all(['/employees', '/vacancies', '/admissions', '/announcements', '/time-off'].map(p => api('GET', p)));
    const P = prazos(emp, off), varios = (l, um, muitos, c) => l.length > 3 ? [[c, 'relogio', `${l.length} pessoas`, muitos, go('#/prazos', 'Ver')]] : l.map(x => [c, 'relogio', x.e.name, um(x), go('#/prazos', 'Resolver')]);
    const act = emp.filter(e => e.status === 'Ativo'), openV = vac.filter(v => v.remaining > 0 && v.status === 'Aberta'), openA = adm.filter(a => !['efetivado', 'cancelado'].includes(a.status));
    const bd = act.filter(e => e.birth_date).map(bday).filter(b => b.days <= 30).sort((a, b) => a.days - b.days);
    const go = (href, label) => html`<a class="btn sm" href="${href}">${label}</a>`;
    const todo = [
      ...(me.company.razao ? [] : [['bad', 'clientes', 'Dados da empresa em branco', 'Os contratos saem incompletos', go('#/ajustes', 'Preencher')]]),
      ...openA.filter(a => a.status === 'assinado').map(a => ['', 'contratacoes', a.name, 'Contrato assinado, falta efetivar', go('#/contratacoes/' + a.id, 'Conferir')]),
      ...openA.filter(a => a.expired).map(a => ['bad', 'link', a.name, 'Link expirado', go('#/contratacoes/' + a.id, 'Gerar novo')]),
      ...openV.filter(v => v.overdue).map(v => ['bad', 'alerta', v.title, `Vaga atrasada, era ${fmtDate(v.deadline).slice(0, 5)}`, go('#/contratacoes/nova/' + v.id, 'Contratar')]),
      ...varios(P.exp.filter(x => x.days <= 15), expTexto, 'Fim de experiência', 'sun'), ...varios(P.late, ferTexto, 'Férias fora do prazo', 'bad'), ...varios(P.soon, ferTexto, 'Férias a marcar', 'sun'),
      ...(P.unknown.length ? [['', 'calendario', plural(P.unknown.length, 'pessoa', 'pessoas'), 'Falta informar as férias já tiradas', go('#/prazos', 'Informar')]] : []),
      ...bd.filter(b => b.days === 0).map(b => ['sun', 'aniversarios', b.e.name, 'Aniversário hoje', waBtn(b.e.phone, bdayMsg(b.e), 'Parabéns')]),
    ];
    const H = today(), ano = +H.slice(0, 4), anos = [...new Set(emp.flatMap(e => [e.hired_at, e.left_at]).filter(d => d && d <= H).map(d => +d.slice(0, 4)).concat(ano))].sort((a, b) => b - a).slice(0, 6);
    if (periodo !== '12m' && !anos.includes(+periodo)) periodo = '12m';
    const passou = d => `${+d.slice(0, 4) - 1}${d.slice(4)}`;
    const ativosEm = d => emp.filter(e => e.hired_at && e.hired_at <= d && (e.status === 'Ativo' || (e.left_at && e.left_at > d))).length;
    const entre = (k, a, b) => emp.filter(e => e[k] && e[k] >= a && e[k] <= b).length;
    const giro = (a, b) => { const m = (ativosEm(addDays(a, -1)) + ativosEm(b)) / 2; return m ? (entre('hired_at', a, b) + entre('left_at', a, b)) / 2 / m * 100 : null; };
    const dif = (x, y, u = '') => { if (x == null || y == null) return ''; const d = Math.round((x - y) * 10) / 10; return html`<small class="dif" title="Comparado com ${periodo === '12m' ? 'os 12 meses anteriores' : `o mesmo período de ${periodo - 1}`}">${d ? icon(d > 0 ? 'sobe' : 'desce') : ''}${d ? Math.abs(d).toLocaleString('pt-BR') + u : 'Igual'}${u && d ? '' : ` vs. ${periodo === '12m' ? 'anterior' : periodo - 1}`}</small>`; };
    const semData = act.filter(e => !e.hired_at).length, futuros = act.filter(e => e.hired_at > H).length;
    const draw = () => {
      const de = periodo === '12m' ? (([y, m]) => m === 12 ? `${y}-01-01` : `${y - 1}-${String(m + 1).padStart(2, '0')}-01`)(H.split('-').map(Number)) : `${periodo}-01-01`, ate = periodo === '12m' || +periodo === ano ? H : `${periodo}-12-31`;
      const pts = []; for (let [y, m] = de.split('-').map(Number); `${y}-${String(m).padStart(2, '0')}` <= ate.slice(0, 7); m === 12 ? (y++, m = 1) : m++) { const k = `${y}-${String(m).padStart(2, '0')}`, fim = addDays(m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`, -1), f = fim < ate ? fim : ate; pts.push({ curto: MONTHS[m - 1].slice(0, 3), longo: `${MONTHS[m - 1]} de ${y}`, ativos: ativosEm(f), v: [entre('hired_at', k + '-01', f), entre('left_at', k + '-01', f)] }); }
      const a1 = passou(de), a2 = passou(ate), G = giro(de, ate), encerrado = ate !== H;
      $('#kp').innerHTML = String(html`${kpi('colaboradores', encerrado ? ativosEm(ate) : act.length, encerrado ? `ativos no fim de ${periodo}` : 'colaboradores ativos', dif(ativosEm(ate), ativosEm(a2)), '#/colaboradores')}${kpi('entrou', entre('hired_at', de, ate), 'admissões', dif(entre('hired_at', de, ate), entre('hired_at', a1, a2)))}${kpi('saiu', entre('left_at', de, ate), 'desligamentos', dif(entre('left_at', de, ate), entre('left_at', a1, a2)))}${kpi('giro', G == null ? 'Sem dados' : G.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%', html`<span title="Média de entradas e saídas dividida pela média de pessoas no período">rotatividade</span>`, dif(G, giro(a1, a2), ' p.p.'))}${kpi('vagas', openV.reduce((s, v) => s + v.remaining, 0), 'vagas a preencher hoje', '', '#/vagas')}`);
      linha($('#g1'), pts.map(p => ({ ...p, v: p.ativos }))); colunas($('#g2'), pts, ['Admissões', 'Desligamentos']);
      const local = s => new Date(s).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
      const ev = [...emp.flatMap(e => [[e.hired_at, 'entrou', e.name, `Entrou${e.role ? ' como ' + e.role : ''}`], [e.left_at, 'saiu', e.name, 'Saiu da empresa']]), ...vac.map(v => [v.opened_at, 'vagas', v.title, `Vaga aberta (${v.quantity})`]), ...ann.map(a => [local(a.created_at), 'comunicados', a.title, 'Comunicado enviado'])].filter(x => x[0] && x[0] >= de && x[0] <= ate).sort((a, b) => b[0].localeCompare(a[0]));
      const lista = n => { let mes = ''; $('#hist').innerHTML = String(ev.length ? html`<ul class="linha">${ev.slice(0, n).map(([d, ic, t, x]) => { const m = d.slice(0, 7), h = m !== mes; mes = m; return html`${h ? html`<li class="mes">${MONTHS[+m.slice(5) - 1]} de ${m.slice(0, 4)}</li>` : ''}<li><span class="ki ${ic}">${icon(ic)}</span><span class="grow"><strong>${t}</strong><small>${x}</small></span><time datetime="${d}">${fmtDate(d).slice(0, 5)}</time></li>`; })}</ul>${ev.length > n ? html`<button class="btn sm" id="tudo">Ver tudo (${ev.length})</button>` : ''}` : empty('Nada registrado neste período.')); if ($('#tudo')) $('#tudo').onclick = () => lista(ev.length); };
      lista(4);
    };
    const corte = { role: 'Sem cargo', department: 'Sem departamento', contract_type: 'Sem vínculo' };
    return [html`<div class="top"><h1>Painel</h1><div class="row"><select id="per" class="sel" aria-label="Período"><option value="12m">Últimos 12 meses</option>${anos.map(a => html`<option value="${a}" ${String(a) === periodo ? raw('selected') : ''}>${a}</option>`)}</select><a class="btn pri" href="#/contratacoes/nova">${icon('entrou')}Contratar</a></div></div>
      ${emp.length ? html`<div class="kpis" id="kp"></div>` : ''}
      ${todo.length ? html`<section class="card">${tit('alerta', 'Precisa de atenção')}<ul class="todo">${todo.map(([c, ic, t, d, b]) => html`<li><span class="ki ${c}">${icon(ic)}</span><div class="grow"><strong>${t}</strong><small>${d}</small></div>${b}</li>`)}</ul></section>` : ''}
      ${emp.length ? html`<div class="duo"><section class="card">${tit('pizza', 'Equipe hoje', html`<span class="seg" role="group" aria-label="Dividir por">${[['role', 'Cargo'], ['department', 'Setor'], ['contract_type', 'Vínculo']].map(([k, l]) => html`<button data-corte="${k}" aria-pressed="${k === 'role'}">${l}</button>`)}</span>`)}<div id="g0">${empty('Nenhum colaborador ativo.')}</div></section>
      <section class="card">${tit('linha', 'Colaboradores ativos')}<div id="g1"></div>${semData || futuros ? html`<p class="mute">Fora do gráfico: ${[semData && `${semData} sem data de admissão`, futuros && `${futuros} com início futuro`].filter(Boolean).join(' e ')}.</p>` : ''}</section></div>
      <div class="duo"><section class="card">${tit('colunas', 'Entradas e saídas')}<div id="g2"></div></section><section class="card">${tit('historia', 'O que aconteceu')}<div id="hist"></div></section></div>` : html`<section class="card">${empty(html`Cadastre ou importe sua equipe para ver os gráficos. <a href="#/colaboradores">Ir para Colaboradores</a>`)}</section>`}
      <div class="trio"><section class="card">${tit('contratacoes', 'Em contratação')}${openA.length ? html`<ul class="list">${openA.slice(0, 5).map(a => html`<li>${nome(a.name, a.job.role, html`<a href="#/contratacoes/${a.id}"><strong>${a.name}</strong></a>`)}${admTag(a)}</li>`)}</ul>` : empty('Ninguém no momento.')}</section>
      <section class="card">${tit('vagas', 'Vagas abertas')}${openV.length ? html`<ul class="list">${sortVac(openV).slice(0, 5).map(v => html`<li><div class="grow"><strong>${v.title}</strong><small>${v.deadline ? 'Até ' + fmtDate(v.deadline) : 'Sem prazo'}</small></div>${v.overdue ? vacTag(v) : ''}<b class="qt" title="Vagas a preencher">${v.remaining}</b></li>`)}</ul>` : empty('Nenhuma vaga aberta.')}</section>
      <section class="card">${tit('aniversarios', 'Aniversários')}${bd.length ? html`<ul class="list">${bd.slice(0, 5).map(b => bdayItem(b, true))}</ul>` : empty('Nenhum nos próximos 30 dias.')}</section></div>`, () => {
      if (!emp.length) return;
      const fatia = k => { if (act.length) pizza($('#g0'), agrupar(act.map(e => e[k]), corte[k]), act.length === 1 ? 'pessoa' : 'pessoas'); };
      $$('[data-corte]').forEach(b => b.onclick = () => { $$('[data-corte]').forEach(o => o.setAttribute('aria-pressed', o === b)); fatia(b.dataset.corte); });
      fatia('role'); draw(); $('#per').onchange = e => { periodo = e.target.value; draw(); };
    }];
  },

  async vagas() {
    const all = await api('GET', '/vacancies');
    const draw = () => {
      const st = $('#fs').value, dp = $('#fd').value;
      const list = sortVac(all.filter(v => (st === 'pend' ? v.remaining > 0 : !st || v.status === st) && (!dp || v.department === dp)));
      const by = {}; for (const v of list) { const g = by[v.department || 'Sem departamento'] ??= { q: 0, f: 0, r: 0, p: 0 }; g.q += v.quantity; g.f += v.filled; g.r += v.remaining; g.p += v.in_progress; }
      $('#out').innerHTML = String(list.length ? html`<section class="card scroll"><table><thead><tr><th>Cargo</th><th>Situação</th><th>Prioridade</th><th class="num">Faltam</th><th class="num">Em contratação</th><th class="num">Dias aberta</th><th>Prazo</th><th class="noprint"></th></tr></thead><tbody>${list.map(v => html`<tr><td><button class="link" data-v="${v.id}">${v.title}</button><small>${[v.department, v.contract_type, v.reason].filter(Boolean).join(', ')}</small></td><td>${vacTag(v)}</td><td>${v.priority}</td><td class="num"><strong>${v.remaining}</strong> de ${v.quantity}</td><td class="num">${v.in_progress}</td><td class="num">${v.remaining ? v.days_open : ''}</td><td>${fmtDate(v.deadline) || 'Sem prazo'}</td><td class="noprint">${v.remaining && v.status === 'Aberta' ? html`<a class="btn sm" href="#/contratacoes/nova/${v.id}">${icon('entrou')}Contratar</a>` : ''}</td></tr>`)}</tbody></table></section>
        <section class="card scroll">${tit('colunas', 'Resumo por departamento')}<table><thead><tr><th>Departamento</th><th class="num">Solicitadas</th><th class="num">Preenchidas</th><th class="num">Em contratação</th><th class="num">Faltam</th></tr></thead><tbody>${Object.entries(by).sort((a, b) => b[1].r - a[1].r).map(([d, g]) => html`<tr><td>${d}</td><td class="num">${g.q}</td><td class="num">${g.f}</td><td class="num">${g.p}</td><td class="num"><strong>${g.r}</strong></td></tr>`)}</tbody></table></section>`
        : html`<section class="card">${empty(all.length ? 'Nenhuma vaga com esse filtro.' : 'Cadastre a primeira vaga para acompanhar o que falta preencher.')}</section>`);
      $$('[data-v]').forEach(b => b.onclick = () => vacancyForm(all.find(v => v.id === +b.dataset.v)));
    };
    return [html`<div class="top"><h1>Relatório de vagas</h1><div class="row noprint"><button class="btn" id="pr">${icon('imprimir')}Imprimir</button><button class="btn" id="csv">${icon('baixar')}Planilha</button><button class="btn pri" id="nv">${icon('mais')}Nova vaga</button></div></div><p class="printonly">${me.company.razao || ''} Emitido em ${fmtDate(today())}</p>
      <div class="filters noprint"><select id="fs" aria-label="Situação"><option value="pend">A preencher</option><option value="">Todas</option>${['Aberta', 'Pausada', 'Preenchida', 'Cancelada'].map(s => html`<option>${s}</option>`)}</select><select id="fd" aria-label="Departamento"><option value="">Todos os departamentos</option>${uniq(all.map(v => v.department)).map(d => html`<option>${d}</option>`)}</select></div><div id="out"></div>`,
      () => { draw(); $('#fs').onchange = $('#fd').onchange = draw; $('#nv').onclick = () => vacancyForm(); $('#pr').onclick = () => print();
        $('#csv').onclick = () => baixar('relatorio-vagas.csv', 'text/csv;charset=utf-8', csv(['Cargo', 'Departamento', 'Vínculo', 'Prioridade', 'Motivo', 'Situação', 'Quantidade', 'Preenchidas', 'Faltam', 'Em contratação', 'Abertura', 'Prazo', 'Dias em aberto', 'Atrasada', 'Salário'], all.map(v => [v.title, v.department, v.contract_type, v.priority, v.reason, v.status, v.quantity, v.filled, v.remaining, v.in_progress, fmtDate(v.opened_at), fmtDate(v.deadline), v.remaining ? v.days_open : '', v.overdue ? 'Sim' : 'Não', dec(v.salary)]))); }];
  },

  async contratacoes(id, extra) {
    if (id === 'nova') return newAdmission(extra);
    if (id) return admissionPage(id);
    const l = await api('GET', '/admissions');
    return html`<div class="top"><h1>Contratações</h1><a class="btn pri" href="#/contratacoes/nova">${icon('entrou')}Contratar</a></div>${l.length ? [['Em andamento', l.filter(a => !['efetivado', 'cancelado'].includes(a.status))], ['Encerradas', l.filter(a => ['efetivado', 'cancelado'].includes(a.status))]].filter(g => g[1].length).map(([t, l]) => html`<section class="card"><h2>${t} (${l.length})</h2><table><thead><tr><th>Pessoa</th><th>Vínculo</th><th>Início</th><th>Forma</th><th>Situação</th></tr></thead><tbody>${l.map(a => html`<tr><td>${nome(a.name, a.job.role, html`<a href="#/contratacoes/${a.id}"><strong>${a.name}</strong></a>`)}</td><td>${a.job.contract_type}</td><td>${fmtDate(a.job.start_date)}</td><td>${a.origin === 'link' ? html`<span class="ci">${icon('link')}Link</span>` : html`<span class="ci">${icon('teclado')}RH</span>`}</td><td>${admTag(a)}</td></tr>`)}</tbody></table></section>`) : empty('Envie um link para a pessoa preencher os dados ou preencha você mesmo.')}`;
  },

  async comunicados(id) {
    if (id === 'novo') return newAnnouncement();
    if (id) return announcementPage(id);
    const l = await api('GET', '/announcements');
    return html`<div class="top"><h1>Comunicados</h1><a class="btn pri" href="#/comunicados/novo">${icon('mais')}Novo comunicado</a></div><section class="card scroll">${l.length ? html`<table><thead><tr><th>Título</th><th>Para</th><th>Enviado em</th><th class="num">Abriram</th><th class="num">Confirmaram</th></tr></thead><tbody>${l.map(a => html`<tr><td><a href="#/comunicados/${a.id}"><strong>${a.title}</strong></a><small>Por ${a.author}</small></td><td>${a.audience}</td><td>${dateTime(a.created_at)}</td><td class="num">${a.opened} de ${a.total}</td><td class="num">${a.confirmed} de ${a.total}</td></tr>`)}</tbody></table>` : empty('Nenhum comunicado ainda.')}</section>`;
  },

  async colaboradores() {
    const all = await api('GET', '/employees');
    const draw = () => {
      const t = $('#q').value.toLowerCase(), dp = $('#fd').value, st = $('#fs').value;
      const l = all.filter(e => (!st || e.status === st) && (!dp || e.department === dp) && (!t || `${e.name} ${e.role} ${e.cpf} ${e.email}`.toLowerCase().includes(t)));
      $('#n').textContent = plural(l.length, 'pessoa', 'pessoas');
      $('#out').innerHTML = String(l.length ? html`<table><thead><tr><th>Nome</th><th>Setor</th><th>Vínculo</th><th>Admissão</th><th>Contato</th>${st ? '' : html`<th>Situação</th>`}</tr></thead><tbody>${l.map(e => { const w = wa(e.phone, `Olá, ${first(e.name)}!`); return html`<tr><td>${nome(e.name, e.role, html`<button class="link" data-e="${e.id}">${e.name}</button>`)}</td><td>${e.department}</td><td>${e.contract_type}</td><td>${fmtDate(e.hired_at)}</td><td>${w || e.email ? html`<span class="row">${w ? html`<a class="ib" href="${w}" target="_blank" rel="noopener" title="${e.phone}" aria-label="WhatsApp de ${e.name}, ${e.phone}">${icon('whats')}</a>` : ''}${e.email ? html`<a class="ib" href="mailto:${e.email}" title="${e.email}" aria-label="E-mail de ${e.name}, ${e.email}">${icon('email')}</a>` : ''}</span>` : ''}</td>${st ? '' : html`<td><span class="tag ${e.status === 'Ativo' ? 'ok' : 'off'}">${e.status}</span></td>`}</tr>`; })}</tbody></table>` : empty(all.length ? 'Ninguém encontrado com esse filtro.' : 'Cadastre quem já trabalha na empresa ou importe uma planilha.'));
      $$('[data-e]').forEach(b => b.onclick = () => employeeForm(all.find(e => e.id === +b.dataset.e)));
    };
    return [html`<div class="top"><h1>Colaboradores</h1><div class="row"><button class="btn" id="csv">${icon('baixar')}Planilha</button><button class="btn" id="im">${icon('subir')}Importar planilha</button><button class="btn pri" id="nv">${icon('entrou')}Cadastrar colaborador</button></div></div>
      <div class="filters"><input id="q" type="search" placeholder="Buscar por nome, cargo ou CPF" aria-label="Buscar"><select id="fd" aria-label="Departamento"><option value="">Todos os departamentos</option>${uniq(all.map(v => v.department)).map(d => html`<option>${d}</option>`)}</select><select id="fs" aria-label="Situação"><option>Ativo</option><option>Desligado</option><option value="">Todos</option></select><span class="mute" id="n" role="status"></span></div><section class="card scroll" id="out"></section>`,
      () => { draw(); $('#csv').onclick = () => baixar('colaboradores.csv', 'text/csv;charset=utf-8', csv(['Nome', 'CPF', 'E-mail', 'Telefone', 'Nascimento', 'Cargo', 'Departamento', 'Vínculo', 'Salário', 'Admissão', 'Situação', 'Desligamento'], all.map(e => [e.name, e.cpf, e.email, e.phone, fmtDate(e.birth_date), e.role, e.department, e.contract_type, dec(e.salary), fmtDate(e.hired_at), e.status, fmtDate(e.left_at)])));
        $('#q').oninput = $('#fd').onchange = $('#fs').onchange = draw; $('#nv').onclick = () => employeeForm(); $('#im').onclick = importForm; }];
  },

  async aniversarios() {
    const emp = (await api('GET', '/employees')).filter(e => e.status === 'Ativo');
    const has = emp.filter(e => e.birth_date), cur = +today().slice(5, 7);
    const now = has.map(bday).filter(b => b.days <= 30).sort((a, b) => a.days - b.days);
    const works = emp.filter(e => e.hired_at && e.hired_at < today()).map(e => ({ e, ...nextAnnual(e.hired_at) })).filter(b => b.days <= 30 && b.years > 0).sort((a, b) => a.days - b.days);
    const miss = emp.length - has.length;
    return [html`<div class="top"><h1>Aniversários</h1>${has.length ? html`<button class="btn" id="ics">${icon('calendario')}Agenda</button>` : ''}</div>
      ${miss ? html`<div class="note">${plural(miss, 'colaborador está', 'colaboradores estão')} sem data de nascimento. <a href="#/colaboradores">Completar cadastro</a></div>` : ''}
      <div class="cols"><section class="card">${tit('aniversarios', 'Próximos 30 dias')}${now.length ? html`<ul class="list">${now.map(bdayItem)}</ul>` : empty('Ninguém faz aniversário nos próximos 30 dias.')}</section>
      <section class="card">${tit('relogio', 'Tempo de empresa')}${works.length ? html`<ul class="list">${works.map(b => html`<li><div class="grow"><strong>${b.e.name}</strong><small>Completa ${plural(b.years, 'ano', 'anos')} em ${fmtDate(b.date)}</small></div></li>`)}</ul>` : empty('Nenhuma data nos próximos 30 dias.')}</section></div>
      <section class="card">${tit('calendario', 'Ano todo')}<dl class="months">${MONTHS.map((m, i) => { const l = has.filter(e => +e.birth_date.slice(5, 7) === i + 1).sort((a, b) => a.birth_date.slice(8) - b.birth_date.slice(8)); return html`<div class="${i + 1 === cur ? 'cur' : ''}"><dt>${m[0].toUpperCase() + m.slice(1)}</dt><dd>${l.length ? l.map(e => html`<span><b>${+e.birth_date.slice(8)}</b>${e.name}</span>`) : html`<span class="mute">Ninguém</span>`}</dd></div>`; })}</dl></section>`, () => { if ($('#ics')) $('#ics').onclick = () => baixar('aniversarios.ics', 'text/calendar;charset=utf-8', agenda(has)); }];
  },

  async modelos(id) {
    const l = await api('GET', '/templates');
    if (id) return templatePage(id === 'novo' ? null : l.find(t => t.id === +id));
    return html`<div class="top"><h1>Modelos de contrato</h1><a class="btn pri" href="#/modelos/novo">${icon('mais')}Novo modelo</a></div><div class="note">Peça a revisão de um advogado antes de usar os modelos.</div><section class="card">${l.length ? html`<ul class="list">${l.map(t => html`<li>${icon('modelos')}<a class="grow" href="#/modelos/${t.id}"><strong>${t.name}</strong></a><span class="tag">${t.contract_type}</span></li>`)}</ul>` : empty('Crie um modelo para gerar contratos.')}</section>`;
  },

  async ajustes() {
    const c = me.company;
    return [html`<div class="top"><h1>Ajustes</h1></div><div class="cols wide"><form class="card" id="co" novalidate>${tit('clientes', 'Dados da empresa')}<div class="grid">${[{ k: 'razao', label: 'Razão social', wide: true }, { k: 'cnpj', label: 'CNPJ', type: 'cnpj' }, { k: 'cidade', label: 'Cidade/UF', ph: 'São Paulo/SP' }, { k: 'endereco', label: 'Endereço completo', wide: true }, { k: 'representante', label: 'Quem assina pela empresa' }, { k: 'representante_cpf', label: 'CPF de quem assina', type: 'cpf' }].map(f => field(f, c[f.k]))}</div><br>${errorBox}<button class="btn pri">Salvar empresa</button></form>
      <div><section class="card">${tit('chave', 'Seu acesso')}<p>${me.user.name}${me.user.email ? html`<br><span class="mute">${me.user.email}</span>` : ''}</p><button class="btn" id="pw">${icon('chave')}Trocar minha senha</button>${me.admin ? html` <a class="btn" href="#/usuarios">${icon('colaboradores')}Usuários</a>` : html`<p class="mute"><br>Para criar ou bloquear acessos da equipe, fale com o administrador.</p>`}</section>
      <section class="card">${tit('email', 'Envio de e-mail')}<p>${me.mail ? 'Ativo. Os comunicados saem automaticamente.' : 'Desativado. Envie os links por WhatsApp ou peça ao administrador para ativar.'}</p></section></div></div>`,
      () => {
        $('#co').onsubmit = async e => { e.preventDefault(); showErrors(e.target); try { me.company = await api('PUT', '/company', values(e.target)); reload('Empresa salva'); } catch (x) { showErrors($('#co'), x); } };
        $('#pw').onclick = senhaBox;
      }];
  },
};
const sortVac = l => { const p = { Alta: 0, Média: 1, Baixa: 2 }; return [...l].sort((a, b) => b.overdue - a.overdue || p[a.priority] - p[b.priority] || (a.deadline || '9').localeCompare(b.deadline || '9')); };

/* ---------- colaborador ---------- */
const personFields = (type, data, keepReq = []) => sectionsFor(type).map(s => html`<fieldset><legend>${s.title}</legend><div class="grid">${s.fields.map(f => field({ ...f, opt: !keepReq.includes(f.k), def: undefined }, data[f.k]))}</div></fieldset>`);
function employeeForm(e) {
  const f = modal(e ? e.name : 'Cadastrar colaborador', html`<fieldset><legend>Vínculo</legend><div class="grid">${[{ k: 'role', label: 'Cargo', opt: true }, { k: 'department', label: 'Departamento', opt: true }, sel('contract_type', 'Tipo', CONTRACT_TYPES), { k: 'salary', label: 'Salário', type: 'money', opt: true, ph: '3.500,00' }, { k: 'hired_at', label: 'Admissão', type: 'date', opt: true }, { k: 'trial_days', label: 'Dias de experiência', type: 'number', min: 1, max: 90, opt: true, hint: e?.trial_extra ? `Mais ${e.trial_extra} de prorrogação` : 'Para avisar quando terminar' }, sel('status', 'Situação', ['Ativo', 'Desligado']), { k: 'left_at', label: 'Data do desligamento', type: 'date', opt: true }].map(x => field(x, e ? (x.k === 'salary' ? moneyIn(e.salary) : e[x.k]) : undefined))}</div></fieldset><div id="pf"></div>`, {
    onOk: async b => { await api(e ? 'PUT' : 'POST', '/employees' + (e ? '/' + e.id : ''), { ...b, data: b }); reload('Colaborador salvo'); } });
  const draw = d => { $('#pf', f).innerHTML = String(personFields(f.elements.contract_type.value, d, ['nome']).join('')); };
  draw(e?.data || {});
  f.elements.contract_type.onchange = () => draw({ ...e?.data, ...values(f) });
  const left = () => { $('[data-f=left_at]', f).hidden = f.elements.status.value !== 'Desligado'; }; left(); f.elements.status.onchange = left;
  if (e) $('.df', f).insertAdjacentHTML('afterbegin', `<span class="left"><a class="btn" href="#/historico/${encodeURIComponent(e.name)}">${icon('historia')}Histórico</a> <button type="button" class="btn" id="dcs">${icon('modelos')}Documentos</button></span>`), $('#dcs', f).onclick = () => docsColaborador(e).catch(x => toast(x.message));
}
function parseCSV(t) {
  t = t.replace(/^\ufeff/, ''); const l0 = t.split('\n', 1)[0], sep = [';', '\t', ','].sort((a, b) => l0.split(b).length - l0.split(a).length)[0];
  const rows = [[]]; let c = '', qd = false;
  for (let i = 0; i < t.length; i++) {
    const x = t[i];
    if (qd) { if (x === '"') { if (t[i + 1] === '"') { c += x; i++; } else qd = false; } else c += x; }
    else if (x === '"' && !c) qd = true;
    else if (x === sep) { rows.at(-1).push(c); c = ''; }
    else if (x === '\n') { rows.at(-1).push(c); c = ''; rows.push([]); }
    else if (x !== '\r') c += x;
  }
  rows.at(-1).push(c); return rows.filter(r => r.some(v => v.trim()));
}
const COLS = { nome: 'nome', cpf: 'cpf', 'e-mail': 'email', email: 'email', telefone: 'telefone', celular: 'telefone', nascimento: 'nascimento', 'data de nascimento': 'nascimento', cargo: 'role', departamento: 'department', setor: 'department', vinculo: 'contract_type', salario: 'salary', admissao: 'hired_at', 'data de admissao': 'hired_at', 'dias de experiencia': 'trial_days', situacao: 'status', desligamento: 'left_at' };
const isoDate = s => { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : s; };
function importForm() {
  modal('Importar planilha', html`<p>Salve sua planilha como CSV, com os títulos na primeira linha. Colunas aceitas: Nome, CPF, E-mail, Telefone, Nascimento, Cargo, Departamento, Vínculo, Salário, Admissão e Dias de experiência. Só o nome é obrigatório.</p><label class="f"><span>Arquivo CSV</span><input type="file" name="file" accept=".csv,.txt,text/csv"></label><div id="res"></div>`, { ok: 'Importar', onOk: async b => {
    if (!b.file?.size) throw new Error('Escolha um arquivo');
    const buf = await b.file.arrayBuffer(); let t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { t = new TextDecoder('windows-1252').decode(buf); }
    const [h, ...rows] = parseCSV(t), keys = (h || []).map(x => COLS[x.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')]);
    if (!keys.includes('nome')) throw new Error('Não encontrei a coluna "Nome" na primeira linha');
    const r = await api('POST', '/employees/import', { rows: rows.map(r => { const o = {}; keys.forEach((k, i) => { if (!k) return; let v = (r[i] || '').trim().replace(/^'(?=[=+\-@])/, ''); if (['nascimento', 'hired_at', 'left_at'].includes(k)) v = isoDate(v); if (k === 'cpf' && v) v = digits(v).padStart(11, '0'); o[k] = v; }); return { ...o, data: o }; }) });
    reload(`${plural(r.ok, 'colaborador importado', 'colaboradores importados')}`);
    if (r.errors.length) { setTimeout(() => modal('Linhas não importadas', html`<p>${plural(r.ok, 'pessoa importada', 'pessoas importadas')}. Corrija e importe só estas linhas:</p><ul>${r.errors.map(x => html`<li>${x}</li>`)}</ul>`), 0); }
  } });
}

/* ---------- contratação ---------- */
const jobFields = (tpls, vacs) => [
  { k: 'template_id', label: 'Modelo de contrato', type: 'select', options: tpls.map(t => [t.id, `${t.name} (${t.contract_type})`]), noBlank: true }, { k: 'vacancy_id', label: 'Vaga', type: 'select', options: vacs.map(v => [v.id, `${v.title}${v.department ? ', ' + v.department : ''}`]), blank: 'Sem vaga ligada', opt: true },
  { k: 'role', label: 'Cargo' }, { k: 'department', label: 'Departamento', opt: true }, { k: 'salary', label: 'Salário ou valor mensal', type: 'money', ph: '3.500,00' }, { k: 'start_date', label: 'Data de início', type: 'date' },
  { k: 'trial_days', label: 'Dias de experiência', type: 'number', min: 1, max: 90, def: 45 }, { k: 'workload', label: 'Jornada', ph: 'Segunda a sexta, das 8h às 17h48, com 1h de almoço', wide: true }, { k: 'workplace', label: 'Local de trabalho', wide: true }];
function wireJob(f, tpls, vacs, onType) {
  const E = f.elements, sync = () => { const t = tpls.find(x => x.id === +E.template_id.value); $('[data-f=trial_days]', f).hidden = !/(dias|fim)_experiencia/.test(t?.body || ''); onType?.(t?.contract_type || 'CLT'); };
  E.template_id.onchange = sync; sync();
  E.vacancy_id.onchange = () => { const v = vacs.find(x => x.id === +E.vacancy_id.value); if (!v) return; E.role.value = v.title; E.department.value = v.department; if (v.salary != null) E.salary.value = moneyIn(v.salary); const t = tpls.find(x => x.contract_type === v.contract_type); if (t && tpls.find(x => x.id === +E.template_id.value)?.contract_type !== v.contract_type) { E.template_id.value = t.id; sync(); } };
}
async function newAdmission(vid) {
  const [tpls, allV] = await Promise.all([api('GET', '/templates'), api('GET', '/vacancies')]), vacs = allV.filter(v => v.remaining > 0);
  if (!tpls.length) return html`<div class="top"><h1>Contratar pessoa</h1></div><div class="note">Crie primeiro um <a href="#/modelos/novo">modelo de contrato</a>.</div>`;
  return [html`<div class="top"><h1>Contratar pessoa</h1></div>${me.company.razao ? '' : html`<div class="note">Os dados da empresa ainda não foram preenchidos e sairão em branco no contrato. <a href="#/ajustes">Preencher agora</a></div>`}
    <form class="card" id="na" novalidate><div class="choice"><label><input type="radio" name="origin" value="link" checked>${icon('link')}<span><b>Enviar um link</b>A pessoa preenche e assina</span></label><label><input type="radio" name="origin" value="manual">${icon('teclado')}<span><b>Preencher eu mesmo</b>O contrato sai na hora</span></label></div>
    <fieldset><legend>Condições da contratação</legend><div class="grid">${jobFields(tpls, vacs).map(f => field(f))}</div></fieldset>
    <div id="lk"><fieldset><legend>Quem vai receber o link</legend><div class="grid">${[{ k: 'name', label: 'Nome completo', wide: true }, { k: 'phone', label: 'WhatsApp', type: 'phone', opt: true }, { k: 'mail', label: 'E-mail', type: 'email', opt: true }, sel('days', 'O link vale por', [[3, '3 dias'], [7, '7 dias'], [15, '15 dias'], [30, '30 dias']], { def: 7 })].map(f => field(f))}</div></fieldset></div>
    <div id="mn" hidden></div>${errorBox}<button class="btn pri" id="go">Criar link</button></form>`, () => {
    const f = $('#na'), E = f.elements; let type = 'CLT';
    const draw = () => { const m = E.origin.value === 'manual', d = values(f); $('#lk').hidden = m; $('#mn').hidden = !m; $('#mn').innerHTML = m ? String(html`<p class="mute">Só nome e CPF são obrigatórios. O que faltar sai como linha em branco no contrato.</p>${personFields(type, { nacionalidade: 'Brasileira', ...d }, ['nome', 'cpf'])}`) : ''; $('#go').textContent = m ? 'Gerar contrato' : 'Criar link'; };
    wireJob(f, tpls, vacs, t => { type = t; draw(); });
    E.origin.forEach(r => r.onchange = draw);
    if (vid && vacs.some(v => v.id === +vid)) { E.vacancy_id.value = vid; E.vacancy_id.onchange(); }
    f.onsubmit = async e => {
      e.preventDefault(); $('#go').disabled = true; showErrors(f);
      try {
        const b = values(f), body = { ...b, email: b.mail };
        if (b.origin === 'manual') { const { data, errors } = cleanPerson(b, type, { minimal: true }); if (Object.keys(errors).length) throw Object.assign(new Error('Confira os campos destacados'), { fields: errors }); body.data = data; }
        const r = await api('POST', '/admissions', body); location.hash = '#/contratacoes/' + r.id;
      } catch (x) { showErrors(f, x); $('#go').disabled = false; }
    };
  }];
}
async function admissionPage(id) {
  const [a, docs] = await Promise.all([api('GET', '/admissions/' + id), api('GET', `/admissions/${id}/docs`)]), j = a.job, link = `${base()}/admissao/${a.token}`;
  const live = !['efetivado', 'cancelado'].includes(a.status), waiting = live && a.status !== 'assinado';
  const n = { aguardando_dados: 0, aguardando_assinatura: 1, assinado: 2, efetivado: 3 }[a.status];
  return [html`<div class="top noprint"><div><h1>${a.name}</h1><span class="mute">${j.role}, ${j.contract_type}, início em ${fmtDate(j.start_date)}</span></div>${admTag(a)}</div>
    ${a.status === 'cancelado' ? '' : html`<ol class="steps noprint">${['Dados', 'Assinatura', 'Efetivar', 'Contratado'].map((s, i) => html`<li class="${i < n || n === 3 ? 'done' : i === n ? 'cur' : ''}">${s}</li>`)}</ol>`}
    <div class="cols wide"><section class="card mat">${a.contract ? html`${a.missing.length && a.status === 'aguardando_assinatura' ? html`<div class="note noprint">Em branco no contrato: ${a.missing.join(', ').replace(/_/g, ' ')}.</div>` : ''}${paper(a.contract, a.signature, a.contract_hash, [me.company.razao, a.data.nome])}` : empty('O contrato aparece aqui quando os dados forem preenchidos.')}</section>
    <div class="noprint info">${waiting ? html`<section class="next"><h2>${a.status === 'aguardando_dados' ? 'Envie o link para preencher os dados' : 'Envie o link para ler e assinar'}</h2>${a.expired ? html`<p>O link venceu em ${dateTime(a.expires_at)}.</p><button class="btn pri" data-a="renew">${icon('link')}Gerar novo link</button>` : html`<div class="copy"><input readonly value="${link}" aria-label="Link"><button class="btn" data-a="copy">${icon('copiar')}Copiar</button></div><div class="row">${waBtn(a.phone, admMsg(a), 'Enviar por WhatsApp')}${me.mail && a.email ? html`<button class="btn sm" data-a="email">${icon('email')}Enviar por e-mail</button>` : ''}</div><p><br>Vale até ${dateTime(a.expires_at)}. Envie só para a pessoa.</p>`}</section>` : ''}
    ${a.status === 'assinado' ? html`<section class="next"><h2>Contrato assinado</h2><p>Confira e inclua na equipe.</p><button class="btn pri" data-a="finish">${icon('ok')}Efetivar contratação</button></section>` : ''}
    <div class="acts">${a.contract ? html`<button class="btn" data-a="print">${icon('imprimir')}Imprimir</button>` : ''}${a.status === 'aguardando_assinatura' ? html`<button class="btn" data-a="finish">${icon('ok')}Efetivar contratação</button>` : ''}${waiting ? html`<button class="btn" data-a="edit">${icon('editar')}${a.contract ? 'Editar' : 'Preencher eu mesmo'}</button>` : ''}${live && a.contract ? html`<button class="btn" data-a="reopen">${icon('voltar')}Reabrir</button>` : ''}${a.employee_id ? html`<a class="btn" href="#/colaboradores">Ver colaboradores</a>` : ''}${live ? html`<button class="btn quiet del" data-a="cancel">${icon('cancelar')}Cancelar contratação</button>` : ''}</div>
    <section class="card">${tit('subir', 'Documentos')}<div id="dc"></div><div id="dp"></div></section>
    <section class="card">${tit('dinheiro', 'Condições')}<dl>${[['Salário ou valor', money(j.salary)], ['Departamento', j.department], ['Jornada', j.workload], ['Local', j.workplace], ['Experiência', j.trial_days && `${j.trial_days} dias`]].filter(x => x[1]).map(([k, v]) => html`<dt>${k}</dt><dd>${v}</dd>`)}</dl></section>
    ${a.data.nome ? html`<section class="card">${tit('pessoa', 'Dados da pessoa')}<dl>${sectionsFor(j.contract_type).flatMap(s => s.fields).filter(f => a.data[f.k]).map(f => html`<dt>${f.label}</dt><dd>${f.type === 'date' ? fmtDate(a.data[f.k]) : a.data[f.k]}</dd>`)}</dl></section>` : ''}</div></div>`, () => {
    document.title = `Contrato - ${a.name}`;
    const pedir = l => { $('#dp').innerHTML = String(live && a.status !== 'aguardando_dados' && docsMissing(j.contract_type, l).length ? new Date(a.expires_at) < new Date() ? html`<p class="mute">O link venceu.</p><button class="btn sm" id="nl">${icon('link')}Gerar novo link</button>` : html`<div class="row"><button class="btn sm" id="cd">${icon('copiar')}Copiar link</button>${waBtn(a.phone, docMsg(a, l), 'Pedir por WhatsApp')}</div>` : ''); if ($('#cd')) $('#cd').onclick = () => copy(link); if ($('#nl')) $('#nl').onclick = async () => { try { await act('renew', 'Novo link gerado')(); } catch (e) { toast(e.message); } }; };
    docsDe($('#dc'), '/admissions/' + id, j.contract_type, docs, pedir);
    const act = (path, msg) => async () => { await api('POST', `/admissions/${id}/${path}`, {}); reload(msg); }; pedir(docs);
    const A = {
      copy: () => copy(link), print: () => print(),
      email: async () => { await act('email')(); toast('E-mail enviado'); }, renew: act('renew', 'Novo link gerado'),
      reopen: () => confirmBox('Reabrir contratação', `O contrato atual${a.signature ? ' e a assinatura serão descartados' : ' será descartado'} e um novo link será gerado para a pessoa corrigir os dados.`, 'Reabrir', act('reopen', 'Contratação reaberta')),
      cancel: () => confirmBox('Cancelar contratação', `O link de ${a.name} deixará de funcionar. Isso não pode ser desfeito.${docs.length ? ' Os documentos continuam guardados até você excluir.' : ''}`, 'Cancelar contratação', act('cancel', 'Contratação cancelada')),
      finish: () => modal('Efetivar contratação', html`<p>${a.data.nome} entrará na lista de colaboradores${a.vacancy_id ? ' e a vaga será atualizada' : ''}.</p>${a.signature ? '' : html`<label class="check"><input type="checkbox" name="paper"><span>O contrato foi assinado em papel.</span></label>`}`, { ok: 'Efetivar', onOk: async b => { await api('POST', `/admissions/${id}/finish`, { paper: b.paper === 'on' }); reload('Contratação concluída'); } }),
      edit: async () => {
        const [tpls, allV] = await Promise.all([api('GET', '/templates'), api('GET', '/vacancies')]), vacs = allV.filter(v => v.remaining > 0 || v.id === a.vacancy_id);
        const cur = { ...j, salary: moneyIn(j.salary), template_id: a.template_id, vacancy_id: a.vacancy_id, trial_days: j.trial_days ?? 45 };
        const pd = { nome: a.name, email: a.email, telefone: a.phone, nacionalidade: 'Brasileira', ...a.data };
        const f = modal('Editar contratação', html`<fieldset><legend>Condições da contratação</legend><div class="grid">${jobFields(tpls, vacs).map(x => field(x, cur[x.k]))}</div></fieldset>${a.contract ? '' : html`<label class="check"><input type="checkbox" name="fill"><span>Preencher os dados da pessoa eu mesmo e gerar o contrato</span></label><br>`}<div id="pf"></div>`, { ok: a.contract ? 'Salvar e atualizar contrato' : 'Salvar', onOk: async b => { await api('PUT', '/admissions/' + id, { ...b, data: a.contract || b.fill ? b : null }); reload('Contratação atualizada'); } });
        let type = j.contract_type; const draw = () => { $('#pf', f).innerHTML = a.contract || f.elements.fill?.checked ? personFields(type, { ...pd, ...values(f) }, ['nome', 'cpf']).join('') : ''; };
        wireJob(f, tpls, vacs, t => { type = t; draw(); }); if (f.elements.fill) f.elements.fill.onchange = draw;
      },
    };
    $$('[data-a]').forEach(b => b.onclick = async () => { try { await A[b.dataset.a](); } catch (e) { toast(e.message); } });
  }];
}

/* ---------- comunicados ---------- */
async function newAnnouncement() {
  const emp = (await api('GET', '/employees')).filter(e => e.status === 'Ativo'), deps = uniq(emp.map(e => e.department));
  return [html`<div class="top"><h1>Novo comunicado</h1></div>${emp.length ? '' : html`<div class="note">Cadastre <a href="#/colaboradores">colaboradores</a> antes de enviar um comunicado.</div>`}<form class="card" id="an" novalidate><div class="grid">${field({ k: 'title', label: 'Título', wide: true })}${field({ k: 'body', label: 'Mensagem', type: 'textarea', rows: 10, wide: true, hint: 'Use **texto** para negrito e deixe uma linha vazia entre os parágrafos.' })}${field(sel('mode', 'Para quem', [['all', `Todos (${emp.length})`], ...(deps.length ? [['departments', 'Escolher departamentos']] : []), ['employees', 'Escolher pessoas']]))}</div><br><div id="pk"></div>${errorBox}<button class="btn pri" id="go">${me.mail ? 'Enviar comunicado' : 'Criar comunicado'}</button>${me.mail ? '' : html`<p class="mute"><br>O e-mail não está configurado. Na próxima tela você envia cada link por WhatsApp.</p>`}</form>`, () => {
    const f = $('#an');
    f.elements.mode.onchange = () => { const m = f.elements.mode.value; $('#pk').innerHTML = m === 'all' ? '' : String(html`<div class="pick">${(m === 'departments' ? deps.map(d => [d, `${d} (${emp.filter(e => e.department === d).length})`]) : emp.map(e => [e.id, `${e.name}${e.department ? ', ' + e.department : ''}`])).map(([v, l]) => html`<label class="check"><input type="checkbox" name="to" value="${v}"><span>${l}</span></label>`)}</div><br>`); };
    f.onsubmit = async e => { e.preventDefault(); $('#go').disabled = true; showErrors(f); try { const to = new FormData(f).getAll('to'), b = values(f); const r = await api('POST', '/announcements', { ...b, departments: to, employees: to }); location.hash = '#/comunicados/' + r.id; } catch (x) { showErrors(f, x); $('#go').disabled = false; } };
  }];
}
async function announcementPage(id) {
  const a = await api('GET', '/announcements/' + id), R = a.recipients, link = r => `${base()}/comunicado/${r.token}`;
  const conf = R.filter(r => r.confirmed_at).length, unsent = R.filter(r => r.email && r.email_status !== 'enviado').length;
  const ms = { enviado: 'Enviado', enviando: 'Enviando', erro: 'Falhou', pendente: 'Não enviado' };
  return [html`<div class="top"><div><h1>${a.title}</h1><span class="mute">Por ${a.author}, em ${dateTime(a.created_at)}. Para: ${a.audience}</span></div><div class="row noprint">${me.mail && unsent && !a.sending ? html`<button class="btn" id="rs">Reenviar e-mails pendentes</button>` : ''}<button class="btn" id="rf">${icon('giro')}Atualizar</button><button class="btn del" id="rm">${icon('lixo')}Excluir</button></div></div>
    <section class="card body">${raw(renderText(a.body))}</section><section class="card scroll"><h2>${conf} de ${R.length} confirmaram a leitura</h2><table><thead><tr><th>Pessoa</th>${me.mail ? html`<th>E-mail</th>` : ''}<th>Leitura</th><th class="noprint">Enviar</th></tr></thead><tbody>${R.map((r, i) => html`<tr><td>${nome(r.name, r.department)}</td>${me.mail ? html`<td>${r.email ? ms[r.email_status] : 'Sem e-mail'}</td>` : ''}<td>${r.confirmed_at ? html`<span class="tag ok">Confirmou</span><small>${dateTime(r.confirmed_at)}</small>${r.reply ? html`<q class="resp">${r.reply}</q>` : ''}` : r.read_at ? html`<span class="tag warn">Abriu</span>` : html`<span class="tag off">Não abriu</span>`}</td><td class="noprint"><div class="row">${waBtn(r.phone, `Olá, ${first(r.name)}! Há um comunicado do RH para você: ${a.title}. Leia e confirme aqui: ${link(r)}`)}<button class="btn sm" data-c="${i}">${icon('copiar')}Copiar link</button></div></td></tr>`)}</tbody></table></section>`, () => {
    $$('[data-c]').forEach(b => b.onclick = () => copy(link(R[b.dataset.c]))); $('#rf').onclick = () => reload();
    $('#rm').onclick = () => confirmBox('Excluir comunicado', 'Os links deixam de funcionar e o registro de quem leu será perdido.', 'Excluir comunicado', async () => { await api('DELETE', '/announcements/' + id); location.hash = '#/comunicados'; });
    if ($('#rs')) $('#rs').onclick = async () => { try { await api('POST', `/announcements/${id}/send`, {}); reload('Enviando'); } catch (e) { toast(e.message); } };
  }];
}

/* ---------- modelos ---------- */
function agenda(emp) {
  const t = s => s.replace(/[\\;,]/g, c => '\\' + c).replace(/\n/g, ' '), c = s => s.replace(/-/g, ''), stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Gestao RH//PT-BR', ...emp.flatMap(e => { const d = nextAnnual(e.birth_date).date; return ['BEGIN:VEVENT', `UID:aniversario-${e.id}@gestao-rh`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${c(d)}`, `DTEND;VALUE=DATE:${c(addDays(d, 1))}`,
    e.birth_date.endsWith('02-29') ? 'RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1' : 'RRULE:FREQ=YEARLY', `SUMMARY:Aniversário: ${t(e.name)}`, 'TRANSP:TRANSPARENT', 'END:VEVENT']; }), 'END:VCALENDAR', ''].join('\r\n');
}

/* ---------- férias, experiência ---------- */
function prazos(emp, off) {
  const V = emp.map(e => ({ e, ...vacationInfo(e, off) })).filter(x => x.state), por = s => V.filter(x => x.state === s).sort((a, b) => (a.limit || '').localeCompare(b.limit || ''));
  // Experiência vencida há mais de 30 dias já virou prazo indeterminado e sai dos avisos.
  return { V, exp: emp.map(e => ({ e, ...trialInfo(e) })).filter(x => x.end && x.days >= -30).sort((a, b) => a.days - b.days), late: por('late'), soon: por('soon'), unknown: por('unknown') };
}
const emDias = d => d === 0 ? 'hoje' : d === 1 ? 'amanhã' : d > 0 ? `em ${d} dias` : `há ${plural(-d, 'dia', 'dias')}`;
const expTexto = x => x.days < 0 ? `Experiência terminou em ${fmtDate(x.end).slice(0, 5)}` : `Experiência termina ${emDias(x.days)}`;
const venc = x => x.limit < today() ? `venceram em ${fmtDate(x.limit)}` : `passam do limite de ${fmtDate(x.limit)}`;
const ferTexto = x => x.state === 'late' ? `Férias ${venc(x)}` : `Férias devem começar até ${fmtDate(x.lastStart)}`;
const periodoTxt = (e, p) => { const a = +e.hired_at.slice(0, 4) + p; return `${a}/${a + 1}`; };
function informarFerias(e, atual) {
  const n = fullYears(e.hired_at);
  modal(`Férias de ${e.name}`, html`<p>Admissão em ${fmtDate(e.hired_at)}. Até qual período as férias já foram tiradas ou pagas?</p><div class="grid">${field(sel('settled', 'Férias em dia até', [...Array.from({ length: n }, (_, i) => [n - i, `Período ${periodoTxt(e, n - i - 1)}${i ? '' : ' (tudo em dia)'}`]), [0, 'Nunca tirou férias']], { wide: true }), atual ?? n)}</div>`, { onOk: async b => { await api('PUT', `/employees/${e.id}/settled`, { settled: +b.settled }); reload('Férias informadas'); } });
}
function lancarFerias(x, off) {
  const { e } = x, mine = off.filter(t => t.employee_id === e.id).sort((a, b) => b.start_date.localeCompare(a.start_date)), aberto = x.period != null;
  const f = modal(`Férias de ${e.name}`, html`${aberto ? html`<p>Período ${periodoTxt(e, x.period)}: restam <strong>${plural(x.rest, 'dia', 'dias')}</strong>. As férias precisam terminar até ${fmtDate(x.limit)}.</p><div class="grid">${[{ k: 'start_date', label: 'Início', type: 'date' }, { k: 'days', label: 'Dias de férias', type: 'number', min: 5, max: 30, def: x.rest || '' }, { k: 'sold', label: 'Dias vendidos (abono)', type: 'number', min: 0, max: 10, opt: true }].map(k => field(k))}</div>
    <label class="check"><input type="checkbox" name="closes"><span>Encerrar este período, mesmo com menos de 30 dias (por exemplo, por causa de faltas).</span></label><p class="mute">Podem ser divididas em até 3 partes: uma de pelo menos 14 dias e as outras de pelo menos 5. Avise a pessoa com 30 dias de antecedência.</p>` : html`<p>Nenhum período em aberto.${x.from ? ` O próximo completa em ${fmtDate(x.from)}.` : ''}</p>`}
    ${mine.length ? html`<fieldset><legend>Já lançadas</legend><ul class="list">${mine.map(t => html`<li><div class="grow"><strong>${fmtDate(t.start_date)} a ${fmtDate(addDays(t.start_date, t.days - 1))}</strong><small>${plural(t.days, 'dia', 'dias')}${t.sold ? `, ${t.sold} vendidos` : ''}, período ${periodoTxt(e, t.period)}</small></div><button type="button" class="btn sm del" data-rm="${t.id}">${icon('lixo')}Excluir</button></li>`)}</ul></fieldset>` : ''}`, {
    ok: 'Lançar férias', left: html`<button type="button" class="btn" id="aj">Corrigir períodos já tirados</button>`, onOk: aberto ? async b => { await api('POST', `/employees/${e.id}/time-off`, { ...b, period: x.period, closes: b.closes === 'on' }); reload('Férias lançadas'); } : null });
  $('#aj', f).onclick = () => informarFerias(e, e.vac_settled);
  $$('[data-rm]', f).forEach(b => b.onclick = () => confirmBox('Excluir férias', 'O lançamento sai da lista e os dias voltam a contar como pendentes.', 'Excluir férias', async () => { await api('DELETE', '/time-off/' + b.dataset.rm); reload('Férias excluídas'); }));
}
function prorrogar(x) {
  const max = 90 - x.e.trial_days;
  modal('Prorrogar experiência', html`<p>${x.e.name} está no primeiro período, de ${x.e.trial_days} dias. Só é possível prorrogar uma vez, até ${max} dias. Faça também o termo de prorrogação assinado.</p><div class="grid">${field({ k: 'days', label: 'Dias a mais', type: 'number', min: 1, max, def: Math.min(max, 45) })}</div>`, { ok: 'Prorrogar', onOk: async b => { await api('POST', `/employees/${x.e.id}/trial`, { action: 'extend', days: b.days }); reload('Experiência prorrogada'); } });
}
Object.assign(pages, {
  async prazos() {
    const [emp, off] = await Promise.all([api('GET', '/employees'), api('GET', '/time-off')]), P = prazos(emp, off), semData = emp.filter(e => e.status === 'Ativo' && !e.hired_at).length;
    const ordem = { late: 0, soon: 1, unknown: 2, ok: 3, none: 4 }, tag = { late: ['bad', 'Fora do prazo'], soon: ['warn', 'Marcar'], unknown: ['', 'Sem informação'], ok: ['ok', 'No prazo'], none: ['ok', 'Em dia'] };
    const l = P.V.sort((a, b) => ordem[a.state] - ordem[b.state] || (a.limit || a.from || '').localeCompare(b.limit || b.from || '') || a.e.name.localeCompare(b.e.name, 'pt-BR'));
    return [html`<div class="top"><h1>Férias e prazos</h1></div>
      <div class="kpis">${kpi('relogio', P.exp.length, 'em experiência')}${kpi('alerta', P.late.length, 'férias fora do prazo')}${kpi('calendario', P.soon.length, 'férias a marcar em 90 dias')}${kpi('pessoa', P.unknown.length, 'sem informação de férias')}</div>
      ${semData ? html`<div class="note">${plural(semData, 'colaborador está', 'colaboradores estão')} sem data de admissão e não ${semData === 1 ? 'aparece' : 'aparecem'} aqui. <a href="#/colaboradores">Completar cadastro</a></div>` : ''}
      <section class="card">${tit('relogio', 'Contrato de experiência')}${P.exp.length ? html`<ul class="list quebra">${P.exp.map((x, i) => html`<li>${nome(x.e.name, `${x.total} dias, ${x.days < 0 ? 'terminou' : 'termina'} em ${fmtDate(x.end)}`)}<span class="tag ${x.days < 0 ? 'bad' : x.days <= 15 ? 'warn' : ''}">${x.days < 0 ? 'Terminou ' + emDias(x.days) : emDias(x.days)[0].toUpperCase() + emDias(x.days).slice(1)}</span><div class="row">${x.canExtend ? html`<button class="btn sm" data-pr="${i}">${icon('mais')}Prorrogar</button>` : ''}<button class="btn sm" data-ef="${i}">${icon('ok')}Manter na equipe</button></div></li>`)}</ul>` : empty('Ninguém em experiência.')}</section>
      <section class="card scroll">${tit('calendario', 'Férias')}${l.length ? html`<table><thead><tr><th>Pessoa</th><th>Situação</th><th>Período</th><th class="num">Dias a tirar</th><th>Começar até</th><th>Marcadas</th><th></th></tr></thead><tbody>${l.map((x, i) => html`<tr><td>${nome(x.e.name, x.e.role)}</td><td><span class="tag ${tag[x.state][0]}">${tag[x.state][1]}</span></td><td>${x.period != null ? periodoTxt(x.e, x.period) : x.from ? html`<span class="mute">Completa em ${fmtDate(x.from)}</span>` : ''}</td><td class="num">${x.period != null ? x.rest : ''}</td><td>${x.period != null ? (x.state === 'late' ? venc(x)[0].toUpperCase() + venc(x).slice(1) : fmtDate(x.lastStart)) : ''}</td><td>${x.next ? `${fmtDate(x.next.start_date)} (${x.next.days} dias)` : ''}</td><td><div class="row acoes"><button class="btn sm" data-fe="${i}">${icon('calendario')}${x.state === 'unknown' ? 'Informar' : x.period != null ? 'Lançar férias' : 'Ver'}</button></div></td></tr>`)}</tbody></table>` : empty('Cadastre colaboradores CLT com a data de admissão.')}</section>
      <p class="mute">Férias que terminam depois do limite podem ser cobradas em dobro (CLT, art. 137). Afastamentos e faltas podem mudar as datas: confirme com o contador.</p>`, () => {
      $$('[data-pr]').forEach(b => b.onclick = () => prorrogar(P.exp[b.dataset.pr]));
      $$('[data-ef]').forEach(b => b.onclick = () => { const x = P.exp[b.dataset.ef]; confirmBox('Manter na equipe', `O aviso de experiência de ${x.e.name} será encerrado e o contrato segue por prazo indeterminado.`, 'Manter na equipe', async () => { await api('POST', `/employees/${x.e.id}/trial`, { action: 'close' }); reload('Experiência encerrada'); }); });
      $$('[data-fe]').forEach(b => b.onclick = () => { const x = l[b.dataset.fe]; x.state === 'unknown' ? informarFerias(x.e) : lancarFerias(x, off); });
    }];
  },
  historico: q => historico('/audit', 'Histórico', q),
  auditoria: () => historico('/audit/all', 'Histórico geral'),
});

/* ---------- histórico de ações ---------- */
const TIPOS = { employees: ['colaborador', 'Colaboradores', 'colaboradores'], admissions: ['contratação', 'Contratações', 'contratacoes'], vacancies: ['vaga', 'Vagas', 'vagas'], templates: ['modelo de contrato', 'Modelos de contrato', 'modelos'], announcements: ['comunicado', 'Comunicados', 'comunicados'], time_off: ['férias', 'Férias', 'calendario'], documents: ['documento', 'Documentos', 'modelos'], profiles: ['acesso', 'Usuários', 'chave'], companies: ['empresa', 'Dados da empresa', 'clientes'] };
const CAMPOS = { salary: 'Salário', role: 'Cargo', department: 'Departamento', status: 'Situação', hired_at: 'Admissão', left_at: 'Desligamento', contract_type: 'Vínculo', trial_days: 'Dias de experiência', trial_extra: 'Prorrogação da experiência', trial_closed: 'Experiência encerrada', vac_settled: 'Períodos de férias já tirados', name: 'Nome', title: 'Título', quantity: 'Quantidade', priority: 'Prioridade', reason: 'Motivo', opened_at: 'Abertura', deadline: 'Prazo', razao: 'Razão social', active: 'Ativa', blocked: 'Bloqueado', expires_at: 'Validade do link', company_id: 'Empresa', kind: 'Documento', start_date: 'Início', days: 'Dias', workload: 'Jornada', workplace: 'Local', body: 'Texto', contract: 'Contrato', signature: 'Assinatura', phone: 'Celular com DDD', birth_date: 'Data de nascimento', notes: 'Observações', endereco: 'Endereço', cidade: 'Cidade', representante: 'Quem assina', representante_cpf: 'CPF de quem assina', ...Object.fromEntries(['CLT', 'PJ'].flatMap(t => sectionsFor(t).flatMap(s => s.fields.map(f => [f.k, f.label])))) };
CAMPOS.nome = 'Nome';
const valor = (k, v) => v == null || v === '' ? 'vazio' : k === 'kind' ? DOC_LABEL[v] || v : k === 'salary' ? money(v) : k === 'role' && NIVEL[v] ? NIVEL[v] : k === 'status' && ST[v] ? ST[v][0] : typeof v === 'boolean' ? (v ? 'Sim' : 'Não') : k === 'expires_at' ? dateTime(v) : /^\d{4}-\d\d-\d\d$/.test(v) ? fmtDate(v) : String(v);
function acao(r) {
  const c = r.changes, t = TIPOS[r.entity]?.[0] || r.entity, st = c.status?.[1];
  if (c.total) return `Incluiu ${c.total} registros em ${(TIPOS[r.entity]?.[1] || r.entity).toLowerCase()}`;
  if (r.op === 'PASSWORD') return 'Trocou a senha';
  if (r.op === 'READ') return 'Abriu documento';
  if (r.op === 'DELETE') return `Excluiu ${t}`;
  if (r.op === 'INSERT') return { employees: 'Cadastrou colaborador', admissions: 'Iniciou contratação', vacancies: 'Abriu vaga', announcements: 'Enviou comunicado', profiles: 'Criou acesso', time_off: 'Lançou férias', documents: 'Enviou documento', companies: 'Cadastrou empresa' }[r.entity] || `Criou ${t}`;
  if (r.entity === 'admissions' && st) return { aguardando_assinatura: 'Preencheu os dados', assinado: 'Assinou o contrato', efetivado: 'Efetivou a contratação', cancelado: 'Cancelou a contratação', aguardando_dados: 'Reabriu a contratação' }[st];
  if (r.entity === 'admissions' && c.expires_at) return 'Gerou novo link';
  if (c.blocked) return c.blocked[1] ? 'Bloqueou o acesso' : 'Liberou o acesso';
  if (c.active) return c.active[1] ? 'Reativou a empresa' : 'Suspendeu a empresa';
  if (st === 'Desligado') return 'Registrou desligamento';
  if (c.trial_extra) return 'Prorrogou a experiência'; if (c.trial_closed) return 'Encerrou a experiência'; if (c.vac_settled) return 'Informou férias já tiradas';
  return `Alterou ${t}`;
}
function detalhes(r) {
  if (r.changes.total) return '';
  const vis = Object.entries(r.changes).filter(([, v]) => v), oc = [...new Set(Object.entries(r.changes).filter(([k, v]) => !v && !(r.entity === 'admissions' && r.changes.status)).map(([k]) => CAMPOS[k] || k))].filter(l => !vis.some(([k]) => CAMPOS[k] === l));
  return html`${vis.map(([k, [a, b]]) => html`<small>${CAMPOS[k] || k}: ${r.op === 'UPDATE' ? html`de ${valor(k, a)} para <b>${valor(k, b)}</b>` : valor(k, b ?? a)}</small>`)}${oc.length ? html`<small>Também mudou: ${oc.join(', ')}</small>` : ''}`;
}
async function historico(url, titulo, q = '') {
  let l = [], mais = false, my = 0, tipo = ''; try { q = decodeURIComponent(q); } catch { q = ''; }
  const geral = url.endsWith('all'), nomeEmp = id => me.companies.find(c => c.id === id)?.razao || '';
  const buscar = async novo => { const n = ++my, r = await api('GET', `${url}?tipo=${tipo}&busca=${encodeURIComponent(q)}${novo ? '' : '&antes=' + l.at(-1).id}`); if (n !== my) return false; l = novo ? r.rows : [...l, ...r.rows]; mais = r.more; return true; };
  await buscar(true);
  return [html`<div class="top"><h1>${titulo}</h1></div><div class="filters"><input id="q" type="search" value="${q}" placeholder="Buscar por pessoa, vaga ou quem fez" aria-label="Buscar no histórico"><select id="ft" aria-label="Tipo"><option value="">Tudo</option>${Object.entries(TIPOS).map(([k, v]) => html`<option value="${k}">${v[1]}</option>`)}</select></div><section class="card" id="out"></section><p class="mute">O histórico não pode ser alterado nem apagado pelo sistema. Abrir um documento fica registrado; outras consultas e planilhas baixadas não.</p>`, () => {
    const draw = () => { let dia = '';
      $('#out').innerHTML = String(l.length ? html`<ul class="linha">${l.map(r => { const d = dateTime(r.at), [data, hora] = d.split(', '), h = data !== dia; dia = data; return html`${h ? html`<li class="mes">${data}</li>` : ''}<li><span class="ki">${icon(TIPOS[r.entity]?.[2] || 'editar')}</span><span class="grow"><strong>${acao(r)}${r.target ? `: ${r.target}` : ''}</strong>${detalhes(r)}<small>${r.user_name}${geral && r.company_id ? `, em ${nomeEmp(r.company_id)}` : ''}</small></span><time datetime="${r.at}">${hora}</time></li>`; })}</ul>${mais ? html`<button class="btn sm" id="mais">Ver mais</button>` : ''}` : empty(q || tipo ? 'Nada encontrado com esse filtro.' : 'Nenhuma ação registrada ainda.'));
      if ($('#mais')) $('#mais').onclick = () => go(false); };
    const go = novo => buscar(novo).then(ok => { if (ok && $('#out')) draw(); }).catch(e => toast(e.message));
    let tm; $('#q').oninput = () => { clearTimeout(tm); tm = setTimeout(() => { q = $('#q')?.value ?? ''; go(true); }, 300); }; $('#ft').onchange = () => { tipo = $('#ft').value; go(true); }; draw();
  }];
}

/* ---------- usuários e senhas ---------- */
const NOVA = { k: 'password', label: 'Nova senha', type: 'password', ac: 'new-password', hint: 'Mínimo de 10 caracteres' };
// Trocar a senha encerra todas as sessões; por isso o sistema entra de novo com a nova.
async function trocarSenha(b) { await api('POST', '/password', b); if (!demo) await entrar(me.user.email, b.password); me = await api('GET', '/me'); }
const senhaBox = () => modal('Trocar minha senha', html`<div class="grid">${field({ k: 'current', label: 'Senha atual', type: 'password', ac: 'current-password' })}${field(NOVA)}</div>`, { ok: 'Trocar senha', onOk: async b => { await trocarSenha(b); toast('Senha alterada'); } });
const gerarSenha = () => { const A = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'; return [...crypto.getRandomValues(new Uint32Array(14))].map(n => A[n % A.length]).join(''); };
const PROVISORIA = () => ({ k: 'password', label: 'Senha provisória', hint: 'A pessoa troca no primeiro acesso.', ac: 'off', def: gerarSenha() });
function entregar(titulo, u, password) {
  const t = `Olá, ${first(u.name)}! Seu acesso à Gestão de RH:\n${location.href.split('#')[0]}\nE-mail: ${u.email}\nSenha provisória: ${password}\nVocê vai criar sua própria senha ao entrar.`;
  const f = modal(titulo, html`<p>Copie e envie só para ${u.name}. Depois de fechar, a senha não aparece mais.</p><textarea readonly rows="6" aria-label="Dados de acesso">${raw('\n')}${t}</textarea><br><br><div class="row"><button type="button" class="btn pri" id="cp">${icon('copiar')}Copiar</button>${waBtn(u.phone, t)}</div>`);
  $('#cp', f).onclick = async () => { try { await navigator.clipboard.writeText(t); toast('Copiado'); } catch { $('textarea', f).select(); } };
}
async function usuarioForm(u) {
  const emps = await api('GET', '/companies'); let people = [];
  const f = modal(u ? 'Editar usuário' : 'Novo usuário', html`<div class="grid">${[sel('role', 'Nível', [['gestor', 'Gestor'], ['funcionario', 'Funcionário'], ['master', 'Master']], { wide: true }), { k: 'company_id', label: 'Empresa', type: 'select', options: emps.map(c => [c.id, c.razao]) }, { k: 'employee_id', label: 'Colaborador', type: 'select', options: [] }, { k: 'name', label: 'Nome' }, { k: 'email', label: 'E-mail', type: 'email' }, ...(u ? [] : [PROVISORIA()])].map(x => field(x, u?.[x.k] ?? (x.k === 'company_id' ? me.companyId : undefined)))}</div><p class="mute" id="ex"></p>`, {
    ok: u ? 'Salvar' : 'Criar acesso', onOk: async b => {
      await api(u ? 'PUT' : 'POST', '/users' + (u ? '/' + u.id : ''), b); await reload(u ? 'Usuário salvo' : '');
      if (!u) setTimeout(() => entregar('Acesso criado', { ...b, phone: people.find(e => e.id === +b.employee_id)?.phone }, b.password), 0);
    } });
  const E = f.elements, ex = { master: 'Vê todas as empresas, cria usuários e troca senhas.', gestor: 'Cuida de contratações, vagas, equipe, aniversários e comunicados da empresa. Vê salários e documentos.', funcionario: 'Vê e responde os comunicados que recebeu, os próprios dados e o próprio contrato.' };
  const load = async () => {
    const func = E.role.value === 'funcionario', id = E.company_id.value; $('[data-f=company_id]', f).hidden = E.role.value === 'master'; $('[data-f=employee_id]', f).hidden = !func; $('#ex', f).textContent = ex[E.role.value];
    if (!func) return; const l = id ? await api('GET', `/companies/${id}/employees`) : []; if (id !== E.company_id.value) return; people = l;
    E.employee_id.innerHTML = String(html`<option value="">${!id ? 'Escolha a empresa' : l.length ? 'Selecione' : 'Nenhum colaborador ativo'}</option>${l.map(e => html`<option value="${e.id}" ${e.id === u?.employee_id ? raw('selected') : ''}>${e.name}${e.role ? ', ' + e.role : ''}</option>`)}`);
  };
  E.role.onchange = E.company_id.onchange = () => load().catch(e => showErrors(f, e));
  E.employee_id.onchange = () => { const e = people.find(x => x.id === +E.employee_id.value); if (e) { E.name.value = e.name; E.email.value = e.email || E.email.value; } };
  E.role.onchange();
}
Object.assign(pages, {
  async usuarios() {
    const l = await api('GET', '/users');
    return [html`<div class="top"><h1>Usuários</h1><div class="row"><button class="btn" id="pw">${icon('chave')}Trocar minha senha</button><button class="btn pri" id="nu">${icon('mais')}Novo usuário</button></div></div>
      <div class="filters"><input id="q" type="search" placeholder="Buscar por nome ou e-mail" aria-label="Buscar usuário"><select id="fe" aria-label="Empresa"><option value="">Todas as empresas</option>${uniq(l.map(u => u.company)).map(c => html`<option>${c}</option>`)}</select><select id="fn" aria-label="Nível"><option value="">Todos os níveis</option>${Object.entries(NIVEL).map(([k, v]) => html`<option value="${k}">${v}</option>`)}</select><span class="mute" id="n" role="status"></span></div><section class="card scroll" id="out"></section>`, () => {
      const draw = () => {
        const t = $('#q').value.toLowerCase(), f = l.filter(u => (!t || `${u.name} ${u.email}`.toLowerCase().includes(t)) && (!$('#fe').value || u.company === $('#fe').value) && (!$('#fn').value || u.role === $('#fn').value));
        $('#n').textContent = plural(f.length, 'usuário', 'usuários');
        $('#out').innerHTML = String(f.length ? html`<table><thead><tr><th>Usuário</th><th>Nível</th><th>Empresa</th><th>Situação</th><th></th></tr></thead><tbody>${f.map(u => html`<tr><td>${nome(u.name, u.email)}</td><td><span class="tag">${NIVEL[u.role]}</span></td><td>${u.company || 'Todas'}</td><td><span class="tag ${u.blocked ? 'bad' : u.must_change ? 'warn' : 'ok'}">${u.blocked ? 'Bloqueado' : u.must_change ? 'Senha provisória' : 'Ativo'}</span></td><td><div class="row acoes"><button class="btn sm" data-ed="${u.id}">${icon('editar')}Editar</button>${u.id === me.user.id ? html`<span class="mute">Você</span>` : html`<button class="btn sm" data-se="${u.id}">${icon('chave')}Nova senha</button><button class="btn sm ${u.blocked ? '' : 'del'}" data-bl="${u.id}">${icon(u.blocked ? 'ok' : 'cancelar')}${u.blocked ? 'Desbloquear' : 'Bloquear'}</button>`}</div></td></tr>`)}</tbody></table>` : empty('Nenhum usuário encontrado.'));
        const on = (k, fn) => $$(`[data-${k}]`).forEach(b => b.onclick = () => Promise.resolve(fn(l.find(u => u.id === b.dataset[k]))).catch(e => toast(e.message)));
        on('ed', usuarioForm);
        on('se', u => modal('Nova senha', html`<p>A senha atual de ${u.name} deixa de funcionar e as sessões abertas são encerradas.</p><div class="grid">${field(PROVISORIA())}</div>`, { ok: 'Trocar senha', onOk: async b => { await api('POST', `/users/${u.id}/password`, b); await reload(); setTimeout(() => entregar('Senha trocada', u, b.password), 0); } }));
        on('bl', u => confirmBox(u.blocked ? 'Desbloquear acesso' : 'Bloquear acesso', u.blocked ? `${u.name} volta a entrar com a senha que já tinha.` : `${u.name} sai do sistema agora e não consegue mais entrar. Os dados ficam guardados.`, u.blocked ? 'Desbloquear' : 'Bloquear', async () => { await api('POST', `/users/${u.id}/block`, { blocked: !u.blocked }); reload(u.blocked ? 'Acesso liberado' : 'Acesso bloqueado'); }));
      };
      draw(); $('#q').oninput = $('#fe').onchange = $('#fn').onchange = draw; $('#nu').onclick = () => usuarioForm().catch(e => toast(e.message)); $('#pw').onclick = senhaBox;
    }];
  },

  /* ----- área do funcionário ----- */
  async meus(id) {
    if (id) {
      const a = await api('GET', '/portal/announcements/' + id);
      return [html`<div class="top"><div><h1>${a.title}</h1><span class="mute">Por ${a.author}, em ${dateTime(a.created_at)}</span></div><a class="btn" href="#/meus">${icon('voltar')}Voltar</a></div><section class="card body">${raw(renderText(a.body))}</section>
        ${a.confirmed_at ? html`<div class="note ok">Leitura confirmada em ${dateTime(a.confirmed_at)}.${a.reply ? html`<br>Sua resposta: ${a.reply}` : ''}</div>` : html`<form class="card" id="cf" novalidate>${field(REPLY)}<br>${errorBox}<button class="btn pri">${icon('ok')}Li e estou ciente</button></form>`}`, () => {
        if ($('#cf')) $('#cf').onsubmit = async e => { e.preventDefault(); const f = e.target, b = $('.pri', f); b.disabled = true; showErrors(f); try { await api('POST', '/portal/announcements/' + id, values(f)); reload('Leitura confirmada'); } catch (x) { showErrors(f, x); b.disabled = false; } };
      }];
    }
    const { employee: e, announcements: l } = await api('GET', '/portal'), falta = l.filter(a => !a.confirmed_at).length;
    return html`<div class="top"><h1>Olá, ${first(e.name)}</h1></div>${falta ? html`<div class="note">${plural(falta, 'comunicado espera', 'comunicados esperam')} sua confirmação.</div>` : ''}
      <section class="card">${tit('comunicados', 'Comunicados')}${l.length ? html`<ul class="list">${l.map(a => html`<li><a class="grow" href="#/meus/${a.id}"><strong>${a.title}</strong><small>${dateTime(a.created_at)}</small></a><span class="tag ${a.confirmed_at ? 'ok' : a.read_at ? 'warn' : 'bad'}">${a.confirmed_at ? 'Confirmado' : a.read_at ? 'Falta confirmar' : 'Novo'}</span></li>`)}</ul>` : empty('Nenhum comunicado por enquanto.')}</section>`;
  },
  async meusdados() {
    const { employee: e } = await api('GET', '/portal'), dl = l => html`<dl>${l.filter(x => x[1]).map(([k, v]) => html`<dt>${k}</dt><dd>${v}</dd>`)}</dl>`;
    return [html`<div class="top"><h1>Meus dados</h1><button class="btn" id="pw">${icon('chave')}Trocar minha senha</button></div><div class="note">Algo errado ou desatualizado? Avise o RH.</div>
      <div class="cols"><section class="card">${tit('contratacoes', 'Vínculo')}${dl([['Cargo', e.role], ['Setor', e.department], ['Tipo', e.contract_type], ['Admissão', fmtDate(e.hired_at)]])}</section>
      <section class="card">${tit('pessoa', 'Cadastro')}${dl(sectionsFor(e.contract_type).flatMap(s => s.fields).map(f => [f.label, f.type === 'date' ? fmtDate(e.data[f.k]) : e.data[f.k]]))}</section></div>`, () => { $('#pw').onclick = senhaBox; }];
  },
  async meucontrato() {
    const { employee: e, contract: c } = await api('GET', '/portal');
    return [html`<div class="top noprint"><h1>Meu contrato</h1>${c ? html`<button class="btn" id="pr">${icon('imprimir')}Imprimir ou salvar PDF</button>` : ''}</div>${c ? html`<section class="card mat">${paper(c.text, c.signature, c.hash, [me.company.razao, e.name])}</section>` : html`<section class="card">${empty('Seu contrato não está neste sistema. Peça uma cópia ao RH.')}</section>`}`, () => { if (c) $('#pr').onclick = () => print(); }];
  },
});

const SAMPLE = [{ nome: 'Maria de Souza Lima', cpf: '529.982.247-25', nascimento: '1994-05-12', rg: '12.345.678-9', rg_orgao: 'SSP/SP', estado_civil: 'Solteiro(a)', nacionalidade: 'Brasileira', naturalidade: 'Campinas/SP', nome_mae: 'Ana de Souza', email: 'maria@exemplo.com', telefone: '(11) 98888-7777', cep: '01001-000', logradouro: 'Rua Exemplo', numero: '100', bairro: 'Centro', cidade: 'São Paulo', uf: 'SP', razao_social: 'Maria Lima Serviços Ltda', cnpj: '11.222.333/0001-81' }, { role: 'Analista', department: 'Financeiro', salary: 3500, start_date: today(), workload: 'segunda a sexta, das 8h às 17h48', workplace: 'sede da empresa', trial_days: 45 }];
function templatePage(t) {
  return [html`<div class="top"><h1>${t ? t.name : 'Novo modelo'}</h1><div class="row">${t ? html`<button class="btn del" id="rm">${icon('lixo')}Excluir modelo</button>` : ''}<button class="btn" id="pv">${icon('olho')}Ver exemplo</button></div></div><form class="card editor" id="tp" novalidate><div><div class="grid">${field({ k: 'name', label: 'Nome do modelo' }, t?.name)}${field(sel('contract_type', 'Vínculo', CONTRACT_TYPES), t?.contract_type)}
    ${field({ k: 'body', label: 'Texto do contrato', type: 'textarea', rows: 26, wide: true, hint: '# título, ## cláusula, **negrito**. Deixe uma linha vazia entre os parágrafos.' }, t?.body)}</div><br>${errorBox}<button class="btn pri">Salvar modelo</button></div>
    <aside><h2>Campos automáticos</h2><p class="mute">Clique para inserir no texto.</p>${Object.entries(TEMPLATE_VARS).map(([g, l]) => html`<strong>${g}</strong><div class="vars">${l.map(v => html`<button type="button" data-k="${v}">${v}</button>`)}</div>`)}</aside></form>`, () => {
    const f = $('#tp'), ta = f.elements.body;
    $$('[data-k]').forEach(b => b.onclick = () => { ta.setRangeText(`{{${b.dataset.k}}}`, ta.selectionStart, ta.selectionEnd, 'end'); ta.focus(); });
    $('#pv').onclick = () => modal('Exemplo com dados fictícios', html`<div class="sheet">${paper(fillTemplate(ta.value, contractVars(SAMPLE[0], { ...SAMPLE[1], contract_type: f.elements.contract_type.value }, me.company)).text, null, '', [me.company.razao, SAMPLE[0].nome])}</div>`);
    if (t) $('#rm').onclick = () => confirmBox('Excluir modelo', 'Os contratos já gerados continuam guardados.', 'Excluir modelo', async () => { await api('DELETE', '/templates/' + t.id); location.hash = '#/modelos'; });
    f.onsubmit = async e => { e.preventDefault(); showErrors(f); try { await api(t ? 'PUT' : 'POST', '/templates' + (t ? '/' + t.id : ''), values(f)); toast('Modelo salvo'); location.hash = '#/modelos'; } catch (x) { showErrors(f, x); } };
  }];
}

/* ---------- entrada e navegação ---------- */
function auth(aviso) {
  document.title = 'Entrar - Gestão de RH';
  app.innerHTML = String(html`<div class="auth"><form novalidate><h1>Gestão de RH</h1>${field({ k: 'email', label: 'E-mail', type: 'email', ac: 'username' })}${field({ k: 'password', label: 'Senha', type: 'password', ac: 'current-password' })}${errorBox}<button class="btn pri">Entrar</button><p class="mute">Esqueceu a senha? Peça uma nova ao administrador.</p></form></div>`);
  const f = $('form', app); if (aviso) showErrors(f, new Error(aviso));
  f.onsubmit = async e => { e.preventDefault(); const b = $('.pri', f), v = values(f); showErrors(f); if (!v.email.trim() || !v.password) return showErrors(f, new Error('Preencha e-mail e senha')); b.disabled = true; try { await entrar(v.email, v.password); await carregar(); location.hash = '#/'; route(); } catch (x) { if (x.status === 403) await sair(); showErrors(f, x); } finally { b.disabled = false; } };
}
function primeiraSenha() {
  document.title = 'Criar senha - Gestão de RH';
  app.innerHTML = String(html`<div class="auth"><form novalidate><h1>Crie sua senha</h1><p>Olá, ${first(me.user.name)}! A senha que você recebeu é provisória.</p>${field(NOVA)}${field({ k: 'again', label: 'Repita a nova senha', type: 'password', ac: 'new-password' })}${errorBox}<button class="btn pri">Salvar e continuar</button></form></div>`);
  const f = $('form', app); f.onsubmit = async e => { e.preventDefault(); const b = $('.pri', f), v = values(f); showErrors(f); if (v.password !== v.again) return showErrors(f, Object.assign(new Error('As senhas não são iguais'), { fields: { again: 'Digite a mesma senha' } })); b.disabled = true; try { await trocarSenha({ password: v.password }); route(); } catch (x) { showErrors(f, x); } finally { b.disabled = false; } };
}
let motivo = '';
/** Quem está usando. Sessão vencida, bloqueio ou suspensão levam de volta ao login. */
async function carregar() {
  if (!temSessao()) { me = {}; return; }
  try { me = await api('GET', '/me'); } catch (e) { if (e.status !== 401 && e.status !== 403) throw e; me = {}; motivo = e.message; esquecer(); if (e.status === 403) throw e; }
}
let moved = false; // na primeira tela o foco fica onde o navegador colocou
async function route() {
  const my = ++view, [name = '', ...args] = location.hash.replace(/^#\/?/, '').split('/');
  if (!me.user) { const m = motivo; motivo = ''; return auth(m); }
  if (me.mustChange) return primeiraSenha();
  const func = me.user.role === 'funcionario', menu = func ? NAV_F : NAV, master = ['clientes', 'usuarios', 'auditoria'];
  let page = menu.some(n => n[0] === name) || (me.admin && master.includes(name)) ? name : menu[0][0];
  if (me.admin && !me.companyId && !['usuarios', 'auditoria'].includes(page)) page = 'clientes';
  const wait = setTimeout(() => document.body.classList.add('loading'), 150);
  try {
    const r = await pages[page](...args); if (my !== view) return;
    const [body, after] = Array.isArray(r) ? r : [r];
    document.title = `${menu.find(n => n[0] === page)?.[1] || ({ usuarios: 'Usuários', auditoria: 'Histórico geral' }[page] || 'Empresas clientes')} - Gestão de RH`;
    const same = app.dataset.at === location.hash; app.dataset.at = location.hash;
    const nav = me.admin && !me.companyId ? [] : menu, groups = [...new Set(nav.map(n => n[2]))];
    document.body.classList.remove('navopen');
    app.innerHTML = String(html`<a class="skip" href="#conteudo" id="skip">Ir para o conteúdo</a><div class="shell"><div class="mob"><button id="mb" aria-label="Abrir menu" aria-expanded="false" aria-controls="side">${icon('menu')}</button><span>${me.company.razao || 'Gestão de RH'}</span></div><div class="veil" id="veil"></div>
      <aside class="side" id="side"><button class="shut" id="mx" aria-label="Fechar menu">${icon('fechar')}</button>${me.admin ? html`<div class="admin">${navLink('clientes', 'Empresas clientes', page)}${navLink('usuarios', 'Usuários', page, 'chave')}${navLink('auditoria', 'Histórico geral', page, 'historia')}${me.companyId ? html`<label>Empresa aberta<select id="sw">${me.companies.map(c => html`<option value="${c.id}" ${c.id === me.companyId ? raw('selected') : ''}>${c.razao}</option>`)}</select></label>` : ''}</div>` : html`<div class="brand">${me.company.razao || 'Gestão de RH'}</div>`}
      ${groups.map(g => html`${g ? html`<div class="sec">${g}</div>` : ''}<nav aria-label="${g || 'Principal'}">${nav.filter(n => n[2] === g).map(([k, l, , ic]) => navLink(k, l, page, ic))}</nav>`)}<div class="who"><span class="grow">${me.user.name}</span><button id="out-btn">${icon('sair')}Sair</button></div></aside><main class="page" id="conteudo">${body}</main></div>`);
    const abre = on => { document.body.classList.toggle('navopen', on); $('#mb').setAttribute('aria-expanded', on); $(on ? '#mx' : '#mb').focus(); };
    $('#mb').onclick = () => abre(true); $('#mx').onclick = $('#veil').onclick = () => abre(false); $('#side').onkeydown = e => { if (e.key === 'Escape' && document.body.classList.contains('navopen')) abre(false); };
    const h1 = $('main h1'); if (h1) h1.tabIndex = -1; $('#skip').onclick = e => { e.preventDefault(); h1?.focus(); };
    $('#out-btn').onclick = async () => { if (demo) return toast('A saída não faz parte da demonstração'); await sair(); me = {}; location.hash = '#/'; route(); };
    if ($('#sw')) $('#sw').onchange = async e => { await enter(+e.target.value); if (/^#\/?$/.test(location.hash)) route(); else location.hash = '#/'; };
    after?.(); if (!same) { scrollTo(0, 0); if (moved) h1?.focus({ preventScroll: true }); } moved = true;
  } catch (e) {
    if (my !== view) return;
    if (e.status === 401 || e.status === 403) { try { await carregar(); } catch { /* o motivo aparece no login */ } if (!me.user) return route(); }
    console.error(e); app.innerHTML = String(html`<div class="auth"><form><h1>Algo deu errado</h1><p>${e.message}</p><a class="btn pri" href="./">Voltar ao início</a></form></div>`);
  } finally { clearTimeout(wait); if (my === view) document.body.classList.remove('loading'); }
}
addEventListener('hashchange', () => { if (dlg.open) dlg.close(); route(); });
export const refresh = async () => { me = await api('GET', '/me'); };
if (!demo && !conectado) location.replace('demo/'); // sem Supabase configurado, só há a demonstração
else {
  try { await carregar(); route(); }
  catch (e) { if (motivo) route(); else app.innerHTML = String(html`<div class="auth"><form><h1>Não foi possível abrir</h1><p>${e.message}</p><button class="btn pri">Tentar de novo</button></form></div>`); }
}

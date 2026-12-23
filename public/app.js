import { CONTRACT_TYPES, MONTHS, TEMPLATE_VARS, sectionsFor, cleanPerson, contractVars, digits, fillTemplate, money, nextAnnual, renderText, today } from './shared.js';
import { html, raw, $, $$, api, toast, field, values, showErrors, errorBox, paper, fmtDate, dateTime } from './ui.js';
import { ICONS } from './icons.js';

const app = $('#app'), dlg = $('#dlg');
let me = {}, view = 0;
const NAV = [['', 'Início'], ['contratacoes', 'Contratações', 'Admissão'], ['vagas', 'Vagas', 'Admissão'], ['modelos', 'Modelos de contrato', 'Admissão'], ['colaboradores', 'Colaboradores', 'Equipe'], ['comunicados', 'Comunicados', 'Equipe'], ['aniversarios', 'Aniversários', 'Equipe'], ['ajustes', 'Ajustes', 'Empresa']];
const icon = k => raw(`<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg>`);
const navLink = (k, l, page) => html`<a href="#/${k}" ${k === page ? raw('aria-current="page"') : ''}>${icon(k || 'inicio')}${l}</a>`;
// Administrador geral (me.admin): vê todas as empresas clientes e entra em uma por vez (me.companyId).
const enter = async id => { await api('POST', '/companies/enter', { id }); me = await api('GET', '/me'); };
const base = () => me.linkBase || location.origin;
const first = n => n.split(' ')[0];
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
const wa = (phone, text) => { const d = digits(phone); return d.length >= 10 ? `https://wa.me/55${d}?text=${encodeURIComponent(text)}` : null; };
const waBtn = (phone, text, label = 'WhatsApp') => { const u = wa(phone, text); return u ? html`<a class="btn sm" target="_blank" rel="noopener" href="${u}">${label}</a>` : ''; };
async function copy(t) { try { await navigator.clipboard.writeText(t); toast('Link copiado'); } catch { prompt('Copie o link:', t); } }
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
const moneyIn = n => n == null ? '' : n.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
function vacancyForm(v) {
  const form = modal(v ? 'Editar vaga' : 'Nova vaga', html`<div class="grid">${VAC_FIELDS().map(f => field(f, v ? (f.k === 'salary' ? moneyIn(v.salary) : v[f.k]) : undefined))}</div>`, {
    left: v && html`<button type="button" class="btn del" id="rm">Excluir</button>`,
    onOk: async b => { await api(v ? 'PUT' : 'POST', '/vacancies' + (v ? '/' + v.id : ''), b); reload('Vaga salva'); } });
  if (v) $('#rm', form).onclick = () => confirmBox('Excluir vaga', `A vaga de ${v.title} será apagada.`, 'Excluir vaga', async () => { await api('DELETE', '/vacancies/' + v.id); reload('Vaga excluída'); });
}
const vacTag = v => v.overdue ? html`<span class="tag bad">Atrasada</span>` : html`<span class="tag ${{ Preenchida: 'ok', Pausada: 'warn', Cancelada: 'off' }[v.status] || ''}">${v.status}</span>`;

const ST = { aguardando_dados: ['Aguardando dados', 'warn'], aguardando_assinatura: ['Aguardando assinatura', 'warn'], assinado: ['Assinado, falta efetivar', ''], efetivado: ['Contratado', 'ok'], cancelado: ['Cancelada', 'off'] };
const admTag = a => a.expired ? html`<span class="tag bad">Link expirado</span>` : html`<span class="tag ${ST[a.status][1]}">${ST[a.status][0]}</span>`;
const admMsg = a => `Olá, ${first(a.name)}! Para seguir com sua contratação${me.company.razao ? ' em ' + me.company.razao : ''}, abra este link, preencha seus dados e confira o contrato: ${base()}/admissao/${a.token}`;
const bday = e => ({ e, ...nextAnnual(e.birth_date) });
const bdayMsg = e => `Feliz aniversário, ${first(e.name)}! ${me.company.razao ? 'Toda a equipe ' + me.company.razao : 'Toda a equipe'} deseja a você um ótimo dia.`;
const bdayItem = b => { const [, m, d] = b.date.split('-'); return html`<li><div class="day ${b.days === 0 ? 'now' : ''}"><i>${MONTHS[m - 1].slice(0, 3)}</i><b>${+d}</b></div><div class="grow"><strong>${b.e.name}</strong><small>${b.years} anos${b.e.department ? ', ' + b.e.department : ''}. ${b.days === 0 ? 'É hoje!' : b.days === 1 ? 'Amanhã' : `Em ${b.days} dias`}</small></div>${b.days === 0 ? waBtn(b.e.phone, bdayMsg(b.e), 'Dar parabéns') : ''}</li>`; };

const pages = {
  async clientes() {
    const l = await api('GET', '/companies'), sum = k => l.reduce((s, c) => s + c[k], 0);
    return [html`<div class="top"><h1>Empresas clientes</h1><button class="btn pri" id="nc">Nova empresa</button></div>
      <div class="tally"><div><b>${l.filter(c => c.active).length}</b><span>empresas ativas</span></div><div><b>${sum('employees')}</b><span>colaboradores</span></div><div><b>${sum('vacancies')}</b><span>vagas a preencher</span></div><div><b>${sum('admissions')}</b><span>contratações em andamento</span></div></div>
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
    const [emp, vac, adm, ann] = await Promise.all(['/employees', '/vacancies', '/admissions', '/announcements'].map(p => api('GET', p)));
    const act = emp.filter(e => e.status === 'Ativo'), openV = vac.filter(v => v.remaining > 0 && v.status === 'Aberta'), openA = adm.filter(a => !['efetivado', 'cancelado'].includes(a.status));
    const bd = act.filter(e => e.birth_date).map(bday).filter(b => b.days <= 30).sort((a, b) => a.days - b.days);
    const go = (href, label) => html`<a class="btn sm" href="${href}">${label}</a>`;
    const todo = [
      ...(me.company.razao ? [] : [['bad', 'Preencha os dados da sua empresa', 'Sem eles, os contratos saem com espaços em branco.', go('#/ajustes', 'Preencher')]]),
      ...openA.filter(a => a.status === 'assinado').map(a => ['', `${a.name} assinou o contrato`, `${a.job.role}, início em ${fmtDate(a.job.start_date)}. Falta efetivar.`, go('#/contratacoes/' + a.id, 'Conferir')]),
      ...openA.filter(a => a.expired).map(a => ['bad', `O link de ${a.name} expirou`, 'A pessoa não consegue mais abrir a contratação.', go('#/contratacoes/' + a.id, 'Gerar novo link')]),
      ...openV.filter(v => v.overdue).map(v => ['bad', `A vaga de ${v.title} passou do prazo`, `${plural(v.remaining, 'pessoa a contratar', 'pessoas a contratar')}, prazo era ${fmtDate(v.deadline)}.`, go('#/contratacoes/nova/' + v.id, 'Contratar')]),
      ...bd.filter(b => b.days === 0).map(b => ['sun', `Hoje é aniversário de ${b.e.name}`, `${b.years} anos${b.e.department ? ', ' + b.e.department : ''}`, waBtn(b.e.phone, bdayMsg(b.e), 'Dar parabéns')]),
    ];
    const hoje = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'long', day: 'numeric', month: 'long' });
    return html`<div class="top"><div><h1>Início</h1><span class="mute">${hoje[0].toUpperCase() + hoje.slice(1)}</span></div><a class="btn pri" href="#/contratacoes/nova">Contratar pessoa</a></div>
      <h2 class="todo-h">${todo.length ? 'Precisa da sua atenção' : 'Nada pendente hoje'}</h2>${todo.length ? html`<ul class="todo">${todo.map(([c, t, d, b]) => html`<li><span class="dot ${c}"></span><div class="grow"><strong>${t}</strong><small>${d}</small></div>${b}</li>`)}</ul>` : ''}
      <div class="tally">${[['colaboradores', act.length, 'colaborador ativo', 'colaboradores ativos'], ['vagas', openV.reduce((s, v) => s + v.remaining, 0), 'vaga a preencher', 'vagas a preencher'], ['contratacoes', openA.length, 'contratação em andamento', 'contratações em andamento'], ['aniversarios', bd.length, 'aniversário em 30 dias', 'aniversários em 30 dias']].map(([k, n, a, b]) => html`<a href="#/${k}"><b>${n}</b><span>${n === 1 ? a : b}</span></a>`)}</div>
      <div class="cols"><div><section class="card"><h2>Contratações em andamento</h2>${openA.length ? html`<ul class="list">${openA.slice(0, 6).map(a => html`<li><div class="grow"><a href="#/contratacoes/${a.id}"><strong>${a.name}</strong></a><small>${a.job.role}, início em ${fmtDate(a.job.start_date)}</small></div>${admTag(a)}</li>`)}</ul>` : empty('Nenhuma contratação em andamento.')}</section>
      <section class="card"><h2>Vagas mais urgentes</h2>${openV.length ? html`<ul class="list">${sortVac(openV).slice(0, 6).map(v => html`<li><div class="grow"><strong>${v.title}</strong><small>${plural(v.remaining, 'vaga', 'vagas')}${v.deadline ? `, até ${fmtDate(v.deadline)}` : ''}, aberta há ${plural(v.days_open, 'dia', 'dias')}</small></div>${v.overdue ? vacTag(v) : html`<span class="tag ${v.priority === 'Alta' ? 'warn' : ''}">Prioridade ${v.priority.toLowerCase()}</span>`}</li>`)}</ul>` : empty('Nenhuma vaga aberta.')}</section></div>
      <div><section class="card"><h2>Próximos aniversários</h2>${bd.length ? html`<ul class="list">${bd.slice(0, 7).map(bdayItem)}</ul>` : empty('Ninguém faz aniversário nos próximos 30 dias.')}</section>
      <section class="card"><h2>Últimos comunicados</h2>${ann.length ? html`<ul class="list">${ann.slice(0, 4).map(a => html`<li><div class="grow"><a href="#/comunicados/${a.id}"><strong>${a.title}</strong></a><small>${dateTime(a.created_at)}</small></div><span class="mute">${a.confirmed} de ${a.total} confirmaram</span></li>`)}</ul>` : empty('Nenhum comunicado enviado.')}</section></div></div>`;
  },

  async vagas() {
    const all = await api('GET', '/vacancies');
    const draw = () => {
      const st = $('#fs').value, dp = $('#fd').value;
      const list = sortVac(all.filter(v => (st === 'pend' ? v.remaining > 0 : !st || v.status === st) && (!dp || v.department === dp)));
      const by = {}; for (const v of list) { const g = by[v.department || 'Sem departamento'] ??= { q: 0, f: 0, r: 0, p: 0 }; g.q += v.quantity; g.f += v.filled; g.r += v.remaining; g.p += v.in_progress; }
      $('#out').innerHTML = String(list.length ? html`<section class="card scroll"><table><thead><tr><th>Cargo</th><th>Situação</th><th>Prioridade</th><th class="num">Faltam</th><th class="num">Em contratação</th><th class="num">Dias aberta</th><th>Prazo</th><th class="noprint"></th></tr></thead><tbody>${list.map(v => html`<tr><td><button class="link" data-v="${v.id}">${v.title}</button><small>${[v.department, v.contract_type, v.reason].filter(Boolean).join(', ')}</small></td><td>${vacTag(v)}</td><td>${v.priority}</td><td class="num"><strong>${v.remaining}</strong> de ${v.quantity}</td><td class="num">${v.in_progress}</td><td class="num">${v.remaining ? v.days_open : ''}</td><td>${fmtDate(v.deadline) || 'Sem prazo'}</td><td class="noprint">${v.remaining && v.status === 'Aberta' ? html`<a class="btn sm" href="#/contratacoes/nova/${v.id}">Contratar</a>` : ''}</td></tr>`)}</tbody></table></section>
        <section class="card scroll"><h2>Resumo por departamento</h2><table><thead><tr><th>Departamento</th><th class="num">Solicitadas</th><th class="num">Preenchidas</th><th class="num">Em contratação</th><th class="num">Faltam</th></tr></thead><tbody>${Object.entries(by).sort((a, b) => b[1].r - a[1].r).map(([d, g]) => html`<tr><td>${d}</td><td class="num">${g.q}</td><td class="num">${g.f}</td><td class="num">${g.p}</td><td class="num"><strong>${g.r}</strong></td></tr>`)}</tbody></table></section>`
        : html`<section class="card">${empty(all.length ? 'Nenhuma vaga com esse filtro.' : 'Cadastre a primeira vaga para acompanhar o que falta preencher.')}</section>`);
      $$('[data-v]').forEach(b => b.onclick = () => vacancyForm(all.find(v => v.id === +b.dataset.v)));
    };
    return [html`<div class="top"><h1>Relatório de vagas</h1><div class="row noprint"><button class="btn" id="pr">Imprimir ou PDF</button><a class="btn" href="/api/vacancies.csv">Baixar planilha</a><button class="btn pri" id="nv">Nova vaga</button></div></div><p class="printonly">${me.company.razao || ''} Emitido em ${fmtDate(today())}</p>
      <div class="filters noprint"><select id="fs" aria-label="Situação"><option value="pend">A preencher</option><option value="">Todas</option>${['Aberta', 'Pausada', 'Preenchida', 'Cancelada'].map(s => html`<option>${s}</option>`)}</select><select id="fd" aria-label="Departamento"><option value="">Todos os departamentos</option>${uniq(all.map(v => v.department)).map(d => html`<option>${d}</option>`)}</select></div><div id="out"></div>`,
      () => { draw(); $('#fs').onchange = $('#fd').onchange = draw; $('#nv').onclick = () => vacancyForm(); $('#pr').onclick = () => print(); }];
  },

  async contratacoes(id, extra) {
    if (id === 'nova') return newAdmission(extra);
    if (id) return admissionPage(id);
    const l = await api('GET', '/admissions');
    return html`<div class="top"><h1>Contratações</h1><a class="btn pri" href="#/contratacoes/nova">Contratar pessoa</a></div>${l.length ? [['Em andamento', l.filter(a => !['efetivado', 'cancelado'].includes(a.status))], ['Encerradas', l.filter(a => ['efetivado', 'cancelado'].includes(a.status))]].filter(g => g[1].length).map(([t, l]) => html`<section class="card"><h2>${t} (${l.length})</h2><table><thead><tr><th>Pessoa</th><th>Cargo</th><th>Vínculo</th><th>Início</th><th>Forma</th><th>Situação</th></tr></thead><tbody>${l.map(a => html`<tr><td><a href="#/contratacoes/${a.id}"><strong>${a.name}</strong></a></td><td>${a.job.role}</td><td>${a.job.contract_type}</td><td>${fmtDate(a.job.start_date)}</td><td>${a.origin === 'link' ? 'Link enviado' : 'Preenchida pelo RH'}</td><td>${admTag(a)}</td></tr>`)}</tbody></table></section>`) : empty('Envie um link para a pessoa preencher os dados ou preencha você mesmo.')}`;
  },

  async comunicados(id) {
    if (id === 'novo') return newAnnouncement();
    if (id) return announcementPage(id);
    const l = await api('GET', '/announcements');
    return html`<div class="top"><h1>Comunicados</h1><a class="btn pri" href="#/comunicados/novo">Novo comunicado</a></div><section class="card scroll">${l.length ? html`<table><thead><tr><th>Título</th><th>Para</th><th>Enviado em</th><th class="num">Abriram</th><th class="num">Confirmaram</th></tr></thead><tbody>${l.map(a => html`<tr><td><a href="#/comunicados/${a.id}"><strong>${a.title}</strong></a><small>Por ${a.author}</small></td><td>${a.audience}</td><td>${dateTime(a.created_at)}</td><td class="num">${a.opened} de ${a.total}</td><td class="num">${a.confirmed} de ${a.total}</td></tr>`)}</tbody></table>` : empty('Nenhum comunicado ainda. Cada pessoa recebe um link próprio e você vê quem leu.')}</section>`;
  },

  async colaboradores() {
    const all = await api('GET', '/employees');
    const draw = () => {
      const t = $('#q').value.toLowerCase(), dp = $('#fd').value, st = $('#fs').value;
      const l = all.filter(e => (!st || e.status === st) && (!dp || e.department === dp) && (!t || `${e.name} ${e.role} ${e.cpf} ${e.email}`.toLowerCase().includes(t)));
      $('#n').textContent = plural(l.length, 'pessoa', 'pessoas');
      $('#out').innerHTML = String(l.length ? html`<table><thead><tr><th>Nome</th><th>Cargo</th><th>Vínculo</th><th>Contato</th><th>Admissão</th><th>Situação</th></tr></thead><tbody>${l.map(e => html`<tr><td><button class="link" data-e="${e.id}">${e.name}</button></td><td>${e.role}<small>${e.department}</small></td><td>${e.contract_type}</td><td>${e.phone}<small>${e.email}</small></td><td>${fmtDate(e.hired_at)}</td><td><span class="tag ${e.status === 'Ativo' ? 'ok' : 'off'}">${e.status}</span></td></tr>`)}</tbody></table>` : empty(all.length ? 'Ninguém encontrado com esse filtro.' : 'Cadastre quem já trabalha na empresa ou importe uma planilha.'));
      $$('[data-e]').forEach(b => b.onclick = () => employeeForm(all.find(e => e.id === +b.dataset.e)));
    };
    return [html`<div class="top"><h1>Colaboradores</h1><div class="row"><a class="btn" href="/api/employees.csv">Baixar planilha</a><button class="btn" id="im">Importar planilha</button><button class="btn pri" id="nv">Cadastrar colaborador</button></div></div>
      <div class="filters"><input id="q" type="search" placeholder="Buscar por nome, cargo ou CPF" aria-label="Buscar"><select id="fd" aria-label="Departamento"><option value="">Todos os departamentos</option>${uniq(all.map(v => v.department)).map(d => html`<option>${d}</option>`)}</select><select id="fs" aria-label="Situação"><option>Ativo</option><option>Desligado</option><option value="">Todos</option></select><span class="mute" id="n" role="status"></span></div><section class="card scroll" id="out"></section>`,
      () => { draw(); $('#q').oninput = $('#fd').onchange = $('#fs').onchange = draw; $('#nv').onclick = () => employeeForm(); $('#im').onclick = importForm; }];
  },

  async aniversarios() {
    const emp = (await api('GET', '/employees')).filter(e => e.status === 'Ativo');
    const has = emp.filter(e => e.birth_date), cur = +today().slice(5, 7);
    const now = has.map(bday).filter(b => b.days <= 30).sort((a, b) => a.days - b.days);
    const works = emp.filter(e => e.hired_at && e.hired_at < today()).map(e => ({ e, ...nextAnnual(e.hired_at) })).filter(b => b.days <= 30 && b.years > 0).sort((a, b) => a.days - b.days);
    const miss = emp.length - has.length;
    return html`<div class="top"><h1>Aniversários</h1>${has.length ? html`<a class="btn" href="/api/birthdays.ics">Baixar para a agenda</a>` : ''}</div>
      ${miss ? html`<div class="note">${plural(miss, 'colaborador está', 'colaboradores estão')} sem data de nascimento. <a href="#/colaboradores">Completar cadastro</a></div>` : ''}
      <div class="cols"><section class="card"><h2>Próximos 30 dias</h2>${now.length ? html`<ul class="list">${now.map(bdayItem)}</ul>` : empty('Ninguém faz aniversário nos próximos 30 dias.')}</section>
      <section class="card"><h2>Tempo de empresa</h2>${works.length ? html`<ul class="list">${works.map(b => html`<li><div class="grow"><strong>${b.e.name}</strong><small>Completa ${plural(b.years, 'ano', 'anos')} em ${fmtDate(b.date)}</small></div></li>`)}</ul>` : empty('Nenhuma data nos próximos 30 dias.')}</section></div>
      <section class="card"><h2>Ano todo</h2><dl class="months">${MONTHS.map((m, i) => { const l = has.filter(e => +e.birth_date.slice(5, 7) === i + 1).sort((a, b) => a.birth_date.slice(8) - b.birth_date.slice(8)); return html`<div class="${i + 1 === cur ? 'cur' : ''}"><dt>${m[0].toUpperCase() + m.slice(1)}</dt><dd>${l.length ? l.map(e => html`<span><b>${+e.birth_date.slice(8)}</b>${e.name}</span>`) : html`<span class="mute">Ninguém</span>`}</dd></div>`; })}</dl></section>`;
  },

  async modelos(id) {
    const l = await api('GET', '/templates');
    if (id) return templatePage(id === 'novo' ? null : l.find(t => t.id === +id));
    return html`<div class="top"><h1>Modelos de contrato</h1><a class="btn pri" href="#/modelos/novo">Novo modelo</a></div><div class="note">Os modelos que já vêm no sistema são um ponto de partida. Peça para seu advogado ou contador revisar antes de usar.</div><section class="card">${l.length ? html`<ul class="list">${l.map(t => html`<li><a class="grow" href="#/modelos/${t.id}"><strong>${t.name}</strong></a><span class="tag">${t.contract_type}</span></li>`)}</ul>` : empty('Crie um modelo para gerar contratos.')}</section>`;
  },

  async ajustes() {
    const users = await api('GET', '/users'), c = me.company;
    return [html`<div class="top"><h1>Ajustes</h1></div><div class="cols wide"><form class="card" id="co" novalidate><h2>Dados da empresa</h2><p class="mute">Aparecem nos contratos e nos links enviados.</p><div class="grid">${[{ k: 'razao', label: 'Razão social', wide: true }, { k: 'cnpj', label: 'CNPJ', type: 'cnpj' }, { k: 'cidade', label: 'Cidade/UF', ph: 'São Paulo/SP' }, { k: 'endereco', label: 'Endereço completo', wide: true }, { k: 'representante', label: 'Quem assina pela empresa' }, { k: 'representante_cpf', label: 'CPF de quem assina', type: 'cpf' }].map(f => field(f, c[f.k]))}</div><br>${errorBox}<button class="btn pri">Salvar empresa</button></form>
      <div><section class="card"><h2>Acessos ao sistema</h2><ul class="list">${users.map(u => html`<li><div class="grow"><strong>${u.name}</strong><small>${u.email}</small></div>${u.id === me.user.id ? html`<span class="mute">Você</span>` : html`<button class="btn sm del" data-u="${u.id}">Remover</button>`}</li>`)}</ul><br><div class="row"><button class="btn" id="nu">Adicionar acesso</button><button class="btn" id="pw">Trocar minha senha</button></div></section>
      <section class="card"><h2>Envio de e-mail</h2><p>${me.mail ? 'Configurado. Os comunicados são enviados por e-mail automaticamente.' : 'Não configurado. Por enquanto, envie os links por WhatsApp. Para ativar, preencha as linhas SMTP do arquivo .env no servidor.'}</p></section></div></div>`,
      () => {
        $('#co').onsubmit = async e => { e.preventDefault(); showErrors(e.target); try { me.company = await api('PUT', '/company', values(e.target)); reload('Empresa salva'); } catch (x) { showErrors($('#co'), x); } };
        $('#nu').onclick = () => modal('Adicionar acesso', html`<div class="grid">${[{ k: 'name', label: 'Nome', wide: true }, { k: 'email', label: 'E-mail', type: 'email' }, { k: 'password', label: 'Senha provisória', type: 'password', ac: 'new-password', hint: 'Mínimo de 10 caracteres' }].map(f => field(f))}</div><p class="mute"><br>Esta pessoa verá todos os dados, inclusive salários e documentos.</p>`, { onOk: async b => { await api('POST', '/users', b); reload('Acesso criado'); } });
        $('#pw').onclick = () => modal('Trocar minha senha', html`<div class="grid">${field({ k: 'current', label: 'Senha atual', type: 'password', ac: 'current-password' })}${field({ k: 'password', label: 'Nova senha', type: 'password', ac: 'new-password', hint: 'Mínimo de 10 caracteres' })}</div>`, { onOk: async b => { await api('POST', '/password', b); toast('Senha alterada'); } });
        $$('[data-u]').forEach(b => b.onclick = () => { const u = users.find(x => x.id === +b.dataset.u); confirmBox('Remover acesso', `${u.name} não conseguirá mais entrar.`, 'Remover acesso', async () => { await api('DELETE', '/users/' + u.id); reload('Acesso removido'); }); });
      }];
  },
};
const sortVac = l => { const p = { Alta: 0, Média: 1, Baixa: 2 }; return [...l].sort((a, b) => b.overdue - a.overdue || p[a.priority] - p[b.priority] || (a.deadline || '9').localeCompare(b.deadline || '9')); };

/* ---------- colaborador ---------- */
const personFields = (type, data, keepReq = []) => sectionsFor(type).map(s => html`<fieldset><legend>${s.title}</legend><div class="grid">${s.fields.map(f => field({ ...f, opt: !keepReq.includes(f.k), def: undefined }, data[f.k]))}</div></fieldset>`);
function employeeForm(e) {
  const f = modal(e ? e.name : 'Cadastrar colaborador', html`<fieldset><legend>Vínculo</legend><div class="grid">${[{ k: 'role', label: 'Cargo', opt: true }, { k: 'department', label: 'Departamento', opt: true }, sel('contract_type', 'Tipo', CONTRACT_TYPES), { k: 'salary', label: 'Salário', type: 'money', opt: true, ph: '3.500,00' }, { k: 'hired_at', label: 'Admissão', type: 'date', opt: true }, sel('status', 'Situação', ['Ativo', 'Desligado']), { k: 'left_at', label: 'Data do desligamento', type: 'date', opt: true }].map(x => field(x, e ? (x.k === 'salary' ? moneyIn(e.salary) : e[x.k]) : undefined))}</div></fieldset><div id="pf"></div>`, {
    onOk: async b => { await api(e ? 'PUT' : 'POST', '/employees' + (e ? '/' + e.id : ''), { ...b, data: b }); reload('Colaborador salvo'); } });
  const draw = d => { $('#pf', f).innerHTML = String(personFields(f.elements.contract_type.value, d, ['nome']).join('')); };
  draw(e?.data || {});
  f.elements.contract_type.onchange = () => draw({ ...e?.data, ...values(f) });
  const left = () => { $('[data-f=left_at]', f).hidden = f.elements.status.value !== 'Desligado'; }; left(); f.elements.status.onchange = left;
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
const COLS = { nome: 'nome', cpf: 'cpf', 'e-mail': 'email', email: 'email', telefone: 'telefone', celular: 'telefone', nascimento: 'nascimento', 'data de nascimento': 'nascimento', cargo: 'role', departamento: 'department', setor: 'department', vinculo: 'contract_type', salario: 'salary', admissao: 'hired_at', 'data de admissao': 'hired_at', situacao: 'status', desligamento: 'left_at' };
const isoDate = s => { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : s; };
function importForm() {
  modal('Importar planilha', html`<p>Salve sua planilha como CSV, com os títulos na primeira linha. Colunas aceitas: Nome, CPF, E-mail, Telefone, Nascimento, Cargo, Departamento, Vínculo, Salário e Admissão. Só o nome é obrigatório.</p><label class="f"><span>Arquivo CSV</span><input type="file" name="file" accept=".csv,.txt,text/csv"></label><div id="res"></div>`, { ok: 'Importar', onOk: async b => {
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
    <form class="card" id="na" novalidate><div class="choice"><label><input type="radio" name="origin" value="link" checked><span><b>Enviar um link</b>A pessoa preenche os dados e assina pelo celular.</span></label><label><input type="radio" name="origin" value="manual"><span><b>Preencher eu mesmo</b>Você digita os dados e já gera o contrato.</span></label></div>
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
  const a = await api('GET', '/admissions/' + id), j = a.job, link = `${base()}/admissao/${a.token}`;
  const live = !['efetivado', 'cancelado'].includes(a.status), waiting = live && a.status !== 'assinado';
  const n = { aguardando_dados: 0, aguardando_assinatura: 1, assinado: 2, efetivado: 3 }[a.status];
  return [html`<div class="top noprint"><div><h1>${a.name}</h1><span class="mute">${j.role}, ${j.contract_type}, início em ${fmtDate(j.start_date)}</span></div>${admTag(a)}</div>
    ${a.status === 'cancelado' ? '' : html`<ol class="steps noprint">${['Dados', 'Assinatura', 'Efetivar', 'Contratado'].map((s, i) => html`<li class="${i < n || n === 3 ? 'done' : i === n ? 'cur' : ''}">${s}</li>`)}</ol>`}
    <div class="cols wide"><section class="card mat">${a.contract ? html`${a.missing.length && a.status === 'aguardando_assinatura' ? html`<div class="note noprint">Em branco no contrato: ${a.missing.join(', ').replace(/_/g, ' ')}.</div>` : ''}${paper(a.contract, a.signature, a.contract_hash, [me.company.razao, a.data.nome])}` : empty('O contrato aparece aqui quando os dados forem preenchidos.')}</section>
    <div class="noprint info">${waiting ? html`<section class="next"><h2>${a.status === 'aguardando_dados' ? 'Envie o link para preencher os dados' : 'Envie o link para ler e assinar'}</h2>${a.expired ? html`<p>O link venceu em ${dateTime(a.expires_at)}.</p><button class="btn pri" data-a="renew">Gerar novo link</button>` : html`<div class="copy"><input readonly value="${link}" aria-label="Link"><button class="btn" data-a="copy">Copiar</button></div><div class="row">${waBtn(a.phone, admMsg(a), 'Enviar por WhatsApp')}${me.mail && a.email ? html`<button class="btn sm" data-a="email">Enviar por e-mail</button>` : ''}</div><p><br>Vale até ${dateTime(a.expires_at)}. Quem tiver o link acessa os dados, então envie só para a pessoa.</p>`}</section>` : ''}
    ${a.status === 'assinado' ? html`<section class="next"><h2>Contrato assinado</h2><p>Confira os dados e efetive para incluir a pessoa na equipe.</p><button class="btn pri" data-a="finish">Efetivar contratação</button></section>` : ''}
    <div class="acts">${a.contract ? html`<button class="btn" data-a="print">Imprimir ou PDF</button>` : ''}${a.status === 'aguardando_assinatura' ? html`<button class="btn" data-a="finish">Efetivar contratação</button>` : ''}${waiting ? html`<button class="btn" data-a="edit">${a.contract ? 'Editar dados' : 'Editar ou preencher eu mesmo'}</button>` : ''}${live && a.contract ? html`<button class="btn" data-a="reopen">Reabrir</button>` : ''}${a.employee_id ? html`<a class="btn" href="#/colaboradores">Ver colaboradores</a>` : ''}${live ? html`<button class="btn quiet del" data-a="cancel">Cancelar contratação</button>` : ''}</div>
    <section class="card"><h2>Condições</h2><dl>${[['Salário ou valor', money(j.salary)], ['Departamento', j.department], ['Jornada', j.workload], ['Local', j.workplace], ['Experiência', j.trial_days && `${j.trial_days} dias`]].filter(x => x[1]).map(([k, v]) => html`<dt>${k}</dt><dd>${v}</dd>`)}</dl></section>
    ${a.data.nome ? html`<section class="card"><h2>Dados da pessoa</h2><dl>${sectionsFor(j.contract_type).flatMap(s => s.fields).filter(f => a.data[f.k]).map(f => html`<dt>${f.label}</dt><dd>${f.type === 'date' ? fmtDate(a.data[f.k]) : a.data[f.k]}</dd>`)}</dl></section>` : ''}</div></div>`, () => {
    document.title = `Contrato - ${a.name}`;
    const act = (path, msg) => async () => { await api('POST', `/admissions/${id}/${path}`, {}); reload(msg); };
    const A = {
      copy: () => copy(link), print: () => print(),
      email: async () => { await act('email')(); toast('E-mail enviado'); }, renew: act('renew', 'Novo link gerado'),
      reopen: () => confirmBox('Reabrir contratação', `O contrato atual${a.signature ? ' e a assinatura serão descartados' : ' será descartado'} e um novo link será gerado para a pessoa corrigir os dados.`, 'Reabrir', act('reopen', 'Contratação reaberta')),
      cancel: () => confirmBox('Cancelar contratação', `O link de ${a.name} deixará de funcionar. Isso não pode ser desfeito.`, 'Cancelar contratação', act('cancel', 'Contratação cancelada')),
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
  const ms = { enviado: 'Enviado', erro: 'Falhou', pendente: a.sending ? 'Enviando' : 'Não enviado' };
  return [html`<div class="top"><div><h1>${a.title}</h1><span class="mute">Por ${a.author}, em ${dateTime(a.created_at)}. Para: ${a.audience}</span></div><div class="row noprint">${me.mail && unsent && !a.sending ? html`<button class="btn" id="rs">Reenviar e-mails pendentes</button>` : ''}<button class="btn" id="rf">Atualizar</button><button class="btn del" id="rm">Excluir</button></div></div>
    <section class="card body">${raw(renderText(a.body))}</section><section class="card scroll"><h2>${conf} de ${R.length} confirmaram a leitura</h2><table><thead><tr><th>Pessoa</th>${me.mail ? html`<th>E-mail</th>` : ''}<th>Leitura</th><th class="noprint">Enviar</th></tr></thead><tbody>${R.map((r, i) => html`<tr><td>${r.name}<small>${r.department}</small></td>${me.mail ? html`<td>${r.email ? ms[r.email_status] : 'Sem e-mail'}</td>` : ''}<td>${r.confirmed_at ? html`<span class="tag ok">Confirmou</span><small>${dateTime(r.confirmed_at)}</small>` : r.read_at ? html`<span class="tag warn">Abriu</span>` : html`<span class="tag off">Não abriu</span>`}</td><td class="noprint"><div class="row">${waBtn(r.phone, `Olá, ${first(r.name)}! Há um comunicado do RH para você: ${a.title}. Leia e confirme aqui: ${link(r)}`)}<button class="btn sm" data-c="${i}">Copiar link</button></div></td></tr>`)}</tbody></table></section>`, () => {
    $$('[data-c]').forEach(b => b.onclick = () => copy(link(R[b.dataset.c]))); $('#rf').onclick = () => reload();
    $('#rm').onclick = () => confirmBox('Excluir comunicado', 'Os links deixam de funcionar e o registro de quem leu será perdido.', 'Excluir comunicado', async () => { await api('DELETE', '/announcements/' + id); location.hash = '#/comunicados'; });
    if ($('#rs')) $('#rs').onclick = async () => { try { await api('POST', `/announcements/${id}/send`, {}); reload('Enviando'); } catch (e) { toast(e.message); } };
  }];
}

/* ---------- modelos ---------- */
const SAMPLE = [{ nome: 'Maria de Souza Lima', cpf: '529.982.247-25', nascimento: '1994-05-12', rg: '12.345.678-9', rg_orgao: 'SSP/SP', estado_civil: 'Solteiro(a)', nacionalidade: 'Brasileira', naturalidade: 'Campinas/SP', nome_mae: 'Ana de Souza', email: 'maria@exemplo.com', telefone: '(11) 98888-7777', cep: '01001-000', logradouro: 'Rua Exemplo', numero: '100', bairro: 'Centro', cidade: 'São Paulo', uf: 'SP', razao_social: 'Maria Lima Serviços Ltda', cnpj: '11.222.333/0001-81' }, { role: 'Analista', department: 'Financeiro', salary: 3500, start_date: today(), workload: 'segunda a sexta, das 8h às 17h48', workplace: 'sede da empresa', trial_days: 45 }];
function templatePage(t) {
  return [html`<div class="top"><h1>${t ? t.name : 'Novo modelo'}</h1><div class="row">${t ? html`<button class="btn del" id="rm">Excluir modelo</button>` : ''}<button class="btn" id="pv">Ver exemplo</button></div></div><form class="card editor" id="tp" novalidate><div><div class="grid">${field({ k: 'name', label: 'Nome do modelo' }, t?.name)}${field(sel('contract_type', 'Vínculo', CONTRACT_TYPES), t?.contract_type)}
    ${field({ k: 'body', label: 'Texto do contrato', type: 'textarea', rows: 26, wide: true, hint: '# título, ## cláusula, **negrito**. Deixe uma linha vazia entre os parágrafos.' }, t?.body)}</div><br>${errorBox}<button class="btn pri">Salvar modelo</button></div>
    <aside><h2>Campos automáticos</h2><p class="mute">Clique para inserir no texto. Eles são trocados pelos dados de cada pessoa.</p>${Object.entries(TEMPLATE_VARS).map(([g, l]) => html`<strong>${g}</strong><div class="vars">${l.map(v => html`<button type="button" data-k="${v}">${v}</button>`)}</div>`)}</aside></form>`, () => {
    const f = $('#tp'), ta = f.elements.body;
    $$('[data-k]').forEach(b => b.onclick = () => { ta.setRangeText(`{{${b.dataset.k}}}`, ta.selectionStart, ta.selectionEnd, 'end'); ta.focus(); });
    $('#pv').onclick = () => modal('Exemplo com dados fictícios', html`<div class="sheet">${paper(fillTemplate(ta.value, contractVars(SAMPLE[0], { ...SAMPLE[1], contract_type: f.elements.contract_type.value }, me.company)).text, null, '', [me.company.razao, SAMPLE[0].nome])}</div>`);
    if (t) $('#rm').onclick = () => confirmBox('Excluir modelo', 'Os contratos já gerados continuam guardados.', 'Excluir modelo', async () => { await api('DELETE', '/templates/' + t.id); location.hash = '#/modelos'; });
    f.onsubmit = async e => { e.preventDefault(); showErrors(f); try { await api(t ? 'PUT' : 'POST', '/templates' + (t ? '/' + t.id : ''), values(f)); toast('Modelo salvo'); location.hash = '#/modelos'; } catch (x) { showErrors(f, x); } };
  }];
}

/* ---------- entrada e navegação ---------- */
function auth(code) {
  const setup = me.needsSetup;
  app.innerHTML = String(html`<div class="auth"><form novalidate><h1>${setup ? 'Criar primeiro acesso' : 'Gestão de RH'}</h1>${setup ? html`${field({ k: 'code', label: 'Código de instalação', hint: 'Aparece no terminal onde o sistema foi iniciado.' }, code)}${field({ k: 'name', label: 'Seu nome', ac: 'name' })}` : ''}${field({ k: 'email', label: 'E-mail', type: 'email', ac: 'username' })}${field({ k: 'password', label: 'Senha', type: 'password', ac: setup ? 'new-password' : 'current-password', hint: setup ? 'Mínimo de 10 caracteres' : '' })}${errorBox}<button class="btn pri">${setup ? 'Criar acesso' : 'Entrar'}</button></form></div>`);
  $('form', app).onsubmit = async e => { e.preventDefault(); const f = e.target; showErrors(f); try { await api('POST', setup ? '/setup' : '/login', values(f)); me = await api('GET', '/me'); if (setup) location.hash = '#/ajustes'; route(); } catch (x) { showErrors(f, x); } };
}
let moved = false; // na primeira tela o foco fica onde o navegador colocou
async function route() {
  const my = ++view, [name = '', ...args] = location.hash.replace(/^#\/?/, '').split('/');
  if (!me.user) return auth(name === 'instalar' ? args[0] : '');
  let page = Object.hasOwn(pages, name) ? name : '';
  if (page === 'clientes' && !me.admin) page = '';
  if (me.admin && !me.companyId) page = 'clientes';
  const wait = setTimeout(() => document.body.classList.add('loading'), 150);
  try {
    const r = await pages[page](...args); if (my !== view) return;
    const [body, after] = Array.isArray(r) ? r : [r];
    document.title = `${NAV.find(n => n[0] === page)?.[1] || 'Empresas clientes'} - Gestão de RH`;
    const same = app.dataset.at === location.hash; app.dataset.at = location.hash;
    const nav = me.admin && !me.companyId ? [] : NAV, groups = [...new Set(nav.map(n => n[2]))];
    document.body.classList.remove('navopen');
    app.innerHTML = String(html`<a class="skip" href="#conteudo" id="skip">Ir para o conteúdo</a><div class="shell"><div class="mob"><button id="mb" aria-label="Abrir menu" aria-expanded="false" aria-controls="side">${icon('menu')}</button><span>${me.company.razao || 'Gestão de RH'}</span></div><div class="veil" id="veil"></div>
      <aside class="side" id="side"><button class="shut" id="mx" aria-label="Fechar menu">${icon('fechar')}</button>${me.admin ? html`<div class="admin">${navLink('clientes', 'Empresas clientes', page)}${me.companyId ? html`<label>Empresa aberta<select id="sw">${me.companies.map(c => html`<option value="${c.id}" ${c.id === me.companyId ? raw('selected') : ''}>${c.razao}</option>`)}</select></label>` : ''}</div>` : html`<div class="brand">${me.company.razao || 'Gestão de RH'}</div>`}
      ${groups.map(g => html`${g ? html`<div class="sec">${g}</div>` : ''}<nav aria-label="${g || 'Principal'}">${nav.filter(n => n[2] === g).map(([k, l]) => navLink(k, l, page))}</nav>`)}<div class="who"><span class="grow">${me.user.name}</span><button id="out-btn">Sair</button></div></aside><main class="page" id="conteudo">${body}</main></div>`);
    const menu = on => { document.body.classList.toggle('navopen', on); $('#mb').setAttribute('aria-expanded', on); $(on ? '#mx' : '#mb').focus(); };
    $('#mb').onclick = () => menu(true); $('#mx').onclick = $('#veil').onclick = () => menu(false); $('#side').onkeydown = e => { if (e.key === 'Escape' && document.body.classList.contains('navopen')) menu(false); };
    const h1 = $('main h1'); if (h1) h1.tabIndex = -1; $('#skip').onclick = e => { e.preventDefault(); h1?.focus(); };
    $('#out-btn').onclick = async () => { try { await api('POST', '/logout', {}); me = await api('GET', '/me'); route(); } catch (e) { toast(e.message); } };
    if ($('#sw')) $('#sw').onchange = async e => { await enter(+e.target.value); if (/^#\/?$/.test(location.hash)) route(); else location.hash = '#/'; };
    after?.(); if (!same) { scrollTo(0, 0); if (moved) h1?.focus({ preventScroll: true }); } moved = true;
  } catch (e) {
    if (my !== view) return;
    if (e.status === 401) { me = await api('GET', '/me'); return route(); }
    console.error(e); app.innerHTML = String(html`<div class="auth"><form><h1>Algo deu errado</h1><p>${e.message}</p><a class="btn pri" href="./">Voltar ao início</a></form></div>`);
  } finally { clearTimeout(wait); if (my === view) document.body.classList.remove('loading'); }
}
addEventListener('hashchange', () => { if (dlg.open) dlg.close(); route(); });
me = await api('GET', '/me'); route();
export const refresh = async () => { me = await api('GET', '/me'); };

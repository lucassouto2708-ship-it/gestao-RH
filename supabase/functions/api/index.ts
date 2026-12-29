// @ts-nocheck
// ARQUIVO GERADO. Edite supabase/src/api.js e rode "npm run build".

// supabase/src/api.js
import { createClient } from "npm:@supabase/supabase-js@2.121.0";
import nodemailer from "npm:nodemailer@11.1.0";
import { AsyncLocalStorage } from "node:async_hooks";

// supabase/src/modelos.js
var employer = `**EMPREGADOR:** {{empresa_razao}}, CNPJ {{empresa_cnpj}}, com sede em {{empresa_endereco}}, neste ato representado por {{empresa_representante}}, CPF {{empresa_representante_cpf}}.

**EMPREGADO(A):** {{nome}}, {{nacionalidade}}, estado civil {{estado_civil}}, nascimento em {{nascimento}}, RG {{rg}} {{rg_orgao}}, CPF {{cpf}}, residente em {{endereco_completo}}.

As partes firmam o presente contrato individual de trabalho, regido pela Consolidação das Leis do Trabalho (CLT) e pelas cláusulas seguintes.`;
var common = (n) => `## ${n}. Remuneração
O salário mensal é de {{salario}} ({{salario_extenso}}), pago até o quinto dia útil do mês seguinte ao trabalhado, com os descontos previstos em lei.

## ${n + 1}. Jornada e local
A jornada será: {{jornada}}. O trabalho será prestado em: {{local_trabalho}}.

## ${n + 2}. Deveres e confidencialidade
O(A) EMPREGADO(A) cumprirá as normas internas do EMPREGADOR e manterá sigilo sobre as informações a que tiver acesso em razão do trabalho, inclusive após o término do contrato.

## ${n + 3}. Descontos por dano
Em caso de dano causado pelo(a) EMPREGADO(A), fica autorizado o desconto do valor correspondente, nos termos do art. 462, § 1º, da CLT.

## ${n + 4}. Proteção de dados
O EMPREGADOR tratará os dados pessoais do(a) EMPREGADO(A) para executar este contrato e cumprir obrigações legais, conforme a Lei nº 13.709/2018 (LGPD).`;
var DEFAULT_TEMPLATES = [
  { name: "CLT com experiência", contract_type: "CLT", body: `# Contrato individual de trabalho a título de experiência

${employer}

## 1. Função
O(A) EMPREGADO(A) exercerá a função de {{cargo}}, no departamento {{departamento}}.

## 2. Prazo de experiência
O contrato vigora por {{dias_experiencia}} dias, de {{data_inicio}} a {{fim_experiencia}}. Pode ser prorrogado uma única vez, desde que o total não ultrapasse 90 dias (arts. 445, parágrafo único, e 451 da CLT). Continuando a prestação de serviços após o prazo, o contrato passa a vigorar por prazo indeterminado.

${common(3)}

## 8. Rescisão antecipada
Aplica-se à rescisão antes do prazo o direito recíproco previsto no art. 481 da CLT.

{{empresa_cidade}}, {{data_hoje}}.` },
  { name: "CLT por prazo indeterminado", contract_type: "CLT", body: `# Contrato individual de trabalho por prazo indeterminado

${employer}

## 1. Função
O(A) EMPREGADO(A) exercerá a função de {{cargo}}, no departamento {{departamento}}.

## 2. Vigência
O contrato tem início em {{data_inicio}} e vigora por prazo indeterminado.

${common(3)}

{{empresa_cidade}}, {{data_hoje}}.` },
  { name: "Prestação de serviços (PJ)", contract_type: "PJ", body: `# Contrato de prestação de serviços

**CONTRATANTE:** {{empresa_razao}}, CNPJ {{empresa_cnpj}}, com sede em {{empresa_endereco}}, neste ato representada por {{empresa_representante}}, CPF {{empresa_representante_cpf}}.

**CONTRATADA:** {{razao_social}}, CNPJ {{cnpj}}, neste ato representada por {{nome}}, CPF {{cpf}}, residente em {{endereco_completo}}.

## 1. Objeto
A CONTRATADA prestará serviços de {{cargo}}, com autonomia técnica e organizacional, sem subordinação, exclusividade ou vínculo empregatício.

## 2. Vigência
O contrato tem início em {{data_inicio}}, por prazo indeterminado, e pode ser encerrado por qualquer das partes com aviso por escrito de 30 dias.

## 3. Preço
Pelos serviços, a CONTRATANTE pagará {{salario}} ({{salario_extenso}}) por mês, mediante emissão de nota fiscal.

## 4. Tributos
Cada parte responde pelos tributos que a lei lhe atribui.

## 5. Confidencialidade e proteção de dados
A CONTRATADA manterá sigilo sobre as informações a que tiver acesso e tratará dados pessoais conforme a Lei nº 13.709/2018 (LGPD).

## 6. Foro
Fica eleito o foro de {{empresa_cidade}} para resolver questões deste contrato.

{{empresa_cidade}}, {{data_hoje}}.` }
];

// public/shared.js
var CONTRACT_TYPES = ["CLT", "PJ", "Estágio", "Temporário", "Aprendiz"];
var UFS = "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ");
var PERSON_SECTIONS = [
  { title: "Dados pessoais", fields: [
    { k: "nome", label: "Nome completo", req: true, wide: true, ac: "name" },
    { k: "cpf", label: "CPF", type: "cpf", req: true },
    { k: "nascimento", label: "Data de nascimento", type: "date", req: true, ac: "bday" },
    { k: "rg", label: "RG", req: true },
    { k: "rg_orgao", label: "Órgão emissor / UF", req: true, ph: "SSP/SP" },
    { k: "estado_civil", label: "Estado civil", type: "select", req: true, options: ["Solteiro(a)", "Casado(a)", "União estável", "Divorciado(a)", "Separado(a)", "Viúvo(a)"] },
    { k: "nacionalidade", label: "Nacionalidade", req: true, def: "Brasileira" },
    { k: "naturalidade", label: "Cidade onde nasceu / UF" },
    { k: "nome_mae", label: "Nome da mãe", req: true, wide: true },
    { k: "email", label: "E-mail", type: "email", req: true, ac: "email" },
    { k: "telefone", label: "Celular com DDD", type: "phone", req: true, ac: "tel-national" }
  ] },
  { title: "Endereço", fields: [
    { k: "cep", label: "CEP", type: "cep", req: true, ac: "postal-code" },
    { k: "logradouro", label: "Rua / avenida", req: true, wide: true },
    { k: "numero", label: "Número", req: true },
    { k: "complemento", label: "Complemento" },
    { k: "bairro", label: "Bairro", req: true },
    { k: "cidade", label: "Cidade", req: true },
    { k: "uf", label: "UF", type: "select", req: true, options: UFS }
  ] },
  { title: "Dados da empresa", only: "PJ", fields: [
    { k: "razao_social", label: "Razão social", req: true, wide: true },
    { k: "cnpj", label: "CNPJ", type: "cnpj", req: true }
  ] },
  { title: "Documentos de trabalho", not: "PJ", fields: [
    { k: "pis", label: "PIS / PASEP / NIS" },
    { k: "ctps", label: "CTPS (número e série)", ph: "Deixe vazio se for digital" }
  ] },
  { title: "Dados bancários", fields: [
    { k: "banco", label: "Banco" },
    { k: "agencia", label: "Agência" },
    { k: "conta", label: "Conta com dígito" },
    { k: "pix", label: "Chave Pix" }
  ] },
  { title: "Contato de emergência", fields: [
    { k: "emergencia_nome", label: "Nome" },
    { k: "emergencia_telefone", label: "Telefone", type: "phone" }
  ] }
];
var sectionsFor = (type) => PERSON_SECTIONS.filter((s) => (!s.only || s.only === type) && s.not !== type);
var TEMPLATE_VARS = {
  "Pessoa": PERSON_SECTIONS.flatMap((s) => s.fields.map((f) => f.k)).concat("nascimento", "endereco_completo").filter((v, i, a) => a.indexOf(v) === i),
  "Contratação": ["cargo", "departamento", "salario", "salario_extenso", "data_inicio", "jornada", "local_trabalho", "tipo_contrato", "dias_experiencia", "fim_experiencia", "data_hoje"],
  "Empresa": ["empresa_razao", "empresa_cnpj", "empresa_endereco", "empresa_cidade", "empresa_representante", "empresa_representante_cpf"]
};
var today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(/* @__PURE__ */ new Date());
function validDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s || "")) return false;
  const d = /* @__PURE__ */ new Date(s + "T00:00:00Z");
  return !isNaN(d) && d.toISOString().slice(0, 10) === s && s >= "1900-01-01" && s <= "2100-12-31";
}
var addDays = (s, n) => new Date(Date.parse(s + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
var daysBetween = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5);
var fmtDate = (s) => s ? s.slice(0, 10).split("-").reverse().join("/") : "";
var MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
var longDate = (s) => {
  const [y, m, d] = s.split("-");
  return `${+d === 1 ? "1º" : +d} de ${MONTHS[m - 1]} de ${y}`;
};
var leap = (y) => y % 4 === 0 && y % 100 !== 0 || y % 400 === 0;
var DOC_MIMES = ["image/jpeg", "image/png", "application/pdf"];
var DOC_MAX = 8 * 1024 * 1024;
var IDENT = { k: "identidade", label: "RG ou CNH", hint: "Frente e verso" };
var RESID = { k: "residencia", label: "Comprovante de endereço", hint: "Conta de luz, água ou internet recente" };
var OUTRO = { k: "outro", label: "Outros documentos", opt: true };
var DOCS = {
  PJ: [IDENT, { k: "cnpj", label: "Cartão CNPJ", hint: "PDF do site da Receita" }, RESID, OUTRO],
  outros: [IDENT, { k: "cpf", label: "CPF", hint: "Só se o número não estiver no RG ou na CNH", opt: true }, RESID, { k: "ctps", label: "Carteira de trabalho", hint: "PDF ou print do aplicativo Carteira de Trabalho Digital" }, OUTRO]
};
var DOC_LABEL = Object.fromEntries(Object.values(DOCS).flat().map((d) => [d.k, d.label]));
var addYears = (s, n) => {
  const y = +s.slice(0, 4) + n;
  return s.slice(5) === "02-29" && !leap(y) ? `${y}-02-28` : `${y}${s.slice(4)}`;
};
function trialInfo(e, ref = today()) {
  if (!e.trial_days || !e.hired_at || e.status !== "Ativo" || e.trial_closed) return null;
  const total = e.trial_days + (e.trial_extra || 0), end = addDays(e.hired_at, total - 1);
  return { end, days: daysBetween(ref, end), total, canExtend: !e.trial_extra && total < 90 && end >= ref };
}
var hasVacation = (e) => ["CLT", "Aprendiz"].includes(e.contract_type);
var fullYears = (hired, ref = today()) => {
  let n = 0;
  while (n < 80 && addYears(hired, n + 1) <= ref) n++;
  return n;
};
var digits = (s) => String(s ?? "").replace(/\D/g, "");
function validCPF(v) {
  const c = digits(v);
  if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
  for (const n of [9, 10]) {
    let s = 0;
    for (let i = 0; i < n; i++) s += +c[i] * (n + 1 - i);
    if (s * 10 % 11 % 10 !== +c[n]) return false;
  }
  return true;
}
function validCNPJ(v) {
  const c = String(v ?? "").toUpperCase().replace(/[^0-9A-Z]/g, "");
  if (!/^[0-9A-Z]{12}\d{2}$/.test(c) || /^(.)\1+$/.test(c)) return false;
  for (const n of [12, 13]) {
    let s = 0;
    for (let i = 0; i < n; i++) s += (c.charCodeAt(i) - 48) * ((n - 1 - i) % 8 + 2);
    const r = s % 11;
    if ((r < 2 ? 0 : 11 - r) !== +c[n]) return false;
  }
  return true;
}
var MASKS = {
  cpf: (v) => digits(v).slice(0, 11).replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2"),
  cnpj: (v) => String(v ?? "").toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 14).replace(/^(.{2})(.)/, "$1.$2").replace(/^(.{6})(.)/, "$1.$2").replace(/^(.{10})(.)/, "$1/$2").replace(/^(.{15})(.)/, "$1-$2"),
  cep: (v) => digits(v).slice(0, 8).replace(/(\d{5})(\d)/, "$1-$2"),
  phone: (v) => {
    let d = digits(v);
    if (d.length > 11 && d.startsWith("55")) d = d.slice(2);
    d = d.slice(0, 11);
    if (d.length < 3) return d;
    const cut = d.length > 10 ? 7 : 6;
    return `(${d.slice(0, 2)}) ${d.slice(2, cut)}${d.length > cut ? "-" + d.slice(cut) : ""}`;
  }
};
function parseMoney(v) {
  if (typeof v === "number") return Number.isFinite(v) && v >= 0 ? Math.round(v * 100) / 100 : null;
  let s = String(v ?? "").replace(/[R$\s]/g, "");
  if (!s) return null;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (!/^\d+\.\d{1,2}$/.test(s)) s = s.replace(/\./g, "");
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 && n < 1e9 ? Math.round(n * 100) / 100 : null;
}
var money = (n) => n == null || n === "" ? "" : Number(n).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }).replace(/\u00a0/g, " ");
var U = ["", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez", "onze", "doze", "treze", "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"];
var T = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];
var C = ["", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos"];
function hundreds(n) {
  if (n === 100) return "cem";
  const p = [], r = n % 100;
  if (n >= 100) p.push(C[Math.floor(n / 100)]);
  if (r > 0 && r < 20) p.push(U[r]);
  else if (r) {
    p.push(T[Math.floor(r / 10)]);
    if (r % 10) p.push(U[r % 10]);
  }
  return p.join(" e ");
}
function moneyWords(v) {
  const cents = Math.round(v * 100), int = Math.floor(cents / 100), c = cents % 100;
  const g = [[Math.floor(int / 1e6), "milhão", "milhões"], [Math.floor(int / 1e3) % 1e3, "mil", "mil"], [int % 1e3, "", ""]];
  const parts = g.filter(([n]) => n).map(([n, s, p]) => ({ n, t: n === 1 && s === "mil" ? "mil" : (hundreds(n) + " " + (n === 1 ? s : p)).trim() }));
  let out = "";
  parts.forEach((p, i) => {
    const last = i === parts.length - 1;
    out += i === 0 ? p.t : (last && (p.n <= 100 || p.n % 100 === 0) ? " e " : ", ") + p.t;
  });
  if (int) out += int === 1 ? " real" : int % 1e6 === 0 ? " de reais" : " reais";
  if (c) out += (int ? " e " : "") + hundreds(c) + (c === 1 ? " centavo" : " centavos");
  return out || "zero real";
}
function cleanPerson(input, type, { minimal = false, needCpf = true } = {}) {
  const data = {}, errors = {};
  for (const f of sectionsFor(type).flatMap((s) => s.fields)) {
    let v = String(input?.[f.k] ?? "").replace(/\s+/g, " ").trim().slice(0, 200);
    if (MASKS[f.type]) v = MASKS[f.type](v);
    const req = minimal ? f.k === "nome" || f.k === "cpf" && needCpf : f.req;
    if (!v) {
      if (req) errors[f.k] = "Preencha este campo";
      data[f.k] = "";
      continue;
    }
    if (f.type === "cpf" && !validCPF(v)) errors[f.k] = "CPF inválido";
    if (f.type === "cnpj" && !validCNPJ(v)) errors[f.k] = "CNPJ inválido";
    if (f.type === "cep" && digits(v).length !== 8) errors[f.k] = "CEP incompleto";
    if (f.type === "phone" && digits(v).length < 10) errors[f.k] = "Inclua o DDD";
    if (f.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) errors[f.k] = "E-mail inválido";
    if (f.type === "date" && (!validDate(v) || v > today())) errors[f.k] = "Data inválida";
    if (f.type === "select" && !f.options.includes(v)) errors[f.k] = "Escolha uma opção";
    data[f.k] = v;
  }
  return { data, errors };
}
function contractVars(p, job, company, date = today()) {
  const v = {
    ...p,
    nascimento: fmtDate(p.nascimento),
    endereco_completo: p.logradouro ? [`${p.logradouro}, ${p.numero || "s/n"}`, p.complemento, p.bairro, [p.cidade, p.uf].filter(Boolean).join("/"), p.cep && `CEP ${p.cep}`].filter(Boolean).join(", ") : "",
    cargo: job.role,
    departamento: job.department,
    salario: money(job.salary),
    salario_extenso: job.salary != null ? moneyWords(job.salary) : "",
    data_inicio: fmtDate(job.start_date),
    jornada: job.workload,
    local_trabalho: job.workplace,
    tipo_contrato: job.contract_type,
    dias_experiencia: job.trial_days ? String(job.trial_days) : "",
    fim_experiencia: job.trial_days && job.start_date ? fmtDate(addDays(job.start_date, job.trial_days - 1)) : "",
    data_hoje: longDate(date),
    empresa_razao: company.razao,
    empresa_cnpj: company.cnpj,
    empresa_endereco: company.endereco,
    empresa_cidade: company.cidade,
    empresa_representante: company.representante,
    empresa_representante_cpf: company.representante_cpf
  };
  return v;
}
var ALL_VARS = new Set(Object.values(TEMPLATE_VARS).flat());
var unknownVars = (body2) => [...new Set([...body2.matchAll(/\{\{\s*([^{}]*?)\s*\}\}/g)].map((m) => m[1]).filter((k) => !ALL_VARS.has(k)))];
function fillTemplate(body2, vars) {
  const missing = /* @__PURE__ */ new Set();
  const text = body2.replace(/\{\{\s*([^{}]*?)\s*\}\}/g, (_, k) => {
    const v = ALL_VARS.has(k) ? String(vars[k] ?? "").replace(/\s+/g, " ").replace(/\*/g, "").trim() : "";
    if (!v) {
      missing.add(k);
      return "______________";
    }
    return v;
  });
  return { text, missing: [...missing] };
}
var esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
var renderText = (text) => esc(text).split(/\n{2,}/).map((b) => {
  const bold = (s) => s.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\n/g, "<br>");
  if (b.startsWith("## ")) {
    const [h, ...r] = b.slice(3).split("\n");
    return `<h3>${h}</h3>` + (r.length ? `<p>${bold(r.join("\n"))}</p>` : "");
  }
  if (b.startsWith("# ")) {
    const [h, ...r] = b.slice(2).split("\n");
    return `<h2>${h}</h2>` + (r.length ? `<p>${bold(r.join("\n"))}</p>` : "");
  }
  return b.trim() ? `<p>${bold(b)}</p>` : "";
}).join("");
var sameName = (a, b) => {
  const n = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  return n(a) !== "" && n(a) === n(b);
};

// supabase/src/api.js
var env = (k) => Deno.env.get(k) || "";
var keyFrom = (old, novo) => env(old) || JSON.parse(env(novo) || "{}").default;
var URL_ = env("SUPABASE_URL");
var ANON = keyFrom("SUPABASE_ANON_KEY", "SUPABASE_PUBLISHABLE_KEYS");
var semSessao = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
var pedido = new AsyncLocalStorage();
var root = createClient(URL_, keyFrom("SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_SECRET_KEYS"), { ...semSessao, global: { fetch: (u, o = {}) => {
  const h = new Headers(o.headers), a = pedido.getStore()?.ator;
  if (a) h.set("x-ator", a);
  return fetch(u, { ...o, headers: h });
} } });
var SITE = env("SITE_URL").replace(/\/*$/, "/");
var mailer = env("SMTP_HOST") && env("SITE_URL") ? nodemailer.createTransport({ host: env("SMTP_HOST"), port: +env("SMTP_PORT") || 465, secure: (env("SMTP_PORT") || "465") === "465", auth: env("SMTP_USER") ? { user: env("SMTP_USER"), pass: env("SMTP_PASS") } : void 0 }) : null;
var Fail = class extends Error {
  constructor(status, message, fields) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
};
var bad = (m, f) => new Fail(400, m, f);
var now = () => (/* @__PURE__ */ new Date()).toISOString();
var newToken = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24)))).replace(/\+/g, "-").replace(/\//g, "_");
var sha = async (s) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");
var str = (v, max = 200) => String(v ?? "").trim().slice(0, max);
var need = (v, label, max) => {
  const s = str(v, max);
  if (!s) throw bad(`Preencha: ${label}`);
  return s;
};
var oneOf = (v, list, label) => {
  if (!list.includes(v)) throw bad(`Valor inválido: ${label}`);
  return v;
};
var dateOr = (v, label, required) => {
  if (!v) {
    if (required) throw bad(`Preencha: ${label}`);
    return null;
  }
  if (!validDate(v)) throw bad(`Data inválida: ${label}`);
  return v;
};
var intIn = (v, a, b, label) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < a || n > b) throw bad(`${label}: informe um número de ${a} a ${b}`);
  return n;
};
var moneyOr = (v, label) => {
  if (v === "" || v == null) return null;
  const n = parseMoney(v);
  if (n === null) throw bad(`Valor inválido: ${label}`);
  return n;
};
var emailOr = (v) => {
  const s = str(v).toLowerCase();
  if (s && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) throw bad(`E-mail inválido: ${s}`);
  return s;
};
var passOr = (v) => {
  const s = String(v ?? "");
  if (s.length < 10) throw bad("A senha precisa ter pelo menos 10 caracteres");
  if (new TextEncoder().encode(s).length > 72) throw bad("A senha é longa demais");
  return s;
};
var personOrFail = (input, type, opt) => {
  const { data, errors } = cleanPerson(input, type, opt);
  if (Object.keys(errors).length) throw bad("Confira os campos destacados", errors);
  return data;
};
function dbFail(e) {
  const m = `${e.message} ${e.details || ""}`;
  if (e.code === "P0001") return bad(e.message);
  if (e.code === "23505" && m.includes("employees_cpf")) return new Fail(409, "Já existe um colaborador ativo com esse CPF", { cpf: "CPF já cadastrado" });
  if (e.code === "23505" && m.includes("profiles_employee")) return new Fail(409, "Este colaborador já tem um acesso");
  return new Error(`${e.code || ""} ${m}`);
}
var run = async (q) => {
  const { data, error } = await q;
  if (error) throw dbFail(error);
  return data;
};
async function all(mk) {
  const out = [];
  for (; ; ) {
    const p = await run(mk().range(out.length, out.length + 999));
    out.push(...p);
    if (p.length < 1e3) return out;
  }
}
var W = (cid) => ({
  insert: async (t, rows) => run(root.from(t).insert([rows].flat().map((r) => ({ ...r, company_id: cid }))).select("id")),
  update: async (t, id, patch, more = (q) => q) => {
    const r = await run(more(root.from(t).update(patch).eq("company_id", cid).eq("id", id)).select("id"));
    if (!r.length) throw new Fail(404, "Não encontrado");
  },
  remove: async (t, id) => run(root.from(t).delete().eq("company_id", cid).eq("id", id))
});
var one = async (q, m = "Não encontrado") => {
  const r = await run(q.maybeSingle());
  if (!r) throw new Fail(404, m);
  return r;
};
var bearer = (req) => (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
async function who(req) {
  const token = bearer(req);
  if (token.split(".").length !== 3) throw new Fail(401, "Entre no sistema");
  const { data, error } = await root.auth.getUser(token);
  if (error || !data?.user) {
    if (error?.status >= 500) throw error;
    throw new Fail(401, "Sua sessão terminou. Entre de novo.");
  }
  const u = await run(root.from("profiles").select("*, company:companies!profiles_company_id_fkey(*), employee:employees!profiles_company_id_employee_id_fkey(status)").eq("id", data.user.id).maybeSingle());
  if (!u) throw new Fail(403, "Este usuário não tem acesso ao sistema. Fale com o administrador.");
  if (u.blocked) throw new Fail(403, "Seu acesso está bloqueado. Fale com o administrador.");
  if (u.company && !u.company.active) throw new Fail(403, "O acesso da sua empresa está suspenso. Fale com o administrador.");
  if (u.employee && u.employee.status !== "Ativo") throw new Fail(403, "Seu acesso foi encerrado. Fale com o RH.");
  return u;
}
async function companyOf(req, u, must) {
  if (u.role !== "master") return u.company;
  const id = Number(req.headers.get("x-empresa")) || 0;
  const c = id ? await run(root.from("companies").select("*").eq("id", id).maybeSingle()) : null;
  if (!c && must) throw new Fail(409, "Abra uma empresa");
  return c;
}
var routes = [];
var on = (method, path, level, fn, raw) => routes.push({
  method,
  level,
  fn,
  raw,
  // raw: a rota lê o arquivo enviado
  re: new RegExp("/api" + path.replace(/:id/g, "(\\d{1,15})").replace(/:uuid/g, "([0-9a-f-]{36})").replace(/:token/g, "([\\w-]{20,64})") + "$")
});
var companyOut = (c) => c && { razao: c.razao, cnpj: c.cnpj, endereco: c.endereco, cidade: c.cidade, representante: c.representante, representante_cpf: c.representante_cpf };
on("GET", "/me", "logado", async ({ req, u }) => {
  const c = await companyOf(req, u), master = u.role === "master";
  return {
    user: { id: u.id, name: u.name, email: u.email, role: u.role },
    mustChange: u.must_change,
    admin: master,
    companyId: c?.id || null,
    mail: !!mailer,
    company: u.role === "funcionario" ? { razao: c.razao } : companyOut(c) || {},
    companies: master ? await all(() => root.from("companies").select("id,razao").order("razao").order("id")) : []
  };
});
on("POST", "/password", "logado", async ({ b, u }) => {
  const p = passOr(b.password);
  if (!u.must_change) {
    const { error } = await createClient(URL_, ANON, semSessao).auth.signInWithPassword({ email: u.email, password: String(b.current ?? "") });
    if (error) throw error.status === 429 ? new Fail(429, "Muitas tentativas. Aguarde alguns minutos.") : bad("A senha atual está incorreta");
  }
  await setPassword(u.id, p, false);
  return { ok: true };
});
async function authUser(id, patch) {
  const { error } = await root.auth.admin.updateUserById(id, patch);
  if (error) throw /already|exists/i.test(error.message) ? bad("Já existe um usuário com esse e-mail") : /password/i.test(error.message) ? bad("O Supabase recusou esta senha. Escolha outra, mais forte.") : error;
}
async function setPassword(id, password, must_change) {
  await authUser(id, { password });
  const t = await run(root.from("profiles").update({ must_change }).eq("id", id).select("id,name,company_id").single());
  await run(root.rpc("end_sessions", { p_user: id }));
  await run(root.rpc("write_audit", { p_entity: "profiles", p_op: "PASSWORD", p_row: t, p_target: t.name, p_changes: {} }));
}
async function userInput(b) {
  const role = oneOf(b.role, ["master", "gestor", "funcionario"], "nível"), name = need(b.name, "nome"), email = emailOr(need(b.email, "e-mail"));
  if (role === "master") return { name, email, role, company_id: null, employee_id: null };
  const company_id = (await one(root.from("companies").select("id").eq("id", Number(b.company_id) || 0), "Escolha a empresa")).id;
  if (role === "gestor") return { name, email, role, company_id, employee_id: null };
  const e = await one(root.from("employees").select("id,status").eq("company_id", company_id).eq("id", Number(b.employee_id) || 0), "Escolha o colaborador");
  if (e.status !== "Ativo") throw bad("Este colaborador está desligado");
  return { name, email, role, company_id, employee_id: e.id };
}
async function createUser(profile, password) {
  const { data, error } = await root.auth.admin.createUser({ email: profile.email, password: passOr(password), email_confirm: true, user_metadata: { name: profile.name } });
  if (error) throw /already|exists/i.test(error.message) ? bad("Já existe um usuário com esse e-mail") : /password/i.test(error.message) ? bad("O Supabase recusou esta senha. Escolha outra, mais forte.") : error;
  try {
    await run(root.from("profiles").insert({ ...profile, id: data.user.id, must_change: true }));
  } catch (e) {
    await root.auth.admin.deleteUser(data.user.id);
    throw e;
  }
  return data.user.id;
}
on("GET", "/users", "master", async () => (await all(() => root.from("profiles").select("id,name,email,role,company_id,employee_id,blocked,must_change,company:companies!profiles_company_id_fkey(razao)").order("name").order("id"))).map(({ company, ...x }) => ({ ...x, company: company?.razao || "" })));
on("POST", "/users", "master", async ({ b }) => {
  const p = await userInput(b);
  return { id: await createUser(p, b.password) };
});
on("PUT", "/users/:uuid", "master", async ({ b, p, u }) => {
  const old = await one(root.from("profiles").select("*").eq("id", p[0]), "Usuário não encontrado"), n = await userInput(b);
  if (old.id === u.id && n.role !== "master") throw bad("Você não pode tirar o próprio acesso de master");
  await run(root.from("profiles").update(n).eq("id", old.id));
  if (n.email !== old.email) try {
    await authUser(old.id, { email: n.email, email_confirm: true });
  } catch (e) {
    await run(root.from("profiles").update({ email: old.email }).eq("id", old.id));
    throw e;
  }
  return { ok: true };
});
on("POST", "/users/:uuid/password", "master", async ({ b, p, u }) => {
  if (p[0] === u.id) throw bad('Para a sua própria senha, use "Trocar minha senha"');
  await one(root.from("profiles").select("id").eq("id", p[0]), "Usuário não encontrado");
  await setPassword(p[0], passOr(b.password), true);
  return { ok: true };
});
on("POST", "/users/:uuid/block", "master", async ({ b, p, u }) => {
  const blocked = b.blocked === true;
  if (blocked && p[0] === u.id) throw bad("Você não pode bloquear o próprio acesso");
  await one(root.from("profiles").update({ blocked }).eq("id", p[0]).select("id"), "Usuário não encontrado");
  if (blocked) await run(root.rpc("end_sessions", { p_user: p[0] }));
  return { ok: true };
});
on("GET", "/companies", "master", async ({ db }) => all(() => db.from("company_stats").select("*").order("razao").order("id")));
on("GET", "/companies/:id/employees", "master", async ({ p }) => all(() => root.from("employees").select("id,name,email,phone,role").eq("company_id", p[0]).eq("status", "Ativo").order("name").order("id")));
on("POST", "/companies", "master", async ({ b }) => {
  const razao = need(b.razao, "razão social"), cnpj = MASKS.cnpj(b.cnpj);
  if (!validCNPJ(cnpj)) throw bad("CNPJ inválido", { cnpj: "CNPJ inválido" });
  const name = need(b.name, "nome do responsável"), email = emailOr(need(b.email, "e-mail"));
  passOr(b.password);
  const c = await run(root.from("companies").insert({ razao, cnpj, representante: name }).select("id").single());
  try {
    await W(c.id).insert("templates", DEFAULT_TEMPLATES);
    await createUser({ name, email, role: "gestor", company_id: c.id, employee_id: null }, b.password);
  } catch (e) {
    await run(root.from("companies").delete().eq("id", c.id));
    throw e;
  }
  return { id: c.id };
});
on("PUT", "/companies/:id", "master", async ({ b, p }) => {
  await one(root.from("companies").update({ active: b.active === true }).eq("id", p[0]).select("id"));
  return { ok: true };
});
on("PUT", "/company", "gestor", async ({ b, cid }) => {
  const c = { razao: need(b.razao, "razão social"), cnpj: MASKS.cnpj(b.cnpj), endereco: str(b.endereco, 300), cidade: str(b.cidade), representante: str(b.representante), representante_cpf: MASKS.cpf(b.representante_cpf) };
  if (c.cnpj && !validCNPJ(c.cnpj)) throw bad("CNPJ inválido", { cnpj: "CNPJ inválido" });
  if (c.representante_cpf && !validCPF(c.representante_cpf)) throw bad("CPF do representante inválido", { representante_cpf: "CPF inválido" });
  await run(root.from("companies").update(c).eq("id", cid));
  return c;
});
on("GET", "/vacancies", "gestor", async ({ db, cid }) => (await all(() => db.from("vacancy_stats").select("*").eq("company_id", cid).order("opened_at", { ascending: false }).order("id", { ascending: false }))).map((v) => ({
  ...v,
  remaining: ["Aberta", "Pausada"].includes(v.status) ? Math.max(0, v.quantity - v.filled) : 0,
  days_open: Math.max(0, daysBetween(v.opened_at, today())),
  overdue: v.status === "Aberta" && !!v.deadline && v.deadline < today()
})));
var vacancyInput = (b) => ({
  title: need(b.title, "cargo"),
  department: str(b.department),
  quantity: intIn(b.quantity, 1, 999, "Quantidade"),
  contract_type: oneOf(b.contract_type, CONTRACT_TYPES, "vínculo"),
  priority: oneOf(b.priority, ["Alta", "Média", "Baixa"], "prioridade"),
  reason: oneOf(b.reason, ["Aumento de quadro", "Substituição", "Temporária"], "motivo"),
  salary: moneyOr(b.salary, "salário"),
  opened_at: dateOr(b.opened_at, "data de abertura", true),
  deadline: dateOr(b.deadline, "prazo"),
  status: oneOf(b.status, ["Aberta", "Pausada", "Preenchida", "Cancelada"], "situação"),
  notes: str(b.notes, 2e3)
});
on("POST", "/vacancies", "gestor", async ({ b, w }) => (await w.insert("vacancies", vacancyInput(b)))[0]);
on("PUT", "/vacancies/:id", "gestor", async ({ b, p, w }) => {
  await w.update("vacancies", p[0], vacancyInput(b));
  return { ok: true };
});
on("DELETE", "/vacancies/:id", "gestor", async ({ p, w, db, cid }) => {
  if ((await run(db.from("admissions").select("id").eq("company_id", cid).eq("vacancy_id", p[0]).limit(1))).length) throw new Fail(409, "Esta vaga tem contratações ligadas a ela. Mude a situação para Cancelada.");
  await w.remove("vacancies", p[0]);
  return { ok: true };
});
var recent = (d) => !!d && d > addDays(today(), -365);
function employeeInput(b, prev = {}) {
  const contract_type = oneOf(b.contract_type || "CLT", CONTRACT_TYPES, "vínculo"), data = personOrFail(b.data, contract_type, { minimal: true, needCpf: false }), status = oneOf(b.status || "Ativo", ["Ativo", "Desligado"], "situação");
  return {
    name: data.nome,
    email: data.email.toLowerCase(),
    phone: data.telefone,
    birth_date: data.nascimento || null,
    cpf: data.cpf,
    department: str(b.department),
    role: str(b.role),
    contract_type,
    salary: moneyOr(b.salary, "salário"),
    hired_at: dateOr(b.hired_at, "admissão"),
    status,
    left_at: status === "Desligado" ? dateOr(b.left_at, "desligamento") || today() : null,
    trial_days: contract_type === "CLT" && b.trial_days ? intIn(b.trial_days, 1, 90, "Dias de experiência") : null,
    data: { ...prev, ...data }
  };
}
var newEmployee = (b) => {
  const e = employeeInput(b);
  return { ...e, vac_settled: recent(e.hired_at) ? 0 : null };
};
on("GET", "/employees", "gestor", async ({ db, cid }) => (await all(() => db.from("employees").select("*").eq("company_id", cid).order("id"))).sort((a, b) => a.name.localeCompare(b.name, "pt-BR")));
on("POST", "/employees", "gestor", async ({ b, w }) => (await w.insert("employees", newEmployee(b)))[0]);
on("PUT", "/employees/:id", "gestor", async ({ b, p, w, db, cid }) => {
  const e = await one(db.from("employees").select("data,trial_extra,vac_settled").eq("company_id", cid).eq("id", p[0]), "Colaborador não encontrado"), n = employeeInput(b, e.data);
  if (!n.trial_days) n.trial_extra = null;
  else if (n.trial_days + (e.trial_extra || 0) > 90) throw bad("Confira os campos destacados", { trial_days: `Com a prorrogação de ${e.trial_extra} dias, passa de 90` });
  if (e.vac_settled == null && recent(n.hired_at)) n.vac_settled = 0;
  await w.update("employees", p[0], n);
  return { ok: true };
});
on("POST", "/employees/import", "gestor", async ({ b, w, db, cid }) => {
  if (!Array.isArray(b.rows) || !b.rows.length || b.rows.length > 5e3) throw bad("Envie de 1 a 5000 linhas");
  const seen = new Set((await all(() => db.from("employees").select("id,cpf").eq("company_id", cid).eq("status", "Ativo").neq("cpf", "").order("id"))).map((e) => e.cpf)), errors = [], good = [];
  const note = (i, e) => {
    if (!(e instanceof Fail)) throw e;
    errors.push([i, `Linha ${i + 2}: ${Object.entries(e.fields || {}).map(([k, v]) => `${k}: ${v}`).join(", ") || e.message}`]);
  };
  b.rows.forEach((r, i) => {
    try {
      const e = newEmployee(r || {});
      if (e.cpf && e.status === "Ativo") {
        if (seen.has(e.cpf)) throw new Fail(409, "CPF já cadastrado");
        seen.add(e.cpf);
      }
      good.push([i, e]);
    } catch (e) {
      note(i, e);
    }
  });
  let ok = 0;
  for (let k = 0; k < good.length; k += 500) {
    const part = good.slice(k, k + 500);
    try {
      await w.insert("employees", part.map((x) => x[1]));
      ok += part.length;
    } catch (e) {
      if (!(e instanceof Fail)) throw e;
      for (const [i, x] of part) try {
        await w.insert("employees", x);
        ok++;
      } catch (e2) {
        note(i, e2);
      }
    }
  }
  return { ok, errors: errors.sort((x, y) => x[0] - y[0]).map((x) => x[1]) };
});
var active = async ({ db, cid, p }) => {
  const e = await one(db.from("employees").select("*").eq("company_id", cid).eq("id", p[0]), "Colaborador não encontrado");
  if (e.status !== "Ativo") throw new Fail(409, "Este colaborador está desligado");
  return e;
};
on("POST", "/employees/:id/trial", "gestor", async (c) => {
  const e = await active(c), t = trialInfo(e);
  if (!t) throw new Fail(409, "Não há contrato de experiência em aberto");
  if (oneOf(c.b.action, ["extend", "close"], "ação") === "close") {
    await c.w.update("employees", e.id, { trial_closed: true });
    return { ok: true };
  }
  if (!t.canExtend) throw new Fail(409, e.trial_extra ? "A experiência só pode ser prorrogada uma vez" : t.total >= 90 ? "A experiência já está no limite de 90 dias" : "A experiência já terminou e não pode mais ser prorrogada");
  await c.w.update("employees", e.id, { trial_extra: intIn(c.b.days, 1, 90 - e.trial_days, "Dias de prorrogação") }, (q) => q.is("trial_extra", null));
  return { ok: true };
});
on("GET", "/time-off", "gestor", async ({ db, cid }) => all(() => db.from("time_off").select("id,employee_id,period,start_date,days,sold,closes").eq("company_id", cid).order("id")));
on("PUT", "/employees/:id/settled", "gestor", async (c) => {
  const e = await active(c);
  if (!e.hired_at) throw bad("Preencha antes a data de admissão");
  await c.w.update("employees", e.id, { vac_settled: intIn(c.b.settled, 0, fullYears(e.hired_at), "Períodos já tirados") });
  return { ok: true };
});
on("POST", "/employees/:id/time-off", "gestor", async (c) => {
  const { b, w, db, cid } = c, e = await active(c);
  if (!hasVacation(e)) throw bad("Férias valem para CLT e aprendiz");
  if (!e.hired_at) throw bad("Preencha antes a data de admissão");
  if (e.vac_settled == null) throw bad("Informe antes quais férias já foram tiradas");
  const start_date = dateOr(b.start_date, "início das férias", true), days = intIn(b.days, 5, 30, "Dias de férias"), sold = b.sold ? intIn(b.sold, 0, 10, "Dias vendidos") : 0, period = intIn(b.period, e.vac_settled, 80, "Período");
  if (start_date < addYears(e.hired_at, period + 1)) throw bad("Confira os campos destacados", { start_date: "Antes de completar um ano deste período" });
  const old = await run(db.from("time_off").select("*").eq("company_id", cid).eq("employee_id", e.id)), end = addDays(start_date, days - 1);
  if (old.some((t) => t.start_date <= end && addDays(t.start_date, t.days - 1) >= start_date)) throw bad("Confira os campos destacados", { start_date: "Já há férias lançadas nestas datas" });
  const rest = 30 - old.filter((t) => t.period === period).reduce((s, t) => s + t.days + t.sold, 0);
  if (days + sold > rest) throw bad("Confira os campos destacados", { days: `Restam ${Math.max(0, rest)} dias neste período` });
  return (await w.insert("time_off", { employee_id: e.id, period, start_date, days, sold, closes: b.closes === true }))[0];
});
on("DELETE", "/time-off/:id", "gestor", async ({ p, w }) => {
  await w.remove("time_off", p[0]);
  return { ok: true };
});
var ENTITIES = ["employees", "admissions", "vacancies", "templates", "announcements", "companies", "profiles", "time_off", "documents"];
async function audit(req, mk) {
  const s = new URL(req.url).searchParams, before = Number(s.get("antes")) || 0, q = (s.get("busca") || "").replace(/[^\p{L}\p{N} @._-]/gu, "").trim().slice(0, 60);
  let x = mk().order("id", { ascending: false }).limit(51);
  if (before) x = x.lt("id", before);
  if (ENTITIES.includes(s.get("tipo"))) x = x.eq("entity", s.get("tipo"));
  if (q) x = x.or(`target.ilike."*${q}*",user_name.ilike."*${q}*"`);
  const r = await run(x);
  return { rows: r.slice(0, 50), more: r.length > 50 };
}
on("GET", "/audit", "gestor", async ({ req, db, cid }) => audit(req, () => db.from("audit_log").select("*").eq("company_id", cid)));
on("GET", "/audit/all", "master", async ({ req, db }) => audit(req, () => db.from("audit_log").select("*")));
var tplInput = (b) => {
  const v = { name: need(b.name, "nome do modelo"), contract_type: oneOf(b.contract_type, CONTRACT_TYPES, "vínculo"), body: need(String(b.body ?? "").replace(/\r\n/g, "\n"), "texto do contrato", 1e5) };
  const x = unknownVars(v.body);
  if (x.length) throw bad(`Campos que não existem: ${x.map((k) => `{{${k}}}`).join(", ")}`);
  return v;
};
on("GET", "/templates", "gestor", async ({ db, cid }) => all(() => db.from("templates").select("id,name,contract_type,body").eq("company_id", cid).order("name").order("id")));
on("POST", "/templates", "gestor", async ({ b, w }) => (await w.insert("templates", tplInput(b)))[0]);
on("PUT", "/templates/:id", "gestor", async ({ b, p, w }) => {
  await w.update("templates", p[0], tplInput(b));
  return { ok: true };
});
on("DELETE", "/templates/:id", "gestor", async ({ p, w, db, cid }) => {
  if ((await run(db.from("admissions").select("id").eq("company_id", cid).eq("template_id", p[0]).not("status", "in", "(efetivado,cancelado)").limit(1))).length) throw new Fail(409, "Há contratações em andamento usando este modelo");
  await w.remove("templates", p[0]);
  return { ok: true };
});
var OPEN = ["aguardando_dados", "aguardando_assinatura"];
var admOut = (a) => ({ ...a, expired: new Date(a.expires_at) < /* @__PURE__ */ new Date() && OPEN.includes(a.status) });
var getAdm = async ({ db, cid, p }) => admOut(await one(db.from("admissions").select("*").eq("company_id", cid).eq("id", p[0]), "Contratação não encontrada"));
var getOpen = async (c) => {
  const a = await getAdm(c);
  if (["efetivado", "cancelado"].includes(a.status)) throw new Fail(409, "Esta contratação já foi encerrada");
  return a;
};
async function saveAdm(a, patch) {
  const r = await run(root.from("admissions").update({ ...patch, rev: a.rev + 1 }).eq("company_id", a.company_id).eq("id", a.id).eq("rev", a.rev).select("*"));
  if (!r.length) throw new Fail(409, "Esta contratação acabou de ser atualizada. Recarregue a página e confira.");
  return admOut(r[0]);
}
async function jobInput(b, { db, cid }) {
  const t = await run(db.from("templates").select("*").eq("company_id", cid).eq("id", Number(b.template_id) || 0).maybeSingle());
  if (!t) throw bad("Escolha um modelo de contrato");
  const v = b.vacancy_id ? await run(db.from("vacancies").select("id").eq("company_id", cid).eq("id", Number(b.vacancy_id) || 0).maybeSingle()) : null;
  if (b.vacancy_id && !v) throw bad("Vaga não encontrada");
  const trial = /\{\{\s*(dias|fim)_experiencia\s*\}\}/.test(t.body);
  return { template: t, row: { template_id: t.id, vacancy_id: v?.id ?? null, job: {
    role: need(b.role, "cargo"),
    department: str(b.department),
    salary: moneyOr(b.salary, "salário"),
    start_date: dateOr(b.start_date, "data de início", true),
    contract_type: t.contract_type,
    workload: str(b.workload, 300),
    workplace: str(b.workplace, 300),
    trial_days: trial ? intIn(b.trial_days, 1, 90, "Dias de experiência") : null
  } } };
}
async function contractOf(body2, data, job, company) {
  const { text, missing } = fillTemplate(body2, contractVars(data, job, company));
  return { contract: text, contract_hash: await sha(text), missing, signature: null, status: "aguardando_assinatura" };
}
var personRow = (d) => ({ data: d, name: d.nome, email: (d.email || "").toLowerCase(), phone: d.telefone || "", submitted_at: now() });
var expiry = (d) => new Date(Date.now() + intIn(d ?? 7, 1, 60, "Validade do link") * 864e5).toISOString();
on("GET", "/admissions", "gestor", async ({ db, cid }) => (await all(() => db.from("admissions").select("id,token,origin,status,name,email,phone,job,template_id,vacancy_id,missing,submitted_at,signature,expires_at,created_at,finished_at,employee_id").eq("company_id", cid).order("id", { ascending: false }))).map(admOut));
on("GET", "/admissions/:id", "gestor", getAdm);
on("POST", "/admissions", "gestor", async (c) => {
  const { b, w, company } = c, { template, row } = await jobInput(b, c), manual = oneOf(b.origin, ["link", "manual"], "forma") === "manual";
  const base = { ...row, token: newToken(), origin: b.origin, status: "aguardando_dados", expires_at: expiry(b.days) };
  if (!manual) return (await w.insert("admissions", { ...base, name: need(b.name, "nome da pessoa"), email: emailOr(b.email), phone: MASKS.phone(b.phone) }))[0];
  const d = personOrFail(b.data, row.job.contract_type, { minimal: true });
  return (await w.insert("admissions", { ...base, ...personRow(d), ...await contractOf(template.body, d, row.job, company) }))[0];
});
on("PUT", "/admissions/:id", "gestor", async (c) => {
  const a = await getOpen(c), { b, company } = c;
  if (a.status === "assinado") throw new Fail(409, 'O contrato já foi assinado. Use "Reabrir" antes de alterar.');
  const { template, row } = await jobInput(b, c), d = b.data != null ? personOrFail(b.data, row.job.contract_type, { minimal: true }) : null;
  await saveAdm(a, { ...row, ...d ? personRow(d) : {}, ...d || a.contract ? await contractOf(template.body, d || a.data, row.job, company) : {} });
  return { ok: true };
});
on("POST", "/admissions/:id/renew", "gestor", async (c) => {
  await saveAdm(await getOpen(c), { token: newToken(), expires_at: expiry(c.b.days) });
  return { ok: true };
});
on("POST", "/admissions/:id/reopen", "gestor", async (c) => {
  await saveAdm(await getOpen(c), { status: "aguardando_dados", contract: null, contract_hash: null, missing: [], signature: null, token: newToken(), expires_at: expiry(7) });
  return { ok: true };
});
on("POST", "/admissions/:id/cancel", "gestor", async (c) => {
  await saveAdm(await getOpen(c), { status: "cancelado", finished_at: now() });
  return { ok: true };
});
on("POST", "/admissions/:id/email", "gestor", async (c) => {
  const a = await getOpen(c);
  if (!mailer) throw bad("O envio de e-mail não está configurado");
  if (!a.email) throw bad("Esta contratação não tem e-mail");
  if (a.expired) throw bad("O link expirou. Gere um novo antes de enviar.");
  const n = c.company.razao;
  try {
    await mail(a.email, `Sua contratação - ${n}`, mailBox(`<p>Olá, ${esc(a.name.split(" ")[0])}!</p><p>Para seguir com sua contratação em ${esc(n)}, abra o link, preencha seus dados, envie os documentos e confira o contrato. O link vale até ${new Date(a.expires_at).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}.</p>`, `${SITE}link.html#/admissao/${a.token}`, "Abrir minha contratação"));
  } catch (e) {
    console.error("Falha ao enviar e-mail:", e.code || e.message);
    throw new Fail(502, "O servidor de e-mail recusou o envio");
  }
  return { ok: true };
});
on("POST", "/admissions/:id/finish", "gestor", async (c) => {
  const a = await getOpen(c);
  if (a.status === "aguardando_dados") throw new Fail(409, "Os dados ainda não foram preenchidos");
  if (a.status !== "assinado" && c.b.paper !== true) throw new Fail(409, "Confirme que o contrato foi assinado em papel");
  const d = a.data, j = a.job;
  const employee_id = await run(root.rpc("finish_admission", { p_company: c.cid, p_id: a.id, p_rev: a.rev, p_employee: { name: d.nome, email: (d.email || "").toLowerCase(), phone: d.telefone || "", birth_date: d.nascimento || null, cpf: d.cpf || "", department: j.department, role: j.role, contract_type: j.contract_type, salary: j.salary, hired_at: j.start_date, data: d, trial_days: j.contract_type === "CLT" ? j.trial_days : null, vac_settled: recent(j.start_date) ? 0 : null } }));
  if (!employee_id) throw new Fail(409, "Esta contratação acabou de ser atualizada. Recarregue a página e confira.");
  return { employee_id };
});
var DOC = "id,kind,name,mime,size,by_link,created_at";
var docOut = ({ id, kind, name, mime, size, by_link }) => ({ id, kind, name, mime, size, by_link });
var box = () => root.storage.from("documentos");
async function lerArquivo(req) {
  const grande = () => new Fail(413, "O arquivo passa de 8 MB. Envie um menor.");
  if (Number(req.headers.get("content-length")) > DOC_MAX) throw grande();
  const parts = [];
  let n = 0;
  for await (const p of req.body || []) {
    n += p.length;
    if (n > DOC_MAX) throw grande();
    parts.push(p);
  }
  const b = new Uint8Array(n);
  let i = 0;
  for (const p of parts) {
    b.set(p, i);
    i += p.length;
  }
  return b;
}
var tipoDe = (b) => {
  const h = [...b.slice(0, 8)].map((x) => x.toString(16).padStart(2, "0")).join("");
  return h.startsWith("ffd8ff") ? "image/jpeg" : h === "89504e470d0a1a0a" ? "image/png" : h.startsWith("255044462d") ? "application/pdf" : null;
};
async function guardarDoc(req, cid, dono, by_link) {
  const s = new URL(req.url).searchParams, kind = oneOf(s.get("tipo"), Object.keys(DOC_LABEL), "documento"), [k, v] = Object.entries(dono)[0];
  const { count, error } = await root.from("documents").select("id", { count: "exact", head: true }).eq("company_id", cid).eq(k, v);
  if (error) throw dbFail(error);
  if (count >= 20) throw new Fail(409, "O limite é de 20 arquivos por pessoa");
  const b = await lerArquivo(req), mime = tipoDe(b);
  if (!mime || !DOC_MIMES.includes(mime)) throw bad("Envie foto (JPG ou PNG) ou PDF");
  const ext = { "image/jpeg": "jpg", "image/png": "png", "application/pdf": "pdf" }[mime], name = `${str(s.get("nome")).replace(/\.\w{1,5}$/, "").replace(/[^\p{L}\p{N} ._()-]/gu, "").trim().slice(0, 80) || DOC_LABEL[kind]}.${ext}`, path = `${cid}/${crypto.randomUUID()}.${ext}`;
  const up = await box().upload(path, b, { contentType: mime });
  if (up.error) throw up.error;
  try {
    return docOut(await run(root.from("documents").insert({ company_id: cid, ...dono, kind, name, mime, size: b.length, path, by_link }).select(DOC).single()));
  } catch (e) {
    await box().remove([path]);
    throw e;
  }
}
async function apagarDoc(d) {
  const { error } = await box().remove([d.path]);
  if (error) throw error;
  await run(root.from("documents").delete().eq("company_id", d.company_id).eq("id", d.id));
  return { ok: true };
}
var docsAdm = (cid, id) => run(root.from("documents").select(DOC).eq("company_id", cid).eq("admission_id", id).order("id")).then((l) => l.map(docOut));
var emp = ({ db, cid, p }) => one(db.from("employees").select("id").eq("company_id", cid).eq("id", p[0]), "Colaborador não encontrado");
var getDoc = ({ db, cid, p }) => one(db.from("documents").select("*").eq("company_id", cid).eq("id", p[0]), "Documento não encontrado");
on("GET", "/admissions/:id/docs", "gestor", async (c) => docsAdm(c.cid, (await getAdm(c)).id));
on("POST", "/admissions/:id/docs", "gestor", async (c) => {
  const a = await getAdm(c);
  if (a.status === "cancelado") throw new Fail(409, "Esta contratação foi cancelada");
  return guardarDoc(c.req, c.cid, { admission_id: a.id }, false);
}, true);
on("GET", "/employees/:id/docs", "gestor", async (c) => {
  const { id } = await emp(c), adms = await run(c.db.from("admissions").select("id").eq("company_id", c.cid).eq("employee_id", id));
  return (await run(c.db.from("documents").select(DOC).eq("company_id", c.cid).or(`employee_id.eq.${id}${adms.length ? `,admission_id.in.(${adms.map((a) => a.id).join(",")})` : ""}`).order("id"))).map(docOut);
});
on("POST", "/employees/:id/docs", "gestor", async (c) => guardarDoc(c.req, c.cid, { employee_id: (await emp(c)).id }, false), true);
on("GET", "/docs/:id", "gestor", async (c) => {
  const d = await getDoc(c), { data, error } = await box().download(d.path);
  if (error) throw error;
  const dono = d.admission_id ? root.from("admissions").select("name").eq("id", d.admission_id) : root.from("employees").select("name").eq("id", d.employee_id);
  await run(root.rpc("write_audit", { p_entity: "documents", p_op: "READ", p_row: { id: d.id, company_id: d.company_id }, p_target: (await one(dono)).name, p_changes: { kind: [null, d.kind] } }));
  return new Response(data, { headers: { ...H, "Content-Type": d.mime, "Content-Disposition": "attachment" } });
});
on("DELETE", "/docs/:id", "gestor", async (c) => apagarDoc(await getDoc(c)));
var mail = (to, subject, html) => mailer.sendMail({ from: env("SMTP_FROM") || env("SMTP_USER"), to, subject, html });
var mailBox = (inner, link, label) => `<div style="font:16px/1.5 Arial,sans-serif;color:#1f2937;max-width:560px">${inner}<p><a href="${esc(link)}" style="background:#1E4E8C;color:#fff;padding:12px 18px;text-decoration:none;border-radius:6px;display:inline-block">${label}</a></p></div>`;
async function sendAnnouncement(cid, id) {
  const an = await one(root.from("announcements").select("*").eq("company_id", cid).eq("id", id), "Comunicado não encontrado");
  for (const r of await all(() => root.from("recipients").select("id,token,employee:employees!recipients_company_id_employee_id_fkey(email)").eq("company_id", cid).eq("announcement_id", id).neq("email_status", "enviado").order("id"))) {
    if (!r.employee.email) continue;
    const velho = new Date(Date.now() - 10 * 6e4).toISOString();
    if (!(await run(root.from("recipients").update({ email_status: "enviando", email_at: now() }).eq("id", r.id).or(`email_status.in.(pendente,erro),and(email_status.eq.enviando,email_at.lt.${velho})`).select("id"))).length) continue;
    let st = "enviado";
    try {
      await mail(r.employee.email, an.title, mailBox(`<h2>${esc(an.title)}</h2>${renderText(an.body)}`, `${SITE}link.html#/comunicado/${r.token}`, "Confirmar leitura"));
    } catch (e) {
      st = "erro";
      console.error("Falha ao enviar e-mail:", e.code || e.message);
    }
    await run(root.from("recipients").update({ email_status: st }).eq("id", r.id));
  }
}
var background = (p) => {
  const q = p.catch((e) => console.error(e));
  if (globalThis.EdgeRuntime?.waitUntil) EdgeRuntime.waitUntil(q);
};
on("GET", "/announcements", "gestor", async ({ db, cid }) => all(() => db.from("announcement_stats").select("*").eq("company_id", cid).order("id", { ascending: false })));
on("GET", "/announcements/:id", "gestor", async ({ db, cid, p }) => {
  const a = await one(db.from("announcements").select("*").eq("company_id", cid).eq("id", p[0]), "Comunicado não encontrado");
  const R = (await all(() => db.from("recipients").select("*,e:employees!recipients_company_id_employee_id_fkey(name,email,phone,department)").eq("company_id", cid).eq("announcement_id", a.id).order("id"))).map(({ e, ...r }) => ({ ...r, ...e })).sort((x, y) => x.name.localeCompare(y.name, "pt-BR"));
  return { ...a, sending: R.some((r) => r.email_status === "enviando"), recipients: R };
});
on("POST", "/announcements", "gestor", async ({ b, cid, u }) => {
  const title = need(b.title, "título").replace(/\s+/g, " "), body2 = need(String(b.body ?? "").replace(/\r\n/g, "\n"), "mensagem", 2e4), mode = oneOf(b.mode, ["all", "departments", "employees"], "destinatários");
  const deps = mode === "departments" && Array.isArray(b.departments) ? b.departments.map(String).filter(Boolean) : [], ids = mode === "employees" && Array.isArray(b.employees) ? b.employees.map(Number).filter(Number.isSafeInteger) : [];
  const id = await run(root.rpc("create_announcement", { p_company: cid, p_title: title, p_body: body2, p_audience: mode === "all" ? "Todos" : mode === "departments" ? deps.join(", ").slice(0, 500) : "Pessoas escolhidas", p_author: u.name, p_mode: mode, p_departments: deps, p_employees: ids }));
  if (mailer) background(sendAnnouncement(cid, id));
  return { id };
});
on("POST", "/announcements/:id/send", "gestor", async ({ cid, p, db }) => {
  if (!mailer) throw bad("O envio de e-mail não está configurado");
  await one(db.from("announcements").select("id").eq("company_id", cid).eq("id", p[0]), "Comunicado não encontrado");
  background(sendAnnouncement(cid, +p[0]));
  return { ok: true };
});
on("DELETE", "/announcements/:id", "gestor", async ({ p, w }) => {
  await w.remove("announcements", p[0]);
  return { ok: true };
});
var mine = ({ u }) => root.from("recipients").select("id,read_at,confirmed_at,reply,a:announcements!recipients_company_id_announcement_id_fkey(id,title,body,author,created_at)").eq("company_id", u.company_id).eq("employee_id", u.employee_id);
var replyOf = (b) => str(b.reply, 1e3);
var readNow = (r) => r.read_at ? null : run(root.from("recipients").update({ read_at: now() }).eq("id", r.id).is("read_at", null));
var confirmNow = (r, b) => r.confirmed_at ? null : run(root.from("recipients").update({ read_at: r.read_at || now(), confirmed_at: now(), reply: replyOf(b) }).eq("id", r.id).is("confirmed_at", null));
on("GET", "/portal", "funcionario", async (c) => {
  const { u } = c, e = await one(root.from("employees").select("name,role,department,contract_type,hired_at,data").eq("company_id", u.company_id).eq("id", u.employee_id));
  const adm = await run(root.from("admissions").select("contract,contract_hash,signature").eq("company_id", u.company_id).eq("employee_id", u.employee_id).eq("status", "efetivado").order("id", { ascending: false }).limit(1).maybeSingle());
  return {
    employee: e,
    contract: adm?.contract ? { text: adm.contract, hash: adm.contract_hash, signature: adm.signature && { name: adm.signature.name, at: adm.signature.at } } : null,
    announcements: (await all(() => mine(c).order("id", { ascending: false }))).map(({ a, ...r }) => ({ id: a.id, title: a.title, created_at: a.created_at, read_at: r.read_at, confirmed_at: r.confirmed_at }))
  };
});
on("GET", "/portal/announcements/:id", "funcionario", async (c) => {
  const r = await one(mine(c).eq("announcement_id", c.p[0]), "Comunicado não encontrado");
  await readNow(r);
  return { ...r.a, confirmed_at: r.confirmed_at, reply: r.reply };
});
on("POST", "/portal/announcements/:id", "funcionario", async (c) => {
  await confirmNow(await one(mine(c).eq("announcement_id", c.p[0]), "Comunicado não encontrado"), c.b);
  return { ok: true };
});
var liveCompany = (c) => {
  if (!c.active) throw new Fail(403, "Este link está indisponível no momento. Fale com o RH da empresa.");
  return c;
};
async function publicAdm(tk) {
  const r = await run(root.from("admissions").select("*,company:companies!admissions_company_id_fkey(*)").eq("token", tk).maybeSingle());
  if (!r || r.status === "cancelado") throw new Fail(404, "Este link não é válido. Peça um novo ao RH.");
  liveCompany(r.company);
  if (new Date(r.expires_at) < /* @__PURE__ */ new Date()) throw new Fail(410, "Este link expirou. Peça um novo ao RH.");
  return r;
}
var pubOut = async (a, company) => ({
  docs: await docsAdm(a.company_id, a.id),
  company: company.razao,
  status: a.status,
  name: a.name,
  job: a.job,
  contract: a.contract,
  contract_hash: a.contract_hash,
  data: OPEN.includes(a.status) ? { nome: a.name, email: a.email, telefone: a.phone, ...a.data } : {},
  signature: a.signature && { name: a.signature.name, at: a.signature.at }
});
on("GET", "/public/admission/:token", "publico", async ({ p }) => {
  const a = await publicAdm(p[0]);
  return pubOut(a, a.company);
});
on("POST", "/public/admission/:token", "publico", async ({ p, b }) => {
  const a = await publicAdm(p[0]);
  if (!OPEN.includes(a.status)) throw new Fail(409, "Os dados já foram enviados e o contrato assinado");
  if (b.consent !== true) throw bad("Confirme a ciência sobre o uso dos seus dados");
  const d = personOrFail(b.data, a.job.contract_type), t = await one(root.from("templates").select("body").eq("id", a.template_id), "O modelo de contrato não está mais disponível. Fale com o RH.");
  return pubOut(await saveAdm(a, { ...personRow(d), ...await contractOf(t.body, d, a.job, a.company) }), a.company);
});
on("POST", "/public/admission/:token/sign", "publico", async ({ req, p, b }) => {
  const a = await publicAdm(p[0]);
  if (a.status !== "aguardando_assinatura") throw new Fail(409, "Este contrato não está aguardando assinatura");
  if (b.hash !== a.contract_hash) throw new Fail(409, "O contrato foi atualizado. Recarregue a página e leia a nova versão.");
  if (b.agree !== true) throw bad("Marque que leu e concorda com o contrato");
  if (!sameName(b.name, a.data.nome)) throw bad("Digite seu nome completo igual ao do contrato", { sign_name: "O nome não confere" });
  const ip = req.headers.get("cf-connecting-ip") || (req.headers.get("x-forwarded-for") || "").split(",")[0].trim();
  return pubOut(await saveAdm(a, { status: "assinado", signature: { name: str(b.name), cpf: a.data.cpf, at: now(), ip, ua: str(req.headers.get("user-agent"), 300), hash: a.contract_hash } }), a.company);
});
var admDocs = async (p) => {
  const a = await publicAdm(p[0]);
  if (a.status === "efetivado") throw new Fail(409, "Sua contratação já foi concluída. Entregue o documento ao RH.");
  return a;
};
on("POST", "/public/admission/:token/docs", "publico", async ({ req, p }) => {
  const a = await admDocs(p);
  return guardarDoc(req, a.company_id, { admission_id: a.id }, true);
}, true);
on("DELETE", "/public/admission/:token/docs/:id", "publico", async ({ p }) => {
  const a = await admDocs(p);
  return apagarDoc(await one(root.from("documents").select("*").eq("company_id", a.company_id).eq("admission_id", a.id).eq("id", p[1]).eq("by_link", true), "Documento não encontrado"));
});
async function pubAnn(tk) {
  const r = await run(root.from("recipients").select("id,read_at,confirmed_at,reply,a:announcements!recipients_company_id_announcement_id_fkey(title,body,created_at,company:companies!announcements_company_id_fkey(razao,active)),e:employees!recipients_company_id_employee_id_fkey(name)").eq("token", tk).maybeSingle());
  if (!r) throw new Fail(404, "Este comunicado não está mais disponível");
  liveCompany(r.a.company);
  return r;
}
on("GET", "/public/announcement/:token", "publico", async ({ p }) => {
  const r = await pubAnn(p[0]);
  await readNow(r);
  return { company: r.a.company.razao, title: r.a.title, body: r.a.body, created_at: r.a.created_at, name: r.e.name, confirmed_at: r.confirmed_at, reply: r.reply };
});
on("POST", "/public/announcement/:token", "publico", async ({ p, b }) => {
  await confirmNow(await pubAnn(p[0]), b);
  return { ok: true };
});
var H = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-empresa", "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS", "Access-Control-Max-Age": "86400", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
var json = (status, o) => new Response(JSON.stringify(o), { status, headers: { ...H, "Content-Type": "application/json; charset=utf-8" } });
async function body(req) {
  if (Number(req.headers.get("content-length")) > 4e6) throw new Fail(413, "Conteúdo grande demais");
  const t = await req.text();
  if (t.length > 4e6) throw new Fail(413, "Conteúdo grande demais");
  try {
    const v = JSON.parse(t || "{}");
    if (v && typeof v === "object" && !Array.isArray(v)) return v;
  } catch {
  }
  throw bad("Conteúdo inválido");
}
Deno.serve((req) => pedido.run({}, () => atender(req)));
async function atender(req) {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: H });
  try {
    const path = new URL(req.url).pathname;
    for (const r of routes) {
      const m = r.method === req.method && r.re.exec(path);
      if (!m) continue;
      const c = { req, p: m.slice(1) };
      if (r.level !== "publico") {
        const u = c.u = await who(req);
        pedido.getStore().ator = u.id;
        if (u.must_change && !["/me", "/password"].some((x) => path.endsWith("/api" + x))) throw new Fail(403, "Troque a senha provisória antes de continuar");
        if (r.level === "master" && u.role !== "master" || r.level === "gestor" && u.role === "funcionario" || r.level === "funcionario" && u.role !== "funcionario") throw new Fail(403, "Seu nível de acesso não permite isso");
        c.db = createClient(URL_, ANON, { ...semSessao, global: { headers: { Authorization: `Bearer ${bearer(req)}` } } });
        if (r.level === "gestor") {
          c.company = await companyOf(req, u, true);
          c.cid = c.company.id;
          c.w = W(c.cid);
        }
      } else pedido.getStore().ator = "link";
      c.b = !r.raw && ["POST", "PUT"].includes(req.method) ? await body(req) : {};
      const o = await r.fn(c);
      return o instanceof Response ? o : json(200, o);
    }
    throw new Fail(404, "Não encontrado");
  } catch (e) {
    if (!(e instanceof Fail)) console.error(e);
    return json(e instanceof Fail ? e.status : 500, { error: e instanceof Fail ? e.message : "Erro interno. Tente novamente.", fields: e.fields });
  }
}

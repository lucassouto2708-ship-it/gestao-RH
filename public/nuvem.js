// Conexão com o Supabase: login, sessão e chamadas à função "api".
import { SUPABASE } from './config.js';

export const demo = !!globalThis.DEMO; // ligado só pela demonstração
export const conectado = !!(SUPABASE.url && SUPABASE.chave);
const URL_ = SUPABASE.url.replace(/\/+$/, ''), K = 'rh.sessao', E = 'rh.empresa';
const ler = () => { try { return JSON.parse(localStorage.getItem(K)); } catch { return null; } };
const guardar = s => s ? localStorage.setItem(K, JSON.stringify(s)) : localStorage.removeItem(K);
export const temSessao = () => demo || !!ler();
export const esquecer = () => { guardar(null); sessionStorage.removeItem(E); };
export const abrirEmpresa = id => sessionStorage.setItem(E, id);

const semRede = () => new Error('Sem conexão com o servidor. Verifique a internet e tente de novo.');
async function auth(path, body, token) {
  let r; try { r = await fetch(`${URL_}/auth/v1/${path}`, { method: 'POST', headers: { apikey: SUPABASE.chave, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body || {}) }); } catch { throw semRede(); }
  return { status: r.status, j: await r.json().catch(() => ({})) };
}
const sessao = j => ({ token: j.access_token, renovar: j.refresh_token, ate: Date.now() + j.expires_in * 1000 });
export async function entrar(email, password) {
  const { status, j } = await auth('token?grant_type=password', { email: email.trim(), password });
  if (status !== 200) throw new Error(status === 429 ? 'Muitas tentativas. Aguarde alguns minutos e tente de novo.' : status < 500 ? 'E-mail ou senha incorretos' : 'O servidor não respondeu. Tente de novo.');
  sessionStorage.removeItem(E); guardar(sessao(j));
}
export async function sair() { const s = ler(); esquecer(); if (s) await auth('logout?scope=local', {}, s.token).catch(() => {}); }
/** Token válido. Renova perto do fim, uma aba por vez. */
async function token() {
  let s = ler(); if (!s || s.ate - Date.now() > 60e3) return s?.token;
  const renovar = async () => {
    s = ler(); if (!s || s.ate - Date.now() > 60e3) return s?.token;
    const { status, j } = await auth('token?grant_type=refresh_token', { refresh_token: s.renovar });
    if (status === 200) { guardar(sessao(j)); return j.access_token; }
    if (status >= 400 && status < 500 && status !== 429) { esquecer(); return null; }
    throw semRede();
  };
  return navigator.locks ? navigator.locks.request(K, renovar) : renovar();
}
/** Páginas abertas por link (publico) nunca enviam a sessão. */
export async function chamar(method, path, body) {
  const arq = body instanceof Blob, h = body !== undefined ? { 'Content-Type': arq ? body.type : 'application/json' } : {}, o = { method, headers: h, body: arq || body === undefined ? body : JSON.stringify(body) };
  if (demo) return fetch('/api' + path, o);
  h.apikey = SUPABASE.chave;
  if (!path.startsWith('/public/')) { const t = await token(); if (t) h.Authorization = `Bearer ${t}`; const e = sessionStorage.getItem(E); if (e) h['x-empresa'] = e; }
  try { return await fetch(`${URL_}/functions/v1/api${path}`, o); } catch { throw semRede(); }
}

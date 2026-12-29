// Quadro de documentos, usado no link da pessoa e nas telas do RH.
import { DOC_MAX, DOC_MIMES, docsFor } from './shared.js';
import { html, raw, $, $$, toast } from './ui.js';
import { ICONS } from './icons.js';
const icon = k => raw(`<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg>`);
const peso = n => n >= 1048576 ? `${(n / 1048576).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;

/** Foto grande de celular vira um JPEG menor, sem a localização de onde foi tirada. */
async function preparar(file) {
  if (/^image\//.test(file.type)) try {
    const bmp = await createImageBitmap(file), k = Math.min(1, 2200 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .85)); if (b) file = new File([b], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch { /* formato que o navegador não abre: a conferência abaixo decide */ }
  if (!DOC_MIMES.includes(file.type)) throw new Error('Envie foto (JPG ou PNG) ou PDF');
  if (file.size > DOC_MAX) throw new Error('O arquivo passa de 8 MB. Envie um menor.');
  return file;
}
/** opts: type (vínculo), list, edit, enviar(kind, file), remover(id), abrir(doc), mudou(list) */
export function quadroDocs(el, { type, list, edit = true, enviar, remover, abrir, mudou }) {
  let ocupado = '';
  const draw = foco => {
    el.innerHTML = String(html`<ul class="list docs">${docsFor(type).map(d => { const l = list.filter(x => x.kind === d.k); if (!edit && !l.length && d.opt) return ''; return html`<li><div class="grow"><strong>${d.label}</strong>${d.hint && edit ? html`<small>${d.hint}</small>` : ''}${l.map(x => html`<span class="arq">${abrir ? html`<button type="button" class="link" data-abrir="${x.id}">${x.name}</button>` : html`<span>${x.name}</span>`}<small>${peso(x.size)}</small>${edit && (abrir || x.by_link) ? html`<button type="button" class="ib" data-rm="${x.id}" aria-label="Excluir ${x.name}" title="Excluir">${icon('lixo')}</button>` : ''}</span>`)}</div>
      ${l.length ? html`<span class="tag ok">Enviado</span>` : d.opt ? '' : html`<span class="tag warn">Falta</span>`}${edit ? html`<label class="btn sm env ${ocupado ? 'off' : ''}">${icon('subir')}${ocupado === d.k ? 'Enviando...' : l.length ? 'Enviar mais' : 'Enviar'}<input type="file" multiple accept="${DOC_MIMES.join(',')}" data-k="${d.k}" aria-label="Enviar ${d.label}" ${ocupado ? raw('disabled') : ''}></label>` : ''}</li>`; })}</ul>`);
    $$('[data-k]', el).forEach(i => i.onchange = async () => {
      const files = [...i.files], k = i.dataset.k; if (!files.length) return; ocupado = k; draw(); let ok = 0;
      for (const f of files) try { list = [...list, await enviar(k, await preparar(f))]; ok++; } catch (e) { toast(`${f.name}: ${e.message}`); }
      ocupado = ''; draw(k); if (ok) mudou?.(list); if (ok === files.length) toast(ok > 1 ? 'Arquivos enviados' : 'Arquivo enviado');
    });
    $$('[data-abrir]', el).forEach(b => b.onclick = async () => { b.disabled = true; try { await abrir(list.find(x => x.id === +b.dataset.abrir)); } catch (e) { toast(e.message); } b.disabled = false; });
    // Excluir pede um segundo toque no mesmo botão.
    $$('[data-rm]', el).forEach(b => b.onclick = async () => {
      if (!b.classList.contains('certeza')) { b.classList.add('certeza'); b.textContent = 'Excluir?'; b.onblur = () => draw(); return; }
      b.onblur = null; b.disabled = true; const id = +b.dataset.rm, k = list.find(x => x.id === id).kind;
      try { await remover(id); list = list.filter(x => x.id !== id); mudou?.(list); toast('Arquivo excluído'); } catch (e) { toast(e.message); } draw(k);
    });
    if (foco) $(`[data-k="${foco}"]`, el)?.focus();
  };
  draw();
}

// Doodles and stickers: draw on paper or on top of a photo, stamp stickers, save it into the memory as a picture.
'use strict';

const DOODLE_PENS = ['#30312D', '#FFFFFF', '#C0392B', '#3F6FB5', '#4F8A4B', '#E0A030', '#E07AA8', '#7D5BA6'];
const DOODLE_PAPERS = [['#FFFFFF', 'White'], ['#F8F6F1', 'Rice'], ['#E4EADC', 'Sage'], ['#30312D', 'Charcoal']];
const DOODLE_STICKERS = ['⭐', '❤️', '✨', '🔥', '🌈', '🌙', '☀️', '🌸', '🎧', '🎮', '⚽', '🎨', '📸', '🍕', '🧋', '😂', '😎', '🥲', '🤍', '💭', '🐶', '🐱', '🦋', '✈️', '🏆', '🎂'];
const DOODLE_BEAVERS = ['wave', 'read', 'photo', 'voice', 'letter', 'gift', 'rest'];

function openDoodle(onSave, opts = {}) {
  const clear = !!opts.transparent; // for scrapbook pages: only the ink is kept, so the page shows through
  const N = 1080; // square canvas, in pixels
  const ov = document.createElement('div');
  ov.className = 'doodle' + (clear ? ' clear' : '');
  ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Doodle');
  ov.innerHTML = `
    <div class="dtop"><button class="link" id="dx">Cancel</button><span class="serif" style="font-size:20px">Doodle</span><button class="btn" id="dok" style="min-height:38px;padding:0 16px">Save</button></div>
    <div class="dstage"><canvas id="dbg" width="${N}" height="${N}"></canvas><canvas id="dink" width="${N}" height="${N}"></canvas></div>
    <div class="dtools">
      <div class="seg mini" role="group" aria-label="Tool" id="dtool"><button data-t="pen" aria-pressed="true">✏︎ Pen</button><button data-t="erase" aria-pressed="false">Eraser</button><button data-t="sticker" aria-pressed="false">Stickers</button></div>
      <button class="iconbtn" id="dundo" aria-label="Undo" style="font-size:20px">↶</button>
    </div>
    <div id="dpane"></div>`;
  document.body.appendChild(ov);
  document.body.style.overflow = 'hidden';
  const q = (s) => ov.querySelector(s);
  const bg = q('#dbg'), ink = q('#dink'), bctx = bg.getContext('2d'), ctx = ink.getContext('2d');
  let paper = '#FFFFFF', pen = '#30312D', size = 14, tool = 'pen', sticker = null, stickerSize = 160, photo = null, changed = false;
  const undo = [];
  const paintBg = () => {
    if (clear) { bctx.clearRect(0, 0, N, N); return; }
    bctx.fillStyle = paper; bctx.fillRect(0, 0, N, N);
    if (photo) { const s = Math.max(N / photo.width, N / photo.height), w = photo.width * s, h = photo.height * s; bctx.drawImage(photo, (N - w) / 2, (N - h) / 2, w, h); }
  };
  paintBg();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const snap = () => { undo.push(ctx.getImageData(0, 0, N, N)); if (undo.length > 15) undo.shift(); };
  const pt = (e) => { const r = ink.getBoundingClientRect(); return [(e.clientX - r.left) * N / r.width, (e.clientY - r.top) * N / r.height]; };
  const stamp = async (x, y) => {
    snap(); changed = true;
    if (sticker.startsWith('beaver:')) {
      const img = new Image(); img.src = `img/beaver-${sticker.slice(7)}.svg`;
      try { await img.decode(); } catch (_) { return; }
      const w = stickerSize * 1.25, h = w * (img.height / img.width || 0.8);
      ctx.drawImage(img, x - w / 2, y - h / 2, w, h);
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.font = `${stickerSize}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(sticker, x, y);
    }
  };
  let down = false;
  ink.onpointerdown = (e) => {
    e.preventDefault();
    const [x, y] = pt(e);
    if (tool === 'sticker') { if (sticker) stamp(x, y); else toast('Pick a sticker first'); return; }
    down = true; ink.setPointerCapture(e.pointerId); snap(); changed = true;
    ctx.globalCompositeOperation = tool === 'erase' ? 'destination-out' : 'source-over';
    ctx.strokeStyle = pen; ctx.lineWidth = tool === 'erase' ? size * 3 : size;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + .1, y + .1); ctx.stroke();
  };
  ink.onpointermove = (e) => { if (!down) return; const [x, y] = pt(e); ctx.lineTo(x, y); ctx.stroke(); };
  ink.onpointerup = ink.onpointercancel = () => { down = false; };

  const drawPane = () => {
    const p = q('#dpane');
    if (tool === 'sticker') {
      p.innerHTML = `<div class="dstick" id="dst">${DOODLE_STICKERS.map(s => `<button data-s="${s}" aria-pressed="${sticker === s}" aria-label="Sticker ${s}">${s}</button>`).join('')}${DOODLE_BEAVERS.map(b => `<button data-s="beaver:${b}" aria-pressed="${sticker === 'beaver:' + b}" aria-label="Beaver sticker"><img src="img/beaver-${b}.svg" alt=""></button>`).join('')}</div>
        <div class="seg mini" role="group" aria-label="Sticker size" id="dss" style="margin-top:8px">${[['Small', 110], ['Medium', 160], ['Big', 260]].map(([l, v]) => `<button data-v="${v}" aria-pressed="${stickerSize === v}">${l}</button>`).join('')}</div>
        <p class="small muted" style="margin:6px 0 0;text-align:center">${sticker ? 'Tap the page to stick it. Tap again for more.' : 'Pick a sticker, then tap the page.'}</p>`;
      q('#dst').onclick = (e) => { const b = e.target.closest('[data-s]'); if (!b) return; sticker = b.dataset.s; drawPane(); };
      q('#dss').onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; stickerSize = +b.dataset.v; drawPane(); };
      return;
    }
    p.innerHTML = `${tool === 'pen' ? `<div class="chips dcols" id="dcols">${DOODLE_PENS.map(c => `<button class="chip" data-c="${c}" aria-label="Pen colour" aria-pressed="${pen === c}" style="background:${c}"></button>`).join('')}</div>` : ''}
      <div class="seg mini" role="group" aria-label="Pen size" id="dsz" style="margin-top:8px">${[['Thin', 6], ['Medium', 14], ['Thick', 30]].map(([l, v]) => `<button data-v="${v}" aria-pressed="${size === v}">${l}</button>`).join('')}</div>
      ${clear ? '' : `<div class="row" style="margin-top:8px;gap:8px;flex-wrap:wrap;justify-content:center">
        <span class="small muted">Paper</span>${DOODLE_PAPERS.map(([c, l]) => `<button class="chip dpaper" data-p="${c}" aria-label="${l} paper" aria-pressed="${!photo && paper === c}" style="background:${c}"></button>`).join('')}
        <label class="chip dphoto">📷 On a photo<input type="file" accept="image/*" id="dph" class="sr"></label>
      </div>`}`;
    q('#dcols') && (q('#dcols').onclick = (e) => { const b = e.target.closest('[data-c]'); if (!b) return; pen = b.dataset.c; drawPane(); });
    q('#dsz').onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; size = +b.dataset.v; drawPane(); };
    p.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { paper = b.dataset.p; photo = null; paintBg(); changed = true; drawPane(); });
    q('#dph') && (q('#dph').onchange = async (e) => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      const img = new Image(); const u = URL.createObjectURL(f); img.src = u;
      try { await img.decode(); photo = img; paintBg(); changed = true; drawPane(); } catch (_) { toast('That photo could not be opened.'); }
      URL.revokeObjectURL(u);
    });
  };
  drawPane();
  q('#dtool').onclick = (e) => { const b = e.target.closest('[data-t]'); if (!b) return; tool = b.dataset.t; q('#dtool').querySelectorAll('[data-t]').forEach(x => x.setAttribute('aria-pressed', x === b)); drawPane(); };
  q('#dundo').onclick = () => { const d = undo.pop(); if (d) ctx.putImageData(d, 0, 0); };
  const close = () => { ov.remove(); document.body.style.overflow = ''; };
  q('#dx').onclick = async () => { if (changed && !(await confirmSheet('Throw away this doodle?', 'It hasn’t been saved.', 'Throw away', true))) return; close(); };
  q('#dok').onclick = () => {
    if (!changed) return close();
    const out = document.createElement('canvas'); out.width = out.height = N;
    const o = out.getContext('2d'); if (!clear) o.drawImage(bg, 0, 0); o.drawImage(ink, 0, 0);
    out.toBlob(async (b) => { close(); if (b) await onSave(b); }, clear ? 'image/png' : 'image/jpeg', 0.9);
  };
}

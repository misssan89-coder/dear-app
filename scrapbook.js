// Scrapbook pages (Teen mode): a page where text, photos, doodles and stickers sit wherever you put them.
// The pieces stay editable (entry.page.items). A picture of the whole page is saved as the memory's photo,
// so it shows in the journal and prints in books exactly as it looks.
'use strict';

const PAGE_W = 1200, PAGE_H = 1600; // 3:4, like a book page
const PAGE_PAPERS = [['#FFFFFF', 'White'], ['#F8F6F1', 'Rice'], ['#E3DBCE', 'Linen'], ['#E4EADC', 'Sage'], ['#D9C4A3', 'Kraft'], ['#30312D', 'Charcoal']];
const PAGE_FONTS = { serif: ['Instrument Serif', 'italic', 'Story'], clean: ['Inter', 'normal', 'Clean'], book: ['EB Garamond', 'normal', 'Book'] };
const PAGE_INKS = ['#30312D', '#FFFFFF', '#C0392B', '#3F6FB5', '#4F8A4B', '#E0A030', '#E07AA8', '#7D5BA6'];

// A sheet that answers: done(value) gives value; closing it any other way gives undefined.
function askSheet(html, mount) {
  return new Promise((resolve) => {
    let out;
    sheet(html, (el, close) => {
      const bg = el.closest('.sheet-bg');
      new MutationObserver((_, ob) => { if (!bg.isConnected) { ob.disconnect(); resolve(out); } }).observe(document.body, { childList: true });
      el.querySelectorAll('[data-close]').forEach(b => b.onclick = close);
      mount && mount(el, (v) => { out = v; close(); });
    });
  });
}

async function openScrapbook(entry, onDone) {
  const page = JSON.parse(JSON.stringify(entry.page || { paper: '#F8F6F1', pattern: 'plain', items: [] }));
  const media = new Map(); // media id -> { blob, url }
  for (const it of page.items) if (it.mediaId && !media.has(it.mediaId)) {
    const m = await DB.get('media', it.mediaId); if (m) media.set(m.id, { blob: m.blob, url: URL.createObjectURL(m.blob) });
  }
  let sel = null, changed = false;
  const ov = document.createElement('div');
  ov.className = 'scrap'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Scrapbook page');
  ov.innerHTML = `
    <div class="dtop"><button class="link" id="sx">Cancel</button><span class="serif" style="font-size:20px">Scrapbook page</span><button class="btn" id="sok" style="min-height:38px;padding:0 16px">Save</button></div>
    <div class="sstage"><div class="spage" id="spage"></div></div>
    <div id="ssel" class="ssel"></div>
    <div class="sadd">
      <button id="aText">Aa<span>Text</span></button>
      <label><input type="file" accept="image/*" id="aPhoto" class="sr">${icon('photo', 22)}<span>Photo</span></label>
      <button id="aSticker">⭐<span>Sticker</span></button>
      <button id="aDoodle">✏︎<span>Doodle</span></button>
      <button id="aPaper">▤<span>Paper</span></button>
    </div>`;
  document.body.appendChild(ov); document.body.style.overflow = 'hidden';
  const q = (s) => ov.querySelector(s);
  const pg = q('#spage');

  const paintPaper = () => {
    pg.style.background = page.paper;
    const line = page.paper === '#30312D' ? 'rgba(248,246,241,.18)' : 'rgba(48,49,45,.14)';
    pg.style.backgroundImage = page.pattern === 'lines' ? `repeating-linear-gradient(to bottom, transparent 0, transparent calc(6.25% - 1px), ${line} calc(6.25% - 1px), ${line} 6.25%)`
      : page.pattern === 'dots' ? `radial-gradient(${line} 1.2px, transparent 1.6px)` : 'none';
    pg.style.backgroundSize = page.pattern === 'dots' ? '5% 3.75%' : '';
  };
  const itemHTML = (it) => {
    if (it.type === 'text') { const [ff, fs] = PAGE_FONTS[it.font] || PAGE_FONTS.clean; return `<div class="stext" style="font-family:'${ff}';font-style:${fs};color:${it.color};font-size:${it.fs * 100}cqw">${esc(it.text)}</div>`; }
    if (it.type === 'sticker') return it.s.startsWith('beaver:') ? `<img src="img/beaver-${it.s.slice(7)}.svg" alt="" draggable="false">` : `<div class="semoji" style="font-size:${it.w * 80}cqw">${it.s}</div>`;
    const m = media.get(it.mediaId); return m ? `<img src="${m.url}" alt="" draggable="false" class="${it.type === 'photo' ? 'sphoto' : ''}">` : '';
  };
  const draw = () => {
    paintPaper();
    pg.innerHTML = page.items.map((it, i) => `<div class="sitem${sel === it.id ? ' on' : ''}" data-i="${it.id}" style="left:${it.x * 100}%;top:${it.y * 100}%;width:${it.w * 100}%;transform:translate(-50%,-50%) rotate(${it.r}deg);z-index:${i + 1}">${itemHTML(it)}${sel === it.id ? `<button class="sh sdel" data-act="del" aria-label="Delete">×</button><span class="sh sgrab" data-act="grab" aria-label="Resize and turn">↻</span>` : ''}</div>`).join('')
      || '<p class="sempty">Add text, photos, stickers and doodles.<br>Drag to move. Use ↻ to resize and turn.</p>';
    drawSel();
  };
  const drawSel = () => {
    const it = page.items.find(x => x.id === sel), box = q('#ssel');
    if (!it) { box.innerHTML = ''; return; }
    box.innerHTML = `${it.type === 'text' ? '<button class="chip" id="sEdit">Edit text</button>' : ''}<button class="chip" id="sFront">Bring to front</button><button class="chip" id="sBack">Send to back</button><button class="chip" id="sDone">Done</button>`;
    q('#sEdit') && (q('#sEdit').onclick = () => editText(it));
    q('#sFront').onclick = () => { page.items = page.items.filter(x => x !== it).concat(it); changed = true; draw(); };
    q('#sBack').onclick = () => { page.items = [it].concat(page.items.filter(x => x !== it)); changed = true; draw(); };
    q('#sDone').onclick = () => { sel = null; draw(); };
  };
  const add = (it) => { it.id = uid(); it.x = it.x ?? 0.5; it.y = it.y ?? 0.45; it.r = it.r ?? 0; page.items.push(it); sel = it.id; changed = true; draw(); };

  // Move, resize and turn with one finger.
  let act = null;
  pg.onpointerdown = (e) => {
    const el = e.target.closest('.sitem');
    if (!el) { if (sel) { sel = null; draw(); } return; }
    const it = page.items.find(x => x.id === el.dataset.i); if (!it) return;
    const what = e.target.closest('[data-act]')?.dataset.act;
    if (what === 'del') { page.items = page.items.filter(x => x !== it); media.delete(it.mediaId); sel = null; changed = true; draw(); return; }
    e.preventDefault();
    if (sel !== it.id) { sel = it.id; draw(); }
    const r = pg.getBoundingClientRect();
    const cx = r.left + it.x * r.width, cy = r.top + it.y * r.height;
    act = { it, what: what === 'grab' ? 'grab' : 'move', r, sx: e.clientX, sy: e.clientY, x0: it.x, y0: it.y, w0: it.w, fs0: it.fs, r0: it.r, cx, cy, d0: Math.hypot(e.clientX - cx, e.clientY - cy) || 1, a0: Math.atan2(e.clientY - cy, e.clientX - cx) };
    pg.setPointerCapture(e.pointerId);
  };
  pg.onpointermove = (e) => {
    if (!act) return;
    const { it, r } = act;
    if (act.what === 'move') {
      it.x = Math.min(1, Math.max(0, act.x0 + (e.clientX - act.sx) / r.width));
      it.y = Math.min(1, Math.max(0, act.y0 + (e.clientY - act.sy) / r.height));
    } else {
      const k = Math.hypot(e.clientX - act.cx, e.clientY - act.cy) / act.d0;
      it.w = Math.min(1.4, Math.max(0.06, act.w0 * k)); if (it.fs) it.fs = act.fs0 * (it.w / act.w0);
      it.r = Math.round(act.r0 + (Math.atan2(e.clientY - act.cy, e.clientX - act.cx) - act.a0) * 180 / Math.PI);
      if (Math.abs(it.r % 90) < 4) it.r = Math.round(it.r / 90) * 90; // snap straight
    }
    changed = true;
    const el = pg.querySelector(`[data-i="${it.id}"]`);
    el.style.left = it.x * 100 + '%'; el.style.top = it.y * 100 + '%'; el.style.width = it.w * 100 + '%'; el.style.transform = `translate(-50%,-50%) rotate(${it.r}deg)`;
    const t = el.querySelector('.stext'); if (t) t.style.fontSize = it.fs * 100 + 'cqw';
    const s = el.querySelector('.semoji'); if (s) s.style.fontSize = it.w * 80 + 'cqw';
  };
  pg.onpointerup = pg.onpointercancel = () => { act = null; };

  const editText = async (it) => {
    let font = it ? it.font : 'serif', color = it ? it.color : (page.paper === '#30312D' ? '#FFFFFF' : '#30312D');
    const res = await askSheet(`<h2 style="margin:0 0 12px">${H('Text')}</h2>
      <textarea class="search" id="tt" rows="4" style="height:auto;padding:12px;border-radius:14px">${esc(it ? it.text : '')}</textarea>
      <p class="lbl">Style</p><div class="chips" id="tf">${Object.entries(PAGE_FONTS).map(([k, [ff, fs, l]]) => `<button class="chip" data-f="${k}" aria-pressed="${font === k}" style="font-family:'${ff}';font-style:${fs};font-size:17px">${l}</button>`).join('')}</div>
      <p class="lbl">Colour</p><div class="chips dcols" id="tc">${PAGE_INKS.map(c => `<button class="chip" data-c="${c}" aria-label="Colour" aria-pressed="${color === c}" style="background:${c}"></button>`).join('')}</div>
      <div class="row" style="margin-top:20px"><button class="btn ghost" data-close>Cancel</button><button class="btn" id="tok">Done</button></div>`, (el, done) => {
      el.querySelector('#tt').focus();
      el.querySelector('#tf').onclick = (e) => { const b = e.target.closest('[data-f]'); if (!b) return; font = b.dataset.f; el.querySelectorAll('#tf [data-f]').forEach(x => x.setAttribute('aria-pressed', x === b)); };
      el.querySelector('#tc').onclick = (e) => { const b = e.target.closest('[data-c]'); if (!b) return; color = b.dataset.c; el.querySelectorAll('#tc [data-c]').forEach(x => x.setAttribute('aria-pressed', x === b)); };
      el.querySelector('#tok').onclick = () => done(el.querySelector('#tt').value);
    });
    if (typeof res !== 'string') return;
    const text = res.trim();
    if (!text) { if (it) { page.items = page.items.filter(x => x !== it); sel = null; changed = true; draw(); } return; }
    if (it) { Object.assign(it, { text, font, color }); changed = true; draw(); }
    else add({ type: 'text', text, font, color, w: 0.7, fs: 0.06 });
  };
  const addMedia = async (blob, type, w) => {
    const id = uid(), url = URL.createObjectURL(blob);
    const img = new Image(); img.src = url;
    try { await img.decode(); } catch (_) { URL.revokeObjectURL(url); toast('That picture could not be opened.'); return; }
    media.set(id, { blob, url, isNew: true });
    add({ type, mediaId: id, w, ar: img.height / img.width, r: type === 'photo' ? -3 + Math.round(Math.random() * 6) : 0 });
  };

  q('#aText').onclick = () => editText(null);
  q('#aPhoto').onchange = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) await addMedia(await shrinkPhoto(f), 'photo', 0.55); };
  q('#aDoodle').onclick = () => openDoodle((b) => addMedia(b, 'doodle', 0.8), { transparent: true });
  q('#aSticker').onclick = async () => {
    const s = await askSheet(`<h2 style="margin:0 0 12px">${H('Stickers')}</h2><div class="dstick" style="max-height:50vh" id="sst">${DOODLE_STICKERS.map(x => `<button data-s="${x}" aria-label="Sticker ${x}">${x}</button>`).join('')}${DOODLE_BEAVERS.map(b => `<button data-s="beaver:${b}" aria-label="Beaver sticker"><img src="img/beaver-${b}.svg" alt=""></button>`).join('')}</div>
      <div class="row" style="margin-top:16px"><button class="btn ghost block" data-close>Cancel</button></div>`, (el, done) => {
      el.querySelector('#sst').onclick = (e) => { const b = e.target.closest('[data-s]'); if (b) done(b.dataset.s); };
    });
    if (typeof s === 'string') add({ type: 'sticker', s, w: s.startsWith('beaver:') ? 0.3 : 0.18, x: 0.3 + Math.random() * 0.4, y: 0.3 + Math.random() * 0.4 });
  };
  q('#aPaper').onclick = async () => {
    await askSheet(`<h2 style="margin:0 0 12px">${H('Paper')}</h2>
      <div class="chips dcols" id="pp">${PAGE_PAPERS.map(([c, l]) => `<button class="chip" data-p="${c}" aria-label="${l}" aria-pressed="${page.paper === c}" style="background:${c}"></button>`).join('')}</div>
      <div class="seg" role="group" aria-label="Pattern" id="pt" style="margin-top:12px">${[['plain', 'Plain'], ['lines', 'Lines'], ['dots', 'Dots']].map(([v, l]) => `<button data-v="${v}" aria-pressed="${page.pattern === v}">${l}</button>`).join('')}</div>
      <div class="row" style="margin-top:20px"><button class="btn block" data-close>Done</button></div>`, (el) => {
      el.querySelector('#pp').onclick = (e) => { const b = e.target.closest('[data-p]'); if (!b) return; page.paper = b.dataset.p; changed = true; paintPaper(); el.querySelectorAll('#pp [data-p]').forEach(x => x.setAttribute('aria-pressed', x === b)); };
      el.querySelector('#pt').onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; page.pattern = b.dataset.v; changed = true; paintPaper(); el.querySelectorAll('#pt [data-v]').forEach(x => x.setAttribute('aria-pressed', x === b)); };
    });
  };

  const close = () => { for (const m of media.values()) URL.revokeObjectURL(m.url); ov.remove(); document.body.style.overflow = ''; };
  q('#sx').onclick = async () => { if (changed && !(await confirmSheet('Leave without saving?', 'Changes to this page will be lost.', 'Leave', true))) return; close(); };
  q('#sok').onclick = async () => {
    const btn = q('#sok'); btn.disabled = true; btn.textContent = 'Saving…';
    try {
      // Keep the pieces: new pictures are stored, ones taken off the page are removed.
      for (const it of page.items) { const m = it.mediaId && media.get(it.mediaId); if (m && m.isNew) { await DB.put('media', { id: it.mediaId, entryId: entry.id, kind: 'pageitem', blob: m.blob, mime: m.blob.type, createdAt: new Date().toISOString() }); m.isNew = false; } }
      const used = new Set(page.items.map(it => it.mediaId).filter(Boolean));
      for (const m of await DB.mediaFor(entry.id)) if (m.kind === 'pageitem' && !used.has(m.id)) await DB.del('media', m.id);
      const blob = await renderPage(page, media);
      await onDone(page, blob);
      close();
    } catch (err) { btn.disabled = false; btn.textContent = 'Save'; toast('The page could not be saved. Please try again.'); }
  };
  draw();
}

// Draws the page as one picture, the same way it looks on screen.
async function renderPage(page, media) {
  const cv = document.createElement('canvas'); cv.width = PAGE_W; cv.height = PAGE_H;
  const c = cv.getContext('2d');
  c.fillStyle = page.paper; c.fillRect(0, 0, PAGE_W, PAGE_H);
  const line = page.paper === '#30312D' ? 'rgba(248,246,241,.18)' : 'rgba(48,49,45,.14)';
  if (page.pattern === 'lines') { c.fillStyle = line; for (let y = PAGE_H / 16; y < PAGE_H; y += PAGE_H / 16) c.fillRect(0, y - 2, PAGE_W, 2); }
  if (page.pattern === 'dots') { c.fillStyle = line; for (let y = PAGE_H * 0.01875; y < PAGE_H; y += PAGE_H * 0.0375) for (let x = PAGE_W * 0.025; x < PAGE_W; x += PAGE_W * 0.05) { c.beginPath(); c.arc(x, y, 2.4, 0, 7); c.fill(); } }
  try { await document.fonts.ready; } catch (_) {}
  for (const it of page.items) {
    const w = it.w * PAGE_W;
    c.save(); c.translate(it.x * PAGE_W, it.y * PAGE_H); c.rotate(it.r * Math.PI / 180);
    if (it.type === 'text') {
      const [ff, fs] = PAGE_FONTS[it.font] || PAGE_FONTS.clean, size = it.fs * PAGE_W;
      c.font = `${fs === 'italic' ? 'italic ' : ''}${size}px "${ff}"`; c.fillStyle = it.color; c.textBaseline = 'top';
      const lines = [];
      for (const para of it.text.split('\n')) {
        let cur = '';
        for (const word of para.split(' ')) { const t = cur ? cur + ' ' + word : word; if (c.measureText(t).width > w && cur) { lines.push(cur); cur = word; } else cur = t; }
        lines.push(cur);
      }
      const lh = size * 1.25, h = lines.length * lh;
      lines.forEach((l, i) => c.fillText(l, -w / 2, -h / 2 + i * lh + size * 0.1));
    } else if (it.type === 'sticker' && !it.s.startsWith('beaver:')) {
      // Colour emoji drawn very large can come out faded, so draw it small and scale the picture up.
      const size = it.w * 0.8 * PAGE_W, E = 160, o = document.createElement('canvas'); o.width = o.height = E * 1.3;
      const oc = o.getContext('2d'); oc.font = `${E}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; oc.textAlign = 'center'; oc.textBaseline = 'middle'; oc.fillText(it.s, o.width / 2, o.height / 2 + E * 0.06);
      const k = size / E; c.drawImage(o, -o.width * k / 2, -o.height * k / 2, o.width * k, o.height * k);
    } else {
      const img = new Image();
      img.src = it.type === 'sticker' ? `img/beaver-${it.s.slice(7)}.svg` : (media.get(it.mediaId) || {}).url || '';
      try { await img.decode(); } catch (_) { c.restore(); continue; }
      const h = w * (img.height / img.width);
      if (it.type === 'photo') { const b = w * 0.04; c.shadowColor = 'rgba(0,0,0,.18)'; c.shadowBlur = 18; c.shadowOffsetY = 6; c.fillStyle = '#fff'; c.fillRect(-w / 2 - b, -h / 2 - b, w + 2 * b, h + 2 * b); c.shadowColor = 'transparent'; }
      c.drawImage(img, -w / 2, -h / 2, w, h);
    }
    c.restore();
  }
  return new Promise(res => cv.toBlob(res, 'image/jpeg', 0.9));
}

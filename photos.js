// dear; — the photo album: look at photos full size, and delete the ones you don't want.
'use strict';

// Book quality: new photos are kept at 2560 px on the long side (sharp on a printed page, about a fifth of the space).
// Settings → Data and storage → "Keep original photos" turns this off (meta keepOriginals). Photos already saved are never changed.
const BOOK_PX = 2560;
async function shrinkPhoto(f) {
  try {
    if (!f || S.keepOriginals || !/^image\/(jpeg|png|webp|heic|heif)/i.test(f.type || 'image/jpeg') || f.size < 600 * 1024) return f;
    const bmp = await createImageBitmap(f, { imageOrientation: 'from-image' }).catch(() => null);
    if (!bmp) return f;
    const k = Math.min(1, BOOK_PX / Math.max(bmp.width, bmp.height));
    if (k === 1 && f.size < 1.5 * 1048576) { bmp.close && bmp.close(); return f; }
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height); bmp.close && bmp.close();
    const out = await new Promise(res => c.toBlob(res, 'image/jpeg', 0.86));
    if (!out || out.size >= f.size) return f;
    return new File([out], (f.name || 'photo').replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch (_) { return f; }
}

let albumPick = null; // a Set of photo ids while choosing photos to delete

// Moves photos or voice notes to Recently deleted (trash.js). A memory left with nothing in it at all goes with them, and comes back with them.
async function deletePhotos(ids) { await trashMedia(ids); await load(); }

async function drawPhotos() {
  const body = $app.querySelector('#jbody');
  const media = (await DB.all('media')).filter(m => m.kind === 'photo');
  const byEntry = new Map(S.entries.map(e => [e.id, e]));
  const items = media.filter(m => byEntry.has(m.entryId)).sort((a, b) => byEntry.get(b.entryId).date.localeCompare(byEntry.get(a.entryId).date) || (b.createdAt || '').localeCompare(a.createdAt || ''));
  if (!items.length) { albumPick = null; body.innerHTML = `<div class="empty">${beaver('photo')}<span class="serif">No photos yet.</span>Add photos to any memory and they’ll gather here.</div>`; return; }
  const picking = !!albumPick;
  body.innerHTML = `<div class="row" style="margin-top:12px"><span class="small muted">${picking ? `${albumPick.size} chosen` : `${items.length} photo${items.length === 1 ? '' : 's'}`}</span>
      <span class="row" style="flex:none;gap:4px">${picking ? `<button class="link small" id="pall" style="font-size:14px">All</button><button class="link small" id="pdone" style="font-size:14px">Cancel</button>` : `<button class="link small" id="psel" style="font-size:14px">Select</button>`}</span></div>
    <div class="media album${picking ? ' picking' : ''}" style="margin-top:8px">${items.map(m => `<button class="ph" data-ph="${m.id}" aria-label="Photo from ${entryDateShort(byEntry.get(m.entryId))}" ${picking ? `aria-pressed="${albumPick.has(m.id)}"` : ''}><img data-media="${m.id}" alt=""></button>`).join('')}</div>
    ${picking ? `<div class="actionbar"><button class="btn danger block" id="pdel" ${albumPick.size ? '' : 'disabled'}>${albumPick.size ? `Delete ${albumPick.size} photo${albumPick.size === 1 ? '' : 's'}` : 'Tap photos to choose them'}</button></div>` : ''}`;
  hydrateThumbs(body);
  const q = (s) => body.querySelector(s);
  q('#psel') && (q('#psel').onclick = () => { albumPick = new Set(); drawPhotos(); });
  q('#pdone') && (q('#pdone').onclick = () => { albumPick = null; drawPhotos(); });
  q('#pall') && (q('#pall').onclick = () => { albumPick = new Set(items.map(m => m.id)); drawPhotos(); });
  q('#pdel') && (q('#pdel').onclick = async () => {
    const n = albumPick.size;
    if (!(await confirmSheet(`Delete ${n} photo${n === 1 ? '' : 's'}?`, `${n === 1 ? 'It' : 'They'}’ll be taken out of ${n === 1 ? 'its memory' : 'their memories'}. The words you wrote stay. You can put ${n === 1 ? 'it' : 'them'} back from Recently deleted in Settings for 30 days.`, 'Delete', true))) return;
    await deletePhotos([...albumPick]); albumPick = null; toast(`${n} photo${n === 1 ? '' : 's'} deleted`); drawPhotos();
  });
  q('.album').onclick = (e) => {
    const b = e.target.closest('[data-ph]'); if (!b) return;
    if (albumPick) { albumPick.has(b.dataset.ph) ? albumPick.delete(b.dataset.ph) : albumPick.add(b.dataset.ph); drawPhotos(); return; }
    photoViewer(items, items.findIndex(m => m.id === b.dataset.ph), { open: true, onDelete: () => drawPhotos() });
  };
}

// Full-screen photo: swipe or use the arrows to move between photos; delete or open its memory.
function photoViewer(items, index, opts = {}) {
  items = items.slice();
  const bg = document.createElement('div');
  bg.className = 'viewer'; bg.setAttribute('role', 'dialog'); bg.setAttribute('aria-modal', 'true'); bg.setAttribute('aria-label', 'Photo');
  document.body.appendChild(bg);
  const close = () => { bg.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); };
  document.addEventListener('keydown', onKey);
  const draw = async () => {
    const m = items[index];
    const e = S.entries.find(x => x.id === m.entryId);
    bg.innerHTML = `<div class="vtop"><button class="iconbtn" data-close aria-label="Close" style="color:#fff;font-size:26px">×</button><span class="small">${index + 1} of ${items.length}</span><span style="width:44px"></span></div>
      <div class="vimg"><img alt="Photo" id="vimg">${items.length > 1 ? `<button class="vnav" data-step="-1" aria-label="Previous photo">‹</button><button class="vnav r" data-step="1" aria-label="Next photo">›</button>` : ''}</div>
      <div class="vbot">${e ? `<span class="small" style="opacity:.8">${entryDateLong(e)}</span>${e.title ? `<span class="serif" style="font-size:19px;display:block">${esc(e.title)}</span>` : ''}` : ''}
        <div class="row" style="margin-top:12px">${opts.open && e ? `<button class="btn ghost" data-open style="color:#fff;border-color:rgba(255,255,255,.5)">Open memory</button>` : ''}<button class="btn" data-del style="background:#8A3B2E;border-color:#8A3B2E;color:#fff">Delete photo</button></div></div>`;
    bg.querySelector('#vimg').src = await mediaUrl(m);
  };
  const step = (d) => { if (items.length < 2) return; index = (index + d + items.length) % items.length; draw(); };
  bg.addEventListener('click', async (e) => {
    if (e.target.closest('[data-close]')) return close();
    const s = e.target.closest('[data-step]'); if (s) return step(+s.dataset.step);
    if (e.target.closest('[data-open]')) { const id = items[index].entryId; close(); go('#/write/' + id); return; }
    if (e.target.closest('[data-del]')) {
      if (!(await confirmSheet('Delete this photo?', 'It’ll be taken out of its memory. You can put it back from Recently deleted in Settings for 30 days.', 'Delete', true))) return;
      const m = items[index];
      if (opts.deleteOne) await opts.deleteOne(m); else await deletePhotos([m.id]);
      items.splice(index, 1);
      toast('Photo deleted');
      opts.onDelete && opts.onDelete(m);
      if (!items.length) return close();
      index = Math.min(index, items.length - 1); draw();
    }
  });
  let sx = null;
  bg.addEventListener('pointerdown', (e) => { if (e.target.closest('.vimg')) sx = e.clientX; });
  bg.addEventListener('pointerup', (e) => { if (sx === null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1); });
  draw();
  setTimeout(() => { const c = bg.querySelector('[data-close]'); c && c.focus(); }, 30);
}

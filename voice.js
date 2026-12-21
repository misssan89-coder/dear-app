// dear; — voice notes: who is speaking in each one, and a place to listen to them all.
'use strict';

const speakerName = (id) => id === 'me' ? (S.name ? `${S.name} (you)` : 'You') : id ? (personById(id)?.name || 'Someone') : 'Not set yet';
let voiceWho = ''; // '' = everyone

// Asks who is speaking in a voice note, and saves it.
function speakerSheet(m, done) {
  const cur = m.speakerId || '';
  sheet(`<h2>${H('Who is speaking?')}</h2>
    <p class="muted small" style="margin:4px 0 12px">Their voice notes gather together under their name, so you can listen to them all in one place.</p>
    <div class="chips" id="sp"><button class="chip" data-s="me" aria-pressed="${cur === 'me'}">${esc(S.name || 'Me')}</button>${S.people.map(p => `<button class="chip" data-s="${p.id}" aria-pressed="${cur === p.id}">${esc(p.name)}</button>`).join('')}<button class="chip" data-s="" aria-pressed="${!cur}">Not sure</button></div>
    ${S.people.length ? '' : '<p class="small muted">Add people in the People tab to choose them here.</p>'}
    <button class="btn ghost block" data-x style="margin-top:16px">Cancel</button>`,
  (el, close) => {
    el.querySelector('[data-x]').onclick = close;
    el.querySelector('#sp').onclick = async (e) => {
      const c = e.target.closest('[data-s]'); if (!c) return;
      const rec = await DB.get('media', m.id);
      if (rec) { rec.speakerId = c.dataset.s || null; await DB.put('media', rec); }
      m.speakerId = c.dataset.s || null;
      close(); done && done(m);
    };
  });
}

const fmtSecs = (s) => s ? `${Math.floor(s / 60)}:${pad(Math.round(s) % 60)}` : '';

// One shared player, so only one note plays at a time and "Play all" can go through a list.
const VP = { audio: null, id: null, queue: [], onchange: null, broken: new Set() };
const BROKEN_MSG = 'This voice note can’t be played on this phone. The recording may have been cut off. You can delete it.';
// Mark a recording that won't play, tell the person once, and go on to the next one in the queue.
function vpBroken(id) {
  if (!id) return;
  const first = !VP.broken.has(id); VP.broken.add(id);
  if (VP.id !== id) return; // already moved on (the error and the failed play() can both report it)
  if (first) toast('One voice note can’t be played, so it was skipped. It’s marked “Can’t play” in Journal → Voice.');
  const next = VP.queue.shift();
  if (next) vpStart(next); else { VP.id = null; VP.onchange && VP.onchange(); }
}
function vpPlay(m, queue) {
  if (!VP.audio) {
    VP.audio = new Audio();
    VP.audio.addEventListener('ended', () => { const next = VP.queue.shift(); if (next) vpStart(next); else { VP.id = null; VP.onchange && VP.onchange(); } });
    VP.audio.addEventListener('error', () => { if (VP.id && VP.audio.getAttribute('src')) vpBroken(VP.id); });
    VP.audio.addEventListener('timeupdate', () => VP.onchange && VP.onchange(true));
    VP.audio.addEventListener('loadedmetadata', async () => {
      const d = VP.audio.duration; if (!isFinite(d) || !VP.id) return;
      const rec = await DB.get('media', VP.id); if (rec && !rec.seconds) { rec.seconds = Math.round(d); await DB.put('media', rec); }
    });
  }
  if (VP.id === m.id && !VP.audio.paused) { VP.audio.pause(); VP.onchange && VP.onchange(); return; }
  if (VP.id === m.id && VP.audio.paused && VP.audio.currentTime > 0) { VP.audio.play(); VP.onchange && VP.onchange(); return; }
  VP.queue = queue || [];
  vpStart(m);
}
async function vpStart(m) {
  VP.id = m.id;
  if (!m.blob || !m.blob.size) { vpBroken(m.id); return; }
  VP.audio.src = await mediaUrl(m);
  try { await VP.audio.play(); } catch (err) { if (err && err.name === 'NotSupportedError') vpBroken(m.id); }
  VP.onchange && VP.onchange();
}
function vpStop() { if (VP.audio) { VP.audio.pause(); } VP.id = null; VP.queue = []; VP.onchange = null; }
window.addEventListener('hashchange', () => { if (!location.hash.startsWith('#/journal/voice')) vpStop(); });

async function drawVoices() {
  const body = $app.querySelector('#jbody');
  const byEntry = new Map(S.entries.map(e => [e.id, e]));
  const all = (await DB.all('media')).filter(m => m.kind === 'voice' && byEntry.has(m.entryId))
    .sort((a, b) => byEntry.get(b.entryId).date.localeCompare(byEntry.get(a.entryId).date) || (b.createdAt || '').localeCompare(a.createdAt || ''));
  if (!all.length) { body.innerHTML = `<div class="empty">${beaver('voice')}<span class="serif">No voice notes yet.</span>Tap Voice when you write a memory, or hand the phone to a child in Kids mode. Every recording gathers here.</div>`; return; }
  const keyOf = (m) => m.speakerId && (m.speakerId === 'me' || personById(m.speakerId)) ? m.speakerId : '';
  const groups = new Map();
  for (const m of all) { const k = keyOf(m); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(m); }
  const order = [...groups.keys()].sort((a, b) => (a === '' ? 1 : 0) - (b === '' ? 1 : 0) || (a === 'me' ? -1 : b === 'me' ? 1 : 0) || speakerName(a).localeCompare(speakerName(b)));
  const keyFor = (v) => v === '_none' ? '' : v; // the "Not set" group is '' inside, '_none' as a filter
  if (voiceWho && !groups.has(keyFor(voiceWho))) voiceWho = '';
  const shown = voiceWho ? [keyFor(voiceWho)] : order;
  const row = (m) => {
    const e = byEntry.get(m.entryId);
    const t = e.title || (e.body || '').split('\n')[0].slice(0, 60) || 'Voice note';
    return `<div class="vswipe" data-sw="${m.id}"><span class="vunder" aria-hidden="true">Delete</span><div class="vrow" data-v="${m.id}"><button class="vplay" data-play="${m.id}" aria-label="Play">${playIcon(false)}</button>
      <span style="flex:1;min-width:0"><span class="t">${esc(t)}</span><span class="d">${entryDateShort(e)}${m.seconds ? ' · ' + fmtSecs(m.seconds) : ''}${isBroken(m) ? ' · <b class="vbad">Can’t play</b>' : ''}</span><span class="vbar"><i></i></span></span>
      <span class="vmore"><button class="link small" data-who="${m.id}" style="font-size:12px;min-height:32px">${esc(m.speakerId ? 'Change' : 'Who?')}</button><button class="link small" data-go="#/write/${m.entryId}" style="font-size:12px;min-height:32px">Memory</button><button class="link small" data-vdel="${m.id}" style="font-size:12px;min-height:32px;color:#8A3B2E" aria-label="Delete this voice note">Delete</button></span></div></div>`;
  };
  body.innerHTML = `<p class="small muted" style="margin:12px 0 0">Swipe a voice note left, or tap Delete, to delete it.</p><div class="chips scrollx" id="vwho" style="margin-top:12px"><button class="chip" data-w="" aria-pressed="${!voiceWho}">Everyone · ${all.length}</button>${order.map(k => `<button class="chip" data-w="${k || '_none'}" aria-pressed="${voiceWho === (k || '_none')}">${esc(k === '' ? 'Not set' : (k === 'me' ? (S.name || 'Me') : speakerName(k)))} · ${groups.get(k).length}</button>`).join('')}</div>
    ${shown.map(k => `<section class="vgroup"><div class="row" style="margin:22px 0 8px"><span style="flex:1"><span class="serif" style="font-size:22px">${esc(speakerName(k))}</span><span class="small muted" style="display:block">${groups.get(k).length} voice note${groups.get(k).length === 1 ? '' : 's'}${k === '' ? ' · tap “Who?” to say who is speaking' : ''}</span></span>
      <button class="btn ghost" data-all="${k || '_none'}" style="flex:none;min-height:40px;padding:0 16px">${playIcon(false, 16)} Play all</button></div>
      ${groups.get(k).map(row).join('')}</section>`).join('')}`;
  const byId = new Map(all.map(m => [m.id, m]));
  const refresh = (timeOnly) => {
    body.querySelectorAll('.vrow').forEach(r => {
      const on = VP.id === r.dataset.v, playing = on && VP.audio && !VP.audio.paused;
      if (!timeOnly) { r.classList.toggle('on', on); const d = r.querySelector('.d'); if (VP.broken.has(r.dataset.v) && d && !d.querySelector('.vbad')) d.insertAdjacentHTML('beforeend', ' · <b class="vbad">Can’t play</b>'); const b = r.querySelector('.vplay'); b.innerHTML = playIcon(playing); b.setAttribute('aria-label', playing ? 'Pause' : 'Play'); }
      const bar = r.querySelector('.vbar i');
      bar.style.width = on && VP.audio && isFinite(VP.audio.duration) && VP.audio.duration ? (VP.audio.currentTime / VP.audio.duration * 100) + '%' : '0';
    });
  };
  VP.onchange = refresh; refresh();
  body.onclick = (e) => {
    const w = e.target.closest('[data-w]');
    if (w) { voiceWho = w.dataset.w; drawVoices(); return; }
    const p = e.target.closest('[data-play]'); if (p) { vpPlay(byId.get(p.dataset.play)); return; }
    const a = e.target.closest('[data-all]');
    if (a) { const list = groups.get(keyFor(a.dataset.all)).slice(); const first = list.shift(); VP.id = null; vpPlay(first, list); return; }
    const s = e.target.closest('[data-who]'); if (s) speakerSheet(byId.get(s.dataset.who), () => { load().then(drawVoices); });
    const dl = e.target.closest('[data-vdel]'); if (dl) deleteVoice(dl.dataset.vdel);
  };
  // Swipe a voice note left to delete it (after a check; it waits in Recently deleted for 30 days).
  swipeRows(body, '[data-sw]', (row, snapBack) => deleteVoice(row.dataset.sw, snapBack));
}
async function deleteVoice(id, snapBack) {
  if (!(await confirmSheet('Delete this voice note?', 'It will be taken out of its memory. The words you wrote stay. You can put it back from Recently deleted in Settings for 30 days.', 'Delete', true))) { snapBack && snapBack(); return; }
  if (VP.id === id) vpStop();
  await deletePhotos([id]); // removes any media, and a memory left with nothing in it
  toast('Voice note deleted'); drawVoices();
}

// Swipe-left on rows: past a third of the width it calls act(row, snapBack). Up and down still scroll.
function swipeRows(root, sel, act) {
  if (root.dataset.swipe === sel) return; // already listening on this element
  root.dataset.swipe = sel;
  let sw = null, just = 0;
  root.addEventListener('pointerdown', (e) => { const row = e.target.closest(sel); if (!row || e.target.closest('[data-play],[data-all]')) return; sw = { row, card: row.lastElementChild, x: e.clientX, y: e.clientY, dx: 0, on: false }; });
  root.addEventListener('pointermove', (e) => {
    if (!sw) return;
    const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
    if (!sw.on) { if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { sw = null; return; } if (Math.abs(dx) > 12) { sw.on = true; try { sw.row.setPointerCapture(e.pointerId); } catch (_) {} } else return; }
    sw.dx = Math.min(0, dx); sw.card.style.transition = 'none'; sw.card.style.transform = `translateX(${sw.dx}px)`;
    sw.row.classList.toggle('armed', sw.dx < -sw.row.offsetWidth * 0.3);
  });
  const end = () => {
    if (!sw) return; const s0 = sw; sw = null; if (!s0.on) return;
    just = Date.now();
    const back = () => { s0.card.style.transition = 'transform .2s ease'; s0.card.style.transform = ''; s0.row.classList.remove('armed'); };
    if (s0.dx < -s0.row.offsetWidth * 0.3) { s0.card.style.transition = 'transform .2s ease'; s0.card.style.transform = 'translateX(-40%)'; act(s0.row, back); }
    else back();
  };
  root.addEventListener('pointerup', end); root.addEventListener('pointercancel', end);
  root.addEventListener('click', (e) => { if (Date.now() - just < 350) { e.stopPropagation(); e.preventDefault(); } }, true);
}
function isBroken(m) { return !m.blob || !m.blob.size || VP.broken.has(m.id); }
function playIcon(playing, size = 20) {
  return playing ? `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>`
    : `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 001.5.9l10-6.5a1 1 0 000-1.7l-10-6.5A1 1 0 008 5.5z"/></svg>`;
}

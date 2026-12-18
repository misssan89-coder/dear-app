// dear; — Private: journal entries locked with their own password.
// The words are encrypted on the phone (AES-GCM, key made from the password with PBKDF2). The password is never stored,
// so nobody, dear; included, can open these entries without it.
'use strict';

const PV = { key: null, timer: null };
const PV_ITER = 310000;
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), c => c.charCodeAt(0));

async function pvKey(password, salt) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: PV_ITER, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function pvSeal(key, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(obj)));
  return { iv: b64(iv), data: b64(ct) };
}
async function pvOpen(key, rec) {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(rec.iv) }, key, unb64(rec.data));
  return JSON.parse(new TextDecoder().decode(pt));
}
function pvLock() { PV.key = null; clearTimeout(PV.timer); }
// Locks again after 5 minutes, or as soon as dear; goes to the background or you leave Private.
function pvTouch() { clearTimeout(PV.timer); PV.timer = setTimeout(() => { pvLock(); if (location.hash.startsWith('#/private')) renderPrivate(); }, 5 * 60 * 1000); }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') pvLock(); });
window.addEventListener('hashchange', () => { if (!location.hash.startsWith('#/private')) pvLock(); });

const pvAll = async () => (await DB.all('entries')).filter(e => e.kind === 'private').sort((a, b) => (b.date + (b.createdAt || '')).localeCompare(a.date + (a.createdAt || '')));

async function renderPrivate(arg) {
  const vault = await DB.getMeta('privateVault', null);
  const shell = (inner, back = 'Journal') => `<main class="screen pvscreen">${header('', { back })}${inner}</main>${tabs('journal')}`;
  if (!vault) {
    $app.innerHTML = shell(`<div class="empty" style="padding-top:20px">${beaver('letter', 80)}<span class="serif" style="font-size:26px">Private</span>Things only you should read. Choose a password to lock them.</div>
      <label class="field"><span>Password</span><input type="password" id="p1" autocomplete="new-password"></label>
      <label class="field"><span>Type it again</span><input type="password" id="p2" autocomplete="new-password"></label>
      <div class="note"><b>Write this password down somewhere safe.</b> It is never stored, so if you forget it, these entries can’t be opened by anyone, not even dear;. Use at least 6 characters.</div>
      <button class="btn block" id="set" style="margin-top:14px">Lock my private journal</button>`);
    $app.querySelector('#set').onclick = async () => {
      const a = $app.querySelector('#p1').value, b = $app.querySelector('#p2').value;
      if (a.length < 6) return toast('Use at least 6 characters.');
      if (a !== b) return toast('The two passwords don’t match.');
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const key = await pvKey(a, salt);
      const check = await pvSeal(key, { ok: 'dear;' });
      await DB.setMeta('privateVault', { v: 1, salt: b64(salt), iter: PV_ITER, check });
      PV.key = key; pvTouch(); toast('Private journal ready'); renderPrivate();
    };
    return;
  }
  if (!PV.key) {
    $app.innerHTML = shell(`<div class="empty" style="padding-top:20px">${beaver('letter', 80)}<span class="serif" style="font-size:26px">Private</span>Locked. Type your password to read.</div>
      <label class="field"><span>Password</span><input type="password" id="pw" autocomplete="current-password"></label>
      <p class="small" id="msg" style="color:#8A3B2E;min-height:20px;margin:0"></p>
      <button class="btn block" id="open">Unlock</button>`);
    const tryOpen = async () => {
      const btn = $app.querySelector('#open'); btn.disabled = true; btn.textContent = 'Checking…';
      try {
        const key = await pvKey($app.querySelector('#pw').value, unb64(vault.salt));
        const c = await pvOpen(key, vault.check); if (c.ok !== 'dear;') throw new Error();
        PV.key = key; pvTouch(); renderPrivate(arg);
      } catch (_) { $app.querySelector('#msg').textContent = 'That password isn’t right.'; btn.disabled = false; btn.textContent = 'Unlock'; }
    };
    $app.querySelector('#open').onclick = tryOpen;
    $app.querySelector('#pw').onkeydown = (e) => { if (e.key === 'Enter') tryOpen(); };
    setTimeout(() => $app.querySelector('#pw') && $app.querySelector('#pw').focus(), 50);
    return;
  }
  pvTouch();
  if (arg) return privateWriter(arg);
  const recs = await pvAll();
  const items = [];
  for (const r of recs) { try { items.push({ r, d: await pvOpen(PV.key, r) }); } catch (_) {} }
  $app.innerHTML = shell(`<div class="row" style="margin:14px 0 4px"><h1 style="flex:1">${H('Private')}</h1><button class="link small" id="lock" style="flex:none;font-size:14px">Lock</button></div>
    <p class="muted small" style="margin:0 0 12px">Only you can read these, with your password. They never appear in Lately, books, search or the calendar.</p>
    <button class="btn block" data-go="#/private/new">Write something private</button>
    <div style="margin-top:14px">${items.map(({ r, d }) => `<button class="entry" data-go="#/private/${r.id}"><span style="flex:1;min-width:0"><span class="d">🔒 ${fmtShort(r.date)}</span><span class="t">${esc(d.title || (d.body || '').split('\n')[0].slice(0, 60) || 'Untitled')}</span>${d.title && d.body ? `<span class="ex">${esc(d.body)}</span>` : ''}</span></button>`).join('') || `<div class="empty"><span class="serif">Nothing private yet.</span>What you write here stays locked.</div>`}</div>
    <button class="link small" id="chg" style="margin-top:18px;font-size:13px">Change the password</button>`);
  $app.querySelector('#lock').onclick = () => { pvLock(); go('#/journal'); };
  $app.querySelector('#chg').onclick = () => changePrivatePassword(vault);
}

async function privateWriter(id) {
  let rec = id === 'new' ? null : await DB.get('entries', id);
  if (id !== 'new' && (!rec || rec.kind !== 'private')) return go('#/private');
  const d = rec ? await pvOpen(PV.key, rec) : { title: '', body: '' };
  if (!rec) rec = { id: uid(), kind: 'private', date: today(), createdAt: new Date().toISOString() };
  $app.innerHTML = `<div class="writer"><main class="screen">
    <div class="top"><button class="back" id="done">${icon('back')}<span>Done</span></button><span class="saved" id="saved">🔒 Locked when saved</span></div>
    <div class="wmeta"><label>Date <input type="date" id="date" value="${rec.date}" max="${today()}"></label></div>
    <div class="serif greet">dear; me, privately,</div>
    <input class="title-in" id="title" placeholder="Title (optional)" value="${esc(d.title)}" aria-label="Title">
    <textarea class="body-in" id="body" placeholder="Only you will read this…" aria-label="Your private entry">${esc(d.body)}</textarea>
    ${id === 'new' ? '' : '<div style="margin-top:36px"><button class="btn danger block" id="del">Delete this private entry</button></div>'}
  </main></div>`;
  const q = (s) => $app.querySelector(s);
  let t, saved = id !== 'new';
  const save = async () => {
    if (!PV.key) return;
    const title = q('#title').value, body = q('#body').value;
    if (!saved && !title.trim() && !body.trim()) return;
    const sealed = await pvSeal(PV.key, { title, body });
    rec = { ...rec, ...sealed, date: q('#date').value || rec.date, updatedAt: new Date().toISOString() };
    await DB.put('entries', rec); saved = true; pvTouch();
    const s = q('#saved'); if (s) s.textContent = '🔒 Saved and locked';
  };
  const changed = () => { q('#saved').textContent = ''; clearTimeout(t); t = setTimeout(save, 600); };
  q('#title').oninput = changed; q('#body').oninput = changed; q('#date').onchange = changed;
  q('#done').onclick = async () => { clearTimeout(t); await save(); go('#/private'); };
  const del = q('#del');
  del && (del.onclick = async () => {
    if (!(await confirmSheet('Delete this private entry?', 'You can put it back from Recently deleted in Settings for 30 days.', 'Delete', true))) return;
    clearTimeout(t); await trashEntry(rec.id); toast('Moved to Recently deleted'); go('#/private');
  });
  if (id === 'new') setTimeout(() => q('#body').focus(), 50);
}

function changePrivatePassword(vault) {
  sheet(`<h2>${H('Change the Private password')}</h2>
    <label class="field"><span>Current password</span><input type="password" id="n0" autocomplete="current-password"></label>
    <label class="field"><span>New password</span><input type="password" id="n1" autocomplete="new-password"></label>
    <label class="field"><span>Type it again</span><input type="password" id="n2" autocomplete="new-password"></label>
    <p class="small muted">Every private entry is locked again with the new password. Write it down somewhere safe.</p>
    <div class="row"><button class="btn ghost" data-x>Cancel</button><button class="btn" data-ok>Change</button></div>`, (el, close) => {
    el.querySelector('[data-x]').onclick = close;
    el.querySelector('[data-ok]').onclick = async () => {
      const a = el.querySelector('#n1').value, b = el.querySelector('#n2').value;
      // The current password must open the vault first, so nobody holding an unlocked phone can change it.
      let oldKey;
      try { oldKey = await pvKey(el.querySelector('#n0').value, unb64(vault.salt)); const c = await pvOpen(oldKey, vault.check); if (c.ok !== 'dear;') throw 0; }
      catch (_) { return toast('The current password isn’t right.'); }
      if (a.length < 6) return toast('Use at least 6 characters.');
      if (a !== b) return toast('The two passwords don’t match.');
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const key = await pvKey(a, salt);
      const out = []; // open everything first, so a wrong step changes nothing
      for (const r of await pvAll()) out.push({ ...r, ...(await pvSeal(key, await pvOpen(oldKey, r))) });
      for (const r of out) await DB.put('entries', r);
      await DB.setMeta('privateVault', { v: 1, salt: b64(salt), iter: PV_ITER, check: await pvSeal(key, { ok: 'dear;' }) });
      close(); toast('Private password changed');
      if (location.hash.startsWith('#/private')) { PV.key = key; pvTouch(); renderPrivate(); } else pvLock();
    };
  });
}

// dear; — optional passcode for the whole app.
// It stops someone who picks up your phone from opening dear;. It is a door, not a safe: the memories on the phone
// aren't scrambled by it (Private journal entries are, with their own password). Only a salted hash of the code is kept.
'use strict';

const AL = { unlocked: false, hiddenAt: 0, fails: 0, waitUntil: 0 };
const AL_LEN = 6, AL_ITER = 200000, AL_AWAY = 60 * 1000;

async function alHash(code, saltB64) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: unb64(saltB64), iterations: AL_ITER, hash: 'SHA-256' }, base, 256);
  return b64(bits);
}
async function alSet(code) {
  const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
  const rec = { salt, hash: await alHash(code, salt) };
  await DB.setMeta('appLock', rec); S.appLock = rec; AL.unlocked = true;
}
async function alCheck(code) { return !!S.appLock && (await alHash(code, S.appLock.salt)) === S.appLock.hash; }
async function alOff() { await DB.setMeta('appLock', null); S.appLock = null; AL.unlocked = true; }

// A six-dot keypad. onCode(code) returns true to close, or a message to show and start again.
function keypad(title, sub, onCode, extra) {
  const wrap = document.createElement('div');
  wrap.className = 'applock';
  wrap.innerHTML = `<div class="al-in"><div class="al-mark">dear;</div><h2 class="al-t">${H(title)}</h2><p class="small muted al-s">${esc(sub)}</p>
    <div class="al-dots">${'<i></i>'.repeat(AL_LEN)}</div><p class="small al-msg" aria-live="polite"></p>
    <div class="al-pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-n="${n}">${n}</button>`).join('')}<span></span><button data-n="0">0</button><button data-del aria-label="Delete">⌫</button></div>
    ${extra || ''}</div>`;
  document.body.appendChild(wrap);
  let code = '', busy = false;
  const dots = () => wrap.querySelectorAll('.al-dots i').forEach((d, i) => d.classList.toggle('on', i < code.length));
  const msg = (t) => { wrap.querySelector('.al-msg').textContent = t || ''; };
  const press = async (k) => {
    if (busy) return;
    if (k === 'del') { code = code.slice(0, -1); return dots(); }
    if (code.length >= AL_LEN) return;
    code += k; dots();
    if (code.length < AL_LEN) return;
    busy = true;
    const r = await onCode(code);
    busy = false;
    if (r === true) { wrap.remove(); removeEventListener('keydown', kb); return; }
    code = ''; dots(); msg(r || '');
    wrap.querySelector('.al-dots').classList.remove('shake'); void wrap.offsetWidth; wrap.querySelector('.al-dots').classList.add('shake');
  };
  wrap.querySelector('.al-pad').onclick = (e) => { const b = e.target.closest('button'); if (b) press(b.dataset.del !== undefined ? 'del' : b.dataset.n); };
  const kb = (e) => { if (!document.body.contains(wrap)) return removeEventListener('keydown', kb); if (/^\d$/.test(e.key)) press(e.key); if (e.key === 'Backspace') press('del'); };
  addEventListener('keydown', kb);
  return { el: wrap, close: () => { wrap.remove(); removeEventListener('keydown', kb); } };
}

function showLock() {
  if (!S.appLock || AL.unlocked || document.querySelector('.applock')) return;
  const k = keypad('Welcome back', 'Enter your passcode', async (code) => {
    if (Date.now() < AL.waitUntil) return `Too many tries. Wait ${Math.ceil((AL.waitUntil - Date.now()) / 1000)} seconds.`;
    if (await alCheck(code)) { AL.unlocked = true; AL.fails = 0; return true; }
    AL.fails++;
    if (AL.fails >= 5) { AL.waitUntil = Date.now() + 30000 * (AL.fails - 4); return 'Too many tries. Wait a little, then try again.'; }
    return 'That’s not it. Try again.';
  }, `<button class="link small al-forgot">Forgot the passcode?</button>`);
  k.el.querySelector('.al-forgot').onclick = () => {
    const f = document.createElement('div');
    f.className = 'al-sheet';
    f.innerHTML = `<div class="al-card"><h2>${H('Forgot the passcode?')}</h2>
      <p class="muted">dear; doesn’t keep the passcode anywhere it can be read back, so it can’t be shown or reset.</p>
      <p class="muted">You can start again on this phone. That deletes everything here. If you have an export file, you can put it back afterwards from Settings → Restore from a backup.</p>
      <label class="field"><span>Type DELETE to start again</span><input id="alw" autocomplete="off" autocapitalize="characters"></label>
      <div class="row" style="margin-top:12px"><button class="btn ghost" data-x>Go back</button><button class="btn danger" data-w disabled>Start again</button></div></div>`;
    k.el.appendChild(f);
    const inp = f.querySelector('#alw'), w = f.querySelector('[data-w]');
    inp.oninput = () => { w.disabled = inp.value.trim().toUpperCase() !== 'DELETE'; };
    f.querySelector('[data-x]').onclick = () => f.remove();
    w.onclick = async () => { await DB.wipe(); location.hash = '#/welcome'; location.reload(); };
  };
}

// Settings: turn on, change or turn off.
function appLockSheet(change) {
  if (!S.appLock || change) {
    let first = '';
    const k = keypad('Choose a passcode', 'Six numbers. You’ll need it each time you open dear;.', async (code) => {
      if (!first) { first = code; k.el.querySelector('.al-s').textContent = 'Type it again'; return ''; }
      if (code !== first) { first = ''; k.el.querySelector('.al-s').textContent = 'Six numbers. You’ll need it each time you open dear;.'; return 'Those didn’t match. Start again.'; }
      await alSet(code); toast(change ? 'Passcode changed' : 'dear; is locked with your passcode'); renderSettings(); return true;
    }, `<button class="link small" data-cancel>Cancel</button>`);
    k.el.querySelector('[data-cancel]').onclick = k.close;
    return;
  }
  sheet(`<h2>${H('Passcode')}</h2><p class="muted">dear; asks for it when you open it, and again after a minute away.</p>
    <button class="btn block" data-c>Change the passcode</button><button class="btn ghost block" style="margin-top:10px" data-o>Turn the passcode off</button>`, (el, close) => {
    const ask = (then) => { close(); const k = keypad('Enter your passcode', 'Your current one', async (code) => (await alCheck(code)) ? (setTimeout(then, 0), true) : 'That’s not it. Try again.', `<button class="link small" data-cancel>Cancel</button>`); k.el.querySelector('[data-cancel]').onclick = k.close; };
    el.querySelector('[data-c]').onclick = () => ask(() => appLockSheet(true));
    el.querySelector('[data-o]').onclick = () => ask(async () => { await alOff(); toast('Passcode off'); renderSettings(); });
  });
}

document.addEventListener('visibilitychange', () => {
  if (!S || !S.appLock) return;
  if (document.visibilityState === 'hidden') AL.hiddenAt = Date.now();
  else if (AL.hiddenAt && Date.now() - AL.hiddenAt > AL_AWAY) { AL.unlocked = false; showLock(); }
});

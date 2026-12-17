// dear; — locked files. A handover file (and, if you choose, a backup) is encrypted with a code,
// so unzipping it on a computer shows nothing readable. AES-GCM, key made from the code with PBKDF2.
// The locked file is still a normal .zip (so iPhone and Android let you pick it), holding
// dear-locked.bin (salt + iv + encrypted backup) and a README.
'use strict';

const LOCK_ITER = 310000;
const LOCK_MAGIC = new TextEncoder().encode('DEARLCK1');
// No 0/O or 1/I/L, so a code read aloud or written by hand can't be mistaken.
const LOCK_ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function makeLockCode() {
  const r = crypto.getRandomValues(new Uint8Array(12));
  const c = [...r].map(x => LOCK_ABC[x % LOCK_ABC.length]).join('');
  return `${c.slice(0, 4)}-${c.slice(4, 8)}-${c.slice(8, 12)}`;
}
const normCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

async function lockKey(code, salt) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(normCode(code)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: LOCK_ITER, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

async function lockZip(zipBlob, code, readme) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await lockKey(code, salt);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, await zipBlob.arrayBuffer()));
  const bin = new Uint8Array(LOCK_MAGIC.length + 16 + 12 + ct.length);
  bin.set(LOCK_MAGIC, 0); bin.set(salt, 8); bin.set(iv, 24); bin.set(ct, 36);
  return Zip.create([{ name: 'dear-locked.bin', data: new Blob([bin]) }, { name: 'README.txt', data: readme }]);
}

async function unlockZipBytes(bin, code) {
  for (let i = 0; i < LOCK_MAGIC.length; i++) if (bin[i] !== LOCK_MAGIC[i]) throw new Error('This locked file is damaged.');
  const key = await lockKey(code, bin.slice(8, 24));
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bin.slice(24, 36) }, key, bin.slice(36));
  return new Blob([pt], { type: 'application/zip' });
}

// Asks for the code until it opens the file, or the person cancels (then null).
function askUnlockCode(bin) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (v) => { if (!done) { done = true; resolve(v); } };
    sheet(`<h2>${H('This file is locked')}</h2>
      <p class="muted">Type the code that came with it. It looks like ABCD-EFGH-JKMN.</p>
      <label class="field"><span>Code</span><input id="lkcode" autocapitalize="characters" autocomplete="off" spellcheck="false" style="text-transform:uppercase;letter-spacing:2px"></label>
      <p class="small" id="lkmsg" style="color:#8A3B2E;min-height:20px;margin:0"></p>
      <div class="row" style="margin-top:8px"><button class="btn ghost" data-x>Cancel</button><button class="btn" data-ok>Open</button></div>`, (el, close) => {
      const inp = el.querySelector('#lkcode'), ok = el.querySelector('[data-ok]');
      el.querySelector('[data-x]').onclick = () => { close(); finish(null); };
      el.closest('.sheet-bg').addEventListener('click', (e) => { if (e.target.classList.contains('sheet-bg')) finish(null); });
      const tryIt = async () => {
        ok.disabled = true; ok.textContent = 'Opening…';
        try { const blob = await unlockZipBytes(bin, inp.value); window.lastUnlockCode = inp.value.trim().toUpperCase(); close(); finish(blob); }
        catch (_) { el.querySelector('#lkmsg').textContent = 'That code doesn’t open this file.'; ok.disabled = false; ok.textContent = 'Open'; }
      };
      ok.onclick = tryIt;
      inp.onkeydown = (e) => { if (e.key === 'Enter') tryIt(); };
      setTimeout(() => inp.focus(), 50);
    });
  });
}

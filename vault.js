// dear; — the lock. Every memory, photo and voice note is encrypted on this
// phone with a key that only your passphrase (or your recovery code) can open.
// Uses the browser's built-in Web Crypto: AES-GCM 256 for data, PBKDF2-SHA256
// (600,000 rounds) to turn a passphrase into a key. No home-made cryptography.
const Vault = (() => {
  const ITER = 600000;
  const enc = new TextEncoder(), dec = new TextDecoder();
  let key = null;      // the data key, non-extractable, only in memory while unlocked
  let record = null;   // what is saved in meta: salts and the wrapped (locked) data key

  const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = (s) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const rand = (n) => crypto.getRandomValues(new Uint8Array(n));

  async function derive(secret, salt, iter) {
    const base = await crypto.subtle.importKey('raw', enc.encode(secret.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function wrap(raw, secret) {
    const salt = rand(16), iv = rand(12);
    const k = await derive(secret, salt, ITER);
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, raw));
    return { salt: b64(salt), iter: ITER, iv: b64(iv), ct: b64(ct) };
  }
  async function unwrap(w, secret) {
    const k = await derive(secret, unb64(w.salt), w.iter);
    try { return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(w.iv) }, k, unb64(w.ct))); }
    catch (_) { return null; }
  }
  const useKey = (raw) => crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);

  // Recovery code: 24 letters and numbers in groups of four (about 120 bits).
  // No 0/O or 1/I/L, so it is easy to copy by hand.
  const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  function newRecoveryCode() {
    const out = []; const r = rand(24);
    for (let i = 0; i < 24; i++) out.push(ALPHA[r[i] % ALPHA.length]);
    return out.join('').match(/.{4}/g).join('-');
  }
  const cleanCode = (c) => String(c).toUpperCase().replace(/[^A-Z0-9]/g, '').match(/.{1,4}/g)?.join('-') || '';

  // Turns a stored vault record + a passphrase or recovery code into a data key.
  async function open(rec, secret) {
    let raw = await unwrap(rec.pass, secret);
    if (!raw && rec.recovery) raw = await unwrap(rec.recovery, cleanCode(secret));
    if (!raw) return null;
    const k = await useKey(raw); raw.fill(0); return k;
  }

  // ---- bytes and JSON with a given key ----
  async function sealWith(k, bytes) {
    const iv = rand(12);
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, bytes));
    const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12); return out;
  }
  async function openWith(k, packed) {
    const u8 = packed instanceof Uint8Array ? packed : new Uint8Array(packed);
    return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u8.subarray(0, 12) }, k, u8.subarray(12)));
  }
  const sealJSONWith = async (k, obj) => b64(await sealWith(k, enc.encode(JSON.stringify(obj))));
  const openJSONWith = async (k, s) => JSON.parse(dec.decode(await openWith(k, unb64(s))));

  function need() { if (!key) throw new Error('dear; is locked'); return key; }

  return {
    get exists() { return !!record; },
    get unlocked() { return !!key; },
    get keyId() { return record && record.keyId; },
    get record() { return record; },
    setRecord(r) { record = r || null; },

    // First time: make a data key, lock it with the passphrase and a recovery code.
    async create(passphrase) {
      const raw = rand(32), code = newRecoveryCode();
      record = { v: 1, keyId: b64(rand(9)), createdAt: new Date().toISOString(), pass: await wrap(raw, passphrase), recovery: await wrap(raw, code) };
      key = await useKey(raw); raw.fill(0);
      return { record, code };
    },
    async unlock(secret) { const k = await open(record, secret); if (!k) return false; key = k; return true; },
    lock() { key = null; },

    // Needs the current passphrase or recovery code; returns the new record (and code, if renewed).
    async rekey(current, { passphrase, renewCode }) {
      let raw = await unwrap(record.pass, current);
      if (!raw) raw = await unwrap(record.recovery, cleanCode(current));
      if (!raw) return null;
      const next = { ...record };
      if (passphrase) next.pass = await wrap(raw, passphrase);
      let code = null;
      if (renewCode) { code = newRecoveryCode(); next.recovery = await wrap(raw, code); }
      raw.fill(0); record = next;
      return { record, code };
    },

    // Opens another vault record (a backup's) without touching this one.
    openOther: open,

    seal: (bytes) => sealWith(need(), bytes),
    open: (packed) => openWith(need(), packed),
    sealJSON: (obj) => sealJSONWith(need(), obj),
    openJSON: (s) => openJSONWith(need(), s),
    sealWith, openWith, sealJSONWith, openJSONWith,
    b64, unb64,
  };
})();

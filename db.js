// dear; — on-device storage (IndexedDB), encrypted. Nothing here ever leaves the phone.
const DB = (() => {
  const NAME = 'dear', VERSION = 1;
  const STORES = ['entries', 'media', 'books', 'people', 'meta'];
  let dbp = null;

  function open() {
    if (dbp) return dbp;
    dbp = new Promise((resolve, reject) => {
      const req = indexedDB.open(NAME, VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('entries')) {
          const s = db.createObjectStore('entries', { keyPath: 'id' });
          s.createIndex('date', 'date');
        }
        if (!db.objectStoreNames.contains('media')) {
          const s = db.createObjectStore('media', { keyPath: 'id' });
          s.createIndex('entryId', 'entryId');
        }
        if (!db.objectStoreNames.contains('books')) db.createObjectStore('books', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('people')) db.createObjectStore('people', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'key' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbp;
  }

  function p(req) {
    return new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); });
  }

  async function tx(store, mode, fn) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const t = db.transaction(store, mode);
      let out;
      Promise.resolve(fn(t.objectStore(store))).then(v => { out = v; });
      t.oncomplete = () => resolve(out);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    });
  }

  // Memories, books, people and photos are encrypted before they are saved
  // (see vault.js). Only the record id, and for media the entry it belongs to,
  // stay readable so the app can find things.
  const SEALED = new Set(['entries', 'books', 'people', 'media']);
  const SECRET_META = new Set(['name']);

  async function seal(store, val) {
    if (!SEALED.has(store)) return val;
    if (store !== 'media') return { id: val.id, enc: await Vault.sealJSON(val) };
    const { blob, ...meta } = val;
    const bytes = blob ? new Uint8Array(await blob.arrayBuffer()) : new Uint8Array(0);
    return { id: val.id, entryId: val.entryId, enc: await Vault.sealJSON(meta), data: new Blob([await Vault.seal(bytes)]) };
  }
  async function unseal(store, rec, opts = {}) {
    if (!rec || !SEALED.has(store) || !rec.enc) return rec; // not yet encrypted (older trial data)
    const val = await Vault.openJSON(rec.enc);
    if (store === 'media' && !opts.meta) val.blob = new Blob([await Vault.open(await rec.data.arrayBuffer())], { type: val.mime || '' });
    return val;
  }

  const api = {
    // opts.meta: for media, skip opening the photo or recording itself (fast counts and lists)
    async all(store, opts) { const rows = await tx(store, 'readonly', s => p(s.getAll())); return Promise.all(rows.map(r => unseal(store, r, opts))); },
    async get(store, id) { return unseal(store, await tx(store, 'readonly', s => p(s.get(id)))); },
    async put(store, val) { const rec = await seal(store, val); return tx(store, 'readwrite', s => p(s.put(rec))); },
    del: (store, id) => tx(store, 'readwrite', s => p(s.delete(id))),
    clear: (store) => tx(store, 'readwrite', s => p(s.clear())),
    async mediaFor(entryId) { const rows = await tx('media', 'readonly', s => p(s.index('entryId').getAll(entryId))); return Promise.all(rows.map(r => unseal('media', r))); },
    async getMeta(key, fallback) {
      const r = await tx('meta', 'readonly', s => p(s.get(key)));
      if (!r) return fallback;
      return r.enc ? (await Vault.openJSON(r.enc)).value : r.value;
    },
    async setMeta(key, value) {
      const rec = SECRET_META.has(key) && Vault.unlocked ? { key, enc: await Vault.sealJSON({ value }) } : { key, value };
      return tx('meta', 'readwrite', s => p(s.put(rec)));
    },
    // Encrypts anything saved before the lock existed. Returns how many records it locked.
    async sealOldRecords() {
      let n = 0;
      for (const store of SEALED) {
        const rows = await tx(store, 'readonly', s => p(s.getAll()));
        for (const r of rows) if (!r.enc) { await api.put(store, r); n++; }
      }
      for (const key of SECRET_META) {
        const r = await tx('meta', 'readonly', s => p(s.get(key)));
        if (r && !r.enc) await api.setMeta(key, r.value);
      }
      return n;
    },
    async wipe() { for (const s of STORES) await api.clear(s); },
    STORES,
  };
  return api;
})();

function uid() {
  return (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
}

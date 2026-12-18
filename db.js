// dear; — on-device storage (IndexedDB). Nothing here ever leaves the phone.
const DB = (() => {
  const NAME = 'dear', VERSION = 2;
  const STORES = ['entries', 'media', 'books', 'people', 'meta', 'trash'];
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
        if (!db.objectStoreNames.contains('trash')) db.createObjectStore('trash', { keyPath: 'id' }); // Recently deleted (trash.js)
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

  const api = {
    all: (store) => tx(store, 'readonly', s => p(s.getAll())),
    get: (store, id) => tx(store, 'readonly', s => p(s.get(id))),
    put: (store, val) => tx(store, 'readwrite', s => p(s.put(val))),
    del: (store, id) => tx(store, 'readwrite', s => p(s.delete(id))),
    clear: (store) => tx(store, 'readwrite', s => p(s.clear())),
    mediaFor: (entryId) => tx('media', 'readonly', s => p(s.index('entryId').getAll(entryId))),
    async getMeta(key, fallback) { const r = await api.get('meta', key); return r ? r.value : fallback; },
    setMeta: (key, value) => api.put('meta', { key, value }),
    async wipe() { for (const s of STORES) await api.clear(s); },
    STORES,
  };
  return api;
})();

function uid() {
  return (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
}

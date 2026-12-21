// Sending a memory or a chapter to someone, as a locked file that opens with a code.
// They open it in dear; (Settings → Open a file someone sent you) and it arrives as its own book, "from <name>".
// Later, when dear; has its online part, a private link that stops working after a set time can sit beside this.
'use strict';

async function sendLocked(entries, title, kindLabel) {
  entries = entries.filter(e => e && e.kind !== 'private' && !(e.kind === 'letter' && e.sealed));
  if (!entries.length) { toast('There’s nothing here to send yet.'); return; }
  const from = S.name || 'someone';
  const bookId = uid(), idMap = new Map(entries.map(e => [e.id, uid()]));
  const mediaId = new Map(); // old media id -> new, so photo places and scrapbook pages still point at the right pictures
  const media = (await DB.all('media')).filter(m => idMap.has(m.entryId)).map(m => { const id = uid(); mediaId.set(m.id, id); return { ...m, id, entryId: idMap.get(m.entryId), speakerId: null }; });
  const book = { id: bookId, name: title, color: '#E3DBCE', chapters: [], createdAt: new Date().toISOString(), sharedFrom: from };
  const clean = entries.map(e => {
    const out = { ...e, id: idMap.get(e.id), bookIds: [bookId], peopleIds: [], author: null, chapters: {}, fav: false, mood: null, toPersonId: null };
    delete out._mediaCount; delete out._photo; delete out._voice;
    if (e.photoPlaces) out.photoPlaces = Object.fromEntries(Object.entries(e.photoPlaces).map(([k, v]) => [mediaId.get(k) || k, v]));
    if (e.page) out.page = { ...e.page, renderId: mediaId.get(e.page.renderId) || null, items: (e.page.items || []).map(it => it.mediaId ? { ...it, mediaId: mediaId.get(it.mediaId) } : it) };
    return out;
  });
  const zip = await makeExportZip({ entries: clean, books: [book], people: [], media, name: from, meta: {} });
  const code = makeLockCode();
  const locked = await lockZip(zip, code, `dear; — ${title}, from ${from}\n\nThis file is locked. To open it, open dear; (https://misssan89-coder.github.io/dear-app/), go to Settings → Open a file someone sent you, choose this file and type the code you were given.\n`);
  const fname = `dear-${safeName(title).toLowerCase().replace(/\s+/g, '-')}-${today()}.zip`;
  sheet(`<h2>${H(`Your ${kindLabel} is ready to send`)}</h2>
    <p class="muted">It’s locked. Give them this code, or it won’t open.</p>
    <p class="serif" style="font-size:30px;text-align:center;letter-spacing:2px;margin:14px 0;user-select:all">${code}</p>
    <div class="note">Send the file and the code separately, for example the file by AirDrop, WhatsApp or email, and the code by text or in person. They open it in dear; under Settings → Open a file someone sent you.</div>
    <div class="row" style="margin-top:14px"><button class="btn ghost" data-x>Cancel</button><button class="btn" data-send>Send the file</button></div>`, (el, close) => {
    el.querySelector('[data-x]').onclick = close;
    el.querySelector('[data-send]').onclick = async () => { if (await shareOrDownload(locked, fname)) { close(); toast('Sent. Remember to give them the code.'); } };
  });
}

async function sendMemory(e) { await sendLocked([e], e.title || `A memory from ${entryDateShort(e)}`, 'memory'); }
async function sendChapter(b, chName) {
  const ch = bookLayout(b).chapters.find(c => c.name === chName); if (!ch) return;
  await sendLocked(ch.entries, chName, 'chapter');
}

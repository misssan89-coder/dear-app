// dear; — Recently deleted. Deleting a memory, photo, voice note or person moves it here for 30 days, so a slip of the thumb can be undone.
// Each record keeps everything needed to put it back: { id, kind: 'entry'|'media'|'person', deletedAt, label, entry?, person?, links?, media: [] }.
'use strict';

const TRASH_DAYS = 30;

const trashLabel = (e) => e.kind === 'private' ? 'A private entry' : ((e.title || '').trim() || (e.body || '').trim().split('\n')[0].slice(0, 60) || 'A memory');

// A whole memory, with its photos and voice notes.
async function trashEntry(id) {
  const e = await DB.get('entries', id); if (!e) return;
  const media = await DB.mediaFor(id);
  await DB.put('trash', { id: uid(), kind: 'entry', deletedAt: new Date().toISOString(), label: trashLabel(e), entry: e, media });
  for (const m of media) { await DB.del('media', m.id); if (urls.has(m.id)) { URL.revokeObjectURL(urls.get(m.id)); urls.delete(m.id); } }
  await DB.del('entries', id);
}

// Photos or voice notes taken out of their memory. One record per memory. If the memory is left with nothing in it, it goes into the same record.
async function trashMedia(ids, opts = {}) {
  const byEntry = new Map();
  for (const id of ids) {
    const m = await DB.get('media', id); if (!m) continue;
    if (!byEntry.has(m.entryId)) byEntry.set(m.entryId, []);
    byEntry.get(m.entryId).push(m);
  }
  for (const [eid, list] of byEntry) {
    for (const m of list) { await DB.del('media', m.id); if (urls.has(m.id)) { URL.revokeObjectURL(urls.get(m.id)); urls.delete(m.id); } }
    let entry = null;
    const e = !String(eid).startsWith('person:') && await DB.get('entries', eid);
    if (e && !opts.keepEntry && !(await DB.mediaFor(eid)).length && !(e.title || '').trim() && !(e.body || '').trim() && !e.mood) { entry = e; await DB.del('entries', eid); }
    const photos = list.filter(m => m.kind === 'photo').length, voices = list.length - photos;
    const what = [photos ? `${photos} photo${photos === 1 ? '' : 's'}` : '', voices ? `${voices} voice note${voices === 1 ? '' : 's'}` : ''].filter(Boolean).join(' and ');
    const from = String(eid).startsWith('person:') ? (personById(eid.slice(7)) || {}).name : e && trashLabel(e);
    await DB.put('trash', { id: uid(), kind: 'media', deletedAt: new Date().toISOString(), label: what + (from ? ` from “${from}”` : ''), entry, media: list });
  }
}

// A person, with the photos in their file, and the links to them (tags on memories, their book, children on the tree) so putting them back restores those too.
async function trashPerson(p) {
  const links = {
    entries: S.entries.filter(x => (x.peopleIds || []).includes(p.id)).map(x => x.id),
    books: S.books.filter(b => b.personId === p.id).map(b => b.id),
    children: S.people.filter(o => (o.parentIds || []).includes(p.id)).map(o => o.id),
  };
  const media = await DB.mediaFor(personFileKey(p.id));
  await DB.put('trash', { id: uid(), kind: 'person', deletedAt: new Date().toISOString(), label: p.name, person: { ...p }, links, media });
  for (const id of links.entries) { const e = await DB.get('entries', id); if (e) { e.peopleIds = (e.peopleIds || []).filter(x => x !== p.id); await DB.put('entries', e); } }
  for (const id of links.books) { const b = await DB.get('books', id); if (b) { b.personId = null; await DB.put('books', b); } }
  for (const id of links.children) { const o = await DB.get('people', id); if (o) { o.parentIds = (o.parentIds || []).filter(x => x !== p.id); await DB.put('people', o); } }
  for (const m of media) await DB.del('media', m.id);
  await DB.del('people', p.id);
}

async function restoreTrash(id) {
  const r = await DB.get('trash', id); if (!r) return;
  if (r.entry && !(await DB.get('entries', r.entry.id))) await DB.put('entries', r.entry);
  if (r.person) {
    await DB.put('people', r.person);
    const L = r.links || {};
    for (const eid of L.entries || []) { const e = await DB.get('entries', eid); if (e && !(e.peopleIds || []).includes(r.person.id)) { e.peopleIds = [...(e.peopleIds || []), r.person.id]; await DB.put('entries', e); } }
    for (const bid of L.books || []) { const b = await DB.get('books', bid); if (b && !b.personId) { b.personId = r.person.id; await DB.put('books', b); } }
    for (const cid of L.children || []) { const o = await DB.get('people', cid); if (o && !(o.parentIds || []).includes(r.person.id)) { o.parentIds = [...(o.parentIds || []), r.person.id]; await DB.put('people', o); } }
  }
  // A photo or voice note whose memory has since been deleted for good comes back in a new memory of its own, so it isn't lost.
  if (r.kind === 'media' && !r.entry) {
    const eid = r.media[0] && r.media[0].entryId;
    if (eid && !eid.startsWith('person:') && !(await DB.get('entries', eid))) { const e = newEntry(); e.id = eid; e.title = 'Brought back'; await DB.put('entries', e); }
  }
  for (const m of r.media || []) await DB.put('media', m);
  await DB.del('trash', id);
}

async function trashAll() {
  const all = await DB.all('trash'), cut = Date.now() - TRASH_DAYS * 86400000;
  for (const r of all) if (new Date(r.deletedAt).getTime() < cut) await DB.del('trash', r.id); // older than 30 days: gone for good
  return all.filter(r => new Date(r.deletedAt).getTime() >= cut).sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));
}
const daysLeft = (r) => Math.max(1, TRASH_DAYS - Math.floor((Date.now() - new Date(r.deletedAt).getTime()) / 86400000));

async function renderTrash() {
  const list = await trashAll();
  const urlsFor = async (r) => { const ph = (r.media || []).find(m => m.kind === 'photo'); return ph ? URL.createObjectURL(ph.blob) : ''; };
  const rows = await Promise.all(list.map(async (r) => {
    const img = await urlsFor(r);
    const kind = r.kind === 'person' ? 'Person' : r.kind === 'entry' ? 'Memory' : (r.media || []).some(m => m.kind === 'photo') ? 'Photos' : 'Voice';
    return `<div class="card trow" style="display:flex;gap:12px;align-items:center;margin:0 0 10px;padding:12px">
      ${img ? `<img src="${img}" alt="" style="width:52px;height:52px;object-fit:cover;border-radius:8px;flex:none">` : `<span class="tdot" aria-hidden="true">${r.kind === 'person' ? esc((r.label || '?')[0]) : r.kind === 'entry' ? '✎' : '♪'}</span>`}
      <span style="flex:1;min-width:0"><span class="small muted">${kind} · ${daysLeft(r)} day${daysLeft(r) === 1 ? '' : 's'} left</span><br><span style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r.label || '')}</span></span>
      <span style="display:flex;flex-direction:column;align-items:flex-end;gap:2px"><button class="link small" data-put="${r.id}">Put back</button><button class="link small" data-gone="${r.id}" style="color:#8A3B2E">Delete now</button></span>
    </div>`;
  }));
  $app.innerHTML = `<main class="screen">
    ${header('', { back: 'Settings' })}
    <h1 class="serif" style="font-size:30px;margin:14px 0 4px">${H('Recently deleted')}</h1>
    <p class="muted small" style="margin:0 0 16px">Memories, photos, voice notes and people you delete wait here for ${TRASH_DAYS} days, then go for good. Put anything back with one tap.</p>
    ${list.length ? rows.join('') + `<button class="btn ghost block" id="tempty" style="margin-top:10px">Delete all of these now</button>` : `<div class="empty">${beaver('read')}<span class="serif">Nothing here.</span>Anything you delete shows up here for ${TRASH_DAYS} days.</div>`}
  </main>${tabs('')}`;
  $app.querySelectorAll('[data-put]').forEach(b => b.onclick = async () => { await restoreTrash(b.dataset.put); await load(); toast('Put back'); renderTrash(); });
  $app.querySelectorAll('[data-gone]').forEach(b => b.onclick = async () => {
    if (!(await confirmSheet('Delete this for good?', 'It can’t be brought back after this.', 'Delete for good', true))) return;
    await DB.del('trash', b.dataset.gone); renderTrash();
  });
  const te = $app.querySelector('#tempty');
  te && (te.onclick = async () => {
    if (!(await confirmSheet('Delete all of these for good?', `${list.length} item${list.length === 1 ? '' : 's'} will be gone for good. This can’t be undone.`, 'Delete for good', true))) return;
    await DB.clear('trash'); renderTrash();
  });
}

// Two entries for the same person (added twice): everything that points at the extra one moves to the one you keep,
// gaps in the kept one are filled from the extra one, and the extra one goes to Recently deleted.
async function mergePeople(keepId, dupId) {
  const keep = await DB.get('people', keepId), dup = await DB.get('people', dupId);
  if (!keep || !dup || keepId === dupId) return;
  const swap = (arr) => [...new Set((arr || []).map(x => x === dupId ? keepId : x))];
  for (const k of ['relation', 'birthday', 'birthYear', 'deathYear', 'birthOrder', 'about', 'feel', 'story', 'birth', 'spouseId', 'color']) if (!keep[k] && dup[k]) keep[k] = dup[k];
  if (dup.isChild) keep.isChild = true;
  keep.parentIds = swap([...(keep.parentIds || []), ...(dup.parentIds || [])]).filter(x => x !== keepId);
  keep.exSpouseIds = swap([...(keep.exSpouseIds || []), ...(dup.exSpouseIds || [])]).filter(x => x !== keepId);
  if (keep.spouseId === dupId || keep.spouseId === keepId) keep.spouseId = null;
  // A husband or wife is never also a parent (that happens when a couple was added twice as their own parents).
  const notPartner = (o) => { o.parentIds = (o.parentIds || []).filter(x => x !== o.spouseId && !(o.exSpouseIds || []).includes(x)); };
  notPartner(keep);
  await DB.put('people', keep);
  for (const o of await DB.all('people')) {
    if (o.id === keepId || o.id === dupId) continue;
    const had = JSON.stringify([o.parentIds, o.spouseId, o.exSpouseIds]);
    o.parentIds = swap(o.parentIds).filter(x => x !== o.id);
    if (o.spouseId === dupId) o.spouseId = keepId;
    if (o.exSpouseIds) o.exSpouseIds = swap(o.exSpouseIds);
    notPartner(o);
    // Someone whose parent was the extra entry AND one of the kept person's parents isn't their child: that was the mix-up.
    if (JSON.stringify([o.parentIds, o.spouseId, o.exSpouseIds]) !== had) await DB.put('people', o);
  }
  for (const e of await DB.all('entries')) {
    let ch = false;
    if ((e.peopleIds || []).includes(dupId)) { e.peopleIds = swap(e.peopleIds); ch = true; }
    if (e.speakerId === dupId) { e.speakerId = keepId; ch = true; }
    if (ch) await DB.put('entries', e);
  }
  for (const b of await DB.all('books')) if (b.personId === dupId) { b.personId = keepId; await DB.put('books', b); }
  for (const m of await DB.all('media')) {
    let ch = false;
    if (m.entryId === personFileKey(dupId)) { m.entryId = personFileKey(keepId); ch = true; }
    if (m.speakerId === dupId) { m.speakerId = keepId; ch = true; }
    if (ch) await DB.put('media', m);
  }
  const dates = await DB.getMeta('dates', []); if (dates.some(d => d.personId === dupId)) await DB.setMeta('dates', dates.map(d => d.personId === dupId ? { ...d, personId: keepId } : d));
  const kq = await DB.getMeta('kidQs', []); if (kq.some(k => k.for === dupId)) await DB.setMeta('kidQs', kq.map(k => k.for === dupId ? { ...k, for: keepId } : k));
  await load(); // trashPerson looks at S for links; there are none left now
  await trashPerson(await DB.get('people', dupId));
}

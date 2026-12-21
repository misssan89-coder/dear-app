// dear; — putting memories you've already written into books, as chapters.
// A memory is never copied: it just gains a book (and a chapter in it), so changing it once changes it everywhere.
'use strict';

// Is this memory about this person? (They were ticked under "Who was there", it's in their own book, or they wrote it in Kids mode.)
function aboutPerson(e, pid) {
  const pb = S.books.find(b => b.personId === pid);
  return (e.peopleIds || []).includes(pid) || e.author === pid || !!(pb && (e.bookIds || []).includes(pb.id));
}

// The memories in a book, chapter by chapter. A chapter linked to a person gathers every memory about them by itself.
function bookLayout(b) {
  const links = b.chapterLinks || {}, skip = b.chapterSkip || {};
  const chapters = (b.chapters || []).map(name => ({ name, personId: links[name] && personById(links[name]) ? links[name] : null, entries: [] }));
  const rest = [], all = [];
  const list = [...S.entries].sort((a, c) => a.date.localeCompare(c.date) || (a.createdAt || '').localeCompare(c.createdAt || ''));
  for (const e of list) {
    const own = (e.bookIds || []).includes(b.id);
    const ch = own ? (e.chapters || {})[b.id] : null;
    let placed = false;
    for (const c of chapters) if ((own && ch === c.name) || (c.personId && aboutPerson(e, c.personId) && !(skip[c.name] || []).includes(e.id))) { c.entries.push(e); placed = true; }
    if (own && !placed) rest.push(e);
    if (own || placed) all.push(e);
  }
  return { chapters, rest, all };
}
const bookCount = (b) => bookLayout(b).all.length;

async function addToBook(ids, book, chapter) {
  let n = 0;
  for (const id of ids) {
    const e = S.entries.find(x => x.id === id); if (!e) continue;
    e.bookIds = e.bookIds || [];
    if (!e.bookIds.includes(book.id)) { e.bookIds.push(book.id); n++; }
    if (chapter) { e.chapters = e.chapters || {}; e.chapters[book.id] = chapter; }
    await saveEntry(e);
  }
  return n;
}
async function addChapter(book, name) {
  book.chapters = book.chapters || [];
  if (!book.chapters.includes(name)) book.chapters.push(name);
  await DB.put('books', book);
}
async function addPersonChapters(book, pids) {
  book.chapters = book.chapters || []; book.chapterLinks = book.chapterLinks || {};
  for (const pid of pids) {
    const p = personById(pid); if (!p) continue;
    let name = p.name;
    if (book.chapters.includes(name) && book.chapterLinks[name] !== pid) name = `${p.name}${p.relation ? ' (' + p.relation + ')' : ' (2)'}`;
    if (!book.chapters.includes(name)) book.chapters.push(name);
    book.chapterLinks[name] = pid;
  }
  await DB.put('books', book);
}

// A chapter chooser: no chapter, an existing one, or a new one typed in.
function chapterField(book, id = 'chq') {
  const chs = (book && book.chapters) || [];
  return `<label class="field"><span>Which chapter?</span><select id="${id}">
      <option value="">${chs.length ? 'No chapter' : 'No chapter yet'}</option>
      ${chs.map(c => `<option>${esc(c)}</option>`).join('')}
      <option value="__new">+ A new chapter…</option></select></label>
    <label class="field" id="${id}-newwrap" hidden><span>Name the new chapter</span><input id="${id}-new" placeholder="e.g. Summer 2026, Grandad’s stories" autocomplete="off"></label>`;
}
function bindChapterField(el, id = 'chq') {
  const s = el.querySelector('#' + id), w = el.querySelector(`#${id}-newwrap`);
  s.onchange = () => { w.hidden = s.value !== '__new'; if (!w.hidden) el.querySelector(`#${id}-new`).focus(); };
  return () => s.value === '__new' ? el.querySelector(`#${id}-new`).value.trim() : s.value;
}

const pickRow = (e, on, note) => {
  const title = e.title || unfmt(e.body || '').split('\n')[0].slice(0, 60) || (e._mediaCount ? 'A photo or voice note' : 'Untitled');
  return `<button class="pick" data-pk="${e.id}" aria-pressed="${on}" ${note ? 'disabled' : ''}><span class="tick" aria-hidden="true"></span><span style="flex:1;min-width:0"><span class="d">${entryDateShort(e)}${note ? ' · ' + note : ''}</span><span class="t">${e.fav ? '★ ' : ''}${esc(title)}</span></span></button>`;
};

// From inside a book: tick memories you've already written and put them in.
function memoriesPickerSheet(book) {
  const inBook = new Set(bookLayout(book).all.map(e => e.id));
  const chosen = new Set();
  let who = '', q = '';
  sheet(`<h2>${H('Add memories you’ve written')}</h2>
    <p class="muted small" style="margin:4px 0 0">Tick the ones that belong in <span class="serif" style="font-size:16px">dear; ${esc(book.name)}</span>. They stay in your journal and any other books too.</p>
    <input class="search" type="search" id="pq" placeholder="Search memories" aria-label="Search memories">
    ${S.people.length ? `<div class="chips scrollx" id="pw"><button class="chip" data-w="" aria-pressed="true">Everyone</button>${S.people.map(p => `<button class="chip" data-w="${p.id}" aria-pressed="false">${esc(p.name)}</button>`).join('')}</div>` : ''}
    <div class="row" style="margin:10px 0 4px"><span class="small muted" id="pn"></span><button class="link small" id="pall" style="flex:none;font-size:13px">Tick all shown</button></div>
    <div id="plist" class="picklist"></div>
    ${chapterField(book)}
    <div class="row" style="margin-top:8px"><button class="btn ghost" data-x>Cancel</button><button class="btn" data-ok disabled>Add</button></div>`,
  (el, close) => {
    const getCh = bindChapterField(el);
    const shown = () => S.entries.filter(e => (!who || aboutPerson(e, who)) && (!q || [e.title, e.body, entryDateLong(e)].join(' ').toLowerCase().includes(q)));
    const draw = () => {
      const list = shown();
      el.querySelector('#plist').innerHTML = list.map(e => pickRow(e, chosen.has(e.id) || inBook.has(e.id), inBook.has(e.id) ? 'already in this book' : '')).join('') || '<p class="muted small" style="text-align:center;padding:20px 0">No memories match.</p>';
      el.querySelector('#pn').textContent = `${chosen.size} ticked`;
      const ok = el.querySelector('[data-ok]'); ok.disabled = !chosen.size; ok.textContent = chosen.size ? `Add ${chosen.size}` : 'Add';
    };
    el.querySelector('#pq').oninput = (e) => { q = e.target.value.trim().toLowerCase(); draw(); };
    const pw = el.querySelector('#pw');
    pw && (pw.onclick = (e) => { const c = e.target.closest('[data-w]'); if (!c) return; who = c.dataset.w; pw.querySelectorAll('.chip').forEach(x => x.setAttribute('aria-pressed', x === c)); draw(); });
    el.querySelector('#plist').onclick = (e) => { const r = e.target.closest('[data-pk]'); if (!r || r.disabled) return; chosen.has(r.dataset.pk) ? chosen.delete(r.dataset.pk) : chosen.add(r.dataset.pk); draw(); };
    el.querySelector('#pall').onclick = () => { shown().forEach(e => { if (!inBook.has(e.id)) chosen.add(e.id); }); draw(); };
    el.querySelector('[data-x]').onclick = close;
    el.querySelector('[data-ok]').onclick = async () => {
      const ch = getCh();
      if (ch) await addChapter(book, ch);
      const n = await addToBook([...chosen], book, ch);
      close(); await load(); toast(`${n} memor${n === 1 ? 'y' : 'ies'} added${ch ? ' to “' + ch + '”' : ''}`); route();
    };
    draw();
  });
}

// From the journal: the ticked memories go into a book you choose (or a new one).
function toBookSheet(ids, done) {
  let bookId = S.books[0] ? S.books[0].id : '__new';
  sheet(`<h2>${H(`Put ${ids.length} memor${ids.length === 1 ? 'y' : 'ies'} in a book`)}</h2>
    <p class="small muted" style="margin:6px 0 0">Which book?</p>
    <div class="chips" id="tb" style="margin-top:8px">${S.books.map(b => `<button class="chip" data-b="${b.id}" aria-pressed="${b.id === bookId}"><span class="wm" style="font-size:10px">dear;</span> <span class="serif">${esc(b.name)}</span></button>`).join('')}<button class="chip" data-b="__new" aria-pressed="${bookId === '__new'}">+ New book</button></div>
    <label class="field" id="nbw" ${bookId === '__new' ? '' : 'hidden'}><span>dear; …</span><input id="nb" placeholder="e.g. our family, summers, Mia" autocomplete="off"></label>
    <div id="chw"></div>
    <div class="row" style="margin-top:8px"><button class="btn ghost" data-x>Cancel</button><button class="btn" data-ok>Put them in</button></div>`,
  (el, close) => {
    let getCh = () => '';
    const drawCh = () => { el.querySelector('#chw').innerHTML = chapterField(bookId === '__new' ? null : bookById(bookId)); getCh = bindChapterField(el); };
    drawCh();
    el.querySelector('#tb').onclick = (e) => { const c = e.target.closest('[data-b]'); if (!c) return; bookId = c.dataset.b; el.querySelectorAll('#tb .chip').forEach(x => x.setAttribute('aria-pressed', x === c)); el.querySelector('#nbw').hidden = bookId !== '__new'; drawCh(); };
    el.querySelector('[data-x]').onclick = close;
    el.querySelector('[data-ok]').onclick = async () => {
      let book = bookById(bookId);
      if (bookId === '__new') { const n = el.querySelector('#nb').value.trim(); if (!n) { el.querySelector('#nb').focus(); return; } book = await addBook(n); }
      const ch = getCh(); if (ch) await addChapter(book, ch);
      await addToBook(ids, book, ch);
      close(); await load(); toast(`Added to dear; ${book.name}${ch ? ', “' + ch + '”' : ''}`);
      done ? done(book) : route();
    };
  });
}

// People as chapters: each chosen person becomes a chapter that fills itself with every memory about them.
function peopleChaptersSheet(book, preset) {
  const linked = new Set(Object.values((book && book.chapterLinks) || {}));
  const chosen = new Set(preset || []);
  sheet(`<h2>${H('People as chapters')}</h2>
    <p class="muted small" style="margin:4px 0 12px">Each person you tick gets their own chapter. It gathers every memory about them, now and in future, so you don’t have to add them one by one.</p>
    ${S.people.length ? `<div class="row" style="margin-bottom:6px"><span class="small muted" id="cn"></span><button class="link small" id="call" style="flex:none;font-size:13px">Tick everyone</button></div>
    <div class="picklist" id="cl">${S.people.map(p => `<button class="pick" data-pk="${p.id}" aria-pressed="${linked.has(p.id) || chosen.has(p.id)}" ${linked.has(p.id) ? 'disabled' : ''}><span class="tick" aria-hidden="true"></span><span class="av serif" style="width:32px;height:32px;font-size:16px;background:${p.color || '#B5BDAC'}">${esc(p.name[0])}</span><span style="flex:1"><span class="t serif" style="font-size:18px">${esc(p.name)}</span><span class="d">${esc(p.relation || '')}${linked.has(p.id) ? (p.relation ? ' · ' : '') + 'already a chapter' : ''}</span></span></button>`).join('')}</div>` : '<p class="muted">Add people in the People tab first.</p>'}
    <div class="row" style="margin-top:16px"><button class="btn ghost" data-x>Cancel</button><button class="btn" data-ok ${S.people.length ? '' : 'disabled'}>Make chapters</button></div>`,
  (el, close) => {
    const count = () => { const c = el.querySelector('#cn'); if (c) c.textContent = `${chosen.size} ticked`; };
    count();
    const cl = el.querySelector('#cl');
    cl && (cl.onclick = (e) => { const r = e.target.closest('[data-pk]'); if (!r || r.disabled) return; const on = !chosen.has(r.dataset.pk); on ? chosen.add(r.dataset.pk) : chosen.delete(r.dataset.pk); r.setAttribute('aria-pressed', on); count(); });
    const ca = el.querySelector('#call');
    ca && (ca.onclick = () => { S.people.forEach(p => { if (!linked.has(p.id)) chosen.add(p.id); }); cl.querySelectorAll('.pick').forEach(r => r.setAttribute('aria-pressed', 'true')); count(); });
    el.querySelector('[data-x]').onclick = close;
    el.querySelector('[data-ok]').onclick = async () => {
      if (!chosen.size) { close(); return; }
      if (!book) book = S.books.find(x => x.name === 'our family' && !x.personId) || await addBook('our family', { color: '#B5BDAC' });
      await addPersonChapters(book, [...chosen]);
      close(); await load(); toast(`${chosen.size} chapter${chosen.size === 1 ? '' : 's'} added`); go('#/book/' + book.id);
    };
  });
}

// From a person's page: put them in a book as a chapter.
function personToBookSheet(p) {
  const has = (b) => Object.values(b.chapterLinks || {}).includes(p.id);
  const own = (b) => b.personId === p.id;
  const books = S.books.filter(b => !own(b));
  let bookId = (books.find(b => !has(b)) || {}).id || '__new';
  sheet(`<h2>${H(`${p.name} as a chapter`)}</h2>
    <p class="muted small" style="margin:4px 0 12px">The chapter gathers every memory about ${esc(p.name)}, including ones you write later.</p>
    <div class="chips" id="tb">${books.map(b => `<button class="chip" data-b="${b.id}" aria-pressed="${b.id === bookId}" ${has(b) ? 'disabled' : ''}><span class="wm" style="font-size:10px">dear;</span> <span class="serif">${esc(b.name)}</span>${has(b) ? ' ✓' : ''}</button>`).join('')}<button class="chip" data-b="__new" aria-pressed="${bookId === '__new'}">+ New book</button></div>
    <label class="field" id="nbw" ${bookId === '__new' ? '' : 'hidden'}><span>dear; …</span><input id="nb" value="our family" autocomplete="off"></label>
    <div class="row" style="margin-top:16px"><button class="btn ghost" data-x>Cancel</button><button class="btn" data-ok>Add chapter</button></div>`,
  (el, close) => {
    el.querySelector('#tb').onclick = (e) => { const c = e.target.closest('[data-b]'); if (!c || c.disabled) return; bookId = c.dataset.b; el.querySelectorAll('#tb .chip').forEach(x => x.setAttribute('aria-pressed', x === c)); el.querySelector('#nbw').hidden = bookId !== '__new'; };
    el.querySelector('[data-x]').onclick = close;
    el.querySelector('[data-ok]').onclick = async () => {
      let book = bookById(bookId);
      if (bookId === '__new') { const n = el.querySelector('#nb').value.trim(); if (!n) return; book = S.books.find(b => b.name.toLowerCase() === n.toLowerCase() && !b.personId) || await addBook(n); }
      await addPersonChapters(book, [p.id]);
      close(); await load(); toast(`${p.name} is now a chapter in dear; ${book.name}`); go('#/book/' + book.id);
    };
  });
}

// Plain-words help for books, with ideas you can tap to start.
function booksHelpSheet() {
  sheet(`<h2>${H('How books work')}</h2>
    <div class="help">
      <p><b>A memory can sit in several books.</b> A day at the beach with your son can be in his book and in “our family” at once. Change it once and it changes everywhere.</p>
      <p><b>Chapters keep a book in order.</b> Make them when you create a book, or later from Edit. Pick a ready-made set (a life story, a child’s book) to start quickly.</p>
      <p><b>Already written something?</b> You don’t need to start again. In a book, tap “Add memories you’ve written” and tick them. Or in Journal, tap Select, tick memories, then “Put in a book”.</p>
      <p><b>People can be chapters.</b> A family book can give everyone their own chapter. It fills itself with every memory about that person, now and later.</p>
      <p><b>Swipe a memory left</b> in a book to take it out of its chapter, or out of the book. It always stays in your journal.</p>
      <p><b>A whole year?</b> On the Books screen, tap “A year in one book”. Every memory from that year goes in, a chapter for each month.</p>
      <p><b>Preview</b> shows the book page by page. When it looks right, save it as a PDF to print or keep.</p>
    </div>
    <button class="btn block" data-x style="margin-top:8px">Got it</button>`, (el, close) => { el.querySelector('[data-x]').onclick = close; });
}

function bookIdeas() {
  return `<p class="lbl">Ideas for your books <button class="link small" data-help style="font-size:12px;min-height:28px;text-transform:none;letter-spacing:0;margin-left:6px">How books work</button></p>
    <div class="ideas" id="nbideas">${typeof newBookIdeas === 'function' ? newBookIdeas().map((x, i) => `<button class="idea" data-nb="${i}"><span class="serif">${esc(x.t)}</span><span>${esc(x.s)}</span></button>`).join('') : ''}
      <button class="idea" data-idea="family"><span class="serif">Our family</span><span>Everyone in People gets their own chapter</span></button>
      <button class="idea" data-idea="gather"><span class="serif">Gather what you’ve written</span><span>Tick memories in your journal and put them in a book</span></button>
      <button class="idea" data-idea="life"><span class="serif">My life story</span><span>A book with ten ready-made chapters</span></button>
      <button class="idea" data-idea="child"><span class="serif">A child’s book</span><span>From before they were born to what you hope for them</span></button>
    </div>`;
}
function bindBookIdeas(root) {
  root.querySelectorAll('[data-help]').forEach(b => b.onclick = booksHelpSheet);
  root.querySelectorAll('[data-idea]').forEach(b => b.onclick = async () => {
    const k = b.dataset.idea;
    if (k === 'family') {
      if (!S.people.length) { toast('Add people in the People tab first.'); return; }
      peopleChaptersSheet(S.books.find(x => x.name === 'our family' && !x.personId) || null, S.people.map(p => p.id));
    }
    if (k === 'gather') go('#/journal/select');
    if (k === 'life') bookSheet(null, 'My life story');
    if (k === 'child') bookSheet(null, 'A child’s book');
  });
}

// Roman numerals for chapter numbers, like a printed book's contents page.
function roman(n) {
  const t = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let s = ''; for (const [v, r] of t) while (n >= v) { s += r; n -= v; } return s;
}

// The contents page: every chapter numbered I, II, III…, with how many memories each holds.
function contentsHtml(L) {
  if (!L.chapters.length) return '';
  return `<div class="contents"><p class="lbl" style="margin:0 0 6px">Contents</p>
    ${L.chapters.map((c, i) => `<a class="crow" href="#ch-${i}" data-jump="${i}"><span class="cnum">${roman(i + 1)}</span><span class="cname">${esc(c.name)}</span><span class="cdots"></span><span class="ccount">${c.entries.length}</span></a>`).join('')}
    ${L.rest.length ? `<a class="crow" href="#ch-rest" data-jump="rest"><span class="cnum"></span><span class="cname muted">Not in a chapter yet</span><span class="cdots"></span><span class="ccount">${L.rest.length}</span></a>` : ''}</div>`;
}

// Move, rename, add or remove chapters. Memories follow their chapter when it's renamed.
function chaptersSheet(book) {
  let rows = (book.chapters || []).map(name => ({ name, orig: name }));
  sheet(`<h2>${H('Arrange chapters')}</h2>
    <p class="muted small" style="margin:4px 0 10px">Use the arrows to move a chapter. Tap a name to change it. “+ Add here” puts a new chapter in that spot.</p>
    <div id="chl"></div>
    <div class="row" style="margin-top:16px"><button class="btn ghost" data-x>Cancel</button><button class="btn" data-ok>Save</button></div>`,
  (el, close) => {
    const list = el.querySelector('#chl');
    const read = () => list.querySelectorAll('[data-name]').forEach(i => { rows[+i.dataset.name].name = i.value; });
    const draw = (focus) => {
      list.innerHTML = rows.map((r, i) => `<button class="addhere" data-ins="${i}">+ Add here</button>
        <div class="chedit"><span class="cnum">${roman(i + 1)}</span><input data-name="${i}" value="${esc(r.name)}" aria-label="Chapter ${roman(i + 1)} name" placeholder="Chapter name">
        <button class="iconbtn" data-up="${i}" aria-label="Move up" ${i ? '' : 'disabled'}>↑</button><button class="iconbtn" data-down="${i}" aria-label="Move down" ${i < rows.length - 1 ? '' : 'disabled'}>↓</button><button class="iconbtn" data-rm="${i}" aria-label="Remove chapter">×</button></div>`).join('') + `<button class="addhere" data-ins="${rows.length}">+ Add ${rows.length ? 'at the end' : 'a chapter'}</button>`;
      if (focus !== undefined) { const f = list.querySelector(`[data-name="${focus}"]`); f && f.focus(); }
    };
    list.onclick = (e) => {
      const t = e.target.closest('button'); if (!t) return;
      read();
      if (t.dataset.ins !== undefined) { const i = +t.dataset.ins; rows.splice(i, 0, { name: '', orig: null }); return draw(i); }
      if (t.dataset.up !== undefined) { const i = +t.dataset.up; [rows[i - 1], rows[i]] = [rows[i], rows[i - 1]]; return draw(); }
      if (t.dataset.down !== undefined) { const i = +t.dataset.down; [rows[i + 1], rows[i]] = [rows[i], rows[i + 1]]; return draw(); }
      if (t.dataset.rm !== undefined) { rows.splice(+t.dataset.rm, 1); return draw(); }
    };
    el.querySelector('[data-x]').onclick = close;
    el.querySelector('[data-ok]').onclick = async () => {
      read();
      const seen = new Set();
      const keep = rows.map(r => ({ ...r, name: r.name.trim() })).filter(r => r.name && !seen.has(r.name) && seen.add(r.name));
      const renamed = new Map(keep.filter(r => r.orig && r.orig !== r.name).map(r => [r.orig, r.name]));
      const removed = new Set((book.chapters || []).filter(c => !keep.some(r => r.orig === c)));
      // Memories move with a renamed chapter; a removed chapter's memories stay in the book, just without a chapter.
      for (const e of S.entries) {
        const c = (e.chapters || {})[book.id]; if (!c) continue;
        if (renamed.has(c)) { e.chapters[book.id] = renamed.get(c); await saveEntry(e); }
        else if (removed.has(c)) { delete e.chapters[book.id]; await saveEntry(e); }
      }
      const links = {};
      for (const r of keep) if (r.orig && book.chapterLinks && book.chapterLinks[r.orig]) links[r.name] = book.chapterLinks[r.orig];
      const skips = {};
      for (const r of keep) if (r.orig && book.chapterSkip && book.chapterSkip[r.orig]) skips[r.name] = book.chapterSkip[r.orig];
      book.chapters = keep.map(r => r.name); book.chapterLinks = links; book.chapterSkip = skips;
      await DB.put('books', book);
      close(); await load(); toast('Chapters saved'); route();
    };
    draw();
  });
}

// Letters that have been opened go into a book of their own: a letter to someone joins their book,
// a letter to future me joins the "future me" book (or "me" if there isn't one). Sealed letters stay out until their day.
function bookLetters(b) {
  const fm = S.books.find(x => !x.personId && x.name === 'future me') || S.books.find(x => !x.personId && x.name === 'me');
  return (S.letters || []).filter(l => l.sealed && isOpen(l) && (l.toPersonId ? b.personId === l.toPersonId : fm && fm.id === b.id))
    .sort((a, c) => (a.openOn || a.date).localeCompare(c.openOn || c.date));
}
// A letter set out like a real one: date at the top right, "Dear …," the letter, a sign-off and a signature.
async function letterPageHTML(b, l, bodyCls) {
  const voices = (await DB.mediaFor(l.id)).filter(m => m.kind === 'voice').length;
  const to = l.toPersonId ? (personById(l.toPersonId)?.name || 'you') : 'future me';
  const paras = (l.body || '').split(/\n\s*\n/).map(x => x.trim()).filter(Boolean);
  const sig = b.signature ? `<img class="lt-sig" src="${b.signature}" alt="Signature">` : `<p class="lt-name">${esc(S.name || '')}</p>`;
  return `<div class="letterpage">
    <p class="lt-date">${fmtLong(l.date)}</p>
    <p class="lt-dear">Dear ${esc(to)},</p>
    ${paras.map(p => `<p class="${bodyCls} lt-p">${esc(p)}</p>`).join('')}
    ${voices ? `<p class="lt-voice">A voice note ${voices > 1 ? `(${voices})` : ''} came with this letter. You can listen in dear;.</p>` : ''}
    <p class="lt-close">With love,</p>${sig}
    <p class="lt-foot">Sealed ${fmtShort(l.date)} · opened ${fmtShort((l.readAt || l.openOn).slice(0, 10))}</p>
  </div>`;
}

// The few words written about a person, set as an opening passage: on its own page in their book, or at the start of their chapter.
const PASSAGES = [['about', 'Who they are'], ['feel', 'How I feel about them'], ['story', 'Their story']];
const passKeys = (p) => p && p.isChild ? [['about', '']] : PASSAGES;
const hasPassages = (p) => !!(p && passKeys(p).some(([k]) => (p[k] || '').trim()));
const personPassages = (p, cls) => hasPassages(p) ? `<div class="aboutpage">${passKeys(p).filter(([k]) => (p[k] || '').trim()).map(([k, lab]) => `${lab ? `<p class="ab-h">${lab}</p>` : ''}${p[k].split(/\n\s*\n/).map(x => x.trim()).filter(Boolean).map(x => `<p class="${cls} ab-p">${esc(x)}</p>`).join('')}`).join('')}</div>` : '';
// The same words as pages laid out like any memory: a title, then the writing. The first one after a chapter opener gets the drop cap.
const personEntryPages = (p, cls, firstDrop) => !hasPassages(p) ? [] : passKeys(p).filter(([k]) => (p[k] || '').trim()).map(([k, lab], i) =>
  `<h3>${esc(lab || p.name)}</h3>${p[k].split(/\n\s*\n/).map(x => x.trim()).filter(Boolean).map((x, j) => `<div class="${cls}${firstDrop && i === 0 && j === 0 ? ' dropcap' : ''}">${esc(x)}</div>`).join('')}`);
// Photos kept in a person's file (not in any memory). Stored as media with entryId "person:<id>".
const personFileKey = (pid) => 'person:' + pid;
const personPhotos = async (p) => p ? (await DB.mediaFor(personFileKey(p.id))).filter(m => m.kind === 'photo').sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || '')) : [];
async function personPhotoPage(p, imgCls) {
  const ph = await personPhotos(p); if (!ph.length) return '';
  return `<h3>${esc(p.isChild ? p.name : 'Photos of ' + p.name)}</h3><div class="${imgCls}">${(await Promise.all(ph.map(async m => `<img src="${await mediaUrl(m)}" alt="">`))).join('')}</div>`;
}
const aboutHTML = (text, cls) => `<div class="aboutpage">${text.split(/\n\s*\n/).map(x => x.trim()).filter(Boolean).map(x => `<p class="${cls} ab-p">${esc(x)}</p>`).join('')}</div>`;

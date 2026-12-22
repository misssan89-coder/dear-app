// dear; — more for books: a page-by-page preview before printing, a whole year as one book,
// taking a memory out of a chapter, and ideas worked out from your own memories (on this phone, no AI).
'use strict';

// MONTHS (January…December) comes from app.js.
const SEASONS = [['Winter', [11, 0, 1]], ['Spring', [2, 3, 4]], ['Summer', [5, 6, 7]], ['Autumn', [8, 9, 10]]];

// ---------- a chapter: add one, take a memory out of one ----------
function newChapterSheet(book) {
  sheet(`<h2>${H('A new chapter')}</h2>
    <label class="field"><span>Chapter name</span><input id="ncn" maxlength="80" placeholder="e.g. Our first home"></label>
    <div class="chips" id="ncs" style="margin:0 0 6px">${chapterIdeasFor(book).slice(0, 6).map(n => `<button class="chip" data-n="${esc(n)}">${esc(n)}</button>`).join('')}</div>
    <div class="row" style="margin-top:14px"><button class="btn ghost" data-x>Cancel</button><button class="btn" data-ok>Add chapter</button></div>`, (el, close) => {
    el.querySelector('#ncs').onclick = (e) => { const c = e.target.closest('[data-n]'); if (c) el.querySelector('#ncn').value = c.dataset.n; };
    el.querySelector('[data-x]').onclick = close;
    el.querySelector('[data-ok]').onclick = async () => {
      const n = el.querySelector('#ncn').value.trim(); if (!n) return;
      if ((book.chapters || []).includes(n)) { toast('There’s already a chapter called that.'); return; }
      await addChapter(book, n); close(); await load(); toast(`Chapter ${roman(book.chapters.length)} added`); route();
    };
  });
}
// Out of its chapter (it stays in the book), or out of the book when it has no chapter. The memory itself is never deleted.
async function takeOut(book, entryId, chapterName) {
  const e = S.entries.find(x => x.id === entryId); if (!e) return;
  const links = book.chapterLinks || {};
  if (chapterName && links[chapterName]) {
    // A person chapter gathers memories by itself, so remember to leave this one out.
    book.chapterSkip = book.chapterSkip || {};
    const s = book.chapterSkip[chapterName] = book.chapterSkip[chapterName] || [];
    if (!s.includes(e.id)) s.push(e.id);
    await DB.put('books', book);
    return 'Taken out of this chapter. The memory is still in your journal.';
  }
  if (chapterName) {
    if (e.chapters) delete e.chapters[book.id];
    await saveEntry(e);
    return 'Moved to “Not in a chapter yet”. The memory is still in your journal.';
  }
  e.bookIds = (e.bookIds || []).filter(id => id !== book.id);
  if (e.chapters) delete e.chapters[book.id];
  await saveEntry(e);
  return 'Taken out of this book. The memory is still in your journal.';
}

// ---------- a whole year as one book ----------
// A year book holds writing and pictures. A memory that is only a voice note (a Kids question with a recorded answer, say) is left out, because on paper it would be a question with no answer.
const inYearBook = (e) => !!((e.body || '').trim() || e._photo || e.page);
function entryYears() {
  const c = {};
  for (const e of S.entries.filter(inYearBook)) { const y = (e.date || '').slice(0, 4); if (y) c[y] = (c[y] || 0) + 1; }
  return Object.entries(c).sort((a, b) => b[0].localeCompare(a[0]));
}
function yearBookSheet(year) {
  const years = entryYears();
  if (!years.length) { toast('Write a memory first, then you can gather a year into a book.'); return; }
  let y = String(year || years[0][0]), by = 'month';
  sheet(`<h2>${H('A year in one book')}</h2>
    <p class="muted small" style="margin:4px 0 10px">Every memory from the year goes into one book, in date order. You can move, rename, add or take out chapters and memories afterwards.</p>
    <p class="lbl" style="margin-top:6px">Which year?</p><div class="chips" id="yy">${years.map(([k, n]) => `<button class="chip" data-y="${k}" aria-pressed="${k === y}">${k} · ${n}</button>`).join('')}</div>
    <p class="lbl">Chapters</p><div class="chips" id="yb">
      <button class="chip" data-b="month" aria-pressed="true">A chapter for each month</button>
      <button class="chip" data-b="season" aria-pressed="false">A chapter for each season</button>
      <button class="chip" data-b="none" aria-pressed="false">No chapters</button></div>
    <label class="field" style="margin-top:12px"><span>dear; …</span><input id="yn" maxlength="60"></label>
    <p class="small muted" id="ysum" style="margin:0"></p>
    <div class="row" style="margin-top:16px"><button class="btn ghost" data-x>Cancel</button><button class="btn" data-ok>Make the book</button></div>`, (el, close) => {
    const nameIn = el.querySelector('#yn');
    const sum = () => {
      const list = S.entries.filter(e => e.date.startsWith(y) && inYearBook(e));
      const chs = yearChapters(list, by);
      const existing = S.books.find(b => b.name === nameIn.value.trim() && !b.personId);
      el.querySelector('#ysum').textContent = `${list.length} memor${list.length === 1 ? 'y' : 'ies'}${chs.length ? ` in ${chs.length} chapter${chs.length === 1 ? '' : 's'}` : ''}.${existing ? ' You already have this book, so they’ll be added to it.' : ''}`;
    };
    const setY = (k) => { const old = y; y = k; if (!nameIn.value || nameIn.value === old) nameIn.value = k; el.querySelectorAll('#yy .chip').forEach(x => x.setAttribute('aria-pressed', x.dataset.y === y)); sum(); };
    nameIn.value = y; nameIn.oninput = sum;
    el.querySelector('#yy').onclick = (e) => { const c = e.target.closest('[data-y]'); if (c) setY(c.dataset.y); };
    el.querySelector('#yb').onclick = (e) => { const c = e.target.closest('[data-b]'); if (!c) return; by = c.dataset.b; el.querySelectorAll('#yb .chip').forEach(x => x.setAttribute('aria-pressed', x === c)); sum(); };
    sum();
    el.querySelector('[data-x]').onclick = close;
    el.querySelector('[data-ok]').onclick = async () => {
      const name = nameIn.value.trim() || y;
      const list = S.entries.filter(e => e.date.startsWith(y) && inYearBook(e));
      const book = S.books.find(b => b.name === name && !b.personId) || await addBook(name);
      const chs = yearChapters(list, by);
      for (const c of chs) if (!(book.chapters || []).includes(c)) { book.chapters = book.chapters || []; book.chapters.push(c); }
      if (!book.dates) book.dates = 'date'; // a year book reads best with its dates
      await DB.put('books', book);
      for (const e of list) {
        e.bookIds = e.bookIds || []; if (!e.bookIds.includes(book.id)) e.bookIds.push(book.id);
        const c = chapterForDate(e.date, by);
        if (c && !(e.chapters || {})[book.id]) { e.chapters = e.chapters || {}; e.chapters[book.id] = c; }
        await saveEntry(e);
      }
      close(); await load(); toast(`${list.length} memories are in dear; ${name}`); go('#/book/' + book.id);
    };
  });
}
function chapterForDate(date, by) {
  const m = +date.slice(5, 7) - 1;
  if (by === 'month') return MONTHS[m];
  if (by === 'season') return SEASONS.find(s => s[1].includes(m))[0];
  return null;
}
function yearChapters(list, by) {
  if (by === 'none') return [];
  const have = new Set(list.map(e => chapterForDate(e.date, by)));
  return (by === 'month' ? MONTHS : SEASONS.map(s => s[0])).filter(c => have.has(c));
}

// ---------- ideas, worked out from your own memories ----------
const CHAPTER_PROMPTS = [
  [/child|born|baby|little/i, ['The day you were born', 'Your first word', 'What you were like at three']],
  [/school|learn/i, ['Your first day at school', 'A teacher who mattered', 'Something you made at school']],
  [/home|house/i, ['The first night in the new house', 'The room everyone ends up in', 'What our home sounds like']],
  [/holiday|trip|travel|summer|away/i, ['The best day of the trip', 'Something that went wrong (and was funny later)', 'What we ate']],
  [/love|us|meet|wedding|partner/i, ['How we met', 'Our first proper date', 'A small thing you do that I love']],
  [/root|family|grand|parent/i, ['A recipe that came down the family', 'A story Grandma always told', 'Where our family comes from']],
  [/hope|future|wish|dream/i, ['What I hope you keep', 'A wish for your twenties', 'Something I want you to know']],
  [/winter|christmas|december/i, ['How we spent Christmas', 'The coldest day', 'Our winter tradition']],
  [/spring|easter/i, ['The first warm day', 'What grew in the garden', 'An Easter memory']],
  [/autumn|october|halloween/i, ['Our Halloween costumes', 'A walk in the leaves', 'Back to school']],
];
function chapterIdeasFor(book) {
  const have = new Set(book ? book.chapters || [] : []);
  const out = [];
  const person = book && book.personId ? personById(book.personId) : null;
  if (person) out.push('Before you were born', 'Your first year', 'Things you used to say', 'What you love right now', 'What I hope for you');
  else if (book && /^\d{4}$/.test(book.name)) out.push('Firsts this year', 'Best days', 'Hard days', 'What I want to remember');
  else out.push('How it started', 'Firsts', 'Ordinary days', 'Big days', 'Funny moments', 'What I want you to know');
  // People who come up a lot in this book's memories could have a chapter of their own.
  if (book) {
    const L = bookLayout(book), cnt = {};
    for (const e of L.all) for (const pid of e.peopleIds || []) cnt[pid] = (cnt[pid] || 0) + 1;
    Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 3).forEach(([pid]) => { const p = personById(pid); if (p && (!person || p.id !== person.id)) out.push(`With ${p.name}`); });
  }
  return [...new Set(out)].filter(n => !have.has(n));
}
// Things to write next for one book: empty chapters get a starter question, chapters with few memories a nudge.
function writeIdeasFor(book) {
  const L = bookLayout(book), out = [];
  for (const c of L.chapters) {
    if (c.entries.length > 2) continue;
    const hit = CHAPTER_PROMPTS.find(([re]) => re.test(c.name));
    const q = hit ? hit[1][c.entries.length % hit[1].length] : (c.entries.length ? `One more memory for “${c.name}”` : `Start “${c.name}” with one small moment`);
    out.push({ chapter: c.name, q, empty: !c.entries.length, personId: c.personId });
  }
  if (!L.chapters.length && L.all.length >= 6) out.push({ split: true, q: `${L.all.length} memories and no chapters yet. Split them by year or by month?` });
  if (L.rest.length && L.chapters.length) out.push({ rest: true, q: `${L.rest.length} memor${L.rest.length === 1 ? 'y isn’t' : 'ies aren’t'} in a chapter yet.` });
  return out.slice(0, 5);
}
// Ideas for new books on the Books screen.
function newBookIdeas() {
  const out = [], names = new Set(S.books.map(b => b.name));
  for (const [y, n] of entryYears().slice(0, 3)) if (n >= 3 && !names.has(y)) out.push({ k: 'year', y, t: `${y} in one book`, s: `${n} memories, a chapter for each month` });
  const cnt = {};
  for (const e of S.entries) for (const pid of e.peopleIds || []) cnt[pid] = (cnt[pid] || 0) + 1;
  for (const [pid, n] of Object.entries(cnt).sort((a, b) => b[1] - a[1])) {
    const p = personById(pid); if (!p || S.books.some(b => b.personId === pid) || n < 3) continue;
    out.push({ k: 'person', pid, t: `A book about ${p.name}`, s: `${n} memories already mention ${p.name}` }); if (out.length >= 4) break;
  }
  const firsts = S.entries.filter(e => /\bfirst\b/i.test(`${e.title} ${e.body}`));
  if (firsts.length >= 2 && !names.has('firsts')) out.push({ k: 'firsts', t: 'A book of firsts', s: `${firsts.length} memories talk about a first` });
  const photos = S.entries.filter(e => e._photo);
  if (photos.length >= 6 && !names.has('in pictures')) out.push({ k: 'photos', t: 'In pictures', s: `${photos.length} memories with photos` });
  return out.slice(0, 4);
}
function bookIdeasCard(book) {
  const w = writeIdeasFor(book), c = chapterIdeasFor(book).slice(0, 4);
  if (!w.length && !c.length) return '';
  return `<details class="bideas"${book.chapters && book.chapters.length ? '' : ' open'}><summary><span class="serif">Ideas for this book</span><span class="small muted">From your own memories. Worked out on this phone.</span></summary>
    ${w.map((x, i) => `<button class="bidea" data-wi="${i}"><span>${esc(x.q)}</span><span class="small muted">${x.chapter ? `Chapter: ${esc(x.chapter)} · Write` : x.split ? 'Make chapters' : 'Show them'}</span></button>`).join('')}
    ${c.length ? `<p class="small muted" style="margin:10px 0 6px">Chapters you could add</p><div class="chips">${c.map(n => `<button class="chip" data-ci="${esc(n)}">+ ${esc(n)}</button>`).join('')}</div>` : ''}
  </details>`;
}
function bindBookIdeasCard(root, book) {
  const box = root.querySelector('.bideas'); if (!box) return;
  const w = writeIdeasFor(book);
  box.onclick = async (e) => {
    const wi = e.target.closest('[data-wi]');
    if (wi) {
      const x = w[+wi.dataset.wi];
      if (x.split) return splitBookSheet(book);
      if (x.rest) { const t = document.getElementById('ch-rest'); t && t.scrollIntoView({ behavior: 'smooth' }); return; }
      return go(`#/write/new?book=${book.id}&chapter=${encodeURIComponent(x.chapter)}&prompt=${encodeURIComponent(x.q)}${x.personId ? '&person=' + x.personId : ''}`);
    }
    const ci = e.target.closest('[data-ci]');
    if (ci) { await addChapter(book, ci.dataset.ci); await load(); toast(`Chapter “${ci.dataset.ci}” added`); route(); }
  };
}
// A book without chapters: put its memories into chapters by year or by month.
function splitBookSheet(book) {
  sheet(`<h2>${H('Make chapters')}</h2><p class="muted small">Memories that already have a chapter stay where they are.</p>
    <div class="row" style="flex-direction:column;align-items:stretch;gap:8px;margin-top:10px"><button class="btn ghost" data-by="year">A chapter for each year</button><button class="btn ghost" data-by="month">A chapter for each month</button><button class="btn ghost" data-by="season">A chapter for each season</button></div>
    <button class="link" data-x style="margin-top:10px">Cancel</button>`, (el, close) => {
    el.querySelector('[data-x]').onclick = close;
    el.querySelectorAll('[data-by]').forEach(b => b.onclick = async () => {
      const by = b.dataset.by, L = bookLayout(book);
      const ch = (e) => by === 'year' ? e.date.slice(0, 4) : by === 'month' ? `${MONTHS[+e.date.slice(5, 7) - 1]} ${e.date.slice(0, 4)}` : `${chapterForDate(e.date, 'season')} ${e.date.slice(0, 4)}`;
      for (const e of L.rest) { const c = ch(e); if (!(book.chapters || []).includes(c)) { book.chapters = book.chapters || []; book.chapters.push(c); } e.chapters = e.chapters || {}; e.chapters[book.id] = c; await saveEntry(e); }
      await DB.put('books', book); close(); await load(); toast('Chapters made. Arrange them any way you like.'); route();
    });
  });
}
function bindNewBookIdeas(root) {
  const box = root.querySelector('#nbideas'); if (!box) return;
  const list = newBookIdeas();
  box.onclick = async (e) => {
    const b = e.target.closest('[data-nb]'); if (!b) return;
    const x = list[+b.dataset.nb];
    if (x.k === 'year') return yearBookSheet(x.y);
    if (x.k === 'person') { const p = personById(x.pid); const book = await addBook(p.name, { personId: p.id }); await addToBook(S.entries.filter(en => (en.peopleIds || []).includes(p.id)).map(en => en.id), book); await load(); toast(`dear; ${p.name} is ready`); return go('#/book/' + book.id); }
    const pick = x.k === 'firsts' ? S.entries.filter(en => /\bfirst\b/i.test(`${en.title} ${en.body}`)) : S.entries.filter(en => en._photo);
    const book = await addBook(x.k === 'firsts' ? 'firsts' : 'in pictures');
    await addToBook(pick.map(en => en.id), book); await load(); toast(`${pick.length} memories are in dear; ${book.name}`); go('#/book/' + book.id);
  };
}
function newBookIdeasHtml() {
  const list = newBookIdeas(); if (!list.length) return '';
  return `<p class="lbl">Ideas from your memories</p><p class="small muted" style="margin:-4px 0 8px">Worked out on this phone from what you’ve written. Nothing is sent anywhere.</p>
    <div class="ideas" id="nbideas">${list.map((x, i) => `<button class="idea" data-nb="${i}"><span class="serif">${esc(x.t)}</span><span>${esc(x.s)}</span></button>`).join('')}</div>`;
}

// ---------- dates on book pages: off, the date, or the date and time ----------
// Story books read like a book without them; a year book is easier to follow with them.
function bookDates(b) { return b.dates || (/^(19|20)\d\d$/.test((b.name || '').trim()) ? 'date' : 'none'); }
function pageDate(b, e) {
  const m = bookDates(b); if (m === 'none') return '';
  if (e.approx) return `<p class="pdate">${esc(approxText(e, true))}</p>`;
  let s = fmtLong(e.date);
  if (m === 'datetime' && e.createdAt) s += ' · ' + new Date(e.createdAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return `<p class="pdate">${s}</p>`;
}
const HEAD_OPTS = [['classic', 'Classic'], ['times', 'Times'], ['dear', 'dear; italic']];
// One quiet line on the book page saying how the book looks; the settings themselves live in Preview.
const bookLookLine = (b) => [(HEAD_OPTS.find(o => o[0] === (b.headFont || 'classic')) || [, 'Classic'])[1] + ' headings', (PAPER_OPTS.find(o => o[0] === (b.paper || 'plain')) || [, 'Plain'])[1] + ' paper'].join(' · ');
const bookFontClass = (b) => `bookfont hf-${b.headFont || 'classic'} paper-${b.paper || 'plain'}`;
// The paper a book is printed on. Plain: white, photos as they are. Heritage: warm parchment, photos in cream mounts laid out like an old album,
// people in an oval portrait. Modern: a white album with photos as instant prints, slightly tilted.
const PAPER_OPTS = [['plain', 'Plain'], ['modern', 'Modern'], ['heritage', 'Heritage']];
const isHeritage = (b) => b.paper === 'heritage';
const portraitCls = (b, base) => b.paper === 'heritage' ? base + 'oval' : b.paper === 'modern' ? base + 'snap' : '';
const paperChips = (b) => `<div class="chips" id="bpaper" role="group" aria-label="Paper">${PAPER_OPTS.map(([k, t]) => `<button class="chip" data-pp="${k}" aria-pressed="${(b.paper || 'plain') === k}">${t}</button>`).join('')}</div>`;
function bindPaperChips(b, after) {
  const box = $app.querySelector('#bpaper'); if (!box) return;
  box.onclick = async (ev) => { const c = ev.target.closest('[data-pp]'); if (!c) return; b.paper = c.dataset.pp; await DB.put('books', b); after(); };
}
// A person's picture (the first photo in their file) on their chapter opener: an oval portrait on Heritage, an instant print on Modern.
async function personOval(p, cls) { const ph = await personPhotos(p); return ph.length ? `<img class="${cls}" src="${await mediaUrl(ph[0])}" alt="">` : ''; }
const headChips = (b) => `<div class="chips" id="bhead" role="group" aria-label="Heading style">${HEAD_OPTS.map(([k, t]) => `<button class="chip" data-hf="${k}" aria-pressed="${(b.headFont || 'classic') === k}" style="${k === 'classic' ? "font-family:'EB Garamond',serif;font-size:17px" : k === 'times' ? 'font-family:Tinos,serif;font-size:16px' : "font-family:'Instrument Serif',serif;font-style:italic;font-size:17px"}">${t}</button>`).join('')}</div>`;
function bindHeadChips(b, after) {
  const box = $app.querySelector('#bhead'); if (!box) return;
  box.onclick = async (ev) => { const c = ev.target.closest('[data-hf]'); if (!c) return; b.headFont = c.dataset.hf; await DB.put('books', b); after(); };
}
// The title page: a cover photo, the title, a subtitle and the author; then a dedication page if there is one.
// Stored on the book (subtitle, author, dedication); the cover photo is a media record with entryId "book:<id>".
const bookCoverKey = (b) => 'book:' + b.id;
async function bookCoverPhoto(b) { const m = (await DB.mediaFor(bookCoverKey(b))).filter(x => x.kind === 'photo').sort((a, c) => (c.createdAt || '').localeCompare(a.createdAt || ''))[0]; return m ? await mediaUrl(m) : ''; }
async function titlePageHTML(b, list, big) {
  const img = await bookCoverPhoto(b);
  // The dates the book covers, earliest to latest whatever the chapter order. Different years show just the years;
  // the same year shows the two dates, or only the year when either end is an approximate date.
  const byDate = list.filter(e => e.date).slice().sort((x, y) => x.date.localeCompare(y.date)), lo = byDate[0], hi = byDate[byDate.length - 1];
  const yr = (e) => e.date.slice(0, 4);
  const span = !lo ? '' : yr(lo) !== yr(hi) ? `${yr(lo)} to ${yr(hi)}` : (lo.approx && lo.approx !== 'day') || (hi.approx && hi.approx !== 'day') ? yr(lo) : lo.date === hi.date ? entryDateShort(lo) : `${entryDateShort(lo)} to ${entryDateShort(hi)}`;
  const countTxt = b.showCount === false ? '' : `${list.length} memor${list.length === 1 ? 'y' : 'ies'}`;
  return `${img ? `<img class="tcover" src="${img}" alt="">` : '<div class="wm" style="font-size:14px">dear;</div>'}<div class="serif ttitle" style="font-size:${big ? 54 : 40}px;line-height:1.1">${esc(b.name)}</div>${b.subtitle ? `<p class="tsub">${esc(b.subtitle)}</p>` : ''}${b.author ? `<p class="tby">by ${esc(b.author)}</p>` : ''}${countTxt || span ? `<p class="muted small">${countTxt}${countTxt && span ? (big ? ', ' : '<br>') : ''}${span}</p>` : ''}${birthPanel(b.personId && personById(b.personId))}`;
}
const dedicationHTML = (b) => b.dedication && b.dedication.trim() ? `<p class="ded">${esc(b.dedication.trim()).replace(/\n/g, '<br>')}</p>` : '';
function titlePageSheet(b, after) {
  sheet(`<h2 style="margin:0 0 4px">${H('The title page')}</h2><p class="muted small" style="margin:0 0 12px">How your book opens: a photo on the cover, who wrote it, and who it’s for.</p>
    <div class="row" style="gap:12px;align-items:center"><div id="tcp" class="tcoverbox"></div><span style="flex:1"><label style="display:contents"><input type="file" accept="image/*" id="tcfile" class="sr"><button type="button" class="btn ghost" onclick="this.previousElementSibling.click()" style="min-height:40px">Choose a cover photo</button></label><button class="link small" id="tcrm" hidden style="display:block;margin-top:6px;color:#8A3B2E">Remove photo</button></span></div>
    <label class="field" style="margin-top:14px"><span>Subtitle (optional)</span><input id="tsub" value="${esc(b.subtitle || '')}" placeholder="e.g. A life in small moments"></label>
    <label class="field"><span>Author</span><input id="tby" value="${esc(b.author ?? '')}" placeholder="${esc(S.name || 'Your name')}"></label>
    <label class="list-row" style="border:0;padding:4px 0 10px"><span>Show how many memories are in the book<br><span class="small muted">Under the title, before the dates</span></span><input type="checkbox" id="tcount" ${b.showCount === false ? '' : 'checked'} style="width:24px;height:24px;flex:none"></label>
    <label class="field"><span>Dedication (optional, its own page)</span><textarea id="tded" rows="3" placeholder="e.g. For Mia and Leo, so you know where you came from.">${esc(b.dedication || '')}</textarea></label>
    <div class="row" style="margin-top:12px"><button class="btn ghost" data-x>Cancel</button><button class="btn" data-ok>Save</button></div>`, async (el, close) => {
    const box = el.querySelector('#tcp'), rm = el.querySelector('#tcrm');
    const draw = async () => { const u = await bookCoverPhoto(b); box.innerHTML = u ? `<img src="${u}" alt="Cover photo">` : '<span class="small muted">No photo</span>'; rm.hidden = !u; };
    await draw();
    el.querySelector('#tcfile').onchange = async (ev) => { const f0 = ev.target.files[0]; ev.target.value = ''; if (!f0) return; const f = await shrinkPhoto(f0); for (const m of await DB.mediaFor(bookCoverKey(b))) await DB.del('media', m.id); await DB.put('media', { id: uid(), entryId: bookCoverKey(b), kind: 'photo', blob: f, mime: f.type, name: f.name, createdAt: new Date().toISOString() }); await draw(); };
    rm.onclick = async () => { for (const m of await DB.mediaFor(bookCoverKey(b))) await DB.del('media', m.id); await draw(); };
    el.querySelector('[data-x]').onclick = () => { close(); after && after(); };
    el.querySelector('[data-ok]').onclick = async () => { b.subtitle = el.querySelector('#tsub').value.trim(); b.author = el.querySelector('#tby').value.trim(); b.dedication = el.querySelector('#tded').value.trim(); b.showCount = el.querySelector('#tcount').checked; await DB.put('books', b); close(); after && after(); };
  });
}
// Book styles: one tap sets the headings, the paper and the dates together. Each can still be changed on its own.
const BOOK_STYLES = [['Memoir', { headFont: 'classic', paper: 'plain', dates: 'none' }], ['Modern', { headFont: 'dear', paper: 'modern', dates: 'date' }], ['Family album', { headFont: 'classic', paper: 'heritage', dates: 'date' }]];
const styleChips = (b) => `<div class="chips" id="bstyle" role="group" aria-label="Book style">${BOOK_STYLES.map(([n, v]) => `<button class="chip" data-st="${n}" aria-pressed="${(b.headFont || 'classic') === v.headFont && (b.paper || 'plain') === v.paper && bookDates(b) === v.dates}">${n}</button>`).join('')}</div>`;
function bindStyleChips(b, after) {
  const box = $app.querySelector('#bstyle'); if (!box) return;
  box.onclick = async (ev) => { const c = ev.target.closest('[data-st]'); if (!c) return; Object.assign(b, BOOK_STYLES.find(([n]) => n === c.dataset.st)[1]); await DB.put('books', b); after(); };
}

// The last page of a book: optional "P.S. I love you." and the writer's own signature (book.ps, book.signature).
const bookEnding = (b) => (b.ps || b.signature) ? `${b.ps ? '<p class="serif endps">P.S. I love you.</p>' : ''}${b.signature ? `<img class="endsig" src="${b.signature}" alt="Signature">` : ''}` : '';
const endingChips = (b) => `<div class="chips" id="bend" style="justify-content:center"><button class="chip" data-end="ps" aria-pressed="${!!b.ps}">P.S. I love you.</button><button class="chip" data-end="sign">✍︎ ${b.signature ? 'Sign again' : 'Add my signature'}</button>${b.signature ? '<button class="chip" data-end="nosign">Remove signature</button>' : ''}</div>`;
function bindEndingChips(b, after) {
  const box = $app.querySelector('#bend'); if (!box) return;
  box.onclick = async (ev) => {
    const c = ev.target.closest('[data-end]'); if (!c) return;
    if (c.dataset.end === 'ps') { b.ps = !b.ps; await DB.put('books', b); return after(); }
    if (c.dataset.end === 'nosign') { delete b.signature; await DB.put('books', b); return after(); }
    signatureSheet(async (url) => { b.signature = url; await DB.put('books', b); after(); });
  };
}
function signatureSheet(onSave) {
  sheet(`<h2 style="margin:0 0 4px">${H('Sign your book')}</h2><p class="muted small" style="margin:0 0 12px">Sign with your finger. It goes on the last page.</p>
    <canvas id="sigc" width="900" height="360" style="width:100%;aspect-ratio:5/2;background:#fff;border:1px solid var(--linen);border-radius:14px;touch-action:none;display:block"></canvas>
    <div class="row" style="margin-top:14px"><button class="btn ghost" id="sigclr">Clear</button><button class="btn" id="sigok">Save signature</button></div>`, (el, close) => {
    const cv = el.querySelector('#sigc'), ctx = cv.getContext('2d');
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 7; ctx.strokeStyle = '#30312D';
    let down = false, drew = false;
    const pt = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * 900 / r.width, (e.clientY - r.top) * 360 / r.height]; };
    cv.onpointerdown = (e) => { down = true; cv.setPointerCapture(e.pointerId); const [x, y] = pt(e); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + .1, y + .1); ctx.stroke(); drew = true; };
    cv.onpointermove = (e) => { if (!down) return; const [x, y] = pt(e); ctx.lineTo(x, y); ctx.stroke(); };
    cv.onpointerup = cv.onpointercancel = () => { down = false; };
    el.querySelector('#sigclr').onclick = () => { ctx.clearRect(0, 0, 900, 360); drew = false; };
    el.querySelector('#sigok').onclick = () => { if (!drew) { toast('Sign in the box first'); return; } const url = cv.toDataURL('image/png'); close(); onSave(url); };
  });
}
const DATE_OPTS = [['none', 'No dates'], ['date', 'Date'], ['datetime', 'Date and time']];
const datesChips = (b) => `<div class="chips" id="bdates" role="group" aria-label="Dates on the pages">${DATE_OPTS.map(([k, t]) => `<button class="chip" data-dt="${k}" aria-pressed="${bookDates(b) === k}">${t}</button>`).join('')}</div>`;
function bindDatesChips(b, after) {
  const box = $app.querySelector('#bdates'); if (!box) return;
  box.onclick = async (ev) => { const c = ev.target.closest('[data-dt]'); if (!c) return; b.dates = c.dataset.dt; await DB.put('books', b); after(); };
}

// ---------- preview: the book page by page, before printing ----------
async function renderPreview(id, read) {
  const b = bookById(id); if (!b) return go('#/books');
  const L = bookLayout(b), list = L.all;
  const pages = [];
  pages.push(`<div class="pv-cover">${await titlePageHTML(b, list, false)}</div>`);
  if (dedicationHTML(b)) pages.push(`<div class="pv-cover pv-ded">${dedicationHTML(b)}</div>`);
  const own = b.personId && personById(b.personId); pages.push(...personEntryPages(own, 'pv-body', true)); { const pp = await personPhotoPage(own, 'pv-imgs'); if (pp) pages.push(pp); }
  const shown = L.chapters.filter(c => c.entries.length).map((c, i) => ({ ...c, n: roman(i + 1) }));
  if (shown.length) pages.push(`<h2 class="pv-h">Contents</h2>${shown.map(c => `<p class="crow"><span class="cnum">${c.n}</span><span class="cname">${esc(c.name)}</span><span class="cdots"></span><span class="ccount">${c.entries.length}</span></p>`).join('')}`);
  const entryPage = async (e, first) => {
    return `${pageDate(b, e)}${e.title ? `<h3>${esc(e.title)}</h3>` : ''}${await placedHTML(e, await DB.mediaFor(e.id), 'pv-body', 'pv-imgs', first)}<button class="link small pv-edit" data-go="#/write/${e.id}">Edit this memory</button>`;
  };
  // Read mode on a phone: short memories share a page instead of each leaving a mostly white one.
  let buf = [], bufLen = 0;
  const flush = () => { if (buf.length) pages.push(buf.join('<div class="pv-sep" aria-hidden="true">·</div>')); buf = []; bufLen = 0; };
  const addEntry = async (e, first) => {
    const html = await entryPage(e, first), len = (e.body || '').length + (e.title || '').length;
    if (!read || (await DB.mediaFor(e.id)).length || len > 700) { flush(); pages.push(html); return; }
    if (first || bufLen + len > 900) flush();
    buf.push(html); bufLen += len + 120;
  };
  for (const c of shown) {
    flush();
    const chP = c.personId && personById(c.personId), oval = portraitCls(b) && chP ? await personOval(chP, portraitCls(b, 'pv-')) : '';
    pages.push(`<div class="pv-chap">${oval}<span class="small muted">Chapter</span><span class="serif" style="font-size:44px">${c.n}</span><span class="serif" style="font-size:28px">${esc(c.name)}</span></div>`);
    const ab = c.personId && personById(c.personId), ps = personEntryPages(ab, 'pv-body', true); pages.push(...ps); { const pp = await personPhotoPage(ab, 'pv-imgs'); if (pp) pages.push(pp); }
    for (const [k, e] of c.entries.entries()) await addEntry(e, k === 0 && !ps.length);
  }
  flush();
  if (L.rest.length && shown.length) pages.push(`<div class="pv-chap"><span class="serif" style="font-size:28px">More memories</span></div>`);
  for (const [k, e] of L.rest.entries()) await addEntry(e, k === 0);
  flush();
  const lets = bookLetters(b);
  if (lets.length) { pages.push(`<div class="pv-chap"><span class="serif" style="font-size:28px">Letters</span></div>`); for (const l of lets) pages.push(await letterPageHTML(b, l, 'pv-body')); }
  const ending = bookEnding(b); if (ending) pages.push(`<div class="pv-cover pv-end">${ending}</div>`);
  let i = 0;
  // Read mode: the same pages, full screen, nothing else on it. Swipe or tap the edges to turn.
  if (read) {
    $app.innerHTML = `<main class="readmode ${isHeritage(b) ? 'rheritage' : ''}"><div class="rtop"><button class="back" data-back aria-label="Close">${icon('back')}<span>${esc(b.name)}</span></button><span class="small" id="pvn"></span></div>
      <div class="pv-stage"><div class="pv-page ${bookFontClass(b)}" id="pvp"></div></div>
      <div class="rnav"><button class="iconbtn" id="pvprev" aria-label="Previous page">‹</button><button class="iconbtn" id="pvnext" aria-label="Next page">›</button></div></main>`;
  } else
  $app.innerHTML = `<main class="screen full pvw">
    ${header('', { back: 'Book' })}
    <p class="serif" style="font-size:24px;margin:6px 0 2px">Preview</p>
    <p class="small muted" style="margin:0 0 10px">Swipe or use the arrows to turn the pages. This is how your book will print.</p>
    <div class="pv-stage"><div class="pv-page ${bookFontClass(b)}" id="pvp"></div></div>
    <div class="row pv-nav"><button class="iconbtn" id="pvprev" aria-label="Previous page">‹</button><span class="small muted" id="pvn" style="flex:1;text-align:center"></span><button class="iconbtn" id="pvnext" aria-label="Next page">›</button></div>
    <p class="lbl" style="text-align:center;margin:10px 0 4px">Style</p><div style="display:flex;justify-content:center">${styleChips(b)}</div>
    <div style="text-align:center;margin:6px 0 0"><button class="link small" id="pvtitle">The title page and dedication</button></div>
    <p class="lbl" style="text-align:center;margin:10px 0 4px">Headings</p><div style="display:flex;justify-content:center">${headChips(b)}</div>
    <p class="lbl" style="text-align:center;margin:10px 0 4px">Paper</p><div style="display:flex;justify-content:center">${paperChips(b)}</div>
    <p class="lbl" style="text-align:center;margin:10px 0 4px">Dates on the pages</p><div style="display:flex;justify-content:center">${datesChips(b)}</div>
    <p class="lbl" style="text-align:center;margin:10px 0 4px">The last page</p>${endingChips(b)}
    <div class="chips" style="justify-content:center;margin:8px 0"><button class="chip" data-go="#/book/${b.id}">Change what’s in it</button><button class="chip" id="pvarr">Arrange chapters</button></div>
    <button class="btn block" data-go="#/print/${b.id}">Looks good. Save as PDF</button>
    <p class="small muted" style="text-align:center;margin:10px 0 0">The PDF can be printed at home or by a print shop, or put into Canva if you want to design it further.</p>
  </main>`;
  const page = $app.querySelector('#pvp');
  // Like a printed book: the title runs along the top of story pages, and every page but the covers has its number.
  const plain = (p) => p.startsWith('<div class="pv-cover');
  const opener = (p) => p.startsWith('<div class="pv-chap');
  const dress = (p, n) => plain(p) ? p : `<div class="pv-in">${opener(p) ? '<div class="pv-run"></div>' : `<div class="pv-run">${esc(b.name)}</div>`}<div class="pv-main">${p}</div><div class="pv-folio">${n}</div></div>`;
  const show = () => { page.innerHTML = dress(pages[i], i + 1); page.scrollTop = 0; $app.querySelector('#pvn').textContent = read ? `${i + 1} / ${pages.length}` : `Page ${i + 1} of ${pages.length}`; $app.querySelector('#pvprev').disabled = !i; $app.querySelector('#pvnext').disabled = i === pages.length - 1; };
  const turn = (d) => { const n = Math.max(0, Math.min(pages.length - 1, i + d)); if (n !== i) { i = n; show(); } };
  $app.querySelector('#pvprev').onclick = () => turn(-1); $app.querySelector('#pvnext').onclick = () => turn(1);
  if (read) { const k = (e) => { if (!document.getElementById('pvp')) return removeEventListener('keydown', k); if (e.key === 'ArrowRight') turn(1); if (e.key === 'ArrowLeft') turn(-1); }; addEventListener('keydown', k); }
  if (!read) {
  $app.querySelector('#pvarr').onclick = () => chaptersSheet(b);
  bindHeadChips(b, async () => { const keep = i; await renderPreview(id); for (let k = 0; k < keep; k++) $app.querySelector('#pvnext').click(); });
  bindEndingChips(b, async () => { await renderPreview(id); const n = $app.querySelector('#pvnext'); for (let k = 0; k < 400 && !n.disabled; k++) n.click(); });
  bindDatesChips(b, async () => { const keep = i; await renderPreview(id); for (let k = 0; k < keep; k++) $app.querySelector('#pvnext').click(); });
  bindPaperChips(b, async () => { const keep = i; await renderPreview(id); for (let k = 0; k < keep; k++) $app.querySelector('#pvnext').click(); });
  bindStyleChips(b, async () => { const keep = i; await renderPreview(id); for (let k = 0; k < keep; k++) $app.querySelector('#pvnext').click(); });
  $app.querySelector('#pvtitle').onclick = () => titlePageSheet(b, () => renderPreview(id));
  }
  let sx = null;
  page.addEventListener('pointerdown', (e) => { sx = e.clientX; });
  page.addEventListener('pointerup', (e) => { if (sx === null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 50) turn(dx < 0 ? 1 : -1); });
  show();
}

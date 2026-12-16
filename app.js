// dear; — trial web app. Everything is stored on this device only, encrypted (see vault.js).
'use strict';

const $app = document.getElementById('app');
const VERSION = '0.2.0';
const COVER_COLOURS = ['#E3DBCE', '#B5BDAC', '#A8B6C2', '#A99B8F', '#C0C4C7', '#30312D'];
const MOODS = ['Great', 'Good', 'Okay', 'Tough', 'Low'];
const PROMPTS = [
  'What made you smile today?',
  'What did someone say today that you want to remember?',
  'Describe this morning in five small details.',
  'What is something they do right now that you never want to forget?',
  'What were you worried about this week, and how did it turn out?',
  'What did you eat, where, and who with?',
  'What is a family joke right now, and how did it start?',
  'What would you tell yourself ten years ago about today?',
  'Which song, smell or place takes you straight back to childhood?',
  'What is something your parents used to say that you now say too?',
  'What are you proud of this month?',
  'Write down a conversation from today, word for word.',
];
const REMEMBER = [
  'Where were you, and who was with you?',
  'What was the weather like, and what were you wearing?',
  'What happened that you would not want to forget?',
];

let S = { entries: [], books: [], people: [], name: '', lastExport: null };
const urls = new Map(); // media id -> object URL
let writer = null; // current writer state

// ---------- helpers ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseYmd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => ymd(new Date());
const fmtLong = (s) => parseYmd(s).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const fmtShort = (s) => parseYmd(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// Headings: last letter in the italic serif, except l, i, I, j (they read as a slash).
function H(text) {
  const t = String(text);
  const m = t.match(/^(.*?)([A-Za-z])([^A-Za-z]*)$/s);
  if (!m || 'liIj'.includes(m[2])) return esc(t);
  return `${esc(m[1])}<span class="it">${esc(m[2])}</span>${esc(m[3])}`;
}
const wordmark = (name) => `<span class="wm">dear;</span>${name ? ` <span class="serif" style="font-size:1.15em">${esc(name)}</span>` : ''}`;

function icon(name, size = 22) {
  const p = {
    home: '<path d="M4 11l8-7 8 7v9h-5v-6h-6v6H4z"/>',
    journal: '<path d="M6 3h11a2 2 0 012 2v16H7a2 2 0 01-2-2V4a1 1 0 011-1zM5 18a2 2 0 012-2h12"/>',
    books: '<path d="M3 6c3-1.5 6-1.5 9 0v13c-3-1.5-6-1.5-9 0zM12 6c3-1.5 6-1.5 9 0v13c-3-1.5-6-1.5-9 0z"/>',
    people: '<path d="M9 11a3 3 0 100-6 3 3 0 000 6zM3 20c0-3 3-5 6-5s6 2 6 5M16 5a3 3 0 010 6M21 20c0-2.5-2-4.3-4.5-4.8"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 01-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 010-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 014 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 010 4h-.1a1.7 1.7 0 00-1.5 1z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    photo: '<rect x="3" y="6" width="18" height="14" rx="2"/><circle cx="12" cy="13" r="3.5"/><path d="M8 6l1.5-2h5L16 6"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/>',
    question: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 114 2c-.9.6-1.5 1.1-1.5 2.3M12 17h.01"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  }[name] || '';
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
}

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

function sheet(html, onMount) {
  const bg = document.createElement('div');
  bg.className = 'sheet-bg';
  bg.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`;
  bg.addEventListener('click', (e) => { if (e.target === bg) bg.remove(); });
  document.body.appendChild(bg);
  const close = () => bg.remove();
  onMount && onMount(bg.querySelector('.sheet'), close);
  const f = bg.querySelector('input,button'); f && f.focus();
  return close;
}

function confirmSheet(title, text, yes, danger) {
  return new Promise((resolve) => {
    sheet(`<h2>${H(title)}</h2><p class="muted">${esc(text)}</p>
      <div class="row" style="margin-top:16px"><button class="btn ghost" data-no>Cancel</button><button class="btn ${danger ? 'danger' : ''}" data-yes>${esc(yes)}</button></div>`,
    (el, close) => {
      el.querySelector('[data-no]').onclick = () => { close(); resolve(false); };
      el.querySelector('[data-yes]').onclick = () => { close(); resolve(true); };
    });
  });
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

async function mediaUrl(m) {
  if (!urls.has(m.id)) urls.set(m.id, URL.createObjectURL(m.blob));
  return urls.get(m.id);
}
function ageOn(birthday, onDate) {
  if (!birthday) return null;
  const b = parseYmd(birthday), d = onDate ? parseYmd(onDate) : new Date();
  let a = d.getFullYear() - b.getFullYear();
  if (d.getMonth() < b.getMonth() || (d.getMonth() === b.getMonth() && d.getDate() < b.getDate())) a--;
  return a;
}
const bookById = (id) => S.books.find(b => b.id === id);
const personById = (id) => S.people.find(p => p.id === id);
const sortNewest = (a, b) => (b.date + (b.createdAt || '')).localeCompare(a.date + (a.createdAt || ''));
const hasContent = (e) => (e.title || '').trim() || (e.body || '').trim() || e.mood || (e._mediaCount || 0) > 0;

// ---------- data ----------
async function load() {
  const [entries, books, people, media] = await Promise.all([DB.all('entries'), DB.all('books'), DB.all('people'), DB.all('media', { meta: true })]);
  const counts = {}, firstPhoto = {};
  media.sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
  for (const m of media) {
    counts[m.entryId] = (counts[m.entryId] || 0) + 1;
    if (m.kind === 'photo' && !firstPhoto[m.entryId]) firstPhoto[m.entryId] = m;
  }
  for (const e of entries) { e._mediaCount = counts[e.id] || 0; e._photo = firstPhoto[e.id] || null; e._voice = media.some(m => m.entryId === e.id && m.kind === 'voice'); }
  S.entries = entries.sort(sortNewest);
  S.books = books.sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.createdAt.localeCompare(b.createdAt));
  S.people = people.sort((a, b) => a.name.localeCompare(b.name));
  S.name = await DB.getMeta('name', '');
  S.lastExport = await DB.getMeta('lastExport', null);
  S.onboarded = await DB.getMeta('onboarded', false);
}

async function saveEntry(e) {
  const clean = { ...e }; delete clean._mediaCount; delete clean._photo; delete clean._voice;
  clean.updatedAt = new Date().toISOString();
  await DB.put('entries', clean);
}

async function deleteEntry(id) {
  const media = await DB.mediaFor(id);
  for (const m of media) { await DB.del('media', m.id); if (urls.has(m.id)) { URL.revokeObjectURL(urls.get(m.id)); urls.delete(m.id); } }
  await DB.del('entries', id);
}

async function addBook(name, opts = {}) {
  const b = { id: uid(), name, color: opts.color || COVER_COLOURS[S.books.length % COVER_COLOURS.length], personId: opts.personId || null, createdAt: new Date().toISOString(), order: S.books.length };
  await DB.put('books', b); S.books.push(b); return b;
}

// ---------- routing ----------
function go(hash) { if (location.hash === hash) route(); else location.hash = hash; }
window.addEventListener('hashchange', route);

async function route() {
  if (writer && !location.hash.startsWith('#/write')) await closeWriter();
  if (!Vault.unlocked) return Vault.exists ? renderUnlock() : renderLockSetup();
  const h = location.hash || '#/home';
  const [, name, arg] = h.split('/');
  if (!S.onboarded && name !== 'welcome') return go('#/welcome');
  window.scrollTo(0, 0);
  switch (name) {
    case 'welcome': return renderWelcome(arg);
    case 'journal': return renderJournal(arg);
    case 'books': return renderBooks();
    case 'book': return renderBook(arg);
    case 'people': return renderPeople();
    case 'person': return renderPerson(arg);
    case 'write': return renderWriter(arg);
    case 'settings': return renderSettings();
    case 'mood': return renderMoods();
    default: return renderHome();
  }
}

function tabs(active) {
  const t = [['home', 'Home'], ['journal', 'Journal'], ['books', 'Books'], ['people', 'People']];
  return `<nav class="tabs" aria-label="Main">${t.map(([k, l]) =>
    `<button data-go="#/${k}" ${active === k ? 'aria-current="page"' : ''}>${icon(k)}<span>${l}</span></button>`).join('')}</nav>
    <button class="fab" data-go="#/write/new" aria-label="Write a new memory">${icon('plus', 26)}</button>`;
}
function header(title, opts = {}) {
  return `<div class="top">${opts.back ? `<button class="back" data-back>${icon('back')}<span>${esc(opts.back)}</span></button>` : `<span>${wordmark()}</span>`}
    <span class="row" style="flex:none;gap:0">${opts.extra || ''}<button class="iconbtn" data-go="#/settings" aria-label="Settings">${icon('gear')}</button></span></div>
    ${title ? `<h1 style="margin:12px 0 4px">${H(title)}</h1>` : ''}`;
}

// global click delegation
document.addEventListener('click', (e) => {
  const g = e.target.closest('[data-go]');
  if (g) { e.preventDefault(); go(g.dataset.go); return; }
  if (e.target.closest('[data-back]')) { e.preventDefault(); history.length > 1 ? history.back() : go('#/home'); }
});

function entryCard(e) {
  const books = (e.bookIds || []).map(bookById).filter(Boolean).map(b => b.name);
  const title = e.title || (e.body || '').split('\n')[0].slice(0, 60) || (e._mediaCount ? 'A photo or voice note' : 'Untitled');
  const ex = e.title ? (e.body || '') : (e.body || '').split('\n').slice(1).join(' ');
  return `<button class="entry" data-go="#/write/${e.id}">
    ${e._photo ? `<img class="thumb" data-media="${e._photo.id}" alt="">` : ''}
    <span style="flex:1;min-width:0"><span class="d">${fmtShort(e.date)}${books.length ? ' · ' + books.map(n => 'dear; ' + esc(n)).join(', ') : ''}${e._voice ? ' · voice' : ''}</span>
    <span class="t">${esc(title)}</span>${ex ? `<span class="ex">${esc(ex)}</span>` : ''}</span></button>`;
}
async function hydrateThumbs(root = $app) {
  const imgs = root.querySelectorAll('img[data-media]');
  for (const img of imgs) {
    const id = img.dataset.media;
    if (urls.has(id)) { img.src = urls.get(id); continue; }
    const m = await DB.get('media', id);
    if (m) img.src = await mediaUrl(m);
  }
}

// ---------- welcome ----------
function renderWelcome(step) {
  if (step === '2') {
    $app.innerHTML = `<main class="screen full">
      <div class="top"><button class="back" data-go="#/welcome">${icon('back')}<span>Back</span></button></div>
      <h1 style="margin:16px 0 8px">${H('Who would you like to write to?')}</h1>
      <p class="muted">Each person gets their own book. You can add more people, and their birthdays, later in People.</p>
      <div id="names"></div>
      <div class="row" style="margin-top:8px"><input class="search" id="pname" placeholder="A name, e.g. Theodore" autocomplete="off" style="margin:0"><button class="btn ghost" id="addp" style="flex:none">Add</button></div>
      <p class="lbl">Also make these books</p>
      <div class="chips" id="extras">
        ${['me', 'us', 'our roots', 'future me'].map(n => `<button class="chip" aria-pressed="${n === 'me' ? 'true' : 'false'}" data-n="${n}"><span class="wm" style="font-size:11px">dear;</span> <span class="serif">${n}</span></button>`).join('')}
      </div>
      <div style="margin-top:32px"><button class="btn block" id="done">Take me home</button></div>
      <div style="text-align:center;margin-top:8px"><button class="link" id="skip">Skip for now</button></div>
    </main>`;
    const names = [];
    const draw = () => {
      $app.querySelector('#names').innerHTML = names.length ? `<div class="chips" style="margin-top:12px">${names.map((n, i) => `<button class="chip" aria-pressed="true" data-i="${i}" aria-label="Remove ${esc(n)}"><span class="wm" style="font-size:11px">dear;</span> <span class="serif">${esc(n)}</span> ×</button>`).join('')}</div>` : '';
    };
    const add = () => { const v = $app.querySelector('#pname').value.trim(); if (v) { names.push(v); $app.querySelector('#pname').value = ''; draw(); } };
    $app.querySelector('#addp').onclick = add;
    $app.querySelector('#pname').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } };
    $app.querySelector('#names').onclick = (e) => { const c = e.target.closest('[data-i]'); if (c) { names.splice(+c.dataset.i, 1); draw(); } };
    $app.querySelector('#extras').onclick = (e) => { const c = e.target.closest('.chip'); if (c) c.setAttribute('aria-pressed', c.getAttribute('aria-pressed') === 'true' ? 'false' : 'true'); };
    const finish = async (make) => {
      add();
      if (make) {
        const extras = [...$app.querySelectorAll('#extras .chip[aria-pressed=true]')].map(c => c.dataset.n);
        if (extras.includes('me')) await addBook('me', { color: '#E3DBCE' });
        for (const n of names) {
          const p = { id: uid(), name: n, relation: '', birthday: '', color: COVER_COLOURS[(S.people.length + 1) % 5], createdAt: new Date().toISOString() };
          await DB.put('people', p); S.people.push(p);
          await addBook(n, { personId: p.id });
        }
        for (const x of extras.filter(x => x !== 'me')) await addBook(x);
      }
      await DB.setMeta('onboarded', true); S.onboarded = true;
      if (navigator.storage && navigator.storage.persist) { try { await navigator.storage.persist(); } catch (_) {} }
      await load(); go('#/home');
    };
    $app.querySelector('#done').onclick = () => finish(true);
    $app.querySelector('#skip').onclick = () => finish(false);
    return;
  }
  $app.innerHTML = `<main class="screen full" style="display:flex;flex-direction:column;min-height:100dvh">
    <div style="flex:1;display:flex;flex-direction:column;justify-content:center">
      <div class="wm" style="font-size:52px;margin-left:-3px">dea<span class="it" style="letter-spacing:0">r</span>;</div>
      <div class="serif" style="font-size:24px;margin-top:8px">For everything you hold dear.</div>
      <label class="field" style="margin-top:40px"><span>What should we call you?</span><input id="nm" autocomplete="given-name" value="${esc(S.name)}" placeholder="Your first name"></label>
      <div class="note" style="margin-top:8px"><b>This is a trial.</b> Everything you write is locked with your passphrase and saved on this phone only, not online. Use Settings → Export a locked backup now and then to keep a copy.</div>
    </div>
    <button class="btn block" id="next" style="margin-top:24px">Continue</button>
    <div style="text-align:center;margin-top:8px"><button class="link" id="hasbk">I have a dear; backup</button><input type="file" id="wbk" accept=".zip,application/zip" class="sr"></div>
  </main>`;
  $app.querySelector('#hasbk').onclick = () => $app.querySelector('#wbk').click();
  $app.querySelector('#wbk').onchange = async (ev) => { const f = ev.target.files[0]; ev.target.value = ''; if (f) await restoreFrom(f); };
  $app.querySelector('#next').onclick = async () => {
    const v = $app.querySelector('#nm').value.trim();
    await DB.setMeta('name', v); S.name = v; go('#/welcome/2');
  };
}

// ---------- home ----------
function renderHome() {
  const t = today();
  const md = t.slice(5);
  const onThisDay = S.entries.filter(e => e.date.slice(5) === md && e.date < t.slice(0, 4));
  const lately = S.entries.slice(0, 5);
  const prompt = PROMPTS[Math.floor(Date.now() / 86400000) % PROMPTS.length];
  const bdays = S.people.filter(p => p.birthday && p.birthday.slice(5) === md);
  const needsInstall = !isStandalone();
  const exportOld = S.entries.length > 0 && (!S.lastExport || (Date.now() - new Date(S.lastExport)) > 14 * 86400000);
  $app.innerHTML = `<main class="screen">
    ${header('')}
    <p class="muted small" style="margin:8px 0 0">${fmtLong(t)}</p>
    <h1 style="margin:2px 0 18px">${H(`${greeting()}${S.name ? ', ' + S.name : ''}.`)}</h1>
    ${needsInstall ? `<div class="note" style="margin-bottom:14px"><b>Add dear; to your Home Screen first.</b> ${isIOS() ? 'In Safari, tap the Share button, then “Add to Home Screen”.' : 'Use your browser menu, then “Add to Home Screen” or “Install”.'} Then open it from there. Memories written in the browser tab stay in the browser, and Safari can clear them if you don’t visit for a while.</div>` : ''}
    ${bdays.map(p => `<div class="card dark" style="margin-bottom:10px"><span class="serif" style="font-size:20px">${esc(p.name)}</span> turns ${ageOn(p.birthday)} today. <button class="link" style="color:inherit" data-go="#/write/new?person=${p.id}">Write to them</button></div>`).join('')}
    <button class="write-card" data-go="#/write/new"><span class="serif">dear; me,</span><span class="ph">Begin writing…</span></button>
    <div class="quick">
      <label style="display:contents"><input type="file" accept="image/*" multiple id="qphoto" class="sr"><button type="button" onclick="this.previousElementSibling.click()">${icon('photo', 20)} Photo</button></label>
      <button data-go="#/write/new?voice=1">${icon('mic', 20)} Voice</button>
      <button id="qprompt">${icon('question', 20)} Question</button>
    </div>
    <p class="lbl">A question for today</p>
    <button class="card" style="width:100%;text-align:left;font-size:16px;min-height:56px" data-go="#/write/new?prompt=${encodeURIComponent(prompt)}"><span class="serif" style="font-size:20px">${esc(prompt)}</span></button>
    ${onThisDay.length ? `<p class="lbl">On this day</p>${onThisDay.map(entryCard).join('')}` : ''}
    <p class="lbl">Lately</p>
    ${lately.length ? lately.map(entryCard).join('') : `<div class="empty"><span class="serif">Nothing here yet.</span>Your first memory will show up here.</div>`}
    ${exportOld ? `<p class="small muted" style="margin-top:16px">Last copy exported: ${S.lastExport ? fmtShort(S.lastExport.slice(0, 10)) : 'never'}. <button class="link small" data-go="#/settings" style="font-size:13px;min-height:32px">Export</button></p>` : ''}
    <div class="signoff"><span class="serif">P.S. I love you.</span></div>
  </main>${tabs('home')}`;
  hydrateThumbs();
  $app.querySelector('#qphoto').onchange = async (ev) => {
    const files = [...ev.target.files]; if (!files.length) return;
    const e = newEntry();
    await saveEntry(e);
    for (const f of files) await DB.put('media', { id: uid(), entryId: e.id, kind: 'photo', blob: f, mime: f.type, name: f.name, createdAt: new Date().toISOString() });
    await load(); go('#/write/' + e.id);
  };
  $app.querySelector('#qprompt').onclick = () => {
    const q = PROMPTS[Math.floor(Math.random() * PROMPTS.length)];
    go('#/write/new?prompt=' + encodeURIComponent(q));
  };
}

// ---------- journal (entries / calendar) ----------
let calState = { y: new Date().getFullYear(), m: new Date().getMonth(), sel: today(), view: 'entries', q: '' };
function renderJournal(arg) {
  if (arg) calState.view = arg;
  const v = calState.view;
  $app.innerHTML = `<main class="screen">
    ${header('Journal')}
    <div class="seg" role="group" aria-label="View" style="margin-top:12px">
      <button aria-pressed="${v === 'entries'}" data-go="#/journal/entries">Entries</button>
      <button aria-pressed="${v === 'calendar'}" data-go="#/journal/calendar">Calendar</button>
    </div>
    <button class="card" data-go="#/mood" style="width:100%;text-align:left;margin-top:10px;display:flex;justify-content:space-between;align-items:center;min-height:52px"><span>How your days have felt</span><span class="muted small">Private</span></button>
    <div id="jbody"></div>
  </main>${tabs('journal')}`;
  if (v === 'calendar') drawCalendar(); else drawEntries();
}
function drawEntries() {
  const body = $app.querySelector('#jbody');
  body.innerHTML = `<label class="sr" for="q">Search your memories</label><input id="q" class="search" type="search" placeholder="Search memories, names or dates" value="${esc(calState.q)}"><div id="list"></div>`;
  const draw = () => {
    const q = calState.q.trim().toLowerCase();
    const list = q ? S.entries.filter(e => [e.title, e.body, fmtLong(e.date), ...(e.bookIds || []).map(id => bookById(id)?.name), ...(e.peopleIds || []).map(id => personById(id)?.name)].join(' ').toLowerCase().includes(q)) : S.entries;
    if (!list.length) { body.querySelector('#list').innerHTML = `<div class="empty"><span class="serif">${q ? 'Nothing found.' : 'Nothing here yet.'}</span>${q ? 'Try another word.' : 'Tap + to write your first memory.'}</div>`; return; }
    let html = '', cur = '';
    for (const e of list) {
      const k = e.date.slice(0, 7);
      if (k !== cur) { cur = k; html += `<p class="lbl">${MONTHS[+k.slice(5) - 1]} ${k.slice(0, 4)}</p>`; }
      html += entryCard(e);
    }
    body.querySelector('#list').innerHTML = html; hydrateThumbs(body);
  };
  body.querySelector('#q').oninput = (e) => { calState.q = e.target.value; draw(); };
  draw();
}
function drawCalendar() {
  const body = $app.querySelector('#jbody');
  const { y, m } = calState;
  const first = new Date(y, m, 1), days = new Date(y, m + 1, 0).getDate();
  const offset = (first.getDay() + 6) % 7; // Monday first
  const byDay = {};
  for (const e of S.entries) (byDay[e.date] = byDay[e.date] || []).push(e);
  const bday = (d) => S.people.filter(p => p.birthday && p.birthday.slice(5) === d.slice(5));
  const years = [...new Set([new Date().getFullYear(), ...S.entries.map(e => +e.date.slice(0, 4))])].sort((a, b) => b - a);
  let cells = ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(d => `<span class="dow" aria-hidden="true">${d}</span>`).join('');
  for (let i = 0; i < offset; i++) cells += '<span></span>';
  for (let d = 1; d <= days; d++) {
    const ds = `${y}-${pad(m + 1)}-${pad(d)}`;
    const has = byDay[ds], b = bday(ds).length;
    const label = `${d} ${MONTHS[m]}${has ? `, ${has.length} memor${has.length > 1 ? 'ies' : 'y'}` : ''}${b ? ', birthday' : ''}`;
    cells += `<button data-d="${ds}" aria-label="${label}" aria-pressed="${calState.sel === ds}" class="${ds === today() ? 'today' : ''}">${d}<span class="marks">${has ? '<span class="dot"></span>' : ''}${b ? '<span class="ring"></span>' : ''}</span></button>`;
  }
  const sel = calState.sel, selEntries = byDay[sel] || [], selB = bday(sel);
  const other = S.entries.filter(e => e.date.slice(5) === sel.slice(5) && e.date !== sel);
  body.innerHTML = `
    <div class="cal-head">
      <button class="iconbtn" id="prev" aria-label="Previous month">${icon('back')}</button>
      <span class="row" style="flex:none;gap:6px"><span style="font-size:17px">${MONTHS[m]}</span>
        <label class="sr" for="yr">Year</label><select id="yr" style="border:0;background:var(--note);border-radius:8px;min-height:36px;padding:0 6px">${years.map(yy => `<option ${yy === y ? 'selected' : ''}>${yy}</option>`).join('')}</select></span>
      <button class="iconbtn" id="next" aria-label="Next month" style="transform:scaleX(-1)">${icon('back')}</button>
    </div>
    <div class="cal">${cells}</div>
    <p class="small muted" style="margin:8px 0 0;display:flex;gap:14px"><span><span class="dot" style="display:inline-block;width:5px;height:5px;border-radius:3px;background:var(--ink);vertical-align:2px"></span> memories</span><span><span style="display:inline-block;width:7px;height:7px;border-radius:4px;border:1.5px solid var(--ink);vertical-align:1px"></span> birthdays</span></p>
    <h2 style="margin:22px 0 8px">${esc(fmtLong(sel))}</h2>
    ${selB.map(p => `<p class="small">🎂 <span class="serif" style="font-size:17px">${esc(p.name)}</span>’s birthday${ageOn(p.birthday, sel) >= 0 ? ` · ${ageOn(p.birthday, sel)}` : ''}</p>`).join('')}
    ${selEntries.map(entryCard).join('') || '<p class="muted small">No memories on this day yet.</p>'}
    ${other.length ? `<p class="lbl">On this day in other years</p>${other.map(entryCard).join('')}` : ''}
    <p class="lbl">Help me remember</p>
    ${REMEMBER.map(q => `<button class="card" style="width:100%;text-align:left;min-height:48px" data-go="#/write/new?date=${sel}&prompt=${encodeURIComponent(q)}">${esc(q)}</button>`).join('')}
    <button class="btn ghost block" style="margin-top:12px" data-go="#/write/new?date=${sel}">Write for this day</button>`;
  hydrateThumbs(body);
  body.querySelector('.cal').onclick = (e) => { const b = e.target.closest('[data-d]'); if (b) { calState.sel = b.dataset.d; drawCalendar(); } };
  body.querySelector('#prev').onclick = () => { calState.m--; if (calState.m < 0) { calState.m = 11; calState.y--; } drawCalendar(); };
  body.querySelector('#next').onclick = () => { calState.m++; if (calState.m > 11) { calState.m = 0; calState.y++; } drawCalendar(); };
  body.querySelector('#yr').onchange = (e) => { calState.y = +e.target.value; drawCalendar(); };
}

// ---------- moods ----------
function renderMoods() {
  const days = [];
  for (let i = 13; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); days.push(ymd(d)); }
  const moodOf = (d) => { const e = S.entries.find(x => x.date === d && x.mood); return e ? e.mood : null; };
  const month = today().slice(0, 7);
  const counts = {}; MOODS.forEach(m => counts[m] = 0);
  S.entries.filter(e => e.date.startsWith(month) && e.mood).forEach(e => counts[e.mood]++);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  $app.innerHTML = `<main class="screen">
    ${header('How your days have felt', { back: 'Journal' })}
    <p class="muted">Only you can see this. It never goes into a book unless you choose.</p>
    <p class="lbl">Last 14 days</p>
    <div class="card"><div style="display:grid;grid-template-columns:repeat(14,1fr);gap:4px;align-items:end;height:110px">
      ${days.map(d => { const m = moodOf(d); const h = m ? (5 - MOODS.indexOf(m)) * 20 : 4; return `<span title="${fmtShort(d)}${m ? ': ' + m : ''}" style="height:${h}%;background:${m ? 'var(--ink)' : 'var(--linen)'};border-radius:4px"></span>`; }).join('')}
    </div><div class="small muted" style="display:flex;justify-content:space-between;margin-top:6px"><span>${fmtShort(days[0])}</span><span>Today</span></div></div>
    <p class="lbl">${MONTHS[new Date().getMonth()]}</p>
    <div class="card">${total ? MOODS.map(m => `<div class="list-row"><span style="width:56px;flex:none">${m}</span><span class="bar" style="flex:1"><i style="width:${counts[m] / total * 100}%"></i></span><span class="small muted" style="width:56px;flex:none;text-align:right">${counts[m]} day${counts[m] === 1 ? '' : 's'}</span></div>`).join('') : '<p class="muted" style="margin:0">No moods yet this month. You can add one at the bottom of any memory.</p>'}</div>
    <div class="note" style="margin-top:16px">This is a diary, not a health tool. If you’re finding things hard, talking to someone you trust or your GP can help.</div>
  </main>${tabs('journal')}`;
}

// ---------- writer ----------
function newEntry(date) {
  return { id: uid(), date: date || today(), title: '', body: '', mood: null, bookIds: [], peopleIds: [], createdAt: new Date().toISOString() };
}

async function renderWriter(arg) {
  const [idPart, qs] = (arg || 'new').split('?');
  const params = new URLSearchParams(qs || '');
  let e, isNew = false;
  if (idPart === 'new') {
    e = newEntry(params.get('date'));
    if (params.get('prompt')) e.title = params.get('prompt');
    if (params.get('book')) e.bookIds = [params.get('book')];
    if (params.get('person')) {
      const pid = params.get('person'); e.peopleIds = [pid];
      const pb = S.books.find(b => b.personId === pid); if (pb) e.bookIds = [pb.id];
    }
    if (!e.bookIds.length) { const me = S.books.find(b => b.name === 'me' && !b.personId); if (me) e.bookIds = [me.id]; }
    isNew = true;
  } else {
    e = await DB.get('entries', idPart);
    if (!e) { toast('That memory could not be found.'); return go('#/home'); }
  }
  const media = isNew ? [] : await DB.mediaFor(e.id);
  writer = { e, media, isNew, dirty: false, saved: !isNew, timer: null, rec: null };
  const firstBook = bookById((e.bookIds || [])[0]);
  const greet = firstBook ? `dear; ${firstBook.name},` : 'dear; me,';
  $app.innerHTML = `<div class="writer"><main class="screen">
    <div class="top"><button class="back" id="done">${icon('back')}<span>Done</span></button><span class="saved" id="saved" aria-live="polite">${writer.saved ? 'Saved' : ''}</span></div>
    <div class="wmeta"><label>Date <input type="date" id="date" value="${e.date}" max="${today()}"></label><span>${e.createdAt ? new Date(e.createdAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : ''}</span></div>
    <div class="serif greet" id="greet">${esc(greet)}</div>
    <input class="title-in" id="title" placeholder="Title (optional)" value="${esc(e.title)}" aria-label="Title">
    <textarea class="body-in" id="body" placeholder="Begin writing…" aria-label="Your memory">${esc(e.body)}</textarea>
    <div id="mediabox"></div>
    <div class="tools">
      <label style="display:contents"><input type="file" accept="image/*" multiple id="addphoto" class="sr"><button type="button" onclick="this.previousElementSibling.click()">${icon('photo', 18)} Photo</button></label>
      <button type="button" id="recbtn">${icon('mic', 18)} Voice</button>
    </div>
    <div class="section"><p class="lbl" style="margin-top:8px">Keep it in</p><div class="chips" id="books">${S.books.map(b => `<button class="chip" data-b="${b.id}" aria-pressed="${(e.bookIds || []).includes(b.id)}"><span class="wm" style="font-size:10px">dear;</span> <span class="serif">${esc(b.name)}</span></button>`).join('') || '<span class="muted small">No books yet. Make one in Books.</span>'}</div></div>
    ${S.people.length ? `<div class="section"><p class="lbl" style="margin-top:8px">Who was there</p><div class="chips" id="ppl">${S.people.map(p => `<button class="chip" data-p="${p.id}" aria-pressed="${(e.peopleIds || []).includes(p.id)}">${esc(p.name)}</button>`).join('')}</div></div>` : ''}
    <div class="section"><p class="lbl" style="margin-top:8px" id="moodq">${e.date === today() ? 'How did today feel?' : 'How did that day feel?'}</p>
      <div class="mood" role="group" aria-labelledby="moodq">${MOODS.map(m => `<button data-m="${m}" aria-pressed="${e.mood === m}">${m}</button>`).join('')}</div>
      <p class="small muted" style="margin:6px 0 0">Optional. Only you can see it, and it stays out of books.</p></div>
    ${isNew ? '' : '<div style="margin-top:36px"><button class="btn danger block" id="del">Delete this memory</button></div>'}
  </main></div>`;
  const q = (s) => $app.querySelector(s);
  const body = q('#body');
  const grow = () => { body.style.height = 'auto'; body.style.height = Math.max(body.scrollHeight, window.innerHeight * 0.38) + 'px'; };
  grow();
  if (isNew && !params.get('voice')) setTimeout(() => body.focus(), 50);
  const changed = () => { writer.dirty = true; q('#saved').textContent = ''; clearTimeout(writer.timer); writer.timer = setTimeout(flush, 700); };
  q('#title').oninput = (ev) => { e.title = ev.target.value; changed(); };
  body.oninput = (ev) => { e.body = ev.target.value; grow(); changed(); };
  q('#date').onchange = (ev) => { if (ev.target.value) { e.date = ev.target.value; q('#moodq').textContent = e.date === today() ? 'How did today feel?' : 'How did that day feel?'; changed(); } };
  q('#books') && (q('#books').onclick = (ev) => { const c = ev.target.closest('[data-b]'); if (!c) return; toggle(e.bookIds, c.dataset.b, c); const fb = bookById(e.bookIds[0]); q('#greet').textContent = fb ? `dear; ${fb.name},` : 'dear; me,'; changed(); });
  q('#ppl') && (q('#ppl').onclick = (ev) => { const c = ev.target.closest('[data-p]'); if (!c) return; toggle(e.peopleIds, c.dataset.p, c); changed(); });
  $app.querySelector('.mood').onclick = (ev) => { const b = ev.target.closest('[data-m]'); if (!b) return; e.mood = e.mood === b.dataset.m ? null : b.dataset.m; $app.querySelectorAll('.mood button').forEach(x => x.setAttribute('aria-pressed', x.dataset.m === e.mood)); changed(); };
  q('#done').onclick = async () => { await closeWriter(); history.length > 1 ? history.back() : go('#/home'); };
  q('#addphoto').onchange = async (ev) => {
    for (const f of ev.target.files) {
      const m = { id: uid(), entryId: e.id, kind: 'photo', blob: f, mime: f.type, name: f.name, createdAt: new Date().toISOString() };
      writer.media.push(m); await ensureSaved(); await DB.put('media', m);
    }
    ev.target.value = ''; drawMedia(); markSaved();
  };
  q('#recbtn').onclick = () => toggleRecording();
  q('#del') && (q('#del').onclick = async () => {
    if (await confirmSheet('Delete this memory?', 'It will be removed from every book, with its photos and voice notes. This can’t be undone.', 'Delete', true)) {
      await deleteEntry(e.id); writer = null; await load(); toast('Memory deleted'); go('#/home');
    }
  });
  drawMedia();
  if (params.get('voice') === '1') q('#recbtn').focus();
}
function toggle(arr, id, chip) {
  const i = arr.indexOf(id); if (i >= 0) arr.splice(i, 1); else arr.push(id);
  chip.setAttribute('aria-pressed', i < 0);
}
async function drawMedia() {
  const box = $app.querySelector('#mediabox'); if (!box || !writer) return;
  const photos = writer.media.filter(m => m.kind === 'photo'), voices = writer.media.filter(m => m.kind === 'voice');
  box.innerHTML = `${photos.length ? `<div class="media">${photos.map(m => `<div class="ph"><img data-media="${m.id}" alt="Photo"><button class="x" data-rm="${m.id}" aria-label="Remove photo">×</button></div>`).join('')}</div>` : ''}
    ${voices.map((m, i) => `<div class="voice">${icon('mic', 18)}<audio controls preload="metadata" data-audio="${m.id}"></audio><button class="iconbtn" data-rm="${m.id}" aria-label="Remove voice note ${i + 1}">×</button></div>`).join('')}`;
  for (const m of writer.media) {
    const u = await mediaUrl(m);
    const el = box.querySelector(`[data-media="${m.id}"],[data-audio="${m.id}"]`); if (el) el.src = u;
  }
  box.onclick = async (ev) => {
    const b = ev.target.closest('[data-rm]'); if (!b) return;
    if (!(await confirmSheet('Remove this?', 'It will be deleted from this memory.', 'Remove', true))) return;
    await DB.del('media', b.dataset.rm); writer.media = writer.media.filter(m => m.id !== b.dataset.rm); drawMedia();
  };
}
async function toggleRecording() {
  const btn = $app.querySelector('#recbtn');
  if (writer.rec) { writer.rec.stop(); return; }
  if (!navigator.mediaDevices || !window.MediaRecorder) { toast('Voice notes aren’t supported in this browser.'); return; }
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
  catch (_) { toast('dear; needs microphone permission to record. You can allow it in Settings.'); return; }
  const type = MediaRecorder.isTypeSupported('audio/mp4') ? 'audio/mp4' : (MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '');
  const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
  const chunks = []; const started = Date.now();
  rec.ondataavailable = (ev) => ev.data.size && chunks.push(ev.data);
  rec.onstop = async () => {
    stream.getTracks().forEach(t => t.stop()); clearInterval(writer && writer.recTick);
    const w = writer; if (!w) return; w.rec = null;
    btn.classList.remove('rec'); btn.innerHTML = `${icon('mic', 18)} Voice`;
    const blob = new Blob(chunks, { type: rec.mimeType || type || 'audio/mp4' });
    if (!blob.size) return;
    const m = { id: uid(), entryId: w.e.id, kind: 'voice', blob, mime: blob.type, seconds: Math.round((Date.now() - started) / 1000), createdAt: new Date().toISOString() };
    w.media.push(m); await ensureSaved(); await DB.put('media', m); drawMedia(); markSaved();
  };
  rec.start(1000); writer.rec = rec;
  btn.classList.add('rec');
  const tick = () => { const s = Math.round((Date.now() - started) / 1000); btn.innerHTML = `${icon('stop', 18)} Stop · ${Math.floor(s / 60)}:${pad(s % 60)}`; };
  tick(); writer.recTick = setInterval(tick, 1000);
}
async function ensureSaved() { if (writer && !writer.saved) { await saveEntry(writer.e); writer.saved = true; } }
function markSaved() { const s = $app.querySelector('#saved'); if (s) s.textContent = 'Saved'; }
async function flush() {
  if (!writer || !writer.dirty) return;
  const e = writer.e; e._mediaCount = writer.media.length;
  if (!writer.saved && !hasContent(e)) return;
  writer.dirty = false;
  await saveEntry(e); writer.saved = true; markSaved();
}
async function closeWriter() {
  if (!writer) return;
  if (writer.rec) { const r = writer.rec; await new Promise(res => { r.addEventListener('stop', () => setTimeout(res, 50), { once: true }); r.stop(); }); }
  clearTimeout(writer.timer);
  const w = writer;
  await flush();
  // A saved entry that is now completely empty is removed.
  if (w.saved && !(w.e.title || '').trim() && !(w.e.body || '').trim() && !w.e.mood && !w.media.length) await deleteEntry(w.e.id);
  writer = null;
  await load();
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
window.addEventListener('pagehide', () => flush());

// ---------- books ----------
function renderBooks() {
  const counts = {}; S.entries.forEach(e => (e.bookIds || []).forEach(id => counts[id] = (counts[id] || 0) + 1));
  $app.innerHTML = `<main class="screen">
    ${header('Your books')}
    <p class="muted">One memory can sit in several books. Change it once and it changes everywhere.</p>
    <div class="shelf" style="margin-top:16px">
      ${S.books.map(b => { const dark = b.color === '#30312D'; return `<button class="cover" data-go="#/book/${b.id}" style="background-color:${b.color};color:${dark ? '#F8F6F1' : '#30312D'}"><span><span class="wm">dear;</span><span class="serif" style="display:block">${esc(b.name)}</span></span><span class="n">${counts[b.id] || 0} memor${counts[b.id] === 1 ? 'y' : 'ies'}</span></button>`; }).join('')}
      <button class="cover add" id="addbook">+ New book</button>
    </div>
    <p class="lbl">Print or export</p>
    <div class="card"><p style="margin:0 0 8px">Printing books isn’t in this trial yet. You can export everything as a file in Settings.</p><button class="btn ghost" data-go="#/settings">Export a backup</button></div>
  </main>${tabs('books')}`;
  $app.querySelector('#addbook').onclick = () => bookSheet();
}
function bookSheet(book) {
  sheet(`<h2>${H(book ? 'Edit book' : 'A new book')}</h2>
    <label class="field"><span>dear; …</span><input id="bn" value="${esc(book ? book.name : '')}" placeholder="e.g. Freddie, us, our roots"></label>
    <p class="small muted" style="margin:0 0 6px">Cover</p>
    <div class="chips" id="cc">${COVER_COLOURS.map(c => `<button class="chip" data-c="${c}" aria-label="Cover colour" aria-pressed="${(book ? book.color : COVER_COLOURS[0]) === c}" style="width:44px;padding:0;background:${c}"></button>`).join('')}</div>
    <div class="row" style="margin-top:20px"><button class="btn ghost" data-x>Cancel</button><button class="btn" data-ok>${book ? 'Save' : 'Make book'}</button></div>
    ${book ? '<button class="link" data-del style="margin-top:12px;color:#8A3B2E">Delete this book (memories stay in your journal)</button>' : ''}`,
  (el, close) => {
    let colour = book ? book.color : COVER_COLOURS[0];
    el.querySelector('#cc').onclick = (e) => { const c = e.target.closest('[data-c]'); if (!c) return; colour = c.dataset.c; el.querySelectorAll('#cc .chip').forEach(x => x.setAttribute('aria-pressed', x.dataset.c === colour)); };
    el.querySelector('[data-x]').onclick = close;
    el.querySelector('[data-ok]').onclick = async () => {
      const n = el.querySelector('#bn').value.trim(); if (!n) return;
      if (book) { book.name = n; book.color = colour; await DB.put('books', book); } else await addBook(n, { color: colour });
      close(); await load(); route();
    };
    const d = el.querySelector('[data-del]');
    d && (d.onclick = async () => {
      close();
      if (!(await confirmSheet('Delete this book?', 'The book is removed. Its memories stay in your journal and any other books.', 'Delete book', true))) return;
      for (const e of S.entries.filter(x => (x.bookIds || []).includes(book.id))) { e.bookIds = e.bookIds.filter(id => id !== book.id); await saveEntry(e); }
      await DB.del('books', book.id); await load(); go('#/books');
    });
  });
}
function renderBook(id) {
  const b = bookById(id); if (!b) return go('#/books');
  const list = S.entries.filter(e => (e.bookIds || []).includes(id)).sort((a, c) => a.date.localeCompare(c.date));
  const person = b.personId ? personById(b.personId) : null;
  $app.innerHTML = `<main class="screen">
    ${header('', { back: 'Books', extra: '<button class="link" id="edit">Edit</button>' })}
    <div style="margin:18px 0 6px;font-size:28px">${wordmark(b.name)}</div>
    <p class="muted" style="margin:0">${list.length} memor${list.length === 1 ? 'y' : 'ies'}${person && person.birthday ? ` · ${esc(person.name)} is ${ageOn(person.birthday)}` : ''}</p>
    <button class="btn block" style="margin:16px 0" data-go="#/write/new?book=${b.id}">Write in this book</button>
    ${list.length ? list.map(e => { const a = person && person.birthday ? ageOn(person.birthday, e.date) : null; return (a !== null && a >= 0 ? `<p class="small muted" style="margin:14px 0 4px">Age ${a}</p>` : '') + entryCard(e); }).join('') : `<div class="empty"><span class="serif">An empty book.</span>Write a memory, or add one from your journal by ticking this book.</div>`}
  </main>${tabs('books')}`;
  hydrateThumbs();
  $app.querySelector('#edit').onclick = () => bookSheet(b);
}

// ---------- people ----------
function renderPeople() {
  $app.innerHTML = `<main class="screen">
    ${header('Your people')}
    <div style="margin-top:14px">${S.people.map(p => { const n = S.entries.filter(e => (e.peopleIds || []).includes(p.id) || S.books.some(b => b.personId === p.id && (e.bookIds || []).includes(b.id))).length; const a = ageOn(p.birthday); return `<button class="person" data-go="#/person/${p.id}"><span class="av serif" style="background:${p.color || '#B5BDAC'}">${esc(p.name[0] || '?')}</span><span style="flex:1"><span class="serif">${esc(p.name)}</span><span class="small muted">${[p.relation, a !== null && a >= 0 ? 'age ' + a : '', n + ' memor' + (n === 1 ? 'y' : 'ies')].filter(Boolean).map(esc).join(' · ')}</span></span></button>`; }).join('') || `<div class="empty"><span class="serif">No one here yet.</span>Add the people you write about.</div>`}</div>
    <button class="btn ghost block" style="margin-top:14px" id="addp">Add a person</button>
  </main>${tabs('people')}`;
  $app.querySelector('#addp').onclick = () => personSheet();
}
function personSheet(p) {
  sheet(`<h2>${H(p ? 'Edit ' + p.name : 'Add a person')}</h2>
    <label class="field"><span>Name</span><input id="pn" value="${esc(p ? p.name : '')}" autocomplete="off"></label>
    <label class="field"><span>Who they are to you (optional)</span><input id="pr" value="${esc(p ? p.relation : '')}" placeholder="e.g. Son, Partner, Mum"></label>
    <label class="field"><span>Birthday (optional)</span><input id="pb" type="date" value="${esc(p ? p.birthday : '')}"></label>
    ${p ? '' : '<label class="row" style="min-height:44px;gap:10px"><input type="checkbox" id="pbook" checked style="flex:none;width:22px;height:22px"><span>Give them their own book</span></label>'}
    <div class="row" style="margin-top:16px"><button class="btn ghost" data-x>Cancel</button><button class="btn" data-ok>Save</button></div>
    ${p ? '<button class="link" data-del style="margin-top:12px;color:#8A3B2E">Remove this person</button>' : ''}`,
  (el, close) => {
    el.querySelector('[data-x]').onclick = close;
    el.querySelector('[data-ok]').onclick = async () => {
      const name = el.querySelector('#pn').value.trim(); if (!name) return;
      const rec = p || { id: uid(), color: COVER_COLOURS[(S.people.length + 1) % 5], createdAt: new Date().toISOString() };
      rec.name = name; rec.relation = el.querySelector('#pr').value.trim(); rec.birthday = el.querySelector('#pb').value;
      await DB.put('people', rec);
      if (!p && el.querySelector('#pbook').checked) await addBook(name, { personId: rec.id });
      if (p) { const pb = S.books.find(b => b.personId === p.id); if (pb && pb.name !== name) { pb.name = name; await DB.put('books', pb); } }
      close(); await load(); route();
    };
    const d = el.querySelector('[data-del]');
    d && (d.onclick = async () => {
      close();
      if (!(await confirmSheet(`Remove ${p.name}?`, 'They’re removed from People. Memories and their book stay.', 'Remove', true))) return;
      for (const e of S.entries.filter(x => (x.peopleIds || []).includes(p.id))) { e.peopleIds = e.peopleIds.filter(id => id !== p.id); await saveEntry(e); }
      for (const b of S.books.filter(b => b.personId === p.id)) { b.personId = null; await DB.put('books', b); }
      await DB.del('people', p.id); await load(); go('#/people');
    });
  });
}
function renderPerson(id) {
  const p = personById(id); if (!p) return go('#/people');
  const pb = S.books.find(b => b.personId === id);
  const list = S.entries.filter(e => (e.peopleIds || []).includes(id) || (pb && (e.bookIds || []).includes(pb.id)));
  const a = ageOn(p.birthday);
  $app.innerHTML = `<main class="screen">
    ${header('', { back: 'People', extra: '<button class="link" id="edit">Edit</button>' })}
    <div class="row" style="margin-top:16px;gap:14px"><span class="av serif" style="flex:none;width:64px;height:64px;border-radius:32px;font-size:30px;background:${p.color || '#B5BDAC'}">${esc(p.name[0] || '?')}</span>
      <span><span class="serif" style="font-size:30px;display:block;line-height:1.1">${esc(p.name)}</span><span class="muted small">${[p.relation, a !== null && a >= 0 ? 'age ' + a : '', p.birthday ? 'born ' + fmtShort(p.birthday) : ''].filter(Boolean).map(esc).join(' · ')}</span></span></div>
    <div class="row" style="margin:18px 0"><button class="btn" data-go="#/write/new?person=${p.id}">Write about ${esc(p.name)}</button>${pb ? `<button class="btn ghost" data-go="#/book/${pb.id}">Their book</button>` : ''}</div>
    ${list.map(entryCard).join('') || `<div class="empty"><span class="serif">No memories yet.</span>Tick ${esc(p.name)} under “Who was there” when you write.</div>`}
  </main>${tabs('people')}`;
  hydrateThumbs();
  $app.querySelector('#edit').onclick = () => personSheet(p);
}

// ---------- the lock ----------
const LOCK_AFTER = 5 * 60000; // lock when dear; has been in the background this long
const MIN_PASS = 10;
let hiddenAt = 0;
const ERR = 'class="small" role="alert" style="color:#8A3B2E;min-height:1.2em;margin:4px 0 8px"';
// A hidden username lets password managers save the passphrase under "dear;".
const PM_USER = '<input type="text" name="username" value="dear;" autocomplete="username" class="sr" tabindex="-1" aria-hidden="true">';

async function afterUnlock() { await DB.sealOldRecords(); await load(); route(); }

function checkNewPass(a, b) {
  if (a.length < MIN_PASS) return `Use at least ${MIN_PASS} characters.`;
  if (a !== b) return 'The two don’t match. Type them again.';
  return '';
}

async function renderLockSetup() {
  let existing = 0;
  try { existing = (await DB.all('entries')).length; } catch (_) {}
  $app.innerHTML = `<main class="screen full">
    <div class="wm" style="font-size:36px;margin:24px 0 0">dear;</div>
    <h1 style="margin:16px 0 8px">${H('First, a lock for your memories.')}</h1>
    <p class="muted">Everything in dear; is locked on this phone with a passphrase only you know. Without it, nobody can read your memories, not even us.</p>
    ${existing ? `<div class="note"><b>The ${existing} memor${existing === 1 ? 'y' : 'ies'} already here will be locked too.</b> It takes a moment.</div>` : ''}
    <form id="f">${PM_USER}
      <label class="field"><span>Passphrase</span><input id="p1" type="password" autocomplete="new-password" required></label>
      <label class="field"><span>Type it again</span><input id="p2" type="password" autocomplete="new-password" required></label>
      <p class="small muted" style="margin:0 0 4px">At least ${MIN_PASS} characters. Three or four everyday words work well, like <i>teapot river tuesday garden</i>.</p>
      <p id="err" ${ERR}></p>
      <button class="btn block" id="go">Lock my memories</button>
    </form>
  </main>`;
  const q = (x) => $app.querySelector(x);
  q('#f').onsubmit = async (ev) => {
    ev.preventDefault();
    const a = q('#p1').value, problem = checkNewPass(a, q('#p2').value);
    if (problem) { q('#err').textContent = problem; return; }
    q('#go').disabled = true; q('#go').textContent = 'Locking…';
    try {
      const { record, code } = await Vault.create(a);
      await DB.setMeta('vault', record);
      await DB.sealOldRecords();
      renderRecoveryCode(code, afterUnlock);
    } catch (err) { q('#err').textContent = 'Couldn’t set the lock: ' + err.message; q('#go').disabled = false; q('#go').textContent = 'Lock my memories'; }
  };
}

function renderRecoveryCode(code, done) {
  $app.innerHTML = `<main class="screen full">
    <h1 style="margin:24px 0 8px">${H('Your recovery code')}</h1>
    <p class="muted">If you ever forget your passphrase, this code is the only other way in. dear; can’t reset it for you.</p>
    <div class="card" style="text-align:center;padding:20px 12px"><code class="rcode">${code.split('-').slice(0, 3).join('-')}-<br>${code.split('-').slice(3).join('-')}</code></div>
    <div style="text-align:center;margin-top:8px"><button class="btn ghost" id="copy">Copy</button></div>
    <p class="small muted">Write it down and keep it with your important papers, or save it in your password manager. Don’t keep it only on this phone.</p>
    <label class="row small" style="margin:18px 0;gap:10px;justify-content:flex-start;align-items:center"><input type="checkbox" id="ok" style="width:22px;height:22px;flex:none"> I’ve saved my recovery code somewhere safe</label>
    <button class="btn block" id="go" disabled>Continue</button>
  </main>`;
  const q = (x) => $app.querySelector(x);
  q('#copy').onclick = async () => { try { await navigator.clipboard.writeText(code); toast('Copied'); } catch (_) { toast('Couldn’t copy. Write it down instead.'); } };
  q('#ok').onchange = () => { q('#go').disabled = !q('#ok').checked; };
  q('#go').onclick = () => done();
}

function renderUnlock() {
  $app.innerHTML = `<main class="screen full" style="display:flex;flex-direction:column;min-height:100dvh">
    <div style="flex:1;display:flex;flex-direction:column;justify-content:center">
      <div class="wm" style="font-size:52px;margin-left:-3px">dea<span class="it" style="letter-spacing:0">r</span>;</div>
      <div class="serif" style="font-size:24px;margin-top:8px">Your memories are locked.</div>
      <form id="f" style="margin-top:32px">${PM_USER}
        <label class="field"><span>Passphrase</span><input id="pw" type="password" autocomplete="current-password" required></label>
        <p id="err" ${ERR}></p>
        <button class="btn block" id="go">Unlock</button>
      </form>
      <div style="text-align:center;margin-top:8px"><button class="link" id="forgot">I forgot my passphrase</button></div>
    </div>
  </main>`;
  const q = (x) => $app.querySelector(x);
  q('#f').onsubmit = async (ev) => {
    ev.preventDefault();
    q('#go').disabled = true; q('#go').textContent = 'Unlocking…'; q('#err').textContent = '';
    const ok = await Vault.unlock(q('#pw').value);
    if (ok) return afterUnlock();
    q('#go').disabled = false; q('#go').textContent = 'Unlock';
    q('#err').textContent = 'That passphrase didn’t open it. Check caps lock and try again.';
    q('#pw').select();
  };
  q('#forgot').onclick = recoverySheet;
}

function recoverySheet() {
  sheet(`<h2>${H('Use your recovery code')}</h2>
    <p class="muted small">Type the code you saved when you set up the lock, then choose a new passphrase.</p>
    <form id="rf">${PM_USER}
      <label class="field"><span>Recovery code</span><input id="rc" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX" required></label>
      <label class="field"><span>New passphrase</span><input id="n1" type="password" autocomplete="new-password" required></label>
      <label class="field"><span>Type it again</span><input id="n2" type="password" autocomplete="new-password" required></label>
      <p id="rerr" ${ERR}></p>
      <button class="btn block" id="rgo">Unlock and save</button>
    </form>
    <p class="small muted" style="margin-top:18px">Lost both? Your memories can’t be opened without one of them. You can restore a backup made with a passphrase you remember, after starting again.</p>
    <button class="btn danger block" id="wipe">Delete everything and start again</button>`,
  (el, close) => {
    const q = (x) => el.querySelector(x);
    q('#rf').onsubmit = async (ev) => {
      ev.preventDefault();
      const a = q('#n1').value, problem = checkNewPass(a, q('#n2').value);
      if (problem) { q('#rerr').textContent = problem; return; }
      q('#rgo').disabled = true; q('#rgo').textContent = 'Checking…';
      const r = await Vault.rekey(q('#rc').value, { passphrase: a });
      if (!r) { q('#rerr').textContent = 'That code didn’t open it. Check each group of four.'; q('#rgo').disabled = false; q('#rgo').textContent = 'Unlock and save'; return; }
      await DB.setMeta('vault', r.record);
      await Vault.unlock(a); close(); toast('New passphrase saved'); afterUnlock();
    };
    q('#wipe').onclick = async () => {
      close();
      if (!(await confirmSheet('Delete everything?', 'Every locked memory, photo, voice note, book and person on this phone will be deleted for good. This can’t be undone.', 'Delete everything', true))) return;
      await wipeAll();
    };
  });
}

async function wipeAll() {
  await DB.wipe(); urls.forEach(u => URL.revokeObjectURL(u)); urls.clear();
  Vault.lock(); Vault.setRecord(null);
  S = { entries: [], books: [], people: [], name: '', lastExport: null, onboarded: false };
  go('#/welcome');
}

async function lockNow() {
  if (!Vault.unlocked) return;
  if (writer) await closeWriter();
  Vault.lock(); urls.forEach(u => URL.revokeObjectURL(u)); urls.clear();
  document.querySelectorAll('.sheet-bg').forEach(x => x.remove());
  S = { entries: [], books: [], people: [], name: '', lastExport: null, onboarded: S.onboarded };
  route();
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') hiddenAt = Date.now();
  else if (hiddenAt && Date.now() - hiddenAt > LOCK_AFTER) { hiddenAt = 0; lockNow(); }
});

// Asks for the passphrase or recovery code of a backup made with a different lock.
function askBackupKey(j) {
  return new Promise((resolve) => {
    let settled = false;
    const close = sheet(`<h2>${H('Unlock this backup')}</h2>
      <p class="muted small">This backup was locked on ${fmtShort(j.exportedAt.slice(0, 10))} with a different passphrase. Type that passphrase, or the recovery code from then.</p>
      <form id="bf"><label class="field"><span>Passphrase or recovery code</span><input id="bp" type="password" autocomplete="off" required></label>
      <p id="berr" ${ERR}></p>
      <div class="row"><button type="button" class="btn ghost" id="bno">Cancel</button><button class="btn" id="bgo">Unlock</button></div></form>`,
    (el, closeIt) => {
      const q = (x) => el.querySelector(x);
      q('#bno').onclick = () => { settled = true; closeIt(); resolve(null); };
      q('#bf').onsubmit = async (ev) => {
        ev.preventDefault(); q('#bgo').disabled = true; q('#berr').textContent = '';
        const k = await Vault.openOther(j.vault, q('#bp').value);
        q('#bgo').disabled = false;
        if (!k) { q('#berr').textContent = 'That didn’t open it. Try again.'; return; }
        settled = true; closeIt(); resolve(k);
      };
    });
    // Tapping outside the sheet also cancels.
    const bg = document.querySelector('.sheet-bg:last-of-type');
    if (bg) new MutationObserver((_, obs) => { if (!bg.isConnected) { obs.disconnect(); if (!settled) resolve(null); } }).observe(document.body, { childList: true });
    void close;
  });
}

// ---------- settings, export, restore ----------
const extFor = (mime, kind) => ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/heic': 'heic', 'image/heif': 'heif', 'image/webp': 'webp', 'image/gif': 'gif', 'audio/mp4': 'm4a', 'audio/webm': 'webm', 'audio/mpeg': 'mp3', 'audio/aac': 'aac' }[(mime || '').split(';')[0]] || (kind === 'voice' ? 'm4a' : 'jpg'));
const safeName = (s) => String(s).replace(/[\\/:*?"<>|\n\r]+/g, ' ').trim().slice(0, 60) || 'memory';
const mediaMetaOf = (m, file) => ({ id: m.id, entryId: m.entryId, kind: m.kind, mime: m.mime, name: m.name || null, seconds: m.seconds || null, createdAt: m.createdAt, file });

// The usual backup: everything inside is encrypted with your lock, so it is safe
// to keep in iCloud Drive or Google Drive. It opens in dear; with the passphrase
// or recovery code that was set when it was made.
async function buildLockedExport() {
  const [entries, books, people, metas] = await Promise.all([DB.all('entries'), DB.all('books'), DB.all('people'), DB.all('media', { meta: true })]);
  const files = [];
  const mediaMeta = metas.map(m => mediaMetaOf(m, `media/${m.id}.locked`));
  for (const m of metas) { // one at a time, so big libraries don't fill memory twice over
    const full = await DB.get('media', m.id);
    files.push({ name: `media/${m.id}.locked`, data: await Vault.seal(new Uint8Array(await full.blob.arrayBuffer())) });
  }
  const j = { app: 'dear;', format: 2, locked: true, version: VERSION, exportedAt: new Date().toISOString(), keyId: Vault.keyId, vault: Vault.record,
    counts: { entries: entries.length, media: metas.length, books: books.length, people: people.length },
    data: await Vault.sealJSON({ name: S.name, entries, books, people, media: mediaMeta }) };
  files.unshift({ name: 'dear-backup.json', data: JSON.stringify(j) });
  files.push({ name: 'README.txt', data: `dear; locked backup, ${new Date().toLocaleString('en-GB')}\n\nEverything in this file is encrypted. Only dear; can open it, with the passphrase you used when you made it, or your recovery code.\n\nTo restore: open dear; → Settings → Restore from a backup, and choose this file.\n` });
  return { blob: await Zip.create(files), counts: j.counts };
}

// A readable copy: plain text and the original photos, for printing or moving
// to another app. Not encrypted.
async function buildReadableExport() {
  const [entries, books, people, media] = await Promise.all([DB.all('entries'), DB.all('books'), DB.all('people'), DB.all('media')]);
  const files = [];
  const mediaMeta = media.map(m => mediaMetaOf(m, `media/${m.id}.${extFor(m.mime, m.kind)}`));
  const data = { app: 'dear;', format: 1, version: VERSION, exportedAt: new Date().toISOString(), name: S.name, entries, books, people, media: mediaMeta };
  files.push({ name: 'dear-backup.json', data: JSON.stringify(data, null, 2) });
  const bName = (id) => (books.find(b => b.id === id) || {}).name;
  const pName = (id) => (people.find(p => p.id === id) || {}).name;
  for (const e of entries.sort((a, b) => a.date.localeCompare(b.date))) {
    const mm = mediaMeta.filter(m => m.entryId === e.id);
    const txt = [`${fmtLong(e.date)}`, e.title ? `\n${e.title}\n` : '', e.body || '', '',
      (e.bookIds || []).length ? `Books: ${(e.bookIds || []).map(bName).filter(Boolean).map(n => 'dear; ' + n).join(', ')}` : '',
      (e.peopleIds || []).length ? `People: ${(e.peopleIds || []).map(pName).filter(Boolean).join(', ')}` : '',
      e.mood ? `Mood: ${e.mood}` : '',
      mm.length ? `Attachments:\n${mm.map(m => '  ' + m.file).join('\n')}` : ''].filter(x => x !== '').join('\n');
    files.push({ name: `entries/${e.date} ${safeName(e.title || (e.body || '').split('\n')[0] || 'memory')} ${e.id.slice(0, 4)}.txt`, data: txt + '\n' });
  }
  for (const m of media) files.push({ name: `media/${m.id}.${extFor(m.mime, m.kind)}`, data: m.blob });
  files.push({ name: 'README.txt', data: `dear; readable copy, ${new Date().toLocaleString('en-GB')}\n\nThis copy is NOT encrypted. Anyone with this file can read it. Delete it once you have printed or moved what you need.\n\nentries/  every memory as plain text, one file each, by date\nmedia/    the original photos and voice recordings\ndear-backup.json  everything else (books, people, dates, moods), used to restore into dear;\n` });
  return { blob: await Zip.create(files), counts: { entries: entries.length, media: media.length } };
}

// Opens a backup of either kind. Returns null if the person cancels.
async function openBackup(file) {
  const z = await Zip.read(file);
  const json = z.get('dear-backup.json');
  if (!json) throw new Error('This isn’t a dear; backup file.');
  const j = JSON.parse(new TextDecoder().decode(json));
  if (j.app !== 'dear;') throw new Error('This isn’t a dear; backup file.');
  if (j.format === 1) {
    return { data: j, exportedAt: j.exportedAt, locked: false, missing: j.media.filter(m => !z.get(m.file)), bytes: async (m) => z.get(m.file) };
  }
  if (j.format !== 2) throw new Error('This backup was made by a newer dear;. Update the app first.');
  let open;
  if (j.keyId === Vault.keyId) open = { json: Vault.openJSON, bytes: Vault.open };
  else {
    const k = await askBackupKey(j);
    if (!k) return null;
    open = { json: (s) => Vault.openJSONWith(k, s), bytes: (b) => Vault.openWith(k, b) };
  }
  const data = await open.json(j.data);
  return { data, exportedAt: j.exportedAt, locked: true, missing: data.media.filter(m => !z.get(m.file)), bytes: (m) => open.bytes(z.get(m.file)) };
}

async function restoreFrom(f) {
  try {
    const b = await openBackup(f);
    if (!b) return;
    const { data, missing } = b;
    if (missing.length) { toast(`${missing.length} files are missing from this backup.`); return; }
    if (!(await confirmSheet('Restore this backup?', `It adds ${data.entries.length} memories from ${fmtShort(b.exportedAt.slice(0, 10))}. Memories already on this phone are kept; if the same memory is in both, the backup’s version is used. Everything is locked with your current passphrase.`, 'Restore'))) return;
    for (const x of data.books) await DB.put('books', x);
    for (const p of data.people) await DB.put('people', p);
    for (const e of data.entries) await DB.put('entries', e);
    for (const m of data.media) {
      const bytes = await b.bytes(m);
      await DB.put('media', { id: m.id, entryId: m.entryId, kind: m.kind, mime: m.mime, name: m.name, seconds: m.seconds, createdAt: m.createdAt, blob: new Blob([bytes], { type: m.mime }) });
    }
    if (data.name && !S.name) await DB.setMeta('name', data.name);
    await DB.setMeta('onboarded', true);
    await load(); toast('Backup restored'); go('#/home');
  } catch (err) { toast(err.message); }
}

function passSheet(title, text, fields, action, onDone) {
  sheet(`<h2>${H(title)}</h2><p class="muted small">${esc(text)}</p>
    <form id="sf">${PM_USER}
      <label class="field"><span>Current passphrase</span><input id="cur" type="password" autocomplete="current-password" required></label>
      ${fields ? `<label class="field"><span>New passphrase</span><input id="n1" type="password" autocomplete="new-password" required></label>
      <label class="field"><span>Type it again</span><input id="n2" type="password" autocomplete="new-password" required></label>` : ''}
      <p id="serr" ${ERR}></p>
      <div class="row"><button type="button" class="btn ghost" id="sno">Cancel</button><button class="btn" id="sgo">${esc(action)}</button></div>
    </form>`,
  (el, close) => {
    const q = (x) => el.querySelector(x);
    q('#sno').onclick = close;
    q('#sf').onsubmit = async (ev) => {
      ev.preventDefault();
      let opts = { renewCode: true };
      if (fields) {
        const problem = checkNewPass(q('#n1').value, q('#n2').value);
        if (problem) { q('#serr').textContent = problem; return; }
        opts = { passphrase: q('#n1').value };
      }
      q('#sgo').disabled = true; q('#serr').textContent = '';
      const r = await Vault.rekey(q('#cur').value, opts);
      q('#sgo').disabled = false;
      if (!r) { q('#serr').textContent = 'That isn’t your current passphrase.'; return; }
      await DB.setMeta('vault', r.record);
      close(); onDone(r);
    };
  });
}

async function renderSettings() {
  const est = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate().catch(() => null) : null;
  const persisted = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted().catch(() => false) : false;
  const media = await DB.all('media', { meta: true });
  const mb = (n) => (n / 1048576).toFixed(n > 10485760 ? 0 : 1) + ' MB';
  $app.innerHTML = `<main class="screen">
    ${header('Settings & privacy', { back: 'Back' })}
    <p class="lbl">You</p>
    <div class="card"><label class="field" style="margin:0"><span>Your name</span><input id="nm" value="${esc(S.name)}"></label></div>
    <p class="lbl">Lock</p>
    <div class="card">
      <div class="list-row"><span>Memories, photos and voice notes</span><span class="muted">Encrypted</span></div>
      <div class="list-row"><span>Locks itself after</span><span class="muted">5 minutes away</span></div>
      <div class="list-row"><span>Lock set up</span><span class="muted">${Vault.record && Vault.record.createdAt ? fmtShort(Vault.record.createdAt.slice(0, 10)) : '—'}</span></div>
    </div>
    <button class="btn ghost block" style="margin-top:14px" id="locknow">Lock now</button>
    <button class="btn ghost block" style="margin-top:10px" id="chpass">Change passphrase</button>
    <button class="btn ghost block" style="margin-top:10px" id="newcode">Make a new recovery code</button>
    <p class="small muted" style="margin:6px 0 0">Backups you made before a change still open with the passphrase or recovery code you had then.</p>
    <p class="lbl">Your data</p>
    <div class="card">
      <div class="list-row"><span>Memories</span><span class="muted">${S.entries.length}</span></div>
      <div class="list-row"><span>Photos and voice notes</span><span class="muted">${media.length}</span></div>
      <div class="list-row"><span>Space used on this phone</span><span class="muted">${est && est.usage ? mb(est.usage) : '—'}</span></div>
      <div class="list-row"><span>Protected from clean-up</span><span class="muted">${persisted ? 'Yes' : (isStandalone() ? 'Asked' : 'Open from Home Screen')}</span></div>
      <div class="list-row"><span>Last exported</span><span class="muted">${S.lastExport ? fmtShort(S.lastExport.slice(0, 10)) : 'Never'}</span></div>
    </div>
    <div class="note" style="margin-top:10px"><b>Locked and saved on this phone only.</b> Nothing is sent anywhere. If you lose this phone or delete the app, your memories go with it, so export a locked backup now and then and keep it in iCloud Drive or Google Drive.</div>
    <button class="btn block" style="margin-top:14px" id="export">Export a locked backup</button>
    <p class="small muted" style="margin:6px 0 0">One .zip file. Everything inside is encrypted, so it’s safe to keep in the cloud. It opens in dear; with your passphrase or recovery code.</p>
    <button class="btn ghost block" style="margin-top:14px" id="exportplain">Export a readable copy</button>
    <p class="small muted" style="margin:6px 0 0">Plain text and the original photos and recordings, for printing or moving to another app. Not encrypted: delete it when you’re done.</p>
    <button class="btn ghost block" style="margin-top:14px" id="check">Practise a restore</button>
    <p class="small muted" style="margin:6px 0 0">Choose a backup. dear; checks every memory and photo opens, without changing anything.</p>
    <input type="file" id="chkfile" accept=".zip,application/zip" class="sr">
    <button class="btn ghost block" style="margin-top:14px" id="restore">Restore from a backup</button>
    <input type="file" id="resfile" accept=".zip,application/zip" class="sr">
    <p class="lbl">About this trial</p>
    <div class="card small">
      <p style="margin:0 0 8px">dear; trial ${VERSION}. Not in this trial yet: Kids mode, teen mode, sealed letters, handover, printing books, automatic backups, sharing with family, Face ID and AI prompts.</p>
      <p class="muted" style="margin:0">Encryption uses your browser’s built-in Web Crypto (AES-256). Fonts are built in, so dear; works offline and never contacts Google.</p>
    </div>
    <p class="lbl">Start again</p>
    <button class="btn danger block" id="wipe">Delete everything on this phone</button>
    <div class="signoff"><span class="serif">P.S. I love you.</span></div>
  </main>`;
  const q = (s) => $app.querySelector(s);
  q('#nm').onchange = async (e) => { S.name = e.target.value.trim(); await DB.setMeta('name', S.name); toast('Saved'); };
  q('#locknow').onclick = lockNow;
  q('#chpass').onclick = () => passSheet('Change passphrase', 'Your memories stay as they are. Only the passphrase that opens them changes.', true, 'Change', () => toast('New passphrase saved'));
  q('#newcode').onclick = () => passSheet('New recovery code', 'Your old recovery code stops working on this phone once you have the new one.', false, 'Make code', (r) => renderRecoveryCode(r.code, () => go('#/settings')));
  const doExport = async (btn, plain) => {
    const label = btn.textContent;
    if (plain && !(await confirmSheet('Export a readable copy?', 'This file is not encrypted. Anyone who gets it can read every memory and see every photo. Keep it off shared and cloud folders, and delete it when you’re done.', 'Export readable copy'))) return;
    btn.disabled = true; btn.textContent = 'Preparing…';
    try {
      const { blob, counts } = plain ? await buildReadableExport() : await buildLockedExport();
      const fname = `dear-${plain ? 'readable' : 'backup'}-${today()}.zip`;
      const file = new File([blob], fname, { type: 'application/zip' });
      let shared = false;
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], title: plain ? 'dear; readable copy' : 'dear; backup' }); shared = true; }
        catch (err) { if (err.name === 'AbortError') { btn.disabled = false; btn.textContent = label; return; } }
      }
      if (!shared) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fname; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
      if (!plain) { const now = new Date().toISOString(); await DB.setMeta('lastExport', now); S.lastExport = now; }
      toast(`Exported ${counts.entries} memories and ${counts.media} files`);
      renderSettings();
    } catch (err) { toast('Export failed: ' + err.message); btn.disabled = false; btn.textContent = label; }
  };
  q('#export').onclick = () => doExport(q('#export'), false);
  q('#exportplain').onclick = () => doExport(q('#exportplain'), true);
  q('#check').onclick = () => q('#chkfile').click();
  q('#chkfile').onchange = async (ev) => {
    const f = ev.target.files[0]; ev.target.value = ''; if (!f) return;
    try {
      const b = await openBackup(f);
      if (!b) return;
      const { data, missing } = b;
      let damaged = 0;
      for (const m of data.media) { if (missing.includes(m)) continue; try { await b.bytes(m); } catch (_) { damaged++; } }
      const bad = missing.length + damaged;
      sheet(`<h2>${H(bad ? 'Something’s missing' : 'Your backup works')}</h2>
        <p>${data.entries.length} memories, ${data.media.length} photos and voice notes, ${data.books.length} books and ${data.people.length} people, from ${fmtShort(b.exportedAt.slice(0, 10))}${b.locked ? ', locked' : ', not encrypted'}.</p>
        <p class="muted">${bad ? `${bad} file${bad > 1 ? 's are' : ' is'} missing or damaged. Make a new backup.` : 'Every file opened and matched its check. Nothing in your journal changed.'}</p>
        <button class="btn block" data-x>Done</button>`, (el, close) => { el.querySelector('[data-x]').onclick = close; });
    } catch (err) { toast(err.message); }
  };
  q('#restore').onclick = () => q('#resfile').click();
  q('#resfile').onchange = async (ev) => { const f = ev.target.files[0]; ev.target.value = ''; if (f) await restoreFrom(f); };
  q('#wipe').onclick = async () => {
    if (!(await confirmSheet('Delete everything?', 'Every memory, photo, voice note, book and person on this phone will be deleted, and the lock with them. Export first if you want to keep them. This can’t be undone.', 'Delete everything', true))) return;
    await wipeAll();
  };
}

// ---------- start ----------
(async function start() {
  try { Vault.setRecord(await DB.getMeta('vault', null)); if (!window.crypto || !crypto.subtle) throw new Error('This browser can’t encrypt. Open dear; over https in Safari or Chrome.'); } catch (err) {
    $app.innerHTML = `<main class="screen full"><h1>${H('Something went wrong')}</h1><p>dear; couldn’t open its storage on this phone. If you’re in Private Browsing, open it in a normal tab or from the Home Screen.</p><p class="small muted">${esc(err.message)}</p></main>`;
    return;
  }
  route();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();

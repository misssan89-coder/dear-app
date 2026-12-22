// dear; — trial web app. Everything is stored on this device only.
'use strict';

const $app = document.getElementById('app');
const VERSION = '0.8.7';
const COVER_COLOURS = ['#E3DBCE', '#B5BDAC', '#A8B6C2', '#A99B8F', '#C0C4C7', '#30312D', '#2F3E52', '#3E5443', '#8A4B3A', '#5A4E6B'];
const LIGHT_COVERS = 6; // new books cycle through the first six (the original colours)
const DARK_COVERS = ['#30312D', '#2F3E52', '#3E5443', '#8A4B3A', '#5A4E6B'];
// The three looks someone can pick at setup (and later in Settings → Look). They decide the colours new books start in.
const LOOKS = {
  soft: { name: 'Soft', line: 'Light pastel books', covers: ['#E3DBCE', '#B5BDAC', '#A8B6C2', '#A99B8F', '#C0C4C7', '#30312D'] },
  classic: { name: 'Classic', line: 'Charcoal, navy, forest and linen', covers: ['#30312D', '#E3DBCE', '#2F3E52', '#C0C4C7', '#3E5443', '#8A4B3A'] },
  dark: { name: 'Dark', line: 'Deep books and dark mode', covers: ['#30312D', '#2F3E52', '#3E5443', '#8A4B3A', '#5A4E6B'] },
};
const lookCovers = () => (LOOKS[S.coverStyle] || LOOKS.soft).covers;
const lookPreview = (k) => `<span class="lookbooks" aria-hidden="true">${LOOKS[k].covers.slice(0, 4).map(c => `<i style="background:${c}"></i>`).join('')}</span>`;
const coverInk = (c) => DARK_COVERS.includes(c) ? '#F8F6F1' : '#30312D';
function applyTheme(t) {
  const dark = t === 'dark' || (t === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = dark ? '#1D1E1B' : '#F8F6F1';
  try { localStorage.setItem('dear-theme', t); } catch (e) {}
}
if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => { if ((S.theme || 'light') === 'auto') applyTheme('auto'); });
const MOODS = ['Great', 'Good', 'Okay', 'Tough', 'Low'];
// Questions, in sets: for today, and the deeper ones a life story needs. PROMPTS is every question, for "today's question" and "Ask me another".
const PROMPT_SETS_EN = [
  ['Today', ['What made you smile today?',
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
  'Write down a conversation from today, word for word.'
  ]],
  ['Childhood', [
    'What is your earliest memory? Write down everything you can still see.',
    'Describe the home you grew up in, room by room.',
    'Who looked after you when you were small, and what were they like?',
    'What did you play, and who did you play with?',
    'What did you get in trouble for as a child?',
    'What was a normal Sunday like when you were young?',
    'What did you want to be when you grew up, and why?',
    'Which smell takes you straight back to being a child?',
  ]],
  ['Growing up', [
    'Who was your best friend at school, and what happened to them?',
    'What was the hardest thing about being a teenager for you?',
    'When did you first feel like a grown-up?',
    'What was your first job, and what did you learn from it?',
    'Describe the first place you lived on your own.',
    'What music did you love at sixteen?',
    'Who believed in you before you believed in yourself?',
  ]],
  ['Family history', [
    'What do you know about where your grandparents grew up?',
    'Which family story gets told again and again? Write it the way it’s told.',
    'What did your parents do for work, and how did they feel about it?',
    'What recipe has been passed down in your family, and who made it best?',
    'How did your parents meet?',
    'Is there a family member you never met but wish you had? What do you know about them?',
    'What traditions did your family keep, and which ones have you kept?',
    'What languages were spoken at home, and what words do you still use?',
  ]],
  ['Love and friendship', [
    'How did you meet the person you love? Start from the very first moment.',
    'Who has been a friend to you for the longest, and why has it lasted?',
    'Write about a time someone was kind to you when you needed it.',
    'What is something you never told someone, but wish you had?',
    'Who taught you the most about love?',
    'Describe a friendship that ended, and what it gave you.',
  ]],
  ['Who I am', [
    'What do people get wrong about you?',
    'What are you most proud of in your life so far?',
    'What would you do again exactly the same, and what would you change?',
    'Describe a moment that changed the direction of your life.',
    'What scared you most, and how did you face it?',
    'What small things make you completely happy?',
    'What do you hope your children or grandchildren know about you?',
  ]],
  ['What I believe', [
    'What do you believe that you didn’t believe ten years ago?',
    'What does a good life mean to you?',
    'What advice would you give someone just starting out?',
    'What gets you through hard times?',
    'What do you want to be remembered for?',
    'What is something you’ve forgiven, and how?',
  ]],
  ['Ordinary days', [
    'Describe an ordinary weekday right now, from waking up to going to sleep.',
    'What is in your bag or pockets today, and why?',
    'What does your kitchen look like right now?',
    'What did your walk or drive look like today?',
    'Which small routine would you miss most if it stopped?',
    'What is on your fridge right now, and what is the story of each thing?',
  ]],
];
// The questions in the chosen language (lang/<code>.js), else English.
const PROMPT_SETS = (window.DEAR_PACK && DEAR_PACK.PROMPT_SETS) || PROMPT_SETS_EN;
const PROMPTS = PROMPT_SETS.flatMap(([, qs]) => qs);
const promptSet = (q) => (PROMPT_SETS.find(([, qs]) => qs.includes(q)) || PROMPT_SETS[0])[1];
// For a memory from long ago: a month, a season, a year, or "around" a year, instead of an exact day.
function approxSheet(e, after) {
  const y0 = +e.date.slice(0, 4), cur = e.approx || 'day';
  const kinds = [['day', 'The exact day'], ['month', 'A month'], ['season', 'A season'], ['year', 'A year'], ['around', 'Around a year'], ['between', 'Between two years']];
  sheet(`<h2 style="margin:0 0 4px">${H('When was it?')}</h2><p class="muted small" style="margin:0 0 12px">For memories from long ago. Books and your journal show it the way you choose, like “Summer 1995”, “Around 1980” or “Between 1985 and 1990”.</p>
    <div class="chips" id="apk">${kinds.map(([k, t]) => `<button class="chip" data-k="${k}" aria-pressed="${cur === k}">${t}</button>`).join('')}</div>
    <div id="apf" style="margin-top:14px"></div>
    <button class="btn block" id="apok" style="margin-top:16px">Done</button>`, (el, close) => {
    let kind = cur;
    const yearSel = (id) => `<input id="${id}" type="number" inputmode="numeric" min="1850" max="${new Date().getFullYear()}" value="${y0}" class="search" style="margin:0;max-width:140px">`;
    const fields = () => {
      const m = e.date.slice(5, 7);
      el.querySelector('#apf').innerHTML = kind === 'day' ? `<input type="date" id="apd" value="${e.date}" max="${today()}" class="search" style="margin:0">`
        : kind === 'month' ? `<input type="month" id="apm" value="${e.date.slice(0, 7)}" max="${today().slice(0, 7)}" class="search" style="margin:0">`
        : kind === 'season' ? `<div class="row" style="gap:8px"><select id="aps" class="search" style="margin:0">${APPROX_SEASONS.map(([s, mm]) => `<option value="${mm}" ${mm === m ? 'selected' : ''}>${s[0].toUpperCase() + s.slice(1)}</option>`).join('')}</select>${yearSel('apy')}</div>`
        : kind === 'between' ? `<div class="row" style="gap:8px;align-items:center">${yearSel('apy')}<span class="muted">and</span><input id="apy2" type="number" inputmode="numeric" min="1850" max="${new Date().getFullYear()}" value="${e.approxTo || Math.min(new Date().getFullYear(), y0 + 5)}" class="search" style="margin:0;max-width:140px"></div>`
        : yearSel('apy');
    };
    fields();
    el.querySelector('#apk').onclick = (ev) => { const c = ev.target.closest('[data-k]'); if (!c) return; kind = c.dataset.k; el.querySelectorAll('#apk [data-k]').forEach(x => x.setAttribute('aria-pressed', x.dataset.k === kind)); fields(); };
    el.querySelector('#apok').onclick = () => {
      const v = (id) => (el.querySelector('#' + id) || {}).value;
      const y = String(Math.min(new Date().getFullYear(), Math.max(1850, +v('apy') || y0)));
      delete e.approxTo;
      if (kind === 'day') { if (v('apd')) e.date = v('apd'); delete e.approx; }
      else if (kind === 'between') {
        // Kept under the earlier year so it sorts there; approxTo holds the later one.
        const y2 = Math.min(new Date().getFullYear(), Math.max(1850, +v('apy2') || +y));
        const [a, b] = +y <= y2 ? [+y, y2] : [y2, +y];
        e.date = `${a}-01-01`; e.approx = a === b ? 'year' : 'between'; if (a !== b) e.approxTo = String(b);
      }
      else if (kind === 'month') { if (v('apm')) e.date = v('apm') + '-01'; e.approx = 'month'; }
      else if (kind === 'season') { e.date = `${y}-${v('aps') || '06'}-01`; e.approx = 'season'; }
      else { e.date = `${y}-07-01`; e.approx = kind; }
      if (e.date > today()) e.date = today();
      close(); after();
    };
  });
}
// Pick a kind of question, then go and write it.
function questionSheet() {
  sheet(`<h2 style="margin:0 0 4px">${H('What would you like to write about?')}</h2><p class="muted small" style="margin:0 0 12px">You’ll get a question from that part of your life. Tap “Ask me another” in the writer for a different one.</p>
    <div class="qsets">${PROMPT_SETS.map(([name, qs]) => `<button class="card qset" data-set="${esc(name)}"><span class="serif" style="font-size:19px">${esc(name)}</span><span class="small muted">${esc(qs[0].length > 60 ? qs[0].slice(0, 58) + '…' : qs[0])}</span></button>`).join('')}</div>`, (el, close) => {
    el.querySelector('.qsets').onclick = (ev) => { const b = ev.target.closest('[data-set]'); if (!b) return; const qs = PROMPT_SETS.find(([n]) => n === b.dataset.set)[1]; close(); go('#/write/new?prompt=' + encodeURIComponent(qs[Math.floor(Math.random() * qs.length)])); };
  });
}
const REMEMBER = [
  'Where were you, and who was with you?',
  'What was the weather like, and what were you wearing?',
  'What happened that you would not want to forget?',
];

let S = { entries: [], letters: [], books: [], people: [], name: '', lastExport: null, goals: [], childrenOn: true, teen: false };
const urls = new Map(); // media id -> object URL
let writer = null; // current writer state

// ---------- helpers ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseYmd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => ymd(new Date());
const fmtLong = (s) => parseYmd(s).toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const fmtShort = (s) => parseYmd(s).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' });
// Approximate dates, for memories from long ago: e.approx = 'month' | 'season' | 'year' | 'around' | 'between' (later year in e.approxTo). e.date still holds a real date so everything sorts;
// these show the words instead. Seasons are the UK's: spring from March, summer June, autumn September, winter December.
const APPROX_SEASONS = [['spring', '03'], ['summer', '06'], ['autumn', '09'], ['winter', '12']];
function approxText(e, long) {
  if (!e || !e.approx) return null;
  const y = e.date.slice(0, 4), m = e.date.slice(5, 7);
  if (e.approx === 'year') return y;
  if (e.approx === 'around') return 'Around ' + y;
  if (e.approx === 'between') return long ? `Between ${y} and ${e.approxTo || y}` : `${y}–${e.approxTo || y}`;
  if (e.approx === 'month') return parseYmd(e.date).toLocaleDateString(LOCALE, { month: long ? 'long' : 'short', year: 'numeric' });
  if (e.approx === 'season') { const s = APPROX_SEASONS.find(([, mm]) => mm === m); const w = s ? s[0] : 'summer'; return (long ? w[0].toUpperCase() + w.slice(1) : w[0].toUpperCase() + w.slice(1)) + ' ' + y; }
  return null;
}
const entryDateShort = (e) => approxText(e) || fmtShort(e.date);
const entryDateLong = (e) => approxText(e, true) || fmtLong(e.date);
const MONTHS = LANG === 'en' ? ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  : Array.from({ length: 12 }, (_, m) => { const t = new Date(2024, m, 1).toLocaleDateString(LOCALE, { month: 'long' }); return t[0].toUpperCase() + t.slice(1); });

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
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>',
    cal: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
    heart: '<path d="M12 20s-7-4.5-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.5-7 10-7 10z"/>',
    pen: '<path d="M4 20l4-1 11-11-3-3L5 16l-1 4zM14 6l3 3"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  }[name] || '';
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
}

function toast(msg) {
  document.querySelectorAll('.toast').forEach(x => x.remove());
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
      el.closest('.sheet-bg').addEventListener('click', (e) => { if (e.target === e.currentTarget) resolve(false); });
    });
  });
}

function greeting() {
  const h = new Date().getHours();
  if (window.DEAR_PACK && DEAR_PACK.greeting) return DEAR_PACK.greeting[h < 12 ? 0 : h < 18 ? 1 : 2];
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
let installEvt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; const b = document.getElementById('installbtn'); if (b) b.hidden = false; });
window.addEventListener('appinstalled', () => { installEvt = null; const n = document.getElementById('installnote'); if (n) n.remove(); });
document.addEventListener('click', async (e) => { if (!e.target.closest('#installbtn') || !installEvt) return; const ev = installEvt; installEvt = null; ev.prompt(); try { await ev.userChoice; } catch (_) {} });
const isAndroid = () => /Android/i.test(navigator.userAgent);
const recStart = (rec) => /mp4/.test(rec.mimeType || '') ? rec.start() : rec.start(1000);
const pickAudioType = () => ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg'].find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || '';
const isIOSSafari = () => isIOS() && /Safari/.test(navigator.userAgent) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA|FBAN|FBAV|Instagram|Line\//.test(navigator.userAgent);
// How to put dear; on an iPhone's Home Screen. On newer iPhones Safari's Share button is inside the ··· menu.
const iosInstallSteps = () => isIOSSafari()
  ? ['Tap Safari’s Share button. On newer iPhones, tap the three dots (···) next to the address bar to find it.', 'Scroll down and tap “Add to Home Screen”, then “Add”.', 'Close Safari and open dear; from its new icon.']
  : ['Copy this page’s link and open it in <b>Safari</b>.', 'Tap Safari’s Share button. On newer iPhones, tap the three dots (···) next to the address bar to find it.', 'Tap “Add to Home Screen”, then “Add”, and open dear; from its new icon.'];
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

async function mediaUrl(m) {
  if (!urls.has(m.id)) urls.set(m.id, URL.createObjectURL(m.blob));
  return urls.get(m.id);
}
// A child's age on a day, short: "8m" under two, then "2y".
function ageShort(birthday, onDate) {
  if (!birthday || !onDate) return '';
  const b = parseYmd(birthday), d = parseYmd(onDate);
  let m = (d.getFullYear() - b.getFullYear()) * 12 + d.getMonth() - b.getMonth(); if (d.getDate() < b.getDate()) m--;
  if (m < 0) return '';
  return m < 24 ? m + 'm' : Math.floor(m / 12) + 'y';
}
function ageOn(birthday, onDate) {
  if (!birthday) return null;
  const b = parseYmd(birthday), d = onDate ? parseYmd(onDate) : new Date();
  let a = d.getFullYear() - b.getFullYear();
  if (d.getMonth() < b.getMonth() || (d.getMonth() === b.getMonth() && d.getDate() < b.getDate())) a--;
  return a;
}
// Age from a full birthday, or roughly from just a birth year ("about 60"). Someone who has died: the age they lived to.
function ageText(p, onDate) {
  if (!onDate && p.deathYear) { const by = p.birthday ? +p.birthday.slice(0, 4) : p.birthYear; return by && p.deathYear >= by ? 'lived to about ' + (p.deathYear - by) : ''; }
  if (p.birthday) { const a = ageOn(p.birthday, onDate); return a !== null && a >= 0 ? 'age ' + a : ''; }
  if (!p.birthYear) return '';
  const a = (onDate ? +onDate.slice(0, 4) : new Date().getFullYear()) - p.birthYear;
  return a >= 1 ? 'about ' + a : a === 0 ? 'baby' : '';
}
const bornText = (p) => [p.birthday ? 'born ' + fmtShort(p.birthday) : p.birthYear ? 'born ' + p.birthYear : '', p.deathYear ? 'died ' + p.deathYear : ''].filter(Boolean).join(' · ');
const bookById = (id) => S.books.find(b => b.id === id);
const personById = (id) => S.people.find(p => p.id === id);
const sortNewest = (a, b) => (b.date + (b.createdAt || '')).localeCompare(a.date + (a.createdAt || ''));
const hasContent = (e) => (e.title || '').trim() || (e.body || '').trim() || e.mood || e.fav || (e._mediaCount || 0) > 0;

// ---------- data ----------
const ORDER_TYPED = /(?:\/|#)\s*0*(\d{1,2})\b/;
const stripOrder = (rel) => (rel || '').replace(/\s*(?:\/|#)\s*0*\d{1,2}\b\s*/, ' ').replace(/\s+/g, ' ').trim();
async function load() {
  const [entries, books, people, media] = await Promise.all([DB.all('entries'), DB.all('books'), DB.all('people'), DB.all('media')]);
  const counts = {}, firstPhoto = {};
  media.sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
  for (const m of media) {
    counts[m.entryId] = (counts[m.entryId] || 0) + 1;
    if (m.kind === 'photo' && !firstPhoto[m.entryId]) firstPhoto[m.entryId] = m;
  }
  for (const e of entries) { e._mediaCount = counts[e.id] || 0; e._photo = firstPhoto[e.id] || null; e._voice = media.some(m => m.entryId === e.id && m.kind === 'voice'); }
  entries.sort(sortNewest);
  S.letters = entries.filter(e => e.kind === 'letter');
  S.entries = entries.filter(e => e.kind !== 'letter' && e.kind !== 'private'); // private entries live in private.js, locked
  S.books = books.sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.createdAt.localeCompare(b.createdAt));
  S.people = people.sort((a, b) => a.name.localeCompare(b.name));
  // Older trees typed birth order into "who they are" (e.g. "3rd Uncle /05"). Move it into the birth order box once.
  for (const p of S.people) {
    const m = ORDER_TYPED.exec(p.relation || '');
    if (!m) continue;
    if (!p.birthOrder) p.birthOrder = +m[1];
    p.relation = stripOrder(p.relation);
    await DB.put('people', p);
  }
  S.name = await DB.getMeta('name', '');
  S.lastExport = await DB.getMeta('lastExport', null); S.exportSnooze = await DB.getMeta('exportSnooze', null); S.keepOriginals = await DB.getMeta('keepOriginals', false);
  S.speechOk = await DB.getMeta('speechOk', false);
  S.driveOn = await DB.getMeta('driveOn', false); S.driveLast = await DB.getMeta('driveLast', null);
  S.onboarded = await DB.getMeta('onboarded', false);
  S.goals = await DB.getMeta('goals', []);
  S.childrenOn = await DB.getMeta('childrenOn', true);
  S.teen = await DB.getMeta('teen', false);
  S.hiddenLately = await DB.getMeta('hiddenLately', []);
  S.dates = await DB.getMeta('dates', []); S.nudgesOn = await DB.getMeta('nudgesOn', true); S.myBirthday = await DB.getMeta('myBirthday', ''); S.myBirthOrder = await DB.getMeta('myBirthOrder', null); S.nudgeHidden = await DB.getMeta('nudgeHidden', null); S.theme = await DB.getMeta('theme', 'light'); applyTheme(S.theme); S.coverStyle = await DB.getMeta('coverStyle', 'soft');
  S.appLock = await DB.getMeta('appLock', null);
  { const ml = await DB.getMeta('lang', null); if (ml && LANG_LOCALE[ml] && ml !== LANG && !langChosen()) { setLang(ml); return; } }
  S.kidQs = await DB.getMeta('kidQs', []); // your own questions for Kids mode: {id, q, for: personId or ''}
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
  const b = { id: uid(), name, color: opts.color || lookCovers()[S.books.length % lookCovers().length], personId: opts.personId || null, createdAt: new Date().toISOString(), order: S.books.length };
  await DB.put('books', b); S.books.push(b); return b;
}

// ---------- routing ----------
function go(hash) { if (location.hash === hash) route(); else location.hash = hash; }
window.addEventListener('hashchange', route);

async function route() {
  if (writer && !location.hash.startsWith('#/write')) await closeWriter();
  document.querySelectorAll('.sheet-bg,.viewer').forEach(x => x.remove()); // a new screen closes any open sheet
  const h = location.hash || '#/home';
  const [, name, arg] = h.split('/');
  if (!S.onboarded && name !== 'welcome') return go('#/welcome');
  if (document.body.dataset.kids && name !== 'kids') return go('#/kids');
  window.scrollTo(0, 0);
  switch (name) {
    case 'welcome': return renderWelcome(arg);
    case 'journal': return renderJournal(arg);
    case 'books': return renderBooks();
    case 'book': return renderBook(arg);
    case 'people': return renderPeople(arg);
    case 'person': return renderPerson(arg);
    case 'write': return renderWriter(arg);
    case 'settings': return renderSettings(arg);
    case 'trash': return renderTrash();
    case 'mood': return renderMoods();
    case 'dates': return renderDates();
    case 'review': return renderReview(+arg || new Date().getFullYear());
    case 'plan': return renderPlan(+arg || planYear());
    case 'letter': return renderLetter(arg);
    case 'letters': return renderLetters();
    case 'kids': return renderKids(arg);
    case 'private': return renderPrivate(arg);
    case 'print': return renderPrint(arg);
    case 'preview': return renderPreview(arg);
    case 'read': return renderPreview(arg, true);
    default: return renderHome();
  }
}

function tabs(active) {
  const t = [['home', 'Home'], ['journal', 'Journal'], ['books', 'Books'], ['people', 'People']];
  // Kids mode gets a tab of its own whenever children features are on and there is a child.
  if (S.childrenOn && !S.teen && children().length) t.push(['kids', 'Kids', 'mic']);
  return `<nav class="tabs" aria-label="Main">${t.map(([k, l, ic]) =>
    `<button data-go="#/${k}" ${active === k ? 'aria-current="page"' : ''}>${icon(ic || k)}<span>${l}</span></button>`).join('')}</nav>
    ${active === 'home' ? '' : active === 'people' ? `<button class="fab" data-quickperson aria-label="Add a person">${icon('plus', 26)}</button>` : `<button class="fab" data-go="#/write/new" aria-label="Write a new memory">${icon('plus', 26)}</button>`}`;
}
function header(title, opts = {}) {
  return `<div class="top">${opts.back ? `<button class="back" data-back>${icon('back')}<span>${esc(opts.back)}</span></button>` : `<span>${wordmark()}</span>`}
    <span class="row" style="flex:none;gap:0">${opts.extra || ''}${opts.noGear ? '' : `<button class="iconbtn" data-go="#/settings" aria-label="Settings">${icon('gear')}</button>`}</span></div>
    ${title ? `<h1 style="margin:12px 0 4px">${H(title)}</h1>` : ''}`;
}

// global click delegation
document.addEventListener('click', (e) => {
  const g = e.target.closest('[data-go]');
  if (g) { e.preventDefault(); go(g.dataset.go); return; }
  if (e.target.closest('[data-quickperson]')) { e.preventDefault(); quickPersonSheet(); return; }
  if (e.target.closest('[data-back]')) { e.preventDefault(); history.length > 1 ? history.back() : go('#/home'); }
});

function entryCard(e, opts = {}) {
  // The book's name only helps once there's more than one book to tell apart.
  const books = S.books.filter(b => !b.personId).length > 1 || (e.bookIds || []).some(id => { const b = bookById(id); return b && b.personId; }) ? (e.bookIds || []).map(bookById).filter(Boolean).map(b => b.name) : [];
  const l1 = unfmt(e.body || '').split('\n')[0], cut = l1.length > 60 ? l1.slice(0, 60).replace(/\s+\S*$/, '') + '…' : l1;
  const title = e.title || cut || (e._mediaCount ? 'A photo or voice note' : 'Untitled');
  const ex = e.title ? unfmt(e.body || '') : unfmt(e.body || '').split('\n').slice(1).join(' ');
  return `<button class="entry${e.kind === 'kids' ? ' kidentry' : ''}" data-go="#/write/${e.id}">
    ${e._photo ? `<img class="thumb" data-media="${e._photo.id}" alt="">` : ''}
    <span style="flex:1;min-width:0">${opts.noDate ? '' : `<span class="d">${entryDateShort(e)}${books.length ? ' · ' + books.map(n => 'dear; ' + esc(n)).join(', ') : ''}${e._voice ? ' · voice' : ''}${e.kind === 'kids' ? ` · <b class="kidtag">Kids · ${esc((personById(e.author) || {}).name || 'a child')}${(() => { const k = personById(e.author), a = k && ageShort(k.birthday, e.date); return a ? ' · ' + a : ''; })()}</b>` : ''}</span>`}
    <span class="t">${e.fav ? '★ ' : ''}${esc(title)}</span>${ex ? `<span class="ex">${esc(ex)}</span>` : ''}</span></button>`;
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
const beaver = (pose, size = 72) => `<img class="beaver" src="img/beaver-${pose}.svg" width="${size}" height="${Math.round(size * 0.8)}" alt="" aria-hidden="true">`;

function renderWelcome(step) {
  // First: what your memories become (a page from a finished book), before anything is asked.
  // Very first screen for someone new: their language, with the phone's own already ticked.
  if (!step && !S.onboarded && !langChosen()) {
    let pick = LANG;
    $app.innerHTML = `<main class="screen full langfirst" style="display:flex;flex-direction:column;min-height:100dvh">
      <div class="wm" style="font-size:22px;margin-top:8px">dear;</div>
      <h1 style="margin:22px 0 4px">${H('Choose your language')}</h1>
      <p class="small muted" style="margin:0 0 14px">Elige tu idioma · Choisissez votre langue · Chọn ngôn ngữ · 选择语言 · 言語を選択</p>
      <div class="langlist" role="radiogroup" aria-label="Language">${LANGS.map(([c, n]) => `<button class="langrow" role="radio" aria-checked="${c === LANG}" data-l="${c}" lang="${c}"><span>${n}</span><span class="tick" aria-hidden="true">✓</span></button>`).join('')}</div>
      <p class="small muted" style="margin:12px 0 0">Questions, Kids mode, nudges, Speak to type and dates follow your language. Menus are in English for now. You can change it later in Settings.</p>
      <button class="btn block" id="langgo" style="margin-top:18px">Continue</button>
    </main>`;
    const list = $app.querySelector('.langlist');
    list.onclick = (e) => { const b = e.target.closest('[data-l]'); if (!b) return; pick = b.dataset.l; list.querySelectorAll('[data-l]').forEach(x => x.setAttribute('aria-checked', x.dataset.l === pick)); };
    $app.querySelector('#langgo').onclick = async () => { await setLang(pick); renderWelcome(); };
    return;
  }
  // On an iPhone the Home Screen app keeps its own storage: nothing written in Safari appears there.
  // So a new person is asked to add the icon before they set anything up. They can still carry on in the browser.
  let stayed = false; try { stayed = !!sessionStorage.getItem('dear-stay-browser'); } catch (_) {}
  if (!step && !S.onboarded && isIOS() && !isStandalone() && !renderWelcome.stay && !stayed) {
    $app.innerHTML = `<main class="screen full" style="display:flex;flex-direction:column;min-height:100dvh">
      <div class="wm" style="font-size:22px;margin-top:8px">dear;</div>
      <h1 style="margin:22px 0 8px">${H('First, add dear; to your Home Screen')}</h1>
      <p class="muted" style="margin:0 0 18px">Your memories live inside the icon. Anything written here in the browser won’t appear there, so it’s best to start from the icon.</p>
      <ol class="installsteps">${iosInstallSteps().map(t => `<li>${t}</li>`).join('')}</ol>
      <div style="flex:1"></div>
      <div style="text-align:center;margin-top:24px"><button class="link" id="staybrowser">Carry on in the browser instead</button></div>
    </main>`;
    $app.querySelector('#staybrowser').onclick = () => { renderWelcome.stay = true; try { sessionStorage.setItem('dear-stay-browser', '1'); } catch (_) {} renderWelcome(); };
    return;
  }
  if (!step) {
    $app.innerHTML = `<main class="screen full welcome0" style="display:flex;flex-direction:column;min-height:100dvh">
      <div class="wlang"><label class="sr" for="wlang">Language</label><select id="wlang">${LANGS.map(([c, n]) => `<option value="${c}" ${c === LANG ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      <div style="flex:1;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center">
        <div class="samplepage bookfont hf-classic" aria-hidden="true">
          <div class="pv-run">The summer we moved</div>
          <h3>The blue front door</h3>
          <p class="pv-body dropcap">Mum painted the front door blue the week we arrived, because she said a house should look pleased to see you. I was seven. I sat on the step with a jam sandwich and watched her.</p>
          <div class="pv-folio">12</div>
        </div>
        <div class="serif" style="font-size:30px;line-height:1.15;margin-top:30px">Every life has a story.</div>
        <p class="muted" style="margin:10px 0 0;max-width:330px">Write the moments, big and small. dear; gathers them into books your family can keep, read and print one day.</p>
      </div>
      <button class="btn block" id="begin" style="margin-top:24px">Begin</button>
    </main>`;
    $app.querySelector('#begin').onclick = () => go('#/welcome/name');
    $app.querySelector('#wlang').onchange = (e) => setLang(e.target.value);
    return;
  }
  if (step === '2') {
    $app.innerHTML = `<main class="screen full">
      <div class="top"><button class="back" data-go="#/welcome">${icon('back')}<span>Back</span></button></div>
      <h1 style="margin:16px 0 8px">${H('Who would you like to write to?')}</h1>
      <p class="muted">Each person gets their own book. You can add more people, and their birthdays, later in People.</p>
      <div id="names"></div>
      <div class="row" style="margin-top:8px"><input class="search" id="pname" placeholder="A name, e.g. Mia" autocomplete="off" style="margin:0"><button class="btn ghost" id="addp" style="flex:none">Add</button></div>
      <p class="lbl">Also make these books</p>
      <div class="chips" id="extras">
        ${['me', 'us', 'our roots', 'future me'].map(n => `<button class="chip" aria-pressed="${n === 'me' ? 'true' : 'false'}" data-n="${n}"><span class="wm" style="font-size:11px">dear;</span> <span class="serif">${n}</span></button>`).join('')}
      </div>
      <p class="lbl">Choose a look</p>
      <p class="small muted" style="margin:-2px 0 8px">The colours your books start in. You can change any book’s colour, or this, later in Settings → Look.</p>
      <div class="looks" id="looks" role="radiogroup" aria-label="Look">${Object.keys(LOOKS).map(k => `<button class="look" role="radio" aria-checked="${k === 'classic'}" data-look="${k}">${lookPreview(k)}<span class="lookname">${LOOKS[k].name}</span><span class="small muted">${LOOKS[k].line}</span></button>`).join('')}</div>
      <p class="lbl">Gentle nudges</p>
      <label class="note row" style="gap:12px;align-items:flex-start;cursor:pointer"><input type="checkbox" id="obnudge" checked style="flex:none;width:22px;height:22px;margin-top:2px"><span>Now and then, dear; can show a gentle nudge on Home: a birthday or anniversary coming up, or a question if you haven’t written for a few days. They only appear inside the app. You can turn them off any time in Settings.</span></label>
      <div style="margin-top:32px"><button class="btn block" id="done">Take me home</button></div>
      <div style="text-align:center;margin-top:8px"><button class="link" id="skip">Skip for now</button></div>
    </main>`;
    const names = [], kidSet = new Set();
    const draw = () => {
      $app.querySelector('#names').innerHTML = names.length ? `<div style="margin-top:12px">${names.map((n, i) => `<div class="row" style="gap:10px;min-height:48px;border-bottom:1px solid var(--line)"><span style="flex:1"><span class="wm" style="font-size:11px">dear;</span> <span class="serif" style="font-size:20px">${esc(n)}</span></span><label class="row small" style="flex:none;gap:6px;cursor:pointer"><input type="checkbox" data-kid="${i}" ${kidSet.has(i) ? 'checked' : ''} style="width:20px;height:20px"> My child</label><button class="link" data-i="${i}" aria-label="Remove ${esc(n)}" style="flex:none">×</button></div>`).join('')}</div>` : '';
    };
    const add = () => { const v = $app.querySelector('#pname').value.trim(); if (v) { names.push(v); $app.querySelector('#pname').value = ''; draw(); } };
    $app.querySelector('#addp').onclick = add;
    $app.querySelector('#pname').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } };
    $app.querySelector('#names').onclick = (e) => { const c = e.target.closest('[data-i]'); if (c) { const i = +c.dataset.i; names.splice(i, 1); const k = [...kidSet].filter(x => x !== i).map(x => x > i ? x - 1 : x); kidSet.clear(); k.forEach(x => kidSet.add(x)); draw(); } };
    $app.querySelector('#names').onchange = (e) => { const c = e.target.closest('[data-kid]'); if (c) { c.checked ? kidSet.add(+c.dataset.kid) : kidSet.delete(+c.dataset.kid); } };
    const pickLook = async (k) => {
      S.coverStyle = k; await DB.setMeta('coverStyle', k);
      S.theme = k === 'dark' ? 'dark' : 'light'; applyTheme(S.theme); await DB.setMeta('theme', S.theme);
      $app.querySelectorAll('#looks [data-look]').forEach(x => x.setAttribute('aria-checked', x.dataset.look === k));
    };
    pickLook(S.coverStyle && S.coverStyle !== 'soft' ? S.coverStyle : 'classic');
    $app.querySelector('#looks').onclick = (e) => { const b = e.target.closest('[data-look]'); if (b) pickLook(b.dataset.look); };
    $app.querySelector('#extras').onclick = (e) => { const c = e.target.closest('.chip'); if (c) c.setAttribute('aria-pressed', c.getAttribute('aria-pressed') === 'true' ? 'false' : 'true'); };
    const finish = async (make) => {
      add();
      if (make) {
        const extras = [...$app.querySelectorAll('#extras .chip[aria-pressed=true]')].map(c => c.dataset.n);
        if (extras.includes('me')) await addBook('me', { color: lookCovers()[0] });
        for (const [i, n] of names.entries()) {
          const p = { id: uid(), name: n, relation: '', birthday: '', isChild: kidSet.has(i), color: COVER_COLOURS[(S.people.length + 1) % 5], createdAt: new Date().toISOString() };
          await DB.put('people', p); S.people.push(p);
          // Only a child gets a book of their own (for Kids mode and handing over one day). Everyone else lives in People and joins books as a chapter.
          if (p.isChild) { const b = await addBook(n, { personId: p.id }); if (TEMPLATES['A child’s book']) { b.chapters = TEMPLATES['A child’s book']; await DB.put('books', b); } }
        }
        for (const x of extras.filter(x => x !== 'me')) await addBook(x);
      }
      await DB.setMeta('nudgesOn', $app.querySelector('#obnudge').checked);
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
      <div style="margin-left:-6px">${beaver('wave', 88).replace('class="beaver"','class="beaver" style="margin:0 0 12px"')}</div>
      <div class="wm" style="font-size:52px;margin-left:-3px">dea<span class="it" style="letter-spacing:0">r</span>;</div>
      <div class="serif" style="font-size:24px;margin-top:8px">For everything you hold dear.</div>
      <label class="field" style="margin-top:40px"><span>What should we call you?</span><input id="nm" autocomplete="given-name" value="${esc(S.name)}" placeholder="Your first name"></label>
      <div class="note" style="margin-top:8px"><b>This is a trial.</b> Everything you write is saved on this phone (iPhone or Android), not online. ${Drive.ready() ? 'In Settings you can turn on a locked backup to your own Google Drive, or ' : 'Use '}${Drive.ready() ? 'use ' : ''}Settings → Export everything now and then to keep a copy.</div>
      <p class="small muted" style="margin:10px 0 0">Now and then dear; shows a gentle nudge on Home, like a birthday coming up. You can turn nudges off in Settings.</p>
    </div>
    <button class="btn block" id="next" style="margin-top:24px">Start writing</button>
    <div style="text-align:center;margin-top:8px"><button class="link" id="setupmore">Add people and books first</button></div>
    <div style="text-align:center;margin-top:8px"><button class="link" id="hasbk">I have a dear; backup or a file someone sent me</button>${Drive.ready() ? '<br><button class="link" id="hasdrive">Bring my memories back from Google Drive</button>' : ''}<input type="file" id="wbk" accept=".zip,application/zip" class="sr"></div>
  </main>`;
  $app.querySelector('#hasbk').onclick = () => $app.querySelector('#wbk').click();
  const hd = $app.querySelector('#hasdrive'); hd && (hd.onclick = () => restoreFromDrive());
  $app.querySelector('#wbk').onchange = async (ev) => { const f = ev.target.files[0]; ev.target.value = ''; if (f) await restoreFrom(f); };
  const saveName = async () => { const v = $app.querySelector('#nm').value.trim(); await DB.setMeta('name', v); S.name = v; };
  $app.querySelector('#setupmore').onclick = async () => { await saveName(); go('#/welcome/2'); };
  // Just a name, then straight to writing. People, Kids, the look and nudges can all be set later (People, Settings).
  $app.querySelector('#next').onclick = async () => {
    await saveName();
    if (!S.books.some(b => b.name === 'me')) await addBook('me', { color: lookCovers()[0] });
    if (!S.coverStyle || S.coverStyle === 'soft') { S.coverStyle = 'classic'; await DB.setMeta('coverStyle', 'classic'); }
    await DB.setMeta('nudgesOn', true); await DB.setMeta('onboarded', true); S.onboarded = true;
    if (navigator.storage && navigator.storage.persist) { try { await navigator.storage.persist(); } catch (_) {} }
    await load(); go('#/home');
  };
}

// ---------- home ----------
// Home is about writing. Under it sits one quiet line (a memory from this day, or today's question), then at most one card:
// the most important of a letter that has arrived, a birthday, a Drive backup, a nudge, the year in review or Kids mode.
function homeExtra(bdays) {
  const cards = [openLettersCard(), bdays.map(p => `<div class="card dark" style="margin-bottom:10px"><span class="serif" style="font-size:20px">${esc(p.name)}</span> ${p.deathYear ? 'would have been' : 'turns'} ${ageOn(p.birthday)} today. <button class="link" style="color:inherit" data-go="#/write/new?person=${p.id}">Write to them</button></div>`).join(''), driveCardHtml(), nudgesHtml(), yearCard(), kidsCard()];
  const one = cards.find(c => c && c.trim());
  return one ? `<div class="homeextra">${one}</div>` : '';
}
function renderHome() {
  const t = today();
  const md = t.slice(5);
  const onThisDay = S.entries.filter(e => !e.approx && e.date.slice(5) === md && e.date < t.slice(0, 4));
  const hiddenSet = new Set(S.hiddenLately || []);
  const lately = S.entries.filter(e => !hiddenSet.has(e.id)).slice(0, 5);
  const nHidden = S.entries.filter(e => hiddenSet.has(e.id)).length;
  const prompt = PROMPTS[Math.floor(Date.now() / 86400000) % PROMPTS.length];
  const bdays = S.people.filter(p => p.birthday && p.birthday.slice(5) === md);
  const needsInstall = !isStandalone();
  // A gentle nudge to keep a copy somewhere else: after 14 days without one (or never, once there are 3 memories), unless Drive is backing up. "Later" hides it for a week.
  const sinceCopy = S.lastExport ? Math.floor((Date.now() - new Date(S.lastExport)) / 86400000) : null;
  const exportOld = !S.driveOn && (sinceCopy === null ? S.entries.length >= 3 : sinceCopy >= 14) && !(S.exportSnooze && Date.now() - new Date(S.exportSnooze) < 7 * 86400000);
  $app.innerHTML = `<main class="screen">
    ${header('')}
    <div class="row homehi" style="align-items:flex-end;gap:10px;margin-bottom:18px"><span style="flex:1;min-width:0"><p class="muted small" style="margin:8px 0 0">${fmtLong(t)}</p>
    <h1 style="margin:2px 0 0">${H(`${greeting()}${S.name ? ', ' + S.name : ''}.`)}</h1></span>${beaver(new Date().getHours() >= 19 ? 'rest' : bdays.length ? 'gift' : 'wave', 64)}</div>
    <button class="write-card" data-go="#/write/new"><span class="serif">dear; me,</span><span class="ph">Begin writing…</span></button>
    <div class="quick">
      <label style="display:contents"><input type="file" accept="image/*" multiple id="qphoto" class="sr"><button type="button" onclick="this.previousElementSibling.click()">${icon('photo', 20)} Photo</button></label>
      <button data-go="#/write/new?voice=1">${icon('mic', 20)} Voice</button>
      <button id="qprompt">${icon('question', 20)} Question</button>
    </div>
    ${onThisDay.length ? `<button class="quiet" data-go="#/write/${onThisDay[0].id}"><span class="small muted">On this day, ${onThisDay[0].date.slice(0, 4)}</span><span class="serif">${esc(onThisDay[0].title || unfmt(onThisDay[0].body || '').trim().split('\n')[0].slice(0, 80) || 'A memory')}</span></button>`
      : `<button class="quiet" data-go="#/write/new?prompt=${encodeURIComponent(prompt)}"><span class="small muted">Today’s question</span><span class="serif">${esc(prompt)}</span></button>`}
    ${homeExtra(bdays)}
    ${needsInstall ? `<div class="note" id="installnote" style="margin-top:14px"><b>Add dear; to your Home Screen</b> so the browser can’t clear your memories. They are kept only on this phone, so save a copy now and then. <button class="link small" id="installhow" style="font-size:14px;min-height:32px">How?</button><span id="installsteps" hidden><br>${isIOS() ? iosInstallSteps().join(' ') + (S.entries.length ? ' <b>What you’ve already written here won’t move by itself.</b> First go to Settings → Export everything, then open the icon and choose “I have a dear; backup”.' : ' Anything written here in the browser won’t appear there.') : isAndroid() ? 'In Chrome, tap the ⋮ menu, then “Add to Home screen” or “Install app”.' : 'Use your browser menu, then “Install” or “Add to Home Screen”.'} ${isIOS() ? '' : 'Then open it from there. '}Memories written in a browser tab can be cleared by the browser.</span><button class="btn block" id="installbtn" style="margin-top:10px" ${installEvt ? '' : 'hidden'}>Install dear;</button></div>` : ''}
    <p class="lbl" style="display:flex;align-items:center">Lately${lately.length ? ' <span style="text-transform:none;letter-spacing:0;margin-left:4px">· swipe left to hide</span><button class="link small" id="tidyl" style="margin-left:auto;text-transform:none;letter-spacing:0;min-height:32px">Edit</button>' : ''}</p>
    <div id="lately">${lately.length ? lately.map(e => `<div class="lrow" data-row="${e.id}"><span class="lunder" aria-hidden="true">Hide</span>${entryCard(e)}<button class="tidybtn" data-hide="${e.id}" aria-label="Hide from Lately">Hide</button></div>`).join('') : `<div class="empty">${beaver('rest')}<span class="serif">${nHidden ? 'All tidied away.' : 'Nothing here yet.'}</span>${nHidden ? 'Your memories are all still in Journal.' : 'Your first memory will show up here.'}</div>`}</div>
    ${nHidden ? `<button class="link small" id="unhide" style="font-size:13px;min-height:36px">Show ${nHidden} hidden in Lately</button>` : ''}
    ${exportOld && !needsInstall ? `<div class="note" id="copynote" style="margin-top:18px"><b>Keep a copy safe.</b> Your ${S.entries.length} memories are only on this phone. ${sinceCopy === null ? 'You haven’t saved a copy yet.' : `Your last copy was ${sinceCopy} days ago.`}<div class="row" style="margin-top:10px"><button class="btn ghost" id="copylater" style="min-height:40px">Later</button><button class="btn" data-go="#/settings/export" style="min-height:40px">Save a copy</button></div></div>` : ''}
  </main>${tabs('home')}`;
  hydrateThumbs();
  const cl = $app.querySelector('#copylater'); cl && (cl.onclick = async () => { S.exportSnooze = new Date().toISOString(); await DB.setMeta('exportSnooze', S.exportSnooze); $app.querySelector('#copynote').remove(); });
  // Hiding only tidies the Lately list. The memory stays in Journal, books and everywhere else.
  const hideOne = async (id) => {
    S.hiddenLately = [...new Set([...(S.hiddenLately || []), id])];
    await DB.setMeta('hiddenLately', S.hiddenLately); renderHome();
    toast('Hidden from Lately. It’s still in your Journal.');
  };
  const lat = $app.querySelector('#lately');
  const tl = $app.querySelector('#tidyl'); tl && (tl.onclick = () => { const on = lat.classList.toggle('tidy'); tl.textContent = on ? 'Done' : 'Edit'; });
  lat.onclick = (ev) => { const b = ev.target.closest('[data-hide]'); if (b) { ev.stopPropagation(); hideOne(b.dataset.hide); } };
  // Swipe a card left to hide it. Up and down still scroll the page.
  let sw = null, justSwiped = 0;
  lat.addEventListener('pointerdown', (e) => { const row = e.target.closest('[data-row]'); if (!row) return; sw = { row, card: row.querySelector('.entry'), x: e.clientX, y: e.clientY, dx: 0, on: false }; });
  lat.addEventListener('pointermove', (e) => {
    if (!sw) return;
    const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
    if (!sw.on) { if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { sw = null; return; } if (Math.abs(dx) > 12) { sw.on = true; sw.row.classList.add('swiping'); try { sw.row.setPointerCapture(e.pointerId); } catch (_) {} } else return; }
    sw.dx = Math.min(0, dx); sw.card.style.transform = `translateX(${sw.dx}px)`;
    sw.row.classList.toggle('armed', sw.dx < -sw.row.offsetWidth * 0.3);
  });
  const end = () => {
    if (!sw) return; const s0 = sw; sw = null;
    if (!s0.on) return;
    justSwiped = Date.now(); s0.row.classList.remove('swiping');
    if (s0.dx < -s0.row.offsetWidth * 0.3) { s0.card.style.transition = 'transform .2s ease'; s0.card.style.transform = 'translateX(-110%)'; setTimeout(() => hideOne(s0.row.dataset.row), 180); }
    else { s0.card.style.transition = 'transform .2s ease'; s0.card.style.transform = ''; s0.row.classList.remove('armed'); setTimeout(() => { s0.card.style.transition = ''; }, 220); }
  };
  lat.addEventListener('pointerup', end); lat.addEventListener('pointercancel', end);
  lat.addEventListener('click', (e) => { if (Date.now() - justSwiped < 350) { e.stopPropagation(); e.preventDefault(); } }, true);
  const uh = $app.querySelector('#unhide');
  uh && (uh.onclick = async () => { S.hiddenLately = []; await DB.setMeta('hiddenLately', []); renderHome(); });
  $app.querySelector('#qphoto').onchange = async (ev) => {
    const files = [...ev.target.files]; if (!files.length) return;
    const e = newEntry();
    await saveEntry(e);
    for (const f0 of files) { const f = await shrinkPhoto(f0); await DB.put('media', { id: uid(), entryId: e.id, kind: 'photo', blob: f, mime: f.type, name: f.name, createdAt: new Date().toISOString() }); }
    await load(); go('#/write/' + e.id);
  };
  const ih = $app.querySelector('#installhow'); ih && (ih.onclick = () => { $app.querySelector('#installsteps').hidden = false; ih.remove(); });
  bindDriveCard($app);
  bindNudges($app);
  letterArrival();
  $app.querySelector('#qprompt').onclick = () => questionSheet();
}

// ---------- journal (entries / calendar) ----------
let calState = { y: new Date().getFullYear(), m: new Date().getMonth(), sel: today(), view: 'entries', q: '' };
function renderJournal(arg) {
  if (arg === 'select') { calState.view = 'entries'; calState.pick = new Set(); }
  else { if (arg) calState.view = arg; calState.pick = null; }
  if (calState.view !== 'photos') albumPick = null;
  const v = calState.view;
  $app.innerHTML = `<main class="screen">
    ${header('Journal')}
    <nav class="jlinks" aria-label="More in your journal"><button data-go="#/mood">${icon('heart', 15)} Moods</button><button data-go="#/private">${icon('lock', 15)} Private</button>${S.teen ? '' : `<button data-go="#/plan/${planYear()}">${icon('cal', 15)} Plan</button><button data-go="#/dates">${icon('cal', 15)} Dates</button>`}</nav>
    <div class="seg" role="group" aria-label="View" style="margin-top:14px">
      <button aria-pressed="${v === 'entries'}" data-go="#/journal/entries">Entries</button>
      <button aria-pressed="${v === 'calendar'}" data-go="#/journal/calendar">Calendar</button>
      <button aria-pressed="${v === 'photos'}" data-go="#/journal/photos">Photos</button>
      <button aria-pressed="${v === 'voice'}" data-go="#/journal/voice">Voice</button>
    </div>
    <div id="jbody"></div>
  </main>${tabs('journal')}`;
  if (v === 'calendar') drawCalendar(); else if (v === 'photos') drawPhotos(); else if (v === 'voice') drawVoices(); else drawEntries();
}
function drawEntries() {
  const body = $app.querySelector('#jbody');
  const pick = calState.pick;
  body.innerHTML = `<div class="row jsearch"><label class="sr" for="q">Search your memories</label><input id="q" class="search" type="search" placeholder="Search" value="${esc(calState.q)}">${S.entries.length && !pick ? '<button class="link small" id="pk" aria-label="Select memories to put in a book">Select</button>' : ''}</div>
    ${pick ? `<div class="row" style="margin:-4px 0 0"><span class="small muted" id="pickn"></span><span class="row" style="flex:none;gap:4px"><button class="link small" id="pkall" style="font-size:14px">All shown</button><button class="link small" id="pkx" style="font-size:14px">Cancel</button></span></div>` : ''}
    <div id="list"></div>
    ${pick ? '<div class="actionbar"><button class="btn block" id="pkgo" disabled>Tick memories, then put them in a book</button></div>' : ''}`;
  let shown = [];
  const count = () => { if (!pick) return; body.querySelector('#pickn').textContent = `${pick.size} chosen`; const b = body.querySelector('#pkgo'); b.disabled = !pick.size; b.textContent = pick.size ? `Put ${pick.size} in a book` : 'Tick memories, then put them in a book'; };
  const draw = () => {
    const q = calState.q.trim().toLowerCase();
    const list = q ? S.entries.filter(e => [e.title, e.body, entryDateLong(e), ...(e.bookIds || []).map(id => bookById(id)?.name), ...(e.peopleIds || []).map(id => personById(id)?.name)].join(' ').toLowerCase().includes(q)) : S.entries;
    if (!list.length) { body.querySelector('#list').innerHTML = `<div class="empty">${beaver('rest')}<span class="serif">${q ? 'Nothing found.' : 'Nothing here yet.'}</span>${q ? 'Try another word.' : 'Tap + to write your first memory.'}</div>`; return; }
    let html = '', cur = '';
    for (const e of list) {
      const k = e.date.slice(0, 7);
      if (k !== cur) { cur = k; html += `<p class="lbl">${MONTHS[+k.slice(5) - 1]} ${k.slice(0, 4)}</p>`; }
      html += pick ? pickRow(e, pick.has(e.id)) : `<div class="vswipe" data-esw="${e.id}"><span class="vunder" aria-hidden="true">Delete</span>${entryCard(e)}</div>`;
    }
    shown = list;
    body.querySelector('#list').innerHTML = html; hydrateThumbs(body); count();
  };
  body.querySelector('#q').oninput = (e) => { calState.q = e.target.value; draw(); };
  const q = (x) => body.querySelector(x);
  q('#pk') && (q('#pk').onclick = () => { calState.pick = new Set(); drawEntries(); });
  q('#pkx') && (q('#pkx').onclick = () => { calState.pick = null; drawEntries(); });
  q('#pkall') && (q('#pkall').onclick = () => { shown.forEach(e => pick.add(e.id)); draw(); });
  q('#pkgo') && (q('#pkgo').onclick = () => toBookSheet([...pick], (book) => { calState.pick = null; go('#/book/' + book.id); }));
  // Swipe a memory left to delete it, after a check.
  if (!pick) swipeRows(q('#list'), '[data-esw]', async (row, back) => {
    if (!(await confirmSheet('Delete this memory?', 'It will be removed from every book, with its photos and voice notes. You can put it back from Recently deleted in Settings for 30 days.', 'Delete', true))) return back();
    await trashEntry(row.dataset.esw); await load(); toast('Moved to Recently deleted'); draw();
  });
  if (pick) q('#list').onclick = (e) => { const r = e.target.closest('[data-pk]'); if (!r) return; const on = !pick.has(r.dataset.pk); on ? pick.add(r.dataset.pk) : pick.delete(r.dataset.pk); r.setAttribute('aria-pressed', on); count(); };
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
  const other = S.entries.filter(e => !e.approx && e.date.slice(5) === sel.slice(5) && e.date !== sel);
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
    ${header('Moods & goals', { back: 'Journal' })}
    <p class="muted">Only you can see this. It never goes into a book unless you choose.</p>
    <p class="lbl">Last 14 days</p>
    <div class="card"><div style="display:grid;grid-template-columns:repeat(14,1fr);gap:4px;align-items:end;height:110px">
      ${days.map(d => { const m = moodOf(d); const h = m ? (5 - MOODS.indexOf(m)) * 20 : 4; return `<span title="${fmtShort(d)}${m ? ': ' + m : ''}" style="height:${h}%;background:${m ? 'var(--ink)' : 'var(--linen)'};border-radius:4px"></span>`; }).join('')}
    </div><div class="small muted" style="display:flex;justify-content:space-between;margin-top:6px"><span>${fmtShort(days[0])}</span><span>Today</span></div></div>
    <p class="lbl">${MONTHS[new Date().getMonth()]}</p>
    <div class="card">${total ? MOODS.map(m => `<div class="list-row"><span style="width:56px;flex:none">${m}</span><span class="bar" style="flex:1"><i style="width:${counts[m] / total * 100}%"></i></span><span class="small muted" style="width:56px;flex:none;text-align:right">${counts[m]} day${counts[m] === 1 ? '' : 's'}</span></div>`).join('') : '<p class="muted" style="margin:0">No moods yet this month. You can add one at the bottom of any memory.</p>'}</div>
    <p class="lbl">Goals for ${new Date().getFullYear()}</p>
    <div class="card" id="goals"></div>
    <div class="note" style="margin-top:16px">This is a diary, not a health tool. If you’re finding things hard, talking to someone you trust or your GP can help.</div>
  </main>${tabs('journal')}`;
  goalsWidget($app.querySelector('#goals'), new Date().getFullYear());
}

// Goals: a simple list per year, ticked off when done. No streaks, no scores.
function goalsWidget(el, year) {
  const draw = () => {
    const gs = S.goals.filter(g => g.year === year);
    el.innerHTML = `${gs.map(g => `<div class="list-row"><label class="row" style="gap:10px;min-height:44px"><input type="checkbox" data-g="${g.id}" ${g.done ? 'checked' : ''} style="flex:none;width:22px;height:22px"><span style="${g.done ? 'text-decoration:line-through;color:var(--muted)' : ''}">${esc(g.text)}</span></label><button class="iconbtn" data-rmg="${g.id}" aria-label="Remove goal">×</button></div>`).join('') || '<p class="muted small" style="margin:0 0 8px">No goals yet.</p>'}
      <div class="row" style="margin-top:8px"><input class="search" style="margin:0" placeholder="Add a goal" data-newg aria-label="New goal"><button class="btn ghost" style="flex:none" data-addg>Add</button></div>`;
  };
  const save = async () => { await DB.setMeta('goals', S.goals); draw(); };
  el.onclick = async (e) => {
    if (e.target.closest('[data-addg]')) { const i = el.querySelector('[data-newg]'); const t = i.value.trim(); if (!t) return; S.goals.push({ id: uid(), year, text: t, done: false }); await save(); }
    const r = e.target.closest('[data-rmg]'); if (r) { S.goals = S.goals.filter(g => g.id !== r.dataset.rmg); await save(); }
  };
  el.onchange = async (e) => { const c = e.target.closest('[data-g]'); if (c) { const g = S.goals.find(x => x.id === c.dataset.g); g.done = c.checked; await save(); } };
  el.onkeydown = (e) => { if (e.key === 'Enter' && e.target.matches('[data-newg]')) { e.preventDefault(); el.querySelector('[data-addg]').click(); } };
  draw();
}

// ---------- the year: December review, January plan ----------
function yearCard() {
  if (S.teen) return '';
  const now = new Date(), m = now.getMonth(), y = now.getFullYear();
  if (m === 11) return `<button class="card dark" style="width:100%;text-align:left;margin-bottom:12px" data-go="#/review/${y}"><span class="small" style="opacity:.8">December</span><span style="display:block;font-size:22px;font-weight:300">Your ${y} in review</span><span class="small" style="opacity:.8">Your year in memories, people and moments, plus a few questions to close it.</span></button>`;
  if (m === 0) return `<button class="card dark" style="width:100%;text-align:left;margin-bottom:12px" data-go="#/plan/${y}"><span class="small" style="opacity:.8">A new year</span><span style="display:block;font-size:22px;font-weight:300">Start ${y}</span><span class="small" style="opacity:.8">What you’d like to change, your goals, one word, and a note to open next December.</span></button>`;
  return '';
}
const CLOSING = ['What surprised you this year?', 'What are you most grateful for?', 'What did you learn about yourself?', 'Who made this year better, and how?', 'What do you want to leave behind?'];
function renderReview(y) {
  const es = S.entries.filter(e => e.date.startsWith(String(y)));
  const days = new Set(es.map(e => e.date)).size;
  const photos = es.reduce((n, e) => n + (e._photo ? 1 : 0), 0);
  const voices = es.filter(e => e._voice).length;
  const perMonth = MONTHS.map((_, i) => es.filter(e => +e.date.slice(5, 7) === i + 1).length);
  const max = Math.max(1, ...perMonth);
  const moods = {}; MOODS.forEach(m => moods[m] = 0); es.forEach(e => e.mood && moods[e.mood]++);
  const moodTotal = Object.values(moods).reduce((a, b) => a + b, 0);
  const ppl = S.people.map(p => ({ p, n: es.filter(e => (e.peopleIds || []).includes(p.id)).length })).filter(x => x.n).sort((a, b) => b.n - a.n).slice(0, 6);
  const favs = es.filter(e => e.fav && inYearBook(e));
  $app.innerHTML = `<main class="screen">
    ${header(`Your ${y} in review`, { back: 'Back' })}
    <div class="card dark" style="display:grid;grid-template-columns:repeat(2,1fr);gap:14px;margin-top:12px">
      ${[[es.length, 'memories'], [days, 'days written'], [photos, 'with photos'], [voices, 'voice notes']].map(([n, l]) => `<div><span style="font-size:30px;font-weight:300;display:block">${n}</span><span class="small" style="opacity:.8">${l}</span></div>`).join('')}
    </div>
    <p class="lbl">Memories each month</p>
    <div class="card"><div style="display:grid;grid-template-columns:repeat(12,1fr);gap:4px;align-items:end;height:90px">${perMonth.map((n, i) => `<span title="${MONTHS[i]}: ${n}" style="height:${Math.max(4, n / max * 100)}%;background:${n ? 'var(--ink)' : 'var(--linen)'};border-radius:3px"></span>`).join('')}</div>
    <div class="small muted" style="display:grid;grid-template-columns:repeat(12,1fr);text-align:center;margin-top:4px">${MONTHS.map(m => `<span>${m[0]}</span>`).join('')}</div></div>
    <p class="lbl">How the year felt</p>
    <div class="card">${moodTotal ? MOODS.map(m => `<div class="list-row"><span style="width:56px;flex:none">${m}</span><span class="bar" style="flex:1"><i style="width:${moods[m] / moodTotal * 100}%"></i></span><span class="small muted" style="width:56px;flex:none;text-align:right">${moods[m]}</span></div>`).join('') : '<p class="muted" style="margin:0">No moods recorded this year.</p>'}</div>
    <p class="lbl">Your goals</p><div class="card" id="goals"></div>
    <p class="lbl">Who filled your year</p>
    ${ppl.length ? `<div class="chips">${ppl.map(x => `<button class="chip" data-go="#/person/${x.p.id}"><span class="serif">${esc(x.p.name)}</span> ${x.n}</button>`).join('')}</div>` : '<p class="muted small">Tick people under “Who was there” when you write, and they’ll show here.</p>'}
    <p class="lbl">Standout moments</p>
    ${favs.map(entryCard).join('') || '<p class="muted small">Tap the star on a memory to keep it here.</p>'}
    <p class="lbl">To close the year</p>
    ${CLOSING.map(q => `<button class="card" style="width:100%;text-align:left;min-height:48px" data-go="#/write/new?prompt=${encodeURIComponent(q)}">${esc(q)}</button>`).join('')}
    <button class="btn block" style="margin-top:16px" data-go="#/plan/${y + 1}">Plan ${y + 1}</button>
  </main>${tabs('books')}`;
  hydrateThumbs();
  goalsWidget($app.querySelector('#goals'), y);
}
async function renderPlan(y) {
  const plan = await DB.getMeta('plan-' + y, { change: '', word: '' });
  const note = S.letters.find(l => l.planYear === y);
  $app.innerHTML = `<main class="screen">
    ${header(`Your ${y} plan`, { back: 'Back' })}
    <label class="field"><span>What I want to change</span><textarea id="chg" class="search" style="min-height:110px;border-radius:14px;padding:12px 14px">${esc(plan.change)}</textarea></label>
    <p class="lbl">Goals</p><div class="card" id="goals"></div>
    <label class="field"><span>One word for ${y}</span><input id="word" value="${esc(plan.word)}" placeholder="e.g. slower"></label>
    <p class="lbl">A note to open next December</p>
    ${note ? `<div class="card">✉︎ Sealed. Opens ${fmtLong(note.openOn)}.</div>` : `<button class="btn ghost block" data-go="#/letter/new?future=1&open=${y}-12-01&plan=${y}">Write a sealed note to future me</button>`}
    <p class="small muted" style="margin-top:16px">Saved as you type.</p>
  </main>${tabs('books')}`;
  goalsWidget($app.querySelector('#goals'), y);
  const save = () => DB.setMeta('plan-' + y, { change: $app.querySelector('#chg').value, word: $app.querySelector('#word').value });
  $app.querySelector('#chg').oninput = save; $app.querySelector('#word').oninput = save;
}

// ---------- sealed letters ----------
const isOpen = (l) => !l.openOn || l.openOn <= today();
function openLettersCard() {
  const open = S.letters.filter(l => isOpen(l) && l.sealed && !l.readAt);
  return open.length ? `<button class="card dark" style="width:100%;text-align:left;margin-top:12px" data-go="#/letters">✉︎ ${open.length === 1 ? 'A sealed letter is' : open.length + ' sealed letters are'} ready to open.</button>` : '';
}
function letterTo(l) { return l.toPersonId ? (personById(l.toPersonId)?.name || l.toName || 'someone') : (l.toName || 'future me'); }
function letterCard(l) {
  return `<button class="card" style="width:100%;text-align:left;display:flex;gap:12px;align-items:center" data-go="#/letter/${l.id}"><span style="font-size:22px" aria-hidden="true">✉︎</span><span><span class="serif" style="font-size:19px;display:block">dear; ${esc(letterTo(l))}</span><span class="small muted">${l.sealed ? (isOpen(l) ? 'Ready to open' : 'Sealed until ' + fmtLong(l.openOn)) : 'Draft'} · written ${fmtShort(l.date)}</span></span></button>`;
}
// On the day a sealed letter opens, the first time dear; is opened it arrives as a surprise, full screen.
async function letterArrival() {
  if (document.body.dataset.kids || document.querySelector('.arrival')) return;
  const t = today();
  const l = S.letters.find(x => x.sealed && x.openOn && isOpen(x) && !x.readAt && x.announcedOn !== t);
  if (!l) return;
  l.announcedOn = t; await DB.put('entries', l);
  const toMe = !l.toPersonId;
  const years = Math.max(0, +t.slice(0, 4) - +l.date.slice(0, 4));
  const el = document.createElement('div');
  el.className = 'arrival'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
  el.innerHTML = `<div class="arrival-in">${beaver('letter', 110)}
    <p class="small" style="opacity:.75;margin:8px 0 4px">${fmtLong(t)}</p>
    <div class="serif" style="font-size:34px;line-height:1.15">${toMe ? 'A letter has arrived for you.' : `A letter for ${esc(letterTo(l))} has arrived.`}</div>
    <p style="opacity:.85;margin:12px 0 26px">${toMe ? `You wrote it on ${fmtLong(l.date)}${years ? `, ${years} year${years === 1 ? '' : 's'} ago` : ''}, and sealed it until today.` : `You sealed it on ${fmtLong(l.date)} for today.`}</p>
    <button class="envelope" id="arropen" aria-label="Open the letter"><span>✉︎</span><span class="small">Tap to open</span></button>
    <button class="link" id="arrlater" style="color:inherit;margin-top:18px">${toMe ? 'Later' : 'Keep it for them'}</button></div>`;
  document.body.appendChild(el);
  el.querySelector('#arropen').onclick = () => { el.remove(); go('#/letter/' + l.id); };
  el.querySelector('#arrlater').onclick = () => { el.remove(); toast('It’s waiting in Letters whenever you’re ready.'); };
}
function renderLetters() {
  $app.innerHTML = `<main class="screen">
    ${header('Letters', { back: 'Back' })}
    <p class="muted">Letters stay sealed until the day you choose. Not even the app shows them before then.</p>
    ${S.letters.map(letterCard).join('') || `<div class="empty">${beaver('letter')}<span class="serif">No letters yet.</span>Write one to a child, to someone you love, or to future you.</div>`}
    <button class="btn block" style="margin-top:14px" data-go="#/letter/new">Write a letter</button>
  </main>${tabs('people')}`;
}
// Voice notes inside a letter. Editable while writing; just players once it has opened.
async function drawLetterVoices(l, editable) {
  const box = $app.querySelector('#lvoices'); if (!box) return 0;
  const vs = (await DB.mediaFor(l.id)).filter(m => m.kind === 'voice').sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
  box.innerHTML = vs.map((m, i) => `<div class="voice" style="margin-top:12px"><div class="row" style="gap:6px">${icon('mic', 18)}<audio controls preload="metadata" data-audio="${m.id}"></audio>${editable ? `<button class="iconbtn" data-rm="${m.id}" aria-label="Delete voice note ${i + 1}">×</button>` : ''}</div></div>`).join('');
  for (const m of vs) { const el = box.querySelector(`[data-audio="${m.id}"]`); if (el) el.src = await mediaUrl(m); }
  return vs.length;
}
async function renderLetter(arg) {
  const [idPart, qs] = (arg || 'new').split('?');
  const params = new URLSearchParams(qs || '');
  let l;
  if (idPart === 'new') {
    const pid = params.get('to') || null;
    const p = pid && personById(pid);
    const eighteen = p && p.birthday ? `${+p.birthday.slice(0, 4) + 18}${p.birthday.slice(4)}` : '';
    l = { id: uid(), kind: 'letter', date: today(), createdAt: new Date().toISOString(), toPersonId: pid, openOn: params.get('open') || eighteen || '', title: '', body: '', sealed: false, planYear: params.get('plan') ? +params.get('plan') : null, bookIds: [], peopleIds: pid ? [pid] : [] };
  } else {
    l = await DB.get('entries', idPart);
    if (!l) return go('#/letters');
  }
  if (l.sealed) {
    if (!isOpen(l)) {
      $app.innerHTML = `<main class="screen">${header('', { back: 'Back' })}
        <div class="empty" style="padding-top:60px">${beaver('letter', 88)}<span class="serif" style="font-size:26px">dear; ${esc(letterTo(l))}</span>
        <p>Sealed on ${fmtLong(l.date)}.<br>It opens on ${fmtLong(l.openOn)}.</p></div>
        <button class="link" id="unseal" style="display:block;margin:0 auto;color:#8A3B2E">Unseal it now to edit</button>
      </main>`;
      $app.querySelector('#unseal').onclick = async () => {
        if (!(await confirmSheet('Unseal this letter?', 'You’ll be able to read and change it. Seal it again when you’re done.', 'Unseal'))) return;
        l.sealed = false; await DB.put('entries', l); await load(); renderLetter(l.id);
      };
      return;
    }
    if (!l.readAt) { l.readAt = new Date().toISOString(); await DB.put('entries', l); await load(); }
    $app.innerHTML = `<main class="screen">${header('', { back: 'Back' })}
      <p class="small muted" style="margin-top:16px">Written ${fmtLong(l.date)} · opened ${fmtLong(l.readAt.slice(0, 10))}</p>
      <div class="serif" style="font-size:26px;margin:8px 0 12px">dear; ${esc(letterTo(l))},</div>
      ${l.body ? `<div style="white-space:pre-wrap;font-size:17px;line-height:1.7">${esc(l.body)}</div>` : ''}
      <div id="lvoices"></div>
      <div class="signoff"><span class="serif">P.S. I love you.</span></div></main>`;
    await drawLetterVoices(l, false);
    return;
  }
  $app.innerHTML = `<div class="writer"><main class="screen">
    <div class="top"><button class="back" data-back>${icon('back')}<span>Back</span></button><span class="saved" id="saved"></span></div>
    <label class="field"><span>To</span><select id="to"><option value="">Future me</option>${S.people.map(p => `<option value="${p.id}" ${l.toPersonId === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
    <label class="field"><span>Opens on</span><input type="date" id="open" min="${today()}" value="${esc(l.openOn)}"></label>
    <div class="chips" id="quick" style="margin:-4px 0 8px"></div>
    <div class="serif greet" id="greet">dear; ${esc(letterTo(l))},</div>
    <textarea class="body-in" dir="auto" id="body" placeholder="Write your letter… or leave a voice note" aria-label="Your letter">${esc(l.body)}</textarea>
    <div id="lvoices"></div>
    <div class="tools"><button type="button" id="lrec">${icon('mic', 18)} Voice note</button></div>
    <p class="small muted" style="margin:6px 0 0">Say it in your own voice. It stays sealed with the letter.</p>
    <button class="btn block" id="seal" style="margin-top:20px">Seal this letter</button>
    <p class="small muted">Once sealed it stays closed until the day it opens. You can unseal it to edit if you need to.</p>
  </main></div>`;
  const q = (s) => $app.querySelector(s);
  const quick = () => {
    const p = l.toPersonId && personById(l.toPersonId);
    const opts = [];
    if (p && p.birthday) [16, 18, 21].forEach(a => { const d = `${+p.birthday.slice(0, 4) + a}${p.birthday.slice(4)}`; if (d > today()) opts.push([`${a}th birthday`, d]); });
    const y = new Date().getFullYear();
    opts.push(['In 1 year', `${y + 1}${today().slice(4)}`], ['In 5 years', `${y + 5}${today().slice(4)}`], ['In 10 years', `${y + 10}${today().slice(4)}`]);
    q('#quick').innerHTML = opts.map(([t, d]) => `<button class="chip" data-d="${d}">${t}</button>`).join('');
  };
  quick();
  let t;
  let nVoice = (await DB.mediaFor(l.id)).filter(m => m.kind === 'voice').length;
  const putNow = async () => { await DB.put('entries', l); const sv = q('#saved'); if (sv) sv.textContent = 'Saved'; };
  const save = () => { clearTimeout(t); t = setTimeout(async () => { if (!l.body.trim() && !nVoice) return; await putNow(); }, 600); };
  const redraw = async () => { nVoice = await drawLetterVoices(l, true); };
  await redraw();
  q('#lvoices').onclick = async (ev) => {
    const b = ev.target.closest('[data-rm]'); if (!b) return;
    if (!(await confirmSheet('Delete this voice note?', 'It will be taken out of this letter. You can put it back from Recently deleted in Settings for 30 days.', 'Delete', true))) return;
    await trashMedia([b.dataset.rm], { keepEntry: true }); await redraw();
    if (!l.body.trim() && !nVoice) { await DB.del('entries', l.id); const sv = q('#saved'); if (sv) sv.textContent = ''; }
  };
  let lrec = null;
  q('#lrec').onclick = async () => {
    const btn = q('#lrec');
    if (lrec) { lrec.stop(); return; }
    if (!navigator.mediaDevices || !window.MediaRecorder) { toast('Voice notes aren’t supported in this browser.'); return; }
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch (_) { toast('dear; needs microphone permission to record. You can allow it in Settings.'); return; }
    const type = pickAudioType();
    const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    const chunks = [], started = Date.now();
    rec.ondataavailable = (ev) => ev.data.size && chunks.push(ev.data);
    const tick = () => { const s = Math.round((Date.now() - started) / 1000); btn.innerHTML = `${icon('stop', 18)} Stop · ${Math.floor(s / 60)}:${pad(s % 60)}`; };
    const timer = setInterval(tick, 1000);
    rec.onstop = async () => {
      stream.getTracks().forEach(x => x.stop()); clearInterval(timer); lrec = null;
      btn.classList.remove('rec'); btn.innerHTML = `${icon('mic', 18)} Voice note`;
      const blob = new Blob(chunks, { type: rec.mimeType || type || 'audio/mp4' });
      if (!blob.size) { toast('Nothing was recorded. Please try again.'); return; }
      await putNow();
      await DB.put('media', { id: uid(), entryId: l.id, kind: 'voice', blob, mime: blob.type, seconds: Math.round((Date.now() - started) / 1000), speakerId: 'me', createdAt: new Date().toISOString() });
      await redraw();
    };
    recStart(rec); lrec = rec; btn.classList.add('rec'); tick();
  };
  // Leaving mid-recording keeps what was said.
  window.addEventListener('hashchange', () => { if (lrec) lrec.stop(); }, { once: true });
  q('#to').onchange = (e) => { l.toPersonId = e.target.value || null; l.toName = null; l.peopleIds = l.toPersonId ? [l.toPersonId] : []; q('#greet').textContent = `dear; ${letterTo(l)},`; quick(); save(); };
  q('#open').onchange = (e) => { l.openOn = e.target.value; save(); };
  q('#quick').onclick = (e) => { const c = e.target.closest('[data-d]'); if (c) { l.openOn = c.dataset.d; q('#open').value = l.openOn; save(); } };
  q('#body').oninput = (e) => { l.body = e.target.value; save(); };
  q('#seal').onclick = async () => {
    if (!l.body.trim() && !nVoice) { toast('Write something or leave a voice note first.'); return; }
    if (!l.openOn || l.openOn <= today()) { toast('Choose a day in the future for it to open.'); return; }
    l.sealed = true; await DB.put('entries', l); await load();
    toast(`Sealed until ${fmtShort(l.openOn)}`); history.back();
  };
}

// ---------- children & Kids mode ----------
// Children eldest first: the birth order number, then birthday or birth year, then name.
const kidKey = (p) => [p.birthOrder ? +p.birthOrder : 99, p.birthday || (p.birthYear ? p.birthYear + '-07-01' : '9999'), p.name];
const children = () => S.people.filter(p => p.isChild).sort((a, b) => {
  const ka = kidKey(a), kb = kidKey(b);
  return ka[0] - kb[0] || ka[1].localeCompare(kb[1]) || ka[2].localeCompare(kb[2]);
});
function speakerIcon(playing) {
  return playing ? `<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>`
    : `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12"/></svg>`;
}
function kidsCard() {
  if (!S.childrenOn || S.teen || !children().length) return '';
  const kids = children();
  return `<div class="kidcard"><button class="kidtop" data-go="#/kids"><span class="kidmic" aria-hidden="true">${icon('mic', 26)}</span><span style="flex:1"><span class="serif" style="font-size:24px;display:block;line-height:1.1">Kids mode</span><span class="small">Hand the phone over. They answer a question out loud, then play it back.</span></span></button>
    <div class="kidnames" role="group" aria-label="Whose turn is it?">${kids.map(p => `<button data-go="#/kids/${p.id}" aria-label="${esc(p.name)}’s turn"><span class="av serif" style="background:${p.color || '#B5BDAC'}">${esc(p.name[0])}</span><span class="serif">${esc(p.name)}</span></button>`).join('')}</div></div>`;
}
// Each question has a version to say or write and a version to draw. `d: 1` opens on drawing first.
const KID_QS_EN = [
  { q: 'What’s your favourite thing to do right now?', draw: 'Draw yourself doing your favourite thing.' },
  { q: 'Who is your best friend, and why?', draw: 'Draw you and your best friend playing together.' },
  { q: 'What do you want to be when you grow up?', draw: 'Draw yourself as a grown-up, doing your dream job.' },
  { q: 'What’s the funniest thing that happened this week?', draw: 'Draw the funniest thing that happened this week.' },
  { q: 'What’s your favourite food?', draw: 'Draw your favourite food on a big plate.' },
  { q: 'If you had a superpower, what would it be?', draw: 'Draw yourself using your superpower.' },
  { q: 'What makes you feel happy?', draw: 'Draw something that makes you happy.' },
  { q: 'What’s something you’re really good at?', draw: 'Draw yourself doing something you’re really good at.' },
  { q: 'Where would you love to go?', draw: 'Draw a place you would love to go.' },
  { q: 'What’s your favourite story or film?', draw: 'Draw your favourite character from a story or film.' },
  { q: 'What do you love about your family?', draw: 'Draw your whole family. Don’t forget the pets!' },
  { q: 'What was the best part of today?', draw: 'Draw the best part of today.' },
  { q: 'What scares you a little bit?', draw: 'Draw something a bit scary, then give it a silly hat.' },
  { q: 'What would you like to learn?', draw: 'Draw yourself learning something new.' },
  { q: 'Who lives in your house?', draw: 'Draw your house and who lives there.', d: 1 },
  { q: 'What’s your favourite animal, and why?', draw: 'Draw your favourite animal.', d: 1 },
  { q: 'What’s the weather like today?', draw: 'Draw what the sky looks like today.', d: 1 },
  { q: 'If you had a pet monster, what would it be like?', draw: 'Draw a friendly monster and give it a name.', d: 1 },
  { q: 'What would you like for your birthday?', draw: 'Draw your dream birthday cake.', d: 1 },
  { q: 'What would you build if you could build anything?', draw: 'Draw something amazing you would build.', d: 1 },
  { q: 'What’s your favourite toy?', draw: 'Draw your favourite toy.', d: 1 },
];
const KID_QS = (window.DEAR_PACK && DEAR_PACK.KID_QS) || KID_QS_EN;
// A child's drawings: kids memories with a picture, newest first.
async function kidArt(pid) {
  const byId = new Map(S.entries.filter(e => e.kind === 'kids').map(e => [e.id, e]));
  return (await DB.all('media')).filter(m => m.kind === 'photo' && byId.has(m.entryId) && (!pid || byId.get(m.entryId).author === pid))
    .map(m => ({ m, e: byId.get(m.entryId) })).sort((a, b) => (b.m.createdAt || '').localeCompare(a.m.createdAt || ''));
}
function artGrid(list) {
  return `<div class="kart">${list.map(({ m, e }) => `<button class="kartile" data-art="${m.id}"><img data-media="${m.id}" alt="${esc(e.title || 'Drawing')}"><span>${esc(e.title || 'Drawing')}</span></button>`).join('')}</div>`;
}
async function bindArt(box, list, redraw) {
  for (const { m } of list) { const img = box.querySelector(`img[data-media="${m.id}"]`); if (img) img.src = await mediaUrl(m); }
  box.onclick = async (ev) => {
    const t = ev.target.closest('[data-art]'); if (!t) return;
    const it = list.find(x => x.m.id === t.dataset.art); if (!it) return;
    const who = personById(it.e.author);
    sheet(`<img class="kartbig" alt="" src="${await mediaUrl(it.m)}"><p class="small muted" style="margin:8px 0 4px">${esc(who ? who.name : '')} · ${entryDateShort(it.e)}${it.e.prompt && it.e.prompt !== it.e.title ? ' · ' + esc(it.e.prompt) : ''}</p>
      <label class="lbl" for="artname">What is it called?</label><input class="search" id="artname" maxlength="80" value="${esc(it.e.title || '')}">
      <div class="row" style="margin-top:12px"><button class="btn ghost" data-x>Close</button><button class="btn" data-ok>Save name</button></div>`, (el, close) => {
      el.querySelector('[data-x]').onclick = close;
      el.querySelector('[data-ok]').onclick = async () => {
        const v = el.querySelector('#artname').value.trim(); if (!v) return;
        if (!it.e.prompt) it.e.prompt = it.e.title;
        it.e.title = v; await saveEntry(it.e); close(); await load(); toast('Name saved'); redraw();
      };
    });
  };
}
// Questions a grown-up writes for their children. Asked before the built-in ones; "Ask it now" shows it straight away.
let kidNextQ = null;
function ownQuestionsSheet(p) {
  const kids = children();
  let forWho = p.id;
  const listHtml = () => (S.kidQs || []).length ? `<p class="lbl" style="margin-top:16px">Your questions</p>${S.kidQs.map(k => `<div class="ownq"><span style="flex:1"><span>${esc(k.q)}</span><span class="small muted" style="display:block">${k.for ? 'For ' + esc((personById(k.for) || {}).name || '') : 'For everyone'}</span></span><button class="link small" data-now="${k.id}">Ask now</button><button class="iconbtn" data-rmq="${k.id}" aria-label="Remove this question">×</button></div>`).join('')}` : '';
  sheet(`<h2>${H('Your own question')}</h2>
    <p class="muted small" style="margin:4px 0 10px">Type something you want to ask. It’s asked before the built-in questions, and the answer is saved in their book.</p>
    <label class="field"><span>Question</span><input id="oq" maxlength="140" placeholder="e.g. What did you dream about last night?"></label>
    ${kids.length > 1 ? `<p class="small muted" style="margin:0 0 6px">Who is it for?</p><div class="chips" id="oqw">${kids.map(c => `<button class="chip" data-w="${c.id}" aria-pressed="${c.id === p.id}">${esc(c.name)}</button>`).join('')}<button class="chip" data-w="" aria-pressed="false">Everyone</button></div>` : ''}
    <div class="row" style="margin-top:14px"><button class="btn ghost" data-save>Save for later</button><button class="btn" data-now1>Ask ${esc(p.name)} now</button></div>
    <div id="oql">${listHtml()}</div>
    <button class="link" data-x style="margin-top:10px">Close</button>`, (el, close) => {
    const w = el.querySelector('#oqw');
    w && (w.onclick = (e) => { const c = e.target.closest('[data-w]'); if (!c) return; forWho = c.dataset.w; w.querySelectorAll('.chip').forEach(x => x.setAttribute('aria-pressed', x === c)); });
    const add = async () => {
      const q = el.querySelector('#oq').value.trim(); if (!q) { el.querySelector('#oq').focus(); return null; }
      const k = { id: uid(), q: /[?.!]$/.test(q) ? q : q + '?', for: forWho, createdAt: new Date().toISOString() };
      S.kidQs = [...(S.kidQs || []), k]; await DB.setMeta('kidQs', S.kidQs); return k;
    };
    el.querySelector('[data-save]').onclick = async () => { const k = await add(); if (!k) return; el.querySelector('#oq').value = ''; el.querySelector('#oql').innerHTML = listHtml(); toast('Saved. It will be asked next.'); };
    el.querySelector('[data-now1]').onclick = async () => { const k = await add(); if (!k) return; close(); kidNextQ = { pid: p.id, q: k.q }; renderKids(p.id); };
    el.querySelector('#oql').onclick = async (e) => {
      const n = e.target.closest('[data-now]'); if (n) { const k = S.kidQs.find(x => x.id === n.dataset.now); close(); kidNextQ = { pid: p.id, q: k.q }; renderKids(p.id); return; }
      const r = e.target.closest('[data-rmq]'); if (r) { S.kidQs = S.kidQs.filter(x => x.id !== r.dataset.rmq); await DB.setMeta('kidQs', S.kidQs); el.querySelector('#oql').innerHTML = listHtml(); }
    };
    el.querySelector('[data-x]').onclick = close;
  });
}
async function renderKids(arg) {
  document.body.dataset.kids = '1';
  const exit = `<button class="link small" id="gexit" style="font-size:13px">Grown-up exit</button>`;
  const bindExit = () => {
    $app.querySelector('#gexit').onclick = () => {
      const a = 6 + Math.floor(Math.random() * 7), b = 5 + Math.floor(Math.random() * 8);
      sheet(`<h2>${H('Grown-ups only')}</h2><p>To leave Kids mode, what is ${a} + ${b}?</p><input class="search" inputmode="numeric" id="ans" aria-label="Answer"><p class="small muted" id="msg"></p><div class="row"><button class="btn ghost" data-x>Back</button><button class="btn" data-ok>Leave</button></div>`, (el, close) => {
        el.querySelector('[data-x]').onclick = close;
        el.querySelector('[data-ok]').onclick = () => {
          if (+el.querySelector('#ans').value === a + b) { close(); delete document.body.dataset.kids; go('#/home'); }
          else el.querySelector('#msg').textContent = 'Not quite. Ask a grown-up to help.';
        };
      });
    };
  };
  if (!arg) {
    const kids = children();
    const ids = new Set(S.entries.map(e => e.id));
    const voices = (await DB.all('media')).filter(m => m.kind === 'voice' && ids.has(m.entryId)).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    const theirs = (id) => voices.filter(m => m.speakerId === id);
    $app.innerHTML = `<main class="screen full" style="text-align:center">
      <div class="top"><span>${wordmark()}</span>${exit}</div>
      <div style="margin-top:28px">${beaver('voice', 80)}</div><h1 style="margin:8px 0 24px">${H('Whose turn is it?')}</h1>
      <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:14px">${kids.map(p => { const n = theirs(p.id).length; return `<div class="kidtile"><button class="card" style="width:100%;min-height:170px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px" data-go="#/kids/${p.id}" aria-label="${esc(p.name)}’s turn"><span class="av serif" style="width:72px;height:72px;border-radius:36px;font-size:36px;background:${p.color || '#B5BDAC'}">${esc(p.name[0])}</span><span class="serif" style="font-size:24px">${esc(p.name)}</span><span class="small muted">${n ? n + ' recording' + (n === 1 ? '' : 's') : 'No recordings yet'}</span></button>
        <button class="kspeak" data-speak="${p.id}" aria-label="Listen to ${esc(p.name)}" ${n ? '' : 'disabled'}>${speakerIcon(false)}</button></div>`; }).join('')}</div>
    ${kids.length ? '' : `<p class="muted" style="margin:0 0 14px">Nobody here yet. A grown-up can tick “This is my child” on a person in People.</p>`}<button class="btn ghost block" data-go="#/kids/_art" style="margin-top:18px">${icon('pen', 18)} Drawings &amp; photos</button>
    </main>`;
    bindExit();
    const refresh = () => $app.querySelectorAll('[data-speak]').forEach(b => { const on = VP.id && theirs(b.dataset.speak).some(m => m.id === VP.id) && VP.audio && !VP.audio.paused; b.innerHTML = speakerIcon(on); b.classList.toggle('on', !!on); });
    VP.onchange = (t) => { if (!t) refresh(); };
    $app.querySelector('main').addEventListener('click', (e) => {
      const b = e.target.closest('[data-speak]'); if (!b) return;
      e.stopPropagation();
      const list = theirs(b.dataset.speak); if (!list.length) return;
      if (VP.id && list.some(m => m.id === VP.id) && VP.audio && !VP.audio.paused) { VP.audio.pause(); VP.queue = []; refresh(); return; }
      VP.id = null; vpPlay(list[0], list.slice(1));
    });
    return;
  }
  if (arg === '_art') {
    const kids = children(); let who = '';
    $app.innerHTML = `<main class="screen full"><div class="top"><button class="back" data-go="#/kids">${icon('back')}<span>Back</span></button>${exit}</div>
      <h1 style="margin:10px 0 6px;text-align:center">${H('Drawings & photos')}</h1><p class="small muted" style="text-align:center;margin:0">Tap one to see it big or give it a name.</p>
      <div class="chips scrollx" id="artwho" style="margin:14px 0 4px"></div><div id="artbody"></div></main>`;
    bindExit();
    const drawArt = async () => {
      const all = await kidArt(), body = $app.querySelector('#artbody');
      $app.querySelector('#artwho').innerHTML = `<button class="chip" data-w="" aria-pressed="${!who}">Everyone · ${all.length}</button>` + kids.map(c => `<button class="chip" data-w="${c.id}" aria-pressed="${who === c.id}">${esc(c.name)} · ${all.filter(x => x.e.author === c.id).length}</button>`).join('');
      const groups = kids.filter(c => !who || c.id === who).map(c => [c, all.filter(x => x.e.author === c.id)]).filter(([, l]) => l.length);
      body.innerHTML = groups.length ? groups.map(([c, l]) => `<p class="serif" style="font-size:22px;margin:20px 0 8px">${esc(c.name)}’s drawings &amp; photos</p>${artGrid(l)}`).join('') : `<div class="empty">${beaver('voice')}<span class="serif">No drawings or photos yet.</span>Pick a name, then tap “Draw it” or “Photo it”.</div>`;
      await bindArt(body, all, drawArt);
    };
    $app.querySelector('#artwho').onclick = (e) => { const c = e.target.closest('[data-w]'); if (c) { who = c.dataset.w; drawArt(); } };
    drawArt();
    return;
  }
  const p = personById(arg); if (!p) return go('#/kids');
  const asked = new Set(S.entries.filter(e => e.kind === 'kids' && e.author === p.id).flatMap(e => [e.title, e.prompt]));
  // Your own questions for this child come first, then the built-in ones.
  const mine = (S.kidQs || []).filter(k => !k.for || k.for === p.id).map(k => ({ q: k.q, draw: k.q, own: true }));
  const forced = kidNextQ && kidNextQ.pid === p.id ? { q: kidNextQ.q, draw: kidNextQ.q, own: true } : null; kidNextQ = null;
  const mineLeft = mine.filter(k => !asked.has(k.q));
  const left = KID_QS.filter(k => !asked.has(k.q) && !asked.has(k.draw));
  const kq = forced || (mineLeft.length ? mineLeft[0] : left.length ? left[Math.floor(Math.random() * left.length)] : KID_QS[Math.floor(Math.random() * KID_QS.length)]);
  const draw = !!kq.d;
  let qn = draw ? kq.draw : kq.q; // what the child sees, and the memory's title
  $app.innerHTML = `<main class="screen full" style="text-align:center">
    <div class="top"><button class="back" data-go="#/kids">${icon('back')}<span>Someone else</span></button>${exit}</div>
    <div class="row kidhi" style="justify-content:center;gap:8px;margin:6px 0 0">${beaver('wave', 48)}<p class="serif" style="font-size:22px;margin:0">Hi ${esc(p.name)}!</p></div>
    <h1 id="kq" style="margin:10px 0 18px;font-size:30px">${esc(qn)}</h1>
    <div id="area"></div>
    <div class="row kidbtns" style="margin-top:14px"><button class="btn ghost" id="mVoice">${icon('mic', 20)} Say it</button><button class="btn ghost" id="mDraw">✏︎ Draw it</button><button class="btn ghost" id="mType">Aa Write it</button><button class="btn ghost" id="mPhoto">${icon('photo', 20)} Photo it</button></div>
    <div class="row" style="justify-content:center;gap:18px;margin-top:10px"><button class="link" id="skipq">Another question</button><button class="link" id="ownq">${icon('plus', 16)} My own question</button></div>
    <div id="krecs" style="text-align:left"></div>
    <div id="kart" style="text-align:left"></div>
  </main>
  ${children().length > 1 ? `<nav class="kidtabs" aria-label="Whose turn is it?">${children().map(c => `<button data-go="#/kids/${c.id}" ${c.id === p.id ? 'aria-current="page"' : ''}><span class="av serif" style="background:${c.color || '#B5BDAC'}">${esc(c.name[0])}</span><span>${esc(c.name)}</span></button>`).join('')}</nav>` : ''}`;
  bindExit();
  // Their own recordings, newest first, to play back (as in Version B).
  const drawRecs = async () => {
    const ids = new Set(S.entries.map(e => e.id));
    const recs = (await DB.all('media')).filter(m => m.kind === 'voice' && m.speakerId === p.id && ids.has(m.entryId)).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')).slice(0, 6);
    const box = $app.querySelector('#krecs'); if (!box) return;
    box.innerHTML = recs.length ? `<p class="lbl">${esc(p.name)}’s voice · ${recs.length}</p>${recs.map(m => { const e = S.entries.find(x => x.id === m.entryId); return `<div class="vrow" data-v="${m.id}"><button class="vplay" data-kplay="${m.id}" aria-label="Play">${playIcon(false)}</button><span style="flex:1;min-width:0"><span class="t">${esc(e.title || 'Voice note')}</span><span class="d">${entryDateShort(e)}${isBroken(m) ? ' · <b class="vbad">Can’t play</b>' : ''}</span><span class="vbar"><i></i></span></span></div>`; }).join('')}` : '';
    const byId = new Map(recs.map(m => [m.id, m]));
    VP.onchange = () => box.querySelectorAll('.vrow').forEach(r => { const d = r.querySelector('.d'); if (VP.broken.has(r.dataset.v) && !d.querySelector('.vbad')) d.insertAdjacentHTML('beforeend', ' · <b class="vbad">Can’t play</b>'); const on = VP.id === r.dataset.v, playing = on && VP.audio && !VP.audio.paused; r.querySelector('.vplay').innerHTML = playIcon(playing); r.querySelector('.vbar i').style.width = on && VP.audio && isFinite(VP.audio.duration) && VP.audio.duration ? (VP.audio.currentTime / VP.audio.duration * 100) + '%' : '0'; });
    box.onclick = (e) => { const b = e.target.closest('[data-kplay]'); if (b) vpPlay(byId.get(b.dataset.kplay)); };
  };
  drawRecs();
  // Their own drawings, to look at and name.
  const drawArtOwn = async () => {
    const list = await kidArt(p.id), box = $app.querySelector('#kart'); if (!box) return;
    box.innerHTML = list.length ? `<div class="row" style="margin:22px 0 8px"><p class="lbl" style="flex:1;margin:0">${esc(p.name)}’s drawings &amp; photos · ${list.length}</p><button class="link small" data-go="#/kids/_art">See all</button></div>${artGrid(list.slice(0, 6))}` : '';
    await bindArt(box, list, drawArtOwn);
  };
  drawArtOwn();
  const area = $app.querySelector('#area');
  const saveKid = async (body, blob, kind, seconds, name) => {
    const book = S.books.find(b => b.personId === p.id);
    const e = { ...newEntry(), kind: 'kids', author: p.id, title: name || qn, prompt: qn, body: body || '', bookIds: book ? [book.id] : [], peopleIds: [p.id] };
    await saveEntry(e);
    if (blob) await DB.put('media', { id: uid(), entryId: e.id, kind, blob, mime: blob.type, speakerId: kind === 'voice' ? p.id : undefined, seconds: seconds || undefined, createdAt: new Date().toISOString() });
    await load(); drawRecs(); drawArtOwn();
    area.innerHTML = `<div class="card" style="padding:28px"><span class="serif" style="font-size:28px">Thank you, ${esc(p.name)}!</span><p class="muted">It’s saved in your book.</p><button class="btn" id="again">Next question</button></div>`;
    area.querySelector('#again').onclick = () => renderKids(p.id);
  };
  const voiceUI = () => {
    area.innerHTML = `<button class="btn" id="kr" style="width:160px;height:160px;border-radius:80px;font-size:18px;flex-direction:column">${icon('mic', 40)}<span>Tap to talk</span></button>`;
    let rec = null, chunks = [], stream, busy = false, started = 0;
    area.querySelector('#kr').onclick = async () => {
      const b = area.querySelector('#kr');
      if (rec) { if (rec.state === 'recording') rec.stop(); return; }
      if (busy) return; busy = true; // a quick second tap must not start two recorders
      if (!navigator.mediaDevices || !window.MediaRecorder) { busy = false; toast('Voice notes aren’t supported in this browser.'); return; }
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (_) { busy = false; toast('Ask a grown-up to allow the microphone.'); return; }
      const type = pickAudioType();
      rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined); chunks = [];
      rec.ondataavailable = (ev) => ev.data.size && chunks.push(ev.data);
      rec.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
        const blob = new Blob(chunks, { type: rec.mimeType || type || 'audio/mp4' });
        const secs = Math.round((Date.now() - started) / 1000);
        if (!blob.size || secs < 1) { rec = null; busy = false; toast('That one didn’t record. Try again and talk a little longer.'); voiceUI(); return; }
        saveKid('', blob, 'voice', secs);
      };
      started = Date.now(); recStart(rec); b.style.background = '#8A3B2E'; b.innerHTML = `${icon('stop', 40)}<span>Tap when done</span>`;
    };
  };
  const drawUI = () => {
    area.innerHTML = `<div class="chips" id="dmode" style="justify-content:center;margin:0 0 10px"><button class="chip" data-m="idea" aria-pressed="true">Use this idea</button><button class="chip" data-m="own" aria-pressed="false">My own drawing</button></div>
      <canvas id="cv" width="900" height="900" style="width:100%;max-width:420px;aspect-ratio:1;background:#fff;border:1px solid var(--linen);border-radius:16px;touch-action:none"></canvas>
      <div class="chips" style="justify-content:center;margin:10px 0" id="cols">${['#30312D', '#8A3B2E', '#3F6FB5', '#4F8A4B', '#E0A030', '#B05A9A'].map((c, i) => `<button class="chip" data-c="${c}" aria-label="Colour" aria-pressed="${i === 0}" style="width:44px;padding:0;background:${c}"></button>`).join('')}</div>
      <input class="search" id="dname" maxlength="80" placeholder="What is it? Give it a name" aria-label="Name your drawing" style="max-width:420px;margin:0 auto 10px">
      <div class="row"><button class="btn ghost" id="clr">Start again</button><button class="btn" id="dsave">Save drawing</button></div>`;
    const cv = area.querySelector('#cv'), ctx = cv.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 900, 900); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 12; ctx.strokeStyle = '#30312D';
    let down = false, drew = false;
    const pt = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * 900 / r.width, (e.clientY - r.top) * 900 / r.height]; };
    cv.onpointerdown = (e) => { down = true; cv.setPointerCapture(e.pointerId); const [x, y] = pt(e); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + .1, y + .1); ctx.stroke(); drew = true; };
    cv.onpointermove = (e) => { if (!down) return; const [x, y] = pt(e); ctx.lineTo(x, y); ctx.stroke(); };
    cv.onpointerup = cv.onpointercancel = () => { down = false; };
    area.querySelector('#cols').onclick = (e) => { const c = e.target.closest('[data-c]'); if (!c) return; ctx.strokeStyle = c.dataset.c; area.querySelectorAll('#cols .chip').forEach(x => x.setAttribute('aria-pressed', x === c)); };
    // Draw the idea shown, or anything they like.
    area.querySelector('#dmode').onclick = (e) => {
      const c = e.target.closest('[data-m]'); if (!c) return;
      area.querySelectorAll('#dmode .chip').forEach(x => x.setAttribute('aria-pressed', x === c));
      const own = c.dataset.m === 'own';
      ask(own ? 'Draw anything you like!' : kq.draw); if (own) qn = 'My own drawing';
      area.querySelector('#dname').placeholder = own ? 'What did you draw? Give it a name' : 'What is it? Give it a name';
    };
    area.querySelector('#clr').onclick = () => { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 900, 900); drew = false; };
    area.querySelector('#dsave').onclick = () => { if (!drew) return; const nm = area.querySelector('#dname').value.trim(); cv.toBlob(b => saveKid('', b, 'photo', 0, nm), 'image/png'); };
  };
  // Camera: a photo of the child, or of a drawing or something they made on paper.
  const photoUI = () => {
    let file = null;
    area.innerHTML = `<label class="kcam"><input type="file" accept="image/*" capture="environment" id="kcamin" class="sr"><span id="kcamv">${icon('photo', 40)}<span>Tap to take a photo</span></span></label>
      <input class="search" id="pname" maxlength="80" placeholder="What is it? Give it a name" aria-label="Name your photo" style="max-width:420px;margin:10px auto">
      <div class="row"><button class="btn ghost" id="pagain" hidden>Take another</button><button class="btn" id="psave" disabled>Save photo</button></div>`;
    const inp = area.querySelector('#kcamin');
    inp.onchange = () => {
      file = inp.files[0]; if (!file) return;
      const u = URL.createObjectURL(file);
      area.querySelector('#kcamv').innerHTML = `<img src="${u}" alt="Your photo">`;
      area.querySelector('#psave').disabled = false; area.querySelector('#pagain').hidden = false;
    };
    area.querySelector('#pagain').onclick = () => inp.click();
    area.querySelector('#psave').onclick = async () => { if (!file) return; const nm = area.querySelector('#pname').value.trim(); const f = await shrinkPhoto(file); saveKid('', new Blob([f], { type: f.type || 'image/jpeg' }), 'photo', 0, nm || 'A photo'); };
  };
  const typeUI = () => {
    area.innerHTML = `<textarea id="kt" class="search" style="min-height:160px;border-radius:16px;padding:14px;font-size:20px" aria-label="Your answer"></textarea><button class="btn block" id="ksave">Save</button>`;
    area.querySelector('#ksave').onclick = () => { const v = area.querySelector('#kt').value.trim(); if (v) saveKid(v); };
    area.querySelector('#kt').focus();
  };
  // Drawing gets a drawing prompt; talking and writing get the question.
  const ask = (t) => { qn = t; $app.querySelector('#kq').textContent = t; };
  $app.querySelector('#mVoice').onclick = () => { ask(kq.q); voiceUI(); }; $app.querySelector('#mDraw').onclick = () => { ask(kq.draw); drawUI(); }; $app.querySelector('#mType').onclick = () => { ask(kq.q); typeUI(); };
  $app.querySelector('#mPhoto').onclick = () => { ask(`Take a photo of you, or of something you made`); qn = 'A photo'; photoUI(); };
  $app.querySelector('#skipq').onclick = () => renderKids(p.id);
  $app.querySelector('#ownq').onclick = () => ownQuestionsSheet(p);
  draw ? drawUI() : voiceUI();
}

// Handover: a child's own file, as a dear; backup they can restore on their own phone.
async function handOver(p) {
  const book = S.books.find(b => b.personId === p.id);
  const ok = await confirmSheet(`Hand over ${p.name}’s file?`, `This makes a locked file with ${p.name}’s book, the memories about them, their drawings and recordings, and any letters to them (sealed ones stay sealed). You get a code to give them. They open the file in dear; on their own phone with “I have a dear; backup” and the code. Your copy stays here.`, 'Make the file');
  if (!ok) return;
  // Which memories go, and which chapter each sits in. Chapters that gather a person's memories by themselves are fixed in place,
  // because the people list doesn't travel.
  const L = book ? bookLayout(book) : { chapters: [], all: [] };
  const chapterOf = new Map();
  for (const c of L.chapters) for (const e of c.entries) if (!chapterOf.has(e.id)) chapterOf.set(e.id, c.name);
  const inBook = new Set(L.all.map(e => e.id));
  const entries = (await DB.all('entries')).filter(e => e.kind !== 'private' && (inBook.has(e.id) || (e.peopleIds || []).includes(p.id) || e.toPersonId === p.id || e.author === p.id));
  // Everything gets new ids, so if the file is ever opened on this phone it adds a copy instead of overwriting your own book.
  const newBookId = uid(), idMap = new Map(entries.map(e => [e.id, uid()]));
  const media = (await DB.all('media')).filter(m => idMap.has(m.entryId)).map(m => ({ ...m, id: uid(), entryId: idMap.get(m.entryId), speakerId: m.speakerId === p.id ? 'me' : null }));
  const childBook = { id: newBookId, name: 'my childhood', color: (book && book.color) || '#E3DBCE', chapters: book ? (book.chapters || []).slice() : [], createdAt: new Date().toISOString(), handedOver: true, from: S.name || null };
  const clean = entries.map(e => {
    const out = { ...e, id: idMap.get(e.id), bookIds: [newBookId], peopleIds: [], author: null, chapters: chapterOf.has(e.id) ? { [newBookId]: chapterOf.get(e.id) } : {} };
    if (e.toPersonId) { out.toName = e.toPersonId === p.id ? p.name : (personById(e.toPersonId)?.name || null); out.toPersonId = null; }
    return out;
  });
  const zip = await makeExportZip({ entries: clean, books: [childBook], people: [], media, name: p.name });
  const code = makeLockCode();
  const locked = await lockZip(zip, code, `dear; — ${p.name}’s childhood\n\nThis file is locked. To open it, install dear; and choose “I have a dear; backup”, then type the code you were given.\n`);
  const fname = `dear-${safeName(p.name).toLowerCase()}-childhood-${today()}.zip`;
  if (book) { book.handedOverAt = new Date().toISOString(); book.handoverCode = code; await DB.put('books', book); route(); }
  // Sharing needs a fresh tap on iPhone, so the file is sent from this sheet's button.
  sheet(`<h2>${H(`${p.name}’s file is ready`)}</h2>
    <p class="muted">Give ${esc(p.name)} this code. The file won’t open without it.</p>
    <p class="serif" style="font-size:30px;text-align:center;letter-spacing:2px;margin:14px 0;user-select:all">${code}</p>
    <div class="note">Send the file and the code separately: for example the file by AirDrop or email, and the code in person or on paper. The code is also kept on ${esc(p.name)}’s page here.</div>
    <div class="row" style="margin-top:14px"><button class="btn ghost" data-x>Later</button><button class="btn" data-send>Send the file</button></div>`, (el, close) => {
    el.querySelector('[data-x]').onclick = close;
    el.querySelector('[data-send]').onclick = async () => { if (await shareOrDownload(locked, fname)) { close(); toast(`${p.name}’s file is ready`); } };
  });
}

// The photo album lives in photos.js, voice notes in voice.js, the family tree in tree.js, gathering memories into books in gather.js.

// ---------- photos placed in the text ----------
// Each photo can sit above the text, after a paragraph, or below the text (entry.photoPlaces[mediaId]).
// Bold and italic: written as **bold** and *italic* in the writer, shown properly in books, Read mode and print.
const fmt = (t) => esc(t).replace(/\*\*([^*\n]+?)\*\*/g, '<strong>$1</strong>').replace(/\*([^*\n]+?)\*/g, '<em>$1</em>');
const unfmt = (t) => (t || '').replace(/\*\*([^*\n]+?)\*\*/g, '$1').replace(/\*([^*\n]+?)\*/g, '$1');
const paragraphs = (body) => (body || '').split(/\n+/).filter(x => x.trim());
const photoPlace = (e, id) => (e.photoPlaces || {})[id] || 'bottom';
function placeLabel(e, id) {
  const p = photoPlace(e, id);
  if (p === 'top') return 'Above the text';
  if (p.startsWith('p:')) { const n = +p.slice(2); return n < paragraphs(e.body).length - 1 ? `After paragraph ${n + 1}` : 'Below the text'; }
  return 'Below the text';
}
async function placedHTML(e, media, bodyClass, imgClass, first) {
  const photos = media.filter(m => m.kind === 'photo'), paras = paragraphs(e.body);
  const at = { top: [], bottom: [] }; paras.forEach((_, i) => at[i] = []);
  for (const m of photos) {
    const p = photoPlace(e, m.id), n = p.startsWith('p:') ? +p.slice(2) : -1;
    const img = `<img src="${await mediaUrl(m)}" alt=""${e.page && e.page.renderId === m.id ? ' class="fullpage"' : ''}>`;
    (p === 'top' ? at.top : n >= 0 && n < paras.length - 1 ? at[n] : at.bottom).push(img);
  }
  const group = (l) => l.length ? `<div class="${imgClass}">${l.join('')}</div>` : '';
  return group(at.top) + paras.map((t, i) => `<div class="${bodyClass}${first && i === 0 ? ' dropcap' : ''}">${fmt(t)}</div>${group(at[i])}`).join('') + group(at.bottom);
}
function placeSheet(e, id, onDone) {
  const paras = paragraphs(e.body), cur = photoPlace(e, id), now = cur.startsWith('p:') && +cur.slice(2) >= paras.length - 1 ? 'bottom' : cur;
  const opts = [['top', 'Above the text']].concat(paras.slice(0, -1).map((t, i) => [`p:${i}`, `After “${t.trim().slice(0, 40)}${t.trim().length > 40 ? '…' : ''}”`])).concat([['bottom', 'Below the text']]);
  sheet(`<h2 style="margin:0 0 4px">${H('Where should this photo go?')}</h2><p class="muted small" style="margin:0 0 12px">It shows there in your books and when you print.</p>
    <div class="card" id="plc">${opts.map(([v, l]) => `<button class="list-row" data-v="${v}" style="width:100%;border:0;background:none;text-align:left"><span>${esc(l)}</span><span>${now === v ? '✓' : ''}</span></button>`).join('')}</div>
    ${paras.length < 2 ? '<p class="small muted" style="margin:8px 0 0">Tip: start a new line in your writing to make a new paragraph, then you can put photos in between.</p>' : ''}`, (el, close) => {
    el.querySelector('#plc').onclick = (ev) => { const b = ev.target.closest('[data-v]'); if (!b) return; e.photoPlaces = { ...(e.photoPlaces || {}), [id]: b.dataset.v }; close(); onDone(); };
  });
}

// ---------- print a book (Save as PDF) ----------
async function renderPrint(id) {
  const b = bookById(id); if (!b) return go('#/books');
  const L = bookLayout(b), list = L.all;
  const article = async (e) => {
    const media = await DB.mediaFor(e.id);
    return `<article class="pentry">${pageDate(b, e)}${e.title ? `<h3>${esc(e.title)}</h3>` : ''}${await placedHTML(e, media, 'pbody', 'pimgs', false)}</article>`;
  };
  let html = '';
  const shownCh = L.chapters.filter(c => c.entries.length).map((c, i) => ({ ...c, n: roman(i + 1) })); // empty chapters are left out of the printed book
  const ownP = b.personId && personById(b.personId); html += personEntryPages(ownP, 'pbody', false).map(x => `<article class="pentry">${x}</article>`).join(''); { const pp = await personPhotoPage(ownP, 'pimgs'); if (pp) html += `<article class="pentry">${pp}</article>`; }
  if (shownCh.length) html += `<section class="ptoc"><h2>Contents</h2>${shownCh.map(c => `<p class="crow"><span class="cnum">${c.n}</span><span class="cname">${esc(c.name)}</span><span class="cdots"></span><span class="ccount">${c.entries.length}</span></p>`).join('')}</section>`;
  for (const ch of shownCh) {
    const ab = ch.personId && personById(ch.personId);
    html += `<h2 class="pchap">${portraitCls(b) && ab ? await personOval(ab, portraitCls(b, 'p')) : ''}<span class="pnum">${ch.n}</span>${esc(ch.name)}</h2>`; html += personEntryPages(ab, 'pbody', false).map(x => `<article class="pentry">${x}</article>`).join(''); { const pp = await personPhotoPage(ab, 'pimgs'); if (pp) html += `<article class="pentry">${pp}</article>`; }
    for (const e of ch.entries) html += await article(e);
  }
  if (L.rest.length && L.chapters.some(c => c.entries.length)) html += `<h2 class="pchap">More memories</h2>`;
  for (const e of L.rest) html += await article(e);
  const lets = bookLetters(b);
  if (lets.length) { html += `<h2 class="pchap">Letters</h2>`; for (const l of lets) html += `<article class="pentry pletter">${await letterPageHTML(b, l, 'pbody')}</article>`; }
  $app.innerHTML = `<div class="noprint screen full" style="padding-bottom:0">${header('', { back: 'Book' })}<div style="text-align:center">${beaver('gift', 80)}</div><div class="note">Tap <b>Save as PDF</b>, then choose Print. On iPhone, pinch out on the preview and use Share → Save to Files. On Android, choose “Save as PDF” as the printer.</div><button class="btn block" id="pr" style="margin:12px 0">Save as PDF</button></div>
    <div class="printbook ${bookFontClass(b)}"><section class="pcover">${await titlePageHTML(b, list, true)}</section>${dedicationHTML(b) ? `<section class="pcover pded">${dedicationHTML(b)}</section>` : ''}${html}${bookEnding(b) ? `<section class="pend">${bookEnding(b)}</section>` : ''}</div>`;
  // Page numbers and the book's title in the page margins (shown where the browser supports it: Chrome and Android; iPhone leaves them out).
  const ps = document.createElement('style'); ps.id = 'pagestyle';
  ps.textContent = `@page{margin:18mm 16mm 20mm;@top-center{content:${JSON.stringify(b.name)};font:9pt 'EB Garamond',serif;letter-spacing:.12em;color:#66625B}@bottom-center{content:counter(page);font:10pt 'EB Garamond',serif;color:#66625B}}@page:first{@top-center{content:none}@bottom-center{content:none}}${isHeritage(b) ? '@media print{html,body{background:#E8DFCB!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}}' : ''}`;
  document.getElementById('pagestyle')?.remove(); document.head.appendChild(ps);
  window.addEventListener('hashchange', () => ps.remove(), { once: true });
  $app.querySelector('#pr').onclick = () => window.print();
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
    if (params.get('book')) { e.bookIds = [params.get('book')]; if (params.get('chapter')) e.chapters = { [params.get('book')]: params.get('chapter') }; }
    if (params.get('person')) {
      const pid = params.get('person'); e.peopleIds = [pid];
      const pb = S.books.find(b => b.personId === pid); if (pb && !e.bookIds.includes(pb.id)) e.bookIds.push(pb.id);
    }
    if (!e.bookIds.length) { const me = S.books.find(b => b.name === 'me' && !b.personId); if (me) e.bookIds = [me.id]; }
    isNew = true;
  } else {
    e = await DB.get('entries', idPart);
    if (!e) { toast('That memory could not be found.'); return go('#/home'); }
    if (e.kind === 'private') return go('#/private');
  }
  const media = isNew ? [] : await DB.mediaFor(e.id);
  writer = { e, media, isNew, dirty: false, saved: !isNew, timer: null, rec: null };
  const firstBook = bookById((e.bookIds || [])[0]);
  const greet = firstBook ? `dear; ${firstBook.name},` : 'dear; me,';
  $app.innerHTML = `<div class="writer"><main class="screen">
    <div class="top"><button class="back" id="done">${icon('back')}<span>Save</span></button><span class="row" style="flex:none;gap:4px"><span class="saved" id="saved" aria-live="polite">${writer.saved ? 'Saved ✓' : ''}</span><button class="iconbtn" id="fav" aria-pressed="${!!e.fav}" aria-label="Favourite" style="font-size:22px">${e.fav ? '★' : '☆'}</button></span></div>
    ${e.kind === 'kids' && e.author ? `<p class="small muted" style="margin:0">Answered by ${esc(personById(e.author)?.name || 'a child')} in Kids mode</p>` : ''}
    <div class="wmeta"><label ${e.approx ? 'hidden' : ''} id="datelab">Date <input type="date" id="date" value="${e.date}" max="${today()}"></label><button class="link small" id="approxbtn" style="min-height:32px">${e.approx ? esc(approxText(e, true)) + ' · change' : 'Not sure of the day?'}</button><span>${e.createdAt ? new Date(e.createdAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : ''}</span></div>
    <div class="serif greet" id="greet">${esc(greet)}</div>
    <textarea class="title-in" dir="auto" id="title" rows="1" placeholder="Title (optional)" aria-label="Title">${esc(e.title)}</textarea>
    ${isNew && params.get('prompt') && PROMPTS.includes(params.get('prompt')) ? `<button class="link small" id="nextq" style="margin:0 0 6px">↻ Ask me another question</button>` : ''}
    <div class="flow" id="flow"></div>
    <div id="mediabox"></div>
    <div class="tools">
      <label style="display:contents"><input type="file" accept="image/*" multiple id="addphoto" class="sr"><button type="button" onclick="this.previousElementSibling.click()">${icon('photo', 18)} Photo</button></label>
      <button type="button" id="recbtn" title="Records your voice as a sound file">${icon('mic', 18)} Voice note</button>
      ${window.SpeechRecognition || window.webkitSpeechRecognition ? `<button type="button" id="speakbtn" aria-pressed="false" title="Turns what you say into typed words">${icon('mic', 18)} Speak to type</button>` : ''}
      <span class="fmtpair"><button type="button" id="fmtb" aria-label="Bold" title="Bold"><b style="font-size:16px">B</b></button><button type="button" id="fmti" aria-label="Italic" title="Italic"><i class="serif" style="font-size:18px">I</i></button></span>
      ${S.teen ? `<button type="button" id="doodlebtn">✏︎ Doodle</button><button type="button" id="pagebtn">📒 ${e.page ? 'Edit page' : 'Scrapbook page'}</button>` : ''}
    </div>
    ${(() => { const bchip = (b) => `<button class="chip" data-b="${b.id}" aria-pressed="${(e.bookIds || []).includes(b.id)}"><span class="wm" style="font-size:10px">dear;</span> <span class="serif">${esc(b.name)}</span></button>`;
      const main = S.books.filter(b => !b.personId || (e.bookIds || []).includes(b.id)), more = S.books.filter(b => !main.includes(b));
      return `<div class="section"><p class="lbl" style="margin-top:8px">Keep it in</p><div class="chips" id="books">${main.map(bchip).join('') || '<span class="muted small">No books yet. Make one in Books.</span>'}${more.length ? `<button class="chip" id="morebooks">+ ${more.length} more</button><span id="morewrap" hidden>${more.map(bchip).join('')}</span>` : ''}</div></div>`; })()}
    <div id="chaps"></div>
    ${S.people.length ? `<details class="section whodd" id="whodd"><summary><span class="lbl" style="margin:0">Who was there</span><span class="whosel small muted" id="whosel"></span><span class="whocar" aria-hidden="true">▾</span></summary><div class="chips" id="ppl">${S.people.map(p => `<button class="chip" data-p="${p.id}" aria-pressed="${(e.peopleIds || []).includes(p.id)}">${esc(p.name)}</button>`).join('')}</div></details>` : ''}
    <div class="section"><p class="lbl" style="margin-top:8px" id="moodq">${e.date === today() ? 'How did today feel?' : 'How did that day feel?'}</p>
      <div class="mood" role="group" aria-labelledby="moodq">${MOODS.map(m => `<button data-m="${m}" aria-pressed="${e.mood === m}">${m}</button>`).join('')}</div>
      <p class="small muted" style="margin:6px 0 0">Optional. Only you can see it, and it stays out of books.</p></div>
    <div style="margin-top:20px;text-align:center"><button class="link small" id="sendm" style="font-size:14px">Send a copy to someone…</button></div>
    ${isNew ? '' : '<div style="margin-top:12px"><button class="btn danger block" id="del">Delete this memory</button></div>'}
  </main></div>`;
  const q = (s) => $app.querySelector(s);
  const changed = () => { writer.dirty = true; q('#saved').textContent = ''; clearTimeout(writer.timer); writer.timer = setTimeout(flush, 700); };
  const ti = q('#title'), growT = () => { ti.style.height = 'auto'; ti.style.height = ti.scrollHeight + 'px'; };
  ti.oninput = (ev) => { if (ti.value.includes('\n')) ti.value = ti.value.replace(/\n/g, ' '); e.title = ti.value; growT(); changed(); };
  ti.onkeydown = (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); q('#flow .body-in').focus(); } };
  requestAnimationFrame(growT);
  const nq = q('#nextq');
  nq && (nq.onclick = () => {
    const pool = promptSet(ti.value).filter(x => x !== ti.value); const next = pool[Math.floor(Math.random() * pool.length)];
    ti.value = next; e.title = next; growT(); if (writer.saved || (e.body || '').trim()) changed();
  });
  // The writing and its photos as one page: the text is split into parts, with photos in between.
  const flow = q('#flow');
  const segs = () => [...flow.querySelectorAll('.body-in')];
  const growSeg = (t, last) => { t.style.height = 'auto'; t.style.height = Math.max(t.scrollHeight, last ? 120 : 0) + 'px'; };
  const nonEmpty = (txt) => txt.split('\n').filter(x => x.trim()).length;
  writer.buildFlow = async () => {
    const photos = writer.media.filter(m => m.kind === 'photo'), lines = (e.body || '').split('\n'), total = nonEmpty(e.body || '');
    const at = new Map(), top = [], bottom = [];
    for (const m of photos) {
      const pl = photoPlace(e, m.id), n = pl.startsWith('p:') ? +pl.slice(2) : -1;
      if (pl === 'top') top.push(m); else if (n >= 0 && n < total - 1) { if (!at.has(n)) at.set(n, []); at.get(n).push(m); } else bottom.push(m);
    }
    const gaps = [...at.keys()].sort((a, b) => a - b);
    const parts = []; let cur = [], count = 0, gi = 0;
    for (const ln of lines) { cur.push(ln); if (ln.trim()) { if (gi < gaps.length && count === gaps[gi]) { parts.push(cur.join('\n')); cur = []; gi++; } count++; } }
    parts.push(cur.join('\n'));
    const fig = (m) => `<figure class="inph" data-ph="${m.id}"><button class="phopen" data-view="${m.id}" aria-label="Look at photo"><img data-media="${m.id}" alt="Photo"></button><button class="x" data-rm="${m.id}" aria-label="Remove photo">×</button><button class="mv" data-place="${m.id}" aria-label="Move photo">↕</button></figure>`;
    flow.innerHTML = top.map(fig).join('') + parts.map((t, i) => `<textarea class="body-in" dir="auto" rows="1" data-seg="${i}" placeholder="${i === 0 ? 'Begin writing… or tap 🎙 on your keyboard to speak' : ''}" aria-label="Your memory">${esc(t)}</textarea>${i < gaps.length ? at.get(gaps[i]).map(fig).join('') : ''}`).join('') + bottom.map(fig).join('');
    const ts = segs(); ts.forEach((t, i) => growSeg(t, i === ts.length - 1));
    for (const img of flow.querySelectorAll('img[data-media]')) { const m = writer.media.find(x => x.id === img.dataset.media); if (m) img.src = await mediaUrl(m); }
  };
  // Typing: join the parts back together and keep each photo after the same paragraph.
  flow.oninput = (ev) => {
    const t = ev.target.closest('.body-in'); if (!t) return;
    const ts = segs(); growSeg(t, t === ts[ts.length - 1]);
    e.body = ts.map(x => x.value).join('\n');
    const places = { ...(e.photoPlaces || {}) }; let before = 0;
    ts.forEach((x, i) => {
      before += nonEmpty(x.value);
      let el = x.nextElementSibling;
      while (el && el.matches('figure')) { if (i < ts.length - 1) places[el.dataset.ph] = before ? `p:${before - 1}` : 'top'; el = el.nextElementSibling; }
    });
    e.photoPlaces = places; changed();
  };
  // Remember where the cursor was, so a new photo goes there.
  const readCaret = (t) => {
    const ts = segs(), i = ts.indexOf(t), pos = t.selectionEnd, atStart = pos === 0 || t.value[pos - 1] === '\n';
    const le = atStart ? pos : t.value.indexOf('\n', pos), lineEnd = le < 0 ? t.value.length : le; // at the start of a line: before it; else after it
    const upto = ts.slice(0, i).map(x => x.value).concat(t.value.slice(0, lineEnd)).join('\n');
    return { before: nonEmpty(upto), atEnd: i === ts.length - 1 && !t.value.slice(lineEnd).trim() };
  };
  flow.addEventListener('focusout', (ev) => { const t = ev.target.closest('.body-in'); if (t && writer) writer.caret = readCaret(t); });
  // B and I wrap the chosen words in ** or *. Tapping them keeps the keyboard and the selection.
  const wrapSel = (mark) => {
    const a = document.activeElement, t = a && a.matches && a.matches('#flow .body-in') ? a : writer.lastSel && writer.lastSel.t;
    if (!t) { toast('Tap into your writing first'); return; }
    const s0 = a === t ? t.selectionStart : writer.lastSel.s, s1 = a === t ? t.selectionEnd : writer.lastSel.e, v = t.value, sel = v.slice(s0, s1);
    const on = sel.startsWith(mark) && sel.endsWith(mark) && sel.length > mark.length * 2;
    const rep = on ? sel.slice(mark.length, -mark.length) : mark + sel + mark;
    t.value = v.slice(0, s0) + rep + v.slice(s1); t.focus();
    const c0 = sel ? s0 : s0 + mark.length, c1 = sel ? s0 + rep.length : c0; t.setSelectionRange(c0, c1);
    t.dispatchEvent(new Event('input', { bubbles: true }));
  };
  flow.addEventListener('select', (ev) => { const t = ev.target.closest && ev.target.closest('.body-in'); if (t && writer) writer.lastSel = { t, s: t.selectionStart, e: t.selectionEnd }; }, true);
  flow.addEventListener('keyup', (ev) => { const t = ev.target.closest('.body-in'); if (t && writer) writer.lastSel = { t, s: t.selectionStart, e: t.selectionEnd }; });
  flow.addEventListener('pointerup', (ev) => { const t = ev.target.closest('.body-in'); if (t && writer) setTimeout(() => { if (writer) writer.lastSel = { t, s: t.selectionStart, e: t.selectionEnd }; }, 0); });
  // Speak to write: what you say is typed into the writing where the cursor is (or at the end). Done on the phone by the browser's own speech service.
  const sp = q('#speakbtn');
  if (sp) {
    let rec = null;
    const stop = () => { if (rec) { try { rec.stop(); } catch (_) {} } rec = null; sp.setAttribute('aria-pressed', 'false'); sp.innerHTML = `${icon('mic', 18)} Speak to type`; };
    sp.addEventListener('pointerdown', (ev) => ev.preventDefault());
    sp.onclick = () => {
      if (rec) { stop(); return; }
      // Say plainly where the words go before the first use.
      if (!S.speechOk) {
        sheet(`<h2>${H('Before you speak')}</h2><p class="muted">Speak to type uses your phone’s own speech service to turn what you say into words. On iPhone that is usually Apple’s, and on Android Google’s, so what you say may be sent to them for this. dear; never receives or keeps the sound.</p><p class="muted">If you’d rather nothing leaves the phone, type instead, or record a Voice note: voice notes stay on this phone.</p>
          <div class="row" style="margin-top:14px"><button class="btn ghost" data-x>Not now</button><button class="btn" data-ok>Use Speak to type</button></div>`, (el, close) => {
          el.querySelector('[data-x]').onclick = close;
          el.querySelector('[data-ok]').onclick = () => { S.speechOk = true; DB.setMeta('speechOk', true); close(); sp.onclick(); };
        });
        return;
      }
      const a = document.activeElement;
      const t = a && a.matches && a.matches('#flow .body-in') ? a : (writer.lastSel && writer.lastSel.t && document.contains(writer.lastSel.t) ? writer.lastSel.t : [...flow.querySelectorAll('.body-in')].pop());
      if (!t) return;
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      rec = new SR(); rec.lang = SPEECH_LANG; rec.continuous = true; rec.interimResults = false;
      let at = a === t ? t.selectionEnd : (writer.lastSel && writer.lastSel.t === t ? writer.lastSel.e : t.value.length);
      rec.onresult = (ev) => {
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          if (!ev.results[i].isFinal) continue;
          let words = ev.results[i][0].transcript.trim(); if (!words) continue;
          const before = t.value.slice(0, at);
          if (!before.trim() || /[.!?]\s*$/.test(before)) words = words[0].toUpperCase() + words.slice(1);
          const pad = before && !/\s$/.test(before) ? ' ' : '';
          t.value = before + pad + words + t.value.slice(at); at += pad.length + words.length;
          t.dispatchEvent(new Event('input', { bubbles: true }));
        }
      };
      rec.onerror = (ev) => { const e0 = ev.error; stop(); if (e0 === 'no-speech' || e0 === 'aborted') return; toast(e0 === 'not-allowed' || e0 === 'service-not-allowed' ? 'Speaking isn’t allowed here. Tap the mic on your keyboard instead.' : 'Couldn’t hear that. Try again, or use the mic on your keyboard.'); };
      rec.onend = () => { if (rec) stop(); };
      try { rec.start(); sp.setAttribute('aria-pressed', 'true'); sp.innerHTML = `${icon('mic', 18)} Listening… tap to stop`; }
      catch (_) { stop(); toast('Speaking isn’t available here. Tap the mic on your keyboard instead.'); }
    };
    window.addEventListener('hashchange', stop, { once: true });
  }
  for (const [id, mark] of [['#fmtb', '**'], ['#fmti', '*']]) { const b = q(id); if (!b) continue; b.addEventListener('pointerdown', (ev) => ev.preventDefault()); b.onclick = () => wrapSel(mark); }
  writer.placeNew = (id) => {
    const a = document.activeElement, c = a && a.matches && a.matches('#flow .body-in') ? readCaret(a) : writer.caret;
    if (!c || c.atEnd) return; // no cursor, or at the very end: below the text
    e.photoPlaces = { ...(e.photoPlaces || {}), [id]: c.before ? `p:${c.before - 1}` : 'top' };
  };
  writer.buildFlow();
  if (isNew && !params.get('voice')) setTimeout(() => q('#flow .body-in').focus(), 50);
  q('#approxbtn').onclick = () => approxSheet(e, () => { q('#approxbtn').textContent = e.approx ? approxText(e, true) + ' · change' : 'Not sure of the day?'; q('#datelab').hidden = !!e.approx; q('#date').value = e.date; changed(); });
  q('#date').onchange = (ev) => { if (ev.target.value) { e.date = ev.target.value; q('#moodq').textContent = e.date === today() ? 'How did today feel?' : 'How did that day feel?'; changed(); } };
  const drawChaps = () => {
    const bs = e.bookIds.map(bookById).filter(b => b && b.chapters && b.chapters.length);
    e.chapters = e.chapters || {};
    q('#chaps').innerHTML = bs.map(b => `<label class="field"><span>Chapter in dear; ${esc(b.name)}</span><select data-cb="${b.id}"><option value="">No chapter</option>${b.chapters.map(c => `<option ${e.chapters[b.id] === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>`).join('');
  };
  drawChaps();
  q('#chaps').onchange = (ev) => { const sel = ev.target.closest('[data-cb]'); if (!sel) return; e.chapters[sel.dataset.cb] = sel.value || undefined; changed(); };
  q('#fav').onclick = () => { e.fav = !e.fav; q('#fav').textContent = e.fav ? '★' : '☆'; q('#fav').setAttribute('aria-pressed', e.fav); changed(); };
  q('#morebooks') && (q('#morebooks').onclick = () => { q('#morewrap').hidden = false; q('#morebooks').remove(); });
  q('#books') && (q('#books').onclick = (ev) => { const c = ev.target.closest('[data-b]'); if (!c) return; toggle(e.bookIds, c.dataset.b, c); drawChaps(); const fb = bookById(e.bookIds[0]); q('#greet').textContent = fb ? `dear; ${fb.name},` : 'dear; me,'; changed(); });
  const whoSel = () => { const el = q('#whosel'); if (!el) return; const n = S.people.filter(p => (e.peopleIds || []).includes(p.id)).map(p => p.name); el.textContent = n.length ? n.join(', ') : 'Add people'; };
  whoSel();
  q('#ppl') && (q('#ppl').onclick = (ev) => { const c = ev.target.closest('[data-p]'); if (!c) return; toggle(e.peopleIds, c.dataset.p, c); whoSel(); changed(); });
  $app.querySelector('.mood').onclick = (ev) => { const b = ev.target.closest('[data-m]'); if (!b) return; e.mood = e.mood === b.dataset.m ? null : b.dataset.m; $app.querySelectorAll('.mood button').forEach(x => x.setAttribute('aria-pressed', x.dataset.m === e.mood)); changed(); };
  q('#done').onclick = async () => { await closeWriter(); history.length > 1 ? history.back() : go('#/home'); };
  q('#addphoto').onchange = async (ev) => {
    for (const f0 of [...ev.target.files]) {
      const f = await shrinkPhoto(f0);
      const m = { id: uid(), entryId: e.id, kind: 'photo', blob: f, mime: f.type, name: f.name, createdAt: new Date().toISOString() };
      writer.media.push(m); writer.placeNew(m.id); await ensureSaved(); await DB.put('media', m);
    }
    ev.target.value = ''; await saveEntry(e); drawMedia(); markSaved();
  };
  q('#recbtn').onclick = () => toggleRecording();
  q('#sendm').onclick = async () => { if (!(e.body || '').trim() && !e.title && !writer.media.length) { toast('Write something first'); return; } await ensureSaved(); await saveEntry(e); sendMemory(e); };
  q('#pagebtn') && (q('#pagebtn').onclick = async () => { await ensureSaved(); openScrapbook(e, async (page, blob) => {
    if (!writer) return;
    if (page.renderId) { await DB.del('media', page.renderId); if (urls.has(page.renderId)) { URL.revokeObjectURL(urls.get(page.renderId)); urls.delete(page.renderId); } }
    const m = { id: uid(), entryId: e.id, kind: 'photo', blob, mime: 'image/jpeg', name: 'Scrapbook page', createdAt: e.page && e.page.createdAt ? e.page.createdAt : new Date().toISOString() };
    await DB.put('media', m);
    e.page = { ...page, renderId: m.id }; await saveEntry(e);
    writer.media = (await DB.mediaFor(e.id)).filter(x => x.kind !== 'pageitem');
    drawMedia(); markSaved(); q('#pagebtn').textContent = '📒 Edit page'; toast('Page saved');
  }); });
  q('#doodlebtn') && (q('#doodlebtn').onclick = () => openDoodle(async (blob) => {
    if (!writer) return;
    const m = { id: uid(), entryId: e.id, kind: 'photo', blob, mime: 'image/jpeg', name: 'Doodle', createdAt: new Date().toISOString() };
    writer.media.push(m); writer.placeNew(m.id); await ensureSaved(); await DB.put('media', m); await saveEntry(e); drawMedia(); markSaved(); toast('Doodle added');
  }));
  q('#del') && (q('#del').onclick = async () => {
    if (await confirmSheet('Delete this memory?', 'It will be removed from every book, with its photos and voice notes. You can put it back from Recently deleted in Settings for 30 days.', 'Delete', true)) {
      await trashEntry(e.id); writer = null; await load(); toast('Moved to Recently deleted'); go('#/home');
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
  box.innerHTML = `    ${voices.map((m, i) => `<div class="voice"><div class="row" style="gap:6px">${icon('mic', 18)}<audio controls preload="metadata" data-audio="${m.id}"></audio><button class="iconbtn" data-rm="${m.id}" aria-label="Delete voice note ${i + 1}">×</button></div>
      <button class="spk" data-spk="${m.id}">Speaking: <b>${esc(m.speakerId ? speakerName(m.speakerId).replace(' (you)', '') : 'who?')}</b> <span aria-hidden="true">›</span></button></div>`).join('')}`;
  for (const m of writer.media) {
    const u = await mediaUrl(m);
    const el = box.querySelector(`[data-media="${m.id}"],[data-audio="${m.id}"]`); if (!el) continue;
    if (el.tagName === 'AUDIO') el.onerror = () => { if (el.closest('.voice') && !el.closest('.voice').querySelector('.vbroken')) el.closest('.voice').insertAdjacentHTML('beforeend', `<p class="small vbroken">${esc(BROKEN_MSG)}</p>`); };
    el.src = u;
  }
  if (writer.buildFlow) await writer.buildFlow(); // photos sit inside the writing
  const removeOne = async (id) => { await trashMedia([id], { keepEntry: true }); if (urls.has(id)) { URL.revokeObjectURL(urls.get(id)); urls.delete(id); } writer.media = writer.media.filter(m => m.id !== id); drawMedia(); };
  const flow = $app.querySelector('#flow');
  box.onclick = flow.onclick = async (ev) => {
    const pl = ev.target.closest('[data-place]');
    if (pl) { placeSheet(writer.e, pl.dataset.place, async () => { await ensureSaved(); await saveEntry(writer.e); drawMedia(); markSaved(); }); return; }
    const v = ev.target.closest('[data-view]');
    if (v) { const ps = writer.media.filter(m => m.kind === 'photo'); photoViewer(ps, ps.findIndex(m => m.id === v.dataset.view), { deleteOne: (m) => removeOne(m.id) }); return; }
    const sp = ev.target.closest('[data-spk]');
    if (sp) { const m = writer.media.find(x => x.id === sp.dataset.spk); speakerSheet(m, () => drawMedia()); return; }
    const b = ev.target.closest('[data-rm]'); if (!b) return;
    const isPhoto = (writer.media.find(m => m.id === b.dataset.rm) || {}).kind === 'photo';
    if (!(await confirmSheet(isPhoto ? 'Remove this photo?' : 'Delete this voice note?', 'It will be taken out of this memory. You can put it back from Recently deleted in Settings for 30 days.', 'Delete', true))) return;
    await removeOne(b.dataset.rm);
  };
}
async function toggleRecording() {
  const btn = $app.querySelector('#recbtn');
  if (writer.rec) { writer.rec.stop(); return; }
  if (!navigator.mediaDevices || !window.MediaRecorder) { toast('Voice notes aren’t supported in this browser.'); return; }
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
  catch (_) { toast('dear; needs microphone permission to record. You can allow it in Settings.'); return; }
  const type = pickAudioType();
  const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
  const chunks = []; const started = Date.now();
  rec.ondataavailable = (ev) => ev.data.size && chunks.push(ev.data);
  rec.onstop = async () => {
    stream.getTracks().forEach(t => t.stop()); clearInterval(writer && writer.recTick);
    const w = writer; if (!w) return; w.rec = null;
    btn.classList.remove('rec'); btn.innerHTML = `${icon('mic', 18)} Voice note`;
    const blob = new Blob(chunks, { type: rec.mimeType || type || 'audio/mp4' });
    if (!blob.size) { toast('Nothing was recorded. Please try again.'); return; }
    const m = { id: uid(), entryId: w.e.id, kind: 'voice', blob, mime: blob.type, seconds: Math.round((Date.now() - started) / 1000), speakerId: 'me', createdAt: new Date().toISOString() };
    w.media.push(m); await ensureSaved(); await DB.put('media', m); drawMedia(); markSaved();
  };
  recStart(rec); writer.rec = rec;
  btn.classList.add('rec');
  const tick = () => { const s = Math.round((Date.now() - started) / 1000); btn.innerHTML = `${icon('stop', 18)} Stop · ${Math.floor(s / 60)}:${pad(s % 60)}`; };
  tick(); writer.recTick = setInterval(tick, 1000);
}
async function ensureSaved() { if (writer && !writer.saved) { await saveEntry(writer.e); writer.saved = true; } }
function markSaved() { const s = $app.querySelector('#saved'); if (s) s.textContent = 'Saved ✓'; Drive.soon(); }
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
const TEMPLATES = {
  'My life story': ['My childhood', 'My parents and upbringing', 'My teenage years', 'Becoming an adult', 'Love and relationships', 'Becoming a mother', 'Building my businesses', 'Financial struggles and achievements', 'Decisions that changed my life', 'Who I am becoming'],
  'A child’s book': ['Before you were born', 'The day you arrived', 'Your first year', 'Little you', 'School days', 'Things you said', 'Your firsts', 'What I hope for you'],
  'Our story': ['How we met', 'First impressions', 'Our first home', 'Adventures together', 'Hard times', 'Our ambitions', 'How we grew together'],
  'Our roots': ['Grandparents', 'Where we come from', 'Family recipes', 'Traditions', 'Family sayings', 'Stories passed down'],
};
// The plan year: next year in December, otherwise this year.
const planYear = () => new Date().getFullYear() + (new Date().getMonth() === 11 ? 1 : 0);
function renderBooks() {
  const counts = {}; S.books.forEach(b => counts[b.id] = bookCount(b));
  const y = new Date().getFullYear();
  const handed = S.books.filter(b => b.handedOver);
  $app.innerHTML = `<main class="screen">
    ${header('Your books')}
    <div class="row bookshi" style="gap:10px;align-items:center"><p class="muted" style="flex:1">One memory can sit in several books. Change it once and it changes everywhere.</p>${beaver('read', 56)}</div>
    <div class="shelf" style="margin-top:16px">
      ${S.books.filter(b => !b.personId).map(b => { return `<div class="vswipe bsw" data-bid="${b.id}"><span class="vunder" aria-hidden="true">Remove</span><button class="cover" data-go="#/book/${b.id}" style="background-color:${b.color};color:${coverInk(b.color)}"><span><span class="wm">dear;</span><span class="serif" style="display:block">${esc(b.name)}</span></span><span class="n">${counts[b.id] || 0} memor${counts[b.id] === 1 ? 'y' : 'ies'}${b.handedOverAt ? ' · handed over' : ''}</span></button></div>`; }).join('')}
      <button class="cover add" id="addbook">+ New book</button>
    </div>
    ${(() => { const pbs = S.books.filter(b => b.personId); return pbs.length ? `<details class="pbooks"><summary><span>People’s own books</span><span class="small muted">${pbs.length}</span><span class="whocar" aria-hidden="true">▾</span></summary>${pbs.map(b => `<div class="vswipe bsw prsw" data-bid="${b.id}"><span class="vunder" aria-hidden="true">Remove</span><button class="pbrow" data-go="#/book/${b.id}"><span class="pbdot" style="background:${b.color}"></span><span class="serif" style="flex:1">${esc(b.name)}</span><span class="small muted">${counts[b.id] || 0}</span></button></div>`).join('')}</details>` : ''; })()}
    ${handed.length ? `<p class="small muted" style="margin-top:10px">“my childhood” was handed over to you. It’s yours now.</p>` : ''}
    ${bookIdeas()}
    ${S.teen ? '' : `<p class="lbl">Your years</p>
    <button class="card" id="yearbook" style="width:100%;text-align:left;display:flex;justify-content:space-between;align-items:center;min-height:56px;margin-bottom:8px"><span><span class="serif" style="font-size:19px">A year in one book</span><br><span class="small muted">Every memory from a year, a chapter for each month</span></span><span>→</span></button>
    <button class="cover" style="background-color:#30312D;color:#F8F6F1;aspect-ratio:auto;min-height:110px;width:100%" data-go="#/review/${y}"><span class="wm">dear;</span><span><span class="serif" style="display:block">${y}</span><span class="n">Your year in review</span></span></button>
    <button class="link small" data-go="#/plan/${planYear()}" style="margin-top:6px">Your ${planYear()} plan is in Journal →</button>`}
    <p class="lbl">Letters</p>
    <button class="card" style="width:100%;text-align:left;display:flex;justify-content:space-between;align-items:center;min-height:56px" data-go="#/letters"><span>Sealed letters</span><span class="muted small">${S.letters.length}</span></button>
    <p class="lbl">Print or export</p>
    <div class="card"><p style="margin:0 0 8px">Open a book and tap <b>Preview & print</b> to see it page by page, then save it as a PDF. Ordering printed books comes later.</p><button class="btn ghost" data-go="#/settings">Export everything</button></div>
  </main>${tabs('books')}`;
  $app.querySelector('#addbook').onclick = () => bookSheet();
  swipeRows($app.querySelector('main'), '.bsw', async (row, back) => { const bk = bookById(row.dataset.bid); if (!bk || !(await removeBook(bk))) back(); });
  bindBookIdeas($app); bindNewBookIdeas($app);
  const yb = $app.querySelector('#yearbook'); yb && (yb.onclick = () => yearBookSheet());
}
// Removes a book. Its memories stay in the journal. A person's own book hands its memories back to that person, so they stay under their name and can join any book as a chapter.
async function removeBook(book) {
  const who = book.personId && personById(book.personId);
  const msg = who ? `The book is removed. Its memories and ${who.name}’s pages stay under their name in People, and you can add ${who.name} to any book as a chapter.` : 'The book is removed. Its memories stay in your journal and any other books.';
  if (!(await confirmSheet(`Remove “${book.name}”?`, msg, 'Remove book', true))) return false;
  for (const e of S.entries.filter(x => (x.bookIds || []).includes(book.id))) {
    e.bookIds = e.bookIds.filter(id => id !== book.id);
    if (who) { e.peopleIds = e.peopleIds || []; if (!e.peopleIds.includes(who.id)) e.peopleIds.push(who.id); }
    await saveEntry(e);
  }
  await DB.del('books', book.id); await load();
  if (location.hash.startsWith('#/books')) { route(); toast(who ? `Removed. ${who.name}’s memories stay under their name.` : 'Book removed'); }
  else if (who) { go('#/person/' + who.id); setTimeout(() => personToBookSheet(who), 350); } else go('#/books');
  return true;
}
function bookSheet(book, preset) {
  sheet(`<h2>${H(book ? 'Edit book' : 'A new book')}</h2>
    <label class="field"><span>dear; …</span><input id="bn" value="${esc(book ? book.name : '')}" placeholder="e.g. Leo, us, our roots"></label>
    <p class="small muted" style="margin:0 0 6px">Cover</p>
    <div id="cc">${[['Light', COVER_COLOURS.slice(0, 5)], ['Dark', COVER_COLOURS.slice(5)]].map(([t, cs]) => `<p class="small muted" style="margin:6px 0 4px">${t}</p><div class="chips">${cs.map(c => `<button class="chip" data-c="${c}" aria-label="${t} cover colour" aria-pressed="${(book ? book.color : COVER_COLOURS[0]) === c}" style="width:44px;padding:0;background:${c}"></button>`).join('')}</div>`).join('')}</div>
    <p class="small muted" style="margin:16px 0 6px">Chapters (optional)${book && book.chapterLinks && Object.keys(book.chapterLinks).length ? ' · chapters named after a person fill themselves' : ''}</p>
    ${book ? '' : `<div class="chips" id="tpl" style="margin-bottom:8px">${Object.keys(TEMPLATES).map(t => `<button class="chip" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div>`}
    <textarea id="chs" class="search" style="min-height:120px;border-radius:14px;padding:10px 14px;margin:0" placeholder="One chapter per line" aria-label="Chapters, one per line">${esc((book && book.chapters || []).join('\n'))}</textarea>
    <div class="row" style="margin-top:20px"><button class="btn ghost" data-x>Cancel</button><button class="btn" data-ok>${book ? 'Save' : 'Make book'}</button></div>
    ${book ? '<button class="link" data-del style="margin-top:12px;color:#8A3B2E">Remove this book (memories stay in your journal)</button>' : ''}`,
  (el, close) => {
    let colour = book ? book.color : COVER_COLOURS[0];
    el.querySelector('#cc').onclick = (e) => { const c = e.target.closest('[data-c]'); if (!c) return; colour = c.dataset.c; el.querySelectorAll('#cc .chip').forEach(x => x.setAttribute('aria-pressed', x.dataset.c === colour)); };
    const tpl = el.querySelector('#tpl');
    const useTpl = (t) => { el.querySelector('#chs').value = TEMPLATES[t].join('\n'); if (!el.querySelector('#bn').value) el.querySelector('#bn').value = { 'My life story': 'me', 'Our story': 'us', 'Our roots': 'our roots' }[t] || ''; el.querySelectorAll('#tpl .chip').forEach(x => x.setAttribute('aria-pressed', x.dataset.t === t)); };
    tpl && (tpl.onclick = (e) => { const c = e.target.closest('[data-t]'); if (c) useTpl(c.dataset.t); });
    if (preset && TEMPLATES[preset]) useTpl(preset);
    el.querySelector('[data-x]').onclick = close;
    el.querySelector('[data-ok]').onclick = async () => {
      const n = el.querySelector('#bn').value.trim(); if (!n) return;
      const chapters = el.querySelector('#chs').value.split('\n').map(x => x.trim()).filter(Boolean);
      if (book) {
        book.name = n; book.color = colour; book.chapters = chapters;
        // A person-chapter keeps its person as long as its name stays the same.
        if (book.chapterLinks) for (const k of Object.keys(book.chapterLinks)) if (!chapters.includes(k)) delete book.chapterLinks[k];
        await DB.put('books', book); close(); await load(); route();
      } else { const b = await addBook(n, { color: colour }); b.chapters = chapters; await DB.put('books', b); close(); await load(); go('#/book/' + b.id); }
    };
    const d = el.querySelector('[data-del]');
    d && (d.onclick = () => { close(); removeBook(book); });
  });
}
// Everything for shaping a book, in one place, so the book page itself is just the book.
function arrangeBookSheet(b, L) {
  const row = (id, t, sub) => `<button class="list-row" data-a="${id}" style="width:100%;border:0;background:none;text-align:left"><span>${t}${sub ? `<br><span class="small muted">${sub}</span>` : ''}</span><span>→</span></button>`;
  sheet(`<h2>${H('Arrange this book')}</h2><div class="card" style="padding:0 16px">
    ${row('ch', 'Add a chapter', 'A part of the book, like “The early years”')}
    ${row('m', 'Add memories you’ve written', 'Pick from your journal')}
    ${S.people.length ? row('p', 'People as chapters', 'Each person’s memories gather in their own chapter') : ''}
    ${L.chapters.length ? row('arr', 'Order of chapters', 'Move or rename chapters') : ''}
    ${row('t', 'Title page and dedication', 'Cover photo, subtitle, who it’s by and for')}
    ${row('look', 'Change the look', esc(bookLookLine(b)))}
    ${row('help', 'How books work', '')}
  </div>`, (el, close) => {
    el.querySelectorAll('[data-a]').forEach(x => x.onclick = () => {
      const a = x.dataset.a; close();
      if (a === 'ch') newChapterSheet(b); else if (a === 'm') memoriesPickerSheet(b); else if (a === 'p') peopleChaptersSheet(b);
      else if (a === 'arr') chaptersSheet(b); else if (a === 't') titlePageSheet(b, () => renderBook(b.id)); else if (a === 'look') go('#/preview/' + b.id); else booksHelpSheet();
    });
  });
}

function renderBook(id) {
  const b = bookById(id); if (!b) return go('#/books');
  const L = bookLayout(b), list = L.all;
  const person = b.personId ? personById(b.personId) : null;
  const card = (e, ch) => { const a = person && person.birthday ? ageOn(person.birthday, e.date) : null; return (a !== null && a >= 0 ? `<p class="small muted" style="margin:14px 0 4px">Age ${a}</p>` : '') + `<div class="vswipe" data-tsw="${e.id}" data-ch="${esc(ch || '')}"><span class="vunder" aria-hidden="true">Take out</span>${entryCard(e, { noDate: bookDates(b) === 'none' })}<button class="tidybtn" data-takeout="${e.id}" data-ch="${esc(ch || '')}">Take out</button></div>`; };
  let body = '';
  if (L.chapters.length) {
    L.chapters.forEach((ch, i) => {
      const lp = ch.personId ? personById(ch.personId) : null;
      const add = lp ? `#/write/new?person=${lp.id}&book=${b.id}&chapter=${encodeURIComponent(ch.name)}` : `#/write/new?book=${b.id}&chapter=${encodeURIComponent(ch.name)}`;
      body += `<div class="chap" id="ch-${i}"><div class="row" style="margin:24px 0 8px;align-items:flex-start"><span style="flex:1"><span class="small muted" style="display:block">Chapter ${roman(i + 1)}</span><h3>${esc(ch.name)}</h3>${lp ? `<span class="small muted">Gathers every memory about ${esc(lp.name)}</span>` : ''}</span><button class="link small" style="flex:none;font-size:13px;margin-right:12px" data-sendch="${esc(ch.name)}">Send</button><button class="link small" style="flex:none;font-size:13px" data-go="${add}">Write</button></div>
        ${ch.entries.map(e => card(e, ch.name)).join('') || `<p class="small muted" style="margin:0">${lp ? `Nothing about ${esc(lp.name)} yet. Tick them under “Who was there” when you write.` : 'Nothing in this chapter yet.'}</p>`}</div>`;
    });
    body += `<button class="addchap" id="addch2">${icon('plus', 18)} Add a chapter</button>`;
    if (L.rest.length) body += `<h3 id="ch-rest" style="margin:24px 0 8px">Not in a chapter yet</h3><p class="small muted" style="margin:-4px 0 8px">Open one and choose its chapter under “Keep it in”.</p>${L.rest.map(e => card(e)).join('')}`;
  } else body = list.map(e => card(e)).join('');
  $app.innerHTML = `<main class="screen">
    ${header('', { back: 'Books', extra: '<button class="link" id="edit">Edit</button>' })}
    <div style="margin:18px 0 6px;font-size:28px">${wordmark(b.name)}</div>
    <p class="muted" style="margin:0">${list.length} memor${list.length === 1 ? 'y' : 'ies'}${b.sharedFrom ? ` · from ${esc(b.sharedFrom)}` : ''}${L.chapters.length ? ` · ${L.chapters.length} chapter${L.chapters.length === 1 ? '' : 's'}` : ''}${person && person.birthday ? ` · ${esc(person.name)} is ${ageOn(person.birthday)}` : ''}</p>
    <div class="row" style="margin:16px 0 10px"><button class="btn" data-go="#/write/new?book=${b.id}">Write in this book</button><button class="btn ghost" style="flex:none" data-go="#/read/${b.id}">Read</button></div>
    <p class="small" style="margin:-2px 0 8px;display:flex;flex-wrap:wrap;gap:4px 16px;align-items:center"><button class="link small" id="arrb" style="min-height:36px">Arrange this book</button><button class="link small" data-go="#/preview/${b.id}" style="min-height:36px">Preview & print</button></p>
    ${contentsHtml(L)}
    ${list.length ? '<p class="small muted" style="margin:14px 0 0;display:flex;gap:8px;align-items:center"><span style="flex:1">Swipe a memory left to take it out of its chapter or this book. It stays in your journal.</span><button class="link small" id="tidyb" style="min-height:32px">Edit</button></p>' : ''}
    ${list.length || L.chapters.length ? `<div class="${bookFontClass(b)}">${body}</div>` : `<div class="empty">${beaver('read')}<span class="serif">An empty book.</span>Write something new, or bring in memories you’ve already written from “Arrange this book”.</div>`}
    ${bookIdeasCard(b)}
    <div style="margin-top:28px;text-align:center"><button class="link small" id="rmbook" style="color:#8A3B2E">${b.personId && personById(b.personId) && !personById(b.personId).isChild ? `Turn into a chapter instead` : 'Remove this book'}</button></div>
  </main>${tabs('books')}`;
  hydrateThumbs();
  $app.querySelector('#edit').onclick = () => bookSheet(b);
  $app.querySelector('#rmbook').onclick = () => removeBook(b);
  $app.querySelector('#arrb').onclick = () => arrangeBookSheet(b, L);
  const ac2 = $app.querySelector('#addch2'); ac2 && (ac2.onclick = () => newChapterSheet(b));
  $app.querySelectorAll('[data-sendch]').forEach(x => x.onclick = () => sendChapter(b, x.dataset.sendch));
  bindBookIdeasCard($app, b);
  const tb = $app.querySelector('#tidyb'); tb && (tb.onclick = () => { const on = $app.querySelector('main').classList.toggle('tidy'); tb.textContent = on ? 'Done' : 'Edit'; });
  $app.querySelectorAll('[data-takeout]').forEach(x => x.onclick = async (ev) => { ev.stopPropagation(); const msg = await takeOut(b, x.dataset.takeout, x.dataset.ch || null); await load(); toast(msg); route(); });
  swipeRows($app.querySelector('main'), '[data-tsw]', async (row, back) => {
    const msg = await takeOut(b, row.dataset.tsw, row.dataset.ch || null);
    await load(); toast(msg); route();
  });
  const ct = $app.querySelector('.contents');
  ct && (ct.onclick = (e) => { const a = e.target.closest('[data-jump]'); if (!a) return; e.preventDefault(); const t = document.getElementById('ch-' + a.dataset.jump); t && t.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
}

// ---------- people ----------
const GROUPS = [
  ['Great-grandparents', /great[- ]?grand(ma|pa|mother|father|mum|dad|parent)|great[- ]?(nan|gran)/i],
  ['Parents-in-law', /(mother|father|mum|mom|dad|parent)s?[- ]?in[- ]?law/i],
  ['Brothers & sisters-in-law', /(brother|sister|sibling)s?[- ]?in[- ]?law/i],
  ['Children-in-law', /(son|daughter|child)s?[- ]?in[- ]?law/i],
  ['Grandparents', /grand(ma|pa|mother|father|mum|dad|parent)|nan|granny|grandad|(^|\s)(ông|bà)(\s|$)/i],
  ['Aunts & uncles', /aunt|auntie|uncle/i],
  ['Cousins', /cousin/i],
  ['Nieces & nephews', /niece|nephew/i],
  ['Parents', /^(mum|mom|mother|dad|father|parent|step)/i],
  ['Partner', /partner|husband|wife|spouse|boyfriend|girlfriend|fianc/i],
  ['Brothers & sisters', /brother|sister|sibling/i],
  ['Children', /son|daughter|child|kid|baby/i],
  ['Grandchildren', /grandson|granddaughter|grandchild/i],
];
function groupOf(p) {
  if (/great[- ]?grand(son|daughter|child)/i.test(p.relation || '')) return 'Great-grandchildren';
  if (/grandson|granddaughter|grandchild/i.test(p.relation || '')) return 'Grandchildren';
  if (p.isChild && !/in[- ]?law/i.test(p.relation || '')) return 'Children';
  for (const [g, re] of GROUPS) if (re.test(p.relation || '')) return g;
  return 'Friends & others';
}
let peopleView = 'list';
function personRow(p) {
  const n = S.entries.filter(e => (e.peopleIds || []).includes(p.id) || S.books.some(b => b.personId === p.id && (e.bookIds || []).includes(b.id))).length;
  return `<button class="person" data-go="#/person/${p.id}"><span class="av serif" style="background:${p.color || '#B5BDAC'}">${esc(p.name[0] || '?')}</span><span style="flex:1"><span class="serif">${esc(p.name)}</span><span class="small muted">${[p.relation, ageText(p), n + ' memor' + (n === 1 ? 'y' : 'ies')].filter(Boolean).map(esc).join(' · ')}</span></span></button>`;
}
// A long list is grouped by family side (the same sides as the tree), each one folding. Short lists stay as one list.
function peopleGroups() {
  if (S.people.length <= 12) return S.people.map(personRow).join('');
  let branches = [];
  try { branches = treeBranches(null); } catch (e) { return S.people.map(personRow).join(''); }
  const seen = new Set(), groups = [];
  for (const b of branches) {
    const ps = S.people.filter(p => b.ids.has(p.id) && !seen.has(p.id));
    ps.forEach(p => seen.add(p.id));
    if (ps.length) { const who = personById(b.k), sd = who && sideOf(who.relation); groups.push({ t: b.k === 'close' ? 'Your close family' : sd === 'mum' ? 'Mum’s side' : sd === 'dad' ? 'Dad’s side' : b.t, ps }); }
  }
  const rest = S.people.filter(p => !seen.has(p.id));
  if (rest.length) groups.push({ t: groups.length ? 'Everyone else' : 'Everyone', ps: rest });
  return groups.map((g, i) => `<details class="pgrp"${i === 0 ? ' open' : ''}><summary><span class="pgt">${esc(g.t)}</span><span class="small muted">${g.ps.length}</span></summary>${g.ps.map(personRow).join('')}</details>`).join('');
}
function renderPeople(arg) {
  const kids = children();
  const tree = peopleView === 'tree' && !S.teen;
  const list = tree ? '<div id="treehost"></div>'
    : S.people.length ? `${S.people.length > 6 ? `<label class="sr" for="pfind">Find someone</label><input id="pfind" class="search" type="search" placeholder="Find someone" autocomplete="off" style="margin-top:0">` : ''}<div id="plist">${peopleGroups()}</div>`
    : `<div class="empty">${beaver('wave')}<span class="serif">No one here yet.</span>Add the people you write about.</div>`;
  $app.innerHTML = `<main class="screen">
    ${header('Your people')}
    ${S.teen ? '' : `<div class="seg" role="group" aria-label="View" style="margin-top:12px"><button aria-pressed="${peopleView === 'list'}" data-v="list">List</button><button aria-pressed="${peopleView === 'tree'}" data-v="tree">Family tree</button></div>`}
    <div style="margin-top:14px">${list}</div>
    <button class="btn ghost block" style="margin-top:14px" id="addp">Add a person</button>
    ${S.childrenOn && !S.teen && kids.length ? `<p class="lbl">Children</p>
    ${kids.length ? `<div class="card">
      <button class="list-row" style="width:100%;border-left:0;border-right:0;border-top:0;background:none;text-align:left" data-go="#/kids"><span>Kids mode<br><span class="small muted">Hand the phone over for questions, drawings and voice</span></span><span>→</span></button>
      <button class="list-row" style="width:100%;border:0;background:none;text-align:left" data-go="#/letters"><span>Sealed letters<br><span class="small muted">Letters that open on a day you choose</span></span><span>→</span></button>
    </div><p class="small muted">To hand over a child’s file, open their page.</p>` : ''}` : ''}
    ${!(S.childrenOn && !S.teen && kids.length) && !S.teen ? `<p class="lbl">Letters</p><div class="card"><button class="list-row" style="width:100%;border:0;background:none;text-align:left" data-go="#/letters"><span>Sealed letters<br><span class="small muted">Write to anyone, or to future you. It opens on the day you choose.</span></span><span>→</span></button></div>` : ''}
  </main>${tabs('people')}`;
  $app.querySelector('#addp').onclick = () => personSheet();
  if (tree) drawTree($app.querySelector('#treehost'));
  const pf = $app.querySelector('#pfind');
  pf && (pf.oninput = () => { const v = pf.value.trim().toLowerCase(); $app.querySelector('#plist').innerHTML = !v ? peopleGroups() : S.people.filter(p => p.name.toLowerCase().includes(v) || (p.relation || '').toLowerCase().includes(v)).map(personRow).join('') || '<p class="muted small">No one by that name.</p>'; });
  const seg = $app.querySelector('.seg'); seg && (seg.onclick = (e) => { const b = e.target.closest('[data-v]'); if (b) { peopleView = b.dataset.v; renderPeople(); } });
}
// ---------- a baby record: when, where, how heavy and how long they were ----------
function babyFields(p) {
  const r = (p && p.birth) || {}, wu = r.wUnit || 'lb', lu = r.lUnit || 'cm';
  return `<div id="baby" class="babybox"><p class="serif" style="font-size:20px;margin:0">The day they were born</p><p class="small muted" style="margin:2px 0 10px">All optional. It goes on their page and the cover of their book.</p>
    <div class="row" style="gap:10px"><label class="field" style="flex:1"><span>Time</span><input id="btime" type="time" value="${esc(r.time || '')}"></label>
    <label class="field" style="flex:1.4"><span>Place</span><input id="bplace" value="${esc(r.place || '')}" placeholder="Hospital, town"></label></div>
    <div class="field"><span>Weight</span><div class="row" style="gap:8px;align-items:center">
      <span id="wlb" class="row" style="gap:6px;flex:1" ${wu === 'kg' ? 'hidden' : ''}><input id="blb" inputmode="numeric" type="number" min="0" max="20" value="${esc(r.lb ?? '')}" aria-label="Pounds" style="width:70px"><span class="small">lb</span><input id="boz" inputmode="decimal" type="number" min="0" max="15.9" step="0.1" value="${esc(r.oz ?? '')}" aria-label="Ounces" style="width:70px"><span class="small">oz</span></span>
      <span id="wkg" class="row" style="gap:6px;flex:1" ${wu === 'kg' ? '' : 'hidden'}><input id="bkg" inputmode="decimal" type="number" min="0" max="9" step="0.01" value="${esc(r.kg ?? '')}" aria-label="Kilograms" style="width:90px"><span class="small">kg</span></span>
      <div class="seg mini" id="wu"><button type="button" data-u="lb" aria-pressed="${wu !== 'kg'}">lb oz</button><button type="button" data-u="kg" aria-pressed="${wu === 'kg'}">kg</button></div></div></div>
    <div class="field"><span>Length</span><div class="row" style="gap:8px;align-items:center"><span class="row" style="gap:6px;flex:1"><input id="blen" inputmode="decimal" type="number" min="0" max="80" step="0.1" value="${esc(r.len ?? '')}" aria-label="Length" style="width:90px"><span class="small" id="lul">${lu}</span></span>
      <div class="seg mini" id="lu"><button type="button" data-u="cm" aria-pressed="${lu !== 'in'}">cm</button><button type="button" data-u="in" aria-pressed="${lu === 'in'}">inches</button></div></div></div>
    <label class="field"><span>Anything else (hair, eyes, first cry…)</span><input id="bnote" value="${esc(r.note || '')}" maxlength="200"></label></div>`;
}
function bindBabyFields(el) {
  const seg = (id, fn) => el.querySelector(id).onclick = (e) => { const b = e.target.closest('[data-u]'); if (!b) return; el.querySelectorAll(id + ' button').forEach(x => x.setAttribute('aria-pressed', x === b)); fn(b.dataset.u); };
  seg('#wu', (u) => { el.querySelector('#wlb').hidden = u === 'kg'; el.querySelector('#wkg').hidden = u !== 'kg'; });
  seg('#lu', (u) => { el.querySelector('#lul').textContent = u; });
}
function readBabyFields(el) {
  const v = (id) => el.querySelector(id).value.trim(), n = (id) => v(id) === '' ? null : +v(id);
  const wUnit = el.querySelector('#wu [aria-pressed="true"]').dataset.u, lUnit = el.querySelector('#lu [aria-pressed="true"]').dataset.u;
  const r = { time: v('#btime'), place: v('#bplace'), wUnit, lUnit, len: n('#blen'), note: v('#bnote') };
  if (wUnit === 'kg') r.kg = n('#bkg'); else { r.lb = n('#blb'); r.oz = n('#boz'); }
  return r.time || r.place || r.len !== null || r.kg != null || r.lb != null || r.oz != null || r.note ? r : null;
}
function fmtTime12(t) { if (!t) return ''; const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')}${h < 12 ? 'am' : 'pm'}`; }
function birthFacts(p) {
  const r = p && p.birth; if (!r) return [];
  const w = r.wUnit === 'kg' ? (r.kg != null ? `${r.kg} kg` : '') : (r.lb != null || r.oz != null ? `${r.lb || 0} lb ${r.oz || 0} oz` : '');
  return [
    ['Born', [p.birthday ? fmtLong(p.birthday) : '', r.time ? 'at ' + fmtTime12(r.time) : ''].filter(Boolean).join(' ')],
    ['Where', r.place], ['Weight', w], ['Length', r.len != null ? `${r.len} ${r.lUnit === 'in' ? 'inches' : 'cm'}` : ''], ['', r.note],
  ].filter(([, x]) => x);
}
function birthCard(p) {
  const f = birthFacts(p);
  if (!f.length) return p.isChild ? `<button class="chip" id="birthedit" style="margin-bottom:8px">+ Add ${esc(p.name)}’s baby record</button>` : '';
  return `<div class="babycard"><div class="row"><span class="serif" style="font-size:21px;flex:1">The day ${esc(p.name)} was born</span><button class="link small" id="birthedit">Edit</button></div>
    ${f.map(([k, x]) => `<p class="brow">${k ? `<span class="small muted">${k}</span>` : ''}<span>${esc(x)}</span></p>`).join('')}</div>`;
}
function birthPanel(p) {
  const f = birthFacts(p); if (!f.length) return '';
  return `<div class="birthpanel">${f.map(([k, x]) => `<p>${k ? `<span class="muted">${k}</span> ` : ''}${esc(x)}</p>`).join('')}</div>`;
}
// The + on People: a name and who they are, in two taps. "Add another" keeps the sheet open for adding a whole family quickly.
// More than five options: fold the chips into a tap-to-open list (San, 18 Dec). Five or fewer stay as chips.
const PICK_MAX = 5;
function pickList(label, chips, count, opts = {}) {
  if (count <= PICK_MAX) return `<p class="small muted" style="margin:${opts.top || '14px'} 0 6px">${label}</p>${chips}`;
  return `<details class="whodd pickdd"${opts.single ? ' data-single' : ''}><summary><span class="small muted" style="margin:0">${label}</span><span class="whosel small muted"></span><span class="whocar" aria-hidden="true">▾</span></summary>${chips}</details>`;
}
function syncPicks(root) {
  root.querySelectorAll('.pickdd').forEach(d => { const n = [...d.querySelectorAll('.chip[aria-pressed="true"]')].map(c => c.textContent.trim()); d.querySelector('.whosel').textContent = n.length ? n.join(', ') : 'Choose'; });
}
function bindPicks(root) {
  syncPicks(root);
  root.addEventListener('click', (ev) => { const d = ev.target.closest('.pickdd'); if (!d || !ev.target.closest('.chip')) return; setTimeout(() => { syncPicks(root); if (d.hasAttribute('data-single') && d.querySelector('.chip[aria-pressed="true"]')) d.open = false; }, 0); });
}
const QUICK_RELS = ['Mum', 'Dad', 'Partner', 'Son', 'Daughter', 'Brother', 'Sister', 'Grandma', 'Grandad', 'Aunt', 'Uncle', 'Cousin', 'Friend'];
function quickPersonSheet() {
  sheet(`<h2 style="margin:0 0 10px">${H('Add a person')}</h2>
    <input class="search" id="qpn" placeholder="Their name" autocomplete="off" style="margin:0">
    ${pickList('Who they are to you', `<div class="chips" id="qpr">${QUICK_RELS.map(r => `<button class="chip" data-r="${r}" aria-pressed="false">${r}</button>`).join('')}</div>`, QUICK_RELS.length, { single: true, top: '12px' })}
    <input class="search" id="qpo" placeholder="Or type it, e.g. Mum’s sister, Godmother" autocomplete="off" style="margin:8px 0 0">
    <div class="row" style="margin-top:16px"><button class="btn ghost" id="qpmore">Add another</button><button class="btn" id="qpadd">Add</button></div>
    <div style="text-align:center;margin-top:8px"><button class="link small" id="qpfull">More details (birthday, their pages)</button></div>
    <p class="small muted" id="qpdone" style="text-align:center;margin:8px 0 0"></p>`, (el, close) => {
    let rel = '', added = []; bindPicks(el);
    const bg = el.parentElement; bg.addEventListener('click', (ev) => { if (ev.target === bg && added.length) setTimeout(route, 0); }); // tapping outside after "Add another" shows the new people
    const nm = el.querySelector('#qpn'); setTimeout(() => nm.focus(), 50);
    el.querySelector('#qpr').onclick = (ev) => { const c = ev.target.closest('[data-r]'); if (!c) return; rel = rel === c.dataset.r ? '' : c.dataset.r; el.querySelectorAll('#qpr [data-r]').forEach(x => x.setAttribute('aria-pressed', x.dataset.r === rel)); el.querySelector('#qpo').value = ''; };
    el.querySelector('#qpo').oninput = (ev) => { if (ev.target.value.trim()) { rel = ''; el.querySelectorAll('#qpr [data-r]').forEach(x => x.setAttribute('aria-pressed', 'false')); syncPicks(el); } };
    const save = async () => {
      const name = nm.value.trim(); if (!name) { toast('Type their name first'); nm.focus(); return null; }
      const relation = rel || el.querySelector('#qpo').value.trim();
      const p = { id: uid(), name, relation, birthday: '', isChild: /^(son|daughter)$/i.test(relation), parentIds: [], color: COVER_COLOURS[(S.people.length + 1) % 5], createdAt: new Date().toISOString() };
      await DB.put('people', p); await load(); added.push(name); return p;
    };
    el.querySelector('#qpadd').onclick = async () => { const p = await save(); if (!p) return; close(); toast(`${p.name} added`); route(); };
    el.querySelector('#qpmore').onclick = async () => {
      const p = await save(); if (!p) return;
      nm.value = ''; el.querySelector('#qpo').value = ''; rel = ''; el.querySelectorAll('#qpr [data-r]').forEach(x => x.setAttribute('aria-pressed', 'false')); syncPicks(el);
      el.querySelector('#qpdone').textContent = 'Added: ' + added.join(', '); nm.focus();
    };
    el.querySelector('#qpfull').onclick = () => { const n = nm.value.trim(), r = rel || el.querySelector('#qpo').value.trim(); close(); personSheet(); setTimeout(() => { const a = document.querySelector('#pn'), b = document.querySelector('#pr'); if (a) a.value = n; if (b) b.value = r; }, 30); };
  });
}
function personSheet(p) {
  sheet(`<h2>${H(p ? 'Edit ' + p.name : 'Add a person')}</h2>
    <label class="field"><span>Name</span><input id="pn" value="${esc(p ? p.name : '')}" autocomplete="off"></label>
    <label class="field"><span>Who they are to you (optional)</span><input id="pr" value="${esc(p ? p.relation : '')}" placeholder="e.g. Son, Partner, Mum, Grandad"></label>
    <div id="pbday"${p && !p.birthday && p.birthYear ? ' hidden' : ''}><label class="field"><span>Birthday (optional)</span><input id="pb" type="date" value="${esc(p ? p.birthday : '')}"></label><button class="link small" type="button" id="pyrbtn" style="margin-top:-4px">Only know the year?</button></div>
    <div id="pyrwrap"${p && !p.birthday && p.birthYear ? '' : ' hidden'}><label class="field"><span>Year they were born (optional)</span><input id="pyear" type="number" inputmode="numeric" min="1800" max="${new Date().getFullYear()}" placeholder="e.g. 1958" value="${esc(p && p.birthYear ? String(p.birthYear) : '')}"></label><button class="link small" type="button" id="pdaybtn" style="margin-top:-4px">I know the full date</button></div>
    <label class="field"><span>Year they died (if they have passed away)</span><input id="pdeath" type="number" inputmode="numeric" min="1800" max="${new Date().getFullYear()}" placeholder="e.g. 2015" value="${esc(p && p.deathYear ? String(p.deathYear) : '')}"></label>
    <label class="field"><span>Order among their brothers and sisters (1 = eldest, optional)</span><input id="pord" type="number" inputmode="numeric" min="1" max="30" value="${esc(p && p.birthOrder ? String(p.birthOrder) : '')}" placeholder="Puts them in order on the family tree"></label>
    <label class="row" style="min-height:44px;gap:10px"><input type="checkbox" id="pchild" ${p && p.isChild ? 'checked' : ''} style="flex:none;width:22px;height:22px"><span>This is my child</span></label>
    ${babyFields(p)}
    ${p ? '' : `<p class="small muted" style="margin:14px 0 4px">Their pages (optional). These stay under their name in People, and go into a book only when you add them to one.</p>`}
    <label class="field"><span id="pablab">Who they are</span><textarea id="pabout" rows="3" placeholder="What they’re like, what they do, what makes them them…">${esc(p && p.about || '')}</textarea></label>
    <div id="pmore"><label class="field"><span>How I feel about them</span><textarea id="pfeel" rows="3" placeholder="What they mean to you…">${esc(p && p.feel || '')}</textarea></label>
    <label class="field"><span>Their story</span><textarea id="pstory" rows="3" placeholder="Where they grew up, what they’ve lived through…">${esc(p && p.story || '')}</textarea></label></div>
    ${S.people.length > 12 ? '<input id="pfam" class="search" type="search" placeholder="Find a name below" autocomplete="off" style="margin:14px 0 0">' : ''}
    ${pickList('Their mum or dad', `<div class="chips" id="ppar">${[{ id: 'me', name: S.name || 'Me' }, ...S.people.filter(x => !p || x.id !== p.id)].map(x => `<button class="chip" data-par="${x.id}" aria-pressed="${!!(p && (p.parentIds || []).includes(x.id))}">${esc(x.name)}</button>`).join('')}</div>`, Infinity)}
    <p class="small muted" style="margin:6px 0 0">This puts them under the right branch, like a grandchild under your son.</p>
    ${pickList('Their children', `<div class="chips" id="pkids">${S.people.filter(x => !p || x.id !== p.id).map(x => `<button class="chip" data-kid="${x.id}" aria-pressed="${!!(p && (x.parentIds || []).includes(p.id))}">${esc(x.name)}</button>`).join('')}</div>`, Infinity)}
    <p class="small muted" style="margin:6px 0 0">Handy for grandparents: tick your mum or dad here.</p>
    ${pickList('Married to', `<div class="chips" id="pspouse">${S.people.filter(x => !p || x.id !== p.id).map(x => `<button class="chip" data-sp="${x.id}" aria-pressed="${!!(p && p.spouseId === x.id)}">${esc(x.name)}</button>`).join('')}</div>`, Infinity, { single: true })}
    <p class="small muted" style="margin:6px 0 0">They stand side by side on the family tree, and their children hang from both.</p>
    <div id="pdivwrap"${p && p.spouseId ? '' : ' hidden'}><button class="link small" id="pdiv" style="margin-top:8px">They divorced or separated</button></div>
    ${pickList('Was married before to', `<div class="chips" id="pex">${S.people.filter(x => !p || x.id !== p.id).map(x => `<button class="chip" data-ex="${x.id}" aria-pressed="${!!(p && (p.exSpouseIds || []).includes(x.id))}">${esc(x.name)}</button>`).join('')}</div>`, Infinity)}
    <p class="small muted" style="margin:6px 0 0">For anyone married more than once. They show on the other side with a faint line, and each child stays with their own mum and dad.</p>
    ${p ? '' : '<div id="pbookwrap"><label class="row" style="min-height:44px;gap:10px"><input type="checkbox" id="pbook" checked style="flex:none;width:22px;height:22px"><span>Give them a childhood book</span></label><p class="small muted" style="margin:0">For Kids mode, and to hand over to them one day.</p></div>'}
    <div class="row" style="margin-top:16px"><button class="btn ghost" data-x>Cancel</button><button class="btn" data-ok>Save</button></div>
    ${p && S.people.length > 1 ? '<button class="link" data-same style="margin-top:12px;display:block">Added twice? Join with someone else</button>' : ''}
    ${p ? '<button class="link" data-del style="margin-top:12px;color:#8A3B2E">Remove this person</button>' : ''}`,
  (el, close) => {
    const rel = el.querySelector('#pr'), ch = el.querySelector('#pchild');
    const baby = el.querySelector('#baby'), showBaby = () => { baby.hidden = !ch.checked; el.querySelector('#pmore').hidden = ch.checked; el.querySelector('#pablab').textContent = ch.checked ? 'Their page' : 'Who they are'; const bw = el.querySelector('#pbookwrap'); bw && (bw.hidden = !ch.checked); };
    rel.oninput = () => { if (/\b(son|daughter)\b/i.test(rel.value)) ch.checked = true; showBaby(); };
    ch.onchange = showBaby; showBaby(); bindBabyFields(el);
    const parents = new Set((p && p.parentIds) || []); bindPicks(el);
    el.querySelector('#ppar').onclick = (e) => { const c = e.target.closest('[data-par]'); if (!c) return; const on = !parents.has(c.dataset.par); on ? parents.add(c.dataset.par) : parents.delete(c.dataset.par); c.setAttribute('aria-pressed', on); };
    const kidsSet = new Set(S.people.filter(x => p && (x.parentIds || []).includes(p.id)).map(x => x.id));
    let spouse = p && p.spouseId || '';
    const exes = new Set((p && p.exSpouseIds) || []);
    const paintEx = () => { el.querySelectorAll('#pex [data-ex]').forEach(x => x.setAttribute('aria-pressed', exes.has(x.dataset.ex))); el.querySelectorAll('#pspouse [data-sp]').forEach(x => x.setAttribute('aria-pressed', x.dataset.sp === spouse)); el.querySelector('#pdivwrap').hidden = !spouse; syncPicks(el); };
    el.querySelector('#pex').onclick = (e) => { const c = e.target.closest('[data-ex]'); if (!c) return; const id = c.dataset.ex; exes.has(id) ? exes.delete(id) : exes.add(id); if (id === spouse) spouse = ''; paintEx(); };
    el.querySelector('#pdiv').onclick = () => { if (!spouse) return; exes.add(spouse); spouse = ''; paintEx(); toast('Moved to “Was married before to”. Save to keep it.'); };
    el.querySelector('#pspouse').onclick = (e) => { const c = e.target.closest('[data-sp]'); if (!c) return; spouse = spouse === c.dataset.sp ? '' : c.dataset.sp; if (spouse) exes.delete(spouse); paintEx(); };
    el.querySelector('#pkids').onclick = (e) => { const c = e.target.closest('[data-kid]'); if (!c) return; const on = !kidsSet.has(c.dataset.kid); on ? kidsSet.add(c.dataset.kid) : kidsSet.delete(c.dataset.kid); c.setAttribute('aria-pressed', on); };
    const ff = el.querySelector('#pfam'); ff && (ff.oninput = () => { const q = ff.value.trim().toLowerCase(); q && el.querySelectorAll('.pickdd').forEach(d => d.open = true); el.querySelectorAll('#ppar .chip, #pkids .chip, #pspouse .chip, #pex .chip').forEach(c => { c.hidden = !!q && !c.textContent.toLowerCase().includes(q) && c.getAttribute('aria-pressed') !== 'true'; }); });
    el.querySelector('#pyrbtn').onclick = () => { el.querySelector('#pbday').hidden = true; el.querySelector('#pyrwrap').hidden = false; const d = el.querySelector('#pb').value; if (d) el.querySelector('#pyear').value = d.slice(0, 4); el.querySelector('#pb').value = ''; el.querySelector('#pyear').focus(); };
    el.querySelector('#pdaybtn').onclick = () => { el.querySelector('#pyrwrap').hidden = true; el.querySelector('#pbday').hidden = false; };
    el.querySelector('[data-x]').onclick = close;
    el.querySelector('[data-ok]').onclick = async () => {
      const name = el.querySelector('#pn').value.trim(); if (!name) { toast('Type their name first'); el.querySelector('#pn').focus(); return; }
      try { await savePerson(name); } catch (err) { console.error(err); toast('Couldn’t save: ' + (err && (err.message || err.name) || 'unknown error')); }
    };
    const savePerson = async (name) => {
      const rec = p || { id: uid(), color: COVER_COLOURS[(S.people.length + 1) % 5], createdAt: new Date().toISOString() };
      rec.name = name; rec.relation = rel.value.trim(); rec.birthday = el.querySelector('#pyrwrap').hidden ? el.querySelector('#pb').value : ''; { const y = parseInt(el.querySelector('#pyear').value, 10); if (!rec.birthday && y >= 1800 && y <= new Date().getFullYear()) rec.birthYear = y; else delete rec.birthYear; } rec.birthOrder = parseInt(el.querySelector('#pord').value, 10) || null; { const m = ORDER_TYPED.exec(rec.relation); if (m) { if (!rec.birthOrder) rec.birthOrder = +m[1]; rec.relation = stripOrder(rec.relation); } } { const d = parseInt(el.querySelector('#pdeath').value, 10); if (d >= 1800 && d <= new Date().getFullYear()) rec.deathYear = d; else delete rec.deathYear; } rec.isChild = ch.checked; rec.parentIds = [...parents]; rec.about = el.querySelector('#pabout').value.trim(); rec.feel = el.querySelector('#pfeel').value.trim(); rec.story = el.querySelector('#pstory').value.trim();
      if (ch.checked) { const br = readBabyFields(el); if (br) rec.birth = br; else delete rec.birth; }
      // Married to: kept on both people, and taken off anyone either was married to before.
      const oldSp = rec.spouseId || '';
      if (spouse) rec.spouseId = spouse; else delete rec.spouseId;
      exes.delete(spouse); if (exes.size) rec.exSpouseIds = [...exes]; else delete rec.exSpouseIds;
      await DB.put('people', rec);
      for (const o of S.people) {
        if (o.id === rec.id) continue;
        if (o.id === spouse && o.spouseId !== rec.id) { const prev = o.spouseId && personById(o.spouseId); if (prev && prev.id !== rec.id) { delete prev.spouseId; await DB.put('people', prev); } o.spouseId = rec.id; await DB.put('people', o); }
        else if (o.id !== spouse && o.spouseId === rec.id) { delete o.spouseId; await DB.put('people', o); }
        const wasEx = (o.exSpouseIds || []).includes(rec.id), isEx = exes.has(o.id);
        if (wasEx !== isEx) { o.exSpouseIds = isEx ? [...(o.exSpouseIds || []), rec.id] : o.exSpouseIds.filter(x => x !== rec.id); if (!o.exSpouseIds.length) delete o.exSpouseIds; await DB.put('people', o); }
      }
      for (const o of S.people) { if (o.id === rec.id) continue; const has = (o.parentIds || []).includes(rec.id), want = kidsSet.has(o.id); if (has !== want) { o.parentIds = want ? [...(o.parentIds || []), rec.id] : o.parentIds.filter(x => x !== rec.id); await DB.put('people', o); } }
      if (!p && ch.checked && el.querySelector('#pbook').checked) { const b = await addBook(name, { personId: rec.id }); if (rec.isChild) { b.chapters = TEMPLATES['A child’s book']; await DB.put('books', b); } }
      if (p) { const pb = S.books.find(b => b.personId === p.id); if (pb && pb.name !== name) { pb.name = name; await DB.put('books', pb); } }
      close(); await load(); route();
    };
    const sm = el.querySelector('[data-same]');
    sm && (sm.onclick = () => { close(); sameSheet(p); });
    const d = el.querySelector('[data-del]');
    d && (d.onclick = async () => {
      close();
      if (!(await confirmSheet(`Remove ${p.name}?`, 'They’re removed from People. Memories and their book stay. You can put them back from Recently deleted in Settings for 30 days.', 'Remove', true))) return;
      await trashPerson(p); await load(); toast('Moved to Recently deleted'); go('#/people');
    });
  });
}
// The same person added twice: pick the other entry, and this one is joined into it.
function sameSheet(p) {
  const others = S.people.filter(o => o.id !== p.id);
  sheet(`<h2>${H('Join two people')}</h2>
    <p class="small muted" style="margin:4px 0 12px">If ${esc(p.name)} was added twice, choose the other one. Everything about ${esc(p.name)} (family links, memories, photos, voice notes, dates) moves across, and ${esc(p.name)} goes to Recently deleted.</p>
    <label class="field"><span>${esc(p.name)} is the same person as</span><select id="samep"><option value="">Choose someone</option>${others.map(o => `<option value="${o.id}">${esc(o.name)}${o.relation ? ' · ' + esc(o.relation) : ''}</option>`).join('')}</select></label>
    <div class="row" style="margin-top:16px"><button class="btn ghost" data-x>Cancel</button><button class="btn" data-ok>Join them</button></div>`, (el, close) => {
    el.querySelector('[data-x]').onclick = close;
    el.querySelector('[data-ok]').onclick = async () => {
      const keepId = el.querySelector('#samep').value; if (!keepId) { toast('Choose who they are the same as.'); return; }
      const keep = personById(keepId); close();
      if (!(await confirmSheet(`Join ${p.name} into ${keep.name}?`, `You’ll have one ${keep.name}, with everything from both. ${p.name} can be brought back from Recently deleted, but the links will need setting again.`, 'Join them'))) return;
      try { await mergePeople(keepId, p.id); await load(); toast('Joined'); go('#/person/' + keepId); }
      catch (err) { toast('Couldn’t join them: ' + (err && err.message || err)); }
    };
  });
}
function passageSheet(p, key) {
  const lab = p.isChild ? `${p.name}’s page` : PASSAGES.find(([k]) => k === key)[1];
  sheet(`<h2>${H(lab)}</h2><p class="small muted" style="margin:0 0 8px">About ${esc(p.name)}. A blank line starts a new paragraph.</p>
    <textarea id="pt" class="search" style="min-height:220px;border-radius:14px;padding:12px 14px;margin:0;font-size:17px;line-height:1.5">${esc(p[key] || '')}</textarea>
    <div class="row" style="margin-top:16px"><button class="btn ghost" data-x>Cancel</button><button class="btn" data-ok>Save</button></div>`,
  (el, close) => {
    el.querySelector('[data-x]').onclick = close;
    setTimeout(() => el.querySelector('#pt').focus(), 50);
    el.querySelector('[data-ok]').onclick = async () => { p[key] = el.querySelector('#pt').value.trim(); await DB.put('people', p); close(); await load(); route(); };
  });
}
// A person's life on one line: born, then every memory with them in date order, with their age then, then today.
function personTimeline(p, list) {
  const rows = [];
  if (p.birthday) rows.push({ y: p.birthday.slice(0, 4), t: 'Born', d: fmtShort(p.birthday), born: true });
  else if (p.birthYear) rows.push({ y: String(p.birthYear), t: 'Born', d: '', born: true });
  [...list].filter(e => e.date).sort((a, b) => a.date.localeCompare(b.date)).forEach(e => {
    const l1 = unfmt(e.body || '').split('\n')[0]; const t = e.title || (l1.length > 50 ? l1.slice(0, 50).replace(/\s+\S*$/, '') + '…' : l1) || 'A photo or voice note';
    rows.push({ y: e.date.slice(0, 4), t, d: [entryDateShort(e), ageText(p, e.date)].filter(Boolean).join(' · '), go: '#/write/' + e.id });
  });
  if (rows.length < 2) return '';
  if (p.deathYear) rows.push({ y: String(p.deathYear), t: 'Died', d: ageText(p), now: true });
  else rows.push({ y: String(new Date().getFullYear()), t: 'Today', d: ageText(p), now: true });
  let last = '';
  return `<details class="tline" open><summary><span class="lbl" style="margin:0">${esc(p.name)}’s timeline</span><span class="whocar" aria-hidden="true">▾</span></summary><ol>${rows.map(r => { const yr = r.y !== last ? r.y : ''; last = r.y;
    return `<li${r.born || r.now ? ' class="tl-end"' : ''}><span class="tl-y serif">${yr}</span><span class="tl-dot" aria-hidden="true"></span>${r.go ? `<button class="tl-t" data-go="${r.go}">` : '<span class="tl-t">'}<span>${esc(r.t)}</span>${r.d ? `<span class="small muted">${esc(r.d)}</span>` : ''}${r.go ? '</button>' : '</span>'}</li>`; }).join('')}</ol></details>`;
}
async function renderPerson(id) {
  const p = personById(id); if (!p) return go('#/people');
  const ids = new Set(S.entries.map(e => e.id));
  const voices = (await DB.all('media')).filter(m => m.kind === 'voice' && m.speakerId === id && ids.has(m.entryId));
  const pb = S.books.find(b => b.personId === id);
  const list = S.entries.filter(e => (e.peopleIds || []).includes(id) || (pb && (e.bookIds || []).includes(pb.id)));
  const letters = S.letters.filter(l => l.toPersonId === id);
  const a = ageOn(p.birthday);
  const kid = p.isChild && S.childrenOn && !S.teen;
  $app.innerHTML = `<main class="screen">
    ${header('', { back: 'People', extra: '<button class="link" id="edit">Edit</button>' })}
    <div class="row" style="margin-top:16px;gap:14px"><span class="av serif" id="pavatar" style="flex:none;width:64px;height:64px;border-radius:32px;font-size:30px;overflow:hidden;background:${p.color || '#B5BDAC'}">${esc(p.name[0] || '?')}</span>
      <span><span class="serif" style="font-size:30px;display:block;line-height:1.1">${esc(p.name)}</span><span class="muted small">${[p.relation, bornText(p), ageText(p)].filter(Boolean).map(esc).join(' · ')}</span></span></div>
    <div class="row" style="margin:18px 0 6px"><button class="btn" data-go="#/write/new?person=${p.id}">Write about ${esc(p.name)}</button></div>
    ${kid ? `<details class="morefor"><summary>More for ${esc(p.name)}</summary><div class="chips" style="margin:8px 0">${birthCard(p).startsWith('<button') ? birthCard(p).replace('style="margin-bottom:8px"', '') : ''}<button class="chip" data-go="#/kids/${p.id}">Kids mode</button><button class="chip" data-go="#/letter/new?to=${p.id}">Write a sealed letter</button><button class="chip" id="hand">Hand over ${esc(p.name)}’s file</button></div>${(() => { const hb = S.books.find(b => b.personId === p.id); return hb && hb.handoverCode ? `<p class="small muted" style="margin:0 0 8px">Last handed over ${fmtShort(hb.handedOverAt.slice(0, 10))}. Code to open it: <b style="letter-spacing:1px">${hb.handoverCode}</b></p>` : ''; })()}
      ${pb && pb.handedOverAt ? `<p class="small muted">File handed over ${fmtShort(pb.handedOverAt.slice(0, 10))}.</p>` : ''}</details>` : `<div class="chips" style="margin-bottom:8px"><button class="chip" data-go="#/letter/new?to=${p.id}">Write a sealed letter</button></div>`}
    ${kid && birthCard(p).startsWith('<button') ? '' : birthCard(p)}
    <p class="lbl">${esc(p.name)}’s file</p>
    <p class="small muted" style="margin:-4px 0 10px">Everything about ${esc(p.name)} in one place. When you add them to a book, this becomes their chapter.</p>
    ${p.isChild ? ((p.about || '').trim()
      ? `<div class="card aboutcard"><p class="serif" style="font-size:19px;line-height:1.45;margin:0;white-space:pre-wrap">${esc(p.about)}</p><button class="link small" data-pass="about" style="font-size:13px;margin-top:6px">Edit</button></div>`
      : `<button class="card passadd" data-pass="about"><span>+ Write ${esc(p.name)}’s page</span></button>`) : PASSAGES.map(([k, lab]) => (p[k] || '').trim()
      ? `<div class="card aboutcard"><div class="row"><span class="small muted" style="flex:1">${lab}</span><button class="link small" data-pass="${k}">Edit</button></div><p class="serif" style="font-size:19px;line-height:1.45;margin:4px 0 0;white-space:pre-wrap">${esc(p[k])}</p></div>`
      : `<button class="card passadd" data-pass="${k}"><span>+ ${lab}</span></button>`).join('')}
    <div class="row" style="margin:16px 0 6px;align-items:center"><span class="small muted" style="flex:1">Photos of ${esc(p.name)}</span><label style="display:contents"><input type="file" accept="image/*" multiple id="pfphoto" class="sr"><button type="button" class="link small" onclick="this.previousElementSibling.click()">+ Add photos</button></label></div>
    <div class="pfgrid" id="pfgrid"></div>
    ${personTimeline(p, list)}
    ${voices.length ? `<p class="lbl">${esc(p.name)}’s voice</p><button class="card" id="hear" style="width:100%;text-align:left;display:flex;gap:12px;align-items:center;min-height:60px"><span class="vplay" aria-hidden="true">${playIcon(false)}</span><span style="flex:1"><span style="display:block">Listen to ${esc(p.name)}</span><span class="small muted">${voices.length} voice note${voices.length === 1 ? '' : 's'} where ${esc(p.name)} is speaking</span></span><span aria-hidden="true">→</span></button>` : ''}
    ${letters.length ? `<p class="lbl">Letters to ${esc(p.name)}</p>${letters.map(letterCard).join('')}` : ''}
    <p class="lbl">Memories with ${esc(p.name)}</p>
    ${list.map(entryCard).join('') || `<div class="empty"><span class="serif">No memories yet.</span>Tap “Write about ${esc(p.name)}”, or pick them under “Who was there” when you write.</div>`}
    <p class="lbl">Put ${esc(p.name)} in a book</p>
    <p class="small muted" style="margin:0 0 8px">Everything here stays under ${esc(p.name)}’s name until you choose. Add them to a book and they become a chapter, with their pages and memories in it.</p>
    <div class="chips"><button class="chip" id="aschap">Add as a chapter</button>${pb ? `<button class="chip" data-go="#/book/${pb.id}">Open their own book</button>` : `<button class="chip" id="mkbook">${p.isChild ? 'Make them a childhood book' : 'Create a book'}</button>`}</div>
  </main>${tabs('people')}`;
  hydrateThumbs();
  $app.querySelector('#edit').onclick = () => personSheet(p);
  $app.querySelectorAll('[data-pass]').forEach(x => x.onclick = () => passageSheet(p, x.dataset.pass));
  const drawPF = async () => {
    const ph = await personPhotos(p), grid = $app.querySelector('#pfgrid'); if (!grid) return;
    grid.innerHTML = ph.length ? (await Promise.all(ph.map(async m => `<button class="pfimg" data-m="${m.id}" aria-label="Open photo"><img src="${await mediaUrl(m)}" alt=""></button>`))).join('') : `<p class="small muted" style="margin:0;grid-column:1/-1">No photos yet. Add a few, like a portrait or old photos of ${esc(p.name)}.</p>`;
    const av = $app.querySelector('#pavatar'); if (av && ph.length) av.innerHTML = `<img src="${await mediaUrl(ph[0])}" alt="">`;
    grid.querySelectorAll('[data-m]').forEach(b => b.onclick = () => {
      const m = ph.find(x => x.id === b.dataset.m);
      sheet(`<img src="${urls.get(m.id)}" alt="" style="width:100%;border-radius:12px;display:block;max-height:60vh;object-fit:contain">
        <div class="row" style="margin-top:14px"><button class="btn ghost" data-x>Close</button><button class="btn" data-first>Use as their picture</button></div>
        <button class="link" data-del style="margin-top:12px;color:#8A3B2E">Remove from ${esc(p.name)}’s file</button>`, (el, close) => {
        el.querySelector('[data-x]').onclick = close;
        el.querySelector('[data-first]').onclick = async () => { const first = ph[0]; if (first && first.id !== m.id) { m.createdAt = new Date(new Date(first.createdAt || Date.now()).getTime() - 1000).toISOString(); await DB.put('media', m); } close(); drawPF(); };
        el.querySelector('[data-del]').onclick = async () => { close(); if (!(await confirmSheet('Remove this photo?', `It’s taken out of ${p.name}’s file. You can put it back from Recently deleted for 30 days.`, 'Remove', true))) return; await trashMedia([m.id]); const av = $app.querySelector('#pavatar'); if (av) av.textContent = p.name[0] || '?'; drawPF(); };
      });
    });
  };
  drawPF();
  $app.querySelector('#pfphoto').onchange = async (ev) => {
    for (const f0 of [...ev.target.files]) { const f = await shrinkPhoto(f0); await DB.put('media', { id: uid(), entryId: personFileKey(p.id), kind: 'photo', blob: f, mime: f.type, name: f.name, createdAt: new Date().toISOString() }); }
    ev.target.value = ''; drawPF();
  };
  const mk = $app.querySelector('#mkbook'); mk && (mk.onclick = async () => { const b = await addBook(p.name, { personId: p.id }); if (p.isChild) { b.chapters = TEMPLATES['A child’s book']; await DB.put('books', b); } await load(); go('#/book/' + b.id); });
  const bc = $app.querySelector('#birthedit'); bc && (bc.onclick = () => personSheet(p));
  const h = $app.querySelector('#hand'); h && (h.onclick = () => handOver(p));
  $app.querySelector('#aschap').onclick = () => personToBookSheet(p);
  const hr = $app.querySelector('#hear'); hr && (hr.onclick = () => { voiceWho = p.id; go('#/journal/voice'); });
}

// ---------- settings, export, restore ----------
const extFor = (mime, kind) => ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/heic': 'heic', 'image/heif': 'heif', 'image/webp': 'webp', 'image/gif': 'gif', 'audio/mp4': 'm4a', 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/mpeg': 'mp3', 'audio/aac': 'aac' }[(mime || '').split(';')[0]] || (kind === 'voice' ? 'm4a' : 'jpg'));
const safeName = (s) => String(s).replace(/[\\/:*?"<>|\n\r]+/g, ' ').trim().slice(0, 60) || 'memory';

async function makeExportZip({ entries, books, people, media, name, meta }) {
  const files = [];
  const mediaMeta = media.map(m => ({ id: m.id, entryId: m.entryId, kind: m.kind, mime: m.mime, name: m.name || null, seconds: m.seconds || null, speakerId: m.speakerId || null, createdAt: m.createdAt, file: `media/${m.id}.${extFor(m.mime, m.kind)}` }));
  const data = { app: 'dear;', format: 1, version: VERSION, exportedAt: new Date().toISOString(), name, entries, books, people, media: mediaMeta, meta: meta || {} };
  files.push({ name: 'dear-backup.json', data: JSON.stringify(data, null, 2) });
  const bName = (id) => (books.find(b => b.id === id) || {}).name;
  const pName = (id) => (people.find(p => p.id === id) || {}).name;
  for (const e of [...entries].filter(e => e.kind !== 'private').sort((a, b) => a.date.localeCompare(b.date))) {
    const mm = mediaMeta.filter(m => m.entryId === e.id);
    const head = e.kind === 'letter' ? `Letter to ${e.toPersonId ? (pName(e.toPersonId) || e.toName || 'someone') : (e.toName || 'future me')}${e.sealed ? `, sealed until ${e.openOn}` : ''}\nWritten ` : '';
    const txt = [`${head}${entryDateLong(e)}`, e.title ? `\n${e.title}\n` : '', e.body || '', '',
      (e.bookIds || []).length ? `Books: ${(e.bookIds || []).map(bName).filter(Boolean).map(n => 'dear; ' + n).join(', ')}` : '',
      (e.peopleIds || []).length ? `People: ${(e.peopleIds || []).map(pName).filter(Boolean).join(', ')}` : '',
      e.mood ? `Mood: ${e.mood}` : '', e.fav ? 'Favourite' : '',
      mm.length ? `Attachments:\n${mm.map(m => '  ' + m.file + (m.kind === 'voice' && m.speakerId ? ` (speaking: ${m.speakerId === 'me' ? (name || 'me') : (pName(m.speakerId) || 'someone')})` : '')).join('\n')}` : ''].filter(x => x !== '').join('\n');
    files.push({ name: `${e.kind === 'letter' ? 'letters' : 'entries'}/${e.date} ${safeName(e.title || (e.body || '').split('\n')[0] || 'memory')} ${e.id.slice(0, 4)}.txt`, data: txt + '\n' });
  }
  for (const m of media) files.push({ name: `media/${m.id}.${extFor(m.mime, m.kind)}`, data: m.blob });
  files.push({ name: 'README.txt', data: `dear; export, ${new Date().toLocaleString('en-GB')}\n\nentries/  every memory as plain text, one file each, by date\nletters/  letters, including sealed ones\nmedia/    the original photos, drawings and voice recordings\ndear-backup.json  everything else (books, people, dates, moods, goals), used to restore into dear;\n                  Private entries are in it too, still locked with your Private password.\n\nTo restore: open dear; → Settings → Restore from a backup, and choose this file.\n` });
  return Zip.create(files);
}
async function buildExport() {
  const [entries, books, people, media, metaRows] = await Promise.all([DB.all('entries'), DB.all('books'), DB.all('people'), DB.all('media'), DB.all('meta')]);
  const meta = {}; metaRows.filter(r => r.key === 'goals' || r.key === 'hiddenLately' || r.key === 'kidQs' || r.key === 'dates' || r.key === 'nudgesOn' || r.key === 'theme' || r.key === 'coverStyle' || r.key === 'myBirthday' || r.key === 'myBirthOrder' || r.key === 'privateVault' || r.key === 'childrenOn' || r.key === 'teen' || r.key === 'keepOriginals' || r.key === 'alertOpts' || r.key === 'nudgeHidden' || r.key.startsWith('plan-')).forEach(r => meta[r.key] = r.value);
  const blob = await makeExportZip({ entries, books, people, media, name: S.name, meta });
  return { blob, counts: { entries: entries.length, media: media.length } };
}
async function shareOrDownload(blob, fname) {
  const file = new File([blob], fname, { type: blob.type || 'application/zip' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: fname }); return true; }
    catch (err) { if (err.name === 'AbortError') return false; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fname; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return true;
}

async function readBackup(file) {
  let z = await Zip.read(file);
  const lockedBin = z.get('dear-locked.bin');
  if (lockedBin) {
    const inner = await askUnlockCode(lockedBin);
    if (!inner) throw new Error('Not opened. You need the code that came with this file.');
    z = await Zip.read(inner);
  }
  const json = z.get('dear-backup.json');
  if (!json) throw new Error('This isn’t a dear; backup file.');
  const data = JSON.parse(new TextDecoder().decode(json));
  if (data.app !== 'dear;') throw new Error('This isn’t a dear; backup file.');
  const missing = data.media.filter(m => !z.get(m.file));
  return { z, data, missing };
}

async function restoreFrom(f) {
  try {
    const { z, data, missing } = await readBackup(f);
    if (missing.length) {
      // Restore what is there rather than nothing: the memories still come back, only the missing photos or recordings don't.
      if (!(await confirmSheet('Some files are missing', `${missing.length} photo${missing.length > 1 ? 's or recordings are' : ' or recording is'} missing from this backup. Restore everything else anyway?`, 'Restore the rest'))) return;
      const gone = new Set(missing.map(m => m.id)); data.media = data.media.filter(m => !gone.has(m.id));
    }
    // Private entries only come across if they use the same Private password as this phone (or this phone has none yet).
    const localVault = await DB.getMeta('privateVault', null), bv = (data.meta || {}).privateVault;
    if (bv && localVault && localVault.salt !== bv.salt) { data.entries = data.entries.filter(e => e.kind !== 'private'); delete data.meta.privateVault; toast('Private entries in this backup use another password, so they were left out.'); }
    const sb = (data.books || []).find(b => b.sharedFrom);
    if (sb) {
      if (!(await confirmSheet(`${sb.sharedFrom} sent you “${sb.name}”`, `${data.entries.length} memor${data.entries.length === 1 ? 'y' : 'ies'}. It goes into your Books as its own book, so you can read it there.`, 'Add to my books'))) return;
      for (const b of data.books) await DB.put('books', { ...b, order: S.books.length });
      for (const e of data.entries) await DB.put('entries', e);
      for (const m of data.media) { const bytes = z.get(m.file); await DB.put('media', { id: m.id, entryId: m.entryId, kind: m.kind, mime: m.mime, name: m.name, seconds: m.seconds, speakerId: null, createdAt: m.createdAt, blob: new Blob([bytes], { type: m.mime }) }); }
      if (!S.onboarded) { await DB.setMeta('onboarded', true); }
      await load(); toast('Added to your books'); go('#/book/' + sb.id); return;
    }
    if (!(await confirmSheet('Restore this backup?', `It adds ${data.entries.length} memories from ${fmtShort(data.exportedAt.slice(0, 10))}. Memories already on this phone are kept; if the same memory is in both, the backup’s version is used.`, 'Restore'))) return;
    for (const b of data.books) await DB.put('books', b);
    for (const p of data.people) await DB.put('people', p);
    for (const e of data.entries) await DB.put('entries', e);
    for (const m of data.media) {
      const bytes = z.get(m.file);
      await DB.put('media', { id: m.id, entryId: m.entryId, kind: m.kind, mime: m.mime, name: m.name, seconds: m.seconds, speakerId: m.speakerId || null, createdAt: m.createdAt, blob: new Blob([bytes], { type: m.mime }) });
    }
    for (const [k, v] of Object.entries(data.meta || {})) {
      if (k === 'goals') { const cur = await DB.getMeta('goals', []); const ids = new Set(cur.map(g => g.id)); await DB.setMeta('goals', [...cur, ...v.filter(g => !ids.has(g.id))]); }
      else await DB.setMeta(k, v);
    }
    if (data.name && !S.name) await DB.setMeta('name', data.name);
    await DB.setMeta('onboarded', true);
    await load(); toast('Backup restored'); go('#/home'); return true;
  } catch (err) { toast(err.message); }
}

// Day One JSON export: a zip with <Journal>.json files plus photos/, audios/, videos/.
async function importDayOne(file) {
  const close = sheet(`<h2>${H('Reading your Day One export')}</h2><p class="muted" id="dop">Opening the file…</p>`);
  try {
    const z = await Zip.read(file);
    const jsons = [...z.keys()].filter(n => n.toLowerCase().endsWith('.json') && !n.startsWith('__MACOSX'));
    if (!jsons.length) throw new Error('No Day One journals found. Export as JSON from Day One.');
    const byBase = new Map(); for (const n of z.keys()) byBase.set(n.split('/').pop().toLowerCase(), n);
    const find = (folder, md5, ext) => {
      const cands = [`${md5}.${ext}`, md5].map(x => x.toLowerCase());
      for (const c of cands) if (byBase.has(c)) return byBase.get(c);
      for (const [b, n] of byBase) if (b.startsWith(md5.toLowerCase() + '.') && n.toLowerCase().includes(folder)) return n;
      return null;
    };
    let nE = 0, nM = 0, nMissing = 0;
    const dec = new TextDecoder();
    for (const jn of jsons) {
      const data = JSON.parse(dec.decode(z.get(jn)));
      if (!Array.isArray(data.entries)) continue;
      const jname = jn.split('/').pop().replace(/\.json$/i, '');
      let book = S.books.find(b => b.name.toLowerCase() === jname.toLowerCase());
      if (!book) book = await addBook(jname);
      for (const d of data.entries) {
        const when = new Date(d.creationDate || Date.now());
        let text = (d.text || '').replace(/!\[\]\(dayone-moment:\/+[^)]*\)[ \t]*/g, '').replace(/\\([\\`*_{}\[\]()#+\-.!>])/g, '$1').trim();
        let title = '';
        const first = text.split('\n')[0];
        if (/^#{1,6}\s/.test(first)) { title = first.replace(/^#+\s*/, ''); text = text.split('\n').slice(1).join('\n').trim(); }
        const tags = (d.tags || []).map(t => t.toLowerCase());
        const people = S.people.filter(p => tags.includes(p.name.toLowerCase())).map(p => p.id);
        const tagBooks = S.books.filter(b => tags.includes(b.name.toLowerCase())).map(b => b.id);
        const e = { id: 'dayone-' + (d.uuid || uid()), date: ymd(when), createdAt: when.toISOString(), title, body: text, mood: null, fav: !!d.starred,
          bookIds: [...new Set([book.id, ...tagBooks])], peopleIds: people, source: 'Day One' };
        await saveEntry(e); nE++;
        const att = [...(d.photos || []).map(x => ['photo', 'photos', x, x.type || 'jpeg']), ...(d.audios || []).map(x => ['voice', 'audios', x, x.format || 'm4a'])];
        for (const [kind, folder, x, ext] of att) {
          const path = x.md5 && find(folder, x.md5, ext);
          if (!path) { nMissing++; continue; }
          const mime = kind === 'photo' ? ({ jpeg: 'image/jpeg', jpg: 'image/jpeg', png: 'image/png', heic: 'image/heic', gif: 'image/gif', webp: 'image/webp' }[ext] || 'image/jpeg') : ({ m4a: 'audio/mp4', aac: 'audio/aac', mp3: 'audio/mpeg', webm: 'audio/webm', ogg: 'audio/ogg' }[ext] || 'audio/mp4');
          await DB.put('media', { id: 'dayone-' + (x.identifier || x.md5), entryId: e.id, kind, blob: new Blob([z.get(path)], { type: mime }), mime, createdAt: when.toISOString() });
          nM++;
        }
        if (nE % 25 === 0) { const el = document.getElementById('dop'); if (el) el.textContent = `${nE} entries so far…`; }
      }
    }
    close(); await load();
    toast(`Imported ${nE} entries and ${nM} photos and recordings${nMissing ? ` (${nMissing} files weren’t in the export)` : ''}`);
    go('#/books');
  } catch (err) { close(); toast(err.message); }
}

// Plain truth about safety: what's built and working today, and what isn't yet.
function keptSheet() {
  const li = (t) => `<li style="margin:0 0 8px">${t}</li>`;
  sheet(`<h2 style="margin:0 0 10px">${H('How your memories are kept')}</h2>
    <p class="small muted" style="margin:0 0 12px">We'd rather tell you plainly than promise too much. This is how dear; works today.</p>
    <p class="lbl" style="margin-top:4px">Working now</p>
    <ul style="padding-left:18px;margin:0">
      ${S.driveOn ? li('Your memories live on this phone, and a copy goes to your own Google Drive while the app is open. It’s locked with your backup code before it leaves the phone, so Google can’t read it. dear; has no server of its own, so nothing is sent to us.') : li('Everything stays on this phone, inside dear;. We have no server, so nothing is sent to us or anyone else.')}
      ${li('Your Private journal has its own password and is locked (encrypted) on the phone. Without the password it can’t be read.')}
      ${li('Files you send or hand over are locked with a code. Only someone with the code can open them.')}
      ${li('Deleted memories, photos and people wait in Recently deleted for 30 days.')}
      ${li('Export makes a full copy you can keep anywhere, and Restore brings it back.')}
      ${li('Speak to type is the one exception: your phone’s speech service (Apple on iPhone, Google on Android) may receive what you say to turn it into words. Voice notes are never sent.')}
    </ul>
    <p class="lbl">Not yet</p>
    <ul style="padding-left:18px;margin:0">
      ${li('The passcode in Settings stops people opening dear;, but it doesn’t scramble what’s stored on the phone. Only the Private journal is scrambled.')}
      ${li('Photos and voice notes aren’t locked, and can’t go in the Private journal yet.')}
      ${S.driveOn ? li('Google asks you to sign in again about every hour, so a copy is only made while you’re signed in. dear; shows a one-tap card on Home when it needs you.') : (Drive.ready() ? li('Google Drive backup is off, so there’s no copy in the cloud. If the phone is lost, or it clears website data, only an export brings your memories back. You can turn it on in Settings → Backup and storage.') : li('There’s no automatic copy in the cloud yet. If the phone is lost, or it clears website data, only an export brings your memories back.'))}
      ${li('Face ID, iCloud and passing your books on to family later come with the App Store version.')}
    </ul>
    <p class="small muted" style="margin:12px 0 0">Last exported: ${S.lastExport ? fmtShort(S.lastExport.slice(0, 10)) : 'never'}. Exporting every month or so is the safest habit for now.</p>
    <button class="btn block" data-x style="margin-top:16px">Close</button>`, (el, close) => { el.querySelector('[data-x]').onclick = close; });
}
// Data and storage: what dear; is using on this phone, by kind, how much room the phone allows it, and how fast it grows.
const fmtSize = (n) => n >= 1073741824 ? (n / 1073741824).toFixed(n >= 10737418240 ? 0 : 1) + ' GB' : n >= 1048576 ? Math.round(n / 1048576) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
async function storageCard(media, est) {
  const sz = (m) => (m.blob && m.blob.size) || 0;
  const trash = await DB.all('trash').catch(() => []);
  const words = new Blob([JSON.stringify([await DB.all('entries'), S.books, S.people])]).size;
  const parts = [
    ['Photos and drawings', media.filter(m => m.kind === 'photo').reduce((a, m) => a + sz(m), 0), 'var(--ink)'],
    ['Voice notes', media.filter(m => m.kind === 'voice').reduce((a, m) => a + sz(m), 0), '#7E8C6E'],
    ['Scrapbook pieces', media.filter(m => m.kind !== 'photo' && m.kind !== 'voice').reduce((a, m) => a + sz(m), 0), '#A99B8F'],
    ['Recently deleted', trash.reduce((a, r) => a + (r.media || []).reduce((b, m) => b + sz(m), 0), 0), '#C9B9A6'],
    ['Writing', words, '#8FA3B5'],
  ];
  const total = parts.reduce((a, p) => a + p[1], 0) || 1;
  const room = est && est.quota ? est.quota : 0, used = est && est.usage ? Math.max(est.usage, total) : total;
  const first = S.entries.length ? S.entries[S.entries.length - 1].createdAt || S.entries[S.entries.length - 1].date : null;
  const yrs = first ? (Date.now() - new Date(first)) / (365.25 * 86400000) : 0;
  const perYear = yrs >= 30 / 365 ? total / Math.max(yrs, .25) : 0;
  return `<div class="card storage">
    <div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px"><span class="serif" style="font-size:26px">${fmtSize(total)}</span><span class="small muted">used by your memories</span></div>
    <div class="sbar" role="img" aria-label="${parts.filter(p => p[1]).map(p => `${p[0]} ${fmtSize(p[1])}`).join(', ')}">${parts.filter(p => p[1]).map(p => `<i style="width:${Math.max(1.5, p[1] / total * 100)}%;background:${p[2]}"></i>`).join('')}</div>
    ${parts.filter(p => p[1] || p[0] !== 'Recently deleted').map(p => `<div class="srow"><span class="sdot" style="background:${p[2]}"></span><span style="flex:1">${p[0]}</span><span class="muted">${p[1] ? fmtSize(p[1]) : '—'}</span></div>`).join('')}
    ${room ? `<p class="small muted" style="margin:14px 0 6px">Room for dear; on this phone</p><div class="sbar thin"><i style="width:${Math.min(100, Math.max(1, used / room * 100))}%;background:var(--ink)"></i></div><p class="small muted" style="margin:6px 0 0">${fmtSize(used)} of about ${fmtSize(room)}. The phone sets this limit from its free space, so it shrinks when the phone fills up.</p>` : ''}
    ${perYear ? `<p class="small muted" style="margin:10px 0 0">At your pace, about <b>${fmtSize(perYear)} a year</b>, or ${fmtSize(perYear * 10)} in ten years.</p>` : ''}
  </div>`;
}
async function renderSettings(arg) {
  S.hasVault = !!(await DB.getMeta('privateVault', null));
  const est = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate().catch(() => null) : null;
  const persisted = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted().catch(() => false) : false;
  const media = await DB.all('media');
  const mb = (n) => (n / 1048576).toFixed(n > 10485760 ? 0 : 1) + ' MB';
  $app.innerHTML = `<main class="screen">
    ${header('Settings & privacy', { back: 'Back', noGear: true })}
    <label class="sr" for="setq">Search settings</label><input id="setq" class="search" type="search" placeholder="Search settings, like backup or passcode" autocomplete="off">
    <p class="small muted" id="setnone" hidden>Nothing matches. Try another word.</p>
    <p class="lbl" id="youlbl">You</p>
    <div class="card"><label class="field" style="margin:0"><span>Your name</span><input id="nm" value="${esc(S.name)}"></label><label class="field" style="margin:12px 0 0"><span>Your birthday (for a nudge on the day)</span><input id="mybd" type="date" value="${esc(S.myBirthday || '')}"></label></div>
    <div class="card" style="margin-top:10px">${langPicker('setlang')}<p class="small muted" style="margin:0">Questions, Kids mode, Speak to type and dates use it. Menus are in English for now.</p></div>
    <details class="setsec"${arg === 'export' ? ' open' : ''}><summary><span>Backup and storage<br><span class="small muted">${S.lastExport ? 'Last exported ' + fmtShort(S.lastExport.slice(0, 10)) : 'Never exported yet'} · export, restore, Recently deleted</span></span></summary>
    ${Drive.ready() ? `<p class="lbl">Google Drive backup</p>
    <div id="drivebox">${driveSettingsHtml()}</div>` : ''}
    <p class="lbl">Data and storage</p>
    ${await storageCard(media, est)}
    <div class="card" style="margin-top:10px"><label class="list-row" style="border:0"><span>Keep original photos<br><span class="small muted">${S.keepOriginals ? 'New photos are saved at full size. They take about five times the space.' : 'Off: new photos are saved at book quality, sharp on a printed page and about a fifth of the size.'}</span></span><input type="checkbox" id="keepor" ${S.keepOriginals ? 'checked' : ''} style="width:24px;height:24px;flex:none"></label></div>
    <p class="lbl">Your data</p>
    <div class="card">
      <div class="list-row"><span>Memories</span><span class="muted">${S.entries.length}</span></div>
      <div class="list-row"><span>Photos and voice notes</span><span class="muted">${media.length}</span></div>
      <div class="list-row"><span>Protected from clean-up</span><span class="muted">${persisted ? 'Yes' : (isStandalone() ? 'Asked' : 'Open from Home Screen')}</span></div>
      <div class="list-row"><span>Last exported</span><span class="muted">${S.lastExport ? fmtShort(S.lastExport.slice(0, 10)) : 'Never'}</span></div>
    </div>
    <div class="note" style="margin-top:10px">${S.driveOn ? '<b>Saved on this phone, with a locked copy in your Google Drive.</b> Exporting now and then still gives you a copy you can open on any computer.</div>' : `<b>Saved on this phone only.</b> Nothing is sent anywhere. That also means if you lose this phone or delete the app, your memories go with it, so ${Drive.ready() ? 'turn on Google Drive backup above, or ' : ''}export a copy now and then and keep it in iCloud Drive or Google Drive.</div>`}
    <button class="link small" id="kept" style="margin-top:10px">How your memories are kept, honestly</button>
    <button class="btn block" style="margin-top:14px" id="export">Export everything</button>
    <p class="small muted" style="margin:6px 0 0">One .zip file: every memory as plain text, the original photos and recordings, and a file dear; can restore from. It opens on any computer.</p>
    <button class="list-row card" data-go="#/trash" style="width:100%;margin-top:14px;padding:0 16px;text-align:left"><span>Recently deleted<br><span class="small muted">Put back anything deleted in the last 30 days</span></span><span>→</span></button>
    <button class="btn ghost block" style="margin-top:14px" id="check">Practise a restore</button>
    <p class="small muted" style="margin:6px 0 0">Choose an export file. dear; checks every memory and photo opens, without changing anything.</p>
    <input type="file" id="chkfile" accept=".zip,application/zip" class="sr">
    <button class="btn ghost block" style="margin-top:14px" id="restore">Restore from a backup</button>
    <button class="btn ghost block" style="margin-top:10px" id="openshared">Open a file someone sent you</button>
    <input type="file" id="resfile" accept=".zip,application/zip" class="sr">
</details>
    <details class="setsec"><summary><span>Family<br><span class="small muted">Children features and Teen mode</span></span></summary>
    <div class="card">
      <label class="list-row"><span>Children features<br><span class="small muted">Kids mode and handing over a childhood file. They only appear once you mark someone as your child.</span></span><input type="checkbox" id="kidsOn" ${S.childrenOn ? 'checked' : ''} style="width:24px;height:24px;flex:none"></label>
      <label class="list-row"><span>Teen mode<br><span class="small muted">For an older child’s own phone: a private diary with no family features</span></span><input type="checkbox" id="teenOn" ${S.teen ? 'checked' : ''} style="width:24px;height:24px;flex:none"></label>
    
      ${S.people.some(p => /brother|sister|sibling|\b(anh|chị|em)\b/i.test(p.relation || '') && !/in-law/i.test(p.relation || '')) ? `<label class="field" style="margin:12px 0"><span>Your place among your brothers and sisters (1 = eldest)<br><span class="small muted">Puts you in order on the family tree</span></span><input id="myord" type="number" inputmode="numeric" min="1" max="30" value="${esc(S.myBirthOrder ? String(S.myBirthOrder) : '')}"></label>` : ''}
    </div>
</details>
    <details class="setsec"><summary><span>Look<br><span class="small muted">Book colours and dark mode</span></span></summary>
    <div class="card">
      <p style="margin:0 0 8px">New books start in<br><span class="small muted">Books you already have keep their colours. You can change any book’s colour in the book.</span></p>
      <div class="looks" id="lookSet" role="radiogroup" aria-label="Look for new books">${Object.keys(LOOKS).map(k => `<button class="look" role="radio" aria-checked="${(S.coverStyle || 'soft') === k}" data-look="${k}">${lookPreview(k)}<span class="lookname">${LOOKS[k].name}</span></button>`).join('')}</div>
      <p style="margin:16px 0 8px">Dark mode<br><span class="small muted">Easier on the eyes at night. Your book colours stay the same.</span></p>
      <div class="seg" role="group" aria-label="Dark mode" id="themeSeg">${[['light', 'Light'], ['dark', 'Dark'], ['auto', 'Match phone']].map(([v, l]) => `<button aria-pressed="${(S.theme || 'light') === v}" data-t="${v}">${l}</button>`).join('')}</div>
    </div>
</details>
    <details class="setsec"><summary><span>Passcode and passwords<br><span class="small muted">${S.appLock ? 'Passcode on' : 'Passcode off'} · Private journal password</span></span></summary>
    <div class="card">
      <button class="list-row" id="alk" style="width:100%;border:0;background:none;text-align:left"><span>${S.appLock ? 'Passcode is on' : 'Lock dear; with a passcode'}<br><span class="small muted">${S.appLock ? 'Change it or turn it off' : 'Six numbers each time you open dear;, and after a minute away'}</span></span><span>→</span></button>
      <button class="list-row" id="pvpw" style="width:100%;border:0;background:none;text-align:left"><span>${S.hasVault ? 'Change the Private password' : 'Set up a Private password'}<br><span class="small muted">${S.hasVault ? 'For Journal → 🔒 Private. You need the current password.' : 'Journal → 🔒 Private opens only with a password you choose.'}</span></span><span>→</span></button>
    </div>
    <p class="small muted" style="margin:6px 0 0">If you forget the Private password, those entries can’t be opened by anyone, dear; included. Keep it somewhere safe.</p>
</details>
    <details class="setsec"><summary><span>Nudges and dates<br><span class="small muted">${S.nudgesOn ? 'On' : 'Off'} · birthdays and anniversaries</span></span></summary>
    <div class="card">
      <label class="list-row"><span>Gentle nudges to reflect<br><span class="small muted">On Home: birthdays and anniversaries coming up, Christmas and summer, and a quiet prompt if you haven’t written for a few days. These show inside the app.</span></span><input type="checkbox" id="nudgeOn" ${S.nudgesOn ? 'checked' : ''} style="width:24px;height:24px;flex:none"></label>
      <button class="list-row" id="phonealerts" style="width:100%;border-left:0;border-right:0;border-top:0;background:none;text-align:left"><span>Alerts on your phone<br><span class="small muted">Birthdays, dates and a weekly reminder to write, in your phone’s Calendar</span></span><span>→</span></button>
      <button class="list-row" data-go="#/dates" style="width:100%;border:0;background:none;text-align:left"><span>Dates to remember</span><span>→</span></button>
    </div>
</details>
    <details class="setsec"><summary><span>Bring in your journals<br><span class="small muted">Import from Day One</span></span></summary>
    <button class="btn ghost block" id="dayone">Import from Day One</button>
    <input type="file" id="dofile" accept=".zip,application/zip" class="sr">
    <p class="small muted" style="margin:6px 0 0">In Day One: Settings → Import/Export → Export → JSON. Choose the .zip here. Each Day One journal becomes a book, tags that match people are linked, and photos and audio come too. Importing again updates rather than duplicates.</p>
</details>
    <details class="setsec"><summary><span>About and start again<br><span class="small muted">Version ${VERSION}</span></span></summary>
    <div class="card small">
      <p style="margin:0 0 8px">dear; trial ${VERSION}. Not in this trial yet: ordering printed books, iCloud backup, Face ID, and AI prompts and summaries (those need the full app).</p>
      <p class="muted" style="margin:0">Fonts are built in, so dear; works offline and never contacts Google.</p>
    </div>
    <p class="lbl">Start again</p>
    <button class="btn danger block" id="wipe">Delete everything on this phone</button>
    </details>
    <div class="signoff"><span class="serif">P.S. I love you.</span></div>
  </main>`;
  // Search: show only the sections that mention the words, opened; clear it to put everything back.
  { const box = $app.querySelector('#setq'), secs = [...$app.querySelectorAll('details.setsec')], you = [$app.querySelector('#youlbl'), $app.querySelector('#youlbl').nextElementSibling];
    box.oninput = () => {
      const v = box.value.trim().toLowerCase(); let n = 0;
      for (const d of secs) { const hit = !v || d.textContent.toLowerCase().includes(v); d.hidden = !hit; if (v && hit) { d.open = true; n++; } else if (!v) d.open = false; }
      const youHit = !v || you[1].textContent.toLowerCase().includes(v) || 'name birthday you'.includes(v); you.forEach(x => x.hidden = !youHit); if (v && youHit) n++;
      $app.querySelector('#setnone').hidden = !v || n > 0;
    };
  }
  const q = (s) => $app.querySelector(s);
  q('#keepor').onchange = async (ev) => { S.keepOriginals = ev.target.checked; await DB.setMeta('keepOriginals', S.keepOriginals); renderSettings(); };
  if (arg === 'export') { const x = q('#export'); x.scrollIntoView({ block: 'center' }); x.classList.add('glow'); }
  q('#nm').onchange = async (e) => { S.name = e.target.value.trim(); await DB.setMeta('name', S.name); toast('Saved'); };
  q('#kept').onclick = keptSheet;
  q('#alk').onclick = () => appLockSheet();
  q('#kidsOn').onchange = async (e) => { S.childrenOn = e.target.checked; await DB.setMeta('childrenOn', S.childrenOn); toast('Saved'); };
  q('#setlang').onchange = (e) => setLang(e.target.value);
  q('#mybd').onchange = async (e) => { S.myBirthday = e.target.value; await DB.setMeta('myBirthday', S.myBirthday); toast('Saved'); };
  q('#myord') && (q('#myord').onchange = async (e) => { S.myBirthOrder = parseInt(e.target.value, 10) || null; await DB.setMeta('myBirthOrder', S.myBirthOrder); toast('Saved'); });
  q('#pvpw').onclick = async () => { const v = await DB.getMeta('privateVault', null); if (v) changePrivatePassword(v); else go('#/private'); };
  q('#themeSeg').onclick = async (e) => { const b = e.target.closest('[data-t]'); if (!b) return; S.theme = b.dataset.t; applyTheme(S.theme); await DB.setMeta('theme', S.theme); q('#themeSeg').querySelectorAll('[data-t]').forEach(x => x.setAttribute('aria-pressed', x.dataset.t === S.theme)); };
  q('#lookSet').onclick = async (e) => { const b = e.target.closest('[data-look]'); if (!b) return; S.coverStyle = b.dataset.look; await DB.setMeta('coverStyle', S.coverStyle); q('#lookSet').querySelectorAll('[data-look]').forEach(x => x.setAttribute('aria-checked', x.dataset.look === S.coverStyle)); toast('New books will start in ' + LOOKS[S.coverStyle].name); };
  q('#phonealerts').onclick = () => alertsSheet();
  q('#nudgeOn').onchange = async (e) => { S.nudgesOn = e.target.checked; await DB.setMeta('nudgesOn', S.nudgesOn); toast(S.nudgesOn ? 'Nudges on' : 'Nudges off'); };
  q('#teenOn').onchange = async (e) => { S.teen = e.target.checked; await DB.setMeta('teen', S.teen); toast(S.teen ? 'Teen mode on' : 'Teen mode off'); };
  q('#dayone').onclick = () => q('#dofile').click();
  q('#dofile').onchange = async (ev) => { const f = ev.target.files[0]; ev.target.value = ''; if (f) await importDayOne(f); };
  q('#export').onclick = async () => {
    const btn = q('#export'); btn.disabled = true; btn.textContent = 'Preparing…';
    try {
      const { blob, counts } = await buildExport();
      const fname = `dear-export-${today()}.zip`;
      btn.disabled = false; btn.textContent = 'Export everything';
      // Building a big backup takes a moment, and iPhone only opens the share menu straight after a tap,
      // so the file is sent from this sheet's own button.
      sheet(`<h2>${H('Your backup is ready')}</h2>
        <p class="muted">${counts.entries} memories and ${counts.media} photos, drawings and recordings, in one file.</p>
        <div class="note">Save it somewhere that isn’t this phone: Files → iCloud Drive or Google Drive, or email it to yourself.</div>
        <div class="row" style="margin-top:14px"><button class="btn ghost" data-x>Cancel</button><button class="btn" data-send>Save or send</button></div>`, (el, close) => {
        el.querySelector('[data-x]').onclick = close;
        el.querySelector('[data-send]').onclick = async () => {
          if (!(await shareOrDownload(blob, fname))) return;
          close();
          const now = new Date().toISOString(); await DB.setMeta('lastExport', now); S.lastExport = now;
          toast(`Exported ${counts.entries} memories and ${counts.media} files`);
          renderSettings();
        };
      });
    } catch (err) { toast('Export failed: ' + err.message); btn.disabled = false; btn.textContent = 'Export everything'; }
  };
  const redrive = () => { q('#drivebox').innerHTML = driveSettingsHtml(); bindDriveSettings(q('#drivebox'), redrive); };
  if (q('#drivebox')) bindDriveSettings(q('#drivebox'), redrive);
  q('#check').onclick = () => q('#chkfile').click();
  q('#chkfile').onchange = async (ev) => {
    const f = ev.target.files[0]; ev.target.value = ''; if (!f) return;
    try {
      const { data, missing } = await readBackup(f);
      sheet(`<h2>${H(missing.length ? 'Something’s missing' : 'Your backup works')}</h2>
        <p>${data.entries.length} memories, ${data.media.length} photos and voice notes, ${data.books.length} books and ${data.people.length} people, from ${fmtShort(data.exportedAt.slice(0, 10))}.</p>
        <p class="muted">${missing.length ? `${missing.length} file${missing.length > 1 ? 's are' : ' is'} missing from it. Make a new export.` : 'Every file opened and matched its check. Nothing in your journal changed.'}</p>
        <button class="btn block" data-x>Done</button>`, (el, close) => { el.querySelector('[data-x]').onclick = close; });
    } catch (err) { toast(err.message); }
  };
  q('#restore').onclick = () => q('#resfile').click();
  q('#openshared').onclick = () => q('#resfile').click();
  q('#resfile').onchange = async (ev) => { const f = ev.target.files[0]; ev.target.value = ''; if (f) await restoreFrom(f); };
  q('#wipe').onclick = async () => {
    if (!(await confirmSheet('Delete everything?', 'Every memory, photo, voice note, book and person on this phone will be deleted. Export first if you want to keep them. This can’t be undone.', 'Delete everything', true))) return;
    await DB.wipe(); urls.forEach(u => URL.revokeObjectURL(u)); urls.clear();
    S = { entries: [], letters: [], books: [], people: [], name: '', lastExport: null, onboarded: false, goals: [], childrenOn: true, teen: false };
    go('#/welcome');
  };
}

// ---------- start ----------
(async function start() {
  try { await load(); } catch (err) {
    $app.innerHTML = `<main class="screen full"><h1>${H('Something went wrong')}</h1><p>dear; couldn’t open its storage on this phone. If you’re in Private Browsing, open it in a normal tab or from the Home Screen.</p><p class="small muted">${esc(err.message)}</p></main>`;
    return;
  }
  showLock();
  route();
  const seen = await DB.getMeta('seenVersion', null);
  if (seen !== VERSION) { await DB.setMeta('seenVersion', VERSION); if (seen && S.onboarded) setTimeout(() => toast(`dear; is up to date (version ${VERSION})`), 600); }
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();

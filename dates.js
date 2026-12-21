// dear; — dates to remember (birthdays, anniversaries, firsts) and gentle nudges to reflect.
// Nudges show inside the app (on Home). They can be turned off in Settings. Nothing is sent anywhere.
'use strict';

const DATE_KINDS = [['anniversary', 'Anniversary'], ['first', 'A first'], ['birthday', 'Birthday'], ['other', 'Something else']];
const REFLECT_EN = [
  'What’s been on your mind this week?',
  'What made this week feel like this week?',
  'A small moment from the last few days you don’t want to lose.',
  'What are you grateful for right now?',
  'Who did you think about today, and why?',
];
const REFLECT = (window.DEAR_PACK && DEAR_PACK.REFLECT) || REFLECT_EN;

// Times of year with their own question. Shown on Home between start and end (month-day).
const SEASONAL_EN = [
  { from: '05-25', to: '06-10', t: 'Plans for summer', q: 'What do you want this summer to be full of?' },
  { from: '08-25', to: '09-08', t: 'The end of summer', q: 'What will you remember about this summer?' },
  { from: '10-28', to: '11-01', t: 'Halloween', q: 'What were the costumes this year, and who was scared?' },
  { from: '12-18', to: '12-26', t: 'Christmas', q: 'What do you want to remember about this Christmas?' },
  { from: '12-27', to: '12-31', t: 'The end of the year', q: 'What are you taking with you into next year?' },
  { from: '01-01', to: '01-07', t: 'A new year', q: 'What do you hope this year holds?' },
  { from: '03-18', to: '03-24', t: 'The start of spring', q: 'What’s growing, in the garden or in you?' },
];
// The chosen language's words, on the same days as the English list.
const SEASONAL = SEASONAL_EN.map((s, i) => ({ ...s, ...((window.DEAR_PACK && DEAR_PACK.SEASONAL || [])[i] || {}) }));
function seasonNow() { const md = today().slice(5); return SEASONAL.find(s => md >= s.from && md <= s.to) || null; }

// Every date: the ones you added, your own birthday, plus birthdays from People (edited there).
function allDates() {
  const own = (S.dates || []).map(d => ({ ...d, own: true }));
  const bdays = S.people.filter(p => p.birthday).map(p => ({ id: 'bd-' + p.id, title: `${p.name}’s birthday`, date: p.birthday, kind: 'birthday', personId: p.id, yearly: true }));
  const mine = S.myBirthday ? [{ id: 'bd-me', title: 'Your birthday', date: S.myBirthday, kind: 'birthday', personId: null, yearly: true, me: true }] : [];
  return [...own, ...mine, ...bdays];
}
// The next time a date comes round (today counts), and how many days away it is.
function nextOf(d) {
  const t = parseYmd(today());
  const base = parseYmd(d.date);
  if (!d.yearly) { const days = Math.round((base - t) / 86400000); return { on: base, days, years: 0 }; }
  let on = new Date(t.getFullYear(), base.getMonth(), base.getDate());
  if (on < t) on = new Date(t.getFullYear() + 1, base.getMonth(), base.getDate());
  return { on, days: Math.round((on - t) / 86400000), years: on.getFullYear() - base.getFullYear() };
}
function dateLine(d, n) {
  const when = n.days === 0 ? 'Today' : n.days === 1 ? 'Tomorrow' : n.days < 0 ? fmtShort(d.date) : `In ${n.days} days`;
  const yrs = d.yearly && n.years > 0 ? (d.kind === 'birthday' ? ` · ${d.me ? 'you turn' : 'turns'} ${n.years}` : ` · ${n.years} year${n.years === 1 ? '' : 's'}`) : '';
  return `${when}${yrs}`;
}
function writeLinkFor(d, n) {
  const q = d.me ? (n.years ? `You turn ${n.years}. What did this last year teach you?` : 'Another year. What did this one teach you?')
    : d.kind === 'birthday' ? ((personById(d.personId) || {}).deathYear ? `${personById(d.personId).name} would have been ${n.years}. What do you remember about them?` : `${(personById(d.personId) || {}).name || 'They'} turns ${n.years}. What are they like right now?`)
    : d.kind === 'anniversary' ? `${d.title}: ${n.years ? n.years + ' year' + (n.years === 1 ? '' : 's') + '. ' : ''}What do you remember about that day?`
    : d.kind === 'first' ? `${d.title}. Tell the story of that first time.`
    : `${d.title}. What do you want to remember about it?`;
  return `#/write/new?prompt=${encodeURIComponent(q)}${d.personId ? '&person=' + d.personId : ''}`;
}

// ---------- the Dates to remember screen ----------
function renderDates() {
  const list = allDates().map(d => ({ d, n: nextOf(d) })).sort((a, b) => (a.n.days < 0) - (b.n.days < 0) || a.n.days - b.n.days);
  $app.innerHTML = `<main class="screen">
    ${header('Dates to remember', { back: 'Journal' })}
    <p class="muted" style="margin-top:6px">Birthdays, anniversaries and firsts. ${S.nudgesOn ? 'dear; gives you a gentle nudge on Home when one comes round.' : 'Nudges are off. You can turn them on in Settings.'}</p>
    <div class="row" style="margin:12px 0"><button class="btn" id="addd">${icon('plus', 18)} Add a date</button><button class="btn ghost" id="palerts">Phone alerts</button></div>
    ${S.myBirthday ? '' : '<button class="link small" data-go="#/settings" style="margin:-4px 0 8px">Add your own birthday in Settings</button>'}
    ${list.length ? list.map(({ d, n }) => `<div class="drow"><button class="dmain" ${d.own ? `data-ed="${d.id}"` : d.me ? 'data-go="#/settings"' : `data-go="#/person/${d.personId}"`}><span class="dday"><span>${n.on.getDate()}</span><span>${MONTHS[n.on.getMonth()].slice(0, 3)}</span></span>
      <span style="flex:1;min-width:0"><span style="display:block">${esc(d.title)}</span><span class="small muted">${dateLine(d, n)}${d.own ? '' : d.me ? ' · from Settings' : ' · from People'}</span></span></button>
      <button class="link small" data-go="${writeLinkFor(d, n)}">Write</button></div>`).join('')
    : `<div class="empty">${beaver('read')}<span class="serif">No dates yet.</span>Add a birthday in People, or a date here, like the day you met or a first step.</div>`}
    <p class="lbl">Times of year</p><p class="small muted" style="margin:-4px 0 8px">These come with their own question when the time comes round.</p>
    ${SEASONAL.map(s => `<p class="small" style="margin:4px 0"><b>${esc(s.t)}</b> <span class="muted">· ${esc(s.q)}</span></p>`).join('')}
  </main>${tabs('journal')}`;
  $app.querySelector('#addd').onclick = () => dateSheet();
  $app.querySelector('#palerts').onclick = () => alertsSheet();
  $app.querySelector('main').addEventListener('click', (e) => { const b = e.target.closest('[data-ed]'); if (b) dateSheet(S.dates.find(x => x.id === b.dataset.ed)); });
}
function dateSheet(d) {
  let kind = d ? d.kind : 'anniversary', pid = d ? d.personId || '' : '';
  sheet(`<h2>${H(d ? 'Edit date' : 'A date to remember')}</h2>
    <label class="field"><span>What is it?</span><input id="dt" maxlength="80" value="${esc(d ? d.title : '')}" placeholder="e.g. The day we met, Freddie’s first steps"></label>
    <label class="field"><span>Date</span><input id="dd" type="date" value="${esc(d ? d.date : '')}"></label>
    <div class="chips" id="dk">${DATE_KINDS.map(([k, l]) => `<button class="chip" data-k="${k}" aria-pressed="${k === kind}">${l}</button>`).join('')}</div>
    <label class="row" style="min-height:44px;gap:10px;margin-top:8px"><input type="checkbox" id="dy" ${!d || d.yearly ? 'checked' : ''} style="flex:none;width:22px;height:22px"><span>Remind me every year</span></label>
    ${S.people.length ? `<p class="small muted" style="margin:10px 0 6px">Who is it about? (optional)</p><div class="chips scrollx" id="dp"><button class="chip" data-p="" aria-pressed="${!pid}">No one</button>${S.people.map(p => `<button class="chip" data-p="${p.id}" aria-pressed="${p.id === pid}">${esc(p.name)}</button>`).join('')}</div>` : ''}
    <div class="row" style="margin-top:16px"><button class="btn ghost" data-x>Cancel</button><button class="btn" data-ok>Save</button></div>
    ${d ? '<button class="link" data-del style="margin-top:12px;color:#8A3B2E">Remove this date</button>' : ''}`, (el, close) => {
    const pick = (id, attr, set) => { const box = el.querySelector(id); box && (box.onclick = (e) => { const c = e.target.closest(`[${attr}]`); if (!c) return; set(c.getAttribute(attr)); box.querySelectorAll('.chip').forEach(x => x.setAttribute('aria-pressed', x === c)); }); };
    pick('#dk', 'data-k', v => kind = v); pick('#dp', 'data-p', v => pid = v);
    el.querySelector('[data-x]').onclick = close;
    el.querySelector('[data-ok]').onclick = async () => {
      const title = el.querySelector('#dt').value.trim(), date = el.querySelector('#dd').value;
      if (!title || !date) { toast('Add what it is and the date.'); return; }
      const rec = d || { id: uid(), createdAt: new Date().toISOString() };
      Object.assign(rec, { title, date, kind, personId: pid || null, yearly: el.querySelector('#dy').checked });
      S.dates = d ? S.dates.map(x => x.id === d.id ? rec : x) : [...(S.dates || []), rec];
      await DB.setMeta('dates', S.dates); close(); toast('Saved'); renderDates();
    };
    const del = el.querySelector('[data-del]');
    del && (del.onclick = async () => { S.dates = S.dates.filter(x => x.id !== d.id); await DB.setMeta('dates', S.dates); close(); renderDates(); });
  });
}

// ---------- gentle nudges on Home ----------
function nudgesHtml() {
  if (!S.nudgesOn) return '';
  const t = today();
  if (S.nudgeHidden === t) return '';
  const out = [];
  const soon = allDates().map(d => ({ d, n: nextOf(d) })).filter(x => x.n.days >= 0 && x.n.days <= 7 && !(x.d.kind === 'birthday' && !x.d.me && x.n.days === 0)) // today's birthdays already have their own card
    .sort((a, b) => a.n.days - b.n.days).slice(0, 3);
  for (const { d, n } of soon) out.push(`<button class="nudge" data-go="${writeLinkFor(d, n)}"><span style="flex:1"><span class="nd">${n.days === 0 ? 'Today' : n.days === 1 ? 'Tomorrow' : 'In ' + n.days + ' days'}</span><span style="display:block">${esc(d.title)}${d.yearly && n.years > 0 ? (d.kind === 'birthday' ? ` · ${d.me ? 'you turn' : 'turns'} ${n.years}` : ` · ${n.years} year${n.years === 1 ? '' : 's'}`) : ''}</span><span class="small muted">Write a few lines about it</span></span><span aria-hidden="true">→</span></button>`);
  const s = seasonNow();
  if (s) out.push(`<button class="nudge" data-go="#/write/new?prompt=${encodeURIComponent(s.q)}"><span style="flex:1"><span class="nd">This time of year</span><span style="display:block">${esc(s.t)}</span><span class="small muted">${esc(s.q)}</span></span><span aria-hidden="true">→</span></button>`);
  const last = S.entries[0] ? S.entries[0].date : null;
  const gap = last ? Math.round((parseYmd(t) - parseYmd(last)) / 86400000) : null;
  const sunday = new Date().getDay() === 0;
  if ((gap !== null && gap >= 3) || sunday) {
    const q = REFLECT[Math.floor(Date.now() / 86400000) % REFLECT.length];
    out.push(`<button class="nudge" data-go="#/write/new?prompt=${encodeURIComponent(q)}"><span style="flex:1"><span class="nd">${sunday ? 'Sunday' : gap + ' days'}</span><span style="display:block">${sunday ? 'Look back on your week' : 'A quiet minute to reflect?'}</span><span class="small muted">${esc(q)}</span></span><span aria-hidden="true">→</span></button>`);
  }
  if (!out.length) return '';
  return `<div class="nudges"><div class="row" style="margin:18px 0 6px"><p class="lbl" style="margin:0;flex:1">A gentle nudge</p><button class="link small" id="nhide" style="font-size:12px;min-height:32px">Not today</button></div>${out[0]}</div>`; // one nudge at a time keeps Home calm
}
function bindNudges(root) {
  const h = root.querySelector('#nhide');
  h && (h.onclick = async () => { S.nudgeHidden = today(); await DB.setMeta('nudgeHidden', S.nudgeHidden); const n = root.querySelector('.nudges'); n && n.remove(); toast('No nudges today. Turn them off for good in Settings.'); });
}

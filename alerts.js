// dear; — real phone alerts, without a server.
// A web app can't ring the phone on its own when it is closed, but the phone's own Calendar can.
// So we make a calendar file: dates to remember as yearly events, and a weekly "time to write" reminder,
// each with an alert. The person adds it to their Calendar once, and the phone does the rest.
// Nothing is sent anywhere: the file is made on this phone.
'use strict';

const ALERT_DAYS = [['MO', 'Monday'], ['TU', 'Tuesday'], ['WE', 'Wednesday'], ['TH', 'Thursday'], ['FR', 'Friday'], ['SA', 'Saturday'], ['SU', 'Sunday']];
const APP_URL = location.origin + location.pathname;

const icsText = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
// Lines over 75 bytes are folded, as the calendar format asks.
function icsFold(line) {
  const out = []; let cur = '', bytes = 0;
  for (const ch of line) {
    const b = new TextEncoder().encode(ch).length;
    if (bytes + b > 73) { out.push(cur); cur = ' '; bytes = 1; }
    cur += ch; bytes += b;
  }
  out.push(cur); return out.join('\r\n');
}
const icsDay = (s) => s.replace(/-/g, '');
const icsStamp = () => new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');

// opts: { dates: bool, before: bool (also the day before), names: bool, weekly: bool, day: 'SU', time: '20:00' }
function buildIcs(opts) {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//dear;//reminders//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:dear;'];
  const alarm = (trigger, text) => ['BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:' + trigger, 'DESCRIPTION:' + icsText(text), 'END:VALARM'];
  let n = 0;
  if (opts.dates) {
    const t = today();
    for (const d of allDates()) {
      if (!d.date || !/^\d{4}-\d{2}-\d{2}$/.test(d.date)) continue;
      if (!d.yearly && d.date < t) continue; // a one-off date that has passed
      const p = d.personId ? personById(d.personId) : null;
      const title = !opts.names ? 'A date to remember' : d.kind === 'birthday' && p && p.deathYear ? `Remembering ${p.name}’s birthday` : d.title;
      const end = new Date(parseYmd(d.date).getTime() + 86400000);
      const endS = `${end.getFullYear()}${String(end.getMonth() + 1).padStart(2, '0')}${String(end.getDate()).padStart(2, '0')}`;
      L.push('BEGIN:VEVENT', 'UID:dear-' + d.id + '@dear.app', 'DTSTAMP:' + icsStamp(), 'DTSTART;VALUE=DATE:' + icsDay(d.date), 'DTEND;VALUE=DATE:' + endS,
        'SUMMARY:' + icsText(title + ' · dear;'), 'DESCRIPTION:' + icsText('Open dear; and write a few lines about it.\n' + APP_URL + '#/dates'), 'URL:' + APP_URL + '#/dates', 'TRANSP:TRANSPARENT');
      if (d.yearly) L.push('RRULE:FREQ=YEARLY');
      L.push(...alarm('PT9H', title)); // 9 in the morning on the day
      if (opts.before) L.push(...alarm('-PT15H', 'Tomorrow: ' + title)); // 9 in the morning the day before
      L.push('END:VEVENT'); n++;
    }
  }
  if (opts.weekly) {
    // The next chosen weekday, at the chosen time, in the phone's own time zone (a "floating" time).
    const want = ALERT_DAYS.findIndex(x => x[0] === opts.day); // 0 = Monday
    const d0 = parseYmd(today()); const diff = (want - ((d0.getDay() + 6) % 7) + 7) % 7;
    const first = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + diff);
    const [hh, mm] = (opts.time || '20:00').split(':');
    const ds = `${first.getFullYear()}${String(first.getMonth() + 1).padStart(2, '0')}${String(first.getDate()).padStart(2, '0')}T${hh}${mm}00`;
    const endM = (+hh * 60 + +mm + 15), de = ds.slice(0, 9) + String(Math.floor(endM / 60) % 24).padStart(2, '0') + String(endM % 60).padStart(2, '0') + '00';
    L.push('BEGIN:VEVENT', 'UID:dear-weekly@dear.app', 'DTSTAMP:' + icsStamp(), 'DTSTART:' + ds, 'DTEND:' + de, 'RRULE:FREQ=WEEKLY;BYDAY=' + opts.day,
      'SUMMARY:' + icsText('dear; a few minutes to write'), 'DESCRIPTION:' + icsText('What happened this week that you want to keep?\n' + APP_URL), 'URL:' + APP_URL, 'TRANSP:TRANSPARENT',
      ...alarm('PT0M', 'A few minutes to write in dear;'), 'END:VEVENT');
    n++;
  }
  L.push('END:VCALENDAR');
  return { text: L.map(icsFold).join('\r\n') + '\r\n', n };
}

async function alertsSheet() {
  const saved = await DB.getMeta('alertOpts', null);
  const o = { dates: true, before: false, names: true, weekly: true, day: 'SU', time: '20:00', ...(saved || {}) };
  const nDates = allDates().length;
  sheet(`<h2>${H('Alerts on your phone')}</h2>
    <p class="small muted" style="margin:4px 0 12px">dear; adds them to your phone’s Calendar, so they ring even when dear; is closed. You can change or delete them in Calendar any time.</p>
    <label class="list-row"><span>Dates to remember<br><span class="small muted">${nDates ? `${nDates} date${nDates === 1 ? '' : 's'}, at 9 in the morning on the day` : 'You haven’t added any yet'}</span></span><input type="checkbox" id="ad" ${o.dates ? 'checked' : ''} style="width:24px;height:24px;flex:none"></label>
    <label class="list-row"><span>Also the day before</span><input type="checkbox" id="ab" ${o.before ? 'checked' : ''} style="width:24px;height:24px;flex:none"></label>
    <label class="list-row"><span>Show names in Calendar<br><span class="small muted">Off: they say “A date to remember”, for a shared or work calendar</span></span><input type="checkbox" id="an" ${o.names ? 'checked' : ''} style="width:24px;height:24px;flex:none"></label>
    <label class="list-row"><span>A weekly reminder to write</span><input type="checkbox" id="aw" ${o.weekly ? 'checked' : ''} style="width:24px;height:24px;flex:none"></label>
    <div class="row" id="awrap" style="gap:10px;margin-top:8px" ${o.weekly ? '' : 'hidden'}><label class="field" style="flex:1.4"><span>Day</span><select id="aday">${ALERT_DAYS.map(([k, l]) => `<option value="${k}" ${k === o.day ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="field" style="flex:1"><span>Time</span><input id="atime" type="time" value="${esc(o.time)}"></label></div>
    <button class="btn block" data-ok style="margin-top:14px">Add to my Calendar</button>
    <p class="small muted" style="margin:10px 0 0">${isIOS() ? 'Your iPhone will ask to add them: tap “Add All”. ' : 'Choose your Calendar app when asked. '}If you change dates later, come back here and add them again, then delete the old ones in Calendar.</p>
    <button class="link small" data-share style="margin-top:6px;min-height:36px">Nothing happened? Save the file instead</button>`, (el, close) => {
    el.querySelector('#aw').onchange = (e) => { el.querySelector('#awrap').hidden = !e.target.checked; };
    const read = () => ({ dates: el.querySelector('#ad').checked, before: el.querySelector('#ab').checked, names: el.querySelector('#an').checked, weekly: el.querySelector('#aw').checked, day: el.querySelector('#aday').value, time: el.querySelector('#atime').value || '20:00' });
    const make = async () => {
      const opts = read();
      const { text, n } = buildIcs(opts);
      if (!n) { toast('Nothing to add yet. Turn on dates or the weekly reminder.'); return null; }
      await DB.setMeta('alertOpts', { ...opts, addedAt: new Date().toISOString() });
      return new Blob([text], { type: 'text/calendar' });
    };
    el.querySelector('[data-ok]').onclick = async () => {
      const blob = await make(); if (!blob) return;
      // Opening a calendar file makes the phone offer to add the events (iPhone: "Add All").
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.target = '_blank'; a.rel = 'noopener';
      if (!isIOS()) a.download = 'dear-reminders.ics';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 120000);
      toast('Opening Calendar…');
    };
    el.querySelector('[data-share]').onclick = async () => {
      const blob = await make(); if (!blob) return;
      await shareOrDownload(blob, 'dear-reminders.ics');
      toast('Saved. Open the file and choose Calendar.');
    };
  });
}

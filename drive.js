// dear; — automatic second copy in the person's own Google Drive.
// The copy is the normal export, locked with a backup code (lock.js), so Google can't read it.
// It lives in Drive's hidden app folder (drive.appdata): only dear; can see it, not other apps or us.
// Two files take turns (A and B), so a failed upload never leaves you without a good copy.
// A web app can't run in the background, so copies are made while dear; is open: shortly after
// you write, and when you leave the app. Google's sign-in lasts about an hour; after that a
// one-tap "Back up now" card on Home asks Google again.
'use strict';

// Made in Google Cloud Console (OAuth client, Web application, origin https://misssan89-coder.github.io).
// Not a secret: it only names the app to Google.
const GDRIVE_CLIENT_ID = '418267430072-mtfqclbje2op5a10bd08tthdbgmg7v49.apps.googleusercontent.com';
const GDRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const GD_FILES = ['dear-backup-a.zip', 'dear-backup-b.zip'];

const Drive = {
  token: null, tokenExp: 0, timer: null, busy: false,
  ready: () => !!GDRIVE_CLIENT_ID,
  hasToken() { return this.token && Date.now() < this.tokenExp - 60000; },

  loadGis() {
    if (window.google && google.accounts && google.accounts.oauth2) return Promise.resolve();
    return new Promise((res, rej) => {
      const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
      s.onload = () => res(); s.onerror = () => rej(new Error('Couldn’t reach Google. Check your connection.'));
      document.head.appendChild(s);
    });
  },
  // Must be called straight from a tap, or the phone blocks Google's sign-in window.
  async signIn(prompt) {
    await this.loadGis();
    return new Promise((res, rej) => {
      const tc = google.accounts.oauth2.initTokenClient({
        client_id: GDRIVE_CLIENT_ID, scope: GDRIVE_SCOPE,
        callback: (r) => {
          if (r.error) return rej(new Error('Google sign-in was cancelled.'));
          this.token = r.access_token; this.tokenExp = Date.now() + (r.expires_in || 3600) * 1000; res();
        },
        error_callback: () => rej(new Error('Google sign-in was cancelled.')),
      });
      tc.requestAccessToken({ prompt: prompt == null ? '' : prompt });
    });
  },
  async api(url, opts = {}) {
    let r;
    try { r = await fetch(url, { ...opts, headers: { Authorization: 'Bearer ' + this.token, ...(opts.headers || {}) } }); }
    catch (_) { throw new Error('Couldn’t reach Google Drive. Check your connection and try again. Your memories are safe on this phone.'); }
    if (r.status === 401) { this.token = null; throw new Error('Google sign-in has run out. Tap Back up now.'); }
    if (!r.ok) throw new Error('Google Drive said no (' + r.status + ').');
    return r;
  },
  async list() {
    const q = encodeURIComponent("trashed = false");
    const r = await this.api(`https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id,name,modifiedTime,size)&pageSize=20`);
    return (await r.json()).files.filter(f => GD_FILES.includes(f.name));
  },
  async upload(blob) {
    const files = await this.list();
    // Overwrite the older of the two, so the newer one stays safe until this upload finishes.
    const byName = Object.fromEntries(files.map(f => [f.name, f]));
    const name = GD_FILES.slice().sort((a, b) => ((byName[a] || {}).modifiedTime || '').localeCompare((byName[b] || {}).modifiedTime || ''))[0];
    const old = byName[name];
    const meta = old ? {} : { name, parents: ['appDataFolder'] };
    const start = await this.api(old ? `https://www.googleapis.com/upload/drive/v3/files/${old.id}?uploadType=resumable` : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable', {
      method: old ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': 'application/zip' }, body: JSON.stringify(meta),
    });
    const loc = start.headers.get('Location'); if (!loc) throw new Error('Google Drive didn’t accept the upload.');
    let put;
    try { put = await fetch(loc, { method: 'PUT', headers: { 'Content-Type': 'application/zip' }, body: blob }); }
    catch (_) { throw new Error('The connection dropped before the copy finished. Your last good copy in Google Drive is untouched. Try again when you have signal.'); }
    if (!put.ok) throw new Error('The copy to Google Drive didn’t finish (' + put.status + '). Your last good copy there is untouched. Try again in a minute.');
  },
  async latest() {
    const files = (await this.list()).sort((a, b) => b.modifiedTime.localeCompare(a.modifiedTime));
    return files[0] || null;
  },
  async download(f) { return (await this.api(`https://www.googleapis.com/drive/v3/files/${f.id}?alt=media`)).blob(); },

  async backupNow(fromTap) {
    if (!this.ready() || this.busy) return false;
    const code = await DB.getMeta('driveCode', null); if (!code) return false;
    if (!this.hasToken()) { if (!fromTap) { this.needsTap = true; return false; } await this.signIn(''); }
    this.busy = true;
    try {
      const { blob } = await buildExport();
      const locked = await lockZip(blob, code, 'dear; automatic backup.\n\nThis file is locked. To open it, install dear; and choose\nSettings → Google Drive backup → Restore, then type your backup code.\n');
      try { await this.upload(locked); }
      catch (err) {
        // Google's sign-in ran out mid-way: on a tap, ask Google again once and retry.
        if (!fromTap || this.token) throw err;
        await this.signIn(''); await this.upload(locked);
      }
      const now = new Date().toISOString(); await DB.setMeta('driveLast', now); S.driveLast = now; this.needsTap = false; S.driveDirty = false;
      return true;
    } finally { this.busy = false; }
  },
  // After writing: wait a little, then copy if Google is still signed in. Otherwise Home offers a tap.
  soon() {
    if (!S.driveOn) return;
    S.driveDirty = true;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.backupNow(false).catch(() => { this.needsTap = true; }), 20000);
  },
};

// Home card: shown when there are new memories since the last copy and Google needs a tap.
function driveCardHtml() {
  if (!S.driveOn || !Drive.ready()) return '';
  const old = !S.driveLast || (Date.now() - new Date(S.driveLast)) > 86400000;
  if (!(old || (S.driveDirty && !Drive.hasToken()))) return '';
  return `<div class="note" id="drivecard" style="margin-bottom:14px;display:flex;gap:10px;align-items:center"><span style="flex:1"><b>Back up to Google Drive</b><br><span class="small">Last copy: ${S.driveLast ? fmtShort(S.driveLast.slice(0, 10)) : 'never'}</span></span><button class="btn" id="drivego" style="flex:none;min-height:40px;padding:0 16px">Back up now</button></div>`;
}
function bindDriveCard(root) {
  const b = root.querySelector('#drivego'); if (!b) return;
  b.onclick = async () => {
    b.disabled = true; b.textContent = 'Backing up…';
    try { await Drive.backupNow(true); toast('Copied to your Google Drive'); root.querySelector('#drivecard')?.remove(); }
    catch (err) { toast(err.message); b.disabled = false; b.textContent = 'Back up now'; }
  };
}

// Settings section.
function driveSettingsHtml() {
  if (!Drive.ready()) return `<div class="note">Google Drive backup is coming soon.</div>`;
  return S.driveOn
    ? `<div class="card"><div class="list-row"><span>Google Drive backup</span><span class="muted">On</span></div>
        <div class="list-row"><span>Last copy</span><span class="muted">${S.driveLast ? new Date(S.driveLast).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Not yet'}</span></div>
        <button class="btn block" id="drvnow" style="margin-top:12px">Back up now</button>
        <div class="row" style="margin-top:8px"><button class="btn ghost" id="drvcode">Show code</button><button class="btn ghost" id="drvoff">Turn off</button></div></div>`
    : `<p class="small muted" style="margin:0 0 8px">Keep a second, locked copy in your own Google Drive, made automatically after you write. It goes in a hidden dear; folder that only dear; can open, and it’s locked with a code that only you have.</p>
       <button class="btn block" id="drvon">Back up to Google Drive</button>
       <button class="btn ghost block" id="drvres" style="margin-top:8px">Bring back memories from Google Drive</button>`;
}
function bindDriveSettings(root, rerender) {
  const q = (s) => root.querySelector(s);
  const showCode = (code, first) => sheet(`<h2>${H('Your backup code')}</h2>
      <p class="muted">${first ? 'Write this down and keep it somewhere safe, away from this phone. You’ll need it to bring your memories back on a new phone.' : 'You’ll need this to bring your memories back on a new phone.'}</p>
      <p class="serif" style="font-size:30px;letter-spacing:3px;text-align:center;margin:18px 0">${code}</p>
      <p class="small muted">Without it, nobody can open the copy in Google Drive: not Google, not dear;, and not you.</p>
      <button class="btn block" data-x>I’ve written it down</button>`, (el, close) => { el.querySelector('[data-x]').onclick = close; });
  q('#drvon') && (q('#drvon').onclick = async () => {
    try {
      await Drive.signIn('consent');
      let code = await DB.getMeta('driveCode', null);
      if (!code) {
        // A copy from another phone is already there: bring it back first, so both phones share one code.
        const there = await Drive.latest();
        if (there && await confirmSheet('There’s already a dear; backup here', 'This Google account already has memories from dear;. Bring them back to this phone first? You’ll need the backup code.', 'Bring them back')) { await restoreFromDrive(true); rerender(); return; }
        code = makeLockCode();
      }
      await DB.setMeta('driveCode', code); await DB.setMeta('driveOn', true); S.driveOn = true;
      toast('Backing up…');
      let failed = null;
      try { await Drive.backupNow(true); } catch (err) { failed = err; }
      rerender(); showCode(code, true);
      toast(failed ? failed.message + ' Backup is on, and dear; will try again after you next write.' : 'Copied to your Google Drive');
    } catch (err) { toast(err.message); }
  });
  q('#drvres') && (q('#drvres').onclick = () => restoreFromDrive());
  q('#drvnow') && (q('#drvnow').onclick = async () => {
    const b = q('#drvnow'); b.disabled = true; b.textContent = 'Backing up…';
    try { await Drive.backupNow(true); toast('Copied to your Google Drive'); rerender(); }
    catch (err) { toast(err.message); b.disabled = false; b.textContent = 'Back up now'; }
  });
  q('#drvcode') && (q('#drvcode').onclick = async () => showCode(await DB.getMeta('driveCode', ''), false));
  q('#drvoff') && (q('#drvoff').onclick = async () => {
    if (!(await confirmSheet('Turn off Google Drive backup?', 'New memories won’t be copied any more. The copy already in your Google Drive stays there.', 'Turn off'))) return;
    await DB.setMeta('driveOn', false); S.driveOn = false; rerender();
  });
}
// New phone: fetch the newest copy from Drive and restore it (asks for the backup code).
async function restoreFromDrive(signedIn) {
  try {
    if (!signedIn || !Drive.hasToken()) await Drive.signIn('consent');
    const f = await Drive.latest();
    if (!f) { toast('There’s no dear; backup in this Google account.'); return; }
    toast('Downloading your backup…');
    const blob = await Drive.download(f);
    window.lastUnlockCode = null;
    if (await restoreFrom(blob) && window.lastUnlockCode) {
      // Carry on backing up from this phone with the same code.
      await DB.setMeta('driveCode', window.lastUnlockCode); await DB.setMeta('driveOn', true); S.driveOn = true;
    }
  } catch (err) { toast(err.message); }
}

// Leaving the app: make the copy now if there's something new and Google is still signed in.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && S.driveOn && S.driveDirty && Drive.hasToken()) { clearTimeout(Drive.timer); Drive.backupNow(false).catch(() => {}); }
});

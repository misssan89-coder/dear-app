# dear;

A private family journal. This is the trial web app: it runs in the phone's browser, can be added to the Home Screen, and saves everything on the phone only (IndexedDB), encrypted with a passphrase only the owner knows. Nothing is sent to a server.

- `index.html`, `styles.css`, `app.js`: the app
- `vault.js`: the lock. AES-GCM 256 via Web Crypto; the data key is wrapped by a passphrase (PBKDF2-SHA256, 600,000 rounds) and by a 24-character recovery code. Locks after 5 minutes in the background.
- `db.js`: on-device storage. Entries, books, people, photos and voice notes are encrypted before they are saved; only record ids (and which entry a photo belongs to) stay readable.
- `zip.js`: export and restore. The usual backup is a locked .zip (opens in dear; with the passphrase or recovery code from when it was made). A readable copy (plain text and original photos) is a separate, clearly marked option.
- `sw.js`: offline support

Fonts (Inter, Instrument Serif) are bundled under the SIL Open Font License, so the app never calls Google.

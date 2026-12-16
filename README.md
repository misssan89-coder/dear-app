# dear;

A private family journal. This is the trial web app: it runs in the phone's browser, can be added to the Home Screen, and saves everything on the phone only (IndexedDB). Nothing is sent to a server.

- `index.html`, `styles.css`, `app.js`: the app
- `db.js`: on-device storage
- `zip.js`: export and restore (.zip with plain-text entries and original photos and recordings)
- `sw.js`: offline support

Fonts (Inter, Instrument Serif) are bundled under the SIL Open Font License, so the app never calls Google.

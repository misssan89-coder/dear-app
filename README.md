# dear;

A private family journal. This is the trial web app: it runs in the phone's browser, can be added to the Home Screen, and saves everything on the phone only (IndexedDB). Nothing is sent to a server.

- `index.html`, `styles.css`, `app.js`: the app
- `tree.js`: the family tree board (drag, pinch and zoom)
- `gather.js`: putting memories you've written, and people, into books as chapters
- `photos.js`: the photo album, full-size viewer and deleting photos
- `voice.js`: voice notes by who is speaking, and the voice note library
- `db.js`: on-device storage
- `zip.js`: export and restore (.zip with plain-text entries and original photos and recordings)
- `sw.js`: offline support

Fonts (Inter, Instrument Serif) are bundled under the SIL Open Font License, so the app never calls Google.

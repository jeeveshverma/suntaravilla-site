# suntaravilla.com (published copy)

The public pages of Suntara Boutique Villa & Café. They are drawn by the booking system at
https://suntara.nongkhiawlaos.com (code: `jeeveshverma/suntara-villa`, branch `render`); this
repository only copies them and publishes the copy on GitHub Pages as https://suntaravilla.com.

- `snapshot.mjs` copies every public page and file into `site/`.
- `.github/workflows/publish.yml` runs it every 10 minutes and publishes when something changed.
  Run it by hand (Actions > Publish suntaravilla.com > Run workflow) to publish at once.
- Nothing is edited here: change the website in the dashboard, or the code in `suntara-villa`.
- The booking form on the copy sends to the booking system (`/api/rooms`, `/api/book`).

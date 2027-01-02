# Caleb's Gallery

Portfolio and private client galleries for Michael, photographer in El Salvador.
A dark, editorial "darkroom" site: strictly black and white, with red only on the
client access key.

- **Public site**: hero slideshow, selected work, About, contact. Spanish at `/`, English at `/en`.
- **Client area**: a 6-character code opens a private gallery. The cover develops out of
  black, then a camera flash leads into the gallery: chapters, a full-screen viewer
  (whole photos, pinch/double-tap/scroll zoom, swipe, Back closes it), favourites, picking
  photos to download, and downloads of the untouched originals (single files or ZIPs in
  ~2 GB parts).
- **Studio** (`/studio`, English): albums from Drive folders, codes, expiry, activity,
  photography categories, and editing the main page in both languages.
- **Gallery name and icon**: beside its colours, each album chooses the animation that fills its header when it
  opens (ring, crown, butterflies, comet...), drawn with WebGL, and its own icon or initials for the
  browser tab and the shortcut on a phone.
- **Gallery colours**: each album has its own palette, from presets or any four colours, set when
  it is created and changed any time from its page; palettes can be saved to use again.
- **Services and quotes** (`/studio/services`, `/studio/quotes`): the services catalog with
  public prices (USD, without IVA), a private cost basis (value of the hour, editing time per
  photo) that turns each package into hours of work, reusable "why" notes, and a quote builder.
  Each quote gets a private link (`/quote/…`, `/en/quote/…`) that itemizes every line, what
  it includes and the hours behind it, never the hourly rate. Sent by WhatsApp, or by email from the Studio with its PDF (docs/email-setup.md), valid 15
  days, 25% deposit to hold the date, Accept button, PDF to download from the Studio. Prices also show on the main
  page, with a terms page at `/terms` (`/en/terms`). Travel has one fixed fare per
  municipality (`/studio/services/travel`), added to quotes and not shown on the site.

Photos stay in Michael's Google Drive. The site makes web previews once, and pulls
originals from Drive only when someone downloads.

## Running it locally

```bash
npm install
npm run seed      # builds a mock Drive in .data/mock-drive from the sample images
npm run dev       # http://localhost:3000
```

With no settings at all the app uses an embedded Postgres (PGlite, in `.data/db`) and
the mock Drive. Open `http://localhost:3000/studio`, choose **Enter the Studio**
(development sign-in), create an album from one of the sample folders with any code,
then open `http://localhost:3000/access` and type that code.

### One content for `npm run dev` and Docker

On a computer that also runs the site in Docker, both can share texts, albums and photos.
Create `deploy/compose.override.yaml` (git ignores it; never put it on the server):

```yaml
services:
  app:
    ports:
      - "[::1]:3000:3000"
    volumes:
      - ../.data/storage:/data/storage
  db:
    ports:
      - "127.0.0.1:5433:5432"
```

Then set `DOCKER_DB_PORT=5433` in `.env.local` and run `docker compose up -d` in `deploy/`.
Docker has to be running for `npm run dev` to open. Only one site shows at a time, at both
`http://localhost:3000` and `http://127.0.0.1:3000`: `npm run dev` closes the Docker site first, and
`docker compose up -d --build` brings it back on both addresses.

Other commands: `npm test` (unit tests), `npm run lint` (type check), `npm run build`.

## Running it on a server

The site ships as a Docker image with Postgres, set up in `deploy/`:

- [docs/deploy.md](docs/deploy.md): install, HTTPS, updates and backups.
- [docs/google-setup.md](docs/google-setup.md): the service account key, the photo library folder
  and the Studio sign-in, step by step.

## Settings

What can change once the site is running (address, Google Drive, sign-in, email) can be changed
in **Studio > Settings** and **Email**. What is saved there is encrypted in the database and goes
over `deploy/.env`, without a restart; each change is tried before it is saved. `APP_SECRET`, the database
and the storage folders stay in the file only. `STUDIO_SETTINGS=off` in the file ignores what
was saved in Settings, as a way back in.

`deploy/.env` is the one settings file: copy `deploy/.env.example` to it and fill it in.
Docker passes it to the server, and `npm run dev` reads it too, along with the Drive key in
`deploy/secrets/drive-key.json`. For settings that only apply to your own computer (local
storage folders, mock Drive), use `.env.local` (see `.env.example`); anything set there wins. In production these are required:

| Variable | What it is |
| --- | --- |
| `APP_SECRET` | 32+ random characters. Signs sessions and preview links, hashes and encrypts codes. Never change it after launch (all codes and links would stop working). |
| `SITE_URL` | The public address, e.g. `https://michaelsgallery.com` |
| `DATABASE_URL` | Postgres. Set by Docker Compose; migrations in `drizzle/` run automatically on start. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `ADMIN_EMAILS` | Google sign-in for the Studio, limited to the listed accounts |
| `DRIVE_MODE=google`, `DRIVE_ROOT_FOLDER_ID`, `GOOGLE_SERVICE_ACCOUNT_FILE` | Real Google Drive access (the key file is mounted as a Docker secret) |

`DRIVE_ROOT_FOLDER_ID` points at the photo library (e.g. "Photo Repository"). In the
Studio you browse down it (year, month, event) and pick any folder as an album.
Subfolders of that folder become chapters; start their names with a number to set the
order (`01 Preparativos`, `02 Ceremonia`); the number is hidden on the site.

## How it works

```
src/
  app/[locale]/        public site, /access (/en/access), /gallery/<album id> (/en/gallery/...)
  app/expressive/       the same pages in the second interface, Material 3 Expressive (src/proxy.ts picks one)
  app/studio/          Studio pages and server actions
  app/api/             previews (signed URLs), originals, ZIP streaming, favourites, auth
  lib/albums.ts        create, publish job (previews), sync from Drive, codes, lifecycle
  lib/drive/           Drive interface: google.ts (service account) and mock.ts (disk)
  lib/storage/         preview store (local disk now; S3/R2 slot for hosting)
  lib/zip.ts           streaming ZIP writer (stored, no recompression)
  lib/session.ts       one signed session cookie per open gallery + signed preview URLs
  messages/            Spanish and English text
```

**Two interfaces.** The site has two complete interfaces over the same content and addresses: the original
(`DESIGN.md`) and Material 3 Expressive (`DESIGN-M3.md`). Studio → Site → Look changes the whole site from one to
the other, for everyone, and holds the palettes of the second. The original is the one it starts with.
The Studio always uses the second.

**Access codes.** Exactly 6 letters/numbers typed by Michael, case-insensitive. Stored as
an HMAC (lookup and global uniqueness) plus an encrypted copy so the Studio can show
it. Weak codes get a warning. Five failed tries per device or IP in 15 minutes locks
entry, plus a site-wide cap. A working code is swapped for a signed HttpOnly cookie;
every request re-checks that the album is open and the code wasn't changed. Changing
a code or closing a gallery signs out every device. Optional guest code: view and
favourite, no downloads.

**Access links.** Every gallery also has a link, `/access#<album id>.<signature>`, that opens
it as the client without typing the code. The signature is an HMAC of the album and the
version of its link, so nothing is stored and old galleries have one too; what follows `#`
never reaches the server logs. In the album, **Access link** copies it, sends it by WhatsApp,
turns it off or makes a new one: both end the sessions that came in with it, not those of the
code. It ends with the gallery. The emails use it for their button while it is on.

**Publishing.** Creating an album lists the Drive folder, then a background job reads
each original once and stores 2400 px and 640 px WebP previews with all metadata (GPS
included) removed. The job is resumable: *Sync from Drive* adds new photos, drops
deleted ones and redoes edited ones (Drive md5 changed).

**Main-page images.** The photos of the slideshow, the selected work with its series, the services pages and the
portfolio are chosen in the Studio from the library on Drive; only the portrait is uploaded
from the device. The site copies each one once (`src/lib/site-photos.ts`): 640 to 3200 px
wide, AVIF and WebP, plus a tiny blurred placeholder. The original is only read, and moving,
editing or deleting it later does not change the site: to show an edited photo, choose it again. Pages pick the size that fits the screen and the server never resizes on
request. The hero is never taller than a 3:2 frame, so camera-ratio photos keep almost
their full width on wide screens; click a photo in the Studio to set the point that
stays in frame when it is cropped (phones, portrait frames).

**Categories.** Each album has a category (wedding, XV años, newborn, product, street…),
shown to the client in their language. About a hundred come built in, grouped in
`src/lib/categories.ts`; more can be added, renamed or removed under Studio → Categories
(stored in the `categories` table). Ids are saved on albums, so never change a built-in id.
A category can only be removed once no album uses it.

**Downloads.** Originals stream from Drive through the server; the browser never sees a
Drive link or file ID. ZIPs stream as they are built, split into ~2 GB parts, with
chapter folders inside.

## Before launch

- Previews go to local disk (the `gallery-data` Docker volume). Back it up with the
  database (see docs/deploy.md).
- The reverse proxy must allow long requests and not buffer them, for ZIP downloads.
- Set `SITE_URL` to the public address: until then galleries can't be emailed to clients and
  the 7-day reminder waits (docs/email-setup.md).
- Replace the sample images in the Studio's Main page editor with real work and a portrait.

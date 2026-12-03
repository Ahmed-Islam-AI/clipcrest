# How ClipCrest is built

ClipCrest is one Python program (a FastAPI web server in `studio/`) that serves a set of React pages (built from
`frontend/` into `web/dist`). Everything runs on one machine. The only outside services are the ones you choose:
an AI service, the video sites it downloads from, and the sites it posts to.

```mermaid
flowchart LR
    B[Browser: React pages] -- "/api/..., polling /api/sync" --> G[Gate middleware]
    G --> R[FastAPI routes<br>studio/server.py]
    R --> J[Job pipeline<br>studio/jobs.py]
    R --> L[Live recording<br>studio/live.py]
    R --> DB[(SQLite or PostgreSQL<br>studio/db.py)]
    J --> M[yt-dlp, ffmpeg<br>studio/media.py]
    J --> T[Speech to text<br>studio/transcribe.py]
    J --> A[AI service<br>studio/ai.py]
    J --> X[Render<br>studio/render.py]
    L --> T
    L --> A
    J --> F[(Data folder)]
    X --> F
```

## Back end

### The modules

| File | What it does |
|---|---|
| `studio/server.py` | Every web route, and the gate that runs before each request (who is asking, limits, headers) |
| `studio/config.py` | Every setting, read from environment variables, and where the data folder is |
| `studio/ctx.py` | Which user the current code runs for (`ctx.uid()`, `ctx.as_user(...)`), and the change counter (`ctx.bump()`) |
| `studio/ai.py` | The only code that talks to an AI service, and the AI settings saved from the dashboard (`ai.json`) |
| `studio/brain.py` | The prompts: finding clips, live judging, hooks and titles, caption fixes |
| `studio/usage.py` | The record of AI calls and tokens shown on the AI usage page |
| `studio/jobs.py` | The video pipeline and the fair queue |
| `studio/live.py` | Live recording and clipping |
| `studio/transcribe.py`, `studio/asr_worker.py` | Speech to text, here or on a second machine with a graphics card |
| `studio/render.py` | Cutting, layouts and captions (ffmpeg and Pillow) |
| `studio/media.py` | Downloading (yt-dlp), probing, audio |
| `studio/facecam.py`, `studio/games.py`, `studio/quality.py` | Gaming mode: the facecam, the game, ad breaks and static screens |
| `studio/roman.py` | Hindi and Urdu captions in Roman letters |
| `studio/creators.py`, `studio/accounts.py`, `studio/posting.py` | Creators, connected posting accounts, and the post queue |
| `studio/auth.py`, `studio/account.py`, `studio/admin.py` | Sign-in, deleting things, the admin dashboard |
| `studio/db.py` | Database tables (SQLAlchemy core; SQLite or PostgreSQL) |
| `studio/storage.py` | The data folder, and moving it (Settings, Storage) |
| `studio/earn.py` | Earn: paid clipping campaigns, link checks, YouTube view counts, review and payouts |
| `studio/updates.py` | Looks for a newer ClipCrest release in the background |
| `studio/load.py` | Measures how busy the machine is, so the queue does not overload it |

### The gate

`Gate` in `studio/server.py` is a middleware that runs before every request. In order, it:

1. **Blocks cross-site changes.** Every POST, PUT and DELETE must come from ClipCrest's own page. The browser's
   `Sec-Fetch-Site: same-origin` header is trusted first; the Origin compared with the Host is the fallback
   (`_from_here`).
2. **Caps the request size.** Uploads may be as big as `CLIPCREST_MAX_UPLOAD_MB`. Everything else is cut off at
   256 KB, whatever its headers claim.
3. **Finds who is asking.** With sign-in on, from the session cookie. With sign-in off, everyone is the built-in
   owner (`auth.local_user()`), and the request must use ClipCrest's own address (a number, `localhost`, or the host
   in `CLIPCREST_PUBLIC_URL`), so another website cannot reach it through a made-up name (`_own_address`).
4. **Closes what needs sign-in.** Only the addresses in `OPEN` and the public pages in `PAGES` are reachable without
   a user. The admin area answers "not found" to everyone but admins.
5. **Checks uploads before the first byte** is accepted: the email is confirmed, there is a free job slot, and
   there is disk space.
6. **Adds security headers** to every answer: `Content-Security-Policy` (`CSP`), `X-Frame-Options: DENY`,
   `X-Content-Type-Options: nosniff`, a referrer policy, a permissions policy, HSTS on HTTPS, `no-store` on
   `/api/`, and `noindex` on private pages. It also answers "not modified" when the browser's copy is current.
7. **Sets the user for the request** (`ctx`), so every module below knows whose data it touches.

The CSP allows scripts, styles, fonts and connections only from ClipCrest itself, and frames only from the Twitch,
YouTube and Kick players.

### The job pipeline

```mermaid
flowchart LR
    S[Link or upload] --> D[Download<br>yt-dlp]
    D --> AU[Audio<br>ffmpeg]
    AU --> TR[Transcript<br>Parakeet]
    TR --> P{AI key?}
    P -- yes --> AI[AI picks moments,<br>hooks and titles]
    P -- no --> LO[Loudest moments]
    AI --> RE[Render clips<br>ffmpeg + Pillow]
    LO --> RE
    RE --> C[Clips in the data folder]
```

A job is one video (`studio/jobs.py`, `_run_job`). It gets the video, extracts the audio, transcribes it, asks the
AI (or the loudness) for the best moments, and renders each clip with its layout and captions. For long videos it
can listen to the liveliest regions first instead of the whole video.

Jobs wait in a **fair queue** (`_FairQueue`). Each user has their own line and the lines take turns, so someone who
adds ten videos does not make everyone else wait behind all ten. Small tasks, such as re-making one clip, go first.
More than one video runs at a time only while the machine has room (`CLIPCREST_JOB_WORKERS` and `studio/load.py`).

Clips are rendered in a short temporary folder and then moved into place (`render.render_clip`), because ffmpeg's
caption step cannot open paths longer than 260 characters on Windows.

### The clip editor

The editor page (`frontend/src/app/features/editor/`) changes where a clip starts and ends, or makes a new clip, while
the original video plays. Its server side is the "clip editor" section of `studio/jobs.py` and the routes listed in
`docs/FEATURES.md` (section 5).

- **What it plays.** The whole video when it is on disk (uploads, and links under 40 minutes). Otherwise, the clip's
  own piece with 8 seconds on each side. Files a browser cannot play get a small H.264 preview copy, made once in the
  job's `edit/` folder.
- **Going past the piece.** For a long video from a link, "Load this part" (or saving) downloads exactly the
  stretch that is needed. Live recordings can only move within their saved piece.
- **Captions for new ground.** `job["heard"]` records which parts were transcribed. Any part of a clip outside it is
  transcribed with the local model before rendering, and added to `words.json`.
- **New clips.** These get the next unused number (`job["last_clip"]`). When an AI is set up and no text was typed,
  `brain.describe()` writes the hook and title while the clip is made.
- **Following the speaker.** `studio/speakers.py` finds the faces (OpenCV's YuNet, 4 pictures a second), tells the
  voices apart (a voice print of every 1.5 seconds of sound, from a sherpa-onnx voice model, grouped into people) and
  matches each voice to the face whose mouth moves while it is heard. It also finds the camera changes (a jump in a tiny grey copy of every frame). It gives picture positions that
  cut to whoever talks, and the Split screen shots: two boxes in two-person shots, the whole-screen picture in
  close-ups, switching exactly at the camera changes (`render.shot_exprs`). It runs
  by itself the first time a Fill screen or Split screen clip of a wide video is made (`jobs._follow_speakers`), and
  for Follow the speaker in the editor (`jobs.speakers_in`, in the background). Its two models (about 30 MB)
  download into the models folder on first use. Whatever goes wrong, the clip is made centred.

### Live clipping

`studio/live.py` records a live stream into a rolling buffer of short pieces, transcribes as it goes, and reads the
chat. Every few minutes, or sooner when something happens (a jump in chat or loudness), it shows the AI the last few
minutes and lets it pick clips. A creator can be watched so that recording starts by itself when they go live.

### Speech to text

`studio/transcribe.py` turns audio into words with timestamps, using the Parakeet model through sherpa-onnx. The
model (about 480 MB) downloads into `models/` on first start (`studio/fetch_model.py`). It runs on this machine's
processor by default. With `CLIPCREST_ASR_URL` set, pieces go to `studio/asr_worker.py` on a machine with a
graphics card instead, and come back here if that machine cannot be reached.

### AI providers

`studio/ai.py` is the only code that talks to an AI service. Each service is one row in `PROVIDERS`: Gemini,
OpenAI, Grok (xAI), Groq, OpenRouter, Claude (Anthropic), Ollama and a custom OpenAI-compatible address. Every
service is asked for JSON that follows a small schema. A service that speaks the OpenAI chat format needs only a
row; any other needs one function that returns `(parsed JSON, tokens in, tokens out)`.

The settings come from `.env` (`CLIPCREST_AI_*`) or from the dashboard (Settings, AI), which saves them to `ai.json`
in the data folder and wins. Several models can be listed; they are tried in order.

Text from videos (titles, transcripts, chat) is untrusted. It goes into prompts through `brain._safe` and back out
through `brain._text`.

### Storage and the database

`studio/db.py` holds the accounts, sign-in sessions, notifications and the record of AI use. With no
`DATABASE_URL` it is a SQLite file in the data folder (`clipcrest.db`; a `clipkontrast.db` from before the rename is
kept and used). On a server, set `DATABASE_URL` to PostgreSQL.

Videos, clips, creators and jobs are files, kept per user. The data folder looks like this:

```
data/
  clipcrest.db        the database (SQLite)
  ai.json             AI settings saved from the dashboard
  models/             the speech model
  fonts/              caption fonts, copied from studio/fonts
  tmp/                temporary files (cut-short uploads are cleared at start)
  users/<user id>/
    creators/         each creator's settings
    jobs/             each video, its audio, transcript and clips
    accounts/         connected posting accounts
```

The data folder is `data/` inside ClipCrest's folder, or `CLIPCREST_DATA`. It can be moved from Settings, Storage:
the choice is written to `storage.json` and the move happens on the next start (`studio/storage.py`).

### Sign-in modes

- **Off (the default).** Every request belongs to one built-in owner (`auth.local_user()`), who may do everything.
  Right for your own computer. Sign-in pages redirect to `/app`.
- **On (`CLIPCREST_ACCOUNTS=1`).** A normal multi-user site: sign-up, sign-in (email and password, or Google), email
  confirmation, password reset, per-user limits, and an admin dashboard at `/admin`.
- **Earn-only (`CLIPCREST_EARN_ONLY=1`).** A public Earn website where clip-making is off for everyone but admins.

Who is asking always comes from the session (`ctx.uid()`), never from the request body. Background threads set it
themselves with `ctx.as_user(...)`.

## Front end

### Pages

Each page is `frontend/<page>.html` plus `frontend/src/pages/<page>/main.tsx`, built into `web/dist`:

| Address | Page | Built file |
|---|---|---|
| `/`, `/clip-maker` | Landing | `landing.html` |
| `/login`, `/signup` | Sign-in | `auth.html` |
| `/reset` | Password reset | `reset.html` |
| `/privacy`, `/terms`, `/acceptable-use` | Legal | `legal.html` |
| `/app/...` | The app | `index.html` (from `frontend/app.html`) |
| `/admin/...` | Admin dashboard | `admin.html` |
| `/earn` | Earn | `earn.html` |
| `/admin/earn/...` | Earn admin | `earn-admin.html` |

Shared parts live in `frontend/src/components` (`ui/` for the shadcn/ui components, `site/` for the public pages'
header and footer, `brand/` for the logo) and `frontend/src/lib`.

### The app shell

The app (`frontend/src/app`) uses React Router with the base `/app`. The shell (`shell/`) draws the sidebar, the top
bar, the banner and the shared dialogs. Each view (Home, All videos, AI usage, Settings, Creators) lives in its own
folder under `features/`. [frontend/src/app/README.md](../frontend/src/app/README.md) has the routes and the rules for
a view.

### Keeping in sync: `/api/sync`

The app polls `GET /api/sync` (every 1, 2 or 4 seconds, and every 20 seconds in a hidden tab), sending the token it
got last time. When nothing of that user's has changed, the server answers from memory with the same token: no
files read, nothing built. When something changed, it sends the jobs, creators, accounts, AI usage and the unread
count. That is why every change on the server must call `ctx.bump()`: it moves the user's counter, which changes the
token. `frontend/src/app/sync.ts` holds the data in TanStack Query.

### How the pages are served

- `web/dist` is committed, so a person running ClipCrest needs no Node.
- `_web(name)` in `studio/server.py` returns the built page from `web/dist`. If it is missing, the server answers
  with "This page isn't built. Run npm run build in the frontend folder." instead of crashing.
- Scripts, styles and fonts are in `web/dist/static`, served by `/static/{name}`. Their names change when their
  content does, so the browser may keep them for a year.
- `web/brand` (the logo and demo clips) is served at `/brand/`.
- Pages may contain fill-ins such as `{{SITE}}` that the server replaces when it sends them.

While working on the pages, `npm run dev` in `frontend/` starts Vite on port 5173 and passes `/api/` and the other
server addresses on to the Python server. See [frontend/README.md](../frontend/README.md).

### Design tokens

All colours and radii live in `frontend/src/styles/theme.css`. Edit only the values in its "APP TOKENS" block (for
example `--brand: #3EE0CF` and `--frame: #0A1C29`, the "Riptide" palette); the shadcn names and the Tailwind classes
(`bg-brand`, `text-dim`, `border-line`) follow from them. Fonts are files from `@fontsource`, not Google Fonts. The
rules: no shadows, hover changes colour only, visible focus rings.

## Tests

- `tests/run.py` starts a throwaway ClipCrest on a spare port with an empty data folder and runs the Python suites
  (`tests/test_*.py`) against it. No keys are needed.
- `frontend/e2e/` is the Playwright parity suite. It starts three throwaway servers (sign-in off, sign-in on, and a
  site for admin and Earn) and clicks through the built pages. See [frontend/e2e/README.md](../frontend/e2e/README.md).

# Working on ClipCrest

A short map for contributors and AI coding assistants.

## Installing or updating ClipCrest for someone

**Before installing, ask the person where to put it**, and suggest a short, permanent folder: `C:\clipcrest` on
Windows, `~/clipcrest` on a Mac or Linux. Do not just clone into the folder you happen to be running in: AI assistants
often run in a temporary, scratch or session workspace, which gets deleted, and whose path is long enough that
Windows cannot load the speech library (Windows can't open files whose full path is over 260 characters; the error
is "DLL load failed ... The filename or extension is too long"). Tell the person where you put it.

**When updating**, look at where ClipCrest is first. If its folder path is long (roughly over 100 characters) or inside
a temporary or assistant workspace, ask the person whether to move it to `C:\clipcrest` (or `~/clipcrest`) as part of the
update. Moving is safe when done like this: clone the latest version into the new folder, copy over `.env`,
`storage.json` and the `data` folder if there is one (the videos and clips; `storage.json` may point to a data folder
elsewhere, which then stays where it is), install the requirements, start it from the new folder, check the clips
are there, and only then offer to delete the old folder. Never delete anything without asking.

ClipCrest used to be called ClipKontrast. A `.env` from before the rename still works: each `CLIPKONTRAST_...` setting is
read as the matching `CLIPCREST_...` one. Rename them in `.env` when you can.

## Run and test

- Set up with uv: `uv sync`. Run: `uv run python -m studio.server` (settings from `.env`; see `.env.example`), then
  open <http://127.0.0.1:8765>. Needs Python 3.10+ and `ffmpeg`.
- The one-click starters for a person's own computer: `Start-ClipCrest-Windows.bat`, `Start-ClipCrest-Mac.command` and
  `start-linux.sh` (the first run checks for Python and ffmpeg and installs the packages; see `scripts/`).
- The speech model (about 480 MB) downloads by itself on first start; `uv run python -m studio.fetch_model` gets it
  ahead of time.
- Python tests: `uv run python tests/run.py` (31 suites). It starts a throwaway copy on a spare port with an empty
  data folder. Run it before and after any change to `studio/`. No keys needed; `ffmpeg` must be installed.
- Front end checks, in `frontend/`: `npm run typecheck`, `npm run lint`, `npm run build`, then `npm run e2e` (the
  Playwright parity suite, about 205 tests, against the built pages; see `frontend/e2e/README.md`). Run them after
  any change to `frontend/`.
- To try a risky change by hand without touching real data:
  `CLIPCREST_DATA=<temp folder> CLIPCREST_PORT=8766 uv run python -m studio.server`.
- CI (`.github/workflows/ci.yml`) runs all of the above on every push and pull request to `main`, and fails if
  `web/dist` does not match a fresh build.

## Working on the pages

- The pages are React 19, TypeScript, Vite, Tailwind CSS 4, shadcn/ui, TanStack Query and React Router, in
  `frontend/`. Node is only needed to work on them.
- Start the Python server, then in `frontend/`: `npm ci` (first time) and `npm run dev`; open
  <http://localhost:5173/app>. The dev server passes API calls on to the Python server.
- **Rebuild `web/dist` with `npm run build` and commit it after every change in `frontend/`.** People who run
  ClipCrest get the pages from there.
- Parity tests find things only by visible role and text (`getByRole(..., { name })`, `getByLabel`, `getByText`),
  never by CSS classes, ids or page structure.
- Colours and radii live only in `frontend/src/styles/theme.css` (the "APP TOKENS" block).

## More documentation

- `docs/SETUP.md`: the setup guide for people who do not program (install, first start, AI key, updating, moving).
- `docs/ARCHITECTURE.md`: how the back end and the pages fit together.
- `docs/FEATURES.md`: every page, button, route and API call, and the old pages' quirks (Q-01 to Q-100).
- `docs/GAMING.md`: gaming mode. `docs/HISTORY.md`: where ClipCrest comes from. `CHANGELOG.md`: what changed.
- `CONTRIBUTING.md`: the developer workflow and the pull request checklist. `SECURITY.md`: reporting problems.

## Where things are

| File | What it does |
|---|---|
| `studio/server.py` | Every web route, and the gate that runs before each request (who is asking, limits, headers) |
| `studio/config.py` | Every setting, read from environment variables |
| `studio/ai.py` | The only code that talks to an AI service, and the AI settings saved from the dashboard (`ai.json` in the data folder) |
| `studio/brain.py` | The prompts: finding clips, live judging, hooks and titles, caption fixes |
| `studio/usage.py` | The record of AI calls and tokens shown on the AI usage page |
| `studio/jobs.py` | The video pipeline and the fair queue |
| `studio/live.py` | Live recording and clipping |
| `studio/transcribe.py`, `studio/asr_worker.py` | Speech to text, here or on a second machine |
| `studio/render.py` | Cutting, layouts and captions (ffmpeg and Pillow) |
| `studio/speakers.py` | Who is talking and where: faces, voices, picture positions that follow the talker, Split screen boxes |
| `studio/media.py` | Downloading (yt-dlp), probing, audio |
| `studio/auth.py`, `studio/account.py`, `studio/admin.py` | Sign-in, deleting things, the admin dashboard |
| `studio/db.py` | Database tables (SQLAlchemy core; SQLite or PostgreSQL) |
| `studio/earn.py` | Earn: paid clipping campaigns, link cross-checks, YouTube view counts, review and payouts (pages: `frontend/src/pages/earn`, `frontend/src/pages/earn-admin`) |
| `frontend/` | Every page, in React (`src/app` is the signed-in app, `src/pages` the others); built into `web/dist` with `npm run build` (see `frontend/README.md`) |

## Rules worth knowing

- **Sign-in is off by default** (`config.ACCOUNTS`): every request then belongs to one built-in owner
  (`auth.local_user()`). With `CLIPCREST_ACCOUNTS=1` it is a normal multi-user site. Both paths are tested.
- **Who is asking** always comes from the session (`ctx.uid()`), never from the request body. Background threads
  set it themselves with `ctx.as_user(...)`.
- **Anything that changes what a user sees must call `ctx.bump()`**. The page polls `/api/sync`, which answers
  from memory when that user's counter has not moved.
- **Text from videos is untrusted**: it goes into prompts through `brain._safe` and out through `brain._text`.
- **Adding an AI provider**: add a row to `PROVIDERS` in `studio/ai.py`. If it speaks the OpenAI chat format that
  is all; otherwise add one function that returns `(parsed JSON, tokens in, tokens out)`.
- **Clips are rendered in a short temporary folder** and moved into place (`render.render_clip`): ffmpeg's caption
  step cannot open paths longer than 260 characters on Windows.
- **Secrets** are read from the environment or from files named by `*_FILE` settings. Never write a key, a real
  address or a personal path into a tracked file.
- **Pages** are React, built into `web/dist`, which is committed: rebuild it after every change in `frontend/`.
  Keep the existing palette, no shadows, and hover states that change colour only.
- Comments and messages are written in plain language for people who do not program. Keep that tone.

# Changelog

All notable changes to ClipCrest are written down here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-12-01

The first ClipCrest release. The project was renamed from ClipKontrast, every page was rebuilt in React, a clip
editor was added, and many bugs were fixed. The work is described phase by phase in [docs/HISTORY.md](docs/HISTORY.md).

### Added

- A full-screen clip editor (`/app/editor/<video>/<clip>`). Open it with **Edit in editor** on any clip.
  - Change where a clip starts and ends while watching the original video, on a zoomable timeline with the sound
    waveform and what was said.
  - Click a word to start or end there. The ends snap to word edges.
  - A phone-shaped preview shows the chosen layout and captions.
  - Keys: Space, I, O, the arrow keys, and Ctrl+Z to undo. **Reset to AI suggestion** brings back the AI's times.
  - **Save and re-make** replaces the clip. **Save as new clip** keeps the original.
  - **Cut out the middle:** **Split** (or S) at the playhead, choose a part, then **Delete**. **Put it back**
    restores it. Playback skips removed parts, and the captions follow the joined clip.
  - **Picture position:** on wide videos, drag the picture in the phone preview to choose what the 9:16 frame shows.
    Each drag sets a position at that moment, and the frame moves smoothly between positions.
  - **Captions tab:** retype a misheard word, highlight it or hide it. Fixes belong to that clip only and survive
    changes to its start and end.
  - A filmstrip of small pictures along the timeline. **Start over** clears cuts, positions and caption fixes.
- **Follow the speaker:** on wide videos in the Fill screen layout, ClipCrest finds the faces (OpenCV), tells the
  voices apart and moves the frame to whoever is talking, by itself when a clip is first made. **Follow the speaker**
  in the editor does it again; every position it sets can be dragged or removed. It runs on this computer, with two
  small free models (about 30 MB) downloaded the first time.
- **Split screen** layout: two people, one above the other.
- **AI ideas:** the AI writes 3 hooks and 3 titles for each clip. One click under **Big text** or **Title** uses
  another one, in the clip dialog and the editor.
- **Why this clip** in the editor: the clip's score and the AI's reason for picking it.
- **New clip** on a finished video makes a clip from any part of it. With an AI key, the AI writes its hook and title.
- Long videos (over 40 minutes) download the extra part when a clip is stretched past what is on disk.
  Parts of a clip that were never transcribed are transcribed before it is made, so the captions cover the whole clip.
- Videos a browser cannot play (MKV, MOV, HEVC, live recordings) get a small preview copy for the editor.
- **Remove key** in Settings, AI: clips go back to being picked by loudness. Before, the only way was to delete
  `ai.json` from the data folder by hand.
- A "ClipCrest stopped" banner when the pages can't reach the server, instead of only red messages after each click.
  It goes away by itself when ClipCrest is back.

- A new name, ClipCrest, with a new logo (`web/brand/logo.svg`, `logo-light.svg`, `favicon.svg`) and the "Riptide"
  palette (navy `#0A1C29`, aqua `#3EE0CF`).
- Links to the project's owner on GitHub and LinkedIn.
- A new front end in `frontend/`: React 19, TypeScript, Vite, Tailwind CSS 4, shadcn/ui, TanStack Query and React
  Router. It is built into `web/dist`, which is committed, so people who run ClipCrest never need Node.
- A design system with one theme file (`frontend/src/styles/theme.css`) and a gallery page for development.
- A feature inventory of every page, button, route and API call (`docs/FEATURES.md`, about 630 items).
- A Playwright parity suite (`frontend/e2e/`, about 205 tests). It was written against the old pages first, then
  run against the React pages to prove no feature was lost.
- A clear message when the pages have not been built ("This page isn't built. Run npm run build in the frontend
  folder.") instead of a crash.
- Documentation: an English README, a setup guide (`docs/SETUP.md`), an architecture overview, this changelog, the
  project history, contributing, security and code of conduct files.
- GitHub setup: issue and pull request templates, and a CI workflow that runs the Python tests, the type check,
  the linter, the build check and the Playwright suite.

### Changed

- The clip dialog is laid out again: the video fills its column at full height, the settings are in two tabs (Edit and
  Post), and a bar along the bottom keeps the main buttons in view, so Post now is never cut off.
- A clip can be up to 10 minutes long (was 3). Over 3 minutes, YouTube posts it as a normal video, not a Short.
- Highlighted caption words now stand out in every style. In Bounce they are green and in Clean aqua; before, they
  were drawn white like every other word, so only Hype showed them.
- Settings now start with `CLIPCREST_`. Old `CLIPKONTRAST_` settings in a `.env` still work: each is read as the
  matching `CLIPCREST_` one.
- A data folder made before the rename keeps working: if `clipkontrast.db` exists and `clipcrest.db` does not, the
  old database file is used.
- Earn (paid clipping campaigns) is hidden unless it is set up.
- Fonts are now files inside the project, not Google Fonts. The Content Security Policy no longer allows Google's
  font servers.
- `/app/settings` and creator pages keep their own tabs, so a Settings tab no longer leaks into a creator's address.
- Dialogs: pressing Enter in a field runs the main action instead of Cancel.
- "Send to a paid campaign" asks for the link in an in-page dialog instead of the browser's own prompt.
- When ClipCrest cannot be reached, the pages say "Can't reach ClipCrest. Check that it is running." instead of the
  browser's raw error.
- The Docker image uses Python 3.12.
- Start-up code uses FastAPI's lifespan handler instead of the old `on_event`, which is deprecated.
- The README and the setup guide are in English.

### Fixed

- Settings, AI still said "Ready" after a test failed. It now says "Not working" with the reason, until a test answers.
- On phones, the open Settings section could be scrolled out of sight in the sideways list. It is now scrolled into view.
- A copy with its own commits that were never pushed was told "a new version is out". It no longer is.
- Building the pages from Git Bash on Windows bundled React twice and every page stayed blank. The build now
  spells the project folder the way the disk does.
- `CLIPCREST_TRUST_PROXY=0` (or `no`) was treated as on. Now only `1`, `true`, `yes` or `on` turn it on.
- The caption style previews did not match the real clips (wrong fonts and colours for Bounce and Clean). They now
  use the same values as the renderer.
- Disable and Enable in the admin dashboard never sent their request (Q-59).
- An `/earn` redirect loop when Earn was not set up.
- Reloading `/app/settings` with no tab landed on Home (Q-02).
- "Connect a posting account" opened the AI tab for admins instead of Connected apps (Q-08).
- "Mark all as read" closed the notification panel (Q-06).
- The order of live platforms depended on the browser (Q-09).
- A failed first status call left the app half drawn (Q-11).
- A browser that blocks storage stopped the app from starting (Q-27).
- The sidebar's collapse button always said "Collapse sidebar" (Q-15).
- The legal pages loaded no web font (Q-21).
- The landing page had no menu on phones (Q-22), and its link bar refused links without `https://` (Q-23).
- The test runner: text encoding on Windows, port choice and time limits.
- Python 3.10 and newer were checked to work, and `pyproject.toml` says so.
- The Windows starter no longer rewrites the lockfiles.
- Many smaller quirks of the old pages, listed as Q-01 to Q-100 in `docs/FEATURES.md`.

### Removed

- The old plain-HTML pages in `web/` (`index.html`, `landing.html`, `auth.html`, `reset.html`, `legal.html`,
  `earn.html`, `earn-admin.html`, `admin.html`) and `web/ascii.js`. The React pages in `web/dist` replace them.
- `SETUP-GUIDE.html`. The setup guide is now [docs/SETUP.md](docs/SETUP.md).
- Dead code and styles from the old pages (for example the unused `view` storage key and the old Settings actions).

### Known

- The landing page needs JavaScript to show its body text.

## [0.1.0] - 2026-11-24

The ClipKontrast code, imported as the starting point for ClipCrest.

[1.0.0]: https://github.com/Ahmed-Islam-AI/clipcrest/compare/v0.1.0...v1.0.0
[0.1.0]: https://github.com/Ahmed-Islam-AI/clipcrest/releases/tag/v0.1.0

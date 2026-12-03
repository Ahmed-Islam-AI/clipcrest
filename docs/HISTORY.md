# History

## Where ClipCrest comes from

ClipCrest has three generations, all under the MIT License:

1. **PeakCut** was the original work.
2. **ClipKontrast** was based on PeakCut, with modifications and its own branding.
3. **ClipCrest** is ClipKontrast renamed and reworked by [Ahmed-Islam-AI](https://github.com/Ahmed-Islam-AI),
   starting in November 2026.

The [LICENSE](../LICENSE) keeps the copyright line of each: PeakCut contributors (original work), ClipKontrast
(modifications and branding) and Ahmed-Islam-AI (ClipCrest).

## The rebrand, phase by phase

The work was done in phases. Commits below are from `git log`. Many commits add one file or component each, so a
phase is shown by its date range and a few commits that mark it. Dates are commit dates.

### Phase 0: the baseline (2026-11-24)

The ClipKontrast code was imported as it was, and the results of its test suite were recorded, so later changes
could be compared against a known starting point. This is version [0.1.0](../CHANGELOG.md#010---2026-11-24).

- `a5e4e8d` initial commit

### Phase 1: the rename to ClipCrest (2026-11-25)

- Every setting now starts with `CLIPCREST_`. A `.env` from before still works: each `CLIPKONTRAST_` setting is read
  as the matching `CLIPCREST_` one. A data folder that has `clipkontrast.db` and no `clipcrest.db` keeps using the
  old file, so no clips or accounts are lost.
- Links in the app point to the project's owner on GitHub and LinkedIn.
- Earn (paid clipping campaigns) is hidden unless it is set up, which also fixed a redirect loop on `/earn`.
- A new logo and favicon.

Commits:

- `6aebff4` Update SVG assets for favicon and logos with new designs and color adjustments
- `8827e7d` Update environment variable names from ClipKontrast to ClipCrest in .env.example
- `a9e9f37` Rename references from ClipKontrast to ClipCrest in LICENSE, README.md, pyproject.toml, and uv.lock
- `064ea9b`, `e9fa776`, `79f0cc8` Docker, Caddy, Traefik and nginx files renamed
- `a642074` comments, variable names and messages updated for the new name (including the old-name alias in
  `studio/config.py`)
- `007208f` update project references

### Phase 2: the palette and the design system (2026-11-25)

- The "Riptide" palette was chosen from a preview board of options: navy `#0A1C29` for the frame and aqua `#3EE0CF`
  for the brand colour.
- A React design system was set up in `frontend/`: Vite, Tailwind CSS 4 and shadcn/ui, with every colour in one theme
  file (`frontend/src/styles/theme.css`).

Commits:

- `b62a3de` initialize frontend project with Vite and Playwright configuration
- `44d16fc` add initial configuration files and README for frontend setup
- `51f3db8` add .oxlintrc.json, app.html and components.json
- `79c77a9` and the component commits that follow (Alert, Avatar, Badge, Button, Card, Dialog and others, up to
  `e8fba62` Switch, `1b33afb` Table, `5c72c65` Tabs, `7db800d` Textarea, `54e8794` Tooltip)

### Phase 3: the feature inventory, the parity tests and the React port (2026-11-25 to 2026-12-02)

1. **The inventory.** `docs/FEATURES.md` lists every page, button, route, API call and setting of the old pages:
   about 630 items, each with an ID. Section 18 lists the quirks and bugs found on the way (Q-01 to Q-100).
2. **The parity suite, against the old pages first.** About 205 Playwright tests in `frontend/e2e/` click through
   the pages the way a person does, finding things only by their visible role and text. They were written and
   passed against the old plain-HTML pages before any page was ported.
3. **The port.** Every page was rebuilt in React and TypeScript: the app, the landing, sign-in, reset and legal
   pages, the admin dashboard, Earn and Earn admin. The same suite then passed against the React pages. Tests that
   had been marked as known bugs of the old pages were switched on as the React pages fixed them.

Notable bugs of the old pages fixed by the port:

- Disable and Enable in the admin dashboard never sent their request (Q-59).
- `/app/settings` without a tab landed on Home after a reload (Q-02), and a Settings tab leaked into creator
  addresses (Q-04).
- "Mark all as read" closed the notification panel (Q-06).
- "Connect a posting account" opened the AI tab for admins (Q-08).
- The order of live platforms depended on the browser (Q-09).
- Pressing Enter in a dialog field cancelled the dialog (Q-10).
- A failed first status call left the app half drawn (Q-11), and being offline showed the browser's raw errors
  (Q-12).
- "Send to a paid campaign" used the browser's own prompt (Q-13).
- A browser that blocks storage stopped the app from starting (Q-27).
- The landing page had no menu on phones (Q-22), and its link bar refused links without `https://` (Q-23).

Commits that mark the phase:

- `ac60bc4` add initial e2e testing setup with fixtures and global setup functions
- `36eb78a` to `a53bb86` the end-to-end tests for every area (admin, videos, Earn, creators, tour and
  notifications, sign-in, Home, settings)
- `7909733` docs: README with app structure and routing details
- `fdc3536` router configuration; `85dcb6a` AppShell; `1191fed` Home; `eae346b` Creators; `69501ac` Settings;
  `b4259e5` Videos
- `1c54ce6` Admin dashboard; `8d91994` sign-in page; `6ab0bcf` Earn campaigns page
- `1563432` fix: resolve bug Q-59 in account disabling/enabling functionality
- `b36057f` update test for shared scripts after removal of unused ascii.js

### Phase 4: bug fixes (2026-11-27 to 2026-12-02)

- `CLIPCREST_TRUST_PROXY=0` was counted as on. Now only `1`, `true`, `yes` or `on` turn it on
  (`config.trust_proxy()`).
- The caption previews did not match the real clips (Q-03). They now use the renderer's own fonts and colours.
- The test runner (`tests/run.py`): text encoding on Windows, the choice of port, and time limits.
- Python 3.10 and newer were checked to work (`8632c88` fix: update required Python version to >=3.10 in
  pyproject.toml).
- The Windows starter no longer rewrites the lockfiles.
- Disable and Enable account in the admin dashboard (Q-59, `1563432`).
- The old plain-HTML pages were removed. A page that has not been built now shows "This page isn't built" instead
  of falling back to an old copy. Fonts are now local files, so the Content Security Policy no longer allows
  Google's font servers.

Some of this phase was not yet committed when this file was written.

### Phase 5: documentation and CI (2026-12-02)

- An English README, a setup guide for people who do not program ([SETUP.md](SETUP.md)), this history, an
  [architecture overview](ARCHITECTURE.md), a [changelog](../CHANGELOG.md), and contributing, security and code of
  conduct files.
- GitHub issue and pull request templates, and a CI workflow (`.github/workflows/ci.yml`) that runs the Python
  tests, the type check, the linter, a check that `web/dist` is up to date, and the Playwright suite.
- `GAMING.md` moved to [docs/GAMING.md](GAMING.md), and `SETUP-GUIDE.html` replaced by `docs/SETUP.md`.

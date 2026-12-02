# Contributing to ClipCrest

Thank you for helping. This page explains how to set up ClipCrest for development, how to test a change, and what
a pull request needs. Please also read the [code of conduct](CODE_OF_CONDUCT.md).

To report a bug or ask for a feature, [open an issue](https://github.com/Ahmed-Islam-AI/clipcrest/issues/new/choose).
To report a security problem, do not open an issue; see [SECURITY.md](SECURITY.md).

## What you need

- Python 3.10 or newer, and [uv](https://docs.astral.sh/uv/).
- `ffmpeg` on your PATH.
- Node 24 and npm, only if you change the pages in `frontend/`.

## Set up

```
git clone https://github.com/Ahmed-Islam-AI/clipcrest.git
cd clipcrest
uv sync
uv run python -m studio.server
```

ClipCrest opens at <http://127.0.0.1:8765>. Settings come from `.env` (copy `.env.example`); you need none of them
on your own computer. The speech model (about 480 MB) downloads by itself on first start;
`uv run python -m studio.fetch_model` gets it ahead of time.

On Windows, keep the project in a short folder such as `C:\clipcrest`. Windows cannot load the speech library from a
path longer than 260 characters.

To try a risky change without touching your real data, point ClipCrest at a throwaway folder and another port:

```
CLIPCREST_DATA=/tmp/clipcrest-try CLIPCREST_PORT=8766 uv run python -m studio.server
```

## Working on the pages

The pages are React and TypeScript in `frontend/`. Start the Python server as above, then in another terminal:

```
cd frontend
npm ci
npm run dev
```

Open <http://localhost:5173/app>. The dev server passes API calls on to the Python server.
[frontend/README.md](frontend/README.md) explains the proxy, the build and how to add a page.

**Rebuild `web/dist` before you commit any change in `frontend/`.** People who run ClipCrest get the pages from
`web/dist`, which is committed, so they never need Node. If you forget, they get the old pages, and CI fails with
"web/dist is out of date".

```
cd frontend
npm run build
```

## Run the tests

Run both suites before and after your change.

**Python tests** (28 suites). They start a throwaway ClipCrest on a spare port with an empty data folder. No AI
key is needed, but `ffmpeg` must be installed.

```
uv run python tests/run.py
```

**Front end checks and the Playwright parity suite** (about 205 tests, around 10 minutes). The parity suite starts
three throwaway servers and clicks through the built pages, so build first. Locally it uses the Microsoft Edge
already on your computer; elsewhere run `npx playwright install chromium` once and set `CI=1`.

```
cd frontend
npm run typecheck
npm run lint
npm run build
npm run e2e
```

To run one file: `npx playwright test e2e/app-shell.spec.ts --project=local`. To watch the tests:
`npm run e2e:ui`.

### Writing parity tests

- Find things only by what a person sees: `getByRole(..., { name })`, `getByLabel`, `getByPlaceholder`,
  `getByText`, page titles and addresses. Never CSS classes, ids or page structure.
- Tag each test with the `docs/FEATURES.md` IDs it covers, in its title.
- When a test covers a known bug, it checks the correct behaviour and names the Q-number from section 18 of
  `docs/FEATURES.md`.

More in [frontend/e2e/README.md](frontend/e2e/README.md).

## Rules worth knowing

These come from [AGENTS.md](AGENTS.md), which has the full map of the code.

- **Who is asking** always comes from the session (`ctx.uid()`), never from the request body. Background threads
  set it themselves with `ctx.as_user(...)`.
- **Anything that changes what a user sees must call `ctx.bump()`.** The page polls `/api/sync`, which answers
  from memory when that user's counter has not moved.
- **Text from videos is untrusted.** It goes into prompts through `brain._safe` and out through `brain._text`.
- **Secrets** are read from the environment or from files named by `*_FILE` settings. Never write a key, a real
  address or a personal path into a tracked file.
- **Sign-in is off by default.** Test your change with sign-in off and with `CLIPCREST_ACCOUNTS=1`.
- **Comments and messages are written in plain language** for people who do not program. Keep that tone.
- **Pages:** keep the existing palette (`frontend/src/styles/theme.css`), no shadows, and hover states that change
  colour only. Use the components in `frontend/src/components/ui`.

[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains how the parts fit together.

## Commit messages

Use the [Conventional Commits](https://www.conventionalcommits.org/) style the history already uses:

```
feat: add a caption style for long words
fix: keep the Settings tab out of creator addresses
docs: explain moving the data folder
```

Common types: `feat`, `fix`, `docs`, `test`, `refactor`, `chore`. Keep the first line short and say what changes
for the person using ClipCrest.

## Pull request checklist

- [ ] `uv run python tests/run.py` passes.
- [ ] If `frontend/` changed: `npm run typecheck`, `npm run lint` and `npm run e2e` pass, and `web/dist` is rebuilt
      and committed.
- [ ] Works with sign-in off and with sign-in on, if the change touches users or permissions.
- [ ] No keys, passwords, real addresses or personal paths in the change.
- [ ] Changes people will notice are added to [CHANGELOG.md](CHANGELOG.md).
- [ ] Docs are updated if the change affects how ClipCrest is installed, run or used.

ClipCrest is under the [MIT License](LICENSE). By sending a pull request you agree that your work is shared under
it too.

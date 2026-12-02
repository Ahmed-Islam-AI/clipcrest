## What this changes

<!-- What does this change do for the person using ClipCrest? Link the issue it fixes, if any (Fixes #123). -->

## How it was tested

<!-- What you ran and what you checked by hand. -->

## Checklist

- [ ] `uv run python tests/run.py` passes.
- [ ] If `frontend/` changed: `npm run typecheck`, `npm run lint` and `npm run e2e` pass, and `web/dist` is rebuilt and committed (`npm run build`).
- [ ] Works with sign-in off and with sign-in on (`CLIPCREST_ACCOUNTS=1`), if the change touches users or permissions.
- [ ] No keys, passwords, real addresses or personal paths in the change.
- [ ] `CHANGELOG.md` and the docs are updated, if people will notice the change.

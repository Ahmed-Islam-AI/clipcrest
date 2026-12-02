# Security

## Report a problem privately

If you find a security problem in ClipCrest, please **do not open a public issue**. Report it privately through
GitHub instead:

1. Open the [Security tab](https://github.com/Ahmed-Islam-AI/clipcrest/security) of the repository.
2. Click **Report a vulnerability** (or go straight to the
   [new advisory form](https://github.com/Ahmed-Islam-AI/clipcrest/security/advisories/new)).
3. Say what the problem is, how to make it happen, and what someone could do with it.

Only the maintainer sees the report. You will get an answer as soon as possible, usually within a week. Once the
problem is fixed, a new release is published and, if you like, you are credited in the advisory.

## Supported versions

Fixes go into the newest release only. Please update to the
[latest release](https://github.com/Ahmed-Islam-AI/clipcrest/releases/latest) before you report.

## What is in scope

- The ClipCrest server (`studio/`) and the pages it serves (`web/dist`, built from `frontend/`).
- The starter scripts (`Start-ClipCrest-Windows.bat`, `Start-ClipCrest-Mac.command`, `start-linux.sh`, `scripts/`).
- The Docker and server setup in this repository (`Dockerfile`, `docker-compose.yml`, `deploy/`).

Examples: one user reading or changing another user's videos, clips or settings; another website making ClipCrest
do something (cross-site requests); getting around sign-in or the admin area; reading files outside the data folder;
text in a video that makes the AI or the pages do something they should not; a key or password leaking.

Not in scope:

- Problems in the services ClipCrest talks to (AI services, YouTube, Twitch, Kick, Instagram, TikTok), or in
  ffmpeg, yt-dlp and other dependencies. Report those to their own projects. If ClipCrest uses one in an unsafe way,
  that is in scope.
- A ClipCrest with sign-in off that has been exposed to the internet on purpose. Sign-in off is meant for your own
  computer; on a server, turn it on (`CLIPCREST_ACCOUNTS=1`).
- Attacks that need someone to already control your computer or your ClipCrest folder.

## How ClipCrest is built to be safe

A short summary. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) has more.

- **Changes must come from ClipCrest's own page.** Every POST, PUT and DELETE is refused unless the browser marks
  it as same-origin (`Sec-Fetch-Site`), or its Origin matches the address it came to. The admin area always needs
  that mark.
- **Its own address only.** With sign-in off, ClipCrest only answers to its own address (a number such as
  127.0.0.1, `localhost`, or the address in `CLIPCREST_PUBLIC_URL`), so another website cannot reach it through a
  made-up name pointing at your computer. By default it only listens on 127.0.0.1.
- **Security headers on every answer.** A Content Security Policy that allows scripts, styles, fonts and
  connections only from ClipCrest itself and frames only from the Twitch, YouTube and Kick players; `X-Frame-Options:
  DENY`; `nosniff`; a strict referrer policy; HSTS on HTTPS; and `no-store` on the API.
- **Size limits.** Only uploads may be big. Every other request is cut off at 256 KB.
- **Who is asking** comes from the session, never from what the request says. Each user's files are kept in their
  own folder, and the admin area answers "not found" to anyone who is not an admin.
- **Secrets stay out of the code.** Keys and passwords are read from the environment or from files named by
  `*_FILE` settings (for example `CLIPCREST_AI_KEY_FILE`). AI keys saved from the dashboard stay in the data folder
  on your machine.
- **Text from videos is untrusted.** Titles, transcripts and chat go into AI prompts through one guarded function
  (`brain._safe`), and what the AI sends back is cleaned (`brain._text`) before it is shown or used.

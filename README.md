<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="web/brand/logo-light.svg">
    <img src="web/brand/logo.svg" alt="ClipCrest" width="320">
  </picture>
</p>

<p align="center">
  Turn long videos and live streams into captioned vertical clips for Reels, Shorts and TikTok, on your own computer.
</p>

<p align="center">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-3EE0CF"></a>
  <a href="https://github.com/Ahmed-Islam-AI/clipcrest/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/Ahmed-Islam-AI/clipcrest/actions/workflows/ci.yml/badge.svg"></a>
  <img alt="Python 3.10+" src="https://img.shields.io/badge/python-3.10%2B-0A1C29">
</p>

<p align="center">
  <img src="docs/images/01-home.png" alt="The ClipCrest home screen" width="900">
</p>

ClipCrest is free and open source. Paste a YouTube, Twitch or Kick link (or upload a file), and it finds the best
moments, cuts them to a vertical frame, adds captions and gives you clips ready to post. The work happens on your
computer. Your videos are not uploaded anywhere.

## Features

- **Clips from long videos.** Paste a link or upload a file. ClipCrest downloads it, writes down what was said,
  picks the moments and renders each clip with captions.
- **AI picks the moments, if you want it to.** Add a key for Gemini (free), OpenAI, Claude, Grok, Groq, OpenRouter, or
  use a model on your own machine with Ollama. With no key, the loudest, liveliest moments are picked instead.
- **Speech to text on your computer.** No service needed. The speech model (about 480 MB) downloads by itself the
  first time you start ClipCrest.
- **Live stream clipping.** Record a Twitch, YouTube or Kick stream while it is live and get clips as it goes.
- **Creators.** Give each channel you clip its own workspace, with its own settings, folder and posting accounts.
- **Auto-posting.** Connect YouTube, Instagram and TikTok accounts and post clips without leaving ClipCrest.
- **A clip editor.** Stretch or trim any clip while watching the original video, with the words that were said
  under the timeline, or make a new clip from any part of the video. Clips can be up to 10 minutes long.
- **Caption styles and layouts.** Three caption looks (Bounce, Hype, Clean) and four layouts: full frame with a
  blurred fill, zoomed in, centre crop, and gameplay with the facecam in a corner.
- **Hindi and Urdu in Roman letters.** Captions for Hindi and Urdu speech are written the way people text
  ("Hinglish"), not in Devanagari or Urdu script.
- **Gaming mode.** Knows popular games, finds the facecam, and skips ad breaks. See [docs/GAMING.md](docs/GAMING.md).
- **Server mode, if you need it.** Turn on accounts and run one ClipCrest for many people. Off by default.
- **Earn (optional).** Paid clipping campaigns, for people who run them. Hidden unless it is set up.

## Quick start

You need Windows 10 or 11, macOS or Linux, 8 GB of memory and about 3 GB of free space. The first start takes
5 to 10 minutes. After that, ClipCrest opens in a few seconds.

### Windows

1. [Download the latest ZIP](https://github.com/Ahmed-Islam-AI/clipcrest/releases/latest) from the Releases page.
2. Right-click the ZIP, choose **Extract All**, and put the folder at `C:\clipcrest`. Do not leave it deep inside
   Downloads or Desktop: Windows cannot load the speech model from a long folder path.
3. Double-click `Start-ClipCrest-Windows.bat`. If Windows says "Windows protected your PC", click **More info**, then
   **Run anyway**.

### Mac

1. [Download the latest ZIP](https://github.com/Ahmed-Islam-AI/clipcrest/releases/latest) from the Releases page.
2. Double-click the ZIP and move the folder into your home folder, for example `~/clipcrest`.
3. Right-click `Start-ClipCrest-Mac.command`, choose **Open**, then **Open** again. You only do this the first time.

### Linux

1. [Download the latest ZIP](https://github.com/Ahmed-Islam-AI/clipcrest/releases/latest) from the Releases page.
2. Unzip it into your home folder, for example `~/clipcrest`.
3. Open a terminal in that folder and run `bash start-linux.sh`.

The first time, the starter installs Python and ffmpeg if they are missing (on Linux it tells you the command
instead), sets up everything else, downloads the speech model and opens your browser at <http://127.0.0.1:8765>. Keep the black terminal window open while you use
ClipCrest. Closing it stops ClipCrest.

The full guide, with pictures, is in [docs/SETUP.md](docs/SETUP.md).

## Add a free AI key

ClipCrest makes clips without a key, but it can then only go by how loud the video is. With a key, an AI reads
what was said and picks the moments worth sharing, and writes hooks and titles. Google's Gemini key is free:

1. Go to <https://aistudio.google.com/apikey> and click **Create API key**.
2. In ClipCrest, open **Settings**, then **AI**. Choose **Gemini**, paste the key and click **Save and test**.

Then paste a YouTube, Twitch or Kick link on the home screen and click **Make clips**.

## Troubleshooting

| Problem | What to do |
|---|---|
| "winget is not available" (Windows) | Install **App Installer** from the Microsoft Store, then run the starter again |
| "DLL load failed ... The filename or extension is too long" | Move the folder to `C:\clipcrest` and run the starter again |
| An error right after Python was installed | Close the window and double-click the starter again |
| The browser did not open | Open <http://127.0.0.1:8765> yourself |
| Mac: "cannot be opened" | Right-click the file and choose **Open** (do not double-click) |
| Clips have no titles | Add an AI key (see above). Without one, clips are picked by loudness only |

Still stuck? [Open an issue](https://github.com/Ahmed-Islam-AI/clipcrest/issues) and say what you see.

## Updating

Download the newest ZIP from the [Releases page](https://github.com/Ahmed-Islam-AI/clipcrest/releases/latest),
extract it over your ClipCrest folder and replace the files. Your videos and clips are in the `data` folder and stay
where they are. Then start ClipCrest as usual. [docs/SETUP.md](docs/SETUP.md#update-clipcrest) has the details.

## Run it on a server

ClipCrest can run on a server for many people, with sign-in, PostgreSQL and HTTPS. Copy `.env.example` to `.env`,
fill it in, then run:

```
docker compose up -d --build
```

`.env.example` explains every setting, and `deploy/` has ready setups for Caddy, nginx, Traefik and a GPU server.
Turn sign-in on (`CLIPCREST_ACCOUNTS=1`) on any server other people can reach.

## For developers

The back end is Python (FastAPI) in `studio/`. The pages are React and TypeScript in `frontend/`, built into
`web/dist`, which is committed so people who run ClipCrest never need Node.

```
uv sync
uv run python -m studio.server        # http://127.0.0.1:8765
uv run python tests/run.py            # the Python tests
```

Read [CONTRIBUTING.md](CONTRIBUTING.md) before you open a pull request.

## Documentation

- [Setup guide](docs/SETUP.md): step by step, for everyone
- [Architecture](docs/ARCHITECTURE.md): how the parts fit together
- [Gaming mode](docs/GAMING.md)
- [Feature inventory](docs/FEATURES.md): every page, button and route
- [Changelog](CHANGELOG.md) and [history](docs/HISTORY.md)
- [Contributing](CONTRIBUTING.md), [security](SECURITY.md) and [code of conduct](CODE_OF_CONDUCT.md)
- [Front end](frontend/README.md)

## License

ClipCrest is open source under the [MIT License](LICENSE). The caption fonts in `studio/fonts/` (Anton, Archivo
Black, Poppins) are under the SIL Open Font License. The models that find who is talking download by themselves the
first time they are needed: the YuNet face finder from [opencv_zoo](https://github.com/opencv/opencv_zoo) (MIT) and
the 3D-Speaker CAM++ voice model from the [sherpa-onnx releases](https://github.com/k2-fsa/sherpa-onnx/releases)
(Apache 2.0).

Only clip videos that are yours or that you have permission to use, and follow the rules of the sites you post to.

Made by [Ahmed-Islam-AI](https://github.com/Ahmed-Islam-AI) ·
[LinkedIn](https://www.linkedin.com/in/ahmed-islam-ai/)

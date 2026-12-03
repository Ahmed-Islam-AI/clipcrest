# Setting up ClipCrest

This guide takes you from nothing to your first clips. You do not need to know how to program. If something goes
wrong, look at [If something goes wrong](#if-something-goes-wrong) at the end.

## Before you start

You need:

- A computer with Windows 10 or 11, macOS, or Linux.
- At least 8 GB of memory and about 3 GB of free disk space (more if you clip long videos).
- An internet connection for the first start. ClipCrest downloads a few things once: Python and ffmpeg if you do
  not have them, its own packages, and a speech model of about 480 MB.

ClipCrest runs on your own computer. Your videos are not uploaded anywhere unless you choose to post a clip.

## 1. Download ClipCrest

Open the [Releases page](https://github.com/Ahmed-Islam-AI/clipcrest/releases/latest) and download the ZIP file
of the latest version.

## 2. Unzip it into a short folder

Put ClipCrest in a short, permanent folder. Do not leave it inside Downloads or deep inside Desktop.

### Windows

1. Right-click the ZIP file and choose **Extract All**.
2. As the destination, type `C:\clipcrest` and click **Extract**.

Why a short folder? Windows cannot open files whose full path is longer than 260 characters. In a long folder the
speech model fails to load with the error "DLL load failed ... The filename or extension is too long".

### Mac

1. Double-click the ZIP file. A folder appears next to it.
2. Move that folder into your home folder and name it `clipcrest`, so it is at `~/clipcrest`.

### Linux

Unzip the file into your home folder, for example `~/clipcrest`.

## 3. Start ClipCrest

### Windows

Open `C:\clipcrest` and double-click `Start-ClipCrest-Windows.bat`.

If a blue box says "Windows protected your PC", click **More info**, then **Run anyway**. Windows shows this for
files downloaded from the internet that it does not know yet.

### Mac

Open your `clipcrest` folder, right-click `Start-ClipCrest-Mac.command` and choose **Open**. When the Mac asks
whether you are sure, click **Open** again. You only have to do this the first time. After that, a double-click is
enough.

If Python or ffmpeg is missing and [Homebrew](https://brew.sh) is installed, the starter installs them with
Homebrew. If Homebrew is not installed, the starter tells you what to install.

### Linux

Open a terminal in your `clipcrest` folder and run:

```
bash start-linux.sh
```

If Python 3.10 or newer, or ffmpeg, is missing, the starter tells you the command to install it, for example
`sudo apt install python3 python3-venv ffmpeg`. Install it and run the starter again.

## 4. The first start

A black window (a terminal) opens and shows what is happening. The first start takes 5 to 10 minutes:

1. On Windows, Python and ffmpeg are installed if they are missing (with winget, which comes with Windows).
2. ClipCrest sets up its own private Python folder (`.venv`) and installs its packages.
3. ClipCrest starts, and your browser opens at <http://127.0.0.1:8765>.
4. In the background, the speech model (about 480 MB) downloads. This happens once.

**Keep the black window open while you use ClipCrest.** Closing it stops ClipCrest. Next time, start it the same
way. It then opens in a few seconds.

When the browser opens, you see the home screen:

![The ClipCrest home screen](images/01-home.png)

If the browser does not open by itself, open <http://127.0.0.1:8765> yourself.

## 5. Add a free AI key

ClipCrest makes clips without an AI key, but it can then only go by how loud the video is. With a key, an AI reads
what was said, picks the moments worth sharing, and writes a hook and a title for each clip.

Google's Gemini key is free and takes about two minutes:

1. Go to <https://aistudio.google.com/apikey> and sign in with a Google account.
2. Click **Create API key** and copy the key.
3. In ClipCrest, open **Settings**, then **AI**.
4. Choose **Gemini**, paste the key, and click **Save and test**.

![The AI settings](images/05-settings-ai.png)

You can also use OpenAI, Claude, Grok, Groq or OpenRouter (each needs its own key), or a model on your own
computer with Ollama (no key). Each service has a link to where you get a key on the same page. You pay the
service directly; ClipCrest adds nothing on top.

Your key stays on your computer, in the `data` folder.

## 6. Make your first clips

1. On the home screen, paste a link to a YouTube, Twitch or Kick video into the link box. You can also upload a
   video file from your computer.
2. Choose a caption style and a layout if you like. The defaults are fine to start with.
3. Click **Make clips**.

ClipCrest now downloads the video, writes down what was said, picks the moments and renders each clip. You can
follow each step under **All videos**:

![A video being processed](images/02-videos-processing.png)

A long video can take a while, depending on your computer. When it is done, the clips appear:

![Finished clips](images/03-clips.png)

Click a clip to open it. You can watch it, change the big text, the captions, the style, the layout, and where it
starts and ends, then click to save and re-make it. You can also download it, copy its post text, or post it:

![The clip dialog](images/04-clip-dialog.png)

## 7. Creators and live streams (optional)

If you clip the same channels often, add each one as a creator. Click **New creator**, paste the channel's link
(YouTube, Twitch or Kick) and click **Create workspace**. Each creator gets their own settings, folder and posting
accounts.

![Setting up a creator](images/06-creator-setup.png)

On a creator's page you can **Start recording** while they are live, and ClipCrest makes clips from the stream as
it goes. Turn on **auto-record** in the creator's setup to record by itself whenever they go live. Gaming streams
get extra help; see [GAMING.md](GAMING.md).

## 8. Post your clips (optional)

Open **Settings**, then **Connected apps**, and connect your YouTube, Instagram or TikTok accounts. You can then
post a clip from its dialog, now or later.

## Use ClipCrest from your phone

ClipCrest's pages work on a phone too. By default, ClipCrest only listens on the computer it runs on, so other
devices cannot reach it. To use it from your phone, run it on a server with sign-in turned on; see the README
section [Run it on a server](../README.md#run-it-on-a-server).

![ClipCrest on a phone](images/08-phone-home.png)

The public start page looks like this:

![The ClipCrest start page](images/07-landing.png)

## Update ClipCrest

1. Close the black ClipCrest window.
2. Download the newest ZIP from the [Releases page](https://github.com/Ahmed-Islam-AI/clipcrest/releases/latest).
3. Extract it over your ClipCrest folder and choose to replace the files.
4. Start ClipCrest as usual.

Your videos, clips, settings and AI key are kept. They live in the `data` folder (and in `.env` and
`storage.json`, if you have them), which the new ZIP does not contain, so nothing is overwritten.

## Move ClipCrest to another folder

If ClipCrest is in a long folder or a temporary place, move it to `C:\clipcrest` (Windows) or `~/clipcrest`
(Mac and Linux). Do it in this order so nothing is lost:

1. Close the black ClipCrest window.
2. Put a fresh copy of ClipCrest in the new folder (download and unzip it as in steps 1 and 2).
3. Copy these from the old folder to the new one, if they are there: the `data` folder, `.env` and `storage.json`.
   If `storage.json` points to a data folder somewhere else, that folder stays where it is.
4. Start ClipCrest from the new folder and check that your clips are there.
5. Only then delete the old folder.

To move only your videos and clips (for example to a bigger drive), use **Settings**, then **Storage**, then
**Change folder**. ClipCrest moves everything the next time it starts.

## If something goes wrong

| Problem | What to do |
|---|---|
| "winget is not available" (Windows) | Install **App Installer** from the Microsoft Store, then run the starter again. Or install Python 3.12 yourself (tick "Add python.exe to PATH") |
| "DLL load failed ... The filename or extension is too long" | Move the folder to `C:\clipcrest` (see [Move ClipCrest](#move-clipcrest-to-another-folder)) and run the starter again |
| An error right after Python was installed | Close the window and double-click the starter again. Windows needs a new window to see Python |
| "Installing packages failed" | Check your internet connection and run the starter again |
| The browser did not open | Open <http://127.0.0.1:8765> yourself |
| "ClipCrest is already running" | It is open in another window. The starter opens your browser instead of starting it twice |
| Mac: "cannot be opened because it is from an unidentified developer" | Right-click the file and choose **Open** (do not double-click) |
| Linux: "Could not create the Python environment" | Run `sudo apt install python3-venv` and try again |
| Clips have no titles | Add an AI key (step 5). Without one, clips are picked by loudness only |
| ffmpeg missing | ClipCrest shows how to install it in its dashboard. On Linux: `sudo apt install ffmpeg` |

Still stuck? [Open an issue on GitHub](https://github.com/Ahmed-Islam-AI/clipcrest/issues) and say what you see.
A screenshot of the black window helps.

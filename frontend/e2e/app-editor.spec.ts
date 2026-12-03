/* The clip editor (/app/editor/<video>/<clip>): open it from a clip card, the clip dialog or a video's "New clip",
   move the start and end with the keyboard, the mouse and the words, undo and redo, then save. Finished clips need
   the speech model, so the videos come from the fixed /api/sync answer (e2e/fixtures/sync-clips.json), and the
   editor's own answers (what can be edited, the words, the loudness, the caption words, the small pictures) are fixed
   here in the shape the server sends. The preview video is the test video. Writes are answered here and their bodies
   checked. */
import fs from "node:fs";
import type { Page, Route } from "@playwright/test";
import { expect, fakeWrite, fixture, mockMedia, mockSync, openApp, patchStatus, test, title, VIDEOS } from "./fixtures";

const JOB = "20261124-100000-done000001";

type Info = { duration: number; kind: string; width: number; height: number; min_len: number; max_len: number; can_add: boolean;
  can_fetch: boolean; media: { url: string; from: number; to: number } | null; making: boolean; error: string | null };
const info = (over: Partial<Info> = {}): Info => ({ duration: 3725, kind: "video", width: 640, height: 360, min_len: 3, max_len: 600,
  can_add: true, can_fetch: true, media: { url: `/media/${JOB}/source`, from: 0, to: 3725 }, making: false, error: null, ...over });

const WORDS = [["Okay", 14], ["hello", 16], ["there", 18], ["this", 26], ["is", 27], ["wild", 28], ["friend.", 40]]
  .map(([w, s]) => ({ w, s, e: (s as number) + 0.4 }));

/* The caption words as the server would show them (on the video clock; "wild" highlighted by the AI). Lines:
   "Okay hello there." at 11 s and "this is wild" at 13 s, inside the part of the video the test plays, then "friend.". */
const CAPS = [["Okay", 11], ["hello", 11.5], ["there.", 12], ["this", 13], ["is", 13.4], ["wild", 13.8], ["friend.", 40]]
  .map(([w, s]) => ({ w, s, e: (s as number) + 0.35, hl: w === "wild" }));
const STRIP = { making: false, url: `/media/${JOB}/filmstrip`, from: 0, step: 1, count: 300, cols: 16, tile_w: 96, tile_h: 54 };
/** The test video is 6 s long; with `from: 8` it plays 8..14 s of the video, which holds the start of clip c1. */
const PLAYS_8 = { url: `/media/${JOB}/source`, from: 8, to: 3725 };

/** The editor's answers: `editor` and `strip` may change between calls (a function of how many times they were asked).
    The caption requests are kept in `captionAsks`. */
let captionAsks: string[] = [];
async function mockEditor(page: Page, editor: (n: number) => Info = () => info(), { strip = (_n: number): object => STRIP, seekable = false } = {}) {
  let n = 0, m = 0;
  captionAsks = [];
  await page.route(u => u.pathname === `/api/jobs/${JOB}/editor`, r => r.fulfill({ json: editor(n++) }));
  await page.route(u => /^\/api\/jobs\/[^/]+\/clips\/[^/]+\/captions$/.test(u.pathname), r => {
    captionAsks.push(r.request().url());
    return r.fulfill({ json: { words: CAPS, exact: false } });
  });
  await page.route(u => u.pathname === `/api/jobs/${JOB}/filmstrip`, r => r.fulfill({ json: strip(m++) }));
  await page.route(u => u.pathname === `/api/jobs/${JOB}/words`, r => r.fulfill({ json: { words: WORDS, gaps: [[45, 60]] } }));
  await page.route(u => u.pathname === `/api/jobs/${JOB}/peaks`, r =>
    r.fulfill({ json: { from: 0, step: 0.1, peaks: Array.from({ length: 900 }, (_, i) => Math.abs(Math.sin(i / 9))) } }));
  await page.route(u => u.pathname === `/media/${JOB}/source`, r => (seekable ? inPieces(r) : r.fulfill({ path: VIDEOS.tiny })));
}

/** The test video, sent in the pieces the browser asks for (Range), as the server does: only then can the player
    be moved to a time. (Sent whole, the player stays at its first frame, which the older tests rely on.) */
function inPieces(r: Route) {
  const all = fs.readFileSync(VIDEOS.tiny), m = /bytes=(\d+)-(\d*)/.exec(r.request().headers().range ?? "");
  const headers = { "Accept-Ranges": "bytes", "Content-Type": "video/mp4" };
  if (!m) return r.fulfill({ status: 200, body: all, headers });
  const a = Number(m[1]), b = m[2] ? Math.min(Number(m[2]), all.length - 1) : all.length - 1;
  return r.fulfill({ status: 206, body: all.subarray(a, b + 1), headers: { ...headers, "Content-Range": `bytes ${a}-${b}/${all.length}` } });
}

const slider = (page: Page, name: "Clip start" | "Clip end") => page.getByRole("slider", { name });
/** Wait until the preview video can be moved to a time. */
const videoReady = (page: Page) => expect.poll(() => page.getByLabel("Video preview").evaluate(v => (v as HTMLVideoElement).readyState)).toBeGreaterThanOrEqual(1);
const NONE = { cuts: [], frame: [], caption_edits: {} };
const editorTitle = (page: Page, text: string) => expect(title(page)).toHaveText(text);

test.beforeEach(async ({ page, user }) => {
  void user;
  await mockSync(page, fixture("sync-clips"));
  await mockMedia(page);
});

test("[APP-EDIT-01, APP-EDIT-03, APP-EDIT-04] edit a clip: keys, words, undo, reset to the AI's times, save and re-make", async ({ page }) => {
  const data = fixture("sync-clips");
  Object.assign(data.jobs[0].clips[0], { ai_start: 9, ai_end: 40 });
  await mockSync(page, data);
  await mockEditor(page);
  const render = await fakeWrite(page, "POST", /\/render$/);
  await openApp(page, "/app/videos", "All videos");
  await page.getByRole("button", { name: "Edit in editor" }).first().click();
  await expect(page).toHaveURL(new RegExp(`/app/editor/${JOB}/c1$`));
  await editorTitle(page, "Edit clip");
  await expect(page.getByText("Finished stream", { exact: true })).toBeVisible();          // the video's name under the title
  await expect(slider(page, "Clip start")).toHaveAttribute("aria-valuenow", "10");
  await expect(slider(page, "Clip end")).toHaveAttribute("aria-valuenow", "42.5");
  await expect(slider(page, "Clip end")).toHaveAttribute("aria-valuetext", "0:42.5");
  await expect(page.getByText("32.5 s")).toBeVisible();
  // the arrows move the chosen end by 0.1 s, with Shift by 1 s
  await slider(page, "Clip end").focus();
  await page.keyboard.press("ArrowRight");
  await expect(slider(page, "Clip end")).toHaveAttribute("aria-valuenow", "42.6");
  await page.keyboard.press("Shift+ArrowRight");
  await expect(slider(page, "Clip end")).toHaveAttribute("aria-valuenow", "43.6");
  // undo and redo, by keys and by buttons
  await page.keyboard.press("Control+z");
  await expect(slider(page, "Clip end")).toHaveAttribute("aria-valuenow", "42.6");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(slider(page, "Clip end")).toHaveAttribute("aria-valuenow", "42.5");
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
  await page.keyboard.press("Control+y");
  await expect(slider(page, "Clip end")).toHaveAttribute("aria-valuenow", "42.6");
  await page.keyboard.press("Control+Shift+z");
  await expect(slider(page, "Clip end")).toHaveAttribute("aria-valuenow", "43.6");
  // I sets the start where the player is (the very beginning here)
  await page.keyboard.press("i");
  await expect(slider(page, "Clip start")).toHaveAttribute("aria-valuenow", "0");
  // a word before the middle moves the start to it; a word after the middle moves the end
  await page.getByRole("button", { name: "hello", exact: true }).click();
  await expect(slider(page, "Clip start")).toHaveAttribute("aria-valuenow", "16");
  await page.getByRole("button", { name: "friend.", exact: true }).click();
  await expect(slider(page, "Clip end")).toHaveAttribute("aria-valuenow", "40.4");
  // typing in a box never moves the clip
  await page.getByLabel("Big text").fill("New hook");
  await page.getByLabel("Big text").press("ArrowLeft");
  await expect(slider(page, "Clip start")).toHaveAttribute("aria-valuenow", "16");
  await expect(page.getByRole("button", { name: "Reset to AI suggestion" })).toHaveAttribute("title", /Cuts, picture positions and caption changes stay/);
  await page.getByRole("button", { name: "Reset to AI suggestion" }).click();
  await expect(slider(page, "Clip start")).toHaveAttribute("aria-valuenow", "9");
  await expect(slider(page, "Clip end")).toHaveAttribute("aria-valuenow", "40");
  await expect(page.getByRole("button", { name: "Reset to AI suggestion" })).toBeDisabled();
  // the look
  await page.getByRole("button", { name: "Fill screen" }).click();
  await expect(page.getByRole("button", { name: "Fill screen" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("group", { name: "Caption style" }).getByRole("button", { name: "Hype" }).click();
  await expect(page.getByRole("figure", { name: "How the clip looks on a phone" })).toContainText("New hook");
  await page.getByRole("button", { name: "Save and re-make" }).click();
  await expect(page.getByText("Re-making the clip…")).toBeVisible();
  expect(render[0].url).toContain(`/api/jobs/${JOB}/clips/c1/render`);
  expect(render[0].body).toEqual({ start: 9, end: 40, style: "hype", layout: "crop", captions: true, hook: "New hook", title: "Insane play", description: "Watch till the end", ...NONE });
  await editorTitle(page, "All videos");                                                    // back where it was opened
});

test("[APP-EDIT-14, APP-EDIT-15] why the AI picked the clip, and its ideas for the big text and the title", async ({ page }) => {
  const data = fixture("sync-clips");
  Object.assign(data.jobs[0].clips[0], { ai_start: 9, ai_end: 40, hooks: ["He did WHAT", "NO WAY"], titles: ["Insane play", "He clutched it", "Watch the end"] });
  await mockSync(page, data);
  await mockEditor(page);
  const render = await fakeWrite(page, "POST", /\/render$/);
  await openApp(page, `/app/editor/${JOB}/c1`, "Edit clip");
  const why = page.getByRole("region", { name: "Why this clip" });
  await expect(why.getByText("Words 85 · Reaction 70")).toBeVisible();
  await expect(why.getByText("Big reaction and clear words")).toBeVisible();
  await page.getByRole("group", { name: "Big text ideas" }).getByRole("button", { name: "NO WAY" }).click();
  await expect(page.getByLabel("Big text", { exact: true })).toHaveValue("NO WAY");
  await expect(page.getByRole("figure", { name: "How the clip looks on a phone" })).toContainText("NO WAY");   // the phone shows it at once
  const titles = page.getByRole("group", { name: "Title ideas" });
  await expect(titles.getByRole("button")).toHaveText(["Insane play", "He clutched it", "Watch the end"]);
  await titles.getByRole("button", { name: "Watch the end" }).click();
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue("Watch the end");
  await page.getByRole("button", { name: "Save and re-make" }).click();
  await expect(page.getByText("Re-making the clip…")).toBeVisible();
  expect(render[0].body).toMatchObject({ hook: "NO WAY", title: "Watch the end" });
  // a clip cut by hand says so, and has no ideas to choose from
  await openApp(page, `/app/editor/${JOB}/c3`, "Edit clip");
  await expect(page.getByRole("region", { name: "Why this clip" }).getByText("Clipped by hand")).toBeVisible();
  await expect(page.getByRole("group", { name: /ideas$/ })).toHaveCount(0);
});

test("[APP-EDIT-02] dragging a handle with the mouse, snapping to words, and undoing the drag", async ({ page }) => {
  await mockEditor(page);
  await openApp(page, `/app/editor/${JOB}/c1`, "Edit clip");
  const end = slider(page, "Clip end");
  await expect(end).toHaveAttribute("aria-valuenow", "42.5");
  await end.scrollIntoViewIfNeeded();                                                      // the mouse does not scroll by itself
  const box = (await end.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  const moved = Number(await end.getAttribute("aria-valuenow"));
  expect(moved).toBeGreaterThan(43);
  await expect(page.getByRole("button", { name: "Undo" })).toBeEnabled();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(end).toHaveAttribute("aria-valuenow", "42.5");                              // the whole drag is one step
  // never shorter than the shortest clip: the start cannot pass end minus 3 s
  await slider(page, "Clip start").focus();
  for (let i = 0; i < 35; i++) await page.keyboard.press("Shift+ArrowRight");
  await expect(slider(page, "Clip start")).toHaveAttribute("aria-valuenow", "39.5");
  // the parts of the video with no words yet
  await expect(page.getByText("Not transcribed yet, captions are made when you save").first()).toBeVisible();
});

test("[APP-EDIT-05] a new clip from any part of a video", async ({ page }) => {
  await mockEditor(page, () => info({ media: { url: `/media/${JOB}/source`, from: 0, to: 3725 } }));
  const made = await fakeWrite(page, "POST", new RegExp(`^/api/jobs/${JOB}/clips$`), { job: {}, clip: "c7" });
  await openApp(page, "/app/videos", "All videos");
  await page.getByRole("button", { name: "New clip" }).first().click();
  await expect(page).toHaveURL(new RegExp(`/app/editor/${JOB}$`));
  await editorTitle(page, "New clip");
  await expect(page.getByText("Without an AI key these stay as you leave them.", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: "Save and re-make" })).toHaveCount(0);
  await expect(slider(page, "Clip start")).toHaveAttribute("aria-valuenow", "0");
  await expect(slider(page, "Clip end")).toHaveAttribute("aria-valuenow", "30");
  await page.getByLabel("Title").fill("My own moment");
  await page.getByRole("button", { name: "Make clip" }).click();
  await expect(page.getByText("Making your clip…")).toBeVisible();
  expect(made[0].body).toEqual({ start: 0, end: 30, style: "bounce", layout: "blur", captions: true, title: "My own moment", ...NONE });
  await editorTitle(page, "All videos");
});

test("[APP-EDIT-05] Save as new clip keeps the old one, and the server's refusal is shown", async ({ page }) => {
  await mockEditor(page);
  await page.route(new RegExp(`/api/jobs/${JOB}/clips/c2/render$`), r =>
    r.fulfill({ status: 409, contentType: "application/json", body: JSON.stringify({ detail: "This clip is being made right now." }) }));
  const made = await fakeWrite(page, "POST", new RegExp(`^/api/jobs/${JOB}/clips$`), { job: {}, clip: "c7" });
  await openApp(page, `/app/editor/${JOB}/c2`, "Edit clip");
  await page.getByRole("button", { name: "Save and re-make" }).click();
  await expect(page.getByText("This clip is being made right now.")).toBeVisible();
  await editorTitle(page, "Edit clip");                                                     // stays to try again
  await page.getByRole("button", { name: "Save as new clip" }).click();
  await expect(page.getByText("Making the new clip…")).toBeVisible();
  expect(made[0].body).toEqual({ start: 100, end: 120, style: "hype", layout: "zoom", captions: true, title: "The second one", from_clip: "c2", ...NONE });
  await editorTitle(page, "All videos");                                                    // opened by address: goes to the video's list
});

test("[APP-EDIT-06] a part that is not downloaded yet: Load this part, and long clips", async ({ page }) => {
  const data = fixture("sync-clips");
  data.jobs[0].clips[1].end = 300;                                                        // c2: 100..300, 200 s long
  await mockSync(page, data);
  await mockEditor(page, () => info({ media: { url: `/media/${JOB}/source?clip=c2`, from: 92, to: 310 } }));
  const extend = await fakeWrite(page, "POST", /\/extend$/);
  await openApp(page, `/app/editor/${JOB}/c2`, "Edit clip");
  await expect(page.getByText("Longer than 3 minutes: YouTube posts it as a normal video, not a Short.")).toBeVisible();
  await expect(page.getByText("Not downloaded yet").first()).toBeVisible();
  await slider(page, "Clip start").focus();
  for (let i = 0; i < 10; i++) await page.keyboard.press("Shift+ArrowLeft");               // 90 s: before the downloaded part
  await expect(page.getByText("Part of this clip is not downloaded yet", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: "Save and re-make" })).toBeEnabled();     // the server downloads it on save
  await page.getByRole("button", { name: "Load this part" }).click();
  await expect(page.getByText("Downloading this part of the video…").first()).toBeVisible();
  expect(extend[0].url).toContain(`/api/jobs/${JOB}/clips/c2/extend`);
  expect(extend[0].body).toEqual({ start: 90, end: 300 });
  data.jobs[0].clips[1].fetching = true;                                                  // the server says it is downloading
  await page.unroute(u => u.pathname === "/api/sync");
  await mockSync(page, data);
  await expect(page.getByText("Downloading this part of the video… The preview updates when it is done.")).toBeVisible({ timeout: 10_000 });
});

test("[APP-EDIT-07] the preview copy is being made, then plays", async ({ page }) => {
  await mockEditor(page, n => info({ making: n < 1, media: n < 1 ? null : info().media }));
  await openApp(page, `/app/editor/${JOB}/c1`, "Edit clip");
  await expect(page.getByText("Getting the preview ready…", { exact: false })).toBeVisible();
  await expect(page.getByLabel("Video preview")).toBeVisible({ timeout: 10_000 });        // asked again 2 s later
  await expect(page.getByText("Getting the preview ready…", { exact: false })).toHaveCount(0);
});

test("[APP-EDIT-08, APP-CLIP-03] the clip dialog opens the editor, and Back goes back to it", async ({ page }) => {
  await mockEditor(page);
  await openApp(page, "/app/videos", "All videos");
  await page.getByRole("button", { name: "Open clip: Insane play" }).click();
  const d = page.getByRole("dialog").filter({ has: page.getByRole("heading", { name: "On the video" }) });
  await d.getByRole("link", { name: "Change start and end in the editor" }).click();
  await expect(page).toHaveURL(new RegExp(`/app/editor/${JOB}/c1$`));
  await expect(d).toHaveCount(0);
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await editorTitle(page, "All videos");
  await page.goForward();
  await editorTitle(page, "Edit clip");
  await page.goBack();                                                                     // the browser's Back works too
  await editorTitle(page, "All videos");
});

test("[APP-EDIT-01] a clip or video that is gone", async ({ page }) => {
  await openApp(page, `/app/editor/${JOB}/nope`, "Edit clip");
  await expect(page.getByText("This clip is not here any more.")).toBeVisible();
  await openApp(page, "/app/editor/no-such-video", "New clip");
  await expect(page.getByText("This video is not here any more.")).toBeVisible();
  await page.getByRole("link", { name: "Go to All videos" }).click();
  await editorTitle(page, "All videos");
});

test("[APP-EDIT-10] Split and delete: cut a part out of the middle, put it back, play over it, save the cuts", async ({ page }) => {
  await mockEditor(page, () => info({ media: PLAYS_8 }), { seekable: true });
  const render = await fakeWrite(page, "POST", /\/render$/);
  await openApp(page, `/app/editor/${JOB}/c1`, "Edit clip");
  await videoReady(page);
  // split at 11 s (key S) and at 13 s (the button), moving the player with the caption lines
  await page.getByRole("tab", { name: "Captions" }).click();
  await page.getByRole("button", { name: "Go to 0:11.0" }).click();
  await page.keyboard.press("s");
  await page.getByRole("button", { name: "Go to 0:13.0" }).click();
  await page.getByRole("button", { name: "Split", exact: true }).click();
  await expect(page.getByRole("button", { name: /^Part \d/ })).toHaveCount(3);
  // choose the middle part and remove it with Delete
  const part = page.getByRole("button", { name: "Part 2: 0:11.0 to 0:13.0" });
  await part.click();
  await expect(part).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Delete");
  const gone = page.getByRole("button", { name: "Part 2: 0:11.0 to 0:13.0, cut out" });
  await expect(gone).toBeVisible();
  await expect(page.getByText("30.5 s")).toBeVisible();                                     // the length without the cut
  await expect(page.getByText("(1 part cut out)")).toBeVisible();
  // the phone shows that the player stands in a part that is cut out; the words there are greyed in the list
  await expect(page.getByRole("figure", { name: "How the clip looks on a phone" })).toContainText("Cut out of the clip");
  await expect(page.getByRole("button", { name: "hello (cut out)" })).toBeVisible();
  // put it back, then undo that
  await page.getByRole("button", { name: "Put it back" }).click();
  await expect(page.getByText("32.5 s")).toBeVisible();
  await page.keyboard.press("Control+z");
  await expect(gone).toBeVisible();
  // playing from inside the cut jumps over it
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect.poll(() => page.getByLabel("Video preview").evaluate(v => (v as HTMLVideoElement).currentTime)).toBeGreaterThanOrEqual(5);
  // the first part moves the start instead (a cut must be inside the clip), past the cut part next to it
  await page.getByRole("button", { name: "Part 1: 0:10.0 to 0:11.0" }).focus();               // under the start handle: by keyboard
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Remove this part" }).click();
  await expect(slider(page, "Clip start")).toHaveAttribute("aria-valuenow", "13");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(slider(page, "Clip start")).toHaveAttribute("aria-valuenow", "10");
  await page.getByRole("button", { name: "Save and re-make" }).click();
  await expect(page.getByText("Re-making the clip…")).toBeVisible();
  expect(render[0].body).toMatchObject({ start: 10, end: 42.5, cuts: [[11, 13]], frame: [], caption_edits: {} });
});

test("[APP-EDIT-11] picture position: drag or arrow keys add positions, remove one, centre again, Start over", async ({ page }) => {
  await mockEditor(page, () => info({ media: PLAYS_8 }), { seekable: true });
  const render = await fakeWrite(page, "POST", /\/render$/);
  await openApp(page, `/app/editor/${JOB}/c1`, "Edit clip");
  await videoReady(page);
  // the clip uses the Blurred fill layout: nothing to move, and the page says why
  await expect(page.getByText("The Blurred fill layout shows the whole picture", { exact: false })).toBeVisible();
  await expect(page.getByRole("slider", { name: "Picture position" })).toHaveCount(0);
  await page.getByRole("button", { name: "Fill screen" }).click();
  const pos = page.getByRole("slider", { name: "Picture position" });
  await expect(pos).toHaveAttribute("aria-valuetext", "Middle");
  // the arrow keys move the picture where the player is (the clip's start, 10 s); the clip's ends do not move
  await pos.focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowLeft");
  await expect(pos).toHaveAttribute("aria-valuenow", "40");
  await expect(slider(page, "Clip end")).toHaveAttribute("aria-valuenow", "42.5");
  await expect(page.getByRole("button", { name: "Picture position at 0:10.0" })).toBeVisible();
  // dragging the picture at 13 s adds a second position; the whole drag is one undo step
  await page.getByRole("tab", { name: "Captions" }).click();
  await page.getByRole("button", { name: "Go to 0:13.0" }).click();
  await pos.scrollIntoViewIfNeeded();
  const box = (await pos.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 20, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => Number(await pos.getAttribute("aria-valuenow"))).toBeGreaterThan(40); // dragged left: more of the right side
  await expect(page.getByRole("button", { name: /^Picture position at/ })).toHaveCount(2);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.getByRole("button", { name: /^Picture position at/ })).toHaveCount(1);
  // choose a position to remove it; Centre again removes them all
  await page.getByRole("button", { name: "Picture position at 0:10.0" }).click();
  await page.getByRole("button", { name: "Remove this position" }).click();
  await expect(page.getByRole("button", { name: /^Picture position at/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await page.getByRole("button", { name: "Centre again" }).click();
  await expect(page.getByRole("button", { name: /^Picture position at/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Centre again" })).toHaveCount(0);
  // Start over also clears splits and positions
  await page.getByRole("button", { name: "Go to 0:13.0" }).click();
  await page.keyboard.press("s");
  await pos.focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("button", { name: /^(Part \d|Picture position at)/ })).toHaveCount(3);
  await page.getByRole("button", { name: "Start over" }).click();
  await expect(page.getByRole("button", { name: /^(Part \d|Picture position at)/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Start over" })).toBeDisabled();
  await pos.focus();
  await page.keyboard.press("End");                                                         // the right edge, at 13 s
  await expect(pos).toHaveAttribute("aria-valuetext", "Right edge");
  await page.getByRole("button", { name: "Save and re-make" }).click();
  await expect(page.getByText("Re-making the clip…")).toBeVisible();
  expect(render[0].body).toMatchObject({ layout: "crop", cuts: [], frame: [{ t: 13, x: 1 }], caption_edits: {} });
});

test("[APP-EDIT-12] the Captions tab: change, highlight and hide words; the phone shows it; saved by word time", async ({ page }) => {
  await mockEditor(page, () => info({ media: PLAYS_8 }), { seekable: true });
  const render = await fakeWrite(page, "POST", /\/render$/);
  await openApp(page, `/app/editor/${JOB}/c1`, "Edit clip");
  await videoReady(page);
  await page.getByRole("tab", { name: "Captions" }).click();
  await expect(page.getByText("The AI may tidy them when the clip is made", { exact: false })).toBeVisible();
  const lines = page.getByRole("list", { name: "Caption lines" });
  await expect(lines.getByRole("listitem")).toHaveCount(3);                                   // grouped as the render groups them
  await expect(lines.getByRole("button", { name: "wild (highlighted)" })).toBeVisible();      // the AI's highlight
  await lines.getByRole("button", { name: "this", exact: true }).click();
  await page.getByRole("button", { name: "Hide", exact: true }).click();
  await expect(lines.getByRole("button", { name: "this (hidden)" })).toBeVisible();
  await lines.getByRole("button", { name: "is", exact: true }).click();
  await page.getByRole("button", { name: "Highlight", exact: true }).click();
  await expect(lines.getByRole("button", { name: "is (highlighted)" })).toBeVisible();
  await lines.getByRole("button", { name: "wild (highlighted)" }).click();
  await page.getByLabel("Word text").fill("WILD!");
  await page.getByLabel("Word text").press("Tab");
  await expect(lines.getByRole("button", { name: "WILD! (changed, highlighted)" })).toBeVisible();
  // the phone shows the line being said with the changes: "this" hidden, the new text
  const phone = page.getByRole("figure", { name: "How the clip looks on a phone" });
  await expect(phone).toContainText("WILD!");
  await expect(phone).not.toContainText("THIS");
  // typing was one undo step; undo all, then undo that
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(lines.getByRole("button", { name: "wild (highlighted)" })).toBeVisible();
  await page.getByRole("button", { name: "Redo" }).click();
  await page.getByRole("button", { name: "Undo all caption changes" }).click();
  await expect(lines.getByRole("button", { name: "this", exact: true })).toBeVisible();
  await page.keyboard.press("Control+z");
  await expect(lines.getByRole("button", { name: "this (hidden)" })).toBeVisible();
  // moving the end asks for the caption words again (once it stops moving); the changes stay with their words
  await slider(page, "Clip end").focus();
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => captionAsks.some(u => u.includes("end=42.6"))).toBe(true);
  await expect(lines.getByRole("button", { name: "WILD! (changed, highlighted)" })).toBeVisible();
  await page.getByRole("button", { name: "Save and re-make" }).click();
  await expect(page.getByText("Re-making the clip…")).toBeVisible();
  expect(render[0].body).toMatchObject({ end: 42.6, cuts: [], frame: [], caption_edits: { "13.00": { hide: true }, "13.40": { hl: true }, "13.80": { w: "WILD!" } } });
});

test("[APP-EDIT-13] the pictures on the timeline appear when they are ready, without holding up the editor", async ({ page }) => {
  await mockEditor(page, undefined, { strip: n => (n < 1 ? { ...STRIP, making: true, url: null } : STRIP) });
  await openApp(page, `/app/editor/${JOB}/c1`, "Edit clip");
  await expect(slider(page, "Clip start")).toBeVisible();                                   // the editor works meanwhile
  await expect(page.getByRole("img", { name: "Pictures from the video" })).toHaveCount(0);
  await expect(page.getByRole("img", { name: "Pictures from the video" })).toBeVisible({ timeout: 10_000 });   // asked again 2 s later
});

/* Following the speaker needs the face model, so the speakers route is answered here: with `answers` in turn (the
   last one again after that). The addresses asked are kept. Split screen is added to the server's layouts. */
async function mockSpeakers(page: Page, answers: object[]) {
  const asked: string[] = [];
  await page.route(u => u.pathname === `/api/jobs/${JOB}/speakers`, r => {
    asked.push(r.request().url());
    return r.fulfill({ json: answers[Math.min(asked.length - 1, answers.length - 1)] });
  });
  return asked;
}
const withSplit = (page: Page) => patchStatus(page, s => { s.layouts.split = "Two people, one above the other"; });
/** Two people, each in a 9:8 box of the 640x360 picture, the first on top. */
const BOXES = [{ x: 0.05, y: 0.1, w: 0.38, h: 0.6 }, { x: 0.57, y: 0.1, w: 0.38, h: 0.6 }];
/** Shot by shot: both people until 20 s, then a close-up (no boxes: the picture follows the talker). */
const SHOTS = [{ t0: 10, t1: 20, boxes: BOXES }, { t0: 20, t1: 42.5, boxes: null }];
const FOUND = { making: false, frame: [{ t: 12, x: 0.2 }, { t: 20, x: 0.8 }], split: BOXES, split_shots: SHOTS, people: 2, voices: 2, error: null };
const positions = (page: Page) => page.getByRole("button", { name: /^Picture position at/ });

test("[APP-EDIT-16] Follow the speaker: only for Fill screen and Split screen, asks until it is done, one undo step", async ({ page }) => {
  await withSplit(page);
  await mockEditor(page, () => info({ media: PLAYS_8 }), { seekable: true });
  const asked = await mockSpeakers(page, [{ making: true }, FOUND]);
  const render = await fakeWrite(page, "POST", /\/render$/);
  await openApp(page, `/app/editor/${JOB}/c1`, "Edit clip");
  await videoReady(page);
  const follow = page.getByRole("button", { name: "Follow the speaker" });
  await expect(follow).toHaveCount(0);                                                      // Blurred fill: the whole picture shows
  await page.getByRole("button", { name: "Zoomed in" }).click();
  await expect(follow).toHaveCount(0);
  await page.getByRole("button", { name: "Split screen" }).click();
  await expect(follow).toBeVisible();
  await page.getByRole("button", { name: "Fill screen" }).click();
  // a position set by hand first, at the clip's start
  await page.getByRole("slider", { name: "Picture position" }).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(positions(page)).toHaveCount(1);
  await follow.click();
  await expect(page.getByRole("button", { name: "Finding who's talking…" })).toBeDisabled();
  await expect(page.getByText("Following 2 people")).toBeVisible({ timeout: 10_000 });     // asked again 1.5 s later
  await expect(follow).toBeEnabled();
  expect(asked).toHaveLength(2);
  expect(asked[0]).toContain(`/api/jobs/${JOB}/speakers?clip=c1&start=10&end=42.5`);
  // what it found replaces the positions; one undo brings back the one set by hand
  await expect(positions(page)).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Picture position at 0:20.0" })).toBeVisible();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(positions(page)).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Picture position at 0:10.0" })).toBeVisible();
  await page.getByRole("button", { name: "Redo" }).click();
  await expect(positions(page)).toHaveCount(2);
  await page.getByRole("button", { name: "Save and re-make" }).click();
  await expect(page.getByText("Re-making the clip…")).toBeVisible();
  expect(render[0].body).toMatchObject({ layout: "crop", frame: FOUND.frame });
  expect(render[0].body).not.toHaveProperty("split");                                       // only Split screen sends the two people
  expect(render[0].body).not.toHaveProperty("split_shots");
});

test("[APP-EDIT-16] Follow the speaker on a new clip: what it found, no faces, the server's problem; not on an upright video", async ({ page }) => {
  await mockEditor(page);
  const asked = await mockSpeakers(page, [
    { making: false, frame: [{ t: 5, x: 0.3 }], split: null, people: 1, voices: 1, error: null },
    { making: false, frame: [], split: null, people: 0, voices: 1, error: null },
    { making: false, error: "Speaker tracking isn't available: OpenCV isn't installed." },
  ]);
  await openApp(page, `/app/editor/${JOB}`, "New clip");
  await page.getByRole("button", { name: "Fill screen" }).click();
  const follow = page.getByRole("button", { name: "Follow the speaker" });
  await follow.click();
  await expect(page.getByText("Following 1 person")).toBeVisible();
  expect(asked[0]).toContain(`/api/jobs/${JOB}/speakers?start=0&end=30`);                  // a new clip: no clip in the address
  await expect(positions(page)).toHaveCount(1);
  await follow.click();
  await expect(page.getByText("No faces found, so the picture stays centred.")).toBeVisible();
  await expect(positions(page)).toHaveCount(0);
  await follow.click();
  await expect(page.getByText("Speaker tracking isn't available: OpenCV isn't installed.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Report" })).toBeVisible();                 // a red toast
  // an upright video already fits the phone
  await page.route(u => u.pathname === `/api/jobs/${JOB}/editor`, r => r.fulfill({ json: info({ width: 360, height: 640 }) }));
  await openApp(page, `/app/editor/${JOB}/c3`, "Edit clip");
  await expect(page.getByRole("button", { name: "Fill screen" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("This video is upright or square", { exact: false })).toBeVisible();
  await expect(follow).toHaveCount(0);
});

test("[APP-EDIT-17] Split screen: its tile, the notes, the picture position in close-ups, and the shots sent with the clip", async ({ page }) => {
  const data = fixture("sync-clips");
  const c2Shots = [{ t0: 100, t1: 110, boxes: BOXES }, { t0: 110, t1: 120, boxes: null }];
  Object.assign(data.jobs[0].clips[1], { layout: "split", split: BOXES, split_shots: c2Shots, tracked: true });   // c2 was made with the two people
  await mockSync(page, data);
  await withSplit(page);
  await mockEditor(page, () => info({ media: PLAYS_8 }), { seekable: true });
  await mockSpeakers(page, [FOUND]);
  const render = await fakeWrite(page, "POST", /\/render$/);
  const made = await fakeWrite(page, "POST", new RegExp(`^/api/jobs/${JOB}/clips$`), { job: {}, clip: "c7" });
  const note = page.getByText("The two people are found when the clip is made. Press Follow the speaker to see them now.");
  // a clip made in Split screen keeps its two people when it is made again
  await openApp(page, `/app/editor/${JOB}/c2`, "Edit clip");
  await expect(page.getByRole("group", { name: "Layout" }).getByRole("button", { name: "Split screen" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Follow the speaker" })).toBeVisible();
  await expect(page.getByText("In two-person shots one person is on top and the other below. In close-ups the picture follows the talker, and you can move it as in Fill screen.")).toBeVisible();
  await expect(page.getByRole("slider", { name: "Picture position" })).toBeVisible();     // it acts in the close-ups
  await expect(note).toHaveCount(0);
  await page.getByRole("button", { name: "Save and re-make" }).click();
  await expect(page.getByText("Re-making the clip…")).toBeVisible();
  expect(render[0].body).toMatchObject({ layout: "split", split: BOXES, split_shots: c2Shots });
  // a clip switched to Split screen: the note until Follow the speaker finds them
  await openApp(page, `/app/editor/${JOB}/c1`, "Edit clip");
  const tile = page.getByRole("group", { name: "Layout" }).getByRole("button", { name: "Split screen" });
  await expect(tile).toHaveAttribute("title", "Two people, one above the other");
  await tile.click();
  await expect(tile).toHaveAttribute("aria-pressed", "true");
  await expect(note).toBeVisible();
  await expect(page.getByRole("slider", { name: "Picture position" })).toBeVisible();     // the picture still moves in close-ups
  await page.getByRole("button", { name: "Follow the speaker" }).click();
  await expect(page.getByText("Following 2 people")).toBeVisible();
  await expect(note).toHaveCount(0);
  await page.getByRole("button", { name: "Save as new clip" }).click();
  await expect(page.getByText("Making the new clip…")).toBeVisible();
  expect(made[0].body).toMatchObject({ layout: "split", split: BOXES, split_shots: SHOTS, frame: FOUND.frame, from_clip: "c1" });
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test("[APP-EDIT-09] the editor fits a 390 px screen, with zoom buttons and big handles", async ({ page }) => {
    await mockEditor(page);
    await openApp(page, `/app/editor/${JOB}/c1`, "Edit clip");
    await expect(slider(page, "Clip start")).toBeVisible();
    expect((await slider(page, "Clip start").boundingBox())!.width).toBeGreaterThanOrEqual(44);   // easy to hit with a finger
    await expect(page.getByText("Zoom in to see the words")).toBeVisible();
    await page.getByRole("button", { name: "Zoom in" }).click();
    await page.getByRole("button", { name: "Zoom in" }).click();
    await expect(page.getByRole("button", { name: "wild", exact: true })).toBeAttached();
    await page.getByRole("button", { name: "Zoom out" }).click();
    await page.getByRole("button", { name: "Show the whole video" }).click();
    await expect(page.getByRole("button", { name: "Zoom out" })).toBeDisabled();
    for (const el of [page.locator("html"), page.getByRole("main")])                       // no sideways scrolling of the page
      expect(await el.evaluate(e => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
    await expect(page.getByRole("button", { name: "Save and re-make" })).toBeVisible();
  });

  test("[APP-EDIT-09, APP-EDIT-12] cutting and the Captions tab work by touch on a 390 px screen", async ({ page }) => {
    await mockEditor(page, () => info({ media: PLAYS_8 }), { seekable: true });
    await openApp(page, `/app/editor/${JOB}/c1`, "Edit clip");
    await videoReady(page);
    await page.getByRole("tab", { name: "Captions" }).tap();
    const lines = page.getByRole("list", { name: "Caption lines" });
    await lines.getByRole("button", { name: "Go to 0:13.0" }).tap();
    await page.getByRole("button", { name: "Split", exact: true }).tap();
    await expect(page.getByRole("button", { name: /^Part \d/ })).toHaveCount(2);
    await lines.getByRole("button", { name: "this", exact: true }).tap();
    await page.getByRole("button", { name: "Hide", exact: true }).tap();
    await expect(lines.getByRole("button", { name: "this (hidden)" })).toBeVisible();
    await page.getByLabel("Word text").tap();
    await expect(page.getByLabel("Word text")).toBeFocused();
    for (const el of [page.locator("html"), page.getByRole("main")])                       // no sideways scrolling of the page
      expect(await el.evaluate(e => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
  });
});

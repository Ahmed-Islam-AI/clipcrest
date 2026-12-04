# features/videos: All videos, and the pieces other views reuse

`index.tsx` is the All videos view (a compact composer and every video). Home and the creator pages use the same
pieces. Import them from their files:

| Import | From | What it is |
|---|---|---|
| `<Composer hero? creator? />` | `./Composer` | The box that adds videos by link or file. `hero`: Home's large one (it also takes the landing-page link, APP-ROUTE-11). `creator`: a creator's Clips tab (no creator picker, option defaults from that creator). Each page keeps its own draft in memory; the composer resets itself when the creator changes. The form has `id="addform"` and the link box `id="url"` (the tour uses them). |
| `<JobList creatorId? />` | `./JobList` | Every video with its clips, the empty text, and the selection bar. Without `creatorId`: All videos (live recordings drawn as live cards in the list). With `creatorId`: only that creator's videos, without the live one (draw it yourself above the composer, APP-VID-21). |
| `<LiveCard job />` | `./LiveCard` | A recording in progress: clip the last 30/60 s, Stop, how often the AI checks, the numbers and meters, and its clips. For the creator's Clips tab: `useVJobs().find(j => j.creator === id && j.status === "live")`. |
| `<JobCard job showCreator? />` | `./JobList` | One finished or running video (header, steps, error, clips). |
| `<ClipCard job clip />`, `<ClipGrid job reverse? />` | `./ClipCard` | One clip card, or a video's clips as a grid. The clip dialog (player, edit and re-make, post, download, copy, send to Earn) belongs to the card: nothing else to mount. |
| `<PostPills clip />`, `<SendToCampaign clip wide? />`, `<IconButton label />` | `./ClipCard` | Small parts of the card. |
| `CAPTION_LOOK`, `LAYOUT_SHORT` | `./looks` | Each caption style's font, colours and size, and the layouts' short names (shared with the clip editor). |
| `<CaptionPreview style />`, `<LayoutPreview layout />` | `./Composer` | The caption style and layout pictures, matching the real render (Q-03). Useful in a creator's Setup. |
| `<Empty title>text</Empty>` | `./JobList` | The empty-list box with the logo. |
| `useVJobs()`, `VJob`, `VClip`, `fmt`, `clock`, `plural`, `selection`, `zipDownload`, `copyPostText`, `deleteClip`, `deleteJob`, `attempt` | `./model` | The synced videos with their fields typed, formatting, the selection store, and the clip actions. |
| `<Picker label value items onChange extra? />` | `./Picker` | The chip with a list box (keyboard: arrows, Esc). |

Every action calls `refreshSync()` when it is done, and failures become red toasts with the server's words.

# YouTube Editing Automation

A reusable, code-based pipeline for editing **one YouTube Short per day**. Claude does the editing by running
the scripts and tools in this folder; there is no timeline editor. Everything is already installed, so
**never reinstall tools for a new video**: start at "Daily workflow".

The creator speaks **English, Tamil, or a mix of both in the same video**.

## Before running anything

```bash
source bin/env.sh
```

This puts Node 22 and `bin/` on PATH **for this shell only** (the system Node stays at v20 for other
projects) and sets the Whisper model paths. Every command below assumes it has been sourced.

## Tools

Installed and tested on 2026-12-19 (Apple M2 Pro, macOS 26.6). After any upgrade, update this table.

| Tool | What it does here | Installed via | Version |
|---|---|---|---|
| **FFmpeg** | Cuts silences and mistakes, trims, concatenates, resizes, encodes the final MP4 | Homebrew (`ffmpeg`) | 9.1 |
| **yt-dlp** | Downloads reference videos (YouTube, Reels, TikTok, X…) so Claude can study pacing, hooks and structure | Homebrew (`yt-dlp`) | 2026.12.12 |
| **whisper.cpp** | Local speech-to-text with timestamps, running on the Mac's built-in GPU (Metal). The CLI is `whisper-cli` | Homebrew (`whisper.cpp`) | 1.9.6 |
| **Whisper model: large-v3-turbo** | Default model. Multilingual: English, Tamil and mixed audio | `models/ggml-large-v3-turbo.bin` | large-v3-turbo (ggml, 1.5 GB) |
| **Whisper model: small.en** | Faster model for English-only videos | `models/ggml-small.en.bin` | small.en (ggml, 465 MB) |
| **Node.js 22** | Runtime for Remotion and HyperFrames (HyperFrames needs ≥ 22.19). Keg-only, so it is used only by this project | Homebrew (`node@22`) | 22.24.0 |
| **Remotion** | Builds the edited video in React/TypeScript: cuts, captions, overlays, layout. Renders frame-accurate MP4 | npm, in `templates/remotion` | 4.0.550 (React 19.2.9, zod 4.6.7) |
| **HyperFrames** | Turns HTML/CSS/JS into MP4: motion graphics, 3D transitions, kinetic text, overlays. Has a registry of prebuilt blocks | npm, in `templates/hyperframes` | 0.10.50 |

All are free for personal use. Remotion is free for individuals and companies of up to 3 people.

**Checking for updates:** run `bin/check-updates`. It changes nothing; it prints what is outdated and the
upgrade commands. Upgrade only when the creator says so, then re-run a quick test and update the table above.

## Folder layout

```
bin/            helper scripts (see "Scripts" below)
.claude/skills/ HyperFrames' own Claude skills (hyperframes, hyperframes-cli, media-use), scoped to this folder
models/         Whisper model files (do not delete; re-downloading is about 2 GB)
templates/      remotion/ and hyperframes/ starter projects: copy or reference them, keep them clean
assets/         reusable brand assets: music/, fonts/, logos/
references/     downloaded reference videos (one folder per video, with info .json and subtitles)
inbox/          drop raw footage here if it is not yet assigned to a day
projects/       one folder per Short: projects/YYYY-MM-DD-<slug>/
  raw/          original footage: NEVER modify or delete
  work/         intermediate files (trimmed clips, extracted audio, renders under test)
  captions/     Whisper output (.srt, .json) and any edited caption files
  out/          final MP4 ready to upload
  notes.md      language, hook, references, status
```

## Daily workflow

1. **Start the day's project:** `new-short <slug>` creates `projects/<today>-<slug>/`. Move the footage from
   `inbox/` (or wherever the creator says) into its `raw/` folder.
   The creator also sends a **screenshot of the Edits app timeline**, which shows roughly how many flows (camera
   takes) there are. If it is missing on a multi-take video, ask for it.
2. **Ask about anything not stated**: language (English / Tamil / mixed), target length, style, and any
   reference video. Record the answers in `notes.md`.
3. **(Optional) Study a reference:** `fetch-ref <url>`, then inspect it (ffprobe, frames extracted with
   ffmpeg, its subtitles) for hook timing, cut frequency and caption style.
4. **Trim between flows only:** follow "Trimming: the flow rules" below. Find the takes, write one keep-segment per
   take to `work/segments.json`, and render with
   `trim-silence raw/<clip> work/<clip>-trimmed.mp4 --segments work/segments.json`. **Don't use `trim-silence`'s
   automatic detection for the edit**: it also cuts pauses inside a flow. Remove a sentence or a retake only when the
   creator asks.
5. **Transcribe:** `transcribe work/<clip>-trimmed.mp4 <lang>`. Use **`mixed`** whenever the video has any
   Tamil (the creator usually mixes both); `en` for pure English (`transcribe <file> en fast-en` is quicker);
   `ta` for pure Tamil. Do **not** use `auto` for mixed videos (see "Lessons learned"). Output goes to `captions/` as `.srt` and `.json`
   (token-level timestamps). Then `whisper-to-captions captions/<clip>-trimmed.json` makes
   `<clip>-trimmed.captions.json` (one entry per word) and lists low-confidence words: show those to the
   creator for correction.
6. **Build the edit.** The standard captioned Short is one command:
   `render-short projects/<day> work/<clip>-trimmed.mp4 captions/<clip>-trimmed.captions.json`
   which writes `out/final.mp4`. Optional 4th arg: output path. Optional 5th arg: JSON props, e.g.
   `'{"wordsPerPage":2,"highlightColor":"#00E5FF"}'`. For anything beyond that (zooms, b-roll,
   music, layouts), edit the Remotion code; for motion graphics, titles and transitions, use HyperFrames
   (read the `hyperframes` skill first). Render to `work/`, check frames with ffmpeg, then render to `out/`.
7. **Show the creator** the result and the path before calling the video finished.

## Trimming: the flow rules

Set by the creator on 2026-12-27 (Prayers & God Short). They apply to every video, without asking again.

A **flow** is one camera take: press record, speak in one continuous go, press stop. A video is many flows joined
together, with dead time around each join (reaching for the camera, thinking, settling before speaking).

1. **Never trim inside a flow.** Every pause between the first and last word of a take stays, however long.
2. **Trim only between two flows**, where one take ends and the next begins.
3. **Snappy head, breathing tail.** Cut the start of a flow tight, right before the first word. Leave a little air after
   the last word, so people can digest the point, but not so much that they wait for the next shot.

**Numbers that worked:**
- Head: start about **0.05 s** before the first sound of the first word.
- Tail: extend the ending until the silence between the two flows is about **0.38 s** (from the last sound above
  -35 dB to the next one). Keep it even across all joins. End the last flow of the video with similar air.

| Draft | Silence between flows | Creator's reaction |
|---|---|---|
| 1 | about 0.5 s (0.12 s head, 0.35 s tail) | Laggy, still waiting for the next shot |
| 3 | very tight, and pauses inside flows cut too | "Too much" |
| 4 | 0.1 to 0.32 s, uneven | Flows perfect, but a bit jerky |
| **5** | **about 0.38 s, even** | **"Absolutely amazing"** |

**How to find the flows:**
- Use the **picture, not the sound**. At a camera stop/start the whole frame jumps at once: compare each frame with the
  one before it (small greyscale frames, mean difference far above the neighbouring frames). A pause inside a flow has
  no such jump. The audio often drops to digital silence (about -100 dB) at the same moment.
- **Check the count and rough positions against the Edits app screenshot.** Clip edges on its timeline, converted to
  seconds, should match within about 1 s. If they don't, look at the frames and ask before cutting.
- Use the sound only to place the head and tail within each take. Word endings fade slowly, so find where the last word
  really reaches room noise before adding the air. Ignore breaths and clicks after it.

**Check before showing a draft:**
- Kept segments = number of flows (minus any the creator removed), and picture jumps = segments - 1.
- No frame from the neighbouring take is left at a join (one slipped in as a 1-frame flash with automatic trimming).
- The frames around each join don't show the creator reaching for the camera.

## Scripts (`bin/`)

| Script | What it does |
|---|---|
| `env.sh` | Source first: Node 22 + `bin/` on PATH, model paths |
| `new-short <slug>` | Creates `projects/<today>-<slug>/` with raw, work, captions, out and notes.md |
| `trim-silence <in> <out> [--noise -35] [--min-silence 0.45] [--pad 0.12] [--end-pad 0.35] [--dry-run] [--segments keep.json]` | Trims and re-encodes. **Always use `--segments`** with one keep-segment per flow (see "Trimming: the flow rules"); the automatic detection also cuts pauses inside flows |
| `add-popups <raw> <segments.json> <popups.json> <out>` | Renders the trimmed cut with pop-up text in one pass, keeping HDR (iPhone HLG footage only). Drawing code and an example list: `templates/popups/` |
| `transcribe <file> [mixed\|auto\|ta\|en] [turbo\|fast-en]` | whisper.cpp to `.srt` + `.json`; the log goes to `.whisper.log` |
| `transcribe-mixed <wav> <prefix> <model> [--gap 0.2]` | Used by `transcribe … mixed`: splits at pauses, detects the language per sentence, stitches the results |
| `whisper-to-captions <whisper.json> [out]` | Word-level Remotion captions; safely rejoins Tamil letters split across tokens |
| `render-short <project> <video> <captions> [out] [props-json]` | Renders the Remotion `Short` template with the project folder as the public dir |
| `fetch-ref <url>` | yt-dlp: reference video + info + subtitles into `references/` |
| `check-updates` | Shows outdated tools; changes nothing |

## Templates

- **`templates/remotion`**: composition `Short` (1080×1920, 30 fps), in `src/Short.tsx`. Plays the clip
  full-frame with word-by-word captions: Inter for Latin text, Noto Sans Tamil for Tamil text, white with a
  black outline, current word highlighted (default yellow), centred at **72% of the height (on the chest)**, max 3
  words and 2 lines per page, in a text area 66% of the width; a pause over 350 ms starts a new page. A single word
  too wide for the text area shrinks to fit. Duration comes from the video automatically. Preview:
  `cd templates/remotion && npm run dev`.
- **`templates/hyperframes`**: blank portrait HTML composition (GSAP timeline). Copy it into the day's
  `work/` folder before editing, then run `npx --prefix "$YEA_ROOT/templates/hyperframes" hyperframes render -o <out.mp4>`
  from the copy. Its own `CLAUDE.md`/`AGENTS.md` explain the composition rules.

Measured speed on this Mac: transcribing ~9 s of speech takes ~3 s; a 9-second Remotion render takes ~35 s;
a 3-second HyperFrames title takes ~4 s.

## Captions and language rules

- **Use Whisper's raw output as it comes.** Tamil speech appears in Tamil script, English in English. Do
  **not** convert to Tanglish (Tamil in English letters) or translate anything unless the creator asks for
  that video.
- **Tanglish is an optional, on-request step.** When asked, rewrite the caption text into Tanglish, keep
  every timestamp unchanged, and save it as a separate file (e.g. `captions/<name>.tanglish.json`). Never
  overwrite the raw Whisper output.
- Whisper struggles with code-switching: in mixed audio it may write English words in Tamil script or
  briefly "translate" a phrase. Point out suspicious lines to the creator, and let them review captions
  before the final render.
- Tamil captions use Noto Sans Tamil (already loaded by the Remotion template). Whisper's Tamil spelling is
  often off (2026-12-19 test: low-confidence words were all Tamil), so always show the Tamil lines to the
  creator before the final render.

## Creator's style choices

- **Subtitles go on the chest, centred at 72% of the height** (`captionY` 0.72, the template default; confirmed by
  the creator on 2026-12-27, replacing the earlier "above the head" 17%). Use it for every video without asking
  again. It depends on the framing below: if the chin is lower than about 58%, check frames before rendering.
  See "Subtitle position and framing" for the measurements.
- **The cut feel: never trim inside a flow, snappy heads, breathing tails.** See "Trimming: the flow rules". This
  replaces the earlier 0.12 s / 0.35 s / 0.45 s setting (Skydive Safety Short, 2026-12-21), which also cut pauses
  inside flows and felt laggy between them.
- **Keep the recorded audio as it is: the original wins.** (Tested on the Skydive Safety Short, 2026-12-21.)
  Every FFmpeg audio tool that runs without installing anything was tried, alone and together: `highpass`,
  `afftdn` and `anlmdn` (noise reduction), `agate`, `equalizer` (mud cut, clarity boost), `deesser`,
  `speechnorm` (evening out volume), `acompressor`, `dialoguenhance` and `loudnorm` (YouTube's −14 LUFS).
  Watching them matched to the video, the creator preferred the original over every one of them. Noise
  reduction sounded worst and `speechnorm` made the background pump; the rest were too subtle to beat the
  original. Their recordings are already clean (room noise about 20 dB below the voice). So don't add audio
  processing or suggest it: only cut the audio and re-encode it. Revisit only if the creator asks.

- **Pop-up text for keywords and formulas:** the yellow and black style in "Pop-up text" below. The creator loved it
  (Prayers & God Short) and wants it as the standard for all videos.

## Pop-up text (keywords and formulas)

Approved by the creator on 2026-12-27. In plain words: **"big, heavy yellow text with a thick black outline, at the top of
the frame, that pops in with a small bounce and fades out."** Made by `add-popups`.

| Part | Setting |
|---|---|
| Font | **Inter, ExtraBold (800)**, the same font as the captions, from `templates/popups/Inter-ExtraBold.ttf`. The creator switched to it on 2026-12-27 because it is free to use in videos; the Prayers & God pop-ups used SF Pro Heavy, which looks very similar |
| Size | 165 px for a word, 190 px for a short formula such as F = ma; wide text shrinks to fit |
| Fill | Warm yellow. On HLG footage the code values are 0.874, 0.832, 0.366 (a first, duller yellow was rejected) |
| Outline (stroke) | Solid black, rounded corners, 13 px visible around each letter. It is not a shadow or a glow |
| Position | Centred, middle of the text at **16.5%** from the top, so it stays clear of subtitles at 72% |
| Entrance ("pop-in") | 0.2 s: 55% size, 85%, 106%, 109%, 105%, 100%, while fading in. The overshoot makes the bounce |
| Exit | 0.17 s fade-out, no size change |
| Sound | None |

- **Same animation for every pop-up.**
- **Timing:** appears when the word is said and stays until that point is finished, ending in a natural pause. Propose times
  from the transcript; the creator adjusts them.
- **Use sparingly:** only the key words or formulas (3 in a 2:44 video), each shown once. Write equations as equations.
- With this framing the text covers some hair, which the creator accepted. Check frames so it never covers the eyes.

## Subtitle position and framing (tested 2026-12-27)

Worked out from four test framings and a private test upload, checked in YouTube on a computer and on the
creator's iPhone. Percentages are measured from the top of the video (0% = top, 100% = bottom).

**What the subtitle number means:** `captionY` is the **middle** of the subtitle block, not its top or bottom. Two
lines reach about 4.5% above and below it, so 72% covers roughly 67.5% to 76.5%.

**How the creator frames the shot** (the "shot 4" framing):
- About a **6% gap** between the top of the hair and the top of the frame (creator's range: 2% to 7%).
- Chin at about **55%**, just past the middle, so the chest is free for subtitles.
- With this framing there is no room above the head: subtitles there cover the hair.
- Hands raised to chest height can touch the bottom of the text. The text is drawn on top, so it stays readable.

**What YouTube covers:**

| | Phone app | Computer (youtube.com) |
|---|---|---|
| Channel picture and name | On the video: picture 80% to 84%, name centred at 82% | Left of the video, not on it |
| Video title | On the video, at about 86% | Left of the video, not on it |
| Like / Comment / Save / Share | On the video, from 84% across, starting about 54% down | Right of the video, not on it |
| Top | "Shorts" label and search icon over the hair, at about 11% | Play, volume and menu buttons in the top corners |
| Sides | About 4% cropped off each side on this tall iPhone | Nothing cropped |

So on a computer nothing blocks the subtitles: **the phone app sets the limits**. Never judge placement from a
desktop screenshot alone.

**What was tried:**

| Position | Result |
|---|---|
| 13%, 17% (above the head) | Covers the hair in this framing |
| 62% | Too close to the chin |
| 67% | Clear of YouTube's UI, but hugs the neck |
| 70% | Good, but the top line still touches the skin at the neckline |
| **72%** | **Chosen: fully on the T-shirt, about 3.5% above the channel picture** |
| 73% | Only about 2.5% above the channel picture |
| 75% | Too low: two lines would practically touch the channel picture (calculated, not rendered) |

**Keep in mind:**
- Suggest **one-line titles**. An extra title line probably pushes the channel name up by about 3%, almost to the
  subtitles (estimated, not tested).
- The text area is 66% of the width because at 78% long lines ended right beside the Comment button.
- 67% was checked in the real phone app; 72% was checked on a mock-up built from that phone screenshot. If YouTube
  changes its layout, get a new phone screenshot and measure again.

## Lessons learned (do not repeat these mistakes)

From the first real test recording (2026-12-19, iPhone, English + Tamil, long pauses):

- **Measure silence by average loudness, never peaks** (used for placing heads and tails, not for choosing where to
  cut). FFmpeg's `silencedetect`
  looks at individual sample peaks, so breaths, lip clicks and chair noise between sentences (about −42 dB
  against −28 dB speech) counted as "speech" and two silent gaps survived the first draft. `trim-silence` now
  measures RMS loudness in 50 ms windows (default `--noise -35`). Keep it that way; don't swap in
  `silencedetect` or a peak-based threshold.
- **Never cut right where a word's loudness drops: word endings fade out slowly.** (Skydive Safety Short,
  2026-12-21.) With 0.12 s of padding after each phrase, the trimmer clipped the soft "f" of "safe" and the
  "-ty" of "safety": the fading tail is quieter than `--noise` and was read as silence. The creator heard
  it straight away. So find where the last word really fades to room noise, then add the tail from the flow rules. To
  find suspect endings, check high-frequency loudness (`highpass=f=2000` + `astats`) for sound above −50 dB just past
  each `end`; a breath or lip click there is fine to leave out.
- **Silencedetect can report one long pause as two back-to-back ones.** `trim-silence` now merges touching
  silences and drops sub-0.1 s blips, so no slivers of dead air are left. Keep that logic.
- **Mixed English/Tamil needs per-sentence language detection.** Whisper decides one language per 30 s
  window. On a mostly-English clip, `auto` picks English and either garbles the Tamil sentence into
  English words or **drops it entirely**. `transcribe … mixed` splits at pauses and detects each sentence
  separately. On trimmed video the pauses are only ~0.24 s, so the split gap must stay at 0.2 s (at 0.8 s
  the whole clip was one chunk and the Tamil sentence vanished).
- **iPhone .MOV files** carry a second (spatial) audio track and rotation metadata. The scripts map the first
  audio track (`0:a:0`) explicitly, and FFmpeg auto-rotates, so portrait clips come out 1080×1920.

## YouTube Shorts output spec

- 1080×1920 (9:16), 30 fps, H.264 + AAC, `-movflags +faststart`
- Shorts can be up to 3 minutes; keep the hook in the first 1–2 seconds
- Keep captions and key visuals inside the safe zone: avoid the bottom 20% and the right 16% (YouTube's phone UI,
  measured in "Subtitle position and framing")

## Rules for Claude

- Never modify or delete anything in `raw/`, `models/` or `assets/` without asking.
- Don't install new global tools; if something is missing, say so and ask.
- Keep `templates/` generic: per-video changes go in the day's project folder.
- When something in this pipeline proves to work well (a caption style, trim settings, a HyperFrames block),
  propose adding it to this file or to `templates/` so tomorrow starts from it.

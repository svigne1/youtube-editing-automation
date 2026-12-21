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
2. **Ask about anything not stated**: language (English / Tamil / mixed), target length, style, and any
   reference video. Record the answers in `notes.md`.
3. **(Optional) Study a reference:** `fetch-ref <url>`, then inspect it (ffprobe, frames extracted with
   ffmpeg, its subtitles) for hook timing, cut frequency and caption style.
4. **Cut dead air:** `trim-silence raw/<clip> work/<clip>-trimmed.mp4`. Run with `--dry-run` first to see
   the segments it will keep. Silence is judged by average loudness (default `--noise -35` dB), so breaths and clicks between sentences get cut. Raise `--noise` toward -30 in noisy rooms, lower toward -40 if quiet words get cut; lower `--min-silence` for tighter
   pacing (never `--end-pad`: see "Lessons learned"). Cut mistakes and retakes by looking at the transcript, then trim with ffmpeg.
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

## Scripts (`bin/`)

| Script | What it does |
|---|---|
| `env.sh` | Source first: Node 22 + `bin/` on PATH, model paths |
| `new-short <slug>` | Creates `projects/<today>-<slug>/` with raw, work, captions, out and notes.md |
| `trim-silence <in> <out> [--noise -35] [--min-silence 0.45] [--pad 0.12] [--end-pad 0.35] [--dry-run] [--segments keep.json]` | Cuts dead air (judged by average loudness) and re-encodes. `--segments` renders a hand-edited `--dry-run` list instead of detecting |
| `transcribe <file> [mixed\|auto\|ta\|en] [turbo\|fast-en]` | whisper.cpp to `.srt` + `.json`; the log goes to `.whisper.log` |
| `transcribe-mixed <wav> <prefix> <model> [--gap 0.2]` | Used by `transcribe … mixed`: splits at pauses, detects the language per sentence, stitches the results |
| `whisper-to-captions <whisper.json> [out]` | Word-level Remotion captions; safely rejoins Tamil letters split across tokens |
| `render-short <project> <video> <captions> [out] [props-json]` | Renders the Remotion `Short` template with the project folder as the public dir |
| `fetch-ref <url>` | yt-dlp: reference video + info + subtitles into `references/` |
| `check-updates` | Shows outdated tools; changes nothing |

## Templates

- **`templates/remotion`**: composition `Short` (1080×1920, 30 fps), in `src/Short.tsx`. Plays the clip
  full-frame with word-by-word captions: Inter for Latin text, Noto Sans Tamil for Tamil text, white with a
  black outline, current word highlighted (default yellow), centred at **17% of the height (above the head)**, max 3
  words per page; a pause over 350 ms starts a new page. Duration comes from the video automatically. Preview:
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

- **Subtitles go above the head** (`captionY` 0.17, the template default). Lower placements covered the
  mouth (62%), and on the chest (75%) they still touched the chin and spilled into YouTube's bottom UI.
  Only move them for a specific video if the creator asks, e.g. when the framing leaves no room above the head.
- **The cut feel: 0.12 s before each phrase, 0.35 s after it, and pauses of 0.45 s or more removed.**
  (Confirmed by the creator on 2026-12-21 after the Skydive Safety Short: "I couldn't cut it this accurately,
  this precise, and I have always been trying to cut it this way.") These are the `trim-silence` defaults
  (`--pad 0.12`, `--end-pad 0.35`, `--min-silence 0.45`), and they work because speech is lopsided. Words
  *start* sharply, so a short 0.12 s lead-in keeps the cut into each sentence snappy. Words *end* slowly: the
  last sound fades out over a few tenths of a second and the room echo trails after it, so a 0.35 s tail lets
  every sentence finish and "breathe" before the next one starts. The video still moves fast, because every
  pause of 0.45 s or more is cut, but it doesn't sound cut. Keep these numbers for every video. If the creator
  wants tighter pacing, lower `--min-silence`; never shorten `--end-pad`, which brings back abrupt, clipped cuts.
- **Keep the recorded audio as it is: the original wins.** (Tested on the Skydive Safety Short, 2026-12-21.)
  Every FFmpeg audio tool that runs without installing anything was tried, alone and together: `highpass`,
  `afftdn` and `anlmdn` (noise reduction), `agate`, `equalizer` (mud cut, clarity boost), `deesser`,
  `speechnorm` (evening out volume), `acompressor`, `dialoguenhance` and `loudnorm` (YouTube's −14 LUFS).
  Watching them matched to the video, the creator preferred the original over every one of them. Noise
  reduction sounded worst and `speechnorm` made the background pump; the rest were too subtle to beat the
  original. Their recordings are already clean (room noise about 20 dB below the voice). So don't add audio
  processing or suggest it: only cut the audio and re-encode it. Revisit only if the creator asks.

## Lessons learned (do not repeat these mistakes)

From the first real test recording (2026-12-19, iPhone, English + Tamil, long pauses):

- **Silence detection must use average loudness, never peak-based detection.** FFmpeg's `silencedetect`
  looks at individual sample peaks, so breaths, lip clicks and chair noise between sentences (about −42 dB
  against −28 dB speech) counted as "speech" and two silent gaps survived the first draft. `trim-silence` now
  measures RMS loudness in 50 ms windows (default `--noise -35`). Keep it that way; don't swap in
  `silencedetect` or a peak-based threshold. Before cutting, check the `--dry-run` output: the number of kept
  segments should roughly match the number of sentences or phrases spoken. If there are extra short
  segments (under ~0.8 s) between sentences, they are probably noise: inspect them (RMS per 0.1 s via
  `astats`) rather than keeping them.
- **Never cut right where a word's loudness drops: word endings fade out slowly.** (Skydive Safety Short,
  2026-12-21.) With 0.12 s of padding after each phrase, the trimmer clipped the soft "f" of "safe" and the
  "-ty" of "safety": the fading tail is quieter than `--noise` and was read as silence. The creator heard
  it straight away. `trim-silence` now keeps `--end-pad 0.35` after each phrase (and still `--pad 0.12`
  before). Don't lower `--end-pad` below ~0.3 to tighten pacing; lower `--min-silence` instead. If a word
  ending is still clipped, find its time in the original, run `--dry-run > work/segments.json`, move that
  `end` later by hand and render with `--segments work/segments.json`. To find every suspect cut at once,
  check high-frequency loudness (`highpass=f=2000` + `astats`) for sound above −50 dB just past each `end`.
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
- Keep captions and key visuals inside the safe zone: avoid the bottom ~20% and right ~15% (YouTube UI)

## Rules for Claude

- Never modify or delete anything in `raw/`, `models/` or `assets/` without asking.
- Don't install new global tools; if something is missing, say so and ask.
- Keep `templates/` generic: per-video changes go in the day's project folder.
- When something in this pipeline proves to work well (a caption style, trim settings, a HyperFrames block),
  propose adding it to this file or to `templates/` so tomorrow starts from it.

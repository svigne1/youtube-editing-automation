import {AbsoluteFill, OffthreadVideo, Sequence, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import type {Caption} from '@remotion/captions';

type Page = {startMs: number; endMs: number; words: Caption[]};

const FONT_SIZE = 84;
const WORD_MARGIN_EM = 0.14; // on each side of a word
// 66% of 1080 px. On a phone, YouTube's Like/Comment/Share column starts 84% across; centred text this wide ends at 83%.
const TEXT_WIDTH = 713;
const MAX_LINES = 2; // a third line would run into the channel name on phones

type Measure = (text: string) => number; // width of one word in px, margins included

const lineCount = (words: Caption[], measure: Measure) => {
  let lines = 1;
  let x = 0;
  for (const w of words) {
    const width = measure(w.text.trim());
    if (x > 0 && x + width > TEXT_WIDTH) {
      lines++;
      x = 0;
    }
    x += width;
  }
  return lines;
};

// Group words into pages of at most `max` words and MAX_LINES lines; a pause over 350 ms also starts a new page.
const toPages = (caps: Caption[], max: number, measure: Measure): Page[] => {
  const pages: Page[] = [];
  for (const c of caps) {
    const last = pages[pages.length - 1];
    if (
      !last ||
      last.words.length >= max ||
      c.startMs - last.endMs > 350 ||
      lineCount([...last.words, c], measure) > MAX_LINES
    ) {
      pages.push({startMs: c.startMs, endMs: c.endMs, words: [c]});
    } else {
      last.words.push(c);
      last.endMs = c.endMs;
    }
  }
  return pages;
};
import {loadFont as loadInter} from '@remotion/google-fonts/Inter';
import {loadFont as loadTamil} from '@remotion/google-fonts/NotoSansTamil';
import {z} from 'zod';
import {useEffect, useMemo, useState} from 'react';

const {fontFamily: inter, waitUntilDone: interReady} = loadInter('normal', {weights: ['800'], subsets: ['latin']});
const {fontFamily: tamil, waitUntilDone: tamilReady} = loadTamil('normal', {weights: ['800'], subsets: ['tamil']});
// Latin glyphs come from Inter, Tamil glyphs fall through to Noto Sans Tamil: mixed lines render correctly.
const FONT_STACK = `${inter}, ${tamil}, sans-serif`;

const measureWord: Measure = (text) => {
  const ctx = document.createElement('canvas').getContext('2d')!;
  ctx.font = `800 ${FONT_SIZE}px ${FONT_STACK}`;
  return ctx.measureText(text).width + 2 * WORD_MARGIN_EM * FONT_SIZE;
};

export const shortSchema = z.object({
  videoSrc: z.string(),
  captionsSrc: z.string(),
  captions: z.array(z.any()),
  highlightColor: z.string(),
  captionY: z.number().min(0).max(1), // vertical centre of captions, fraction of height
  wordsPerPage: z.number().int().min(1).max(8),
});
export type ShortProps = z.infer<typeof shortSchema>;

const resolve = (p: string) => (/^https?:\/\//.test(p) ? p : staticFile(p));

const CaptionPage: React.FC<{page: Page; color: string; y: number}> = ({page, color, y}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const nowMs = page.startMs + (frame / fps) * 1000;
  // A single word wider than the text area shrinks to fit.
  const widest = Math.max(...page.words.map((w) => measureWord(w.text.trim())));
  const fontSize = FONT_SIZE * Math.min(1, TEXT_WIDTH / widest);
  return (
    <AbsoluteFill style={{justifyContent: 'flex-start', alignItems: 'center'}}>
      <div
        style={{
          position: 'absolute',
          top: `${y * 100}%`,
          transform: 'translateY(-50%)',
          width: TEXT_WIDTH,
          textAlign: 'center',
          fontFamily: FONT_STACK,
          fontWeight: 800,
          fontSize,
          lineHeight: 1.15,
          color: 'white',
          WebkitTextStroke: '10px black',
          paintOrder: 'stroke',
          textShadow: '0 6px 18px rgba(0,0,0,0.55)',
        }}
      >
        {page.words.map((w, i) => {
          const active = nowMs >= w.startMs && nowMs < w.endMs;
          return (
            <span key={i} style={{color: active ? color : 'white', display: 'inline-block', margin: `0 ${WORD_MARGIN_EM}em`}}>
              {w.text.trim()}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

export const Short: React.FC<ShortProps> = ({videoSrc, captions, highlightColor, captionY, wordsPerPage}) => {
  const {fps} = useVideoConfig();
  // Words can only be measured once the fonts have loaded, so hold the render until then.
  const [fontsReady, setFontsReady] = useState(false);
  const [handle] = useState(() => delayRender('Loading caption fonts'));
  useEffect(() => {
    Promise.all([interReady(), tamilReady()]).then(() => {
      setFontsReady(true);
      continueRender(handle);
    });
  }, [handle]);
  const pages = useMemo(
    () => (fontsReady ? toPages(captions as Caption[], wordsPerPage, measureWord) : []),
    [captions, wordsPerPage, fontsReady],
  );

  return (
    <AbsoluteFill style={{backgroundColor: 'black'}}>
      {videoSrc ? <OffthreadVideo src={resolve(videoSrc)} style={{width: '100%', height: '100%', objectFit: 'cover'}} /> : null}
      {pages.map((page, i) => {
        const from = Math.round((page.startMs / 1000) * fps);
        // Keep the page up until the next one starts (or 400 ms after its last word, whichever is first).
        const until = Math.min(pages[i + 1]?.startMs ?? Infinity, page.endMs + 400);
        const dur = Math.max(1, Math.round((until / 1000) * fps) - from);
        return (
          <Sequence key={i} from={from} durationInFrames={dur} layout="none">
            <CaptionPage page={page} color={highlightColor} y={captionY} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};

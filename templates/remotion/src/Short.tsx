import {AbsoluteFill, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import type {Caption} from '@remotion/captions';

type Page = {startMs: number; endMs: number; words: Caption[]};

// Group words into pages of at most `max` words; a pause longer than 350 ms also starts a new page.
const toPages = (caps: Caption[], max: number): Page[] => {
  const pages: Page[] = [];
  for (const c of caps) {
    const last = pages[pages.length - 1];
    if (!last || last.words.length >= max || c.startMs - last.endMs > 350) {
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
import {useMemo} from 'react';

const {fontFamily: inter} = loadInter('normal', {weights: ['800'], subsets: ['latin']});
const {fontFamily: tamil} = loadTamil('normal', {weights: ['800'], subsets: ['tamil']});
// Latin glyphs come from Inter, Tamil glyphs fall through to Noto Sans Tamil: mixed lines render correctly.
const FONT_STACK = `${inter}, ${tamil}, sans-serif`;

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
  return (
    <AbsoluteFill style={{justifyContent: 'flex-start', alignItems: 'center'}}>
      <div
        style={{
          position: 'absolute',
          top: `${y * 100}%`,
          transform: 'translateY(-50%)',
          width: '78%', // leaves the right-hand YouTube UI column clear
          textAlign: 'center',
          fontFamily: FONT_STACK,
          fontWeight: 800,
          fontSize: 84,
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
            <span key={i} style={{color: active ? color : 'white', display: 'inline-block', margin: '0 0.14em'}}>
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
  const pages = useMemo(() => {
    return toPages(captions as Caption[], wordsPerPage);
  }, [captions, wordsPerPage]);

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

import {Composition, staticFile} from 'remotion';
import {parseMedia} from '@remotion/media-parser';
import type {Caption} from '@remotion/captions';
import {Short, shortSchema, type ShortProps} from './Short';

const FPS = 30;

// Paths in props are relative to the --public-dir (bin/render-short points it at the day's project folder).
const resolve = (p: string) => (/^https?:\/\//.test(p) ? p : staticFile(p));

export const RemotionRoot: React.FC = () => (
  <Composition
    id="Short"
    component={Short}
    schema={shortSchema}
    fps={FPS}
    width={1080}
    height={1920}
    durationInFrames={FPS * 10}
    defaultProps={{
      videoSrc: '',
      captionsSrc: '',
      captions: [] as Caption[],
      highlightColor: '#FFD400',
      captionY: 0.72, // on the chest: below the neckline, above the channel name on phones (creator choice, 2026-12-27)
      wordsPerPage: 3,
    } satisfies ShortProps}
    calculateMetadata={async ({props}) => {
      let captions = props.captions;
      if (props.captionsSrc) {
        captions = (await (await fetch(resolve(props.captionsSrc))).json()) as Caption[];
      }
      let durationInFrames = FPS * 10;
      if (props.videoSrc) {
        const {slowDurationInSeconds} = await parseMedia({
          src: resolve(props.videoSrc),
          fields: {slowDurationInSeconds: true},
          acknowledgeRemotionLicense: true,
        });
        durationInFrames = Math.max(1, Math.round(slowDurationInSeconds * FPS));
      }
      return {durationInFrames, props: {...props, captions}};
    }}
  />
);

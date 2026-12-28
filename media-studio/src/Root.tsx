import React from 'react';
import { Composition, Still } from 'remotion';
import { FRAMES } from './tokens';
import {
  PlayFeatureGraphic,
  StoreScreenshot,
  type DeviceFormat,
} from './stills/StoreScreenshot';
import { NetaPromoVideo } from './video/NetaPromoVideo';

const DEVICES: Array<{ id: DeviceFormat; width: number; height: number }> = [
  { id: 'iphone69', width: 1320, height: 2868 },
  { id: 'ipad13', width: 2064, height: 2752 },
  { id: 'playPhone', width: 1080, height: 1920 },
];

export const RemotionRoot: React.FC = () => (
  <>
    {DEVICES.map((device) =>
      FRAMES.map((frame) => (
        <Still
          key={`${device.id}-${frame.slug}`}
          id={`${device.id}-${frame.slug}`}
          component={StoreScreenshot}
          width={device.width}
          height={device.height}
          defaultProps={{ screenId: frame.id, format: device.id }}
        />
      )),
    )}

    <Still
      id="play-feature-graphic"
      component={PlayFeatureGraphic}
      width={1024}
      height={500}
    />

    <Composition
      id="NetaAppPreview69"
      component={NetaPromoVideo}
      durationInFrames={900}
      fps={30}
      width={886}
      height={1920}
      defaultProps={{ variant: 'appPreview' as const }}
    />

    <Composition
      id="NetaReels9x16"
      component={NetaPromoVideo}
      durationInFrames={900}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{ variant: 'reels' as const }}
    />
  </>
);

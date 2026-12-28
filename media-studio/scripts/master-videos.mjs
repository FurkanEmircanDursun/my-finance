import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';

const require = createRequire(import.meta.url);
const __dirname = dirname(fileURLToPath(import.meta.url));
const STUDIO = resolve(__dirname, '..');
const ROOT = resolve(STUDIO, '..');
const OUT = resolve(STUDIO, 'out');
const PREVIEW_DIR = resolve(ROOT, 'store_release/app-store/tr-TR/previews');
const SOCIAL_DIR = resolve(ROOT, 'store_release/social');

const EDGE_TTS = existsSync(resolve(homedir(), '.local/bin/edge-tts.exe'))
  ? resolve(homedir(), '.local/bin/edge-tts.exe')
  : 'edge-tts';

const VOICEOVER_SCRIPT =
  'Banka şifresi istemeden paranın en net hâli. ' +
  'On Türk bankasının PDF ekstreleri cihazında okunur, sunucuya gitmez. ' +
  'Nakit akışı Sankey ile her kuruş görünür. ' +
  'Faiz radarı aidat ve vergi sızıntısını yakalar. ' +
  'On iki aylık şelaleyle geleceğini ölç, tek dokunuşla gizle. ' +
  'Neta. Reklamsız, iOS ve Android için.';

function probeDuration(file) {
  const out = execFileSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', file],
    { encoding: 'utf8' },
  );
  return parseFloat(out.trim());
}

async function main() {
  await mkdir(OUT, { recursive: true });
  await mkdir(PREVIEW_DIR, { recursive: true });
  await mkdir(SOCIAL_DIR, { recursive: true });

  const { bundle } = require('@remotion/bundler');
  const { selectComposition, renderMedia } = require('@remotion/renderer');

  console.log('Bundling Remotion studio for video...');
  const serveUrl = await bundle({
    entryPoint: resolve(STUDIO, 'src/index.ts'),
    onProgress: () => {},
  });

  const rawPreview = resolve(OUT, 'raw-app-preview-69.mp4');
  const rawReels = resolve(OUT, 'raw-reels-9x16.mp4');

  console.log('Rendering NetaAppPreview69 (886x1920, 900f @ 30fps)...');
  const compPreview = await selectComposition({ serveUrl, id: 'NetaAppPreview69' });
  await renderMedia({
    composition: compPreview,
    serveUrl,
    codec: 'h264',
    pixelFormat: 'yuv420p',
    outputLocation: rawPreview,
    overwrite: true,
  });

  console.log('Rendering NetaReels9x16 (1080x1920, 900f @ 30fps)...');
  const compReels = await selectComposition({ serveUrl, id: 'NetaReels9x16' });
  await renderMedia({
    composition: compReels,
    serveUrl,
    codec: 'h264',
    pixelFormat: 'yuv420p',
    outputLocation: rawReels,
    overwrite: true,
  });

  // Synthesize calm stereo 48kHz ambient bed + subtle tactile UI clicks at scene cuts (0, 4.5, 10.5, 16.5, 21.5, 26.0s)
  const ambientWav = resolve(OUT, 'ui-ambient-30s.wav');
  console.log('Synthesizing minimal stereo ambient bed + tactile UI clicks...');
  const clickFilter = [
    // Subtle warm drone chord (C3 + G3 + E4 low volume, gentle fade in/out)
    `sine=frequency=130.81:sample_rate=48000:duration=30[d1]`,
    `sine=frequency=196.00:sample_rate=48000:duration=30[d2]`,
    `sine=frequency=329.63:sample_rate=48000:duration=30[d3]`,
    `[d1][d2][d3]amix=inputs=3:normalize=0,lowpass=f=680,volume=0.055,afade=t=in:st=0:d=1.2,afade=t=out:st=28.0:d=2.0,pan=stereo|c0=0.95*c0|c1=1.05*c0[bed]`,
    // Subtle soft UI tick pulses at transitions
    `aevalsrc='0.14*sin(2*PI*980*t)*exp(-48*t)':s=48000:d=0.12[tick0]`,
    `[tick0]asplit=6[t0][t1][t2][t3][t4][t5]`,
    `[t0]adelay=200|200[c0]`,
    `[t1]adelay=4500|4500[c1]`,
    `[t2]adelay=10500|10500[c2]`,
    `[t3]adelay=16500|16500[c3]`,
    `[t4]adelay=21500|21500[c4]`,
    `[t5]adelay=26000|26000[c5]`,
    `[c0][c1][c2][c3][c4][c5]amix=inputs=6:normalize=0,pan=stereo|c0=c0|c1=c0,highpass=f=300,lowpass=f=2800[ticks]`,
    `[bed][ticks]amix=inputs=2:duration=first:normalize=0,apad=whole_dur=30[aout]`,
  ].join(';');

  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-filter_complex', clickFilter,
      '-map', '[aout]',
      '-t', '30.000',
      '-ar', '48000',
      '-ac', '2',
      ambientWav,
    ],
    { stdio: 'pipe' },
  );

  // Output 1: App Store App Preview (886x1920, H.264 High@4.0, yuv420p, 30fps, <=10M, AAC 48kHz stereo 256k, NO voiceover)
  const finalPreview = resolve(PREVIEW_DIR, 'neta-app-preview-iphone-69.mp4');
  console.log('Mastering App Store App Preview (minimal UI audio, no voiceover)...');
  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-i', rawPreview,
      '-i', ambientWav,
      '-map', '0:v:0',
      '-map', '1:a:0',
      '-vf', 'scale=in_range=full:out_range=limited,format=yuv420p',
      '-color_range', 'tv',
      '-colorspace', 'bt709',
      '-color_primaries', 'bt709',
      '-color_trc', 'bt709',
      '-c:v', 'libx264',
      '-profile:v', 'high',
      '-level', '4.0',
      '-preset', 'medium',
      '-b:v', '9M',
      '-maxrate', '10M',
      '-bufsize', '20M',
      '-pix_fmt', 'yuv420p',
      '-r', '30',
      '-c:a', 'aac',
      '-ar', '48000',
      '-ac', '2',
      '-b:a', '256k',
      '-movflags', '+faststart',
      '-t', '30.000',
      finalPreview,
    ],
    { stdio: 'pipe' },
  );

  // Output 2: Reels / Shorts 9:16 (1080x1920) with local edge-tts (tr-TR-AhmetNeural) + sidechaincompress auto-ducking
  const voMp3 = resolve(OUT, 'reels-vo-tr.mp3');
  console.log('Generating calm Turkish voiceover via edge-tts (tr-TR-AhmetNeural)...');
  execFileSync(
    EDGE_TTS,
    [
      '--voice', 'tr-TR-AhmetNeural',
      '--rate', '+8%',
      '--text', VOICEOVER_SCRIPT,
      '--write-media', voMp3,
    ],
    { stdio: 'pipe' },
  );
  const voDur = probeDuration(voMp3);
  console.log(`Voiceover duration: ${voDur.toFixed(2)}s`);

  const finalReels = resolve(SOCIAL_DIR, 'neta-promo-reels-9x16.mp4');
  console.log('Mastering Reels/Shorts 9:16 with sidechaincompress auto-ducking...');
  const duckFilter = [
    `[1:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=0.85[bg]`,
    `[2:a]aformat=sample_rates=48000:channel_layouts=stereo,adelay=350|350,volume=1.08,apad=whole_dur=30[vo]`,
    `[vo]asplit=2[vo_sc][vo_mix]`,
    `[bg][vo_sc]sidechaincompress=threshold=0.02:ratio=8:attack=50:release=400[ducked]`,
    `[ducked][vo_mix]amix=inputs=2:duration=first:normalize=0,afade=t=out:st=29.2:d=0.8[aout]`,
  ].join(';');

  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-i', rawReels,
      '-i', ambientWav,
      '-i', voMp3,
      '-filter_complex', duckFilter,
      '-map', '0:v:0',
      '-map', '[aout]',
      '-vf', 'scale=in_range=full:out_range=limited,format=yuv420p',
      '-color_range', 'tv',
      '-colorspace', 'bt709',
      '-color_primaries', 'bt709',
      '-color_trc', 'bt709',
      '-c:v', 'libx264',
      '-profile:v', 'high',
      '-preset', 'medium',
      '-crf', '18',
      '-pix_fmt', 'yuv420p',
      '-r', '30',
      '-c:a', 'aac',
      '-ar', '48000',
      '-ac', '2',
      '-b:a', '192k',
      '-movflags', '+faststart',
      '-t', '30.000',
      finalReels,
    ],
    { stdio: 'pipe' },
  );

  // Extract 6-scene contact sheets (2.0s, 7.5s, 13.5s, 19.0s, 24.0s, 28.0s)
  for (const [label, mp4] of [
    ['preview', finalPreview],
    ['reels', finalReels],
  ]) {
    const sheetPath = resolve(OUT, `contact-video-${label}.png`);
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-i', mp4,
        '-vf', "select='eq(n,60)+eq(n,225)+eq(n,405)+eq(n,570)+eq(n,720)+eq(n,840)',scale=320:-1,tile=3x2:padding=16:margin=16:color=0x0C0E12",
        '-frames:v', '1',
        sheetPath,
      ],
      { stdio: 'pipe' },
    );
    console.log(`Video contact sheet OK: ${sheetPath}`);
  }

  console.log('Both 30s videos mastered successfully.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

import { execFileSync } from 'node:child_process';
import { mkdir, rm } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const __dirname = dirname(fileURLToPath(import.meta.url));
const STUDIO = resolve(__dirname, '..');
const ROOT = resolve(STUDIO, '..');
const OUT = resolve(STUDIO, 'out/stills');

const SLUGS = [
  '01-kokpit-bakiye',
  '02-pdf-mutabakat',
  '03-nakit-akisi-sankey',
  '04-takvim-faiz-radari',
  '05-whatif-varliklar',
  '06-gizlilik-neta-pro',
];

const DESTS = {
  iphone69: resolve(ROOT, 'store_release/app-store/tr-TR/iphone-69'),
  ipad13: resolve(ROOT, 'store_release/app-store/tr-TR/ipad-13'),
  playPhone: resolve(ROOT, 'store_release/google-play/tr-TR/images/phoneScreenshots'),
};

const FEATURE_DEST = resolve(ROOT, 'store_release/google-play/tr-TR/images/featureGraphic.png');

async function main() {
  await mkdir(OUT, { recursive: true });
  for (const dir of Object.values(DESTS)) await mkdir(dir, { recursive: true });

  const { bundle } = require('@remotion/bundler');
  const { selectComposition, renderStill } = require('@remotion/renderer');

  console.log('Bundling Remotion studio...');
  const serveUrl = await bundle({
    entryPoint: resolve(STUDIO, 'src/index.ts'),
    onProgress: () => {},
  });

  const jobs = [];
  for (const [format, destDir] of Object.entries(DESTS)) {
    for (const slug of SLUGS) {
      jobs.push({
        id: `${format}-${slug}`,
        rawPath: resolve(OUT, `${format}-${slug}.png`),
        finalPath: resolve(destDir, `${slug}.png`),
      });
    }
  }
  jobs.push({
    id: 'play-feature-graphic',
    rawPath: resolve(OUT, 'play-feature-graphic.png'),
    finalPath: FEATURE_DEST,
  });

  for (const job of jobs) {
    console.log(`Rendering ${job.id}...`);
    const composition = await selectComposition({ serveUrl, id: job.id });
    await renderStill({
      composition,
      serveUrl,
      output: job.rawPath,
      imageFormat: 'png',
    });
  }

  // Convert all rendered PNGs to strict 24-bit RGB (no alpha) sRGB via Pillow and build contact sheets.
  const pyPayload = JSON.stringify({
    jobs: jobs.map((j) => ({ raw: j.rawPath, out: j.finalPath, id: j.id })),
    dests: DESTS,
    slugs: SLUGS,
    contactDir: resolve(STUDIO, 'out'),
  });

  const pyCode = `
import json, os, sys
from PIL import Image, ImageDraw

cfg = json.loads(sys.argv[1])
for j in cfg["jobs"]:
    im = Image.open(j["raw"]).convert("RGB")
    os.makedirs(os.path.dirname(j["out"]), exist_ok=True)
    im.save(j["out"], format="PNG", optimize=True)
    print(f"RGB OK: {os.path.basename(j['out'])} {im.size[0]}x{im.size[1]} {os.path.getsize(j['out'])}B")

def make_sheet(paths, out_path, thumb_w, cols=3, gap=24, bg=(12, 14, 18)):
    imgs = [Image.open(p).convert("RGB") for p in paths]
    ratio = imgs[0].height / imgs[0].width
    thumb_h = int(thumb_w * ratio)
    rows = (len(imgs) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * thumb_w + (cols + 1) * gap, rows * thumb_h + (rows + 1) * gap), bg)
    for i, im in enumerate(imgs):
        r, c = divmod(i, cols)
        resized = im.resize((thumb_w, thumb_h), Image.Resampling.LANCZOS)
        sheet.paste(resized, (gap + c * (thumb_w + gap), gap + r * (thumb_h + gap)))
    sheet.save(out_path, format="PNG", optimize=True)
    print(f"SHEET OK: {out_path} {sheet.size[0]}x{sheet.size[1]}")

for key, dest_dir in cfg["dests"].items():
    paths = [os.path.join(dest_dir, s + ".png") for s in cfg["slugs"]]
    tw = 420 if key == "ipad13" else 340
    make_sheet(paths, os.path.join(cfg["contactDir"], f"contact-{key}.png"), tw)
`;

  const out = execFileSync('python', ['-c', pyCode, pyPayload], { encoding: 'utf8' });
  console.log(out.trim());

  // Clean up superseded v4.0 screenshots (leave icon.png untouched!)
  const oldFiles = [
    resolve(ROOT, 'store_release/app-store/tr-TR/iphone-69/01-ornek-butce.jpg'),
    resolve(ROOT, 'store_release/app-store/tr-TR/ipad-13/01-ornek-butce.jpg'),
    resolve(ROOT, 'store_release/google-play/tr-TR/images/phoneScreenshots/01-ornek-butce.png'),
    resolve(ROOT, 'store_release/google-play/tr-TR/images/phoneScreenshots/02-nakit-akisi.png'),
    resolve(ROOT, 'store_release/google-play/tr-TR/images/phoneScreenshots/03-harcama-limiti.png'),
    resolve(ROOT, 'store_release/google-play/tr-TR/images/phoneScreenshots/04-harcama-kategorisi.png'),
  ];
  for (const f of oldFiles) {
    await rm(f, { force: true }).catch(() => {});
  }
  console.log('All 19 stills + 3 contact sheets ready.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

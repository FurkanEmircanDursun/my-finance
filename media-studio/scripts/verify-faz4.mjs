import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const STUDIO = resolve(__dirname, '..');
const ROOT = resolve(STUDIO, '..');

const failures = [];
const passes = [];
const ok = (msg) => { passes.push(msg); console.log(`PASS: ${msg}`); };
const fail = (msg) => { failures.push(msg); console.error(`FAIL: ${msg}`); };

function assert(cond, msg) {
  if (cond) ok(msg);
  else fail(msg);
}

// 1. ASO Limits & Rules
const appStoreMd = readFileSync(resolve(ROOT, 'store_release/APP_STORE_TR.md'), 'utf8');
const extractBlockAfter = (md, headingPrefix) => {
  const idx = md.indexOf(headingPrefix);
  if (idx === -1) return null;
  const sub = md.slice(idx);
  const m = sub.match(/```text\r?\n([\s\S]*?)\r?\n```/);
  return m ? m[1] : null;
};

const iosTitle = extractBlockAfter(appStoreMd, 'Ad (');
const iosSubtitle = extractBlockAfter(appStoreMd, 'Alt başlık (');
const iosPromo = extractBlockAfter(appStoreMd, 'Tanıtım metni (');
const iosKeywords = extractBlockAfter(appStoreMd, 'Anahtar kelimeler (');
const iosDesc = extractBlockAfter(appStoreMd, '\nAçıklama\n');

assert(iosTitle && iosTitle.length <= 30, `iOS title length ${iosTitle?.length}/30`);
assert(iosSubtitle && iosSubtitle.length <= 30, `iOS subtitle length ${iosSubtitle?.length}/30`);
assert(iosPromo && iosPromo.length <= 170, `iOS promo length ${iosPromo?.length}/170`);
assert(iosKeywords && iosKeywords.length <= 100, `iOS keywords length ${iosKeywords?.length}/100`);
assert(iosKeywords && !/\s/.test(iosKeywords), 'iOS keywords contain zero whitespace');
assert(iosDesc && iosDesc.length <= 4000, `iOS description length ${iosDesc?.length}/4000`);

const tokenize = (s) =>
  (s || '')
    .toLocaleLowerCase('tr-TR')
    .replace(/[^a-zçğıöşü0-9]+/gi, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
const allIosTokens = [
  ...tokenize(iosTitle),
  ...tokenize(iosSubtitle),
  ...(iosKeywords || '').split(',').map((s) => s.toLocaleLowerCase('tr-TR')),
];
const iosDupes = allIosTokens.filter((w, i) => allIosTokens.indexOf(w) !== i);
assert(iosDupes.length === 0, `iOS title/subtitle/keywords unique words (dupes: ${iosDupes.join(',') || 'none'})`);

const bannedBankTerms = ['akbank', 'garanti', 'iş bankası', 'vakıfbank', 'halkbank', 'qnb', 'enpara', 'albaraka', 'dünya katılım', 'tom bank'];
const kwLower = (iosKeywords || '').toLocaleLowerCase('tr-TR');
const foundBankInKw = bannedBankTerms.filter((b) => kwLower.includes(b));
assert(foundBankInKw.length === 0, `iOS keywords free of bank trademarks (${foundBankInKw.length})`);

const playTitle = readFileSync(resolve(ROOT, 'store_release/google-play/tr-TR/title.txt'), 'utf8').trim();
const playShort = readFileSync(resolve(ROOT, 'store_release/google-play/tr-TR/short_description.txt'), 'utf8').trim();
const playFull = readFileSync(resolve(ROOT, 'store_release/google-play/tr-TR/full_description.txt'), 'utf8').trim();
const playLog = readFileSync(resolve(ROOT, 'store_release/google-play/tr-TR/changelogs/default.txt'), 'utf8').trim();

assert(playTitle.length <= 30, `Play title length ${playTitle.length}/30`);
assert(playShort.length <= 80, `Play short desc length ${playShort.length}/80`);
assert(playShort.startsWith('Banka şifresi istemez · 10 TR bankası'), 'Play short desc leads with differentiator');
assert(playFull.length <= 4000, `Play full desc length ${playFull.length}/4000`);
assert(playLog.length <= 500, `Play changelog length ${playLog.length}/500`);
assert(!/\b(en iyi|#1|ücretsiz|hemen indir|best|free)\b/i.test(playTitle), 'Play title free of prohibited claims');

// 2. Zero "Mizan" traces & zero #A78BFA purple & zero hardcoded ₺ price in Screen 06 / Video
const walkFiles = (dir) => {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    if (statSync(p).isDirectory()) out.push(...walkFiles(p));
    else if (/\.(ts|tsx|md|txt|mjs)$/i.test(entry)) out.push(p);
  }
  return out;
};

const scanTargets = [
  resolve(ROOT, 'store_release/APP_STORE_TR.md'),
  resolve(ROOT, 'store_release/NETA_PRO_IAP_TR.md'),
  resolve(ROOT, 'store_release/MEDIA.md'),
  resolve(ROOT, 'store_release/google-play/tr-TR/title.txt'),
  resolve(ROOT, 'store_release/google-play/tr-TR/short_description.txt'),
  resolve(ROOT, 'store_release/google-play/tr-TR/full_description.txt'),
  resolve(ROOT, 'store_release/google-play/tr-TR/changelogs/default.txt'),
  resolve(ROOT, 'docs/NETA_LAUNCH_PLAYBOOK.md'),
  ...walkFiles(resolve(STUDIO, 'src')),
];

const mizanHits = [];
const purpleHits = [];
for (const file of scanTargets) {
  if (!existsSync(file)) { fail(`Missing expected file: ${file}`); continue; }
  const txt = readFileSync(file, 'utf8');
  if (/mizan/i.test(txt)) mizanHits.push(file);
  if (/#a78bfa/i.test(txt)) purpleHits.push(file);
}
assert(mizanHits.length === 0, `Zero Mizan traces in FAZ 4 deliverables (${mizanHits.length})`);
assert(purpleHits.length === 0, `Zero #A78BFA purple traces in FAZ 4 deliverables (${purpleHits.length})`);

// Check zero hardcoded ₺ price in ScreenGizlilik
const mockSrc = readFileSync(resolve(STUDIO, 'src/components/MockScreens.tsx'), 'utf8');
const gizlilikSlice = mockSrc.slice(mockSrc.indexOf('const ScreenGizlilik'));
assert(!/₺|\bTL\b/.test(gizlilikSlice), 'Screen 06 (Gizlilik & Neta Pro) contains zero hardcoded TL/₺ prices');

// Check zero "Hemen indir" CTA in video
const videoSrc = readFileSync(resolve(STUDIO, 'src/video/NetaPromoVideo.tsx'), 'utf8');
assert(!/hemen indir|şimdi indir|download now/i.test(videoSrc), 'Video free of prohibited download CTA');

// 3. Image dimensions, RGB mode (no alpha), file sizes via Python Pillow
const pyCheck = `
import json, os
from PIL import Image

specs = [
    ("store_release/app-store/tr-TR/iphone-69", 6, (1320, 2868), "RGB", 10 * 1024 * 1024),
    ("store_release/app-store/tr-TR/ipad-13", 6, (2064, 2752), "RGB", 10 * 1024 * 1024),
    ("store_release/google-play/tr-TR/images/phoneScreenshots", 6, (1080, 1920), "RGB", 8 * 1024 * 1024),
]
results = []
for rel, count, dim, mode, max_b in specs:
    d = os.path.join(os.getcwd(), rel)
    files = sorted([f for f in os.listdir(d) if f.lower().endswith((".png", ".jpg", ".jpeg"))])
    if len(files) != count:
        results.append({"ok": False, "msg": f"{rel}: expected {count} images, got {len(files)} ({files})"})
        continue
    bad = []
    for f in files:
        p = os.path.join(d, f)
        im = Image.open(p)
        sz = os.path.getsize(p)
        if im.size != dim or im.mode != mode or sz > max_b:
            bad.append(f"{f}={im.size},{im.mode},{sz}B")
    if bad:
        results.append({"ok": False, "msg": f"{rel}: invalid images {bad}"})
    else:
        results.append({"ok": True, "msg": f"{rel}: {count}x {dim[0]}x{dim[1]} {mode} verified"})

for rel, dim, mode, max_b in [
    ("store_release/google-play/tr-TR/images/featureGraphic.png", (1024, 500), "RGB", 1024 * 1024),
    ("store_release/google-play/tr-TR/images/icon.png", (512, 512), "RGBA", 1024 * 1024),
]:
    p = os.path.join(os.getcwd(), rel)
    im = Image.open(p)
    sz = os.path.getsize(p)
    ok = (im.size == dim and im.mode == mode and sz <= max_b)
    results.append({"ok": ok, "msg": f"{rel}: {im.size[0]}x{im.size[1]} {im.mode} {sz}B"})

print(json.dumps(results))
`;
const imgOut = execFileSync('python', ['-c', pyCheck], { cwd: ROOT, encoding: 'utf8' });
for (const r of JSON.parse(imgOut)) assert(r.ok, r.msg);

// 4. ffprobe video validation
function checkVideo(rel, expW, expH, maxBitrate) {
  const full = resolve(ROOT, rel);
  if (!existsSync(full)) { fail(`Missing video: ${rel}`); return; }
  const raw = execFileSync(
    'ffprobe',
    ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', full],
    { encoding: 'utf8' },
  );
  const info = JSON.parse(raw);
  const v = info.streams.find((s) => s.codec_type === 'video');
  const a = info.streams.find((s) => s.codec_type === 'audio');
  const dur = parseFloat(info.format.duration);
  const br = parseInt(info.format.bit_rate || '0', 10);
  const sz = parseInt(info.format.size || '0', 10);
  assert(
    v && v.codec_name === 'h264' && v.pix_fmt === 'yuv420p' && v.width === expW && v.height === expH && v.r_frame_rate === '30/1',
    `${rel} video stream: ${v?.codec_name} ${v?.pix_fmt} ${v?.width}x${v?.height} @ ${v?.r_frame_rate}`,
  );
  assert(
    a && a.codec_name === 'aac' && Number(a.sample_rate) === 48000 && a.channels === 2,
    `${rel} audio stream: ${a?.codec_name} ${a?.sample_rate}Hz ch=${a?.channels}`,
  );
  assert(dur >= 29.5 && dur <= 30.05, `${rel} duration: ${dur.toFixed(3)}s (target 29.5–30.05s)`);
  assert(br <= maxBitrate && sz < 500 * 1024 * 1024, `${rel} bitrate=${Math.round(br / 1000)}kbps size=${(sz / 1024 / 1024).toFixed(2)}MB`);
}

checkVideo('store_release/app-store/tr-TR/previews/neta-app-preview-iphone-69.mp4', 886, 1920, 12_000_000);
checkVideo('store_release/social/neta-promo-reels-9x16.mp4', 1080, 1920, 15_000_000);

console.log(`\nSummary: ${passes.length} passed, ${failures.length} failed.`);
if (failures.length > 0) process.exit(1);

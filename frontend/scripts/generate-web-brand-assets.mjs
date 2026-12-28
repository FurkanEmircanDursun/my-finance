import { spawn, execFileSync } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const PUBLIC_DIR = resolve(__dirname, '../public')
const MEDIA_DIR = resolve(PUBLIC_DIR, 'neta-media')
const CHROME_PATH = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const CDP_PORT = 9244

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function renderHtmlToPng(html, width, height, outPath) {
  const tmpProfile = resolve(__dirname, '../.tmp-asset-chrome-' + Date.now())
  await mkdir(tmpProfile, { recursive: true })
  const chrome = spawn(CHROME_PATH, [
    '--headless=new',
    `--remote-debugging-port=${CDP_PORT}`,
    `--user-data-dir=${tmpProfile}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    'about:blank',
  ], { stdio: 'ignore' })

  try {
    let page
    const deadline = Date.now() + 15000
    while (Date.now() < deadline) {
      try {
        const list = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json`)).json()
        page = list.find((t) => t.type === 'page')
        if (page) break
      } catch {}
      await sleep(200)
    }
    if (!page) throw new Error('Headless Chrome did not expose a CDP target')

    const ws = new WebSocket(page.webSocketDebuggerUrl)
    await new Promise((res, rej) => {
      ws.addEventListener('open', res, { once: true })
      ws.addEventListener('error', rej, { once: true })
    })
    let id = 0
    const pending = new Map()
    ws.addEventListener('message', (e) => {
      const m = JSON.parse(e.data)
      if (m.id && pending.has(m.id)) {
        const { resolve: r, reject: j } = pending.get(m.id)
        pending.delete(m.id)
        if (m.error) j(new Error(m.error.message))
        else r(m.result)
      }
    })
    const send = (method, params = {}) => new Promise((r, j) => {
      const cid = ++id
      pending.set(cid, { resolve: r, reject: j })
      ws.send(JSON.stringify({ id: cid, method, params }))
    })

    await send('Page.enable')
    await send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: false,
    })
    const dataUrl = 'data:text/html;charset=utf-8,' + encodeURIComponent(html)
    await send('Page.navigate', { url: dataUrl })
    await sleep(450)
    const { data } = await send('Page.captureScreenshot', { format: 'png' })
    await writeFile(outPath, Buffer.from(data, 'base64'))
    ws.close()
  } finally {
    chrome.kill('SIGKILL')
    // Best-effort temp profile cleanup
    const { rm } = await import('node:fs/promises')
    await sleep(250)
    await rm(tmpProfile, { recursive: true, force: true }).catch(() => {})
  }
}

async function main() {
  const faviconSvg = await readFile(resolve(PUBLIC_DIR, 'favicon.svg'), 'utf8')
  await mkdir(MEDIA_DIR, { recursive: true })

  // 1. Render crisp 1200x630 OLED Obsidian Swiss-Instrument Open Graph card
  const ogHtml = `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1200px;
    height: 630px;
    background: #050608;
    color: #F5F7FA;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    display: grid;
    grid-template-columns: 1.08fr 0.92fr;
    gap: 44px;
    padding: 64px 68px;
    overflow: hidden;
  }
  .left {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .brand svg { width: 48px; height: 48px; display: block; }
  .brand span { font-size: 28px; font-weight: 700; letter-spacing: -0.03em; color: #F5F7FA; }
  .kicker {
    display: inline-flex;
    align-items: center;
    gap: 9px;
    width: fit-content;
    margin-top: 28px;
    padding: 8px 14px;
    border-radius: 999px;
    border: 1px solid rgba(52, 211, 153, 0.30);
    background: rgba(52, 211, 153, 0.10);
    color: #34D399;
    font-size: 16px;
    font-weight: 600;
    letter-spacing: -0.01em;
  }
  .dot { width: 8px; height: 8px; border-radius: 999px; background: #34D399; }
  h1 {
    margin-top: 22px;
    font-size: 62px;
    font-weight: 700;
    line-height: 1.04;
    letter-spacing: -0.038em;
    color: #F5F7FA;
  }
  .sub {
    margin-top: 20px;
    font-size: 21px;
    line-height: 1.46;
    color: #98A1AE;
    max-width: 520px;
  }
  .banks {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 28px;
  }
  .banks span {
    font-size: 13px;
    font-weight: 500;
    color: #98A1AE;
    padding: 5px 11px;
    border-radius: 999px;
    border: 1px solid rgba(255,255,255,0.10);
    background: #0C0E12;
  }
  .right {
    display: flex;
    flex-direction: column;
    justify-content: center;
  }
  .panel {
    border: 1px solid rgba(255,255,255,0.12);
    border-radius: 18px;
    background: #0C0E12;
    padding: 26px;
    display: flex;
    flex-direction: column;
    gap: 18px;
  }
  .panel-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .panel-title { font-size: 15px; color: #98A1AE; font-weight: 500; }
  .pill {
    font-size: 13px;
    font-weight: 600;
    color: #34D399;
    background: rgba(52,211,153,0.12);
    border: 1px solid rgba(52,211,153,0.28);
    border-radius: 999px;
    padding: 4px 11px;
    font-variant-numeric: tabular-nums;
  }
  .hero-num {
    font-size: 46px;
    font-weight: 700;
    letter-spacing: -0.035em;
    color: #34D399;
    font-variant-numeric: tabular-nums;
    line-height: 1.05;
  }
  .hero-num small { font-size: 26px; opacity: 0.72; font-weight: 600; }
  .metrics {
    display: grid;
    grid-template-columns: 1fr 1fr;
    border: 1px solid rgba(255,255,255,0.09);
    border-radius: 12px;
    background: #13161C;
    overflow: hidden;
  }
  .metric { padding: 14px 16px; }
  .metric + .metric { border-left: 1px solid rgba(255,255,255,0.09); }
  .metric label { display: block; font-size: 13px; color: #98A1AE; }
  .metric strong {
    display: block;
    margin-top: 4px;
    font-size: 22px;
    font-weight: 650;
    font-variant-numeric: tabular-nums;
  }
  .pos { color: #34D399; }
  .neg { color: #F4728A; }
  .sankey-wrap {
    border-top: 1px solid rgba(255,255,255,0.085);
    padding-top: 16px;
  }
  .foot-line {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 13px;
    color: #768090;
    border-top: 1px solid rgba(255,255,255,0.085);
    padding-top: 14px;
  }
  .foot-line strong { color: #F5F7FA; font-weight: 600; }
</style>
</head>
<body>
  <div class="left">
    <div>
      <div class="brand">
        ${faviconSvg}
        <span>Neta</span>
      </div>
      <div class="kicker"><span class="dot"></span>10 Türk bankası PDF · Sıfır şifre · %100 cihaz içi</div>
      <h1>Paranın en net hâli.</h1>
      <p class="sub">Kredi kartı PDF ekstrelerini cihazında kuruşuna kadar doğrula; gelir, gider, gizli faiz ve varlıklarını tek ölçü aletinde izle.</p>
    </div>
    <div class="banks">
      <span>Akbank</span><span>Garanti BBVA</span><span>İş Bankası</span><span>VakıfBank</span><span>Halkbank</span><span>QNB</span><span>Enpara</span><span>Albaraka</span><span>Dünya Katılım</span><span>TOM Bank</span>
    </div>
  </div>
  <div class="right">
    <div class="panel">
      <div class="panel-top">
        <span class="panel-title">Gelirden kalan · Örnek Kasım dengesi</span>
        <span class="pill">0 B sunucuya</span>
      </div>
      <div class="hero-num">₺21.715<small>,40</small></div>
      <div class="metrics">
        <div class="metric"><label>Gelir</label><strong class="pos">₺68.420,00</strong></div>
        <div class="metric"><label>Net harcama</label><strong class="neg">₺46.704,60</strong></div>
      </div>
      <div class="sankey-wrap">
        <svg viewBox="0 0 430 144" width="430" height="144" fill="none">
          <defs>
            <linearGradient id="g1" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#34D399" stop-opacity="0.45"/><stop offset="100%" stop-color="#F4728A" stop-opacity="0.45"/></linearGradient>
            <linearGradient id="g2" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#34D399" stop-opacity="0.45"/><stop offset="100%" stop-color="#D4AF6A" stop-opacity="0.45"/></linearGradient>
            <linearGradient id="g3" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#34D399" stop-opacity="0.45"/><stop offset="100%" stop-color="#38BDF8" stop-opacity="0.45"/></linearGradient>
            <linearGradient id="g4" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#34D399" stop-opacity="0.50"/><stop offset="100%" stop-color="#34D399" stop-opacity="0.50"/></linearGradient>
          </defs>
          <rect x="0" y="6" width="10" height="132" rx="4" fill="#34D399"/>
          <path d="M10 10 C125 10, 155 8, 270 8 L270 42 C155 42, 125 44, 10 44 Z" fill="url(#g1)"/>
          <path d="M10 48 C125 48, 155 50, 270 50 L270 76 C155 76, 125 74, 10 74 Z" fill="url(#g2)"/>
          <path d="M10 78 C125 78, 155 84, 270 84 L270 100 C155 100, 125 94, 10 94 Z" fill="url(#g3)"/>
          <path d="M10 98 C125 98, 155 108, 270 108 L270 138 C155 138, 125 138, 10 138 Z" fill="url(#g4)"/>
          <rect x="270" y="8" width="8" height="34" rx="3" fill="#F4728A"/>
          <rect x="270" y="50" width="8" height="26" rx="3" fill="#D4AF6A"/>
          <rect x="270" y="84" width="8" height="16" rx="3" fill="#38BDF8"/>
          <rect x="270" y="108" width="8" height="30" rx="3" fill="#34D399"/>
          <text x="290" y="23" fill="#F5F7FA" font-size="13" font-weight="600">Kira &amp; Aidat</text>
          <text x="290" y="39" fill="#98A1AE" font-size="12">₺21.400 · %31</text>
          <text x="290" y="62" fill="#F5F7FA" font-size="13" font-weight="600">Market &amp; Gıda</text>
          <text x="290" y="76" fill="#98A1AE" font-size="12">₺14.250 · %21</text>
          <text x="290" y="96" fill="#F5F7FA" font-size="13" font-weight="600">Abonelik &amp; Fatura</text>
          <text x="290" y="124" fill="#34D399" font-size="13" font-weight="600">Gelirden kalan</text>
          <text x="290" y="139" fill="#98A1AE" font-size="12">₺21.715 · %32</text>
        </svg>
      </div>
      <div class="foot-line">
        <span>Kuruş mutabakatı <strong>doğrulandı</strong></span>
        <span>iOS · Android · Web</span>
      </div>
    </div>
  </div>
</body>
</html>`

  const ogPngPath = resolve(PUBLIC_DIR, 'og-image.png')
  await renderHtmlToPng(ogHtml, 1200, 630, ogPngPath)

  // 2. Use Python PIL to generate favicon-32x32.png, multi-size favicon.ico, and optimized JPEG neta-paylasim.jpg
  const pyScript = `
from PIL import Image
import os

pub = r"${PUBLIC_DIR}"
src512 = Image.open(os.path.join(pub, "neta-icon-512.png")).convert("RGBA")
src512.resize((32, 32), Image.Resampling.LANCZOS).save(os.path.join(pub, "favicon-32x32.png"), optimize=True)
src512.save(os.path.join(pub, "favicon.ico"), format="ICO", sizes=[(16, 16), (32, 32), (48, 48)])

og = Image.open(os.path.join(pub, "og-image.png")).convert("RGB")
og.save(os.path.join(pub, "og-image.png"), optimize=True)
og.save(os.path.join(pub, "neta-media", "neta-paylasim.jpg"), format="JPEG", quality=88, optimize=True, progressive=True)

for name in ["favicon-32x32.png", "favicon.ico", "apple-touch-icon.png", "neta-icon-192.png", "neta-icon-512.png", "neta-maskable.png", "og-image.png", os.path.join("neta-media", "neta-paylasim.jpg")]:
    p = os.path.join(pub, name)
    sz = os.path.getsize(p)
    print(f"{name}: {sz} bytes")
`
  const out = execFileSync('python', ['-c', pyScript], { encoding: 'utf8' })
  console.log(out.trim())

  const provenance = {
    origin: 'Authored Neta Flow-Bridge vector identity (frontend/public/favicon.svg) + OLED Obsidian Swiss Precision OG template. Rasterized locally with headless Chromium and Pillow; zero external image source.',
    source: 'public/favicon.svg',
    files: [
      'favicon.svg',
      'favicon-32x32.png',
      'favicon.ico',
      'apple-touch-icon.png',
      'neta-icon-192.png',
      'neta-icon-512.png',
      'neta-maskable.png',
      'og-image.png',
      'neta-media/neta-paylasim.jpg',
    ],
  }
  await writeFile(resolve(PUBLIC_DIR, 'neta-assets.provenance.json'), JSON.stringify(provenance, null, 2) + '\n', 'utf8')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})

import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
// @ts-expect-error ESM build script without ambient .d.ts
import { BANK_GUIDES as rawBankGuides } from '../../scripts/banks-data.mjs'
// @ts-expect-error ESM build script without ambient .d.ts
import { buildWebSite as rawBuildWebSite } from '../../scripts/build-web-site.mjs'
// @ts-expect-error ESM build script without ambient .d.ts
import { DEFAULT_SITE_ORIGIN as rawDefaultOrigin, resolveSiteOrigin as rawResolveSiteOrigin } from '../../scripts/site-config.mjs'

interface BankGuide {
  slug: string
  name: string
  route: string
  mobileAppName: string
}

const BANK_GUIDES = rawBankGuides as BankGuide[]
const DEFAULT_SITE_ORIGIN = rawDefaultOrigin as string
const resolveSiteOrigin = rawResolveSiteOrigin as (env?: Record<string, string | undefined>) => string
const buildWebSite = rawBuildWebSite as (opts: {
  origin?: string
  distDir?: string
  outDir?: string
}) => Promise<{ origin: string; outDir: string; bankCount: number; sitemapUrls: number }>

const __dirname = dirname(fileURLToPath(import.meta.url))
const FRONTEND_ROOT = resolve(__dirname, '../..')
const PUBLIC_DIR = resolve(FRONTEND_ROOT, 'public')

function extractJsonLdBlocks(html: string): unknown[] {
  const blocks: unknown[] = []
  const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g
  let match: RegExpExecArray | null
  while ((match = re.exec(html)) !== null) {
    blocks.push(JSON.parse(match[1]))
  }
  return blocks
}

function stripHtmlToVisibleText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

describe('Phase 3 Web Showcase, 10-Bank Programmatic SEO & AI-SEO', () => {
  const customOrigin = 'https://neta-ornek.app'
  let workDir = ''
  let fakeDist = ''
  let outDir = ''

  beforeAll(async () => {
    workDir = await mkdtemp(join(tmpdir(), 'neta-web-site-'))
    fakeDist = join(workDir, 'dist')
    outDir = join(workDir, 'dist-web')

    // Copy minimal SPA fixture + real legal pages & manifest from public/
    const { mkdir, copyFile } = await import('node:fs/promises')
    await mkdir(fakeDist, { recursive: true })
    await writeFile(
      join(fakeDist, 'index.html'),
      '<!doctype html><html lang="tr"><head><meta charset="UTF-8"><title>Neta</title></head><body><div id="root"></div></body></html>',
      'utf8',
    )
    await copyFile(join(PUBLIC_DIR, 'site.webmanifest'), join(fakeDist, 'site.webmanifest'))
    await copyFile(join(PUBLIC_DIR, 'privacy.html'), join(fakeDist, 'privacy.html'))
    await copyFile(join(PUBLIC_DIR, 'kvkk.html'), join(fakeDist, 'kvkk.html'))
    await copyFile(join(PUBLIC_DIR, 'terms.html'), join(fakeDist, 'terms.html'))
    await copyFile(join(PUBLIC_DIR, 'support.html'), join(fakeDist, 'support.html'))
    await copyFile(join(PUBLIC_DIR, 'account-deletion.html'), join(fakeDist, 'account-deletion.html'))

    await buildWebSite({ origin: customOrigin, distDir: fakeDist, outDir })
  })

  afterAll(async () => {
    if (workDir) {
      await rm(workDir, { recursive: true, force: true })
    }
  })

  it('resolves SITE_ORIGIN / VITE_PUBLIC_SITE_URL parametrically with validation', () => {
    expect(resolveSiteOrigin({})).toBe(DEFAULT_SITE_ORIGIN)
    expect(resolveSiteOrigin({ SITE_ORIGIN: 'https://neta.com.tr///' })).toBe('https://neta.com.tr')
    expect(resolveSiteOrigin({ VITE_PUBLIC_SITE_URL: 'https://app.neta.io/' })).toBe('https://app.neta.io')
    expect(() => resolveSiteOrigin({ SITE_ORIGIN: 'ftp://bad.example' })).toThrow()
    expect(() => resolveSiteOrigin({ SITE_ORIGIN: 'not a url' })).toThrow()
  })

  it('replaces DEFAULT_SITE_ORIGIN across all generated SEO, AI-SEO, and legal files with 0 leftovers', async () => {
    const filesToCheck = [
      'index.html',
      'app.html',
      'llms.txt',
      'sitemap.xml',
      'robots.txt',
      'bankalar/index.html',
      'privacy.html',
      'kvkk.html',
      'terms.html',
      'support.html',
      'account-deletion.html',
      ...BANK_GUIDES.map((b) => `bankalar/${b.slug}-ekstre-analizi/index.html`),
    ]

    for (const rel of filesToCheck) {
      const content = await readFile(join(outDir, rel), 'utf8')
      expect(content, `${rel} still contains default origin`).not.toContain(DEFAULT_SITE_ORIGIN)
    }

    const privacyHtml = await readFile(join(outDir, 'privacy.html'), 'utf8')
    expect(privacyHtml).toContain(`href="${customOrigin}/gizlilik-politikasi"`)
    expect(privacyHtml).toContain('href="/app">Uygulamaya dön</a>')

    const manifest = JSON.parse(await readFile(join(outDir, 'site.webmanifest'), 'utf8'))
    expect(manifest.start_url).toBe('/app')
  })

  it('generates a strict-CSP, Anti-Slop, 10-bank showcase at `/` with valid JSON-LD', async () => {
    const html = await readFile(join(outDir, 'index.html'), 'utf8')
    expect(html).toContain(`<link rel="canonical" href="${customOrigin}/">`)
    expect(html).toContain(`content="${customOrigin}/og-image.png"`)

    // Strict CSP: zero inline executable <script> tags (only application/ld+json and external defer script)
    const scriptTags = [...html.matchAll(/<script\b([^>]*)>/gi)].map((m) => m[1])
    for (const attrs of scriptTags) {
      const isJsonLd = /type=["']application\/ld\+json["']/i.test(attrs)
      const isExternal = /\bsrc=["'][^"']+["']/i.test(attrs)
      expect(isJsonLd || isExternal, `Unexpected inline script: <script${attrs}>`).toBe(true)
    }

    // All 10 Turkish banks must appear on the homepage
    expect(BANK_GUIDES).toHaveLength(10)
    for (const bank of BANK_GUIDES) {
      expect(html).toContain(bank.name)
      expect(html).toContain(bank.route)
    }

    // Key sections & anti-slop guardrails
    expect(html).toContain('0 B')
    expect(html).toContain('Neta Pro')
    expect(html).not.toMatch(/\bMizan\b/i)
    expect(html).not.toMatch(/#A78BFA|#7C3AED/i)

    const visibleText = stripHtmlToVisibleText(html)
    expect(visibleText).not.toContain('!')
    expect(visibleText.split(/\s+/).length).toBeGreaterThan(450)

    const schemas = extractJsonLdBlocks(html)
    expect(schemas.length).toBe(1)
    const graph = (schemas[0] as { '@graph': Array<{ '@type': string; offers?: unknown }> })['@graph']
    const types = graph.map((node) => node['@type'])
    expect(types).toEqual(expect.arrayContaining(['Organization', 'WebSite', 'SoftwareApplication', 'FAQPage']))
    const softwareApp = graph.find((node) => node['@type'] === 'SoftwareApplication')
    expect(Array.isArray(softwareApp?.offers)).toBe(true)
  })

  it('marks `/app.html` as noindex, follow with canonical /app', async () => {
    const appHtml = await readFile(join(outDir, 'app.html'), 'utf8')
    expect(appHtml).toContain('<meta name="robots" content="noindex, follow" />')
    expect(appHtml).toContain(`<link rel="canonical" href="${customOrigin}/app" />`)
  })

  it('builds 10 unique, non-thin Programmatic SEO bank guides with HowTo, FAQPage & BreadcrumbList', async () => {
    const seenTitles = new Set<string>()
    const seenDescriptions = new Set<string>()

    for (const bank of BANK_GUIDES) {
      const html = await readFile(join(outDir, `bankalar/${bank.slug}-ekstre-analizi/index.html`), 'utf8')

      const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i)
      const descMatch = html.match(/<meta name="description" content="([^"]+)">/i)
      expect(titleMatch?.[1]).toBeTruthy()
      expect(descMatch?.[1]).toBeTruthy()

      expect(seenTitles.has(titleMatch![1]), `Duplicate title on ${bank.slug}`).toBe(false)
      expect(seenDescriptions.has(descMatch![1]), `Duplicate description on ${bank.slug}`).toBe(false)
      seenTitles.add(titleMatch![1])
      seenDescriptions.add(descMatch![1])

      expect(html).toContain(`<link rel="canonical" href="${customOrigin}${bank.route}">`)
      expect(html).toContain(bank.mobileAppName)
      expect(html).not.toMatch(/\bMizan\b/i)
      expect(html).not.toMatch(/#A78BFA|#7C3AED/i)

      const visibleText = stripHtmlToVisibleText(html)
      expect(visibleText, `${bank.slug} contains exclamation mark`).not.toContain('!')
      expect(visibleText.split(/\s+/).length, `${bank.slug} looks thin`).toBeGreaterThanOrEqual(280)

      const schemas = extractJsonLdBlocks(html)
      expect(schemas.length).toBe(1)
      const graph = (schemas[0] as { '@graph': Array<{ '@type': string }> })['@graph']
      const types = graph.map((node) => node['@type'])
      expect(types).toEqual(expect.arrayContaining(['BreadcrumbList', 'HowTo', 'FAQPage']))
    }
  })

  it('builds complete sitemap.xml, robots.txt, and AI-SEO llms.txt', async () => {
    const sitemap = await readFile(join(outDir, 'sitemap.xml'), 'utf8')
    const locCount = (sitemap.match(/<loc>/g) || []).length
    expect(locCount).toBe(17) // / + /bankalar + 10 bank guides + 5 legal pages
    expect(sitemap).toContain(`<loc>${customOrigin}/</loc>`)
    expect(sitemap).toContain(`<loc>${customOrigin}/bankalar</loc>`)
    for (const bank of BANK_GUIDES) {
      expect(sitemap).toContain(`<loc>${customOrigin}${bank.route}</loc>`)
    }
    expect(sitemap).not.toContain(`${customOrigin}/neta`)

    const robots = await readFile(join(outDir, 'robots.txt'), 'utf8')
    expect(robots).toContain('Allow: /')
    expect(robots).toContain(`Sitemap: ${customOrigin}/sitemap.xml`)

    const llms = await readFile(join(outDir, 'llms.txt'), 'utf8')
    expect(llms).toContain('# Neta')
    expect(llms).toContain(`${customOrigin}/app`)
    for (const bank of BANK_GUIDES) {
      expect(llms).toContain(`${customOrigin}${bank.route}`)
    }
    expect(llms).not.toMatch(/\bMizan\b/i)
  })

  it('ships complete Neta brand web icon and OG asset set in public/', async () => {
    const requiredAssets = [
      'favicon.svg',
      'favicon-32x32.png',
      'favicon.ico',
      'apple-touch-icon.png',
      'neta-icon-192.png',
      'neta-icon-512.png',
      'neta-maskable.png',
      'og-image.png',
      'neta-media/neta-paylasim.jpg',
      'neta-media/site.css',
      'neta-media/showcase.js',
    ]

    for (const asset of requiredAssets) {
      const info = await stat(join(PUBLIC_DIR, asset))
      expect(info.size, `${asset} is empty`).toBeGreaterThan(100)
    }

    const ogStat = await stat(join(PUBLIC_DIR, 'og-image.png'))
    expect(ogStat.size).toBeLessThan(1024 * 1024)
  })
})

import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { defineConfig, runnerImport, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Renders the gallery header and hero (src/Hero.tsx) into index.html's <!-- app-hero --> placeholder, so the static
// shell and the React app share one source and can't drift apart (a mismatch shows up as layout shift).
function prerenderHero(): Plugin {
  let base = '/'
  return {
    name: 'prerender-hero',
    configResolved: (c) => void (base = c.base),
    transformIndexHtml: {
      order: 'post', // after Vite's own URL rewriting, which would try to resolve the public-dir image paths
      async handler(html) {
        const { module } = await runnerImport<typeof import('./src/Hero')>('/src/Hero.tsx', { configFile: false, logLevel: 'error', base })
        return html.replace('<!-- app-hero -->', renderToStaticMarkup(createElement(module.Hero)))
      },
    },
  }
}

// GitHub Pages serves files only, so each wedding website page (src/App.tsx) gets its own copy of index.html, or its
// address would answer with the 404 page: the designs gallery and each design (src/site/designs.ts) with their own
// title and description, the editor and its preview marked noindex. The copies leave out the home page's static
// content. Couples' sites (/w/<slug>) have no file; public/404.html hands those to the app.
function sitePages(): Plugin {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
  return {
    name: 'site-pages',
    apply: 'build',
    enforce: 'post', // after Vite has written index.html into the bundle
    async generateBundle(_, bundle) {
      const load = <T,>(file: string) => runnerImport<T>(file, { configFile: false, logLevel: 'error' }).then((r) => r.module)
      const { DESIGNS, PAID_SITES, WEBSITES_TITLE, designIntro, designKind, designPath, designTitle, designTour } = await load<typeof import('./src/site/designs')>('/src/site/designs.ts')
      const { default: sitemap } = await load<{ default: string }>('/public/sitemap.xml?raw')
      // Phones load the sample photos' 960px copies from public/site-photos/: a photo added without them would show broken.
      const { existsSync } = await load<{ existsSync: (p: URL) => boolean }>('node:fs')
      const missing = JSON.stringify(await load('/src/site/photos.ts')).match(/\/site-photos\/[\w-]+\.webp/g)?.filter((p) => !existsSync(new URL(`./public${p}`, import.meta.url)))
      if (missing?.length) throw new Error(`Missing ${missing.join(', ')}: run python3 scripts/photos.py`)
      const index = bundle['index.html']
      if (index?.type !== 'asset') throw new Error('index.html is not in the bundle')
      const home = String(index.source)
        .replace(/[ \t]*<!-- home -->.*?<!-- \/home -->\n?/gs, '')
        .replace(/[ \t]*<script type="application\/ld\+json">.*?<\/script>\n?/s, '')
      const SITE = 'https://shaaditemplate.com'
      const org = { '@type': 'Organization', '@id': `${SITE}/#org`, name: 'ShaadiTemplate', url: `${SITE}/` }
      const hub = { name: 'Wedding websites', url: `${SITE}/websites/` }
      // 1200x630 share images drawn by scripts/seo.py from each design's hero photo.
      const og = (d?: { id: string }) => `${SITE}/og/websites${d ? `-${d.id}` : ''}.jpg`
      const crumbs = (...items: { name: string; url: string }[]) => ({
        '@type': 'BreadcrumbList',
        itemListElement: [{ name: 'Home', url: `${SITE}/` }, ...items].map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: c.url })),
      })
      // Plain text and links inside #root (React replaces it on mount), so crawlers see words and the other designs
      // without running the app.
      // A design's page names four others (the next in gallery order) rather than all of them, so most of its words
      // are its own; the gallery page lists every design.
      const links = (list: typeof DESIGNS) => list.map((d) => `<li><a href="${designPath(d)}">${esc(d.name)}</a>: ${esc(d.blurb)}</li>`).join('')
      const others = (d: (typeof DESIGNS)[number]) => [1, 2, 3, 4].map((n) => DESIGNS[(DESIGNS.indexOf(d) + n) % DESIGNS.length])
      // Each page's own paragraphs (src/site/about.ts), the same words the app shows under the sample and on the gallery.
      const { GALLERY_ABOUT, designAbout } = await load<typeof import('./src/site/about')>('/src/site/about.ts')
      const about = (s: [string, string][]) => s.map(([h, p]) => `<h2>${esc(h)}</h2><p>${esc(p)}</p>`).join('')
      const text = (h1: string, p: string, d?: (typeof DESIGNS)[number]) => {
        const a = d && designAbout(d)
        return (
          `<main class="mx-auto max-w-3xl px-4 py-16"><h1>${esc(h1)}</h1><p>${esc(a ? a.intro : p)}</p>` +
          (a
            ? `<h2>Inside this design</h2><p>${esc(a.tour)}</p>${about(a.sections)}<h2>More wedding website designs</h2><ul>${links(others(d))}</ul>`
            : `<h2>How the websites work</h2>${about(GALLERY_ABOUT)}<h2>Wedding website designs</h2><ul>${links(DESIGNS)}</ul>`) +
          `<p><a href="/websites/">All wedding website designs</a> | <a href="/">Invitation cards</a> | <a href="/guides/">Guides</a></p></main>`
        )
      }
      // The image each design opens on. The app finds it only after loading several script chunks, so on a slow phone
      // it started seconds late; a preload in the page starts it with the scripts. Normal priority, not high: high
      // took bandwidth from the CSS and fonts and held back the first words. The bespoke designs' opening art lives in
      // their components (site/bespoke/), so their paths are named here; the themed ones open on text.
      const BESPOKE_HERO: Record<string, string> = { mahal: '/site-art/mahal/layers/herp-palace.webp', aangan: '/site-art/aangan/hero/pn-hro-el-rope-hemp-pull-x-v01.webp' }
      const preload = (d: (typeof DESIGNS)[number]) => {
        if (d.bespoke) return BESPOKE_HERO[d.bespoke] ? `<link rel="preload" as="image" href="${BESPOKE_HERO[d.bespoke]}" />` : ''
        const p = d.hero
        return `<link rel="preload" as="image" href="${esc(p.src)}"${p.srcSet ? ` imagesrcset="${esc(p.srcSet)}" imagesizes="100vw"` : ''} />`
      }
      // desc and seo only for pages meant to be found: they get a canonical, a share image and structured data.
      const write = (path: string, title: string, desc?: string, seo?: { image: string; alt: string; graph: object[]; body: string; head?: string }) => {
        const url = `${SITE}${path}`
        if (desc && !sitemap.includes(`<loc>${url}</loc>`)) throw new Error(`${url} is not in public/sitemap.xml: run python3 scripts/seo.py`)
        if (title.length > 60 || (desc?.length ?? 0) > 160) throw new Error(`${path}: title over 60 or description over 160 characters`)
        let page = home.replace(/<title>.*?<\/title>/, () => `<title>${esc(title)}</title>`).replace(/(property="og:title" content=")[^"]*/, (_: string, a: string) => a + esc(title))
        page = desc
          ? page
              .replace(/((?:name="description"|property="og:description") content=")[^"]*/g, (_: string, a: string) => a + esc(desc))
              .replace(/((?:rel="canonical" href|property="og:url" content)=")[^"]*/g, (_: string, a: string) => a + url)
          : // Pages not meant to be found are the editor and its preview: no AdSense there either, so no ad script runs
            // beside a couple's edit key and draft.
            page.replace(/<link rel="canonical"[^>]*>/, '<meta name="robots" content="noindex" />').replace(/[ \t]*<script[^>]*adsbygoogle[^>]*><\/script>\n?/, '')
        if (seo) {
          const ld = JSON.stringify({ '@context': 'https://schema.org', '@graph': seo.graph }).replace(/<\//g, '<\\/')
          page = page
            .replace(/(property="og:image" content=")[^"]*/, (_: string, a: string) => a + esc(seo.image))
            .replace(/(property="og:image:alt" content=")[^"]*/, (_: string, a: string) => a + esc(seo.alt))
            .replace('<!-- /seo -->', () => `${seo.head ? `${seo.head}\n    ` : ''}<script type="application/ld+json">${ld}</script>\n    <!-- /seo -->`)
            .replace('<div id="root">', () => `<div id="root">${seo.body}`)
        }
        this.emitFile({ type: 'asset', fileName: `${path.slice(1)}index.html`, source: page })
      }
      const edit = 'Make your wedding website | ShaadiTemplate'
      const hubDesc = 'Free Indian wedding website with RSVP for each function: your story, every function, the venue map and guest blessings on one link. No sign-up.'
      write('/websites/', WEBSITES_TITLE, hubDesc, {
        image: og(),
        alt: 'Free wedding website designs from ShaadiTemplate',
        graph: [
          { '@type': 'CollectionPage', name: 'Wedding website designs', url: hub.url, description: hubDesc, inLanguage: 'en', isPartOf: { '@id': `${SITE}/#website` },
            mainEntity: { '@type': 'ItemList', numberOfItems: DESIGNS.length,
              itemListElement: DESIGNS.map((d, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@type': 'CreativeWork', name: `${d.name} wedding website`, url: `${SITE}${designPath(d)}`, image: og(d) } })) } },
          crumbs(hub),
        ],
        body: text('Free Indian wedding website with RSVP for each function', `In short: a free wedding website for Indian weddings with several functions. Pick one of ${DESIGNS.length} designs, add your names, functions, venue and photos, and send one link to every guest. Guests reply on the site with no sign-in and tick the functions they will attend; guests invited to only some functions get a separate link for each function, which shows just those. The couple needs no account either: a secret edit link shows every reply and downloads the list as a spreadsheet. No charge. The site is not listed by search engines and is deleted 30 days after the last function. Facts checked 30 November 2026.`),
      })
      write('/websites/preview/', edit)
      for (const d of DESIGNS) {
        const url = `${SITE}${designPath(d)}`
        const paid = PAID_SITES.includes(d.id)
        const desc = paid ? `${designKind(d).replace(/^./, (c) => c.toUpperCase())} website, ₹199 with Premium: ${d.blurb} RSVP on one link.` : `Free ${designKind(d)} website: ${d.blurb} Story, events, map and RSVP on one link.`
        write(designPath(d), designTitle(d), desc, {
          image: og(d),
          alt: `${d.name}, a ${paid ? '' : 'free '}${designKind(d)} website design`,
          graph: [
            { '@type': 'CreativeWork', name: `${d.name} wedding website`, url, description: desc, image: og(d), inLanguage: 'en', isAccessibleForFree: !paid, publisher: org, copyrightHolder: { '@id': org['@id'] }, copyrightYear: 2026, license: `${SITE}/terms.html#copying`, isPartOf: { '@type': 'CollectionPage', url: hub.url } },
            crumbs(hub, { name: d.name, url }),
          ],
          body: text(designIntro(d).heading, designIntro(d).body, d),
          head: preload(d),
        })
        write(`${designPath(d)}edit/`, edit)
      }
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), prerenderHero(), sitePages()],
  // Vite writes files under 4 kB into the CSS as base64. For fonts those are the small subsets (Cyrillic, symbols)
  // almost no visitor's text uses, and every visitor then downloaded them inside the page's stylesheet. As files, a
  // browser fetches a subset only when the page has a letter from it.
  build: { assetsInlineLimit: (file) => (/\.woff2?$/.test(file) ? false : undefined) },
  // Dev only: the dependency scan starts from the app's page, not the themed websites in public/microsites (they load
  // three from a CDN, which failed the whole scan). Then the download's own packages are found up front, and the first
  // Download no longer reloads the page to add them, losing the download.
  optimizeDeps: { entries: ['index.html'] },
})

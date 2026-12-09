"""Render template previews from the running dev server (npm run dev, port 5173):

    python3 scripts/previews.py gulabi-kankotri anand-karaj ...

For each template id it writes public/templates/previews/<id>.webp (540x960 cover, used by the gallery and hubs)
and, when the template has a design page (public/templates/<id>.html), public/templates/previews/pages/<id>-<n>.webp
(1080x1920, every page, plus a 720px copy for srcset).
With --loops (and optional ids; none means every template) it also records a 4 second muted loop of each animated
card's cover as public/templates/previews/<id>.mp4 (270x480), which the gallery plays instead of the still.
The dev server's address is PREVIEW_URL (default http://localhost:5173/).
Needs Pillow, Playwright for Python and Google Chrome.
"""

import io
import os
import re
import tempfile
import subprocess
import sys
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

OUT = Path(__file__).resolve().parent.parent / 'public/templates/previews'
URL = os.environ.get('PREVIEW_URL', 'http://localhost:5173/')
# The home page hero shows its card in several languages (HERO_CARD, HERO_LANGS in src/Hero.tsx): rendering that
# card also writes <id>-<lang>.webp for every language after the first, whose cover is the gallery one.
# ponytail: previews-check hashes the card in its own language only; after editing its translations (src/card/tr/),
# re-render it by hand.
_hero = (OUT.parents[2] / 'src/Hero.tsx').read_text()
HERO_CARD = re.search(r"HERO_CARD = '([\w-]+)'", _hero).group(1)
HERO_LANGS = re.findall(r"^  \['(\w+)', ", _hero, re.M)[1:]


def open_card(browser, url, motion=False):
    # A fresh context has no saved draft, so the #template link opens the card without a confirm prompt.
    # Reduced motion: animated cards (motion.ts) render still, as downloads do. motion=True records them playing.
    ctx = browser.new_context(viewport={'width': 1400, 'height': 1000}, device_scale_factor=3, reduced_motion='no-preference' if motion else 'reduce', **({'record_video_dir': motion, 'record_video_size': {'width': 1400, 'height': 1000}} if motion else {}))
    page = ctx.new_page()
    page.goto(url)
    page.wait_for_selector('[data-page]')
    page.add_style_tag(content='[data-page] { opacity: 1 !important; outline: none !important; } [data-credit] { display: none !important; }')  # previews show the design, not the download credit
    page.evaluate('document.fonts.ready')
    page.wait_for_load_state('networkidle')
    page.wait_for_timeout(800)
    return ctx, page.locator('[data-page] div[style*="transform-origin"]')  # the card, scaled to fit the editor


def loops(browser, ids):
    # Record the cover playing from the moment it opens (screencast, 1400x1000), crop to the card, encode small.
    for tid in ids:
        with tempfile.TemporaryDirectory() as tmp:
            ctx, cards = open_card(browser, f'{URL}#template/{tid}', tmp)
            if not ctx.pages[0].locator('[data-page] [data-motion]').count():
                ctx.close()
                continue
            box = cards.nth(0).bounding_box()
            ctx.pages[0].wait_for_timeout(21500)
            ctx.close()
            webm = next(Path(tmp).glob('*.webm'))
            w, h = round(box['width']), round(box['height'])
            # The loop opens on the finished card (names shown): the settled card from the end of the recording, held
            # 1.5 s, then the whole intro from just after the page load (1.6 s), which ends where the loop began.
            crop = f'crop={w}:{h}:{round(box["x"])}:{round(box["y"])},scale=270:480,fps=20,setpts=PTS-STARTPTS'
            subprocess.run(['ffmpeg', '-y', '-v', 'error', '-ss', '20.5', '-t', '0.5', '-i', str(webm), '-ss', '1.6', '-t', '8', '-i', str(webm),
                            '-filter_complex', f'[0:v]{crop},tpad=stop_mode=clone:stop_duration=1[a];[1:v]{crop}[b];[a][b]concat=n=2:v=1[v]', '-map', '[v]',
                            '-an', '-c:v', 'libx264', '-profile:v', 'main', '-pix_fmt', 'yuv420p', '-crf', '30', '-preset', 'slow', '-movflags', '+faststart', str(OUT / f'{tid}.mp4')], check=True)
        print(tid, 'loop', (OUT / f'{tid}.mp4').stat().st_size // 1024, 'KB')


def main(ids):
    if '--loops' in ids:
        ids.remove('--loops')
        ids = ids or subprocess.check_output(['node', '-e', "import('vite').then(async v=>{const m=await v.runnerImport('/src/templates.ts',{configFile:false,logLevel:'error'});console.log(m.module.TEMPLATES.map(t=>t.id).join(' '))})"], cwd=OUT.parents[2], text=True).split()
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='chrome')
            loops(browser, ids)
            browser.close()
        return
    (OUT / 'pages').mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(channel='chrome')  # the installed Google Chrome
        for tid in ids:
            ctx, cards = open_card(browser, f'{URL}#template/{tid}')
            design_page = (OUT.parent / f'{tid}.html').exists()
            for n in range(cards.count() if design_page else 1):
                card = cards.nth(n)
                card.scroll_into_view_if_needed()
                card.page.wait_for_timeout(200)
                img = Image.open(io.BytesIO(card.screenshot())).convert('RGB')
                if design_page:
                    img.resize((1080, 1920), Image.LANCZOS).save(OUT / 'pages' / f'{tid}-{n + 1}.webp', quality=80, method=6)
                    img.resize((720, 1280), Image.LANCZOS).save(OUT / 'pages' / f'{tid}-{n + 1}-720.webp', quality=80, method=6)
                if n == 0:
                    img.resize((540, 960), Image.LANCZOS).save(OUT / f'{tid}.webp', quality=82, method=6)
            print(tid, cards.count(), 'pages')
            ctx.close()
            for lang in HERO_LANGS if tid == HERO_CARD else []:
                ctx, cards = open_card(browser, f'{URL}?lang={lang}#template/{tid}')
                img = Image.open(io.BytesIO(cards.nth(0).screenshot())).convert('RGB')
                img.resize((540, 960), Image.LANCZOS).save(OUT / f'{tid}-{lang}.webp', quality=82, method=6)
                print(tid, lang, 'hero cover')
                ctx.close()
        loops(browser, ids)  # the gallery loop of every animated card among them, so still and video never drift apart
        browser.close()
    # Record these previews as fresh for the CI check.
    subprocess.run(['node', 'scripts/previews-check.mjs', '--write', *ids], cwd=OUT.parents[2], check=True)


if __name__ == '__main__':
    main(sys.argv[1:])

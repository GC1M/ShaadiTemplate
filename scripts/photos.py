"""Phone-size copies of the sample websites' photos (src/site/photos.ts), served from our own host:

    python3 scripts/photos.py

Wikimedia's 960px thumbnails are JPEGs of 200 to 400 KB on a second host, which made the sample sites' opening photo
paint seconds late on a slow phone. For every Commons photo wider than 960px this writes
public/site-photos/<name>-960.webp (photos.ts `local` gives the name); the larger sizes still come from Commons.
Run it after adding a photo. Needs Pillow.
"""

import io
import re
import time
import urllib.request
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public/site-photos'


def local(path):
    """The file name photos.ts gives a Commons path: its name without the extension, anything but [A-Za-z0-9_-] as _."""
    return re.sub(r'[^\w-]', '_', re.sub(r'\.[^.]+$', '', path.rsplit('/', 1)[1]), flags=re.A)


def main():
    OUT.mkdir(exist_ok=True)
    for path, width in re.findall(r"commons\('([^']+)', (\d+),", (ROOT / 'src/site/photos.ts').read_text()):
        out = OUT / f'{local(path)}-960.webp'
        if int(width) <= 960 or out.exists():
            continue
        name = path.rsplit('/', 1)[1]
        url = f'https://upload.wikimedia.org/wikipedia/commons/thumb/{path}/960px-{name}'
        req = urllib.request.Request(url, headers={'User-Agent': 'ShaadiTemplateBuild/1.0 (https://shaaditemplate.com)'})
        img = Image.open(io.BytesIO(urllib.request.urlopen(req, timeout=60).read())).convert('RGB')
        # Busy photos (the painted gopuram: 213 KB at 72, 167 KB at 50) step the quality down toward 150 KB.
        for q in (72, 64, 56, 50):
            img.save(out, quality=q, method=6)
            if out.stat().st_size <= 150 * 1024:
                break
        print(out.name, out.stat().st_size // 1024, 'KB')
        time.sleep(3)  # Commons answers 429 to quick runs of requests


if __name__ == '__main__':
    main()

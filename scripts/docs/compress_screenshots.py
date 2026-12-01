# -*- coding: utf-8 -*-
"""
Comprime las capturas del manual: PNG a doble densidad → WebP (calidad 82, ancho máx. 1600 px).
Ajusta la escala guardada en manifest.json para que las anotaciones sigan en su sitio.
Se ejecuta después de capture-manual.mjs y antes de build_manual_pdf.py:

    node scripts/docs/capture-manual.mjs
    python3 scripts/docs/compress_screenshots.py
    python3 scripts/docs/build_manual_pdf.py
"""
import json
import os
import shutil

from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SHOTS = os.path.join(ROOT, 'docs', 'atlas-documentation', 'screenshots')
MAX_W, QUALITY = 1600, 82

man_path = os.path.join(SHOTS, 'manifest.json')
manifest = json.load(open(man_path))
new = {}
before = after = 0
for key, info in manifest.items():
    src = os.path.join(SHOTS, key)
    dst_key = key.rsplit('.', 1)[0] + '.webp'
    dst = os.path.join(SHOTS, dst_key)
    if key.endswith('.png') and os.path.exists(src):
        before += os.path.getsize(src)
        im = Image.open(src).convert('RGB')
        factor = min(1.0, MAX_W / im.width)
        if factor < 1:
            im = im.resize((round(im.width * factor), round(im.height * factor)), Image.LANCZOS)
        im.save(dst, 'WEBP', quality=QUALITY, method=6)
        info = {**info, 'dpr': info['dpr'] * factor}
        os.remove(src)
    if os.path.exists(dst):
        after += os.path.getsize(dst)
    new[dst_key] = info
for d in os.listdir(SHOTS):
    a = os.path.join(SHOTS, d, 'anotadas')
    if os.path.isdir(a):
        shutil.rmtree(a)  # el generador del PDF las vuelve a crear
json.dump(new, open(man_path, 'w'), indent=2)
print(f'{len(new)} capturas: {before / 1e6:.1f} MB → {after / 1e6:.1f} MB')

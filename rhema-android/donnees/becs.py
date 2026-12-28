#!/usr/bin/env python3
"""Prépare rhema/mascotte/becs.webp : pour chaque pose de Rhema, les plumes cachées par son bec ouvert, et le bas de son bec découpé.
rhema/colombe.js pose le bas du bec, plus ou moins fermé, sur ces plumes. À relancer si un dessin ou un « bec » de colombe.js change.
Usage : becs.py   (demande Pillow, numpy et scipy)"""
import json, pathlib, re, subprocess
import numpy as np
from PIL import Image
from scipy import ndimage as nd

R = pathlib.Path(__file__).resolve().parents[2] / 'rhema'
L, H = 96, 80  # une case ; son coin est calculé comme dans colombe.js
poses = json.loads(subprocess.check_output(['node', '-p', f'JSON.stringify(require({json.dumps(str(R / "colombe.js"))}).POSES)']))
becs = [(n, p['bec']) for n, p in poses.items() if p['bec']]
planche = np.zeros((2 * H, L * len(becs), 4), np.uint8)
for k, (nom, (x1, y1, x2, y2, h)) in enumerate(becs):
    im = np.asarray(Image.open(R / f'mascotte/{nom}.webp').convert('RGBA')).astype(float)
    x0, y0 = min(x1, x2) - 12, min(y1, y2) - 16
    y, x = np.mgrid[y0:y0 + H, x0:x0 + L]
    c = im[y0:y0 + H, x0:x0 + L]
    l = np.hypot(x2 - x1, y2 - y1); u = np.array([x2 - x1, y2 - y1]) / l
    v = -(x - x1) * u[1] + (y - y1) * u[0]; t = ((x - x1) * u[0] + (y - y1) * u[1]) / l
    haut, bas = c[..., :3].max(2), c[..., :3].min(2)
    colore = ((haut - bas > 40) | (bas < 120)) & (c[..., 3] > 128)
    marques, _ = nd.label(nd.binary_opening((haut - bas > 62) & (c[..., 3] > 128) & (v > -2) & (v < h + 3) & (t > -.1) & (t < 1.1)))  # la Bible, noire, n'en fait pas partie
    milieu = marques[(v > h * .3) & (v < h * .6) & (t > .35) & (t < .65)]
    bouche = nd.binary_fill_holes(marques == np.bincount(milieu[milieu > 0]).argmax()) & (v > 0)
    # Les plumes : elles s'étendent depuis celles du tour, sans toucher au bec ni à la Bible.
    trou = nd.binary_dilation(bouche, iterations=4)
    sure = ~nd.binary_dilation(colore, iterations=3) & (c[..., 3] > 250)
    plein = np.where(sure[..., None], c[..., :3], 0); poids = sure.astype(float)
    for s in (24, 12, 6, 3, 1.5):  # du plus flou au plus fin : la teinte reste douce
        num = np.stack([nd.gaussian_filter(np.where(sure, c[..., i], 0), s) for i in range(3)], -1); den = nd.gaussian_filter(poids, s)[..., None]
        a = np.clip(den / .25, 0, 1); plein = np.where(den > 1e-6, num / np.maximum(den, 1e-6) * a + plein * (1 - a), plein) if s < 24 else num / np.maximum(den, 1e-6)
    masque = np.clip(nd.gaussian_filter(trou.astype(float), 1) * 1.6, 0, 1) * (v > -1)
    planche[:H, k * L:(k + 1) * L] = np.dstack([plein, masque * 255]).round().clip(0, 255)
    decoupe = np.clip(nd.gaussian_filter(nd.binary_dilation(bouche, iterations=1).astype(float), .8), 0, 1)
    planche[H:, k * L:(k + 1) * L] = np.dstack([c[..., :3], decoupe * 255]).round()
    print(f'{nom:9} bec de {int(bouche.sum())} points, profondeur {v[bouche].max():.0f} (réglée : {h})')
Image.fromarray(planche).save(R / 'mascotte/becs.webp', quality=92, alpha_quality=100, method=6, exact=True)
print((R / 'mascotte/becs.webp').stat().st_size, 'octets')

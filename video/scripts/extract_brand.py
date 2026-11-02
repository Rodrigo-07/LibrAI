"""Extrai e prepara os assets de marca a partir de LibrAI.pdf (requer: pip install pymupdf pillow numpy)."""
import fitz, io, sys, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
PDF = os.path.join(ROOT, '..', 'LibrAI.pdf')
OUT = os.path.join(ROOT, 'public', 'brand')
os.makedirs(OUT, exist_ok=True)
doc = fitz.open(PDF)

def img(xref, smask):
    pm = fitz.Pixmap(doc, xref)
    if pm.colorspace.n != 3:
        pm = fitz.Pixmap(fitz.csRGB, pm)
    if smask:
        pm = fitz.Pixmap(pm, fitz.Pixmap(doc, smask))
    return Image.open(io.BytesIO(pm.tobytes('png'))).convert('RGBA')

def find(page, xref):
    for im in doc[page].get_images(full=True):
        if im[0] == xref:
            return img(xref, im[1])

logo = find(1, 34)            # p.3 (idx1): logo 1024px com mascote + wordmark + tagline
lamp = find(1, 36)            # lâmpada 308px
hand = find(0, 28)            # mãos amarelas 220x254
monitor = find(4, 65)         # mockup de monitor (p.5)
pat1 = find(0, 1036)          # padrão canto p.1
pat7 = find(6, 1115)

logo.save(f'{OUT}/logo-tagline.png')
lamp.save(f'{OUT}/lamp.png')
hand.save(f'{OUT}/hands-yellow.png')
monitor.save(f'{OUT}/monitor-mockup.png')
pat1.save(f'{OUT}/pattern-corner.png')

# --- Mascote em camadas (mesmo canvas, sobreponíveis em 0,0) ---
X0, Y0, X1, Y1 = 130, 105, 735, 565
a = np.array(logo)
def crop(arr):
    return Image.fromarray(arr).crop((X0, Y0, X1, Y1))

full = a.copy(); full[Y1:, :, 3] = 0; full[:, :X0, 3] = 0; full[:, X1:, 3] = 0; full[:Y0, :, 3] = 0
crop(full).save(f'{OUT}/mascot-full.png')

# lâmpada (pontos y<285, x 240-400)
bulb_mask = np.zeros(a.shape[:2], bool); bulb_mask[:285, 240:400] = True
full_bool = full[:, :, 3] > 0
bulb = full.copy(); bulb[~bulb_mask] = 0
rays = bulb.copy(); rays[176:, :, :] = 0   # raios (acima do bulbo)
bulbonly = bulb.copy(); bulbonly[:176, :, :] = 0
# bulbo desligado: amarelo -> cinza-azulado claro, sem raios
off = bulbonly.copy()
r, g, b_ = off[:, :, 0].astype(int), off[:, :, 1].astype(int), off[:, :, 2].astype(int)
yellow = (r > 180) & (g > 130) & (b_ < 140)
off[yellow] = [206, 214, 228, 255]
crop(bulb).save(f'{OUT}/mascot-bulb-on.png')
crop(rays).save(f'{OUT}/mascot-rays.png')
crop(off).save(f'{OUT}/mascot-bulb-off.png')

# mão acenando: recorte por reta perpendicular ao antebraço (aprox. ponto (600,488))
yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]
# direção do antebraço ~ (0.9,-0.45): hand = lado "adiante" da reta
d = (xx - 575) * 0.45 + (yy - 500) * 0.9 * -1  # <0 => acima/direita
hand_side = ((xx - 575) * 0.9 + (yy - 500) * -0.45) > 0
hand_layer = full.copy(); hand_layer[~(hand_side & ~bulb_mask)] = 0
# camada base: sem a mão e sem a lâmpada
body = full.copy(); body[bulb_mask] = 0; body[hand_side] = 0
# a mão se estende 10px para dentro do antebraço (sobreposição na articulação)
hs2 = ((xx - 575) * 0.9 + (yy - 500) * -0.45) > -10
hand_layer = full.copy(); hand_layer[~(hs2 & ~bulb_mask)] = 0
crop(hand_layer).save(f'{OUT}/mascot-hand.png')
crop(body).save(f'{OUT}/mascot-body.png')

# wordmark + lockup
wm = a.copy(); wm[:566, :, 3] = 0; wm[760:, :, 3] = 0
Image.fromarray(wm).crop((140, 566, 885, 760)).save(f'{OUT}/wordmark.png')
wmw = np.array(Image.open(f'{OUT}/wordmark.png')); w2 = wmw.copy(); w2[:, :, :3] = 255
Image.fromarray(w2).save(f'{OUT}/wordmark-white.png')
lock = a.copy(); lock[760:, :, 3] = 0; lock[:Y0, :, 3] = 0
Image.fromarray(lock).crop((130, 105, 885, 760)).save(f'{OUT}/logo-lockup.png')
l2 = np.array(Image.open(f'{OUT}/logo-lockup.png'))
print('ok', Image.open(f'{OUT}/mascot-full.png').size, Image.open(f'{OUT}/wordmark.png').size, Image.open(f'{OUT}/logo-lockup.png').size)

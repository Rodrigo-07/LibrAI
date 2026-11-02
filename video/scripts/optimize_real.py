"""Converte as capturas PNG de public/real em JPEG (qualidade 90) e remove os PNGs."""
import glob, os
from PIL import Image
for f in glob.glob(os.path.join(os.path.dirname(__file__), '..', 'public', 'real', '*.png')):
    Image.open(f).convert('RGB').save(f[:-4] + '.jpg', quality=90); os.remove(f)

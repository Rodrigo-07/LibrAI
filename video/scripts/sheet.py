"""Monta uma folha de contato dos quadros em out/stills. Uso: python scripts/sheet.py saida.png f0060 f0135 ..."""
import sys, os
from PIL import Image
out = sys.argv[1]; names = sys.argv[2:]
d = os.path.join(os.path.dirname(__file__), '..', 'out', 'stills')
ims = [Image.open(os.path.join(d, n + '.png')).convert('RGB').resize((960, 540)) for n in names]
cols = 2; rows = (len(ims) + 1) // 2
sh = Image.new('RGB', (cols * 960, rows * 540), 'black')
for i, im in enumerate(ims): sh.paste(im, ((i % cols) * 960, (i // cols) * 540))
sh.save(out)

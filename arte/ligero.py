# Reduce el peso de las imágenes: deja cada una con los 256 colores que mejor la representan.
# A simple vista no cambia y pesan un tercio. Pásalo después de generar dibujos nuevos.
#   pip install imagequant && python3 ligero.py
import glob, os
import imagequant
from PIL import Image

ANTES = DESPUES = 0
for f in glob.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'cliente', 'src', 'arte', '*.png')):
    a = os.path.getsize(f); im = Image.open(f); ANTES += a
    if im.mode != 'P' and a > 20000:
        r = imagequant.quantize_pil_image(im.convert('RGBA'), dithering_level=.5, max_colors=256, min_quality=0, max_quality=100)
        r.save(f + '.tmp', 'PNG', optimize=True)
        if os.path.getsize(f + '.tmp') < a: os.replace(f + '.tmp', f)
        else: os.remove(f + '.tmp')
    DESPUES += os.path.getsize(f)
print(f'{ANTES / 1e6:.1f} MB -> {DESPUES / 1e6:.1f} MB')

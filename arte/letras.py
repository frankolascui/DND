# Letras suaves para la interfaz. Dibuja cada letra en grande y la guarda en una imagen
# más un .xml que dice dónde está cada una (Phaser lo llama "bitmap font").
# El juego luego la encoge al tamaño que toque, así que se ve nítida en cualquier móvil.
#   python3 letras.py carpeta_de_salida
import os, sys
import numpy as np
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd

AQUI = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ttf')
LETRAS = ''.join(chr(i) for i in range(32, 127)) + 'áéíóúüñÁÉÍÓÚÜÑ¡¿«»·×…–'
# nombre: archivo, tamaño del dibujo, alto de línea y sombra (estos dos, en partes del tamaño)
FUENTES = {'letra': ('AlegreyaSans-Medium.ttf', 44, 1.14, .055), 'fuerte': ('AlegreyaSans-ExtraBold.ttf', 56, 1.14, .06), 'gotica': ('Cinzel-Bold.ttf', 64, 1.2, .05)}

def cifras(ruta):
    """Las cifras de la fuente bailan (1 y 2 bajitos). Cambia a las cifras altas, que se leen mejor."""
    f = TTFont(ruta); cm = f.getBestCmap(); r = {}
    if 'GSUB' in f:
        t = f['GSUB'].table
        for x in t.FeatureList.FeatureRecord:
            if x.FeatureTag == 'lnum':
                for i in x.Feature.LookupListIndex:
                    for s in t.LookupList.Lookup[i].SubTable: r.update(getattr(getattr(s, 'ExtSubTable', s), 'mapping', {}))
    return ['lnum'] if any(cm.get(ord(c)) in r for c in '0123456789') else None

def crear(nombre, salida):
    archivo, px, linea, borde = FUENTES[nombre]; ruta = f'{AQUI}/{archivo}'
    f = ImageFont.truetype(ruta, px, layout_engine=ImageFont.Layout.RAQM); rasgos = cifras(ruta)
    H = f.getbbox('H', anchor='ls'); L = round(px * linea); base = round(L / 2 - H[1] / 2 + px * .02)   # las mayúsculas, centradas en su línea
    m = round(px * borde * 2.2) + 1; W = 1024 if px > 50 else 512; x = y = 0; im = np.zeros((2048, W, 4), np.uint8); chars = []; fila = 0; av = {}
    for c in LETRAS:
        av[c] = f.getlength(c, features=rasgos); b = f.getbbox(c, anchor='ls', features=rasgos); w, h = b[2] - b[0] + 2 * m, b[3] - b[1] + 2 * m
        if c == ' ': chars.append((32, 0, 0, 0, 0, 0, base, round(av[c]))); continue
        if x + w + 2 > W: x = 0; y += fila + 2; fila = 0
        t = Image.new('L', (w, h), 0); ImageDraw.Draw(t).text((m - b[0], m - b[1]), c, 255, f, anchor='ls', features=rasgos); a = np.asarray(t) / 255
        # sombra: un borde fino y otro difuminado, para que se lea encima de cualquier dibujo
        s = np.clip(nd.gaussian_filter(nd.grey_dilation(a, size=(round(px * borde) * 2 + 1,) * 2), px * borde * .5) * 1.15, 0, 1) * .85
        al = a + s * (1 - a); col = np.where(al[..., None] > 0, (a[..., None] * 255 + (s * (1 - a))[..., None] * np.array([8, 5, 12])) / np.maximum(al, 1e-6)[..., None], 0)
        im[y:y + h, x:x + w, :3] = col; im[y:y + h, x:x + w, 3] = al * 255
        chars.append((ord(c), x, y, w, h, b[0] - m, base + b[1] - m, round(av[c]))); x += w + 2; fila = max(fila, h)
    pares = [(ord(a), ord(b), round(f.getlength(a + b, features=rasgos) - av[a] - av[b])) for a in LETRAS if a.isalpha() for b in LETRAS if b.isalpha() or b in '.,']
    pares = [p for p in pares if abs(p[2]) >= 1]
    alto = y + fila + 2; Image.fromarray(im[:alto]).save(f'{salida}/{nombre}.png', optimize=True)
    n = lambda i, x, y, w, h, ox, oy, a: f'<char id="{i}" x="{x}" y="{y}" width="{w}" height="{h}" xoffset="{ox}" yoffset="{oy}" xadvance="{a}" page="0" chnl="15"/>'
    k = ''.join(f'<kerning first="{a}" second="{b}" amount="{q}"/>' for a, b, q in pares)
    open(f'{salida}/{nombre}.xml', 'w').write(f'<?xml version="1.0"?><font><info face="{nombre}" size="{px}"/><common lineHeight="{L}" base="{base}" scaleW="{W}" scaleH="{alto}" pages="1"/><pages><page id="0" file="{nombre}.png"/></pages><chars count="{len(chars)}">{"".join(n(*c) for c in chars)}</chars><kernings count="{len(pares)}">{k}</kernings></font>')
    print(nombre, W, alto, 'pares', len(pares), 'cifras', rasgos)

if __name__ == '__main__':
    for n in FUENTES: crear(n, sys.argv[1])

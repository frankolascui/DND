# Convierte una fuente pixelada (.ttf) en una imagen con todas las letras y un
# archivo .xml que dice dónde está cada una. Phaser lo llama "bitmap font".
# Cada píxel de la letra se mira en el centro de su cuadrito: sale nítida.
import math, sys
from functools import reduce
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from PIL import Image, ImageDraw

LETRAS = ''.join(chr(i) for i in range(32, 127)) + 'áéíóúüñÁÉÍÓÚÜÑ¡¿«»·×…'

def matriz(ruta):
    f = TTFont(ruta); cm = f.getBestCmap(); gs = f.getGlyphSet(); hm = f['hmtx']; xs = []
    trazos = {}
    for ch in LETRAS:
        if ord(ch) not in cm: continue
        pen = DecomposingRecordingPen(gs); gs[cm[ord(ch)]].draw(pen); cont = []; cur = []
        for op, a in pen.value:
            if op == 'moveTo': cur = [a[0]]
            elif op in ('lineTo', 'qCurveTo', 'curveTo'): cur += list(a)
            elif op in ('closePath', 'endPath'): cont.append(cur)
        trazos[ch] = (cont, hm[cm[ord(ch)]][0])
        xs += [abs(int(v)) for c in cont for p in c for v in p] + [hm[cm[ord(ch)]][0]]
    # tamaño del píxel: el divisor que comparten casi todas las coordenadas
    # (con tolerancia: algunas fuentes redondean los decimales)
    err = lambda u: sum(abs(v / u - round(v / u)) for v in xs) / len(xs)
    u = max((x for x in [i / 2 for i in range(60, 520)]), key=lambda u: (err(u) < .03, u if err(u) < .03 else -err(u)))
    return trazos, u

def dentro(cont, x, y):
    w = 0
    for c in cont:
        for i in range(len(c)):
            (x1, y1), (x2, y2) = c[i], c[(i + 1) % len(c)]
            if (y1 <= y) != (y2 <= y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1): w += 1 if y2 > y1 else -1
    return w != 0

def crear(ruta, nombre, salida, borde=True):
    trazos, u = matriz(ruta); G = {}
    for ch, (cont, av) in trazos.items():
        pts = [p for c in cont for p in c]
        if not pts: G[ch] = ([], 0, 0, round(av / u)); continue
        x0, x1 = math.floor(min(p[0] for p in pts) / u + .1), math.ceil(max(p[0] for p in pts) / u - .1)
        y0, y1 = math.floor(min(p[1] for p in pts) / u + .1), math.ceil(max(p[1] for p in pts) / u - .1)
        filas = [[dentro(cont, (x + .5) * u, (y + .5) * u) for x in range(x0, x1)] for y in range(y1 - 1, y0 - 1, -1)]
        G[ch] = (filas, x0, y1, round(av / u))
    alto = max(g[2] for g in G.values()); bajo = max(len(g[0]) - g[2] for g in G.values()); linea = alto + bajo
    b = 1 if borde else 0; W = 256; x = y = 0; im = Image.new('RGBA', (W, 512)); px = im.load(); xml = []
    for ch, (filas, x0, y1, av) in G.items():
        w = (len(filas[0]) if filas else 0) + 2 * b; h = len(filas) + 2 * b
        if x + w + 1 > W: x = 0; y += linea + 2 * b + 1
        if filas:
            for j, f in enumerate(filas):
                for i, on in enumerate(f):
                    if on and b:
                        for dx in (-1, 0, 1):
                            for dy in (-1, 0, 1):
                                q = (x + b + i + dx, y + b + j + dy)
                                if px[q][3] == 0: px[q] = (12, 9, 16, 255)
            for j, f in enumerate(filas):
                for i, on in enumerate(f):
                    if on: px[x + b + i, y + b + j] = (255, 255, 255, 255)
        xml.append(f'<char id="{ord(ch)}" x="{x}" y="{y}" width="{w if filas else 0}" height="{h if filas else 0}" xoffset="{x0 - b}" yoffset="{alto - y1 - b}" xadvance="{av}" page="0" chnl="15"/>')
        x += w + 1
    im = im.crop((0, 0, W, y + linea + 3)); im.save(f'{salida}/{nombre}.png')
    open(f'{salida}/{nombre}.xml', 'w').write(f'<?xml version="1.0"?><font><info face="{nombre}" size="{linea}"/><common lineHeight="{linea}" base="{alto}" scaleW="{W}" scaleH="{im.height}" pages="1"/><pages><page id="0" file="{nombre}.png"/></pages><chars count="{len(xml)}">{"".join(xml)}</chars></font>')
    print(nombre, 'pixel', u, 'linea', linea); return G, alto, linea

if __name__ == '__main__':
    salida = sys.argv[1]
    for a in sys.argv[2:]:
        ruta, nombre = a.split('='); crear(ruta, nombre, salida)

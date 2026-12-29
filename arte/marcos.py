# Marcos de la interfaz: el panel y los botones. Se dibujan a 4 veces su tamaño con fórmulas
# de distancia (a cuánto está cada punto del borde), y el juego los estira sin deformar las esquinas.
#   python3 marcos.py carpeta_de_salida
import sys
import numpy as np
from PIL import Image

E = 4   # puntos de dibujo por cada punto del juego
hx = lambda c: np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], float)

def marco(w, h, arriba, abajo, oro, oro2, muesca, joya=None, opaco=1, brillo=0):
    H, W = h * E, w * E; y, x = np.mgrid[0:H, 0:W]; x = (x + .5) / E; y = (y + .5) / E
    cx, cy = np.minimum(x, w - x), np.minimum(y, h - y)            # distancia al lado más cercano
    d = np.minimum(np.minimum(cx, cy) - .5, np.hypot(cx - .5, cy - .5) - muesca)   # >0 dentro; esquinas mordidas en redondo
    cubre = lambda v: np.clip(v * E + .5, 0, 1)[..., None]
    v = np.clip((y - 2) / (h - 4), 0, 1)[..., None]; fondo = hx(arriba) * (1 - v) + hx(abajo) * v
    col = np.zeros((H, W, 3)); al = np.zeros((H, W, 1))
    def pinta(c, a):
        nonlocal col, al
        n = a + al * (1 - a); col = np.where(n > 0, (c * a + col * al * (1 - a)) / np.maximum(n, 1e-6), col); al = n
    metal = hx(oro) * (1 - v) + hx(oro2) * v
    pinta(np.array([6, 4, 9.]), cubre(d + .5) * .9)                # filo oscuro
    pinta(metal, cubre(d))                                         # borde metálico
    pinta(np.array([6, 4, 9.]), cubre(d - 1.1))
    pinta(fondo, cubre(d - 1.6) * opaco)
    if brillo: pinta(np.array([255, 235, 200.]), cubre(d - 1.6) * np.clip(1 - (y - 1.6) / (h * .45), 0, 1)[..., None] * brillo)
    pinta(metal, (cubre(d - 3) - cubre(d - 3.5)) * .45)            # línea fina interior
    if joya:                                                       # un rombo en cada esquina
        r = np.abs(cx - 4.6) + np.abs(cy - 4.6)
        pinta(np.array([6, 4, 9.]), cubre(3.9 - r)); pinta(metal, cubre(3.3 - r)); pinta(hx(joya), cubre(1.9 - r)); pinta(np.array([255, 220, 200.]), cubre(.7 - np.abs(cx - 4.2) - np.abs(cy - 4.1)) * .8)
    return np.dstack([col, al[..., 0] * 255]).clip(0, 255).astype(np.uint8)

if __name__ == '__main__':
    s = sys.argv[1]
    Image.fromarray(marco(64, 64, '#1d1729', '#110d18', '#d9b56a', '#7d5a2c', 0, '#b8323c')).save(f'{s}/panel.png', optimize=True)
    bs = [marco(48, 32, *a) for a in (('#2b2239', '#1a1424', '#a8844c', '#5e4526', 3.4), ('#43345a', '#2a2039', '#f0d08a', '#a87c40', 3.4), ('#1b1722', '#15121b', '#4a4452', '#35303c', 3.4), ('#7a2433', '#3d101c', '#ffe0a0', '#b98a48', 3.4, None, 1, .1))]
    Image.fromarray(np.hstack(bs)).save(f'{s}/boton.png', optimize=True)

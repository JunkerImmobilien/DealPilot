# Setzt echte Chat-Ausschnitte (Lauf 12.12.2026) perspektivisch in den gruenen Bildschirm der KI-Szenen.
# Aufruf: python compose.py <quelle-ordner>
import sys, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
Q = sys.argv[1]
F = lambda n: Image.open(f"{Q}/frames/{n}.png").convert("RGB")
X0, W = 566, 752
C = {
 'bub_fertig': ('f0',   (860, 50, 1312, 104)),
 'txt_lese':   ('f0',   (570, 135, 1000, 166)),
 'unterlagen': ('f0',   (586, 284, 1294, 655)),
 'baulasten':  ('f384', (586, 44, 1294, 380)),
 'urteil':     ('f400', (586, 281, 1279, 706)),
 'wert':       ('f290', (570, 238, 1312, 718)),
 'zielbild':   ('f370', (586, 243, 1294, 640)),
 'szenarien':  ('f392', (588, 323, 1278, 580)),
 'argumente':  ('f384', (588, 550, 1294, 737)),
 'eingabe':    ('f0',   (553, 787, 1328, 838)),
}
INHALT = {
 'einsatz':      ['bub_fertig', 'txt_lese', 'unterlagen', 'baulasten', 'argumente', 'urteil', 'zielbild'],
 'score':        ['bub_fertig', 'txt_lese', 'urteil', 'unterlagen', 'szenarien', 'argumente', 'zielbild'],
 #'bub_fertig', 'txt_lese', 'urteil', 'unterlagen', 'szenarien', 'argumente'],
 'unterlagen':   ['bub_fertig', 'txt_lese', 'unterlagen', 'baulasten', 'argumente', 'urteil', 'zielbild'],
 #'bub_fertig', 'txt_lese', 'unterlagen', 'baulasten', 'argumente', 'urteil'],
 'wert':         ['wert', 'zielbild', 'szenarien', 'argumente'],
 #'wert', 'zielbild', 'szenarien'],
 'miete':        ['zielbild', 'szenarien', 'urteil', 'argumente', 'baulasten'],
 #'zielbild', 'szenarien', 'urteil', 'argumente'],
 'besichtigung': ['argumente', 'baulasten', 'urteil', 'zielbild', 'szenarien'],
 #'argumente', 'baulasten', 'urteil', 'zielbild'],
}
def crop(k):
    n, b = C[k]; return F(n).crop(b), b[0]
def screen(name, H):
    s = Image.new('RGB', (W, H), 'white'); d = ImageDraw.Draw(s)
    y = 110
    for k in INHALT[name]:
        im, x = crop(k)
        if y > H - 130: break
        s.paste(im, (max(0, x - X0), y)); y += im.height + 22
    d.rectangle((0, H - 150, W, H), fill='white')
    e, x = crop('eingabe'); s.paste(e, (max(0, x - X0 - 12), H - e.height - 46))
    d.rounded_rectangle((W//2-92, 22, W//2+92, 74), 26, fill='black')   # Kamera-Aussparung
    return s
def homography(src, dst):
    A = []
    for (x, y), (u, v) in zip(src, dst):
        A += [[x, y, 1, 0, 0, 0, -u*x, -u*y], [0, 0, 0, x, y, 1, -v*x, -v*y]]
    b = [c for p in dst for c in p]
    h = np.linalg.solve(np.array(A, float), np.array(b, float)); return np.append(h, 1).reshape(3, 3)
def szene(nr, inhalt, groesse, ziel, spiegeln=False):
    sc = Image.open(f"{Q}/ki/s{nr}.png").convert('RGB').resize(groesse, Image.LANCZOS)
    if spiegeln: sc = sc.transpose(Image.FLIP_LEFT_RIGHT)
    a = np.asarray(sc).astype(int); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    gruen = (g - np.maximum(r, b))
    m = (g > 140) & (r < 140) & (b < 140)
    c = m.sum(1); nz = np.nonzero(c)[0]
    runs = []; s0 = p = nz[0]
    for y in nz[1:]:
        if y != p + 1: runs.append((s0, p)); s0 = y
        p = y
    runs.append((s0, p)); y0, y1 = max(runs, key=lambda t: c[t[0]:t[1]+1].max())
    mm = np.zeros_like(m); mm[y0:y1+1] = m[y0:y1+1]
    ys, xs = np.nonzero(mm); su, di = xs + ys, xs - ys
    q = [(xs[su.argmin()], ys[su.argmin()]), (xs[di.argmax()], ys[di.argmax()]),
         (xs[su.argmax()], ys[su.argmax()]), (xs[di.argmin()], ys[di.argmin()])]
    cx, cy = np.mean([p[0] for p in q]), np.mean([p[1] for p in q])
    q = [(cx + (x - cx) * 1.035, cy + (y - cy) * 1.02) for x, y in q]
    w = math.dist(q[0], q[1]); h = math.dist(q[0], q[3])
    H = int(W * h / w)
    scr = screen(inhalt, H)
    Hm = homography(q, [(0, 0), (W, 0), (W, H), (0, H)])   # Ziel -> Quelle fuer PIL
    warped = sc.copy(); weiss = Image.new('RGB', sc.size, 'white')
    warped = scr.transform(sc.size, Image.PERSPECTIVE, tuple((Hm / Hm[2, 2]).flatten()[:8]), Image.BICUBIC, fillcolor='white')
    # weiche Maske aus der Gruen-Staerke, nur im Bildschirmbereich
    alpha = np.clip((gruen - 25) * 3.0, 0, 255); alpha[:y0-3] = 0; alpha[y1+4:] = 0
    am = Image.fromarray(alpha.astype('uint8')).filter(ImageFilter.GaussianBlur(0.7))
    out = Image.composite(warped, sc, am)
    # Gruenstich ausserhalb (Spiegelung, Kanten) entfaerben
    o = np.asarray(out).astype(int); r, g, b = o[..., 0], o[..., 1], o[..., 2]
    mx = np.maximum(r, b); sp = g > mx + 8
    lum = (0.3 * r + 0.59 * g + 0.11 * b) * 0.55
    rest = np.ones_like(sp); rest[y0:y1+1] = (alpha[y0:y1+1] < 10)
    sel = sp & rest.astype(bool)
    o[..., 0][sel] = np.clip(lum[sel] * 1.10, 0, 255); o[..., 1][sel] = np.clip(lum[sel] * 1.0, 0, 255); o[..., 2][sel] = np.clip(lum[sel] * 0.85, 0, 255)
    # verbleibender leichter Gruenstich an Kanten im Bildschirm
    sel2 = (g > mx + 8) & ~sel
    o[..., 1][sel2] = mx[sel2]
    Image.fromarray(o.astype('uint8')).save(f"{Q}/szenen/{ziel}.png"); print(ziel, H, [tuple(int(v) for v in p) for p in q])
FEED = (1080, 1350); STORY = (1080, 1930); LI = (1121, 627)
szene(0, 'score', FEED, '1-score')
szene(2, 'unterlagen', FEED, '2-unterlagen')
szene(1, 'wert', FEED, '3-wert')
szene(3, 'miete', FEED, '4-miete')
szene(0, 'besichtigung', FEED, '5-besichtigung', True)
szene(3, 'einsatz', FEED, '6-einsatz', True)
szene(2, 'score', FEED, '7-verbinden', True)
szene(4, 'score', STORY, '8-score-story')
szene(5, 'wert', STORY, '9-wert-story')
szene(6, 'score', LI, '10-score-li')

# v4 (12.12.2026): setzt echte DealPilot-Ansichten (MCP-App-Ansichten mit echter Werkzeugausgabe, ansicht.py)
# perspektivisch in den MAGENTA-Bildschirm der Higgsfield-Tagszenen (ki/q*.png). Gerüst aus v3/compose.py.
# Aufruf: python compose.py
import sys, math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
Q = os.path.dirname(os.path.abspath(__file__))
W = 752
def screen(view, off, H):
    s = Image.new('RGB', (W, H), (253, 252, 250)); d = ImageDraw.Draw(s)
    v = Image.open(f"{Q}/ansichten/{view}.png").convert('RGB')
    s.paste(v.crop((0, off, 750, off + H - 90)), (1, 90))
    d.rounded_rectangle((W//2-92, 22, W//2+92, 74), 26, fill='black')   # Kamera-Aussparung
    return s
def homography(src, dst):
    A = []
    for (x, y), (u, v) in zip(src, dst):
        A += [[x, y, 1, 0, 0, 0, -u*x, -u*y], [0, 0, 0, x, y, 1, -v*x, -v*y]]
    b = [c for p in dst for c in p]
    h = np.linalg.solve(np.array(A, float), np.array(b, float)); return np.append(h, 1).reshape(3, 3)
def laeufe(c):
    nz = np.nonzero(c)[0]; runs = []; s0 = p = nz[0]
    for y in nz[1:]:
        if y != p + 1: runs.append((s0, p)); s0 = y
        p = y
    runs.append((s0, p)); return max(runs, key=lambda t: c[t[0]:t[1]+1].sum())
def szene(nr, view, off, groesse, ziel):
    sc = Image.open(f"{Q}/ki/q{nr}.png").convert('RGB').resize(groesse, Image.LANCZOS)
    a = np.asarray(sc).astype(int); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mag = np.minimum(r, b) - g
    m = (r > 170) & (b > 170) & (g < 120)
    y0, y1 = laeufe(m.sum(1)); x0, x1 = laeufe(m[y0:y1+1].sum(0))
    mm = np.zeros_like(m); mm[y0:y1+1, x0:x1+1] = m[y0:y1+1, x0:x1+1]
    ys, xs = np.nonzero(mm); su, di = xs + ys, xs - ys
    q = [(xs[su.argmin()], ys[su.argmin()]), (xs[di.argmax()], ys[di.argmax()]),
         (xs[su.argmax()], ys[su.argmax()]), (xs[di.argmin()], ys[di.argmin()])]
    cx, cy = np.mean([p[0] for p in q]), np.mean([p[1] for p in q])
    q = [(cx + (x - cx) * 1.035, cy + (y - cy) * 1.02) for x, y in q]
    w = math.dist(q[0], q[1]); h = math.dist(q[0], q[3]); H = int(W * h / w)
    scr = screen(view, off, H)
    Hm = homography(q, [(0, 0), (W, 0), (W, H), (0, H)])
    warped = scr.transform(sc.size, Image.PERSPECTIVE, tuple((Hm / Hm[2, 2]).flatten()[:8]), Image.BICUBIC, fillcolor='white')
    alpha = np.clip((mag - 30) * 3.0, 0, 255)
    box = np.zeros_like(m); box[max(0,y0-4):y1+5, max(0,x0-6):x1+7] = True; alpha[~box] = 0
    am = Image.fromarray(alpha.astype('uint8')).filter(ImageFilter.GaussianBlur(0.7))
    out = Image.composite(warped, sc, am)
    o = np.asarray(out).astype(int); r, g, b = o[..., 0], o[..., 1], o[..., 2]
    nah = np.zeros_like(m); nah[max(0,y0-40):y1+90, max(0,x0-40):x1+41] = True
    sp = (np.minimum(r, b) > g + 10) & nah & (alpha < 10)
    lum = (0.3 * r + 0.59 * g + 0.11 * b)
    for k in (0, 1, 2): o[..., k][sp] = np.clip(lum[sp], 0, 255)
    Image.fromarray(o.astype('uint8')).save(f"{Q}/szenen/{ziel}.png"); print(ziel, nr, view, H)
FEED = (1080, 1350); LI = (1121, 627)
# LinkedIn: Motiv -> (Szene quer, Ansicht, Versatz)
LIJOBS = {
 1: (2, 'steckbrief-ankauf', 0),   2: (1, 'score-ankauf', 0),       3: (4, 'steckbrief-ankauf', 0),
 4: (5, 'score-ankauf', 0),        5: (10, 'steckbrief-ankauf', 0), 6: (3, 'mietleiter-bestand', 0),
 7: (0, 'mietleiter-bestand', 0),  8: (11, 'cockpit-bestand', 0),   9: (4, 'cockpit-bestand', 0),
 10: (1, 'steuerverlauf-bestand', 0), 11: (2, 'steuerverlauf-bestand', 0), 12: (5, 'steuerverlauf-bestand', 350),
 13: (3, 'cockpit-bestand', 0),    14: (0, 'wert-bestand', 0),      15: (10, 'wert-bestand', 0),
 16: (11, 'score-ankauf', 0),      17: (2, 'score-ankauf', 0),      18: (1, 'steckbrief-ankauf', 0),
 19: (5, 'cockpit-bestand', 0),    20: (3, 'score-ankauf', 0),
}
FEEDJOBS = {1: (8, 'steckbrief-ankauf', 0), 2: (9, 'score-ankauf', 0), 6: (7, 'mietleiter-bestand', 0),
 13: (6, 'cockpit-bestand', 0), 14: (9, 'wert-bestand', 0), 16: (8, 'score-ankauf', 0), 19: (7, 'cockpit-bestand', 0)}
nur = sys.argv[1:]
for n, (s, v, o) in LIJOBS.items():
    if not nur or f'li{n}' in nur: szene(s, v, o, LI, f'li-{n:02d}')
for n, (s, v, o) in FEEDJOBS.items():
    if not nur or f'feed{n}' in nur: szene(s, v, o, FEED, f'feed-{n:02d}')

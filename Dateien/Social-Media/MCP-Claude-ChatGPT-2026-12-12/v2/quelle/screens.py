# Baut die Handy-Bildschirme aus echten Frames des Laufs vom 12.12.2026
# (lindenallee-claude-ergebnisse.mp4, Frames in quelle/frames/, Zeit in Sekunden im Dateinamen).
# Nur Ausschnitte, nichts nachgezeichnet. Kopfzeilen mit "DealPilot Staging" sind weggeschnitten.
import sys
from PIL import Image, ImageDraw
Q = sys.argv[1]
F = lambda n: Image.open(f"{Q}/frames/{n}.png").convert("RGB")
X0 = 566          # linke Kante der Chatspalte im Frame
W = 752           # Breite der Chatspalte
C = {
 'bub_fertig': ('f0',   (860, 50, 1312, 104)),
 'txt_lese':   ('f0',   (570, 135, 1000, 166)),
 'unterlagen': ('f0',   (586, 284, 1294, 655)),
 'urteil':     ('f400', (586, 281, 1279, 706)),
 'wert':       ('f290', (570, 238, 1312, 718)),
 'zielbild':   ('f370', (586, 243, 1294, 640)),
 'szenarien':  ('f392', (588, 323, 1278, 580)),
 'argumente':  ('f384', (588, 550, 1294, 737)),
 'eingabe':    ('f0',   (553, 787, 1328, 838)),
}
def crop(k):
    n, b = C[k]; return F(n).crop(b), b[0]
def screen(name, teile, H=1600):
    s = Image.new('RGB', (W, H), 'white')
    d = ImageDraw.Draw(s)
    d.rounded_rectangle((W//2-95, 18, W//2+95, 70), 26, fill='black')   # Kamera-Aussparung
    y = 104
    for k in teile:
        if k == '|': y += 30; continue
        im, x = crop(k)
        s.paste(im, (max(0, x - X0), y)); y += im.height + 22
    e, x = crop('eingabe')
    e = e.crop((0, 0, min(e.width, W + 10), e.height))
    s.paste(e, (max(0, x - X0 - 4), H - e.height - 40))
    s.save(f"{Q}/screens/{name}.png"); print(name, y, H)
screen('score',      ['bub_fertig', 'txt_lese', 'unterlagen', 'urteil'])
screen('unterlagen', ['bub_fertig', 'txt_lese', 'unterlagen', 'argumente'])
screen('wert',       ['wert', 'zielbild'])
screen('miete',      ['zielbild', 'szenarien'])
screen('besichtigung', ['argumente', 'urteil'])

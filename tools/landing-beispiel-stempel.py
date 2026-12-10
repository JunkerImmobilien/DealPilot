#!/usr/bin/env python3
"""tools/landing-beispiel-stempel.py · landing-beispiele-3 (10.12.2026)

Stempelt ein Beispiel-PDF der Landing (echter Generator, Beispielkonto auf Staging) und schreibt die Seitenbilder.
Am Inhalt der PDF wird nichts geaendert, es wird nur ueberlagert:
  - Wasserzeichen „BEISPIEL“ schraeg auf jeder Seite (Gold, sehr hell)
  - Seite 1: Kasten „<TITEL> MIT VERÄNDERTEN WERTEN“ mit dem Satz, was veraendert ist
  - ab Seite 2: oben rechts „BEISPIEL MIT VERÄNDERTEN WERTEN“
Danach die ersten N Seiten als WebP (Breite 1200 px) fuer den Blaetterer der Landing.

  python tools/landing-beispiel-stempel.py <roh.pdf> <ziel.pdf> <bildpraefix> "<Kastentitel>" [seiten=8]
  z. B. ... lb-mb.pdf frontend/landing/medien/beispiele/beispiel-marktbericht.pdf
            frontend/landing/medien/beispiele/beispiel-marktbericht-seite "BEISPIELBERICHT"
"""
import sys
import io
import fitz  # PyMuPDF
from PIL import Image

roh, ziel, praefix, titel = sys.argv[1:5]
seiten = int(sys.argv[5]) if len(sys.argv) > 5 else 8
GOLD = (0xC9 / 255, 0xA8 / 255, 0x4C / 255)
GOLD_D = (0xB8 / 255, 0x93 / 255, 0x2F / 255)
SATZ = 'Kaufpreis, Darlehen, Zins und Leerstandsannahme sind für dieses Beispiel verändert. Kein Angebot, keine Kaufempfehlung.'
SATZ2 = 'Die Anschrift ist geändert, die Innenaufnahmen sind Beispielbilder.'

d = fitz.open(roh)
for i, p in enumerate(d):
    w, h = p.rect.width, p.rect.height
    # Wasserzeichen: 30 Grad, Mitte der Seite
    text = 'BEISPIEL'
    gr = 118
    breite = fitz.get_text_length(text, fontname='hebo', fontsize=gr)
    mitte = fitz.Point(w / 2, h / 2)
    start = fitz.Point(mitte.x - breite / 2, mitte.y + gr * 0.35)
    p.insert_text(start, text, fontname='hebo', fontsize=gr, color=GOLD, fill_opacity=0.09,
                  morph=(mitte, fitz.Matrix(-32)), overlay=True)
    if i == 0:
        r = fitz.Rect(40, h * 0.772, w - 40, h * 0.772 + 56)
        p.draw_rect(r, color=GOLD, fill=(1, 0.985, 0.94), width=1.2, overlay=True)
        p.insert_text(fitz.Point(r.x0 + 13, r.y0 + 18), titel + ' MIT VERÄNDERTEN WERTEN', fontname='helv', fontsize=8.6, color=(0.09, 0.08, 0.05))
        p.insert_text(fitz.Point(r.x0 + 13, r.y0 + 32), SATZ, fontname='helv', fontsize=7.4, color=(0.09, 0.08, 0.05))
        p.insert_text(fitz.Point(r.x0 + 13, r.y0 + 44), SATZ2, fontname='helv', fontsize=7.4, color=(0.09, 0.08, 0.05))
    else:
        t = 'BEISPIEL MIT VERÄNDERTEN WERTEN'
        tb = fitz.get_text_length(t, fontname='hebo', fontsize=6.4)
        p.insert_text(fitz.Point(w - 40 - tb, 15), t, fontname='hebo', fontsize=6.4, color=GOLD_D)
d.save(ziel, garbage=3, deflate=True)

for i in range(min(seiten, len(d))):
    pix = d[i].get_pixmap(dpi=145)   # A4 bei 145 dpi = rund 1199 px Breite
    im = Image.open(io.BytesIO(pix.tobytes('png'))).convert('RGB')
    if im.width != 1200:
        im = im.resize((1200, round(im.height * 1200 / im.width)), Image.LANCZOS)
    im.save('%s-%d.webp' % (praefix, i + 1), 'WEBP', quality=82, method=6)
print(ziel, len(d), 'Seiten,', min(seiten, len(d)), 'Bilder')

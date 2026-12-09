# Ü4 in videos.json auf die Fassung v1209b bringen: Einstieg-Kapitel, Zeiten aus der Kapiteldatei, neue Dateinamen.
# Textuell ersetzt, damit das Format der Datei bleibt.
import json, re, sys
HIER = 'E:/DealPilot/repo/Dateien/Videos/akquise-gesamt-2026-12-09'
VJ = 'E:/DealPilot/repo/frontend/landing/assets/videothek/videos.json'
kap = json.load(open(HIER + '/ausgabe2/akquise-claude-16x9.kapitel.json', encoding='utf-8'))
dauer = round(float(sys.argv[1]))
sp = {k['id']: k for k in json.load(open(HIER + '/sprechtext.json', encoding='utf-8'))['kapitel']}
s = open(VJ, encoding='utf-8').read()
a = s.index('"id": "ueberblick-4-akquise-mit-claude"'); b = s.index('"youtube"', a)
block = s[a:b]
block = block.replace('"dauer": 538,', f'"dauer": {dauer},')
block = block.replace('-v1209.mp4', '-v1209b.mp4').replace('-v1209-sprecher.mp4', '-v1209b-sprecher.mp4').replace('-v1209.webp', '-v1209b.webp')
zeilen = []
ids = ['vorspann'] + [f'k{i:02d}' for i in range(1, 12)]
for m, i in zip(kap, ids):
    titel = m['titel']
    titel = re.sub(r'^\d+ · ', '', titel)
    text = sp[i]['text'].replace('Deal-Pilot', 'DealPilot').replace('www Punkt Dealpilot Punkt immo', 'www.dealpilot.immo')
    t = 0 if i == 'vorspann' else round(m['start'])
    zeilen.append('        { "t": %d, "titel": %s, "stichworte": %s }' % (t, json.dumps(titel, ensure_ascii=False), json.dumps(text, ensure_ascii=False)))
k0 = block.index('"kapitel": [') + len('"kapitel": [')
k1 = block.index(']', k0)
block = block[:k0] + '\n' + ',\n'.join(zeilen) + '\n      ' + block[k1:]
s = s[:a] + block + s[b:]
json.loads(s)
open(VJ, 'w', encoding='utf-8', newline='\n').write(s)
print(dauer, [(z.split('"t": ')[1].split(',')[0]) for z in zeilen])

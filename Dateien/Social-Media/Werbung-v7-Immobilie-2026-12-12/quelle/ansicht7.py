# v7: echte MCP-App-Ansicht mit echter Werkzeugausgabe rendern, optional mit Objektfoto in _meta['dealpilot/foto']
# (so liefert der Server das Titelbild an die Ansicht). Aufruf: python ansicht7.py <ui> <daten.json> <ziel> <hoehe> [foto.jpg]
import sys, json, subprocess, os, base64, io
from PIL import Image
ui, daten, ziel, hoehe = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4])
foto = sys.argv[5] if len(sys.argv) > 5 else None
Q = os.path.dirname(os.path.abspath(__file__))
html = open(f"E:/DealPilot/repo/backend/src/services/mcp/ui/{ui}", encoding='utf-8').read()
d = json.load(open(f"{Q}/daten/{daten}", encoding='utf-8'))
meta = None
if foto:
    im = Image.open(f"{Q}/ki/{foto}").convert('RGB'); im.thumbnail((900, 900))
    b = io.BytesIO(); im.save(b, 'JPEG', quality=85)
    meta = {'dealpilot/foto': 'data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode()}
inj = ('<link rel="stylesheet" href="file:///E:/DealPilot/repo/frontend/fonts/dp-fonts.css">'
       '<script>window.openai={toolOutput:' + json.dumps(d, ensure_ascii=False) + ',toolResponseMetadata:' + json.dumps(meta) + ',theme:"light"};'
       'document.documentElement.setAttribute("data-theme","light");</script>')
html = html.replace('<head>', '<head>' + inj, 1)
# marktbericht.html reicht im window.openai-Zweig die Metadaten nicht weiter (Z. 436), im Host-Zweig (Claude) schon.
# Fuer das Rendern wie im Host-Zweig: Metadaten mitgeben.
html = html.replace('if (window.openai && window.openai.toolOutput) zeigen(window.openai.toolOutput);',
                    'if (window.openai && window.openai.toolOutput) zeigen(window.openai.toolOutput, window.openai.toolResponseMetadata || null);')
p = f"{Q}/ansichten/{ziel}.html"; open(p, 'w', encoding='utf-8').write(html)
ch = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
prof = os.path.join(os.environ.get('TEMP', '.'), 'dp-v7-render-profil')
subprocess.run([ch, '--headless=new', f'--user-data-dir={prof}', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1.5',
  '--allow-file-access-from-files', '--virtual-time-budget=4000', f'--window-size=500,{hoehe}', f'--screenshot={Q}/ansichten/{ziel}.png',
  'file:///' + p.replace('\\', '/')], capture_output=True)
print(ziel)

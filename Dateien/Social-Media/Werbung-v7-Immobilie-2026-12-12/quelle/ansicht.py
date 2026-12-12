# v7 (aus v4 uebernommen): echte DealPilot-Ansicht (MCP-App-HTML aus backend/src/services/mcp/ui) mit echter Werkzeugausgabe (daten/*.json)
# rendern, wie Claude sie im Chat zeigt. Aufruf: python ansicht.py <ui-datei> <daten.json> <ziel-name> [hoehe]
import sys, json, subprocess, os
ui, daten, ziel = sys.argv[1], sys.argv[2], sys.argv[3]
hoehe = int(sys.argv[4]) if len(sys.argv) > 4 else 1700
Q = os.path.dirname(os.path.abspath(__file__))
html = open(f"E:/DealPilot/repo/backend/src/services/mcp/ui/{ui}", encoding='utf-8').read()
d = json.load(open(f"{Q}/daten/{daten}", encoding='utf-8'))
inj = ('<link rel="stylesheet" href="file:///E:/DealPilot/repo/frontend/fonts/dp-fonts.css">'
       '<script>window.openai={toolOutput:' + json.dumps(d, ensure_ascii=False) + ',toolResponseMetadata:null,theme:"light"};'
       'document.documentElement.setAttribute("data-theme","light");</script>')
html = html.replace('<head>', '<head>' + inj, 1)
p = f"{Q}/ansichten/{ziel}.html"; open(p, 'w', encoding='utf-8').write(html)
ch = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
prof = os.path.join(os.environ.get('TEMP', '.'), 'dp-v7-render-profil')
subprocess.run([ch, '--headless=new', f'--user-data-dir={prof}', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1.5',
  '--allow-file-access-from-files', '--virtual-time-budget=4000', f'--window-size=500,{hoehe}', f'--screenshot={Q}/ansichten/{ziel}.png',
  'file:///' + p.replace('\\', '/')], capture_output=True)
print(ziel)

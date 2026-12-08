# Laptop für die Hero-Demo (demo-hero-3d-foto.html, demo-hero-3d-webgl.html)

Stand 29.11.2026, H1.

- **Kein fremdes Modell, kein Foto aus einer Bilddatenbank, keine KI-Generierung.** Der Laptop ist in
  `../../demo-hero-3d-webgl.js` aus abgerundeten Boxen (three.js `RoundedBoxGeometry`) gebaut, ohne Markenlogo.
- `laptop-studio-1600.webp` und `laptop-studio-1000.webp` sind ein Standbild genau dieser Szene
  (`demo-hero-3d-webgl.js?standbild=1`, 2400 × 1500, Ausschnitt 1760 × 1100 ab x 345 / y 150, Alphakanal).
  Die Bildschirm-Ecken für die matrix3d-Abbildung in `demo-hero-3d-geraet.js` hat dieselbe Rechnung geliefert.
- three.js 0.160.0 (MIT-Lizenz), geladen von cdn.jsdelivr.net mit fester Version. Keine Namensnennung im Fuß nötig.
- Neu rendern: `_render.html` mit Importmap auf three@0.160.0 anlegen, `demo-hero-3d-webgl.js` als Modul laden,
  Seite mit `?standbild=1` öffnen, `window.__bild` (PNG) und `window.__ecken` auslesen, zuschneiden, als WebP mit Alpha speichern.

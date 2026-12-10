'use strict';
/* titelbild-v4.cjs (10.12.2026) · Werbefilm v4, NUR STAGING, nur Testkonten (*.dealpilot.test), läuft IM Backend-Container.
   Befund: Die Marktbericht-Ansicht des Connectors zeigt oben „Kein Titelbild am Objekt“, obwohl das Testhaus zwei Fotos hat.
   Ursache: mcp/marktbericht.js liest nur data._thumb (Vorschaubild als data-URL). Das erzeugt nur der Browser beim Speichern
   (storage.js _dpResizeDataUrl). Das Testhaus wurde über den Connector angelegt, seine Fotos liegen als dpfoto-Verweise in der
   Ablage, ein _thumb gibt es nicht.
   MODUS=lesen  : schreibt die Fotos nach /tmp/v4-fotos/ (zum Ansehen), ändert nichts.
   MODUS=setzen : setzt data._thumb aus THUMB (Datei mit data-URL), über objectService.update (Version, Fotos unverändert).
   MODUS=zurueck: entfernt data._thumb wieder (Rückbau), gibt den Stand aus. */
if (!/staging/i.test(process.env.APP_URL || process.env.FRONTEND_URL || '')) { console.error('ABBRUCH: nur Staging'); process.exit(2); }
const fs = require('fs');
const P = require('./src/db/pool');
const OS = require('./src/services/objectService');
const FO = require('./src/services/objektFotos');
(async () => {
  const email = process.env.KONTO, id = process.env.OBJEKT, modus = process.env.MODUS || 'lesen';
  if (!/\.dealpilot\.test$/.test(email || '')) throw new Error('nur Testkonten');
  const u = (await P.query('SELECT id FROM users WHERE email = $1', [email])).rows[0];
  const o = (await P.query('SELECT user_id, data, ai_analysis, photos, version FROM objects WHERE id = $1', [id])).rows[0];
  if (!u || !o || o.user_id !== u.id) throw new Error('Objekt gehört nicht zum Testkonto');
  const aus = { modus, version_vorher: o.version, thumb_vorher: typeof o.data._thumb === 'string' ? o.data._thumb.length : null, fotos: (o.photos || []).length };
  if (modus === 'lesen') {
    const liste = await FO.zumLesen(u.id, o.photos || []);
    fs.mkdirSync('/tmp/v4-fotos', { recursive: true });
    liste.forEach((s, i) => { const m = /^data:image\/(\w+);base64,(.*)$/.exec(s); if (m) fs.writeFileSync('/tmp/v4-fotos/foto' + i + '.' + m[1], Buffer.from(m[2], 'base64')); });
    aus.geschrieben = fs.readdirSync('/tmp/v4-fotos');
  } else if (modus === 'setzen' || modus === 'zurueck') {
    if (modus === 'setzen') {
      const t = fs.readFileSync(process.env.THUMB, 'utf8').trim();
      if (!/^data:image\/jpeg;base64,/.test(t) || t.length > 200 * 1024) throw new Error('THUMB ungültig');
      o.data._thumb = t;
    } else delete o.data._thumb;
    const r = await OS.update(u.id, id, { data: o.data, aiAnalysis: o.ai_analysis, photos: o.photos || [], expectedVersion: o.version });
    const n = (await P.query("SELECT version, photos, (data ? '_thumb') AS hat FROM objects WHERE id = $1", [id])).rows[0];
    aus.version_nachher = n.version; aus.thumb_nachher = n.hat; aus.fotos_nachher = (n.photos || []).length; aus.ok = !!r;
  }
  process.stdout.write(JSON.stringify(aus));
  process.exit(0);
})().catch((x) => { console.error(String(x && x.stack || x)); process.exit(1); });

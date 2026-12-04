'use strict';
/* tools/cockpit-tempo-live.js · cockpit-tempo-1 (06.12.2026) — laeuft IM Backend-Container (nur lesend).
 *
 * Gleichheit der Sammelabrufe des Portfolio-Cockpits mit den Einzelabrufen, je Nutzer mit gewonnenen Objekten:
 *   A  GET /objects/voll (objectService.getManyById)  ==  GET /objects/:id (getById) ohne photos, Feld fuer Feld,
 *      dazu ausstattung wie in der Route.
 *   B  /marktbericht/objects/history?keys=..&neueste=mit_wert  ==  je Schluessel ?key= und die Auswahl des
 *      Cockpits (juengster Stand mit market_value) — die ganze Zeile, nicht nur der Wert.
 *   C  /tax-records?nur=jahre (taxService.countYearsForUser)  ==  listForUser gezaehlt je Jahr.
 *
 *   node /app/cockpit-tempo-live.js [--nutzer=<n, Standard 8>]
 * Schreibt nichts. Gibt „LIVE <n> Punkte, <r> rot“ aus.
 */
const { query } = require('./src/db/pool');
const objectService = require('./src/services/objectService');
const taxService = require('./src/services/taxService');
const ausstattung = require('./src/services/ausstattung');

const MB = (process.env.MB_BACKEND_URL || 'http://mb-backend:4000/api/v1/marktbericht').replace(/\/+$/, '');
const N = Number((process.argv.find((a) => a.startsWith('--nutzer=')) || '--nutzer=8').split('=')[1]);
let n = 0, rot = 0;
const ok = (was, b, ist) => { n++; if (!b) rot++; console.log((b ? '  ok  ' : '  ROT ') + was + (!b && ist !== undefined ? ' -> ' + JSON.stringify(ist).slice(0, 300) : '')); };
const stab = (v) => JSON.stringify(v, (k, x) => (x instanceof Date ? x.toISOString() : x));
const mbGet = async (qs) => { const r = await fetch(MB + '/objects/history?' + qs); return { status: r.status, data: await r.json() }; };
function neuester(liste) {   /* dieselbe Auswahl wie dashboard.js _mbHistLaden */
  let l = null;
  (liste || []).forEach((h) => { if (h && h.market_value != null && (!l || new Date(h.created_at) >= new Date(l.created_at))) l = h; });
  return l;
}

(async () => {
  const nutzer = (await query(
    `SELECT user_id, count(*)::int AS n FROM objects WHERE kunden_freigabe_id IS NULL GROUP BY user_id HAVING count(*) > 0 ORDER BY count(*) DESC LIMIT $1`, [N * 3])).rows;
  let geprueft = 0, objGes = 0, histGes = 0, jahreGes = 0;
  for (const u of nutzer) {
    if (geprueft >= N) break;
    const liste = await objectService.listForUser(u.user_id, { limit: 500, offset: 0 });
    const ids = liste.map((o) => o.id);
    if (!ids.length) continue;
    const gew = liste.filter((o) => o.deal_won).map((o) => o.id);
    const auswahl = (gew.length ? gew : ids).slice(0, 50);
    geprueft++;
    const kurz = String(u.user_id).slice(0, 8);

    /* A */
    const viele = await objectService.getManyById(u.user_id, auswahl);
    const je = {}; viele.forEach((o) => { je[o.id] = o; });
    let gleichA = 0; const abw = [];
    for (const id of auswahl) {
      const e = await objectService.getById(u.user_id, id, { fotos: false });
      const a = Object.assign({}, e); delete a.photos;
      let _d = a.data; if (typeof _d === 'string') _d = JSON.parse(_d);
      const aMit = Object.assign({}, a, { ausstattung: ausstattung.ausstattung(_d) });
      const b = je[id]; let _d2 = b && b.data; if (typeof _d2 === 'string') _d2 = JSON.parse(_d2);
      const bMit = b ? Object.assign({}, b, { ausstattung: ausstattung.ausstattung(_d2) }) : null;
      if (bMit && stab(aMit) === stab(bMit)) gleichA++; else abw.push(id.slice(0, 8));
    }
    objGes += auswahl.length;
    ok(`A ${kurz}: ${auswahl.length} Objekte (${gew.length} gewonnen) Sammelabruf = Einzelabruf ohne Fotos`, gleichA === auswahl.length && viele.length === auswahl.length, abw);

    /* B */
    const keys = auswahl.map((id) => 'dp:' + id);
    const sam = await mbGet(new URLSearchParams({ user_id: u.user_id, keys: keys.join(','), neueste: 'mit_wert' }).toString());
    const samJe = {}; ((sam.data && sam.data.history) || []).forEach((h) => { (samJe[h.object_key] = samJe[h.object_key] || []).push(h); });
    let gleichB = 0, mitWert = 0; const abwB = [];
    for (const k of keys) {
      const ein = await mbGet(new URLSearchParams({ user_id: u.user_id, key: k }).toString());
      const alt = neuester((ein.data && ein.data.history) || []);
      const neu = neuester(samJe[k] || []);
      if (alt) mitWert++;
      if (stab(alt) === stab(neu) && (samJe[k] || []).length <= 1) gleichB++; else abwB.push(k.slice(3, 11));
    }
    histGes += mitWert;
    ok(`B ${kurz}: Marktbericht je Objekt (${mitWert} mit Wert) Sammelabruf = Auswahl aus dem ganzen Verlauf`, sam.status === 200 && gleichB === keys.length, { status: sam.status, abwB });

    /* C */
    const recs = await taxService.listForUser(u.user_id, 2000, 2100);
    const alt = {}; recs.forEach((s) => { alt[s.year] = (alt[s.year] || 0) + 1; });
    const neu = await taxService.countYearsForUser(u.user_id, 2000, 2100);
    jahreGes += Object.keys(alt).length;
    ok(`C ${kurz}: Steuer-Mappe Jahre ${JSON.stringify(neu)}`, stab(Object.keys(alt).sort().map((j) => [j, alt[j]])) === stab(Object.keys(neu).sort().map((j) => [j, neu[j]])), { alt, neu });
  }
  ok(`mindestens 2 Konten geprueft (${geprueft}), ${objGes} Objekte, ${histGes} mit Marktbericht, ${jahreGes} Steuerjahre`, geprueft >= 2 && objGes > 0 && histGes > 0);
  console.log(`LIVE ${n} Punkte, ${rot} rot`);
  process.exit(rot ? 1 : 0);
})().catch((e) => { console.log('  ROT Abbruch ' + e.message); console.log(`LIVE ${n + 1} Punkte, ${rot + 1} rot`); process.exit(1); });

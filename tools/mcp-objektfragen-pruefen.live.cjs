'use strict';
/* mcp-objektfragen-pruefen.live.cjs · v6410
   Läuft IM Container dealpilot-backend auf STAGING, NUR LESEND, über den Werkzeugkern (mcpWerkzeuge.aufrufen, derselbe Weg wie Claude):
     ssh root@116.203.214.11 "docker exec -i dealpilot-backend node -" < tools/mcp-objektfragen-pruefen.live.cjs
   Konto: Demokonto der Videoreihe (erfundene Daten). Schreibt nichts: alle vier Werkzeuge sind stufe lesen, der Zugang ist ein
   Objekt im Speicher (kein mcp_zugaenge-Eintrag, kein Protokoll). Ausgabe je Objekt eine Zeile und am Ende OK oder ROT. */
const { query } = require('/app/src/db/pool');
const W = require('/app/src/services/mcpWerkzeuge');
const OF = require('/app/src/services/mcp/objektfragen');

if (String(process.env.APP_URL || '').indexOf('staging') < 0) { console.log('ROT nicht Staging (APP_URL), Abbruch'); process.exit(1); }
const BASIS = String(process.env.APP_URL).replace(/\/+$/, '');
const MAIL = 'videoreihe@video-demo.dealpilot.test';
let rot = 0;
const ok = (b, t) => { if (!b) rot++; console.log((b ? 'OK ' : 'ROT ') + t); };
const kurz = (x) => (x == null ? '-' : String(x));
const tx = (e) => JSON.stringify(e).replace(/"hinweis":"[^"]*"/g, '').replace(/"(link|nachricht)":"[^"]*"/g, '');

(async () => {
  const u = await query('SELECT id FROM users WHERE email = $1', [MAIL]);
  if (!u.rowCount) { console.log('ROT Demokonto fehlt'); process.exit(1); }
  const uid = u.rows[0].id;
  const z = { user_id: uid, zugang_id: null, role: 'user', zustand: {}, kanal: 'mcp' };
  const r = await query("SELECT id, seq_no, data->>'_deal_won' AS won FROM objects WHERE user_id = $1 AND kunden_freigabe_id IS NULL ORDER BY seq_no", [uid]);
  const bestand = r.rows.filter((x) => x.won === 'true');
  console.log('INFO ' + r.rowCount + ' Objekte, ' + bestand.length + ' im Bestand, Kern ' + (OF.WERKZEUGE.length) + ' Werkzeuge, Liste ' + W.liste().filter((w) => /^objekt_(verkauf|termine|versicherungen|energie)$/.test(w.name)).length);
  let summe = { verkauf: 0, mitErloes: 0, mitSteuer: 0, termine: 0, energieFehlt: 0, versicherungErfasst: 0 };
  for (const o of bestand) {
    const v = (await W.aufrufen(z, 'objekt_verkauf', { id: o.id }, BASIS)).ergebnis;
    const t = (await W.aufrufen(z, 'objekt_termine', { id: o.id }, BASIS)).ergebnis;
    const s = (await W.aufrufen(z, 'objekt_versicherungen', { id: o.id }, BASIS)).ergebnis;
    const e = (await W.aufrufen(z, 'objekt_energie', { id: o.id }, BASIS)).ergebnis;
    summe.verkauf++; if (v.erloes_vor_steuer != null) summe.mitErloes++; if (v.steuer) summe.mitSteuer++; summe.termine += (t.termine || []).length;
    if ((e.fehlt || []).length) summe.energieFehlt++; if (s.erfasst) summe.versicherungErfasst++;
    console.log('INFO ' + o.seq_no + ' · Wert ' + kurz(v.wert && v.wert.betrag) + ' (' + kurz(v.wert && v.wert.art) + ') · Rest ' + kurz(v.restschuld && v.restschuld.betrag) + ' · Frist ' + kurz(v.spekulationsfrist && v.spekulationsfrist.steuerfrei_ab)
      + ' · Gewinn ' + kurz(v.gewinn_23 && v.gewinn_23.gewinn) + ' · Steuer ' + kurz(v.steuer && v.steuer.betrag) + ' · nach Steuer ' + kurz(v.erloes_nach_steuer) + ' · fehlt ' + (v.fehlt || []).map((f) => f.was).join('/')
      + ' | Termine ' + (t.termine || []).length + ' | Vers ' + (s.erfasst ? 'ja' : 'nein') + ' | Energie ' + kurz(e.energieklasse) + ', fehlt ' + (e.fehlt || []).length);
    for (const [nm, x] of [['verkauf', v], ['termine', t], ['versicherung', s], ['energie', e]]) {
      const text = tx(x) + OF.markdown(x);
      if (!x.ok || /[–—;]/.test(text) || /NaN|undefined/.test(text)) ok(false, o.seq_no + ' ' + nm + ': ' + (x.ok ? 'Gedankenstrich, Semikolon oder NaN im Kundentext' : x.hinweis));
    }
  }
  const alle = (await W.aufrufen(z, 'objekt_termine', {}, BASIS)).ergebnis;
  ok(alle.ok && alle.portfolio && alle.anzahl_objekte === bestand.length, 'objekt_termine ohne id: ' + alle.anzahl_objekte + ' Objekte, ' + alle.anzahl + ' Termine, ' + alle.bald + ' jetzt oder bald, Erinnerung ' + (alle.erinnerung.mieterhoehung ? 'an' : 'aus'));
  ok(summe.verkauf === bestand.length, 'objekt_verkauf für alle ' + bestand.length + ' Bestandsobjekte, Erlös ' + summe.mitErloes + ', Steuer bzw. steuerfrei ' + summe.mitSteuer);
  ok(summe.termine > 0, 'Termine je Objekt zusammen ' + summe.termine);
  const fremd = (await W.aufrufen({ user_id: '00000000-0000-4000-8000-000000000000', zugang_id: null, role: 'user', zustand: {} }, 'objekt_verkauf', { id: bestand[0].id }, BASIS)).ergebnis;
  ok(fremd.ok === false && fremd.gefunden === false, 'fremdes Konto sieht das Objekt nicht');
  console.log(rot ? 'ROT ' + rot : 'OK sauber');
  process.exit(rot ? 1 : 0);
})().catch((e) => { console.log('ROT ' + (e && e.stack || e)); process.exit(1); });

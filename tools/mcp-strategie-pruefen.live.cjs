'use strict';
/* mcp-strategie-pruefen.live.cjs · v6450
   Läuft IM Container dealpilot-backend auf STAGING, NUR LESEND, über den Werkzeugkern (mcpWerkzeuge.aufrufen, derselbe Weg wie Claude):
     ssh root@116.203.214.11 "docker exec -i dealpilot-backend node -" < tools/mcp-strategie-pruefen.live.cjs
   Mit DATEN=1 (docker exec -e DATEN=1 …) druckt er am Ende eine Zeile „DATEN {…}“ mit den Ergebnissen für die Bilder
   (node tools/mcp-strategie-pruefen.mjs --daten=<datei> --bilder=…). Konto: Demokonto der Videoreihe (erfundene Daten).
   Schreibt nichts: alle Werkzeuge stufe lesen, was_waere_wenn speichert nicht, der Zugang ist ein Objekt im Speicher. */
const { query } = require('/app/src/db/pool');
const W = require('/app/src/services/mcpWerkzeuge');
const SG = require('/app/src/services/mcp/strategie');
const V = require('/app/src/services/mcp/visuell');

if (String(process.env.APP_URL || '').indexOf('staging') < 0) { console.log('ROT nicht Staging (APP_URL), Abbruch'); process.exit(1); }
const BASIS = String(process.env.APP_URL).replace(/\/+$/, '');
const MAIL = 'videoreihe@video-demo.dealpilot.test';
let rot = 0;
const ok = (b, t) => { if (!b) rot++; console.log((b ? 'OK ' : 'ROT ') + t); };
const kurz = (x) => (x == null ? '-' : String(x));
const sauber = (e) => { const t = JSON.stringify(e).replace(/"(link|nachricht)":"[^"]*"/g, '') + SG.markdown(e);
  const f = []; if (/[–—;]/.test(t)) f.push('Gedankenstrich/Semikolon'); if (/NaN|undefined|\[object/.test(t)) f.push('NaN');
  if (/Bundesbank|EZB|\bECB\b|\bMFI\b|ImmobilienScout|Immowelt|Sprengnetter|PriceHubble/i.test(t)) f.push('Quelle genannt'); return f; };

(async () => {
  const u = await query('SELECT id FROM users WHERE email = $1', [MAIL]);
  if (!u.rowCount) { console.log('ROT Demokonto fehlt'); process.exit(1); }
  const uid = u.rows[0].id;
  const z = { user_id: uid, zugang_id: null, role: 'user', zustand: {}, kanal: 'mcp' };
  const ruf = async (n, a) => (await W.aufrufen(z, n, a, BASIS)).ergebnis;
  const r = await query("SELECT id, seq_no, data->>'_deal_won' AS won FROM objects WHERE user_id = $1 AND kunden_freigabe_id IS NULL ORDER BY seq_no", [uid]);
  const bestand = r.rows.filter((x) => x.won === 'true');
  const nr = (s) => r.rows.find((x) => x.seq_no === s);
  console.log('INFO ' + r.rowCount + ' Objekte, ' + bestand.length + ' im Bestand, Liste ' + W.liste().filter((w) => /^(marktzinsen|objekt_zielbild|objekt_steuer)$/.test(w.name)).length + ' von 3');

  const mz = await ruf('marktzinsen', {});
  ok(mz.ok && mz.zinsen.length === 4 && mz.zinsen.every((x) => x.soll[80] > 0) && !mz.vorlaeufig, 'marktzinsen: Stand ' + mz.stand_text + ', 10 J./80 % ' + kurz(mz.zinsen[1] && mz.zinsen[1].soll[80]) + ' %, eff. ' + kurz(mz.zinsen[1] && mz.zinsen[1].effektiv[80])
    + ' %, Verlauf ' + mz.verlauf.wochen.length + ' Wochen/' + mz.verlauf.monate.length + ' Monate, Bindungsenden ' + (mz.bestand || []).length);
  const bz = await require('/app/src/services/bauzinsService').getBauzins();
  const m = require('/app/src/services/bauzinsService').matrix(bz, [80]);
  ok(mz.zinsen.every((x) => x.soll[80] === m.saetze[x.bindung_jahre][80]), 'marktzinsen = /market-rates/bauzins/matrix (dieselbe Formel) für alle Bindungen bei 80 %');
  let f = sauber(mz); ok(!f.length, 'marktzinsen Kundentext ' + (f.join(', ') || 'sauber'));

  const o39 = nr('2026-039'), o43 = nr('2026-043');
  const DATEN = { marktzinsen: mz };
  for (const o of [o39, o43].filter(Boolean)) {
    const a = await ruf('marktzinsen', { id: o.id });
    const an = a.anschluss || {};
    ok(a.ok && an.vorhanden && an.markt.sollzins_pct > 0 && an.was_waere_wenn, o.seq_no + ' Anschluss: Zins ' + kurz(an.zins_objekt_pct) + ' %, Markt ' + kurz(an.markt && an.markt.sollzins_pct) + ' % (' + kurz(an.markt && an.markt.bindung_jahre) + ' J./' + kurz(an.markt && an.markt.ltv_stufe_pct)
      + ' %), Ende ' + kurz(an.bindung_ende_text) + ', Rest ' + kurz(an.restschuld_bindungsende) + ', Kapitaldienst ' + kurz(an.was_waere_wenn && an.was_waere_wenn.vorher.kapitaldienst_jahr) + ' → ' + kurz(an.was_waere_wenn && an.was_waere_wenn.nachher.kapitaldienst_jahr));
    f = sauber(a); if (f.length) ok(false, o.seq_no + ' marktzinsen ' + f.join(', '));
    const zb = await ruf('objekt_zielbild', { id: o.id });
    ok(zb.ok && zb.phase === 'bestand' && zb.empfehlung.text === 'Halten und optimieren' && zb.stufen && zb.hochrechnung && zb.hochrechnung.indexOf(SG.HOCHRECHNUNG) === 0 && zb.hebel.length >= 2,
      o.seq_no + ' Zielbild: Ist ' + kurz(zb.miete && zb.miete.ist_monat) + ', Soll ' + kurz(zb.miete && zb.miete.soll_monat) + ', Ziel ' + kurz(zb.miete && zb.miete.zielbild_monat) + ', Hebel ' + (zb.hebel || []).map((h) => h.bereich).join('/') + ', Stufen ' + (zb.stufen ? zb.stufen.spalten.map((s) => s.key).join('/') : '-'));
    f = sauber(zb); if (f.length) ok(false, o.seq_no + ' zielbild ' + f.join(', '));
    const st = await ruf('objekt_steuer', { id: o.id });
    ok(st.ok && !st.leer && st.wasserfall && st.verlauf.length >= 2 && st.grenze15 && st.einordnung, o.seq_no + ' Steuer ' + st.jahr + ': Einnahmen ' + kurz(st.anlage_v && st.anlage_v.einnahmen) + ', Ergebnis ' + kurz(st.anlage_v && st.anlage_v.ergebnis_vv)
      + ', Steuerwirkung ' + kurz(st.anlage_v && st.anlage_v.steuerwirkung) + ', Jahre ' + st.verlauf.length + ', Wendepunkt ' + kurz(st.wendepunkt) + ', 15 % bis ' + kurz(st.grenze15 && st.grenze15.frist_ende) + ', ' + kurz(st.einordnung && st.einordnung.steuerart));
    const wf = st.wasserfall || [], minus = wf.filter((x) => x.art === 'minus').reduce((s, x) => s + x.betrag, 0);
    ok(wf.length && Math.abs(wf[0].betrag - minus - wf[wf.length - 1].betrag) < 1.5, o.seq_no + ' Wasserfall geht auf (Einnahmen minus Gruppen = Ergebnis)');
    f = sauber(st); if (f.length) ok(false, o.seq_no + ' steuer ' + f.join(', '));
    if (o === o39) Object.assign(DATEN, { anschluss: a, zielbild: zb, steuer: st });
  }
  /* alle Bestandsobjekte ohne Fehler und mit sauberem Text */
  let n = 0, mitPot = 0, mitSteuer = 0;
  for (const o of bestand) {
    const zb = await ruf('objekt_zielbild', { id: o.id }), st = await ruf('objekt_steuer', { id: o.id }), a = await ruf('marktzinsen', { id: o.id });
    n++; if (zb.stufen) mitPot++; if (!st.leer) mitSteuer++;
    for (const [nm, x] of [['zielbild', zb], ['steuer', st], ['marktzinsen', a]]) { const g = x.ok ? sauber(x) : ['ok false: ' + x.hinweis]; if (g.length) ok(false, o.seq_no + ' ' + nm + ': ' + g.join(', ')); }
    if (zb.phase === 'bestand' && /Kaufen|Verhandeln/.test(JSON.stringify(zb.empfehlung))) ok(false, o.seq_no + ' Kaufempfehlung im Bestand');
    if (!DATEN.steuer_leer && st.leer) DATEN.steuer_leer = st;
  }
  ok(n === bestand.length, 'alle ' + n + ' Bestandsobjekte: Zielbild, Steuer, Anschluss ohne Fehler (mit Potenzial ' + mitPot + ', mit Anlage V ' + mitSteuer + ')');
  const ank = r.rows.find((x) => x.won !== 'true' && x.seq_no === '2026-004') || r.rows.find((x) => x.won !== 'true');
  if (ank) { const zk = await ruf('objekt_zielbild', { id: ank.id }); ok(zk.ok && zk.phase === 'ankauf', ank.seq_no + ' Ankauf: Zielbild mit Empfehlung ' + kurz(zk.empfehlung && zk.empfehlung.text)); DATEN.zielbild_ankauf = zk; }

  /* Hochrechnung in Steckbrief, Cockpit und Mietspiegel am echten Objekt */
  const sb = await ruf('objekt_steckbrief', { id: o39.id });
  ok(sb.miete && sb.miete.hochrechnung && sb.stufen && sb.stufen.hochrechnung && sb.gesamtbewertung && sb.gesamtbewertung.bestand && sb.gesamtbewertung.bestand.hochrechnung, '2026-039 Steckbrief: Hochrechnung bei Soll-Miete, Stufen und Ist und Soll');
  const ck = await ruf('objekt_cockpit', { id: o39.id });
  ok(ck.hochrechnung_miete && V.markdown(ck).indexOf(SG.HOCHRECHNUNG) >= 0, '2026-039 Cockpit: Mietentwicklung mit Hochrechnung, auch im Text');
  const ms = await ruf('mietspiegel', { id: o39.id });
  const pm = ms.wohnungen && ms.wohnungen.find((w) => w.potenzielle_miete);
  ok(!pm || pm.potenzielle_miete.hochrechnung === SG.HOCHRECHNUNG, '2026-039 Mietspiegel: mögliche Miete ' + (pm ? 'mit Hochrechnung' : 'nicht ausgewiesen'));
  const ml = await ruf('mieterhoehung_berechnen', { id: o39.id });
  ok(ml.ok === false || !(ml.wohnungen || []).some((w) => w.ziel) || ml.hochrechnung === SG.HOCHRECHNUNG, '2026-039 Mietleiter: Ziel bei Neuvermietung mit Hochrechnung');

  const hs = await ruf('hilfe_suchen', { frage: 'Wie hoch sind die aktuellen Bauzinsen?' });
  ok(hs.werkzeug && hs.werkzeug.name === 'marktzinsen' && hs.extern && hs.extern.abgleich, 'hilfe_suchen „Bauzinsen“ zeigt auf marktzinsen, Netz nur zum Abgleich');
  const fremd = (await W.aufrufen({ user_id: '00000000-0000-4000-8000-000000000000', zugang_id: null, role: 'user', zustand: {} }, 'objekt_steuer', { id: o39.id }, BASIS)).ergebnis;
  ok(fremd.ok === false && fremd.gefunden === false, 'fremdes Konto sieht das Objekt nicht');
  if (process.env.DATEN) console.log('DATEN ' + JSON.stringify(DATEN));
  console.log(rot ? 'ROT ' + rot : 'OK sauber');
  process.exit(rot ? 1 : 0);
})().catch((e) => { console.log('ROT Ausnahme ' + e.message); process.exit(1); });

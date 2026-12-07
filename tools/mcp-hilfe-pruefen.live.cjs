'use strict';
/* mcp-hilfe-pruefen.live.cjs · v6430
   Läuft IM Container dealpilot-backend auf STAGING, NUR LESEND, über den Werkzeugkern (mcpWerkzeuge.aufrufen, derselbe Weg wie Claude):
     ssh root@116.203.214.11 "docker exec -i dealpilot-backend node -" < tools/mcp-hilfe-pruefen.live.cjs
   (über bash, nie über die PowerShell-Pipe: sie liest die Datei als ANSI). Konto: Demokonto der Videoreihe. hilfe_suchen ist stufe lesen,
   der Zugang ist ein Objekt im Speicher (kein mcp_zugaenge-Eintrag, kein Protokoll). Prüft die 20 Fragen und eine Frage nach Daten von außen mit der
   echten Vorschau-Freigabe des Kontos, die Ansicht in tools/list und resources/read. Ausgabe je Frage eine Zeile, am Ende OK oder ROT. */
const { query } = require('/app/src/db/pool');
const W = require('/app/src/services/mcpWerkzeuge');
const V = require('/app/src/services/mcp/visuell');
const HI = require('/app/src/services/mcp/hilfe');

if (String(process.env.APP_URL || '').indexOf('staging') < 0) { console.log('ROT nicht Staging (APP_URL), Abbruch'); process.exit(1); }
const BASIS = String(process.env.APP_URL).replace(/\/+$/, '');
const MAIL = 'videoreihe@video-demo.dealpilot.test';
let rot = 0;
const ok = (b, t) => { if (!b) rot++; console.log((b ? 'OK ' : 'ROT ') + t); };
const FRAGEN = ['Was ist der Liegenschaftszins?', 'Was bedeutet DSCR?', 'Wie funktioniert die Kappungsgrenze?', 'Wo trage ich die AfA ein?',
  'Wie lege ich ein Objekt an?', 'Was ist der Sachwertfaktor?', 'Wie funktioniert der Quick-Check?', 'Was ist die Mietpreisbremse?',
  'Wie verbinde ich ViVi?', 'Was ist die 15-Prozent-Grenze?', 'Wie exportiere ich ein PDF für die Bank?', 'Was ist der LTV?',
  'Was bedeutet Restnutzungsdauer?', 'Wie funktioniert die Spekulationsfrist?', 'Was ist der Bodenrichtwert?', 'Wie mache ich den Jahresabschluss?',
  'Was ist der Investor Deal Score?', 'Wie lade ich Belege hoch?', 'Was kostet DealPilot?', 'Was ist Erbbaurecht?',
  /* Daten von außen: Websuche erlaubt, gekennzeichnet */
  'Wie hoch sind die aktuellen Bauzinsen?'];

(async () => {
  const u = await query('SELECT id FROM users WHERE email = $1', [MAIL]);
  if (!u.rowCount) { console.log('ROT Demokonto fehlt'); process.exit(1); }
  const z = { user_id: u.rows[0].id, zugang_id: null, role: 'user', zustand: {}, kanal: 'mcp' };
  const l = W.liste().filter((t) => t.name === 'hilfe_suchen');
  ok(l.length === 1 && W.finde('hilfe_suchen') === HI.WERKZEUG, 'tools/list: hilfe_suchen einmal, das des Connectors');
  const mit = V.listeErgaenzen(l)[0];
  ok(mit._meta && mit._meta.ui && mit._meta.ui.resourceUri === HI.UI_URI, 'Ansicht ' + HI.UI_URI);
  const res = V.ressourceLesen(HI.UI_URI, BASIS);
  ok(res && /DealPilot · Hilfe/.test(res.contents[0].text) && /--dp-logo-rahmen/.test(res.contents[0].text), 'resources/read liefert die Ansicht mit DealPilot-Logo');
  let mitVideo = 0, mitAntwort = 0;
  for (const f of FRAGEN) {
    const r = await W.aufrufen(z, 'hilfe_suchen', { frage: f }, BASIS);
    const e = r && r.ergebnis || {};
    if (e.antwort) mitAntwort++;
    if ((e.videos || []).length) mitVideo++;
    const links = JSON.stringify(e).match(/https:\/\/[^"]+/g) || [];
    ok(!r.fehler && e.art === 'hilfe' && e.antwort && links.every((x) => x.indexOf(BASIS) === 0 || x.indexOf('https://dealpilot.immo/') === 0),
      f + ' → ' + (e.antwort ? e.antwort.quelle + ': ' + e.antwort.titel : 'nichts') + (e.werkzeug ? ' · ' + e.werkzeug.name : '') + ((e.videos || [])[0] ? ' · Video ' + e.videos[0].titel : '')
        + (e.extern ? ' · Websuche erlaubt' : ''));
  }
  ok(mitAntwort === FRAGEN.length, mitAntwort + ' von ' + FRAGEN.length + ' Fragen mit Antwort');
  ok(mitVideo >= 15, mitVideo + ' Fragen mit Lernvideo');
  const leer = (await W.aufrufen(z, 'hilfe_suchen', { frage: 'xyzzy qwrtz' }, BASIS)).ergebnis;
  ok(leer && leer.treffer === 0 && /nichts in der Hilfe/.test(leer.hinweis), 'Unsinn: ehrlich nichts');
  console.log(rot ? 'ROT ' + rot : 'OK alle');
  process.exit(rot ? 1 : 0);
})().catch((e) => { console.log('ROT Ausnahme ' + (e && e.message)); process.exit(1); });

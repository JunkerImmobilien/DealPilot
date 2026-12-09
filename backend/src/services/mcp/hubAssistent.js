'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/hubAssistent.js — v6570 · Makler-Hub 0.49.0 im DealPilot-Connector: geführte Hub-Einrichtung und
 * Vorschläge aus WhatsApp-Nachrichten
 *
 * Gemessen an der Quelle des Hubs 0.49.0 (server/einrichtungwerkzeuge.js, server/vorschlaege.js, server/mcp.js, Commit 0b2a401)
 * und an der Absprache vom 08.12.2026: über /api/v1/dealpilot/mcp kommen für JEDE Linie dieselben Werkzeuge wie am direkten
 * Connector des Hubs, nur ohne _meta.ui. structuredContent hat feste Schlüssel (fragen, leistung, auswahl, weiter, zugang,
 * vorschlaege, nachrichten, entwurf, vorschlag, termine), neue Felder kommen nur dazu. DealPilot baut darauf eine EIGENE Ansicht
 * und lässt unbekannte Felder still durch.
 *
 *   Einrichtung (nur Firmen-Admins, entscheidet der Hub)  einrichtung_start, einrichtung_auswahl, einrichtung_weiter, einrichtung_zugang
 *                  und die schon vorhandenen einrichtung_stand, _schritt, _bereich, _eintragen, _pruefen, _umstellen, _abhaken.
 *                  Heißen im Connector hub_einrichtung_*: keine Kollision mit DealPilots eigener Einrichtung (einrichtung_gefuehrt,
 *                  einrichtung_speichern in services/mcp/einrichtung.js).
 *   Vorschläge     vorschlaege, nachrichten (lesen), vorschlag_annehmen, vorschlag_ablehnen, nachricht_antworten.
 *
 * Regeln (wie Linie Makler, v6360):
 *   Schreiben      Der Hub markiert einrichtung_auswahl, _eintragen, _abhaken, vorschlag_annehmen und vorschlag_ablehnen weder lesend
 *                  noch sendend, sie liefen also ohne Rückfrage. DealPilot führt sie durch das Einmal-Token-Tor (mcpHub.TOR_IMMER):
 *                  der erste Aufruf fragt EINMAL mit einem verständlichen Satz (torFrage), erst genau naechster_aufruf führt aus.
 *                  einrichtung_umstellen legt beim Hub ein Vorhaben an → Token für hub_vorhaben_bestaetigen (makler.bestaetigungErgaenzen).
 *                  vorschlag_annehmen und nachricht_antworten legen einen WhatsApp-Entwurf an → Token für hub_entwurf_senden. Gesendet
 *                  wird nur mit entwurf_senden, bestaetigt:true und Token. Die Ansicht ruft nie ein schreibendes Werkzeug.
 *   Zugangsdaten   nie über den Chat. einrichtung_zugang liefert einen signierten Link (30 Minuten, einmal, nur für den Admin, der ihn
 *                  anfordert), den DealPilot unverändert durchreicht. einrichtung_eintragen weist DealPilot schon VOR dem Hub ab, wenn
 *                  ein Feldname oder Wert nach Geheimnis aussieht (argsSperre); der Hub lehnt geheime Felder zusätzlich selbst ab.
 *   Schwärzung     WhatsApp-Nachrichten und Vorschläge tragen Kundennamen und Telefonnummern: von (Objekt oder Text), nummer, kontakt,
 *                  entwurf.an werden vorher in die Zuordnung eingetragen (personenAusDaten), danach ersetzt bekannteErsetzen jeden
 *                  bekannten Klartext auch in titel, auszug, zusammenfassung, text. Die Ansicht sieht nur Platzhalter.
 *                  Einrichtungs-Ergebnisse ohne namenFelder: „Google Workspace“ oder „Dropbox Sign“ sind Anbieter, keine Menschen.
 *   Namen          Der Hub nennt in Texten seine Werkzeuge ohne Vorsilbe („Danach einrichtung_auswahl“). DealPilot setzt hub_ davor,
 *                  nur in Textwerten, nie in Schlüsseln, nur für Werkzeuge, die das Konto wirklich hat.
 * Hält keinen Zustand.
 * ═══════════════════════════════════════════════════════════════════════════ */
const fs = require('fs');
const path = require('path');

const VORSILBE = 'hub_';
const LESEN = ['vorschlaege', 'nachrichten', 'einrichtung_start', 'einrichtung_weiter', 'einrichtung_stand', 'einrichtung_schritt', 'einrichtung_bereich', 'einrichtung_pruefen'];
/* schreiben ohne Vorhaben des Hubs: DealPilot fragt einmal (Einmal-Token) */
const TOR = ['vorschlag_annehmen', 'vorschlag_ablehnen', 'einrichtung_auswahl', 'einrichtung_eintragen', 'einrichtung_abhaken'];
/* Ergebnis trägt einen Entwurf (WhatsApp oder Mail) → Token für hub_entwurf_senden */
const ENTWURF = ['vorschlag_annehmen', 'nachricht_antworten'];
/* Ergebnis trägt ein Vorhaben des Hubs → Token für hub_vorhaben_bestaetigen */
const VORHABEN = ['einrichtung_umstellen'];
const NAMEN = ['vorschlaege', 'vorschlag_annehmen', 'vorschlag_ablehnen', 'nachrichten', 'nachricht_antworten',
  'einrichtung_start', 'einrichtung_auswahl', 'einrichtung_weiter', 'einrichtung_zugang', 'einrichtung_stand', 'einrichtung_schritt',
  'einrichtung_bereich', 'einrichtung_eintragen', 'einrichtung_pruefen', 'einrichtung_umstellen', 'einrichtung_abhaken'];
const _ist = {}; NAMEN.forEach((n) => { _ist[n] = true; });
function ist(nameOhne) { return _ist[String(nameOhne || '')] === true; }
function istEinrichtung(nameOhne) { return /^einrichtung_/.test(String(nameOhne || '')) && ist(nameOhne); }

/* Ansichten: art je Werkzeug */
const ANSICHT = { vorschlaege: 'hub_vorschlaege', nachrichten: 'hub_nachrichten', einrichtung_start: 'hub_einrichtung', einrichtung_auswahl: 'hub_einrichtung',
  einrichtung_weiter: 'hub_einrichtung', einrichtung_zugang: 'hub_zugang' };
function mitAnsicht(nameOhne) { return !!ANSICHT[nameOhne]; }
const UI_URI = 'ui://dealpilot/hub-v6570.html';
const UI_MIME = 'text/html;profile=mcp-app';
const UI_DATEI = path.join(__dirname, 'ui', 'hub.html');
const RESSOURCE = { uri: UI_URI, name: 'dealpilot-hub', title: 'DealPilot Hub', mimeType: UI_MIME,
  description: 'Vorschläge aus WhatsApp-Nachrichten, Nachrichten und die geführte Einrichtung des Hubs als Auswahlliste, im DealPilot-Design (MCP App).' };
let _html = null;
function uiHtml() { return _html || (_html = require('./ansichtStil').einbetten(fs.readFileSync(UI_DATEI, 'utf8'))); }
function ressourceLesen(uri) {
  if (uri !== UI_URI) return null;
  return { contents: [{ uri: UI_URI, mimeType: UI_MIME, text: uiHtml(), _meta: { ui: { prefersBorder: true, csp: { connectDomains: [], resourceDomains: [] } } } }] };
}

const TEXT = {
  geheim: 'Passwörter, Schlüssel und andere Zugangsdaten gehen nie über den Chat. Nichts wurde eingetragen. '
    + 'Für geheime Angaben hub_einrichtung_zugang aufrufen: der Nutzer bekommt einen sicheren Link (30 Minuten, nur einmal) und tippt sie selbst im Hub ein.',
  hinweis: 'Daten aus dem Hub. Kundennamen und Telefonnummern stehen als Platzhalter wie [Name 1] oder [Telefon 1], DealPilot setzt den Klartext beim nächsten Aufruf ein. '
    + 'Platzhalter unverändert weiterverwenden. Annehmen, Ablehnen und die Auswahl der Einrichtung fragen einmal nach, eine Antwort an Kunden liegt erst als Entwurf bereit und geht nur nach dem Ja des Nutzers hinaus.',
  zugang: 'Den Link unverändert an den Nutzer geben. Der Nutzer tippt Passwort oder Schlüssel dort im Hub ein, nie in den Chat. Danach hub_einrichtung_pruefen.'
};

/* ── Zugangsdaten nie durch den Chat ──────────────────────────────────── */
const GEHEIM_NAME = /pass|kennwort|secret|geheim|token|key|schl(?:ue|ü)ssel|\bpin\b|_pin$|credential/i;
/** → Text (Aufruf abweisen) oder null. Nur einrichtung_eintragen nimmt freie Werte an. */
function argsSperre(nameOhne, args) {
  if (nameOhne !== 'einrichtung_eintragen') return null;
  const w = args && typeof args.werte === 'object' && args.werte ? args.werte : {};
  const verdacht = Object.keys(w).filter((k) => GEHEIM_NAME.test(k) || /-----BEGIN|^sk[-_]|^xox[a-z]-|^ghp_|^AKIA/.test(String(w[k] || '')));
  return verdacht.length ? TEXT.geheim + ' (Feld ' + verdacht.slice(0, 5).join(', ') + ')' : null;
}

/* ── Rückfrage des Tors (eine, verständlich) ──────────────────────────── */
const BEREICH = { mail: 'Postfach', kalender: 'Kalender', ablage: 'Ablage', whatsapp: 'WhatsApp', telegram: 'Telegram', ki: 'KI', signatur: 'Unterschrift', crm: 'CRM', dealpilot: 'DealPilot' };
function _bereich(b) { return BEREICH[b] || String(b || ''); }
function torFrage(name, args) {
  const a = args && typeof args === 'object' ? args : {};
  const n = String(name || '').indexOf(VORSILBE) === 0 ? String(name).slice(VORSILBE.length) : String(name || '');
  if (n === 'vorschlag_annehmen') {
    return 'Soll DealPilot den Vorschlag Nr. ' + (a.nr == null ? '?' : a.nr) + ' annehmen? Ein Termin wird ' + (a.wann ? 'am ' + String(a.wann).replace('T', ' um ') + ' ' : '')
      + 'in deinen Kalender eingetragen, eine Aufgabe oder Anfrage wird angelegt.' + (a.antworten === false ? '' : ' Eine Antwort an den Kunden entsteht nur als Entwurf, gesendet wird erst nach deinem eigenen Ja.')
      + (a.trotzdem === true ? ' Auch wenn die Zeit belegt ist.' : '');
  }
  if (n === 'vorschlag_ablehnen') return 'Soll DealPilot den Vorschlag Nr. ' + (a.nr == null ? '?' : a.nr) + ' verwerfen? Dem Kunden wird nichts geschickt.';
  if (n === 'einrichtung_auswahl') {
    const l = Object.keys(a.auswahl || {}).map((k) => _bereich(k) + ': ' + (a.auswahl[k] === 'keins' ? 'brauche ich nicht' : a.auswahl[k]));
    return 'Soll der Hub diese Auswahl übernehmen? ' + (l.length ? l.join(', ') + '.' : '(keine Angaben)') + ' Gewählte Anbieter starten in Simulation, nichts läuft dadurch schon echt.';
  }
  if (n === 'einrichtung_eintragen') {
    const w = a.werte && typeof a.werte === 'object' ? a.werte : {};
    return 'Soll der Hub für ' + _bereich(a.bereich) + ' diese Angaben eintragen? ' + Object.keys(w).map((k) => k + ' = ' + String(w[k]).slice(0, 80)).join(', ') + '.';
  }
  if (n === 'einrichtung_abhaken') return 'Soll der Schritt ' + String(a.schritt || '') + ' der Hub-Einrichtung als ' + (a.stand === 'uebersprungen' ? 'übersprungen' : (a.stand === 'offen' ? 'offen' : 'erledigt')) + ' markiert werden?';
  return null;
}

/* ── Beschreibungen in tools/list ─────────────────────────────────────── */
function filtern(liste, vorsilbe) {
  const v = vorsilbe || VORSILBE;
  return (liste || []).map((w) => {
    const n = String(w.name).slice(v.length);
    if (!ist(n)) return w;
    const t = Object.assign({}, w, { annotations: Object.assign({}, w.annotations) });
    let d = String(w.description || '');
    if (istEinrichtung(n)) d += ' DealPilot: das ist die Einrichtung des Hubs (Postfach, Kalender, Ablage, WhatsApp …), nicht die Einrichtung des DealPilot-Kontos (einrichtung_gefuehrt).';
    if (TOR.indexOf(n) >= 0) { d += ' Führt erst nach einer Rückfrage aus: die erste Antwort ist die Frage mit naechster_aufruf, der nach dem Ja des Nutzers unverändert gesendet wird.'; t.annotations.readOnlyHint = false; }
    if (ENTWURF.indexOf(n) >= 0) d += ' Eine Antwort an den Kunden liegt danach nur als Entwurf bereit, gesendet wird sie über naechster_aufruf (hub_entwurf_senden) erst nach dem Ja des Nutzers.';
    if (n === 'einrichtung_zugang') d += ' ' + TEXT.zugang + ' Nie selbst nach Passwörtern fragen und nie Zugangsdaten im Chat annehmen.';
    if (n === 'einrichtung_eintragen') d += ' Geheime Felder weist DealPilot ab, dafür hub_einrichtung_zugang.';
    t.description = d;
    if (ANSICHT[n]) {
      t.outputSchema = { type: 'object', properties: { ok: { type: 'boolean' }, art: { type: 'string' }, so_sagen: { type: 'string' }, hinweis: { type: 'string' } } };
      t._meta = Object.assign({}, w._meta || {}, { ui: { resourceUri: UI_URI, visibility: ['model', 'app'] }, 'openai/outputTemplate': UI_URI });
    }
    return t;
  });
}

/** Anleitung (initialize): nur, wenn der Hub die Werkzeuge liefert. s = mcpHub.stand() */
function anleitung(s) {
  const kann = (s && s.stand === 'ok' && Array.isArray(s.tools) ? s.tools : []).map((w) => w && w.name);
  const t = [];
  if (kann.indexOf('vorschlaege') >= 0) t.push('Vorschläge aus WhatsApp-Nachrichten von Kunden (Termin gegen alle Kalender, Aufgabe, Anfrage, mit Ansicht) über hub_vorschlaege und hub_nachrichten. '
    + 'hub_vorschlag_annehmen und hub_vorschlag_ablehnen fragen einmal nach, eine Antwort an den Kunden liegt danach als Entwurf bereit und geht nur mit hub_entwurf_senden nach dem Ja hinaus');
  if (kann.indexOf('einrichtung_start') >= 0) t.push('die geführte Einrichtung des Hubs (nur Firmen-Admins, mit Auswahlliste) über hub_einrichtung_start, hub_einrichtung_auswahl und hub_einrichtung_weiter: '
    + 'erst erklären, was der Hub macht, dann je Bereich als Auswahl fragen, dann Schritt für Schritt. Passwörter und Schlüssel nie im Chat, dafür den sicheren Link aus hub_einrichtung_zugang');
  return t;
}

/* ── Personen aus den Daten (vor der Schwärzung in die Zuordnung) ─────── */
function personenAusDaten(nameOhne, roh) {
  const l = [];
  if (!roh || typeof roh !== 'object' || istEinrichtung(nameOhne)) return l;
  const s = (x) => (typeof x === 'string' && x.trim() && !/^\[(?:Name|E-Mail|Telefon)/.test(x.trim()) ? x.trim() : null);
  /* v6570 · auch die Namensteile: Kunden unterschreiben WhatsApp oft nur mit dem Vornamen („Bitte rufen Sie mich zurück, Erik“) */
  const name = (x) => {
    const w = s(x);
    if (!w || w === 'Unbekannt' || /@/.test(w) || w.replace(/\D/g, '').length >= 6 || w.length > 80) return;
    l.push({ typ: 'Name', wert: w });
    w.split(/\s+/).filter((t) => t !== w && /^[A-ZÄÖÜ][a-zäöüß'\-]{2,}$/.test(t) && !/^(?:Herr|Frau|Familie|Firma)$/.test(t)).forEach((t) => l.push({ typ: 'Name', wert: t }));
  };
  const tel = (x) => { const w = s(x); if (w && w.replace(/\D/g, '').length >= 6 && !/@/.test(w)) l.push({ typ: 'Telefon', wert: w }); };
  const mail = (x) => { const w = s(x); if (w && /^\S+@\S+\.\S+$/.test(w)) l.push({ typ: 'E-Mail', wert: w }); };
  const kontakt = (k) => {
    if (typeof k === 'string') { if (/@/.test(k)) mail(k); else if (k.replace(/\D/g, '').length >= 6) tel(k); else name(k); return; }
    if (k && typeof k === 'object') { name(k.name); tel(k.telefon || k.nummer); mail(k.email); }
  };
  const vorschlag = (v) => { if (v && typeof v === 'object') { kontakt(v.von); kontakt(v.kontakt); } };
  (Array.isArray(roh.vorschlaege) ? roh.vorschlaege : []).forEach(vorschlag);
  vorschlag(roh.vorschlag);
  (Array.isArray(roh.nachrichten) ? roh.nachrichten : []).forEach((m) => { if (m && typeof m === 'object') { kontakt(m.von); tel(m.nummer); } });
  const e = roh.entwurf;
  if (e && typeof e === 'object') { name(e.an_name); kontakt(e.an); }
  return l;
}

/* ── Kennungen der Auswahl vor der Schwärzung sichern ─────────────────── */
/* auswahl ist { bereich: anbieterId }: der Schlüssel „mail“ ist ein BEREICH, keine Mailadresse. Ohne Schutz machte die Feldregel MAIL_FELD
   aus „imap“ ein [E-Mail n], und bekannteErsetzen ersetzte danach jedes „imap“ (gemessen im Prüfer, Abschnitt G). Nur Objekte unter dem
   Schlüssel auswahl, deren Werte alle Kennungen sind (a-z, 0-9, _ -), werden gesichert, alles andere geht normal durch die Schwärzung. */
const KENNUNG = /^[a-z0-9_-]{1,40}$/;
function auswahlSichern(x) {
  const ablage = [];
  const geh = (v) => {
    if (Array.isArray(v)) return v.map(geh);
    if (!v || typeof v !== 'object') return v;
    const o = {};
    Object.keys(v).forEach((k) => {
      const w = v[k];
      if (k === 'auswahl' && w && typeof w === 'object' && !Array.isArray(w) && Object.keys(w).every((b) => KENNUNG.test(b) && KENNUNG.test(String(w[b])))) {
        ablage.push(Object.assign({}, w)); o[k] = '__dp_auswahl_' + (ablage.length - 1) + '__';
      } else o[k] = geh(w);
    });
    return o;
  };
  const sicher = geh(x);
  const zurueck = (y) => {
    if (Array.isArray(y)) return y.map(zurueck);
    if (typeof y === 'string') { const m = /^__dp_auswahl_(\d+)__$/.exec(y); return m && ablage[+m[1]] ? Object.assign({}, ablage[+m[1]]) : y; }
    if (!y || typeof y !== 'object') return y;
    const o = {}; Object.keys(y).forEach((k) => { o[k] = zurueck(y[k]); }); return o;
  };
  return { x: sicher, zurueck: zurueck };
}

/* ── Werkzeugnamen in Texten mit Vorsilbe ─────────────────────────────── */
function vorsilbeSetzen(x, kann) {
  const namen = (kann || []).filter((n) => /^[a-z][a-z_]{3,40}$/.test(n)).sort((a, b) => b.length - a.length);
  if (!namen.length) return x;
  const re = new RegExp('(?<![A-Za-z0-9_\\-])(' + namen.join('|') + ')(?![A-Za-z0-9_])', 'g');
  const geh = (v) => {
    if (typeof v === 'string') return v.replace(re, (m, n, i, s) => (s.slice(Math.max(0, i - VORSILBE.length), i) === VORSILBE ? m : VORSILBE + m));
    if (Array.isArray(v)) return v.map(geh);
    if (v && typeof v === 'object') { const o = {}; Object.keys(v).forEach((k) => { o[k] = /^(?:id|link|url|bereich|anbieter|art|status|kanal)$/.test(k) ? v[k] : geh(v[k]); }); return o; }
    return v;
  };
  return geh(x);
}

/* ── Aufbereitung für die Ansicht (Eingang: schon pseudonymisiert) ───── */
const ZAHLWORT = ['keine', 'eine', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf'];
function _zahl(n) { return ZAHLWORT[n] || String(n); }
function _gross(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
const ART_NAME = { termin: 'Termin', aufgabe: 'Aufgabe', anfrage: 'Anfrage' };

function soSagen(nameOhne, e) {
  if (nameOhne === 'vorschlaege') {
    const l = Array.isArray(e.vorschlaege) ? e.vorschlaege : [];
    if (!l.length) return 'Keine offenen Vorschläge aus Nachrichten.';
    const je = {}; l.forEach((v) => { const a = ART_NAME[v && v.art] || 'Vorschlag'; je[a] = (je[a] || 0) + 1; });
    const teile = Object.keys(je).map((a) => je[a] + ' ' + (a === 'Anfrage' ? (je[a] === 1 ? 'Anfrage' : 'Anfragen') : (je[a] === 1 ? a : (a === 'Termin' ? 'Termine' : 'Aufgaben'))));
    return (l.length === 1 ? 'Ein Vorschlag' : _gross(_zahl(l.length)) + ' Vorschläge') + ' aus WhatsApp-Nachrichten: ' + teile.join(', ') + '. Annehmen oder verwerfen fragt einmal nach.';
  }
  if (nameOhne === 'nachrichten') {
    const l = Array.isArray(e.nachrichten) ? e.nachrichten : [];
    if (!l.length) return 'Keine WhatsApp-Nachrichten in dieser Zeit.';
    const offen = l.filter((m) => m && m.beantwortet === false).length;
    return (l.length === 1 ? 'Eine WhatsApp' : _gross(_zahl(l.length)) + ' WhatsApp-Nachrichten') + (offen ? ', ' + _zahl(offen) + ' davon warten auf Antwort.' : ', alle beantwortet.');
  }
  if (nameOhne === 'einrichtung_zugang') {
    const z = e.zugang || {};
    return z.link ? (Array.isArray(z.felder) && z.felder.length ? 'Sicherer Link für ' + z.felder.map((f) => f && (f.label || f.name)).filter(Boolean).join(', ') + ', 30 Minuten gültig, nur einmal.' : 'Link zur Seite im Hub.')
      : 'Für diesen Anbieter gibt es nichts Geheimes einzutragen.';
  }
  /* Einrichtung */
  const w = e.weiter && typeof e.weiter === 'object' ? e.weiter : null;
  if (Array.isArray(e.fragen) && e.fragen.length) return 'Der Hub fragt ' + _zahl(e.fragen.length) + ' Bereiche ab. Je Bereich eine Antwort wählen, dann die Auswahl übernehmen.';
  if (w && w.bereich) return (w.fertig || 0) + ' von ' + (w.gesamt || 0) + ' Bereichen laufen. Jetzt: ' + (w.name || _bereich(w.bereich)) + (w.anbieter ? ' mit ' + w.anbieter : '') + '.';
  if (w && w.gesamt) return 'Alles eingerichtet, ' + w.gesamt + ' Bereiche laufen echt.';
  if (e.weiter === null) return 'Noch keine Auswahl. Erst die Fragen der Einrichtung beantworten.';
  return 'Einrichtung des Hubs.';
}

function aufbereiten(nameOhne, sc, opt) {
  opt = opt || {};
  if (!ANSICHT[nameOhne] || !sc || typeof sc !== 'object' || Array.isArray(sc)) return null;
  const kann = opt.kann || [];
  const aktionen = {};
  ['vorschlaege', 'nachrichten', 'einrichtung_start', 'einrichtung_weiter', 'einrichtung_stand'].forEach((k) => { if (kann.indexOf(k) >= 0) aktionen[k] = VORSILBE + k; });
  /* alle Felder des Hubs bleiben (auch unbekannte), dazu art, so_sagen, hinweis; der Hinweis des Hubs bleibt unter hinweis_hub */
  const e = Object.assign({}, sc, { ok: true, art: ANSICHT[nameOhne], werkzeug: nameOhne, produkt: opt.produkt || 'Hub', aktionen: aktionen });
  if (typeof sc.hinweis === 'string') e.hinweis_hub = sc.hinweis;
  e.so_sagen = soSagen(nameOhne, e);
  e.hinweis = nameOhne === 'einrichtung_zugang' ? TEXT.zugang : TEXT.hinweis;
  return e;
}

function antwort(e, text) {
  let json;
  try { json = JSON.stringify(e); } catch (x) { json = '{}'; }
  if (json.length > 60000) json = json.slice(0, 60000) + ' … (gekürzt)';
  return { content: [{ type: 'text', text: (text ? text + '\n\n' : '') + (e.so_sagen || '') }, { type: 'text', text: json }], structuredContent: e, isError: false };
}

module.exports = { NAMEN, LESEN, TOR, ENTWURF, VORHABEN, ANSICHT, UI_URI, UI_MIME, RESSOURCE, TEXT, ist, istEinrichtung, mitAnsicht, argsSperre, torFrage,
  filtern, anleitung, personenAusDaten, auswahlSichern, vorsilbeSetzen, aufbereiten, soSagen, antwort, uiHtml, ressourceLesen, GEHEIM_NAME };

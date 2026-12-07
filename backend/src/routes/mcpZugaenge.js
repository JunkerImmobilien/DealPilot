'use strict';
/* routes/mcpZugaenge.js — v5860 · DealPilot für Claude: Zustimmung und „Verbundene Apps“
 *   GET    /api/v1/mcp-zugaenge/anfrage/:id            was verbunden werden soll (Client, Rückleitung, Konto)
 *   POST   /api/v1/mcp-zugaenge/anfrage/:id/erlauben   -> { weiter } (Rückleitung mit Code)
 *   POST   /api/v1/mcp-zugaenge/anfrage/:id/ablehnen   -> { weiter } (error=access_denied)
 *   GET    /api/v1/mcp-zugaenge                         verbundene Apps
 *   DELETE /api/v1/mcp-zugaenge/:id                     trennen (alle Token sofort ungültig)
 *   PATCH  /api/v1/mcp-zugaenge/:id                     { dokumente_lesen } Häkchen Belege und Unterlagen (v5930)
 * Mit der Sitzung der App (JWT). Vorschau-Funktion 'mcp': solange gesperrt, gibt es keine Zustimmung und damit
 * keinen Token. Trennen ist ein Widerruf, kein Löschen von Daten. */
const express = require('express');
const { authenticate } = require('../middleware/auth');
const vorschau = require('../services/vorschau');
const zugang = require('../services/mcpZugang');

const router = express.Router();
router.use(authenticate);
router.use(vorschau.sperre('mcp'));

/* v5900 · was Claude darf, nach den Bereichen des Kontos (Plan-Merkmale mcp_lesen/_schreiben/_pdf, Hub nach dem Hub) */
const SCHWAERZEN = 'Personenbezogene Daten (Namen, Mailadressen, Telefon, Bankdaten, Anschriften Dritter, Geburtsdaten) werden vor '
  + 'der Übergabe an Claude durch Platzhalter ersetzt und erst beim Ausführen in DealPilot bzw. im Hub wieder eingesetzt.';
function darfListe(dp, hubStand) {
  const l = [];
  if (dp.lesen) {
    l.push('deine Objekte, Kennzahlen, Scores, Portfolio, Steuerwerte und die Liste deiner Unterlagen-Ablage lesen');
    l.push('Schnellchecks und Was-wäre-wenn rechnen (ohne zu speichern)');
    l.push('Marktberichte abrufen, die Kontingent kosten, nur nach deinem ausdrücklichen Ja');
  }
  if (dp.pdf) l.push('PDFs erzeugen (Investment Case, Bankfassung, Marktbericht …)');
  if (dp.schreiben) l.push('Objekte anlegen und Felder ändern, wenn du es in Claude bestätigst');
  if (!dp.lesen) l.push('die Hilfe von DealPilot und die Pakete lesen (für Objekte braucht es ein DealPilot-Paket ab Investor)');
  if (hubStand && hubStand.stand === 'ok' && hubStand.tools.length) {
    l.push('Zusätzlich: ' + hubStand.produkt.name + '-Daten deiner Firma (Termine, Aufgaben, Mails, Ablage), soweit dein Paket dort sie umfasst');
  }
  l.push('nichts löschen, keine Dateien deiner Ablage herausgeben');
  return l;
}
/* v5930 · Zusatz Marcel 03.12.2026 („zu lang … mit einer Checkbox bestätigen … ein Modal … auf dem Handy passend“): oben höchstens
   vier kurze Zeilen, alles andere im Fenster „Details und Bestimmungen“ (darf, Hub, Platzhalter, Kontingent, Trennen, Datenschutz). */
function kurzListe(dp, hubStand) {
  const l = [];
  if (dp.lesen) l.push('Objekte, Kennzahlen, Steuer und Ablage lesen und rechnen');
  if (dp.schreiben || dp.pdf) l.push('auf deinen Wunsch ' + [dp.schreiben ? 'Objekte anlegen und ändern' : '', dp.pdf ? 'PDFs erstellen' : ''].filter(Boolean).join(' und '));
  if (!dp.lesen) l.push('Hilfe und Pakete von DealPilot lesen, Objekte erst ab dem Paket Investor');
  if (hubStand && hubStand.stand === 'ok' && hubStand.tools.length) l.push(hubStand.produkt.name + ': Termine, Aufgaben, Mails und Ablage deiner Firma');
  l.push('Namen und Kontaktdaten nur als Platzhalter, nichts löschen');
  return l.slice(0, 4);
}
const KONTINGENT = 'Marktberichte und Marktpreisindikationen kosten Kontingent wie in der App. Claude nennt vorher den Preis und ruft erst nach deinem Ja ab. Lesen, Rechnen und PDFs kosten nichts.';
const TRENNEN = 'Die Verbindung trennst du jederzeit in DealPilot unter Einstellungen › Konto › „Mit Claude verbunden“. Alle Zugänge von Claude gelten danach sofort nicht mehr.';
const DATENSCHUTZ = 'Was Claude abfragt, geht an Anthropic und wird dort unter deinem Claude-Konto verarbeitet. DealPilot protokolliert je Aufruf nur, wer welches Werkzeug wann genutzt hat, ohne Inhalte. Claude sieht nur dein Konto, nie fremde Objekte.';
const RUECKTAUSCH = 'Schreibt Claude in deinem Auftrag etwa einen Entwurf mit [Name 1], setzt DealPilot den Namen erst beim Ausführen wieder ein. Die Zuordnung liegt nur im Speicher von DealPilot und verfällt zwei Stunden nach dem letzten Abruf.';
/* v6010 · Amazon Alexa (Account Linking über denselben OAuth-Server): eigene Texte, die Antwort rechnet DealPilot mit OpenAI */
const ALEXA_DATENSCHUTZ = 'Deine gesprochene Frage wandelt Amazon in Text um und schickt ihn an DealPilot. DealPilot beantwortet sie mit seinem KI-Assistenten '
  + '(OpenAI als Auftragsverarbeiter, wie beim Telegram-Bot) und schickt die Antwort zum Vorlesen an Amazon zurück. Antworten stehen zusätzlich als '
  + 'Karte in deiner Alexa-App. DealPilot protokolliert je Aufruf nur, wer welches Werkzeug wann genutzt hat, ohne Inhalte.';
const ALEXA_TRENNEN = 'Die Verbindung trennst du jederzeit in DealPilot unter Einstellungen › Konto › „Mit Claude verbunden“ (Eintrag Amazon Alexa) oder in der Alexa-App beim Skill. Alle Zugänge gelten danach sofort nicht mehr.';
const ALEXA_KONTINGENT = 'Marktberichte und Marktpreisindikationen kosten Kontingent wie in der App. Alexa nennt vorher den Preis und ruft erst nach deinem gesprochenen Ja ab. Jede Frage zählt zum Tageslimit des Co-Piloten.';
/* chatgpt-1 · Marcel 06.12.2026: derselbe Server auch für ChatGPT (OpenAI). Erkannt an der Rückleitung (mcpZugang.anbieterAusRueckleitung).
   Texte wie bei Claude, nur Anbieter und Datenschutz anders. „Mit Claude verbunden“ ist der Name des Abschnitts in den Einstellungen und bleibt. */
const CHATGPT_DATENSCHUTZ = 'Was ChatGPT abfragt, geht an OpenAI und wird dort unter deinem ChatGPT-Konto verarbeitet, nach den Bedingungen und Datenschutzeinstellungen dieses Kontos. '
  + 'DealPilot protokolliert je Aufruf nur, wer welches Werkzeug wann genutzt hat, ohne Inhalte. ChatGPT sieht nur dein Konto, nie fremde Objekte.';
function fuerChatGPT(t) {
  if (t == null) return t;
  const ABSCHNITT = '„Mit Claude verbunden“';
  return String(t).split(ABSCHNITT).map((x) => x.replace(/Claude-Konto/g, 'ChatGPT-Konto').replace(/Claude/g, 'ChatGPT')).join(ABSCHNITT);
}
const PFLICHT = 'Ich habe die Details und Bestimmungen gelesen und erlaube den Zugriff.';
/* v5930 · Marcel 03.12.2026: eigenes Häkchen für die Inhalte von Belegen und Unterlagen, Vorgabe aus */
const DOKUMENTE = 'Claude darf Inhalte meiner Belege und Unterlagen lesen. Personenbezogene Daten werden dabei durch Platzhalter ersetzt.';
const DOKUMENTE_ERKL = 'Gemeint ist, was DealPilot beim Einlesen gespeichert hat: Posten und Summen deiner Rechnungen, die gelesenen Daten deiner '
  + 'Verträge und die Auswertung deiner Unterlagen. Die Dateien selbst gibt DealPilot nicht an Claude heraus. Ändern kannst du das jederzeit '
  + 'unter Einstellungen › Konto › „Mit Claude verbunden“.';

router.get('/anfrage/:id', async function (req, res, next) {
  try {
    const a = await zugang.anfrageLesen(req.params.id);
    if (!a) return res.status(404).json({ error: 'Die Anmeldung ist abgelaufen oder schon erledigt. Bitte in Claude bzw. ChatGPT erneut „Verbinden“ wählen.' });
    let host = ''; try { host = new URL(a.redirect_uri).host; } catch (e) { host = ''; }
    res.set('Cache-Control', 'no-store');
    let k = null;
    try { k = await require('../services/mcpRpc').konto({ user_id: req.user.id, role: req.user.role }); } catch (e) { k = null; }
    const dp = k ? k.dp : { lesen: false, schreiben: false, pdf: false };
    const h = k ? k.hub : null;
    const alexa = zugang.istAlexa(a.client_id);
    const chatgpt = !alexa && zugang.anbieterAusRueckleitung(a.redirect_uri) === 'chatgpt';   /* chatgpt-1 */
    if (chatgpt) {
      return res.json({ client_name: 'ChatGPT', anbieter: 'ChatGPT', kanal: 'chatgpt', rueckleitung: host, konto: { email: req.user.email, name: req.user.name },
        darf: darfListe(dp, h).map(fuerChatGPT), kurz: kurzListe(dp, h).map(fuerChatGPT), pflicht: PFLICHT,
        details: { kontingent: dp.lesen ? fuerChatGPT(KONTINGENT) : null, trennen: fuerChatGPT(TRENNEN), datenschutz: CHATGPT_DATENSCHUTZ, ruecktausch: fuerChatGPT(RUECKTAUSCH) },
        links: { datenschutz: 'https://dealpilot.immo/datenschutz.html', agb: 'https://dealpilot.immo/agb.html' }, hub: h && h.stand === 'ok' && h.tools.length ? { name: h.produkt.name } : null,
        schwaerzen: fuerChatGPT(SCHWAERZEN),
        dokumente: dp.lesen ? { text: fuerChatGPT(DOKUMENTE), erklaerung: fuerChatGPT(DOKUMENTE_ERKL), vorgabe: false } : null, kontakt: 'info@dealpilot.immo', gueltig_bis: a.expires_at });
    }
    res.json({ client_name: alexa ? 'Amazon Alexa' : a.client_name, anbieter: alexa ? 'Alexa' : 'Claude', kanal: alexa ? 'alexa' : 'claude', rueckleitung: host, konto: { email: req.user.email, name: req.user.name },
      darf: darfListe(dp, h).map((t) => (alexa ? t.replace(/Claude/g, 'Alexa') : t)),
      kurz: kurzListe(dp, h).map((t) => (alexa && /Platzhalter/.test(t) ? 'Änderungen und Abrufe nur nach deinem gesprochenen Ja, nichts löschen' : t)), pflicht: PFLICHT,
      details: { kontingent: dp.lesen ? (alexa ? ALEXA_KONTINGENT : KONTINGENT) : null, trennen: alexa ? ALEXA_TRENNEN : TRENNEN,
        datenschutz: alexa ? ALEXA_DATENSCHUTZ : DATENSCHUTZ, ruecktausch: alexa ? null : RUECKTAUSCH },
      links: { datenschutz: 'https://dealpilot.immo/datenschutz.html', agb: 'https://dealpilot.immo/agb.html' }, hub: h && h.stand === 'ok' && h.tools.length ? { name: h.produkt.name } : null,
      schwaerzen: alexa ? 'Antworten sind im Klartext. Nur Inhalte deiner Belege und Unterlagen (wenn du es unten erlaubst) laufen mit Platzhaltern für personenbezogene Daten.' : SCHWAERZEN,
      dokumente: dp.lesen ? { text: alexa ? DOKUMENTE.replace('Claude', 'Alexa') : DOKUMENTE, erklaerung: DOKUMENTE_ERKL, vorgabe: false } : null, kontakt: 'info@dealpilot.immo', gueltig_bis: a.expires_at });
  } catch (e) { next(e); }
});

router.post('/anfrage/:id/erlauben', async function (req, res, next) {
  try {
    const b = req.body || {};
    const r = await zugang.erlauben(req.user.id, req.params.id, { bestimmungen: b.bestimmungen === true, dokumenteLesen: b.dokumente_lesen === true });
    if (!r.ok) return res.status(r.status || 400).json({ error: r.fehler });
    res.json({ weiter: r.weiter });
  } catch (e) { next(e); }
});

router.post('/anfrage/:id/ablehnen', async function (req, res, next) {
  try {
    const r = await zugang.ablehnen(req.params.id);
    if (!r.ok) return res.status(r.status || 400).json({ error: r.fehler });
    res.json({ weiter: r.weiter });
  } catch (e) { next(e); }
});

router.get('/', async function (req, res, next) {
  try { res.set('Cache-Control', 'no-store'); res.json({ zugaenge: await zugang.liste(req.user.id) }); } catch (e) { next(e); }
});

router.patch('/:id', async function (req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    if (!(id > 0)) return res.status(400).json({ error: 'id fehlt' });
    if (!req.body || typeof req.body.dokumente_lesen !== 'boolean') return res.status(400).json({ error: 'dokumente_lesen (true oder false) fehlt' });
    const r = await zugang.dokumenteSetzen(req.user.id, id, req.body.dokumente_lesen);
    if (!r.ok) return res.status(404).json({ error: 'Verbindung nicht gefunden' });
    res.json({ ok: true, dokumente_lesen: r.dokumente_lesen });
  } catch (e) { next(e); }
});

router.delete('/:id', async function (req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    if (!(id > 0)) return res.status(400).json({ error: 'id fehlt' });
    const r = await zugang.trennen(req.user.id, id);
    if (!r.ok) return res.status(404).json({ error: 'Verbindung nicht gefunden' });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

module.exports = router;
module.exports.DOKUMENTE = DOKUMENTE;
module.exports.PFLICHT = PFLICHT;
module.exports.kurzListe = kurzListe;

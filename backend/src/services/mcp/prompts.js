'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/prompts.js — v5990 · DealPilot für Claude: geführte Abläufe als MCP-Prompts
 *
 * Marcels Auftrag zum Ausbau des Claude-Connectors, Abschnitt 13 („Co-Pilot“). Gerufen von services/mcpRpc.js bei
 * prompts/list und prompts/get. Ein Prompt rechnet nichts selbst, er gibt Claude den Ablauf mit den Namen der
 * VORHANDENEN Werkzeuge vor. Werkzeuge anderer Stränge (unterlagen_hochladen, mietspiegel) werden beim Abruf
 * nachgesehen (mcpWerkzeuge.finde): gibt es sie (noch) nicht, sagt der Prompt es neutral, ohne einen Namen zu erfinden.
 * ═══════════════════════════════════════════════════════════════════════════ */
let _finde = (name) => require('../mcpWerkzeuge').finde(name);
function _setzeFinde(fn) { _finde = fn || ((name) => require('../mcpWerkzeuge').finde(name)); }
function gibt(name) { try { return !!_finde(name); } catch (e) { return false; } }

const REGELN = 'Regeln: Zahlen nur aus den Werkzeugen, nie schätzen. Score-Stufen wörtlich. Schreibende Schritte nur nach meinem Ja. '
  + 'Kosten (Marktbericht) erst nennen und mein Ja abwarten. Keine Zugangsdaten im Chat.';

const PROMPTS = [
  { name: 'objekt_pruefen_und_anlegen', title: 'Objekt prüfen und anlegen',
    description: 'Ein Angebot mit dem Schnellcheck prüfen und es auf Wunsch als Objekt in DealPilot anlegen.',
    arguments: [{ name: 'angebot', description: 'Eckdaten oder Text des Angebots (Kaufpreis, Miete, Fläche, Ort, Baujahr)', required: false }],
    text: (a) => 'Prüfe dieses Immobilienangebot mit DealPilot' + (a.angebot ? ':\n\n' + a.angebot + '\n\n' : '. Frag mich zuerst nach den Eckdaten.\n\n')
      + 'Ablauf:\n1. Rechne mit schnellcheck (Kaufpreis und Nettokaltmiete im Monat sind Pflicht, für den Deal-Score auch die nicht umlagefähigen Kosten). '
      + 'Fehlt etwas, frag nach statt anzunehmen.\n2. Zeig Rendite, Cashflow, DSCR und Deal-Score mit Stufe und nenne die Annahmen.\n'
      + '3. Frag, ob ich das Objekt anlegen will. Erst nach meinem Ja objekt_anlegen (zweistufig mit Rückfrage).\n'
      + '4. Danach biete was_waere_wenn für Preis oder Zins an.\n' + REGELN },
  { name: 'steuerjahr_vorbereiten', title: 'Steuerjahr vorbereiten',
    description: 'Für ein Steuerjahr je Bestandsobjekt prüfen, was noch fehlt, und die Lücken der Reihe nach schließen.',
    arguments: [{ name: 'jahr', description: 'Steuerjahr, z. B. 2026 (ohne Angabe das laufende)', required: false }],
    text: (a) => 'Ich will meine Steuer ' + (a.jahr ? a.jahr : 'für dieses Jahr') + ' vorbereiten.\n\nAblauf:\n'
      + '1. Ruf steuer_checkliste' + (a.jahr ? ' mit jahr ' + a.jahr : '') + ' auf.\n'
      + '2. Zeig je Objekt die Ampel und zuerst die Punkte mit Stand fehlt, dann teilweise, jeweils mit dem nächsten Schritt in DealPilot.\n'
      + '3. Für Details eines Objekts steuer_je_jahr, für Belege belege_liste (braucht die Freigabe für Inhalte der Verbindung).\n'
      + '4. Keine Steuerberatung, für die Erklärung gilt die Steuerberatung.\n' + REGELN },
  { name: 'unterlagen_einlesen', title: 'Unterlagen einlesen',
    description: 'Unterlagen (Rechnungen, Verträge, Abrechnungen) zu einem Objekt in DealPilot einlesen und auswerten lassen.',
    arguments: [{ name: 'objekt', description: 'Objekt (Anschrift oder Objektnummer)', required: false }],
    text: (a) => 'Ich will Unterlagen' + (a.objekt ? ' zum Objekt ' + a.objekt : '') + ' in DealPilot einlesen.\n\nAblauf:\n'
      + '1. Finde das Objekt mit objekte_liste.\n'
      + (gibt('unterlagen_hochladen')
        ? '2. Lade die Dateien mit unterlagen_hochladen hoch (nur nach meinem Ja).\n'
        : '2. Hochladen geht über Claude noch nicht. Sag mir, dass ich die Dateien in DealPilot im Objekt über „Unterlagen einlesen“ hochlade, und warte, bis ich fertig bin.\n')
      + '3. Danach zeigt objekt_unterlagen die Auswertung, dokument_lesen ein einzelnes Dokument (beides braucht die Freigabe für Inhalte der Verbindung).\n'
      + '4. Personenbezogene Daten stehen als Platzhalter da, so weiterverwenden.\n' + REGELN },
  { name: 'mietspiegel_und_mietpotenzial', title: 'Mietspiegel und Mietpotenzial',
    description: 'Die ortsübliche Miete eines Objekts einordnen und zeigen, wie viel Mieterhöhung zulässig und sinnvoll ist.',
    arguments: [{ name: 'objekt', description: 'Objekt (Anschrift oder Objektnummer)', required: false }],
    text: (a) => 'Ordne die Miete' + (a.objekt ? ' von ' + a.objekt : ' meines Objekts') + ' ein.\n\nAblauf:\n'
      + '1. Finde das Objekt mit objekte_liste.\n'
      + (gibt('mietspiegel')
        ? '2. Hol die ortsübliche Vergleichsmiete mit mietspiegel und nenne die Herkunft so, wie das Werkzeug sie liefert.\n'
        : '2. Hol die Marktmiete am Ort mit marktmiete und nenne die Herkunft so, wie das Werkzeug sie liefert.\n')
      + '3. Zeig das Mietpotenzial mit potenzial_lesen (Ist gegen zulässige Miete, Kappungsgrenze, Sperrfrist).\n'
      + '4. Keine Rechtsberatung, Höchstmieten nur so, wie DealPilot sie rechnet.\n' + REGELN },
  { name: 'integration_einrichten', title: 'Integration einrichten',
    description: 'Einen Dienst mit DealPilot verbinden (Makler-Hub, ViVi, Telegram-Bot, API-Schlüssel, ImmoMetrica) und die Verbindung testen.',
    arguments: [{ name: 'art', description: 'makler_hub, vivi, telegram, api_flow, immometrica, claude oder abo', required: false }],
    text: (a) => (a.art ? 'Richte mir ' + a.art + ' ein.' : 'Zeig mir, welche Integrationen ich habe, und hilf mir, die fehlenden einzurichten.') + '\n\nAblauf:\n'
      + '1. ' + (a.art ? 'Ruf integration_einrichten mit art ' + a.art + ' auf.' : 'Ruf integrationen_status auf und frag, welche ich einrichten will. Dann integration_einrichten mit der art.') + '\n'
      + '2. Nenne den ersten offenen Schritt mit dem Link. Anmeldung, Zustimmung und Zugangsdaten mache ich selbst auf der verlinkten Seite, frag mich nie nach Tokens oder Passwörtern.\n'
      + '3. Wenn ich Bescheid gebe, ruf integration_einrichten erneut auf, es testet die Verbindung. Wiederholen, bis fertig true ist.\n' + REGELN },
  { name: 'jahresabschluss', title: 'Jahresabschluss',
    description: 'Ein Jahr abschließen: Jahreszusammenfassung je Objekt oder für das Portfolio, fehlende Unterlagen hochladen und das Jahr festschreiben.',
    arguments: [{ name: 'jahr', description: 'Jahr des Abschlusses, z. B. 2025 (ohne Angabe das Vorjahr)', required: false },
      { name: 'objekt', description: 'Objekt (Anschrift oder Objektnummer), ohne Angabe alle Bestandsobjekte', required: false }],
    text: (a) => 'Ich will den Jahresabschluss ' + (a.jahr ? a.jahr : 'für das letzte Jahr') + (a.objekt ? ' für ' + a.objekt : ' für mein Portfolio') + ' machen.\n\nAblauf:\n'
      + (a.objekt ? '1. Finde das Objekt mit objekte_liste.\n2. ' : '1. ')
      + (gibt('jahresabschluss') ? 'Ruf jahresabschluss' + (a.jahr ? ' mit jahr ' + a.jahr : '') + (a.objekt ? ' und der id' : '') + ' auf und zeig je Objekt die Schritte und die Jahreszahlen.\n'
        : 'Ruf steuer_checkliste auf und zeig je Objekt, was fehlt.\n')
      + '3. Nenne je Objekt die Unterlagen, die noch fehlen, und biete an, sie hochzuladen: '
      + (gibt('unterlagen_hochladen') ? 'unterlagen_hochladen mit id und jahr (nach meinem Ja). Kann ich die Dateien in der Ansicht im Chat wählen, sag es, sonst gib mir den Link.\n'
        : 'in DealPilot im Objekt über „Unterlagen einlesen“.\n')
      + '4. Danach einlesen_stand bzw. jahresabschluss erneut, um zu sehen, was jetzt erledigt ist.\n'
      + (gibt('steuer_verlauf') ? '5. Auf Wunsch den Verlauf über die Jahre mit steuer_verlauf.\n' : '')
      + '6. Ein vergangenes Jahr nur auf meinen ausdrücklichen Wunsch festschreiben (jahresabschluss_festschreiben, mit Rückfrage). Den Wert eines Jahres setze ich in DealPilot.\n'
      + 'Keine Steuerberatung.\n' + REGELN },
  { name: 'portfolio_ueberblick', title: 'Portfolio-Überblick',
    description: 'Alle Objekte mit Score, Cashflow und den wichtigsten Hebeln im Überblick.',
    arguments: [],
    text: () => 'Gib mir einen Überblick über mein Portfolio.\n\nAblauf:\n'
      + '1. Ruf portfolio_lesen auf, für die Rangliste objekte_rangliste.\n'
      + '2. Zeig Summe Kaufpreise, Mieten, Cashflow und DSCR des Bestands, dazu je Objekt Score mit Stufe.\n'
      + '3. Nenne die zwei schwächsten Objekte und je den größten Hebel (cashflow_hebel_portfolio, portfolio_potenzial).\n'
      + '4. Wenn ich ein Diagramm will und es ein Werkzeug dafür gibt, nutze es.\n' + REGELN }
];

function liste() {
  return PROMPTS.map((p) => ({ name: p.name, title: p.title, description: p.description, arguments: p.arguments }));
}

/** prompts/get → { description, messages } oder null */
function holen(name, args) {
  const p = PROMPTS.find((x) => x.name === String(name || ''));
  if (!p) return null;
  const a = {};
  for (const d of p.arguments) {
    const v = args && args[d.name];
    if (v != null && String(v).trim()) a[d.name] = String(v).slice(0, 4000);
  }
  return { description: p.description, messages: [{ role: 'user', content: { type: 'text', text: p.text(a) } }] };
}

/** Werkzeugnamen, die in den Prompt-Texten vorkommen (für den Prüfer) */
const ERWAEHNT = ['schnellcheck', 'objekt_anlegen', 'was_waere_wenn', 'steuer_checkliste', 'steuer_je_jahr', 'belege_liste', 'objekte_liste',
  'objekt_unterlagen', 'dokument_lesen', 'integration_einrichten', 'integrationen_status', 'marktmiete', 'potenzial_lesen', 'portfolio_lesen',
  'objekte_rangliste', 'cashflow_hebel_portfolio', 'portfolio_potenzial', 'einlesen_stand', 'jahresabschluss_festschreiben'];
const OPTIONAL = ['unterlagen_hochladen', 'mietspiegel', 'jahresabschluss', 'steuer_verlauf'];

module.exports = { liste, holen, PROMPTS, ERWAEHNT, OPTIONAL, _setzeFinde };

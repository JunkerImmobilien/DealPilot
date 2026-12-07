// bauen.mjs · Mockup „Pilot-Analyse erweitert“ im echten Stil der App (Marcel 02.12.2026:
// „das muss bitte im Stil und Design sein wie die anderen Reiter in der Pilot-Analyse“).
// Grundlage: echte Pilot-Analyse der Westerfeldstr. 146 (Staging, Demo-Konto), erfasst als DOM + CSS
// (erfassung/pa-capture-westerfeld.json, NICHT im Repo). Die sieben bestehenden Reiter sind der echte Stand,
// die neuen Reiter verwenden ausschließlich Klassen der App. Alle neuen Zahlen sind als „Beispiel“ markiert.
// Aufruf: node bauen.mjs  →  index.html
import fs from 'node:fs';

const j = JSON.parse(fs.readFileSync(new URL('./erfassung/pa-capture-westerfeld.json', import.meta.url), 'utf8'));
const ohneOn = (h) => h.replace(/\son[a-z]+="[^"]*"/g, '').replace(/<script[\s\S]*?<\/script>/g, '');
const anonym = (h) => h.replace(/info@junker-immobilien\.io/g, 'demo@dealpilot.test').replace(/Marcel Junker/g, 'Demo-Konto');

const B = '<span class="dp-pa-empf" style="background:#8A8580;margin-left:8px;font-size:10px">BEISPIEL</span>';
const ICON = {
  strat: '<path d="M4 19V5m0 14h16M8 15l3-4 3 2 5-6"/>',
  bank: '<path d="M3 10l9-6 9 6M5 10v8m14-8v8M9 10v8m6-8v8M3 20h18"/>',
  geld: '<circle cx="12" cy="12" r="8"/><path d="M12 7v10M9.5 9.5c0-1 1-1.5 2.5-1.5s2.5.6 2.5 1.7c0 2.6-5 1.2-5 3.8 0 1.1 1 1.7 2.5 1.7s2.5-.5 2.5-1.5"/>',
  haus: '<path d="M4 20V9l8-5 8 5v11M9 20v-6h6v6"/>',
  frage: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5V14M12 17h.01"/>',
  schloss: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
};
const sec = (lbl, ic) => `<div class="dp-pa-sec "><span class="dp-pa-bar"></span><span class="dp-pa-sq"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">${ICON[ic] || ICON.strat}</svg></span><span class="dp-pa-lbl">${lbl}</span><span class="dp-pa-rule"></span></div>`;
const erg = (satz, z, wort, unter, farbe) => `<div class="dp-pa5-erg"><p class="dp-pa5-satz">${satz}</p><div class="dp-pa5-rechts"><div class="dp-pa4-urteil" data-dpk-s="${z}" style="--dpk-s: ${z}; --dpk-t: ${farbe || 'var(--wl-c9a84c,#C9A84C)'};"><span class="z">${z}</span><span class="u"><b>${wort}</b>${unter}</span></div></div></div>`;
const kachel = (lbl, wert, sub, c) => `<div class="dp-pa4-z" style="--c:${c || '#E6DCC2'}"><span>${lbl}</span><b>${wert}</b><em>${sub}</em></div>`;
const zahlen = (k) => `<div class="dp-pa4-zahlen l${Math.min(k.length, 7)}">${k.join('')}</div>`;
const EIN = { sehr: ['SEHR EMPFEHLENSWERT', '#3FA56C'], emp: ['EMPFEHLENSWERT', '#5FB585'], bed: ['BEDINGT EMPFEHLENSWERT', 'var(--wl-c9a84c,#C9A84C)'], nicht: ['NICHT EMPFEHLENSWERT', '#B8625C'], offen: ['NICHT AUSREICHEND BEWERTBAR', '#8A8580'] };
const empf = (k) => `<span class="dp-pa-empf" style="background:${EIN[k][1]}">${EIN[k][0]}</span>`;
const liste = (items) => `<ul class="dp-pa4-kp">${items.map(([c, t]) => `<li class="${c}">${t}</li>`).join('')}</ul>`;
const tab = (kopf, zeilen) => `<div class="dp-pa4-tab dp-demo-tab" style="overflow-x:auto"><table><thead><tr>${kopf.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${zeilen.map((z) => `<tr${String(z[0]).startsWith('<b>') && z.every((c) => !c || String(c).startsWith('<b>')) ? ' class="su"' : ''}>${z.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const szk = (titel, an, txt, c) => `<div class="dp-pa4-szk" style="--c:${c}"><h4>${titel}</h4><span class="an">${an}</span><p>${txt}</p></div>`;
const mehr = (sum, eti, inhalt) => `<details class="dp-pa-d dp-pa5-mehr" open><summary>${sum}<span class="dp-pa5-eti">${eti}</span></summary><div class="dp-pa-card">${inhalt}</div></details>`;
const card = (inhalt) => `<div class="dp-pa-card">${inhalt}</div>`;
const p = (t) => `<p class="dp-pa-p">${t}</p>`;
const knopf = (t, leise) => `<button type="button" class="btn-clean dp-pa4-btn${leise ? ' leise' : ''}">${t}</button>`;
const fuss = (t) => `<div class="dp-pa-fuss">${t}</div>`;

/* ── Neuer Reiter 1 · Strategie ─────────────────────────────────────────── */
const STRATEGIEN = [
  ['A', 'Buy & Hold', 'sehr', 'Cashflow nach Steuer + 4.886 € im Jahr, DSCR 1,18, Tilgung baut Vermögen auf.'],
  ['B', 'Ankauf unter Marktwert', 'emp', 'Kaufpreis 545.000 € gegen Ertragswert 735.000 €: 190.000 € bzw. 25,9 % darunter. Kein sofort verfügbares Geld.'],
  ['D', 'Nachbeleihung und Refinanzierung', 'bed', 'Heute begrenzt der Kapitaldienst. Ab dem Zielbild 2030 rechnerisch möglich, siehe Kapital & Beleihung.'],
  ['C', 'Rollierendes Eigenkapital (BRRRR)', 'bed', 'Rückführungsquote im realistischen Fall 38 % des eingesetzten Eigenkapitals ab 2030.'],
  ['E', 'WEG-Aufteilung', 'bed', 'Werthebel 250.200 € rechnerisch. Genehmigung und Kosten offen, siehe Aufteilung & Teilverkauf.'],
  ['G', 'Sanierung und energetische Wertentwicklung', 'emp', 'Zielbild trägt die Miete auf Neuvermietungsniveau, Förderung nur nach Prüfung.'],
  ['H', 'Finanzierungsoptimierung', 'emp', 'Anschluss 2035 vorbereiten, Tilgung erhöhen statt Sondertilgung.'],
  ['F', 'Teilverkauf zur Eigenkapitalfreisetzung', 'nicht', 'Würde die tragende Miete senken. Nur nach Aufteilung sinnvoll prüfbar.'],
  ['I', 'Portfolio und Zusatzsicherheiten', 'offen', 'Keine Angaben zu weiteren Objekten und Grundschulden.'],
  ['J', 'Alternative Nutzung (Dachausbau, Stellplätze)', 'offen', 'Keine Angaben zu Baurecht und Dachgeschoss.'],
];
const reiterStrategie = `<div class="dp-pa-panel" id="dp-pa-strat">
${erg('Empfohlen: das Haus halten, die Miete schrittweise heben und ab 2030 über eine Nachbeleihung Eigenkapital zurückholen.' + B, 74, 'Empfehlenswert', 'Strategie-Bewertung<i class="dp-pa4-teile" style="display:block;font-style:normal;font-size:11px;opacity:.8;margin-top:2px">Hauptstrategie A · Alternative D · Rückfall B</i>', '#5FB585')}
${zahlen([kachel('Hauptstrategie', 'Buy & Hold', 'mit Mietanpassung nach § 558', '#3FA56C'), kachel('Alternative', 'Nachbeleihung 2030', 'erst nach dem Zielbild', 'var(--wl-c9a84c,#C9A84C)'), kachel('Einkaufsvorteil', '190.000 €', '25,9 % unter Ertragswert · Beispiel', '#3FA56C'), kachel('Kapitalfreisetzung', '38 %', 'des Eigenkapitals, realistisch · Beispiel', 'var(--wl-c9a84c,#C9A84C)')])}
${card(sec('STRATEGIEN IM VERGLEICH', 'strat') + `<div class="dp-pa-e">${liste([['gut', 'A Buy & Hold: sehr empfehlenswert'], ['gut', 'B Ankauf unter Marktwert: empfehlenswert'], ['neutral', 'D Nachbeleihung: bedingt, erst ab 2030'], ['neutral', 'E Aufteilung: bedingt, Genehmigung offen'], ['schlecht', 'F Teilverkauf: nicht empfehlenswert']])}</div><div class="dp-pa-d">` +
  tab(['', 'Strategie', 'Einstufung', 'Begründung mit Objektdaten'], STRATEGIEN.map(([k, n, e, t]) => [`<b>${k}</b>`, n, empf(e), t])) + `</div>`)}
${card(sec('MASSNAHMENPLAN', 'strat') + tab(['Schritt', 'Wann', 'Voraussetzung'], [
  ['Mieten nach § 558 anheben (5 Wohnungen)', '2026', 'Mietspiegel bzw. Vergleichsmiete belegt'],
  ['Zielbild umsetzen (Bad, Heizung, Fenster)', '2027 bis 2029', 'Angebote, Förderung bestätigt'],
  ['Neubewertung durch die Bank anfragen', '2030', 'Jahresreinertrag nach Zielbild nachgewiesen'],
  ['Nachbeleihung bis zum tragfähigen Betrag', '2030', 'DSCR nach Aufstockung ≥ 1,20'],
  ['Freigesetztes Kapital ins nächste Objekt', 'ab 2030', 'Liquiditätsreserve bleibt im Objekt'],
]) + p('Meilensteine sind Vorschläge. Sie werden nicht in die Objektdaten übernommen.'))}
${mehr('Nicht relevante Strategien', 'kurz begründet', liste([['neutral', 'F Teilverkauf: ohne Aufteilung kein einzelner Verkauf möglich.'], ['neutral', 'I Portfolio: keine weiteren Objekte und Sicherheiten erfasst.'], ['neutral', 'J Nutzung: keine Angaben zu Baurecht, Dach und Stellplätzen.']]))}
${fuss('Die Einstufung kommt aus einer festen Regel über die gerechneten Werte. Die KI begründet sie nur. Ändern sich Objektdaten, wird diese Seite als veraltet markiert.')}
</div>`;

/* ── Neuer Reiter 2 · Kapital & Beleihung ───────────────────────────────── */
const reiterKapital = `<div class="dp-pa-panel" id="dp-pa-kapital">
${erg('Heute lässt sich kein Eigenkapital zurückholen. Nach dem Zielbild 2030 werden rechnerisch rund 79.000 € frei.' + B, 58, 'Bedingt', 'Kapitalfreisetzung<i class="dp-pa4-teile" style="display:block;font-style:normal;font-size:11px;opacity:.8;margin-top:2px">heute 0 € · 2030 realistisch 79.000 €</i>')}
${zahlen([kachel('Beleihungswert (Modell)', '640.000 €', 'indikativ nach BelWertV · Beispiel', '#E6DCC2'), kachel('Restschuld 2026', '463.000 €', 'aus der Finanzierung', '#E6DCC2'), kachel('LTV heute', '61,7 %', 'Restschuld auf Objektwert', '#3FA56C'), kachel('Start-LTV', '86,7 %', 'Darlehen auf Kaufpreis', '#B8625C'), kachel('DSCR', '1,18', 'Ziel 1,20 · Beispiel', 'var(--wl-c9a84c,#C9A84C)')])}
${card(sec('FINANZIERUNGSRAHMEN HEUTE', 'bank') + tab(['', 'Auslauf 60 %', 'Auslauf 70 %', 'Auslauf 80 %'], [
  ['Theoretischer Rahmen (Beleihungswert × Auslauf)', '384.000 €', '448.000 €', '512.000 €'],
  ['minus bestehende Restschuld', '463.000 €', '463.000 €', '463.000 €'],
  ['Sicherheitenbezogen möglich', '0 €', '0 €', '49.000 €'],
  ['Kapitaldienstbezogen möglich (DSCR 1,20)', '0 €', '0 €', '0 €'],
  ['<b>Nutzbar (der niedrigere Betrag, mindestens 0)</b>', '<b>0 €</b>', '<b>0 €</b>', '<b>0 €</b>'],
]) + p('Die Bank hat keinen eigenen Auslauf genannt, deshalb drei Modellvarianten. Ein modellhafter Beleihungswert ist keine Bewertung der Bank.' + B))}
${card(sec('NACH DEM ZIELBILD 2030', 'geld') + `<div class="dp-pa4-zahlen l4">${kachel('Beleihungswert 2030 (Modell)', '760.000 €', 'nach Mietanpassung und Zielbild', '#3FA56C')}${kachel('Rahmen bei 70 %', '532.000 €', 'Restschuld 2030: 441.000 €', '#E6DCC2')}${kachel('Nutzbar', '91.000 €', 'Kapitaldienst begrenzt nicht', '#3FA56C')}${kachel('Netto-Liquidität', '79.000 €', 'nach Kosten und Reserve', 'var(--wl-c9a84c,#C9A84C)')}</div>` +
  tab(['Rechenweg', 'Betrag'], [['Zusätzliches Darlehen', '91.000 €'], ['minus Notar, Grundbuch, Bearbeitung', '2.000 €'], ['minus Liquiditätsreserve im Objekt (3 Monatsraten)', '10.000 €'], ['<b>Netto freisetzbar</b>', '<b>79.000 €</b>'], ['Eingesetztes liquides Eigenkapital', '206.000 €'], ['<b>Eigenkapital-Rückführungsquote</b>', '<b>38 %</b>']]) +
  p('Geld aus einer Nachbeleihung ist Fremdkapital. Eine andere Bank erkennt es nicht automatisch als Eigenkapital an.' + B))}
${card(sec('SZENARIEN', 'strat') + `<div class="dp-pa4-szs" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px">` +
  szk('Konservativ', 'Miete +0 %, Zins +1,5 Punkte, Wert −10 %', 'Keine Nachbeleihung. DSCR 2035 bei 1,04. Reserve nötig.', '#B8625C') +
  szk('Realistisch', 'Miete nach § 558, Zins +0,5, Wert wie Modell', 'Ab 2030 rund 79.000 € frei. DSCR danach 1,21.', 'var(--wl-c9a84c,#C9A84C)') +
  szk('Optimistisch', 'Neuvermietung, Zins ±0, Wert +5 %', 'Ab 2030 rund 128.000 € frei. DSCR danach 1,26.', '#3FA56C') + `</div>` + p('Szenarien sind veränderbare Annahmen und keine Prognose.' + B))}
${card(sec('ZIEL RÜCKWÄRTS GERECHNET', 'geld') + p('Damit dein ganzes eingesetztes Eigenkapital (206.000 €) zurückkommt, müsste der Beleihungswert bei 70 % Auslauf etwa <b>935.000 €</b> erreichen, oder der Jahresreinertrag etwa <b>49.800 €</b>.' + B) + `<div style="display:flex;gap:8px;flex-wrap:wrap">${knopf('Wunschbetrag ändern', true)}${knopf('Auslauf der Bank eintragen', true)}</div>`)}
${mehr('Was für eine genauere Rechnung fehlt', 'offene Daten', liste([['neutral', 'Auslauf und Beleihungswert deiner Bank'], ['neutral', 'Weitere Belastungen im Grundbuch'], ['neutral', 'Gewünschte Liquiditätsreserve'], ['neutral', 'Vorfälligkeitsentschädigung bei vorzeitiger Umschuldung']]))}
</div>`;

/* ── Neuer Reiter 3 · Bankargumente (mit Einwänden) ─────────────────────── */
const ARG = [
  ['Einkauf unter Ertragswert', 'Der Kaufpreis liegt 190.000 € unter dem Ertragswert.', 'Kaufpreis 545.000 € · Ertragswert 735.000 € · 25,9 %', 'Sicherheitenpuffer gegenüber dem Darlehen', 'Puffer bei Wertschwankungen', 'Ertragswert ist eine Indikation, keine Bankbewertung', 'Marktbericht 25.11.2026, Reiter Bewertung', 'frei'],
  ['Kapitaldienst getragen', 'Die Miete trägt Rate und Bewirtschaftung schon heute.', 'DSCR 1,18 · Cashflow vor Steuer + 338 € im Monat', 'Kein Zuschuss aus dem Einkommen nötig', 'Geringeres Ausfallrisiko', 'DSCR knapp über 1, Reserve empfohlen', 'Reiter Finanzierung, Stand 25.11.2026', 'bearb'],
  ['Konservative Mietentwicklung', 'Gerechnet wird nur mit der Mietanpassung nach § 558.', '5 Wohnungen · + 1.236 € im Jahr', 'Planbare Einnahmen', 'Keine spekulativen Annahmen', 'Kappungsgrenze 15 % in 3 Jahren', 'Reiter Miete, Mietpotenzial', 'gew'],
  ['Sinkender Beleihungsauslauf', 'Durch Tilgung fällt der LTV bis 2035 auf 47,2 %.', 'LTV heute 61,7 % · 2035 47,2 %', 'Wachsende Sicherheit', 'Schuld sinkt planmäßig', 'Wertansatz modelliert', 'Fahrplan, Reiter Übersicht', 'aus'],
];
const STAT = { frei: ['FREIGEGEBEN', '#3FA56C'], bearb: ['BEARBEITET', 'var(--wl-c9a84c,#C9A84C)'], gew: ['AUSGEWÄHLT', '#4A4542'], aus: ['AUSGEBLENDET', '#8A8580'] };
const argKarte = ([t, kern, kz, bank, risiko, vor, daten, st]) => `<div class="dp-pa-card" style="${st === 'aus' ? 'opacity:.55' : ''}">
<div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start;flex-wrap:wrap"><h4 style="margin:0;font:600 15px 'Space Grotesk',sans-serif">${t}</h4><span class="dp-pa-empf" style="background:${STAT[st][1]}">${STAT[st][0]}</span></div>
<div class="dp-pa-kv dp-pa-e"><strong>Kernaussage:</strong> ${kern}</div>
<div class="dp-pa-d">${tab(['Teil', 'Inhalt'], [['Kernaussage', kern], ['Kennzahlen', kz], ['Bedeutung für die Bank', bank], ['Risikomindernd', risiko], ['Einschränkungen', vor], ['Datengrundlage', daten]])}</div>
<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">${knopf('Bearbeiten', true)}${knopf(st === 'frei' ? 'Freigabe zurücknehmen' : 'Freigeben')}${knopf(st === 'aus' ? 'Einblenden' : 'Ausblenden', true)}${knopf('Neu formulieren', true)}</div></div>`;
const EIN_W = [
  ['Hoher Beleihungsauslauf beim Kauf', 'hoch', 'Start-LTV 86,7 %, heute 61,7 % durch Wertentwicklung', 'Tilgungsplan, aktuelle Wertindikation', 'offen: Bankbewertung'],
  ['Knapper Kapitaldienst', 'mittel', 'DSCR 1,18, steigt mit Mietanpassung', 'Mietverträge, Mieterhöhungsverlangen', 'gelöst mit Reserve'],
  ['Abhängigkeit von künftiger Wertsteigerung', 'mittel', 'Nachbeleihung erst nach nachgewiesenem Reinertrag', 'Jahresabschluss 2029, Mietliste', 'offen'],
];
const reiterBank = `<div class="dp-pa-panel" id="dp-pa-bankarg">
${erg('Drei von vier Argumenten sind bereit für die Bank. Ein wesentliches Risiko wird immer mitgegeben.' + B, 72, 'Gut', 'Bankargumente<i class="dp-pa4-teile" style="display:block;font-style:normal;font-size:11px;opacity:.8;margin-top:2px">1 freigegeben · 1 bearbeitet · 1 ausgewählt · 1 ausgeblendet</i>', '#3FA56C')}
${card(sec('FREIGABEFÄHIGE BANKARGUMENTE', 'bank') + p('Nur freigegebene Argumente kommen in die Bankausgabe und ins Bank-PDF. Interne Strategien bleiben intern.') + `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:6px">${knopf('Alle neu formulieren', true)}${knopf('In Bankausgabe übernehmen')}</div>`)}
${ARG.map(argKarte).join('\n')}
${card(sec('PFLICHTANGABEN · IMMER IN DER BANKAUSGABE', 'schloss') + liste([['schlecht', '🔒 DSCR 1,18 knapp über 1, Liquiditätsreserve vorgesehen'], ['schlecht', '🔒 Bestehende Restschuld 463.000 € und Zinsbindung bis 2035'], ['neutral', '🔒 Beleihungswert nur modellhaft, nicht von der Bank bestätigt']]) + p('Diese Punkte lassen sich nicht ausblenden. So bleibt die Auswahl nicht irreführend.'))}
${card(sec('MÖGLICHE EINWÄNDE DER BANK', 'frage') + tab(['Einwand', 'Relevanz', 'Gegenargument', 'Nachweise', 'Stand'], EIN_W.map(([e, r, g, n, s]) => [e, r === 'hoch' ? '<span class="st dp-ja-st-offen dp-kt-rot">hoch</span>' : '<span class="st">mittel</span>', g, n, s.startsWith('offen') ? `<span class="st dp-ja-st-offen dp-kt-rot">${s}</span>` : `<span class="st dp-ja-st-ok">${s}</span>`])) + p('Kann ein Einwand nicht entkräftet werden, bleibt er als offener Finanzierungspunkt stehen.' + B))}
</div>`;

/* ── Neuer Reiter 4 · Aufteilung & Teilverkauf ──────────────────────────── */
const reiterAuft = `<div class="dp-pa-panel" id="dp-pa-auft">
${erg('Eine Aufteilung in 6 Wohnungen hebt den Wert rechnerisch um 250.200 €. Verfügbares Geld wird daraus erst durch Verkauf oder Einzelbeleihung.' + B, 55, 'Bedingt', 'Aufteilung<i class="dp-pa4-teile" style="display:block;font-style:normal;font-size:11px;opacity:.8;margin-top:2px">Genehmigung und Kosten offen</i>')}
${zahlen([kachel('Ertragswert ungeteilt', '735.000 €', 'Haus als Ganzes', '#E6DCC2'), kachel('Summe Einzelwerte', '985.200 €', '6 Wohnungen einzeln', '#3FA56C'), kachel('Werthebel brutto', '250.200 €', '34,0 %', '#3FA56C'), kachel('nach Kosten und Paketabschlag', '146.000 €', 'Beispiel', 'var(--wl-c9a84c,#C9A84C)')])}
${card(sec('VARIANTEN IM VERGLEICH', 'haus') + tab(['Variante', 'Netto-Effekt', 'Miete danach', 'Einstufung'], [
  ['Aufteilung ohne Verkauf', 'Einzelbeleihung möglich', 'unverändert', empf('bed')],
  ['Aufteilung mit Teilverkauf (2 Wohnungen)', '+ 96.000 € Liquidität nach Rückführung', '−11.800 € im Jahr', empf('bed')],
  ['Vollständiger Einzelverkauf', '+ 146.000 € nach Kosten', 'entfällt', empf('nicht')],
  ['Halten plus Einzelverkauf bei Auszug', 'schrittweise', 'sinkt langsam', empf('emp')],
]) + p('Eine höhere Summe der Einzelwerte ist kein von der Bank anerkannter Wertzuwachs und kein verfügbares Geld.' + B))}
${card(sec('VORAUSSETZUNGEN', 'frage') + liste([['neutral', 'Abgeschlossenheitsbescheinigung und Teilungserklärung (Kosten offen)'], ['neutral', 'Genehmigungsvorbehalt prüfen: § 172 BauGB (Milieuschutz) und § 250 BauGB (Umwandlung)'], ['neutral', 'Vorkaufsrecht der Mieter nach § 577 BGB'], ['neutral', 'Kündigungssperrfrist bei Eigenbedarf nach § 577a BGB'], ['neutral', 'Pfandfreigabe je Wohnung mit der Bank klären']]))}
${fuss('Rechtliche Hinweise sind keine Rechtsberatung. Für Bielefeld ist im Register noch kein Umwandlungsverbot erfasst.')}
</div>`;

/* ── Seite zusammensetzen ────────────────────────────────────────────────── */
const KEYS = ['uebersicht', 'jahr', 'si', 'wert', 'steuer', 'haus', 'potx'];
const NEU = [['strat', 'Strategie'], ['kapital', 'Kapital &amp; Beleihung'], ['bankarg', 'Bankargumente'], ['auft', 'Aufteilung &amp; Teilverkauf']];
let leiste = ohneOn(j.leiste); { let i = 0; leiste = leiste.replace(/class="btn-clean dp-pa-tab( active)?"/g, (m, a) => `class="btn-clean dp-pa-tab${a || ''}" data-dp-alt="${KEYS[i++]}"`); }
const NEU_TABS = NEU.map(([k, t]) => `<button type="button" class="btn-clean dp-pa-tab" data-dp-neu="${k}">${t}<span class="dp-ja-marke" style="margin-left:6px;font:600 10px Inter,sans-serif;color:#3FA56C">neu</span></button>`).join('');
leiste = leiste.replace(/(data-dp-alt="uebersicht"[^>]*>[^<]*<\/button>)/, (m) => m + NEU_TABS);
const inhalt = ohneOn(j.tabs['Potenzial & Exit']).replace('class="dp-pa-panel active" id="dp-pa-potx"', 'class="dp-pa-panel" id="dp-pa-potx"').replace('class="dp-pa-panel" id="dp-pa-uebersicht"', 'class="dp-pa-panel active" id="dp-pa-uebersicht"');
const wrap = `<div class="dp-pa-wrap dp-pa-bestand" data-dp-pa-v4="1" data-dp-pa-modus="einfach" data-dp-pa-ansicht="bestand">${ohneOn(j.kopf)}${leiste}<div class="dp-pa-content">${inhalt}${reiterStrategie}${reiterKapital}${reiterBank}${reiterAuft}</div></div>`;

const html = `<!doctype html><html lang="de" style="${j.htmlStyle}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Demo · Pilot-Analyse erweitert (Strategie, Kapital, Bankargumente, Aufteilung)</title>
<meta name="robots" content="noindex">
${j.css.map((u) => `<link rel="stylesheet" href="app/${u.replace('https://app.staging.dealpilot.immo/', '').replace(/\?.*$/, '')}">`).join('\n')}
<link rel="stylesheet" href="app/inline.css">
<style>
.demo-hinweis{position:relative;z-index:50;background:#050505;color:#FDFCFA;font:500 12.5px Inter,sans-serif;padding:8px 16px;display:flex;gap:14px;align-items:center;flex-wrap:wrap}
.demo-hinweis b{color:var(--wl-c9a84c,#C9A84C)} .demo-hinweis a{color:#E8CC7A}
.dp-pa-content > .dp-pa-panel:not(.active){display:none}
.dp-demo-tab table{min-width:0!important} .dp-demo-tab td{white-space:normal!important;vertical-align:top} .dp-demo-tab td:not(:first-child){text-align:left} .dp-demo-tab th:not(:first-child){text-align:left}
.dp-demo-tab .dp-pa-empf{font-size:9.5px!important;padding:2px 7px!important;white-space:nowrap;line-height:1.5}
@media(max-width:640px){.dp-demo-tab table{min-width:560px!important}}
.app-wrap{display:block!important} .main-col{margin-left:0!important;max-width:1280px;margin:0 auto!important}
.hdr img{display:none} .hdr .hdr-addr,.hdr [class*="addr"],.hdr [class*="titel"]{color:#FDFCFA!important;opacity:1!important}
</style></head>
<body class="${j.bodyClass}">
<div class="demo-hinweis"><b>DEMO</b> Pilot-Analyse erweitert · Westerfeldstr. 146 (Demo-Konto). Die sieben bisherigen Reiter sind der echte Stand vom 02.12.2026. Neu und mit „neu“ markiert: Strategie, Kapital &amp; Beleihung, Bankargumente, Aufteilung &amp; Teilverkauf. Zahlen mit BEISPIEL sind nicht gerechnet. <a href="index-v1.html">Erste Fassung</a></div>
<form id="dp-noform" onsubmit="return false"><div class="app-wrap"><div class="main-col">${anonym(ohneOn(j.shell.hdr))}${ohneOn(j.shell.nav)}<div class="body"><div id="s5" class="sec active"><div class="ai-box"><div id="ai-content" class="ai-body">${wrap}</div></div></div></div></div></div></form>
<script>
(function(){
  var w=document.querySelector('.dp-pa-wrap'), KEYS=${JSON.stringify(KEYS)};
  var tabs=[].slice.call(w.querySelectorAll('.dp-pa-tab'));
  tabs.forEach(function(t,i){ t.addEventListener('click',function(){
    var k=t.getAttribute('data-dp-neu')||t.getAttribute('data-dp-alt');
    tabs.forEach(function(x){x.classList.toggle('active',x===t)});
    [].forEach.call(w.querySelectorAll('.dp-pa-content > .dp-pa-panel'),function(p){p.classList.toggle('active',p.id==='dp-pa-'+k)});
  });});
  [].forEach.call(document.querySelectorAll('[data-dp-pa-modus-knopf]'),function(b){ b.addEventListener('click',function(){
    var m=b.getAttribute('data-dp-pa-modus-knopf'); w.setAttribute('data-dp-pa-modus',m);
    [].forEach.call(document.querySelectorAll('[data-dp-pa-modus-knopf]'),function(x){x.setAttribute('aria-pressed',String(x.getAttribute('data-dp-pa-modus-knopf')===m))});
  });});
  var q=new URLSearchParams(location.search); if(q.get('reiter')){ var t=tabs.filter(function(x){return x.getAttribute('data-dp-neu')===q.get('reiter')})[0]; if(t)t.click(); }
  if(q.get('modus')){ var b=document.querySelector('[data-dp-pa-modus-knopf="'+q.get('modus')+'"]'); if(b)b.click(); }
})();
</script></body></html>`;
fs.writeFileSync(new URL('./index.html', import.meta.url), html);
fs.writeFileSync(new URL('./app/inline.css', import.meta.url), j.styleTags);
console.log('index.html', (html.length / 1024).toFixed(0) + ' KB');

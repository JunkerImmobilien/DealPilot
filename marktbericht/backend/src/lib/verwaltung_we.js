/* lib/verwaltung_we.js · D8 (30.11.2026) — Zahl der Einheiten für die Verwaltungskosten (Anlage 3 ImmoWertV Nr. I.1:
   „jährlich je Wohnung bzw. je Wohngebäude bei Ein- und Zweifamilienhäusern“, je Eigentumswohnung eigener Satz).
   Herausgelöst aus services/ErtragswertService.js (D4 R3, D5, D6 F-G, R7, D7 Befund 9) als reine Funktion, damit der
   Prüfer (tools/dhh-pruefen.mjs Abschnitt L) sie echt rechnet statt den Quelltext zu lesen (Prüfbericht D7 Befund 5).
   Regeln:
   - Eine Eigentumswohnung ist eine Einheit.
   - Ein Haus (EFH, ZFH, DHH, RH, auch als Kürzel bzw. „mit Einliegerwohnung“) mit bis zu zwei Wohnungen trägt den Satz EINMAL
     (Wohnungszahl nach naeherung.js wohnungszahl: RH 1, mehr als 3 = Fehleingabe).
   - Ein MFH mit genau zwei Wohnungen ist ein Zweifamilienhaus (§ 181 Abs. 2 BewG), einmal.
   - Ein Ein- oder Zweifamilienhaus bleibt es nur bei weniger als 50 % gewerblicher Nutzung (§ 181 Abs. 2 Satz 2 BewG),
     Anteil nach Fläche (gewerbe_flaechen gegen wohnflaeche_qm), ohne Flächen nach Rohertrag.
   - Ausdrücklich 0 Wohneinheiten nur beim reinen Gewerbeobjekt, sonst mindestens eine. */
import { istHausArt, wohnungszahl } from './mietspiegel/naeherung.js';

const num = (v) => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v); return Number.isFinite(n) ? n : null;
};
const pos = (v) => { const n = num(v); return n != null && n > 0 ? n : null; };

/**
 * ein: { objektart, hausart?, anzahl_we, wohnflaeche_qm, gewerbe_flaechen? }
 * gewerbe: Gewerbe-Rohertrag (Zahl, 0 ohne), mieteMarkt: Wohn-Rohertrag (Zahl)
 * → { we, ezfh, hausArt, istEinheit, nurGewerbe, gewAnteil }
 */
export function verwaltungEinheiten(ein, gewerbe, mieteMarkt) {
  const e = ein || {};
  const hausArt = istHausArt(e.objektart);
  const istEinheit = !hausArt && /etw|wohnung|whg|apartment/i.test(String(e.objektart || ''));
  const nurGewerbe = e.anzahl_we === 0 && gewerbe > 0 && !mieteMarkt;
  const wzHaus = hausArt ? wohnungszahl(e.hausart || e.objektart, e.anzahl_we) : null;
  const mfh2 = !hausArt && !istEinheit && /mfh|mehrfamilien/i.test(String(e.objektart || '')) && pos(e.anzahl_we) === 2;
  const gewFlSumme = (e.gewerbe_flaechen && typeof e.gewerbe_flaechen === 'object')
    ? Object.values(e.gewerbe_flaechen).reduce((s, v) => s + (pos(v) || 0), 0) : 0;
  const gewAnteil = !(gewerbe > 0) ? 0 : (gewFlSumme > 0 && pos(e.wohnflaeche_qm) > 0
    ? gewFlSumme / (gewFlSumme + pos(e.wohnflaeche_qm)) : gewerbe / ((mieteMarkt || 0) + gewerbe));
  const ezfh = ((hausArt && wzHaus <= 2) || mfh2) && !istEinheit && gewAnteil < 0.5;
  const we = istEinheit ? 1 : (ezfh ? 1 : (hausArt && gewAnteil < 0.5 ? wzHaus : (pos(e.anzahl_we) || (nurGewerbe ? 0 : 1))));
  return { we, ezfh, hausArt, istEinheit, nurGewerbe, gewAnteil };
}

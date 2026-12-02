/* services/hausCheckMiete.js · D8 (30.11.2026) — Vergleichsmiete des Haus-Checks aus der Antwort der Route /mietspiegel
   (herausgelöst aus routes/marketStats.js, damit tools/dhh-pruefen.mjs Abschnitt L sie echt rechnet, Prüfbericht D7 Befund 5).
   Keine Abhängigkeiten. */
function vglAus(ms, bj, wfl, modP, haus) {
  if (!ms) return null;
  const objekt = { baujahr: bj || 1975, wfl: wfl || 70, norm: !bj || !wfl,
    /* D6 · F-G · die Route rechnet mit der Wohnungsgroesse (wfl_objekt / Wohnungszahl), zusaetzlich angezeigt */
    wfl_wohnung: ms && Number(ms.wfl_wohnung) > 0 ? Number(ms.wfl_wohnung) : (wfl || 70), wohnungen: ms && Number(ms.wohnungen) > 0 ? Number(ms.wohnungen) : 1 };
  const w = ms.werte;
  /* pp6 · mit Modernisierungspunkten (Haus-Check, Zustand) die Einordnung in die Spanne aus lib/mietanker.js (dieselbe Rechnung wie im
     Wertkern): modernisiert rückt in Richtung Oberwert, unsaniert in Richtung Unterwert. Ohne Punkte bleibt es der Mittelwert. */
  const vw = ms.vergleich_wohnung;
  /* D5 · R2 / D6 · F-A, F-B (30.11.2026) · Der Haus-Check laesst seinen pauschalen Hauszuschlag nur weg, wenn der
     MIETSPIEGEL selbst eine Haus-Regel angewandt hat (werte.js hausAnwenden setzt werte.haus): 'zuschlag',
     'oberer_spannenwert' oder 'gilt' (gilt auch fuer Haeuser, ohne eigenen Zuschlag). Bei 'orientierung', 'unbekannt'
     bzw. ohne Angabe rechnet die Route wie eine Wohnung gleicher Groesse, dann bleibt der Pauschalzuschlag. In BEIDEN
     Zweigen (mit und ohne Zustand), sonst zaehlt ein Haus ohne Zustand die Haus-Regel doppelt (Bremen 5,33 -> 6,13). */
  /* D7 · 30.11.2026 · EINE Haus-Regel: die Route rechnet ein Haus vollständig (werte.js hausWerteAnwenden: Regel des
     Mietspiegels bzw. abgeleiteter Hauszuschlag bei Orientierung). Der Haus-Check schlägt nichts mehr auf, er zeigt den
     Zuschlag der Route nur an. D8 · bei der Näherung (Ausschluss, kein Mietspiegel, Ende der Tabelle) trägt die Route den
     gemessenen Hausansatz (werte.js hausAnsatzAufNaeherung), hier nur angezeigt. Hier stand „deren Zensusmieten vermietete
     Häuser enthalten“, das ist widerlegt (Prüfbericht D7 Befund 1). */
  const hausRegel = !!haus;
  /* v5640 · landing-dealcheck-zustand-1: Oberwert der Wohnung aus der Antwort (lib/mietanker.js vergleichsmieteWohnung: Spanne bzw.
     Mittel × NAEHERUNG_OBEN). EINE Quelle; der Deal-Check fuehrt keine eigene Kopie des Faktors 1,14 mehr. */
  const obenW = vw && Number(vw.oben) > 0 ? { oben_wohnung: Number(vw.oben), oben_ca: !!vw.ca } : {};
  const hausPct = w && Number(w.haus_zuschlag_pct) > 0 ? Number(w.haus_zuschlag_pct) : null;
  if (modP != null && w && Number(w.mittel) > 0 && vw && Number(vw.qm) > 0) return { qm: Number(vw.qm), unten: Number(w.unten) || null, oben: Number(w.oben) || null, einordnung: vw.einordnung || null,
    quelle: 'mietspiegel', art: ms.art || w.art || null, gemeinde: w.gemeinde || ms.gemeinde || null, stand: w.stand || ms.stand || null, zelle: w.zelle || null, objekt, mod_punkte: modP,
    haus_regel: w.haus || null, haus_regel_enthalten: hausRegel, haus_zuschlag_pct: hausPct, ...obenW };
  if (w && Number(w.mittel) > 0) return { qm: Number(w.mittel), unten: Number(w.unten) || null, oben: Number(w.oben) || null,
    quelle: 'mietspiegel', art: ms.art || w.art || null, gemeinde: w.gemeinde || ms.gemeinde || null, stand: w.stand || ms.stand || null, zelle: w.zelle || null, objekt,
    haus_regel: w.haus || null, haus_regel_enthalten: hausRegel, haus_zuschlag_pct: hausPct, ...obenW };
  const n = ms.naeherung;
  if (n && Number(n.qm) > 0) return { qm: Number(n.qm), unten: null, oben: null, quelle: 'naeherung', abweichung_pct: n.mape_pct || null, objekt,
    haus_regel: ms.haus_ausgeschlossen ? 'ausgeschlossen' : null, haus_regel_enthalten: hausRegel,
    haus_zuschlag_pct: Number(n.haus_zuschlag_pct) > 0 ? Number(n.haus_zuschlag_pct) : null,   /* D8 · Hausansatz der Näherung */
    /* M3 · DealPilot-Mietmodell: regionale Kalibrierung sichtbar machen (nur wenn nicht bundesweit) */
    kalibrierung_text: n.kalibrierung && n.kalibrierung.stufe && n.kalibrierung.stufe !== 'bund' ? String(n.kalibrierung.text || '') || null : null, ...obenW };
  /* D9 · Option B: endet der Mietspiegel vor dem Objekt, kein Wert, aber der Weg dorthin (qm null, quelle 'keine') */
  if (ms.werte_ende_text) return { qm: null, quelle: 'keine', ende: ms.werte_ende_text, objekt };
  return null;
}
module.exports = { vglAus };

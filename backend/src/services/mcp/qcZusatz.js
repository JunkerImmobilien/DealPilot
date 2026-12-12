'use strict';
/* services/mcp/qcZusatz.js · v7730 · Der einzelne Quick-Check im Connector mit mehr Übersicht
 *
 * Marcel 12.12.2026 (Diktat): „die Quick Checks, wenn das nur eins ist, mehr Übersicht, auch von der Finanzierung. Was haben wir an
 * Finanzierung? Wie ist die Bewertung? Was ist Zielkaufpreis? Warum haben wir diesen Zielkaufpreis? … mit meiner Lageklasse verbinden.
 * Und ganz klar auch die Mieten: ist es vermietet, ist es nicht vermietet? … die Bilder anschauen: da ist eine Küche drin, kann man
 * mitvermieten … auch Stellplatz … können wir es kaufen oder nicht?“ Vorschlag dazu, „ja mach fertig“:
 *   · Küche: Zuschlag aus dem Mietspiegel des Orts (Merkmal Einbauküche, derselbe Mietspiegel wie das Werkzeug mietspiegel), sonst
 *     fragt DealPilot nach dem Betrag. Nie eine erfundene Zahl.
 *   · Stellplatz: Miete aus der Anzeige (miete_stellplatz_monat). Steht keine dort, fragt DealPilot danach, rechnet aber nicht mit
 *     einer erfundenen Zahl.
 *   · Bilder sieht sich der Assistent selbst an (offener Tab oder eingefügt), DealPilot speichert sie nicht. Was er sieht, kommt als
 *     einbaukueche / stellplaetze zurück.
 * Alles hier ist Darstellung und Vorschlag, der Score bleibt der des Quick-Checks. Die Wirkung der Zusatzmiete steht daneben
 * („mit Küche und Stellplatz“), eingerechnet wird sie erst, wenn der Nutzer sie als miete_kueche_monat bzw. miete_stellplatz_monat bestätigt.
 */
const r2 = (v) => (v == null || !isFinite(v) ? null : Math.round(v * 100) / 100);
const zahl = (v) => { if (v == null || v === '') return null; const n = Number(String(v).replace(/\./g, '').replace(',', '.')); return isFinite(n) ? n : null; };
const eur = (v) => (v == null ? '' : Math.round(v).toLocaleString('de-DE') + ' €');

const VERMIETUNG = {
  vermietet: 'Gerechnet mit der Ist-Miete. Erhöhen geht nur im Rahmen von Vergleichsmiete und Kappungsgrenze, das steht unter Miete.',
  leer: 'Wird leer übergeben. Gerechnet mit der Miete der Anzeige bzw. der Neuvermietung. Plane die Zeit bis zur Vermietung als Leerstand ein.',
  teilweise: 'Die vermieteten Einheiten laufen mit der Ist-Miete, die leeren mit der Neuvermietung.',
  eigennutzung: 'Zur Vermietung frei, gerechnet mit der Miete der Neuvermietung.'
};

let _ms = null;   /* Prüfer: eigener Mietspiegel-Aufruf statt der echten Route */
function _setzeMietspiegel(fn) { _ms = fn || null; }
async function kuechenZuschlag(ctx, a) {
  const MS = _ms ? { mietspiegel: _ms } : require('./mietspiegel');
  const basis = { plz: a.plz || undefined, ort: a.ort || undefined, strasse: a.strasse || undefined, hnr: a.hausnummer || undefined,
    baujahr: zahl(a.baujahr) || undefined, wohnflaeche: zahl(a.wohnflaeche) || undefined, objektart: a.objektart || undefined };
  let s0 = null;
  try { s0 = await MS.mietspiegel(ctx, basis); } catch (e) { s0 = null; }
  /* Regressions-Mietspiegel (z. B. Oldenburg) führen die Küche nicht in auswahl.zu_abschlaege, rechnen das Merkmal aber mit:
     gemessen 12.12.2026 auf Staging 487,50 → 514,15 €. Maßstab ist deshalb der Unterschied beider Rechnungen, nicht die Liste. */
  const zu = (s0 && s0.auswahl && (s0.auswahl.zu_abschlaege || []).find((x) => /k(ü|ue)che/i.test(x.merkmal + ' ' + (x.label || '')))) || { merkmal: 'einbaukueche', label: 'Einbauküche' };
  const w0 = s0 && s0.wohnungen && s0.wohnungen[0] && s0.wohnungen[0].ortsuebliche_vergleichsmiete;
  if (!w0 || w0.eur_monat == null) return null;
  let s1 = null;
  try { s1 = await MS.mietspiegel(ctx, Object.assign({}, basis, { merkmale: [zu.merkmal] })); } catch (e) { s1 = null; }
  const w1 = s1 && s1.wohnungen && s1.wohnungen[0] && s1.wohnungen[0].ortsuebliche_vergleichsmiete;
  const diff = w1 && w1.eur_monat != null ? r2(w1.eur_monat - w0.eur_monat) : null;
  if (!(diff > 0)) return null;
  return { eur_monat: Math.round(diff), herkunft: 'Zuschlag laut Mietspiegel des Orts (' + (zu.label || 'Einbauküche') + ')' };
}

/** Zusatzblock zum Ergebnis von quickcheck_auswertung (erg), a = Argumente des Aufrufs. */
async function zusatz(ctx, a, erg) {
  if (!erg || erg.ok === false || !erg.kennzahlen) return null;
  const k = erg.kennzahlen || {}, ein = erg.eingaben || {};
  const out = { titel: 'Kaufen oder nicht? Der Überblick', fragen: [] };

  /* Finanzierung */
  out.finanzierung = {
    eigenkapital: k.eigenkapital != null ? Math.round(k.eigenkapital) : null, darlehen: k.darlehen != null ? Math.round(k.darlehen) : null,
    gesamtinvestition: k.gesamtinvestition != null ? Math.round(k.gesamtinvestition) : null,
    zins_pct: ein.zins != null ? ein.zins : null, tilgung_pct: ein.tilgung != null ? ein.tilgung : null,
    rate_monat: k.kapitaldienst_jahr != null ? Math.round(k.kapitaldienst_jahr / 12) : null,
    dscr: k.dscr != null ? k.dscr : null, ltv_pct: k.ltv_pct != null ? k.ltv_pct : null, cashflow_monat: k.cashflow_monat != null ? k.cashflow_monat : null,
    satz: (k.cashflow_monat != null ? (k.cashflow_monat >= 0 ? 'Die Finanzierung trägt sich, es bleiben ' + eur(k.cashflow_monat) + ' im Monat vor Steuern.'
      : 'Die Finanzierung trägt sich nicht, im Monat fehlen ' + eur(-k.cashflow_monat) + ' vor Steuern.') : '')
  };

  /* Zielkaufpreis: warum */
  const ez = erg.ersteinschaetzung || {}, zr = erg.zielrendite || {}, v = erg.verhandlung || {}, z1 = v.zielkaufpreis && v.zielkaufpreis.stufe1;
  const lk = ein.lageklasse || ez.lageklasse || null;
  out.zielkaufpreis = z1 ? {
    betrag: z1.betrag, grenze: z1.grenze || null,
    /* jede Grenze mit ihrem Preis, die niedrigste greift (Karten des Zielkaufpreises, dieselben wie in der App) */
    grenzen: ((erg.zielkaufpreis && erg.zielkaufpreis.karten) || []).map((c) => ({ titel: c.titel, betrag: c.betrag, greift: !!c.greift })),
    warum: [lk ? 'Lageklasse ' + lk + (ein.ziel_bruttorendite != null ? ', dein Ziel sind ' + String(ein.ziel_bruttorendite).replace('.', ',') + ' % brutto' : '') + '.' : null,
      'Es gilt die niedrigste Grenze' + (z1.grenze ? ': ' + z1.grenze : '') + '.',
      erg.zielkaufpreis && erg.zielkaufpreis.hinweis ? String(erg.zielkaufpreis.hinweis).replace(/^Verhandlungsrahmen, kein Wert\.\s*/, '') : null].filter(Boolean),
    nachlass_eur: ein.kaufpreis != null && z1.betrag != null ? Math.max(0, Math.round(ein.kaufpreis - z1.betrag)) : null } : null;

  /* Vermietung */
  const vm = a.vermietet ? String(a.vermietet) : null;
  out.vermietung = vm && VERMIETUNG[vm] ? { status: vm, text: VERMIETUNG[vm] } : { status: 'offen', text: 'Ob das Objekt vermietet ist, steht nicht fest.' };
  if (!vm) out.fragen.push('Ist das Objekt vermietet, leer oder teilweise vermietet?');

  /* Zusatzmiete: Küche und Stellplatz */
  const zusatzmiete = [];
  const kueAng = zahl(a.miete_kueche_monat), spAng = zahl(a.miete_stellplatz_monat), sp = zahl(a.stellplaetze);
  if (a.einbaukueche === true && !(kueAng > 0)) {
    let kz = null; try { kz = await kuechenZuschlag(ctx, a); } catch (e) { kz = null; }
    if (kz) zusatzmiete.push({ art: 'kueche', titel: 'Küche mitvermieten', eur_monat: kz.eur_monat, herkunft: kz.herkunft, vorschlag: true });
    else { zusatzmiete.push({ art: 'kueche', titel: 'Küche mitvermieten', eur_monat: null, herkunft: 'Der Mietspiegel des Orts nennt keinen Küchenzuschlag.' });
      out.fragen.push('Es ist eine Küche drin. Mit welchem Betrag im Monat willst du sie mitvermieten?'); }
  } else if (kueAng > 0) zusatzmiete.push({ art: 'kueche', titel: 'Küche', eur_monat: kueAng, herkunft: 'deine Angabe, schon eingerechnet', eingerechnet: true });
  if (sp > 0 && !(spAng > 0)) {
    zusatzmiete.push({ art: 'stellplatz', titel: sp === 1 ? 'Stellplatz' : sp + ' Stellplätze', eur_monat: null, herkunft: 'Miete steht nicht in der Anzeige.' });
    out.fragen.push('Steht in der Anzeige eine Miete für ' + (sp === 1 ? 'den Stellplatz' : 'die Stellplätze') + '? Dann nenn sie mir, sonst rechne ich ohne.');
  } else if (spAng > 0) zusatzmiete.push({ art: 'stellplatz', titel: 'Stellplatz', eur_monat: spAng, herkunft: 'Angabe, schon eingerechnet', eingerechnet: true });
  if (zusatzmiete.length) {
    out.zusatzmiete = zusatzmiete;
    const plus = zusatzmiete.filter((x) => x.vorschlag && x.eur_monat > 0).reduce((s, x) => s + x.eur_monat, 0);
    if (plus > 0 && ein.kaufpreis > 0) {
      const nkm = zahl(a.nettokaltmiete_monat) || 0;
      out.wirkung = { plus_monat: plus, cashflow_monat: k.cashflow_monat != null ? Math.round(k.cashflow_monat + plus) : null,
        bruttorendite_pct: r2((nkm + plus) * 12 / ein.kaufpreis * 100),
        satz: 'Mit der Zusatzmiete kämen ' + eur(plus) + ' im Monat dazu. Eingerechnet wird sie erst, wenn du sie bestätigst.',
        neu_rechnen: { name: 'quickcheck_auswertung', arguments: Object.assign({}, a, zusatzmiete.filter((x) => x.vorschlag).reduce((o, x) => {
          if (x.art === 'kueche') o.miete_kueche_monat = x.eur_monat; return o; }, {}), { nettokaltmiete_monat: nkm + plus }) } };
    }
  }

  /* Urteil: wohin */
  const st = ez.stufe || {}, urteil = v.urteil || {};
  out.urteil = { score: ez.score != null ? ez.score : null, stufe: st.wort || null, wort: urteil.wort || ez.ueberschrift || null,
    wohin: z1 && ein.kaufpreis > z1.betrag ? 'Verhandeln Richtung ' + eur(z1.betrag) + '. Darüber trägt es sich mit deinen Vorgaben nicht.'
      : (z1 ? 'Der Preis passt zu deinem Ziel.' : null) };
  if (!out.fragen.length) delete out.fragen;
  out.bilder = 'Sieh dir die Bilder der Anzeige an, wenn du sie siehst (offener Tab oder eingefügt): Küche, Stellplatz oder Garage, Zustand. '
    + 'Übernimm nur, was zu sehen ist, als einbaukueche bzw. stellplaetze und ruf quickcheck_auswertung damit erneut auf. DealPilot speichert keine Bilder.';
  return out;
}

const PARAMETER_ZUSATZ = {
  vermietet: { type: 'string', enum: ['vermietet', 'leer', 'teilweise', 'eigennutzung'], description: 'v7730 · Vermietungsstand laut Anzeige' },
  einbaukueche: { type: 'boolean', description: 'v7730 · Einbauküche vorhanden (laut Anzeige oder auf den Bildern zu sehen): DealPilot schlägt den Küchenzuschlag laut Mietspiegel vor' },
  stellplaetze: { type: 'integer', minimum: 0, maximum: 50, description: 'v7730 · Stellplätze oder Garagen laut Anzeige bzw. Bildern' }
};

module.exports = { _setzeMietspiegel, zusatz, kuechenZuschlag, PARAMETER_ZUSATZ, VERMIETUNG };

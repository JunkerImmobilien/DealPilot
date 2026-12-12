'use strict';
/* ═══════════════════════════════════════════════════════════════════════
   services/gutachtenAuftrag.js — v3590
   RND-GUTACHTEN UEBER JUNKER IMMOBILIEN (durchgereicht an gutachten.org)

   Marcel 16.11.2026: Er verkauft die Restnutzungsdauer-Gutachten selbst ueber sein
   Portal und reicht sie an gutachten.org durch. Deshalb:
     - beim Partner steht IMMER Junker Solution als Anfragender (requester) — der
       Partner mailt Marcel, nicht dem Kunden. Die Angaben kommen aus der Umgebung
       (GUTACHTEN_AUFTRAGGEBER_*), nie aus dem Browser.
     - die Daten des Kunden erfasst DealPilot selbst (fuer Marcels Rechnung) und
       speichert sie nur mit ausdruecklicher Zustimmung (Tabelle gutachten_auftraege).
     - der Preis kommt aus EINER Tabelle (unten), gerechnet wird nur hier — die
       Oberflaeche fragt POST /gutachterpartner/preis.

   PREISE: NUR in services/gutachtenPreise.js (vorlaeufig, Stand junker-immobilien.io/preise.html 16.11.2026)
   (gelesen 16.11.2026). Endpreise, Kleinunternehmer § 19 UStG, keine Umsatzsteuer.
   Spaeter im Admin pflegbar (vorgemerkt, Backlog N169).
   ═══════════════════════════════════════════════════════════════════════ */

/* Preise: NUR aus services/gutachtenPreise.js (eine Stelle, vorlaeufig, austauschbar) */
const { preisliste } = require('./gutachtenPreise');

/* v3590 · Schalter: das VERBINDLICHE Absenden des Gutachtens an gutachten.org erst nach Zusage des Partners
   (Marcel fragt an, ob Beauftragung aus der Software geht). Standard AUS: die Bestellung wird in DealPilot
   gespeichert, der Entwurf liegt beim Partner, Marcel wird benachrichtigt und sendet selbst ab. */
function beauftragungAktiv() { return String(process.env.GUTACHTEN_BEAUFTRAGUNG_AKTIV || '').trim().toLowerCase() === 'true'; }

function rund(x) { return Math.round(x * 100) / 100; }

/** Preis fuer EIN Objekt. eingabe: { flaeche, besichtigung: keine|aussen|innen_aussen, express, rabattcode, anzahl } */
function preisBerechnen(eingabe) {
  const e = eingabe || {};
  const fl = Number(String(e.flaeche == null ? '' : e.flaeche).replace(',', '.'));
  if (!isFinite(fl) || fl <= 0) return { fehler: 'flaeche_fehlt', text: 'Bitte die Wohn- bzw. Nutzfläche angeben.' };
  const stufe = preisliste().stufen.find((s) => s.bis == null || fl <= s.bis);
  const besKey = preisliste().besichtigung[e.besichtigung] ? e.besichtigung : 'keine';
  const posten = [{ text: 'Restnutzungsdauer-Gutachten (' + stufe.text + ')', betrag: stufe.preis }];
  if (preisliste().besichtigung[besKey].betrag) posten.push({ text: preisliste().besichtigung[besKey].text, betrag: preisliste().besichtigung[besKey].betrag });
  if (e.express === true) posten.push({ text: preisliste().express.text + ' (' + preisliste().express.hinweis + ')', betrag: preisliste().express.betrag });
  const honorar = posten.reduce((s, p) => s + p.betrag, 0);
  const anzahl = Math.max(1, parseInt(e.anzahl, 10) || 1);
  const menge = preisliste().mengenrabatt.find((m) => anzahl >= m.ab) || null;
  const codeRoh = String(e.rabattcode || '').trim();
  const code = codeRoh ? preisliste().codes[codeRoh.toUpperCase()] || null : null;
  let rabatt = null;
  const kandidaten = [];
  if (menge) kandidaten.push({ art: 'menge', pct: menge.pct, text: 'Mengenrabatt ab ' + menge.ab + ' Gutachten' });
  if (code) kandidaten.push({ art: 'code', pct: code.pct, text: code.text, code: codeRoh.toUpperCase() });
  if (kandidaten.length) {
    rabatt = kandidaten.sort((a, b) => b.pct - a.pct)[0];
    rabatt.betrag = rund(honorar * rabatt.pct / 100);
  }
  return {
    flaeche: fl, stufe: stufe.text, grundpreis: stufe.preis, besichtigung: besKey, express: e.express === true, posten,
    honorar: rund(honorar), rabatt, endpreis: rund(honorar - (rabatt ? rabatt.betrag : 0)),
    code_ungueltig: !!(codeRoh && !code),
    code_text: codeRoh && !code ? 'Der Rabattcode „' + codeRoh.slice(0, 30) + '“ ist uns nicht bekannt. Bitte prüfen – ohne Code gilt der normale Preis.' : null,
    code_nicht_kombiniert: !!(code && menge),
    individuell_moeglich: fl > 1000 || stufe.bis == null,
    anzahl
  };
}

/** Junker Solution als Anfragender beim Partner — nur aus der Umgebung. null, wenn unvollstaendig. */
function auftraggeber() {
  const g = (k) => String(process.env['GUTACHTEN_AUFTRAGGEBER_' + k] || '').trim();
  const a = { firma: g('FIRMA'), vorname: g('VORNAME'), nachname: g('NACHNAME'), strasse: g('STRASSE'), hnr: g('HNR'),
    plz: g('PLZ'), ort: g('ORT'), email: g('EMAIL'), telefon: g('TELEFON'), anzeige: g('ANZEIGE') || 'Junker Immobilien' };
  if (!a.firma || !a.nachname || !a.email || !a.strasse || !a.plz || !a.ort || !a.telefon) return null;
  return a;
}
/* requester im Format der Partner-Formulare (lite und voll) */
function requesterFuerPartner(a, art) {
  const r = { title: 'company', companyName: a.firma, firstName: a.vorname || '-', lastName: a.nachname,
    address: { streetName: a.strasse, streetNumber: a.hnr || '-', postalCode: a.plz, city: a.ort, country: 'DE' },
    phoneNumber: a.telefon, email: a.email };
  if (art === 'lite') Object.assign(r, { leadSource: 'other', leadSourceDetails: 'DealPilot', acceptPrivacy: true, acceptTerms: true });
  /* v7540 · Kaufpreisaufteilung: der requester des Formulars kennt KEIN leadSource (additionalProperties false, gemessen 12.12.2026) */
  if (art === 'kpa-lite' || art === 'kpa') Object.assign(r, { acceptPrivacy: true, acceptTerms: true });
  return r;
}
/* v7540 · Vereinbarung der Kaufpreisaufteilung (agreement, Formular purchase-price-allocation Version 4):
   orderChoice entscheidet Ersteinschaetzung oder Gutachten. paymentType und acceptServiceWithdrawalTerms nur beim
   Gutachten (sonst lehnt das Schema sie ab: „else: paymentType false“). Zahlung nach Erhalt (Rechnung an Junker Solution),
   kein Rabattcode: fuer die Kaufpreisaufteilung ist keiner vereinbart. */
function vereinbarungKpa(art) {
  if (art === 'kpa') {
    return { orderChoice: 'fullCalculation', paymentType: 'postPay', acceptTerms: true, acceptPrivacy: true, acceptServiceWithdrawalTerms: true,
      generalComments: 'Beauftragt über Junker Immobilien (DealPilot).' };
  }
  return { orderChoice: 'initialAssessment', acceptTerms: true, acceptPrivacy: true, generalComments: 'Angefragt über Junker Immobilien (DealPilot).' };
}
/* v7540 · Fuer die Kaufpreisaufteilung gibt es noch KEINE Preisliste (Geld und Preise entscheidet Marcel). Die Bestellung
   traegt deshalb keinen Betrag: Junker Immobilien nennt den Preis vor der Bearbeitung. Nie ein geratener Betrag. */
function preisKpa() {
  return { leistung: 'Gutachten zur Kaufpreisaufteilung', individuell: true, posten: [], honorar: null, rabatt: null, endpreis: null,
    text: 'Preis auf Anfrage. Junker Immobilien nennt dir den Preis vor der Bearbeitung.' };
}
/* ── v6980 · Zahlungsart waehlbar (Marcel 08.12.2026: „soll der Kunde dann auswählen können“) ──────────
   Gemessen 08.12.2026 an der Testumgebung (26DP04230, prePay): nach dem Absenden status „awaitingPayment“,
   customerStatus „paymentOutstanding“, allowedActions nur „view“ — KEIN Zahlungslink, keine Aktion, kein Betrag in
   der Partner-API (Vertrag 0.2.0: PartnerRequest additionalProperties false, kein Zahlungsfeld, keine Webhooks;
   das Vollformular erfasst ausdruecklich keinen abweichenden Rechnungsempfaenger). Den Zahlungslink schickt der
   Partner per E-Mail an den ANFRAGENDEN (Mailvorlage „no-initial-assessment-prePay-pay“ mit paymentLink und drei
   Erinnerungen in der Web-App des Partners). Deshalb: bei Vorkasse ist der KUNDE der Anfragende beim Partner,
   nur in diesem Fall; Nach Erhalt (Vorgabe) bleibt Junker Solution. Ersteinschaetzung unveraendert.
   Schalter GUTACHTEN_VORKASSE_AKTIV (Standard AUS): ohne ihn gibt es die Wahl nicht und es gilt postPay —
   offen ist, wer bei Vorkasse abrechnet (der Partner nach SEINER Preisliste, nicht Junker Immobilien). */
const ZAHLARTEN = { nach_erhalt: 'postPay', vorkasse: 'prePay' };
function vorkasseAktiv() { return String(process.env.GUTACHTEN_VORKASSE_AKTIV || '').trim().toLowerCase() === 'true'; }
/** Die geltende Zahlungsart: 'vorkasse' nur mit Schalter und ausdruecklicher Wahl, sonst 'nach_erhalt'. */
function zahlartPruefen(auswahl) { return vorkasseAktiv() && auswahl && auswahl.zahlart === 'vorkasse' ? 'vorkasse' : 'nach_erhalt'; }
/** Kunde als Anfragender beim Partner (nur Vorkasse). null, wenn eine Pflichtangabe des Partners fehlt. */
function requesterKunde(k) {
  k = k || {};
  const s = (x) => String(x == null ? '' : x).trim();
  const name = s(k.nachname) || s(k.firma);
  if (!name || !s(k.strasse) || !s(k.hnr) || !s(k.plz) || !s(k.ort) || !s(k.email) || !s(k.telefon)) return null;
  const r = { title: s(k.firma) ? 'company' : 'other', firstName: s(k.vorname) || '-', lastName: name,
    address: { streetName: s(k.strasse), streetNumber: s(k.hnr), postalCode: s(k.plz), city: s(k.ort), country: 'DE' },
    phoneNumber: s(k.telefon), email: s(k.email) };
  if (s(k.firma)) r.companyName = s(k.firma);
  return r;
}
/** Zahlungsstand NUR aus dem, was der Partner meldet (nie geraten).
   v7090 (gutachten-zahlung-2), gemessen 08.12.2026 an der Testumgebung, 26DP04231 (prePay):
     vor der Zahlung   status awaitingPayment / customerStatus paymentOutstanding, allowedActions [view]
     nach der Zahlung  status ordered / customerStatus ordered (Stripe, Mail des Partners „Zahlung … erhalten“)
   Daraus: 'offen' bei awaitingPayment/paymentOutstanding. Bei Vorkasse heisst ein Stand ab „ordered“
   (ordered, appraisalInProgress, appraisalSent, underRevision, closed) 'bezahlt' — der Partner beginnt erst nach der
   Zahlung. Bei Zahlung nach Erhalt (postPay) 'auf_rechnung'. Ohne Zahlart (Ersteinschaetzung) und bei
   draft/received/canceled nichts. */
const NACH_ZAHLUNG = ['ordered', 'appraisalInProgress', 'appraisalSent', 'underRevision', 'closed'];
function zahlungsStand(d, zahlart) {
  d = d || {};
  if (zahlart === 'nach_erhalt') return 'auf_rechnung';
  if (d.status === 'awaitingPayment' || d.customerStatus === 'paymentOutstanding') return 'offen';
  if (zahlart === 'vorkasse' && (NACH_ZAHLUNG.indexOf(d.status) >= 0 || NACH_ZAHLUNG.indexOf(d.customerStatus) >= 0)) return 'bezahlt';
  return null;
}
/** Gemerkter Zahlungsstand je Anfrage (gutachter_anfragen.ergebnis.zahlung), fortgeschrieben bei jedem Lesen beim Partner.
   bezahlt_am = Zeitpunkt des ERSTEN Abrufs, in dem der Wechsel gesehen wurde (nie spaeter ueberschrieben).
   Ein Stand ohne Aussage (z. B. draft) laesst den gemerkten stehen. */
function zahlungFortschreiben(alt, d, zahlart, jetzt) {
  alt = alt && typeof alt === 'object' ? alt : null;
  d = d || {};
  const stand = zahlungsStand(d, zahlart);
  if (!stand) return alt;
  const z = { stand, zahlart, partner_status: d.status || null, partner_customer_status: d.customerStatus || null, gelesen_am: jetzt,
    offen_seit: (alt && alt.offen_seit) || null, bezahlt_am: (alt && alt.bezahlt_am) || null };
  if (stand === 'offen' && !z.offen_seit) z.offen_seit = jetzt;
  if (stand === 'bezahlt' && !z.bezahlt_am) z.bezahlt_am = jetzt;
  return z;
}
/** Liest Zahlart (gutachten_auftraege.auswahl) und gemerkten Stand, schreibt den neuen. Nur fuer Anfragen mit Auftrag.
   Ein Fehler hier bricht den Abruf nie. */
async function zahlungMerken(query, rid, d) {
  try {
    const r = await query("SELECT g.ergebnis->'zahlung' AS alt, a.auswahl->>'zahlart' AS zahlart FROM gutachter_anfragen g "
      + 'JOIN gutachten_auftraege a ON a.request_id = g.request_id WHERE g.request_id = $1 ORDER BY a.id DESC LIMIT 1', [rid]);
    if (!r.rowCount) return null;
    const zahlart = r.rows[0].zahlart === 'vorkasse' ? 'vorkasse' : 'nach_erhalt';
    const neu = zahlungFortschreiben(r.rows[0].alt, d, zahlart, new Date().toISOString());
    if (!neu) return null;
    await query("UPDATE gutachter_anfragen SET ergebnis = COALESCE(ergebnis, '{}'::jsonb) || jsonb_build_object('zahlung', $2::jsonb) WHERE request_id = $1",
      [rid, JSON.stringify(neu)]);
    return neu;
  } catch (e) { return null; }
}

/* Vereinbarung beim vollstaendigen Gutachten: Vorgabe Zahlung nach Erhalt (Rechnung an Junker Solution), v6980 Vorkasse waehlbar */
const BESICHTIGUNG_PARTNER = { keine: 'none', aussen: 'onSiteInspection', innen_aussen: 'interiorExteriorOnSiteInspection' };
/* Partnercode zum Kundencode (DEALPILOT5 -> Junker5), sonst null. Unbekannte Codes gehen nie an den Partner. */
function partnerRabattcode(auswahl) {
  const roh = String((auswahl && auswahl.rabattcode) || '').trim().toUpperCase();
  const c = roh ? preisliste().codes[roh] : null;
  return c && c.partner_code ? c.partner_code : null;
}
function vereinbarungFuerPartner(auswahl) {
  const b = BESICHTIGUNG_PARTNER[(auswahl && auswahl.besichtigung) || 'keine'] || 'none';
  const pc = partnerRabattcode(auswahl);
  return Object.assign({ desiredProducts: 'noAssessment', paymentType: ZAHLARTEN[zahlartPruefen(auswahl)], addonService: b, taxPlausibilityCheckService: 'none',
    leadSource: 'other', leadSourceDetails: 'DealPilot', acceptPrivacy: true, acceptTerms: true, acceptServiceWithdrawalTerms: true,
    generalComments: (auswahl && auswahl.express ? 'Expresszuschlag beauftragt (Fertigstellung binnen einer Woche). ' : '') + 'Beauftragt über Junker Immobilien (DealPilot).' }, pc ? { discountCode: pc } : {});
}

/* Mail an Marcel. Nie echte Mails von Staging: dort nur an reservierte Testadressen. */
function istTestadresse(email) {
  const dom = String(email || '').toLowerCase().split('@')[1] || '';
  return /\.(test|invalid|example|localhost)$/.test(dom) || /^(.+\.)?example\.(com|net|org)$/.test(dom);
}
function istStaging() { return /staging/i.test(process.env.APP_URL || process.env.FRONTEND_URL || ''); }
function mailEmpfaenger() { return String(process.env.GUTACHTEN_AUFTRAG_MAIL || 'info@junker-immobilien.io').trim(); }
async function benachrichtigen(auftrag) {
  const an = mailEmpfaenger();
  if (istStaging() && !istTestadresse(an)) return { status: 'staging_unterdrueckt', an };
  if (istTestadresse(an)) return { status: 'testadresse_nicht_gesendet', an };
  const mailer = require('./mailerService');
  const p = auftrag.preis || {}, k = auftrag.kunde || {};
  const eur = (x) => Number(x || 0).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
  const text = ['Neuer Gutachtenauftrag über DealPilot (' + ({ beauftragt: 'an gutachten.org abgesendet', bestellt: 'bestellt – Entwurf liegt bei gutachten.org, bitte dort absenden' }[auftrag.status] || 'Entwurf') + ')', '',
    'Kunde: ' + [k.firma, [k.vorname, k.nachname].filter(Boolean).join(' ')].filter(Boolean).join(', '),
    'Anschrift: ' + [k.strasse, k.hnr].filter(Boolean).join(' ') + ', ' + [k.plz, k.ort].filter(Boolean).join(' '),
    'E-Mail: ' + (k.email || '–') + ' · Telefon: ' + (k.telefon || '–'), '',
    'Objekt: ' + (auftrag.objekt_text || '–'),
    'Leistung: ' + (p.leistung && !(p.posten || []).length ? p.leistung : (p.posten || []).map((x) => x.text + ' ' + eur(x.betrag)).join(' · ')),   /* v7540 · KPA ohne Posten */
    p.rabatt ? 'Rabatt: ' + p.rabatt.text + ' −' + eur(p.rabatt.betrag) : 'Rabatt: –',
    'Endpreis: ' + (p.endpreis == null ? 'noch offen, Preis bitte dem Kunden nennen (keine Preisliste für diese Leistung)' : eur(p.endpreis) + ' (§ 19 UStG, keine USt)'),
    'Express: ' + (auftrag.auswahl && auftrag.auswahl.express ? 'ja' : 'nein'),
    'Zahlung: ' + (zahlartPruefen(auftrag.auswahl) === 'vorkasse' ? 'Vorkasse direkt bei gutachten.org (Kunde ist Anfragender, Zahlungslink per Mail vom Partner, keine eigene Rechnung)' : 'nach Erhalt des Gutachtens (Rechnung Junker Immobilien)'),
    'gutachten.org Anfrage-Nr.: ' + (auftrag.request_number || '–'), 'Zeit: ' + new Date().toISOString()].join('\n');
  try {
    await mailer.sendMail({ to: an, subject: (p.leistung ? p.leistung + ' ' : 'Gutachtenauftrag ') + (auftrag.request_number || '') + ' · ' + (p.endpreis == null ? 'Preis offen' : eur(p.endpreis)), text });
    return { status: 'gesendet', an };
  } catch (e) { return { status: 'fehler', an, fehler: e.message }; }
}

module.exports = { preisliste, beauftragungAktiv, preisBerechnen, auftraggeber, requesterFuerPartner, vereinbarungFuerPartner, partnerRabattcode, BESICHTIGUNG_PARTNER,
  vereinbarungKpa, preisKpa,
  ZAHLARTEN, vorkasseAktiv, zahlartPruefen, requesterKunde, zahlungsStand, NACH_ZAHLUNG, zahlungFortschreiben, zahlungMerken,
  benachrichtigen, istTestadresse, istStaging, mailEmpfaenger };

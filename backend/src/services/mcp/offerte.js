'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/offerte.js — v6130 · Zielkaufpreis, Verhandlungsspanne, Urteil und Kaufpreisofferte aus dem Quick-Check
 *
 * Marcel über den Makler-Hub, 04.12.2026: „Wäre super, wenn er das dann automatisch berechnen kann und vielleicht auch, wenn wir
 * verhandeln sollen, eine Kaufpreisofferte und allem auch vorschlägt.“
 *
 * RECHNET NICHTS NEU. Alle Zahlen kommen aus der Auswertung von js/qc-auswertung.js (quickcheck.js), also aus denselben Kernen
 * wie der Quick-Check der App:
 *   Urteil            QcAuswertung.urteil → QcHeuristik.empfehlung (verdict, ziel_kp)
 *   Zielkaufpreis 1   ziel_kp des Kerns (Rendite-Ziel, Cashflow null, Marktwert, auf volle 1.000 € abgerundet), dieselbe Zahl wie die
 *                     Karte, deren Grenze greift
 *   Zielkaufpreis 2   QcAuswertung.bewertung → zweiteStufe (QcHeuristik.zielKaufpreisZweistufig, zulässige Miete in 3 Jahren)
 *   Begründung        die Worte der Karte: greifende Grenze, rote Prüfsteine, Dagegen
 * Hier stehen nur Differenzen (Kaufpreis minus Zielkaufpreis) und die Worte des Schreibens.
 *
 * WANN EINE OFFERTE (Marcel: „wenn wir verhandeln sollen“):
 *   Zielkaufpreis unter dem Kaufpreis UND der Kern rät zu verhandeln: VERHANDELN, KRITISCH („hart verhandeln“), NICHT KAUFEN (Rendite
 *   unter dem Ziel der Lage, der Zielkaufpreis behebt genau das) oder PRUEFEN mit Nachlass (Finanzierung, „oder verhandle den Preis“).
 *   KEINE Offerte: Kaufpreis ≤ Zielkaufpreis („Preis passt“), KAUFEN (der Kern hält den Preis für gerechtfertigt), PASS („auch starkes
 *   Verhandeln rettet das nicht“, Rat: weitersuchen), Objekt im Bestand (E1, Marcel 04.12.2026: kein Kaufurteil, kein Zielkaufpreis),
 *   fehlende Pflichtangaben.
 *
 * DAS SCHREIBEN: Die App hat keinen festen Offerten-Baustein. Ihr Offertenschreiben (offerte_mail) schreibt die KI der Pilot-Analyse je
 * Objekt (openaiService.js, Kontingent, nur mit gespeichertem Objekt). Dieses hier ist ein fester Text ohne KI, nach den verbindlichen
 * OFFERTE-LEITLINIEN derselben Stelle: Brief mit Anrede, Absätzen und Grußformel, nie über dem Kaufpreis, nicht mit LTV oder anderen
 * Finanzierungskennzahlen argumentieren, keine Anbieter, Portale oder Datenquellen beim Namen. Dazu Kundentext-Regel: kein „–“, kein „;“.
 * ═══════════════════════════════════════════════════════════════════════════ */

const VERHANDELBAR = { VERHANDELN: true, KRITISCH: true, 'NICHT KAUFEN': true, PRUEFEN: true };
const ART_WORT = { ETW: 'die Eigentumswohnung', EFH: 'das Einfamilienhaus', ZFH: 'das Zweifamilienhaus', MFH: 'das Mehrfamilienhaus',
  DHH: 'die Doppelhaushälfte', RH: 'das Reihenhaus', Gewerbe: 'die Gewerbeeinheit', WGH: 'das Wohn- und Geschäftshaus' };
const ART_DATIV = { ETW: 'zur Eigentumswohnung', EFH: 'zum Einfamilienhaus', ZFH: 'zum Zweifamilienhaus', MFH: 'zum Mehrfamilienhaus',
  DHH: 'zur Doppelhaushälfte', RH: 'zum Reihenhaus', Gewerbe: 'zur Gewerbeeinheit', WGH: 'zum Wohn- und Geschäftshaus' };

const eur = (x) => Math.round(Number(x)).toLocaleString('de-DE') + ' Euro';
const pct1 = (x) => (Math.round(Number(x) * 10) / 10).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const pct2 = (x) => (Math.round(Number(x) * 100) / 100).toLocaleString('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
/** Kundentext: kein Gedankenstrich, kein Semikolon, Leerraum geordnet (Zeilenumbrüche bleiben). */
function sauber(t) {
  return String(t == null ? '' : t).replace(/\s*[–—]\s*/g, ', ').replace(/;/g, ',').replace(/[ \t]{2,}/g, ' ').replace(/ ,/g, ',').replace(/,\s*,/g, ',').trim();
}
/** Text aus den HTML-Stücken der Karte (wie quickcheck.text, ohne Links). */
function klar(h) {
  return sauber(String(h == null ? '' : h).replace(/<details[\s\S]*?<\/details>/g, '').replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' '));
}

/**
 * Aus der Auswertung von quickcheck.js. x = { kp, u (QcAuswertung.urteil), B (QcAuswertung.bewertung), kpi (sc.kpi), i (Eingaben im
 * Format des Quick-Checks), zielBmr, lk, zustand, sanierung, bestand?, mpi? ({ unten, mitte, oben }) }
 * → { urteil, zielkaufpreis, verhandlungsspanne, offerte, offerte_grund, preis_passt }
 */
function verhandlung(x) {
  const kp = Number(x.kp) || 0, u = x.u || {}, B = x.B || {}, k = x.kpi || {};
  const verdict = u.verdict || null;
  const urteil = { verdict: verdict, wort: klar(B.ueberschrift || u.ueberschrift || ''), begruendung: klar(B.rat || u.rat || ''),
    verhandeln: false, ampel: B.ton === 'bad' ? 'rot' : B.ton === 'warn' ? 'gelb' : 'gruen' };
  if (x.bestand) {
    return { urteil: Object.assign(urteil, { verdict: 'HALTEN', wort: 'Halten und optimieren', begruendung: 'Das Objekt ist bei dir im Bestand. Im Bestand gibt es keine Kaufempfehlung und keinen Zielkaufpreis.' }),
      zielkaufpreis: null, verhandlungsspanne: null, offerte: null, preis_passt: null,
      offerte_grund: 'Keine Offerte: das Objekt ist bei dir im Bestand (Entscheidung E1, kein Kaufurteil, kein Zielkaufpreis).' };
  }
  const z1roh = Number(u.ziel_kp);
  const z1 = Number.isFinite(z1roh) && z1roh > 0 ? Math.min(Math.round(z1roh), kp) : null;
  const karten = (B.ziel && B.ziel.karten) || [];
  const greift = (B.ziel && B.ziel.greift) || null;
  const karte = karten.find((c) => c.greift) || null;
  const zw = B.ziel && B.ziel.zweite ? B.ziel.zweite : null;
  const zielkaufpreis = z1 == null ? null : {
    stufe1: { betrag: z1, greift: greift, grenze: karte ? klar(karte.lbl) : null, text: karte ? klar(karte.unter) : (z1 >= kp ? 'kein Nachlass nötig' : null) },
    stufe2: zw ? { betrag: zw.betrag, titel: klar(zw.titel), text: klar(zw.unter) } : null,
    grenzen: karten.map((c) => ({ art: c.art, titel: klar(c.lbl), betrag: c.betrag, greift: !!c.greift })),
    hinweis: B.ziel ? klar(B.ziel.fuss) : null };
  const spanne = z1 == null || !(kp > 0) ? null : { eur: Math.max(0, kp - z1), pct: Math.round(Math.max(0, kp - z1) / kp * 1000) / 10 };
  const preisPasst = z1 != null && z1 >= kp;
  const erg = { urteil, zielkaufpreis, verhandlungsspanne: spanne, offerte: null, preis_passt: z1 == null ? null : preisPasst, offerte_grund: null };

  if (z1 == null) { erg.offerte_grund = 'Keine Offerte: der Kern hat keinen Zielkaufpreis geliefert.'; return erg; }
  if (preisPasst) { erg.offerte_grund = 'Preis passt: der Kaufpreis liegt nicht über dem Zielkaufpreis, eine Offerte unter dem Angebot ist nicht nötig.'; return erg; }
  if (verdict === 'KAUFEN') { erg.offerte_grund = 'Keine Offerte: der Quick-Check hält den Kauf zum Angebotspreis für gerechtfertigt.'; return erg; }
  if (verdict === 'PASS') {
    erg.offerte_grund = 'Keine Offerte: der Quick-Check rät ab („' + urteil.wort + '“), auch starkes Verhandeln rettet die Rechnung nicht. '
      + 'Erst um ' + eur(z1) + ' käme sie in Reichweite.';
    return erg;
  }
  if (!VERHANDELBAR[verdict]) { erg.offerte_grund = 'Keine Offerte: das Urteil des Quick-Checks legt keine Verhandlung nahe.'; return erg; }

  urteil.verhandeln = true;
  const begruendung = [];
  if (karte) begruendung.push(klar(karte.lbl) + ': ' + eur(karte.betrag) + ' (' + klar(karte.unter) + ')');
  (B.pruefsteine || []).filter((p) => p.ton === 'bad').forEach((p) => begruendung.push(klar(p.titel) + ': ' + klar(p.wert) + (p.unter ? ' (' + klar(p.unter) + ')' : '')));
  (B.dagegen || []).forEach((t) => begruendung.push(klar(t)));
  if (zw && zw.betrag > z1) begruendung.push('Mit der zulässigen Miete in drei Jahren trägt das Objekt bis ' + eur(zw.betrag) + ' (' + klar(zw.unter) + ')');
  const begr = begruendung.filter((t, n) => t && begruendung.indexOf(t) === n).slice(0, 6);

  if (x.mieteAngenommen) begr.unshift(x.mieteAngenommen.text);
  const brief = schreiben({ kp, preis: z1, greift, kpi: k, i: x.i || {}, zielBmr: x.zielBmr, zustand: x.zustand, sanierung: x.sanierung, mpi: x.mpi, mieteAngenommen: !!x.mieteAngenommen });
  erg.offerte = { preis: z1, nachlass_eur: spanne.eur, nachlass_pct: spanne.pct,
    spanne_von_bis: zw && zw.betrag > z1 ? { von: z1, bis: Math.min(zw.betrag, kp), hinweis: 'von: Zielkaufpreis heute, bis: Rendite-Ziel mit der zulässigen Miete in drei Jahren (höchstens Kaufpreis)' } : undefined,
    begruendung: begr, miete_angenommen: x.mieteAngenommen ? true : undefined, betreff: brief.betreff, text: brief.text, platzhalter: ['[Ihr Name]'], unverbindlich: true,
    quelle_text: 'fester Baustein ohne KI (DealPilot v6130), Zahlen aus dem Quick-Check' };
  if (!erg.offerte.spanne_von_bis) delete erg.offerte.spanne_von_bis;
  if (!erg.offerte.miete_angenommen) delete erg.offerte.miete_angenommen;
  return erg;
}

/** Das Offertenschreiben an den anbietenden Makler. Nur Argumente, die nach außen gehören (keine LTV, keine Datenquelle). */
function schreiben(o) {
  const i = o.i || {}, k = o.kpi || {};
  const art = ART_WORT[i.objektart] || 'das Objekt', artD = ART_DATIV[i.objektart] || 'zum Objekt';
  const adr = [[i.str, i.hnr].filter(Boolean).join(' '), [i.plz, i.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const betreff = 'Kaufpreisangebot ' + artD + (adr ? ' ' + adr : '');
  const gruende = [];
  const bmr = Number(k.bmr), ziel = o.zielBmr != null && o.zielBmr !== '' ? Number(o.zielBmr) : 6;
  const nkmJ = Number(String(i.nkm || '').replace(/\./g, '').replace(',', '.')) * 12;
  /* v6170 · Marcel 04.12.2026: eine angenommene Miete (Exposé ohne Kaltmiete) ist nur intern. Das Schreiben an den Makler
     argumentiert dann nicht mit der Miete (weder Rendite noch Cashflow), die Annahme steht nur in der Begründung für den Nutzer. */
  if (!o.mieteAngenommen && Number.isFinite(bmr) && bmr > 0 && bmr < ziel) {
    gruende.push('Bei ' + (nkmJ > 0 ? 'einer Jahresnettokaltmiete von ' + eur(nkmJ) : 'der angegebenen Miete') + ' ergibt der aufgerufene Preis eine Bruttomietrendite von '
      + pct2(bmr) + ' Prozent. Für eine Kapitalanlage an diesem Standort lege ich mindestens ' + pct2(ziel) + ' Prozent zugrunde.');
  }
  if (!o.mieteAngenommen && (o.greift === 'cashflow' || Number(k.cfMon) < 0)) gruende.push('Zum aufgerufenen Preis decken die Mieteinnahmen die laufenden Kosten und die Finanzierung nicht.');
  if (o.greift === 'markt' || (o.mpi && o.mpi.mitte > 0 && o.kp > o.mpi.mitte)) gruende.push('Der aufgerufene Preis liegt über dem aktuellen Marktniveau vergleichbarer Objekte.');
  if (o.zustand === 'stark_sanierungsbeduerftig') gruende.push('Hinzu kommt der Instandsetzungsbedarf des Gebäudes.');
  if (Number(o.sanierung) > 0) gruende.push('Für die anstehenden Arbeiten rechne ich mit rund ' + eur(o.sanierung) + '.');
  if (!gruende.length) gruende.push(o.mieteAngenommen ? 'Mein Angebot ergibt sich aus meiner Kalkulation für das Objekt.' : 'Mein Angebot ergibt sich aus der Ertragsrechnung mit den Angaben des Exposés.');
  const text = [
    'Sehr geehrte Damen und Herren,',
    'vielen Dank für die Zusendung des Exposés ' + artD + (adr ? ' ' + adr : '') + '. Ich habe das Angebot geprüft und bin am Erwerb interessiert.',
    'Auf Grundlage der vorliegenden Angaben biete ich für ' + art + ' einen Kaufpreis von ' + eur(o.preis) + '. Der aufgerufene Preis liegt bei ' + eur(o.kp) + '.',
    gruende.join(' '),
    'Das Angebot ist unverbindlich und steht unter dem Vorbehalt einer Besichtigung, der Prüfung der Unterlagen und der Finanzierungszusage.',
    'Über eine Rückmeldung und einen Termin zur Besichtigung freue ich mich.',
    'Mit freundlichen Grüßen\n[Ihr Name]'
  ].map(sauber).join('\n\n');
  return { betreff: sauber(betreff), text: text };
}

/** Ein Satz für so_sagen: „Score 41, Solide. Zielkaufpreis 228.000 Euro, also 17.000 Euro unter dem Angebot. Ich schlage eine Offerte über 228.000 Euro vor.“ */
function satz(v, score, stufe) {
  if (!v) return null;
  const t = [];
  if (score != null) t.push('Score ' + Math.round(score) + (stufe ? ', ' + stufe : '') + '.');
  if (v.urteil && v.urteil.verdict === 'HALTEN') { t.push('Das Objekt ist bei dir im Bestand, keine Offerte.'); return t.join(' '); }
  const z = v.zielkaufpreis && v.zielkaufpreis.stufe1;
  if (z && v.verhandlungsspanne && v.verhandlungsspanne.eur > 0) t.push('Zielkaufpreis ' + eur(z.betrag) + ', also ' + eur(v.verhandlungsspanne.eur) + ' unter dem Angebot.');
  else if (z) t.push('Der Preis passt, Zielkaufpreis erreicht.');
  if (v.offerte) t.push('Ich schlage eine Offerte über ' + eur(v.offerte.preis) + ' vor.');
  else if (v.urteil && v.urteil.verdict === 'PASS') t.push('Der Quick-Check rät ab, keine Offerte.');
  return t.join(' ');
}

module.exports = { verhandlung, schreiben, satz, sauber, VERHANDELBAR };

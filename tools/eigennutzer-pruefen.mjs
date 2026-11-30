#!/usr/bin/env node
/* tools/eigennutzer-pruefen.mjs · v5130 · Prüfer des Eigennutzer-Kerns (frontend/js/eigennutzer-kern.js)
   Lädt die ECHTE Datei (und gnotkg.js, score-tiers.js wie im Browser) und rechnet Beispielfälle.
   Prüft: Gewichte 35/35/30, Leistbarkeit NICHT im Haus-Score, ersparte Miete = Mittelwert (+Hauszuschlag nur bei Häusern),
   MFH abgewiesen mit Hinweis, ETW-WEG-Teil drückt Zustand und steht im Kurzurteil, Nebenkosten über GNotKG,
   Kaufen-gegen-Mieten-Jahr plausibel, keine Gedankenstriche/Semikolons im Kundentext, Spiegel im Backend gleich.
   RC=0 sauber. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const W = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ctx = { console, Math, Number, String, Array, Object, Date, isFinite, JSON };
ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['score-tiers.js', 'gnotkg.js', 'eigennutzer-kern.js']) {
  vm.runInContext(fs.readFileSync(path.join(W, 'frontend', 'js', f), 'utf8'), ctx, { filename: f });
}
const K = ctx.DpEigennutzerKern;
let rot = 0, gruen = 0;
function ok(bed, text) { if (bed) gruen++; else { rot++; console.log('ROT  ' + text); } }
const nah = (a, b, tol) => Math.abs(a - b) <= tol;

/* 1 · Gewichte */
ok(K.GEWICHT.preis === 0.35 && K.GEWICHT.zustand === 0.35 && K.GEWICHT.lage === 0.30, 'Gewichte Preis 35 / Zustand 35 / Lage 30');

/* 2 · EFH Bielefeld wie im Muster */
const efh = K.kern({ kaufpreis: 310000, wfl: 130, baujahr: 1998, objektart: 'efh', ek: 100000, netto: 5200, zins_pct: 4.09,
  grest_pct: 6.5, vergleichsmiete_qm: 7.30, hauszuschlag_pct: 15, lage_score: 57 });
ok(efh.ok, 'EFH rechnet');
const erw = Math.round((efh.haus.gruppen.preis.score * 0.35 + efh.haus.gruppen.zustand.score * 0.35 + 57 * 0.30));
ok(efh.haus.score === erw, 'Haus-Score = 35/35/30 (' + efh.haus.score + ' gegen ' + erw + ')');
ok(nah(efh.miete.qm, 7.30 * 1.15, 0.01), 'ersparte Miete = Mittelwert × Hauszuschlag');
ok(efh.miete.basis === 'Mittelwert der Vergleichsmiete', 'Basis Mittelwert benannt');
ok(efh.leistbarkeit.ampel === 'gruen' || efh.leistbarkeit.ampel === 'gelb', 'Leistbarkeit als Ampel (' + efh.leistbarkeit.ampel + ', ' + efh.leistbarkeit.quote + ' %)');
ok(efh.nebenkosten.gnotkg === true && efh.nebenkosten.grest === 20150, 'Nebenkosten mit GNotKG, GrESt 6,5 % = 20.150 €');
ok(efh.nebenkosten.pct > 10 && efh.nebenkosten.pct < 13, 'Nebenkosten 10 bis 13 % (' + efh.nebenkosten.pct + ' %)');
ok(efh.kaufen_mieten.reihe.length === 21 && efh.kaufen_mieten.jahr >= 5 && efh.kaufen_mieten.jahr <= 20, 'Kaufen gegen Mieten Jahr ' + efh.kaufen_mieten.jahr);

/* 3 · Leistbarkeit beeinflusst den Haus-Score NICHT */
const ohneNetto = K.kern({ kaufpreis: 310000, wfl: 130, baujahr: 1998, objektart: 'efh', ek: 100000, zins_pct: 4.09, grest_pct: 6.5, vergleichsmiete_qm: 7.30, hauszuschlag_pct: 15, lage_score: 57 });
const armNetto = K.kern({ kaufpreis: 310000, wfl: 130, baujahr: 1998, objektart: 'efh', ek: 100000, netto: 2000, zins_pct: 4.09, grest_pct: 6.5, vergleichsmiete_qm: 7.30, hauszuschlag_pct: 15, lage_score: 57 });
ok(ohneNetto.haus.score === efh.haus.score && armNetto.haus.score === efh.haus.score, 'Haus-Score unabhängig vom Einkommen');
ok(ohneNetto.leistbarkeit.ampel === null && armNetto.leistbarkeit.ampel === 'rot', 'Ampel null ohne Einkommen, rot bei 2.000 € netto');

/* pp6 · Nebenkosten einzeln: Posten als „davon“-Zeilen mit Herkunft, Summe der Posten = übrige Nebenkosten,
   Unterlagen ersetzen die Posten. Muster-Posten erfunden, nicht aus einer Gemeinde. */
const POSTEN = [{ id: 'grundsteuer', name: 'Grundsteuer', qm: 0.17, herkunft: 'gemeinde' }, { id: 'wasser', name: 'Wasser und Abwasser', qm: 0.31, herkunft: 'gemeinde' },
  { id: 'muell', name: 'Müllabfuhr', qm: 0.16, herkunft: 'bund' }, { id: 'versicherung', name: 'Gebäudeversicherung', qm: 0.31, herkunft: 'land' }];
const mitP = K.kern({ kaufpreis: 310000, wfl: 140, baujahr: 1998, objektart: 'efh', ek: 100000, netto: 5200, zins_pct: 4.09, grest_pct: 6.5, vergleichsmiete_qm: 7.30,
  nebenkosten_qm: { wert: 0.95, herkunft: 'teils ortsgenau', posten: POSTEN } });
const AUp = mitP.leistbarkeit.aufstellung, teile = AUp.filter((x) => x.teil), ue = AUp.find((x) => x.k === 'uebrige');
ok(teile.length === 4 && teile.every((x) => /^davon /.test(x.l) && x.herkunft), 'Posten einzeln als davon-Zeilen mit Herkunft (' + teile.length + ')');
ok(teile.map((x) => x.herkunft).join() === 'je Gemeinde,je Gemeinde,Bundesschnitt,Landesmittel', 'Herkunft je Gemeinde / Bundesschnitt / Landesmittel');
ok(ue.eur === teile.reduce((s, x) => s + x.eur, 0), 'Übrige Nebenkosten = Summe der Posten (' + ue.eur + ' €)');
ok(AUp[AUp.length - 1].summe && AUp.filter((x) => !x.teil && !x.summe).reduce((s, x) => s + x.eur, 0) - AUp[AUp.length - 1].eur <= 2, 'Summe im Monat ohne doppelte Posten');
const mitU = K.kern({ kaufpreis: 310000, wfl: 140, baujahr: 1998, objektart: 'efh', ek: 100000, netto: 5200, zins_pct: 4.09, grest_pct: 6.5, vergleichsmiete_qm: 7.30,
  nebenkosten_qm: { wert: 0.95, posten: POSTEN }, betriebskosten_monat: 210 });
ok(!mitU.leistbarkeit.aufstellung.some((x) => x.teil), 'Unterlagen ersetzen die Posten');
const ohneP = K.kern({ kaufpreis: 310000, wfl: 140, baujahr: 1998, objektart: 'efh', ek: 100000, zins_pct: 4.09, grest_pct: 6.5, vergleichsmiete_qm: 7.30 });
ok(!ohneP.leistbarkeit.aufstellung.some((x) => x.teil), 'Pauschale ohne Posten');

/* pp6 · Zustand als Stufe (Anlage 2), Tilgung und Zinsbindung */
const zB = (st) => K.kern({ kaufpreis: 310000, wfl: 140, baujahr: 1975, objektart: 'efh', ek: 100000, zins_pct: 4, grest_pct: 6.5, vergleichsmiete_qm: 7.3, zustand: st ? { stufe: st } : undefined });
const z0 = zB(null), zU = zB('unsaniert'), zK = zB('kernsaniert'), zT = zB('teilweise');
ok(zK.haus.gruppen.zustand.score > z0.haus.gruppen.zustand.score && zU.haus.gruppen.zustand.score < z0.haus.gruppen.zustand.score, 'Zustand: kernsaniert hebt, unsaniert senkt (' + zU.haus.gruppen.zustand.score + ' / ' + z0.haus.gruppen.zustand.score + ' / ' + zK.haus.gruppen.zustand.score + ')');
ok(zK.haus.gruppen.zustand.mod_punkte === 19 && zT.haus.gruppen.zustand.mod_punkte === 8 && zU.haus.gruppen.zustand.mod_punkte === 0, 'Punkte nach Anlage 2: 0 / 8 / 19');
ok(zK.haus.gruppen.zustand.hinweise.some((t) => /Anlage 2/.test(t)), 'Hinweis nennt Anlage 2');
/* v5270f4 · genaue Modernisierungspunkte bestimmen den Zustand-Score (Marcel 30.11.2026), Grad nach Anlage 2 */
const zP = (st, mp) => K.kern({ kaufpreis: 310000, wfl: 140, baujahr: 1975, objektart: 'efh', ek: 100000, zins_pct: 4, grest_pct: 6.5, vergleichsmiete_qm: 7.3, zustand: { stufe: st, mod_punkte: mp } }).haus.gruppen.zustand;
const zp = [[null, 0], ['unsaniert', 1], ['unsaniert', 4], ['teilweise', 6], ['teilweise', 10], ['ueberwiegend', 12], ['kernsaniert', 19]].map((a) => zP(a[0], a[1]).score);
ok(zp.every((x, i) => i === 0 || x >= zp[i - 1]) && zp[2] > zp[1] && zp[4] > zp[3], 'Zustand steigt mit den Punkten (' + zp.join(' / ') + ')');
ok(zP('unsaniert', 4).score === zP('unsaniert', null).score + 8 && zP('unsaniert', 4).grad === 'kleine Modernisierungen im Rahmen der Instandhaltung', '4 Punkte zählen nicht mehr wie unsaniert (kein Abzug, Grad kleine Modernisierungen)');
ok(zP('teilweise', 10).score === 65 && zP('teilweise', null).score === 60, 'eigene Punkte statt Bandmitte: 10 Punkte 65, Stufe allein 60');
ok(zP(null, 12).score === zP('ueberwiegend', 12).score, 'Punkte ohne Stufe rechnen gleich');
const t3 = K.kern({ kaufpreis: 310000, wfl: 140, baujahr: 1998, objektart: 'efh', ek: 100000, zins_pct: 4, tilgung_pct: 3, bindung_jahre: 15, zins_herkunft: 'tagesaktuell', grest_pct: 6.5, vergleichsmiete_qm: 7.3 });
const t2 = K.kern({ kaufpreis: 310000, wfl: 140, baujahr: 1998, objektart: 'efh', ek: 100000, zins_pct: 4, grest_pct: 6.5, vergleichsmiete_qm: 7.3 });
ok(t3.finanzierung.tilgung_pct === 3 && t2.finanzierung.tilgung_pct === 2 && Math.abs(t3.finanzierung.rate - t2.finanzierung.rate - t2.finanzierung.darlehen * 0.01 / 12) <= 1, 'Tilgung 3 % hebt die Rate um 1 % des Darlehens im Jahr');
ok(t3.finanzierung.bindung_jahre === 15 && t3.finanzierung.zins_herkunft === 'tagesaktuell' && t2.finanzierung.bindung_jahre === 10, 'Zinsbindung und Herkunft im Ergebnis');
const dz = { zinsFn: (ltv, b) => ({ 10: 4.11, 15: 4.31, 20: 4.41 })[b || 10], zinsLive: true, mieteQm: 7.3 };
const rd15 = K.rechneDemo({ kp: 310000, wfl: 140, bj: 1998, ek: 100000, objektart: 'efh', bindung: 15 }, dz), rdE = K.rechneDemo({ kp: 310000, wfl: 140, bj: 1998, ek: 100000, objektart: 'efh', zins_eigen: 3.5 }, dz);
ok(rd15.zins === 4.31 && rd15.kern.finanzierung.zins_herkunft === 'tagesaktuell' && rdE.zins === 3.5 && rdE.kern.finanzierung.zins_herkunft === 'deine Angabe', 'Zins zur Bindung, eigener Zins schlägt den Live-Zins');

/* 4 · MFH abgewiesen */
const mfh = K.kern({ kaufpreis: 600000, wfl: 400, baujahr: 1970, objektart: 'mfh' });
ok(mfh.ok === false && mfh.grund === 'mfh' && /Vermieten/.test(mfh.hinweis), 'MFH mit Hinweis Modus Vermieten');

/* 5 · ETW: kein Hauszuschlag, WEG-Teil */
const etwOhne = K.kern({ kaufpreis: 220000, wfl: 75, baujahr: 1975, objektart: 'etw', ek: 50000, zins_pct: 4.0, grest_pct: 6.5, vergleichsmiete_qm: 8.5, hauszuschlag_pct: 15, lage_score: 60 });
const etwMit = K.kern({ kaufpreis: 220000, wfl: 75, baujahr: 1975, objektart: 'etw', ek: 50000, zins_pct: 4.0, grest_pct: 6.5, vergleichsmiete_qm: 8.5, lage_score: 60,
  weg: { sonderumlage_eur: 12000, ruecklage_eur_qm: 6, sanierung_beschlossen: 'Dach 2026' } });
ok(etwOhne.miete.hauszuschlag_pct === 0 && nah(etwOhne.miete.qm, 8.5, 0.001), 'ETW ohne Hauszuschlag');
ok(etwMit.haus.gruppen.zustand.score < etwOhne.haus.gruppen.zustand.score, 'WEG-Befunde drücken den Zustand');
ok(etwMit.urteil.some((s) => /Sonderumlage/.test(s)) && etwMit.urteil.some((s) => /Rücklage/.test(s)), 'WEG-Teil im Kurzurteil');

/* 6 · Wert vorhanden: Preis aus Wert und Faktor */
const mitWert = K.kern({ kaufpreis: 310000, wfl: 130, baujahr: 1998, objektart: 'efh', ek: 100000, zins_pct: 4.09, grest_pct: 6.5, vergleichsmiete_qm: 7.30, hauszuschlag_pct: 15, lage_score: 57, wert: { betrag: 340000 } });
ok(mitWert.haus.gruppen.preis.wert_score != null && mitWert.haus.gruppen.preis.abweichung_pct < 0, 'Preis unter Wert erkannt');
ok(mitWert.haus.gruppen.preis.score > efh.haus.gruppen.preis.score, 'Preis unter Wert verbessert den Preis-Score');

/* 7 · Ohne Lage: Gewichte neu verteilt */
const ohneLage = K.kern({ kaufpreis: 310000, wfl: 130, baujahr: 1998, objektart: 'efh', ek: 100000, zins_pct: 4.09, grest_pct: 6.5, vergleichsmiete_qm: 7.30, hauszuschlag_pct: 15 });
const g = ohneLage.haus.gruppen; ok(ohneLage.haus.score === Math.round((g.preis.score + g.zustand.score) / 2), 'ohne Lage: Preis und Zustand je zur Hälfte');

/* 8 · Demo-Adapter liefert die alte Form */
const demo = K.rechne({ kp: 310000, wfl: 130, bj: 1998, ek: 100000, netto: 5200 }, { zinsFn: () => 4.09, mieteQm: 7.30, makro: 51, leer: 'gut', bev: 0.13, gebiet: 'Bielefeld', quelle: 'Test' });
ok(demo.ok && demo.gruppen.length === 4 && demo.reihe.length === 21 && demo.reihe[20].kauf != null && typeof demo.gesamt === 'number', 'Demo-Adapter alte Form');

/* 9 · Kundentext ohne Gedankenstrich und Semikolon */
const texte = [].concat(efh.urteil, etwMit.urteil, ohneNetto.urteil, demo.gruppen.map((x) => x.t), [mfh.hinweis]);
ok(texte.every((t) => !/[–—;]/.test(t)), 'Kundentext ohne – — ;');

/* 11 · v5130j · Betriebskosten in der Leistbarkeit (Marcel 26.11.2026) */
{
  const basisE = { kaufpreis: 310000, wfl: 130, baujahr: 1998, objektart: 'efh', ek: 100000, netto: 5200, zins_pct: 4.09, grest_pct: 6.5, vergleichsmiete_qm: 7.30, hauszuschlag_pct: 15, lage_score: 57 };
  const mitAusweis = K.kern(Object.assign({}, basisE, { zustand: { endenergie_kwh: 120, energietraeger: 'Erdgas' } }));
  const L = mitAusweis.leistbarkeit, A = L.aufstellung;
  const z = (k) => A.find((x) => x.k === k).eur;
  ok(z('heizung') === Math.round(120 * 130 * 12.2 / 100 / 12), 'Heizung aus Ausweis: 120 kWh × 130 m² × 12,2 ct / 12 = ' + z('heizung') + ' €');
  ok(z('uebrige') === 260, 'übrige Nebenkosten Pauschale 2,00 €/m² × 130 = 260 €');
  ok(Math.abs(z('summe') - (z('rate') + z('eigentuemer') + z('heizung') + z('uebrige'))) <= 2, 'Summe = Rate + Eigentümer + Heizung + übrige');
  ok(Math.abs(L.quote - L.wohnkosten / 5200 * 100) < 0.05, 'Quote = Summe / Netto');
  ok(L.grenzen.gruen === 40 && L.grenzen.gelb === 50, 'Ampelgrenzen 40 / 50 %');
  const oel = K.kern(Object.assign({}, basisE, { zustand: { endenergie_kwh: 120, energietraeger: 'Heizöl' } }));
  ok(oel.leistbarkeit.aufstellung.find((x) => x.k === 'heizung').eur > z('heizung'), 'Heizöl teurer als Gas bei gleicher Endenergie');
  const klasse = K.kern(Object.assign({}, basisE, { zustand: { energieklasse: 'C' } }));
  ok(klasse.leistbarkeit.heizung.kwh_qm === 87 && /Energieklasse C/.test(klasse.leistbarkeit.heizung.herkunft), 'ohne Ausweiswert: Mitte der Klasse C (87 kWh)');
  const bj = K.kern(Object.assign({}, basisE));
  ok(bj.leistbarkeit.heizung.kwh_qm === 110 && /Baujahr/.test(bj.leistbarkeit.heizung.herkunft), 'ohne Klasse: Annahme nach Baujahr 1998 (110 kWh)');
  const expose = K.kern(Object.assign({}, basisE, { betriebskosten_monat: 210, heizkosten_monat: 150 }));
  ok(expose.leistbarkeit.aufstellung.find((x) => x.k === 'uebrige').eur === 210 && expose.leistbarkeit.aufstellung.find((x) => x.k === 'heizung').eur === 150, 'Werte aus den Unterlagen haben Vorrang');
  const etwHg = K.kern({ kaufpreis: 220000, wfl: 75, baujahr: 1975, objektart: 'etw', ek: 50000, netto: 3800, zins_pct: 4.0, grest_pct: 6.5, vergleichsmiete_qm: 8.5, lage_score: 60, weg: { hausgeld_umlagefaehig: 230, hausgeld_nicht_umlagefaehig: 90 } });
  const ea = etwHg.leistbarkeit.aufstellung;
  ok(ea.find((x) => x.k === 'uebrige').eur === 230 && ea.find((x) => x.k === 'heizung').eur === 0 && ea.find((x) => x.k === 'eigentuemer').eur === 90, 'ETW: umlagefähiges Hausgeld statt Pauschale, Heizung darin enthalten');
  const etwGasEtage = K.kern({ kaufpreis: 220000, wfl: 75, baujahr: 1975, objektart: 'etw', ek: 50000, netto: 3800, zins_pct: 4.0, vergleichsmiete_qm: 8.5, weg: { hausgeld_umlagefaehig: 160, heizung_im_hausgeld: false } });
  ok(etwGasEtage.leistbarkeit.aufstellung.find((x) => x.k === 'heizung').eur > 0, 'ETW mit Etagenheizung: Heizung extra');
  /* Kaufen oder mieten bleibt unverändert: Betriebskosten heben sich auf */
  const ohneBK = K.kern(Object.assign({}, basisE, { betriebskosten_monat: 0, heizkosten_monat: 0 }));
  ok(JSON.stringify(ohneBK.kaufen_mieten.reihe) === JSON.stringify(mitAusweis.kaufen_mieten.reihe), 'Kaufen oder mieten unabhängig von den Betriebskosten');
  ok(ohneBK.haus.score === mitAusweis.haus.score, 'Haus-Score unabhängig von den Betriebskosten');
  ok(ohneBK.leistbarkeit.quote < mitAusweis.leistbarkeit.quote, 'Betriebskosten erhöhen die Belastung');
  ok(A.every((x) => !/[–—;]/.test(x.l + (x.herkunft || ''))), 'Aufstellung ohne – — ;');
  const ort = K.kern(Object.assign({}, basisE, { nebenkosten_qm: { wert: 2.4, herkunft: 'Betriebskosten am Ort' } }));
  const oU = ort.leistbarkeit.aufstellung.find((x) => x.k === 'uebrige');
  ok(oU.eur === Math.round(2.4 * 130) && /Betriebskosten am Ort/.test(oU.herkunft), 'Schnittstelle: ortsgenauer Wert ersetzt die Pauschale, mit Herkunft');
  const ortUnt = K.kern(Object.assign({}, basisE, { nebenkosten_qm: 2.4, betriebskosten_monat: 199 }));
  ok(ortUnt.leistbarkeit.aufstellung.find((x) => x.k === 'uebrige').eur === 199, 'Unterlagen schlagen den ortsgenauen Wert');
}

/* 12 · nn6 · ortsgenaue Nebenkosten (e.nebenkosten_qm) vor der Pauschale, Unterlagen vor beidem */
{
  const b = { kaufpreis: 310000, wfl: 130, baujahr: 1998, objektart: 'efh', ek: 100000, netto: 5200, zins_pct: 4.09, vergleichsmiete_qm: 7.3, lage_score: 57 };
  const u = (r) => r.leistbarkeit.aufstellung.find((x) => x.k === 'uebrige');
  const ort = K.kern(Object.assign({}, b, { nebenkosten_qm: { wert: 1.09, herkunft: 'Grundsteuer der Gemeinde, übrige Posten Durchschnitt' } }));
  ok(u(ort).eur === Math.round(1.09 * 130) && /Grundsteuer der Gemeinde/.test(u(ort).herkunft || ''), 'nn6: ortsgenaue Nebenkosten 1,09 €/m² statt Pauschale');
  const ohne = K.kern(Object.assign({}, b, { nebenkosten_qm: null }));
  ok(u(ohne).eur === 260, 'nn6: ohne Ortswert Rückfall Pauschale 2,00 €/m²');
  const unterl = K.kern(Object.assign({}, b, { nebenkosten_qm: { wert: 1.09 }, betriebskosten_monat: 199 }));
  ok(u(unterl).eur === 199, 'nn6: Unterlagen vor Ortswert');
  const demoNk = K.rechne({ kp: 310000, wfl: 130, bj: 1998, ek: 100000, netto: 5200, objektart: 'efh' }, { zinsFn: () => 4.09, mieteQm: 7.3, makro: 60, leer: 'gut', nebenkosten: { qm: 1.09, ortsgenau: ['grundsteuer'] } });
  ok(demoNk.ok, 'nn6: Demo-Adapter nimmt d.nebenkosten an');
}
/* 13 · v5420h4 · Darlehen im Bestand: DpDarlehenWeitere.verlauf (Bindung, Anschluss mit gleicher Rate) und die Seite
   „Deine Darlehen“ im Haus-Bericht. Prüfmaß: zwei Darlehen aus Bankunterlagen vom 30.11.2026 (Rate, Restschuld heute,
   Restschuld am Ende der Zinsbindung, schuldenfrei bei gleichem Zins). */
{
  const cx = { console, Math, Number, String, Array, Object, Date, isFinite, JSON, location: { hostname: 'x', origin: 'http://x' },
    fetch: () => Promise.reject(new Error('kein Netz')), FileReader: function () {},
    /* h7 · besichtigung.js hängt beim Laden einen change-Lauscher an document */
    document: { addEventListener() {}, getElementById() { return null; }, querySelector() { return null; }, querySelectorAll() { return []; }, createElement() { return { style: {}, appendChild() {} }; }, head: { appendChild() {} }, body: { appendChild() {} }, readyState: 'complete' } };
  cx.globalThis = cx; cx.window = cx; vm.createContext(cx);
  for (const f of ['score-tiers.js', 'gnotkg.js', 'eigennutzer-kern.js', 'darlehen-weitere.js', 'besichtigung.js', 'haus-check-pdf.js', 'haus-check-ablauf.js']) {
    vm.runInContext(fs.readFileSync(path.join(W, 'frontend', 'js', f), 'utf8'), cx, { filename: f });
  }
  const DW = cx.DpDarlehenWeitere, heute = { y: 2026, m: 11 };
  /* Bank: Rate 435,48 €, Restschuld 52.376,24 € (11/2026, vor der Rate), schuldenfrei bei 1,30 % 07/2037 (eigene Rechnung, Bank 08/2036 mit Sondertilgung) */
  const a1 = DW.verlauf({ bez: 'Darlehen I', betrag: 56141.16, zins: 1.30, tilg: 8.0083, bindj: 2, start: { y: 2026, m: 1 }, st_pct: 5 }, { heute, marktzins: 3.95 });
  ok(nah(a1.rate, 435.48, 0.01) && nah(a1.rs_heute, 52376.24, 0.05), 'h4: Darlehen I Rate 435,48 € und Restschuld heute 52.376,24 € (' + a1.rs_heute.toFixed(2) + ')');
  ok(a1.bindung_bis.y === 2027 && a1.bindung_bis.m === 12 && a1.anschluss_ab.y === 2028 && a1.anschluss_ab.m === 1, 'h4: Zinsbindung bis 12/2027, Anschluss ab 01/2028');
  ok(a1.anschluss && a1.anschluss.herkunft === 'annahme' && a1.anschluss.zins === 3.95 && nah(a1.anschluss.rate, a1.rate, 1e-9), 'h4: Anschluss ohne eingetragenen Zins = Bauzins heute als Annahme, gleiche Rate');
  ok(nah(a1.anschluss.tilg, a1.rate * 12 / a1.rs_bindung * 100 - 3.95, 1e-9), 'h4: Tilgung im Anschluss aus gleicher Rate');
  const a2 = DW.verlauf({ bez: 'Darlehen II', betrag: 33959.82, zins: 1.65, tilg: 7.0091, bindj: 2, start: { y: 2026, m: 10 }, anschl_zins: 1.65 }, { heute, marktzins: 3.95 });
  ok(nah(a2.rs_heute, 33761.46, 0.05) && nah(a2.rs_bindung, 29123.27, 0.10), 'h4: Darlehen II heute 33.761,46 €, Ende Bindung 29.123,27 € wie die Bank (' + a2.rs_bindung.toFixed(2) + ')');
  ok(a2.anschluss.herkunft === 'eingetragen' && a2.anschluss.zins === 1.65, 'h4: eingetragener Anschlusszins geht vor dem Bauzins');
  ok(a2.schuldenfrei && a2.schuldenfrei.y === 2039 && a2.schuldenfrei.m === 7, 'h4: Darlehen II schuldenfrei 07/2039 wie die Bank (' + JSON.stringify(a2.schuldenfrei) + ')');
  const mp = DW.monatsplan({ betrag: 56141.16, zins: 1.30, tilg: 8.0083 }, 10);
  ok(nah(mp[9].rs, a1.rs_heute, 1e-6), 'h4: verlauf und monatsplan rechnen dieselbe Schleife');
  ok(a1.reihe.length && a1.reihe[a1.reihe.length - 1].rs === 0 && a1.reihe[0].y === 2026, 'h4: Jahresreihe bis zur Restschuld 0');
  const nie = DW.verlauf({ betrag: 100000, zins: 2, tilg: 1, bindj: 10, start: { y: 2020, m: 1 } }, { heute, marktzins: 12 });
  ok(nie.anschluss && nie.anschluss.deckt === false && nie.schuldenfrei === null, 'h4: Rate deckt den Anschlusszins nicht, kein Schuldenfrei-Datum');
  ok(DW.verlauf({ betrag: 1000, zins: 1, tilg: 2 }, {}) === null, 'h4: ohne Auszahlungsmonat kein Verlauf');
  const e = { kp: 220000, wfl: 140, bj: 2007, plz: '32278', objektart: 'efh', ek: 10000, zins_eigen: 1.46, tilgung: 3.5, bindung: 10 };
  const d = { zinsFn: () => 3.6, mieteQm: 7.5, makro: 55, leer: 'gut', bev: 0.1, gebiet: 'Test' };
  const mit = await cx.DpHausCheckAblauf.html({ e: Object.assign({}, e, { darlehen: { liste: [a1, a2], heute_jahr: 2026, stand: '11/2026' } }), d, bericht: {}, adresse: 'Musterweg 1' });
  const ohne = await cx.DpHausCheckAblauf.html({ e, d, bericht: {}, adresse: 'Musterweg 1' });
  const kap = mit.html.slice(mit.html.indexOf('· Deine Darlehen'), mit.html.indexOf('Maßgeblich sind die Unterlagen deiner Bank'));
  ok(/Deine Darlehen/.test(mit.html) && !/Deine Darlehen/.test(ohne.html), 'h4: Seite „Deine Darlehen“ nur mit Darlehen aus der App, Haus-Check der Landing ohne');
  ok(/Heute noch 86\.138 € offen/.test(kap) && /680,53 €/.test(kap) && /<svg class="chart"/.test(kap), 'h4: Summe heute, Gesamtrate und Diagramm Restschuldverlauf');
  ok(/Annahme/.test(kap) && /trägst du Zins und Rate am Darlehen/.test(kap), 'h4: Anschluss als Annahme, mit Weg zum echten Anschluss');
  const txt = kap.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ');
  ok(!/[–—;]/.test(txt) && !/\b(ING|Sparkasse|Volksbank|garantiert|sicher)\b/i.test(txt), 'h4: Kundentext ohne Gedankenstrich, Semikolon, Banknamen und Garantie');

  /* 14 · v5440h5 · Stand laut Bank: ursprünglicher Betrag und Auszahlung bleiben, gerechnet ab der Restschuld laut Bank.
     Prüfmaß wie oben: Bankunterlagen vom 30.11.2026 (Restschuld vor der Rate 11/2026, Rate, Zinsbindung bis). */
  const b1 = DW.verlauf({ bez: 'Darlehen I', betrag: 98600, zins: 1.30, tilg: 4, bindj: 10, start: { y: 2017, m: 10 }, st_pct: 5,
    bank: { rs: 52376.24, am: { y: 2026, m: 11 }, rate: 435.48, bind_bis: { y: 2027, m: 12 } } }, { heute, marktzins: 3.95 });
  const b2 = DW.verlauf({ bez: 'Darlehen II', betrag: 87000, zins: 1.65, tilg: 3, bindj: 10, start: { y: 2017, m: 10 }, st_pct: 5,
    bank: { rs: 33761.46, am: { y: 2026, m: 11 }, rate: 245.05, bind_bis: { y: 2028, m: 9 } } }, { heute, marktzins: 3.95 });
  ok(b1.betrag === 98600 && b1.start.y === 2017 && b2.betrag === 87000, 'h5: ursprünglicher Betrag und Auszahlung bleiben (98.600 € und 87.000 € ab 2017)');
  ok(b1.rate === 435.48 && b2.rate === 245.05 && b1.rate_bank && b2.rate_bank, 'h5: Rate laut Bank, nicht Betrag x (Zins + Tilgung)');
  ok(b1.rs_heute === 52376.24 && b2.rs_heute === 33761.46 && b1.rs_heute_bank, 'h5: Restschuld heute = Stand laut Bank');
  ok(nah(b1.rs_bindung, a1.rs_bindung, 1) && nah(b2.rs_bindung, 29123.27, 0.10), 'h5: Ende der Zinsbindung wie der Behelf von h4, Darlehen II wie die Bank (' + b2.rs_bindung.toFixed(2) + ')');
  ok(b1.bindung_bis.y === 2027 && b1.bindung_bis.m === 12 && b2.anschluss_ab.y === 2028 && b2.anschluss_ab.m === 10, 'h5: Zinsbindung bis aus dem Bankstand (12/2027, Anschluss II ab 10/2028)');
  ok(b1.reihe[0].y === 2026 && b1.reihe.every(function (p) { return p.rs != null; }), 'h5: vor dem Stand wird nicht zurückgerechnet, Reihe ab 2026');
  const g2 = DW.verlauf({ betrag: 87000, zins: 1.65, tilg: 3, bindj: 10, start: { y: 2017, m: 10 }, bank: { rs: 33761.46, am: { y: 2026, m: 11 }, rate: 245.05, bind_bis: { y: 2028, m: 9 } } }, { heute, marktzins: 1.65 });
  ok(g2.schuldenfrei && g2.schuldenfrei.y === 2039 && g2.schuldenfrei.m === 7, 'h5: Darlehen II bei gleichem Zins schuldenfrei 07/2039 wie die Bank');
  const ohneB = DW.verlauf({ betrag: 98600, zins: 1.30, tilg: 4, bindj: 10, start: { y: 2017, m: 10 } }, { heute, marktzins: 3.95 });
  const leerB = DW.verlauf({ betrag: 98600, zins: 1.30, tilg: 4, bindj: 10, start: { y: 2017, m: 10 }, bank: { rs: '', am: null } }, { heute, marktzins: 3.95 });
  ok(JSON.stringify(ohneB) === JSON.stringify(leerB) && !ohneB.bank && ohneB.reihe[0].y === 2017, 'h5: Gegenprobe ohne Bankstand rechnet unverändert ab Auszahlung');
  const mitB = await cx.DpHausCheckAblauf.html({ e: Object.assign({}, e, { darlehen: { liste: [b1, b2], heute_jahr: 2026, heute_monat: 11, stand: '11/2026' } }), d, bericht: {}, adresse: 'Musterweg 1' });
  const kapB = mitB.html.slice(mitB.html.indexOf('· Deine Darlehen'), mitB.html.indexOf('Maßgeblich sind die Unterlagen deiner Bank'));
  ok(/Betrag ursprünglich/.test(kapB) && /98\.600 €/.test(kapB) && /87\.000 €/.test(kapB) && /ursprünglich 185\.600 €/.test(kapB), 'h5: Bericht zeigt ursprüngliche Beträge und Summe 185.600 €');
  ok(/Heute noch 86\.138 € offen/.test(kapB) && /laut Bank, Stand 11\/2026/.test(kapB) && /680,53 €/.test(kapB) && !/90\.1\d\d €/.test(kapB), 'h5: heute 86.138 € offen laut Bank, Rate 680,53 €, keine 90.1xx €');
  /* v5440h5b · Anschluss zum indikativen Zins der App je Zinsbindung (eigennutzer-app.js wählt die Bindung, der Kern bekommt nur den Zins) */
  const c2 = DW.verlauf(Object.assign({}, { bez: 'Darlehen II', betrag: 87000, zins: 1.65, tilg: 3, bindj: 10, start: { y: 2017, m: 10 } },
    { bank: { rs: 33761.46, am: { y: 2026, m: 11 }, rate: 245.05, bind_bis: { y: 2028, m: 9 } } }), { heute, marktzins: 4.15 });
  ok(c2.anschluss.zins === 4.15 && c2.schuldenfrei.y === 2041 && c2.schuldenfrei.m === 7, 'h5b: Zins kommt als Parameter, 4,15 % → schuldenfrei 07/2041');
  b1.anschluss.bindj = 10; b1.anschluss.stand = '2026-11-29T18:00:00Z'; c2.anschluss.bindj = 15; c2.anschluss.stand = '2026-11-29T18:00:00Z';
  const mitZ = await cx.DpHausCheckAblauf.html({ e: Object.assign({}, e, { darlehen: { liste: [b1, c2], heute_jahr: 2026, heute_monat: 11, stand: '11/2026' } }), d, bericht: {}, adresse: 'Musterweg 1' });
  const kapZ = mitZ.html.replace(/<[^>]+>/g, ' ');
  ok(/Anschluss Darlehen I angenommen zum heutigen indikativen Zins für 10 Jahre Zinsbindung \(3,95 %, Stand 29\.11\.2026\)\./.test(kapZ)
    && /Darlehen II angenommen zum heutigen indikativen Zins für 15 Jahre Zinsbindung \(4,15 %, Stand 29\.11\.2026\)/.test(kapZ) && /indikativ, 15 Jahre fest/.test(kapZ), 'h5b: Satz zum indikativen Zins je Darlehen mit Bindung und Stand');
  ok(!/Bundesbank|Bundesanleihe|Pfandbrief|Interhyp|Dr\. Klein/.test(kapZ.slice(kapZ.indexOf('Deine Darlehen'))), 'h5b: keine Quelle nach außen');
  /* v5440h6 · Eigenkapital beim Kauf im Bestand: eingetragenes EK geht vor dem aus den Darlehen von heute abgeleiteten.
     Muster: Kosten 220.000 €, eingetragen 10.000 €, Darlehen heute 185.600 € (abgeleitet 34.400 €), Rate heute 680,53 €. */
  const KK = cx.DpEigennutzerKern;
  const zM = (98600 * 1.30 + 87000 * 1.65) / 185600;
  const ke = KK.kaufEk({ kosten: 220000, ek_abgeleitet: 34400, ek_eingetragen: 10000, rate_monat: 680.53, zins_pct: zM });
  ok(ke.eingetragen && ke.ek === 10000 && ke.darlehen_kauf === 210000, 'h6: eingetragenes EK 10.000 € vor abgeleitetem 34.400 €, Darlehen beim Kauf 210.000 €');
  const rk = KK.rechne({ kp: 220000, wfl: 140, bj: 2007, plz: '32278', objektart: 'efh', ek: ke.ek, zins_eigen: zM, tilgung: ke.tilgung_pct, bindung: 10,
    nebenkosten_eur: { summe: 0, objekt: true } }, { zinsFn: () => 3.6, mieteQm: 7.5, makro: 55, leer: 'gut', bev: 0.1 });
  ok(rk.ok && rk.darlehen === 210000 && nah(rk.rate, 680.53, 0.6), 'h6: Kern rechnet 210.000 € Darlehen und die Rate von heute 680,53 € (' + (rk.rate) + ')');
  const ohneE = KK.kaufEk({ kosten: 220000, ek_abgeleitet: 34400, ek_eingetragen: null, rate_monat: 680.53, zins_pct: zM });
  ok(!ohneE.eingetragen && ohneE.ek === 34400 && ohneE.tilgung_pct === null, 'h6: Gegenprobe ohne eingetragenes EK bleibt beim abgeleiteten');
  const gleich = KK.kaufEk({ kosten: 220000, ek_abgeleitet: 34400, ek_eingetragen: 34400, rate_monat: 680.53, zins_pct: zM });
  ok(!gleich.eingetragen && gleich.ek === 34400, 'h6: Gegenprobe Neukauf (eingetragen = abgeleitet) unverändert');
  const weit = KK.kaufEk({ kosten: 220000, ek_abgeleitet: 34400, ek_eingetragen: 200000, rate_monat: 680.53, zins_pct: zM });
  ok(!weit.eingetragen, 'h6: Tilgung ausserhalb 0,5 bis 10 % bleibt beim abgeleiteten EK');
  const eK = Object.assign({}, e, { ek: 10000, ek_eingetragen: true, darlehen: { liste: [b1, c2], heute_jahr: 2026, heute_monat: 11, stand: '11/2026' } });
  const kH = (await cx.DpHausCheckAblauf.html({ e: eK, d, bericht: {}, adresse: 'Musterweg 1' })).html.replace(/<[^>]+>/g, ' ');
  ok(/Darlehen beim Kauf/.test(kH) && /Eigenkapital\s+(deine Angabe\s+)?(−\s+)?10\.000 €/.test(kH) && !/34\.400 €/.test(kH), 'h6: Bericht zeigt EK 10.000 € und Darlehen beim Kauf, nirgends 34.400 €');
  const kO = (await cx.DpHausCheckAblauf.html({ e: Object.assign({}, eK, { ek_eingetragen: false }), d, bericht: {}, adresse: 'Musterweg 1' })).html.replace(/<[^>]+>/g, ' ');
  ok(!/Darlehen beim Kauf/.test(kO), 'h6: Gegenprobe ohne eingetragenes EK: Beschriftung bleibt „Darlehen“');
  /* h7 · Nachrüstpflichten nach dem Kauf nur, wo sie greifen (GModG Fassung 29.07.2026: § 35 oberste Geschossdecke,
     § 69 Abs. 2 bis 4 Leitungen, Kessel-Austauschpflicht und 65-%-Regel aufgehoben). Marcel 30.11.2026 zu 2026-1132. */
  const h7tx = async (x) => (await cx.DpHausCheckAblauf.html({ e: Object.assign({}, e, x), d, bericht: {}, adresse: 'Musterweg 1' })).html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const neuB = await h7tx({ bj: 2007, keller: 'nein', dach: '1' });
  ok(/Keine Nachrüstpflicht nach dem Kauf/.test(neuB) && !/Pflicht nach dem Kauf, falls/.test(neuB) && !/Leitungen im Keller/.test(neuB) && !/\(Pflicht nach Kauf\)/.test(neuB), 'h7: Baujahr 2007 ohne Keller: keine Nachrüstpflicht, keine Keller-Leitungen, kein Prüfpunkt Pflicht nach Kauf');
  ok(!/Feuchtigkeit im Keller/.test(neuB) && /Feuchtigkeit am Sockel und an den Außenwänden/.test(neuB), 'h7: Besichtigung ohne Keller ohne Keller-Punkt');
  ok(!/Austauschpflicht nach 30 Jahren/.test(neuB) && !/65 % erneuerbarer Energie/.test(neuB) && /Gebäudemodernisierungsgesetz/.test(neuB) && /§ 43 GModG/.test(neuB), 'h7: keine aufgehobenen Regeln (30-Jahre-Austausch, 65 %), Stand GModG');
  ok(!/Heizung ab 30 Jahren tauschen/.test(neuB), 'h7: Zustand Baujahr 1995 bis 2009 ohne Austausch-Satz');
  const alt = await h7tx({ bj: 1975, keller: 'ja', dach: '2' });
  ok(/Pflicht nach dem Kauf, falls noch nicht erledigt/.test(alt) && /oberste Geschossdecke zum unbeheizten Dachboden/.test(alt) && /leitungen im Keller, falls er unbeheizt ist/i.test(alt) && /nur, wo der Mindestwärmeschutz fehlt/.test(alt), 'h7: Altbau 1975 mit Keller und kaltem Dachboden: Pflicht mit Bedingung');
  const unb = await h7tx({ bj: 1975, keller: null, dach: null });
  ok(/falls darüber ein unbeheizter Dachboden liegt/.test(unb) && /etwa einem unbeheizten Keller/.test(unb) && !/Leitungen im Keller, falls er/.test(unb), 'h7: Keller und Dach unbekannt: nur als Prüfpunkt formuliert');
  const ohneK = await h7tx({ bj: 1975, keller: 'nein', dach: '2' });
  ok(/unbeheizten Räumen wie Garage oder Dachboden/.test(ohneK) && !/im Keller/.test(ohneK), 'h7: Altbau ohne Keller: Leitungen in unbeheizten Räumen, nicht im Keller');
  const etw = await h7tx({ bj: 1975, objektart: 'etw', gsfl: null });
  ok(!/Nachrüstpflicht|Pflicht nach dem Kauf/.test(etw), 'h7: ETW ohne Nachrüstpflicht-Hinweis');
}

/* 10 · Spiegel im Backend gleich der Quelle */
const quelle = path.join(W, 'frontend', 'js', 'eigennutzer-kern.js');
const spiegel = path.join(W, 'backend', 'src', 'generated', 'rechenkerne', 'eigennutzer-kern.js');
const sum = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
ok(fs.existsSync(spiegel) && sum(spiegel) === sum(quelle), 'Backend-Spiegel gleich der Quelle (node tools/rechenkerne-spiegeln.mjs)');

console.log((rot ? 'ROT' : 'sauber') + ' · ' + gruen + ' grün, ' + rot + ' rot · Haus-Score Muster ' + efh.haus.score + ' (' + efh.haus.stufe.wort + '), Kaufen ab Jahr ' + efh.kaufen_mieten.jahr);
process.exit(rot ? 1 : 0);

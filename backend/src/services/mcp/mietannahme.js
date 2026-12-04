'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * mcp/mietannahme.js · v6170 · Kaltmiete annehmen, wenn das Exposé keine führt (akquise_expose)
 *
 * Marcel 04.12.2026: „Ein Exposé ohne Kaltmiete kann ja erst mal den Durchschnitt nehmen, den wir bei der Marktpreisindikation
 * dann raushaben. Und wenn wir das nicht haben oder die Marktpreisindikation nicht abgerufen wird, dann nehmen wir auf jeden Fall
 * die Vergleichsmieten oder die fortgeschriebenen, wenn wir die hinterlegt haben für die Adresse. Aber wir müssen es natürlich
 * auch angeben.“
 *
 * Rangfolge (nur wenn die Kaltmiete fehlt, nie über einer Angabe des Exposés oder des Nutzers):
 *   a) Angebotsmiete je m² aus der Marktpreisindikation DIESES Vorgangs (abgerufen, wiederverwendet oder vom vorhandenen Objekt).
 *      Kein eigener Abruf für die Miete: genommen wird nur, was marktAkquise() ohnehin hat.
 *   b) ortsübliche Vergleichsmiete der Anschrift aus derselben Mietspiegel-Anfrage wie der Quick-Check (quickcheck.vergleichsmiete,
 *      Mitte der Spanne): Mietspiegel der Gemeinde (vergleichsmiete), fortgeschriebener Mietspiegel (fortgeschrieben) oder
 *      DealPilot-Mietmodell Stufe N (mietmodell). M8: aus gesperrten Mietspiegeln nur der EINE Wert der Anfrage.
 *   c) sonst keine Annahme, der Quick-Check fragt wie bisher nach der Kaltmiete.
 * Miete = €/m² × Wohnfläche (bei MFH die gesamte Wohnfläche laut Exposé).
 *
 * Angegeben wird sie überall: miete_annahme, so_sagen, gesamturteil (Aufgabe im Hub), Annahmen und Ansicht des Quick-Checks.
 * Das Schreiben an den Makler nennt sie NIE als Argument (offerte.js schreiben).
 * Kundentext ohne „–“ und „;“, ohne Portal- oder Datenquellennamen.
 * ═══════════════════════════════════════════════════════════════════════════ */

const QUELLE_WORT = {
  marktpreisindikation: 'aus der Marktpreisindikation',
  vergleichsmiete: 'aus der ortsüblichen Vergleichsmiete',
  fortgeschrieben: 'aus der fortgeschriebenen ortsüblichen Vergleichsmiete',
  mietmodell: 'aus dem DealPilot-Mietmodell'
};
const QUELLE_KURZ = {
  marktpreisindikation: 'Marktpreisindikation, aktueller Marktdurchschnitt der Angebotsmieten',
  vergleichsmiete: 'ortsübliche Vergleichsmiete, Mietspiegel der Gemeinde, Mitte der Spanne',
  fortgeschrieben: 'ortsübliche Vergleichsmiete, fortgeschriebener Mietspiegel der Gemeinde, Mitte der Spanne',
  mietmodell: 'DealPilot-Mietmodell, Näherung der ortsüblichen Vergleichsmiete'
};

/* Not-Aus: AKQUISE_MIETE_ANNEHMEN=0 (auch aus, false, nein) schaltet ab. Ohne Variable an (Marcel 04.12.2026). */
function eingeschaltet(env) {
  const v = String((env || process.env).AKQUISE_MIETE_ANNEHMEN == null ? '' : (env || process.env).AKQUISE_MIETE_ANNEHMEN).trim();
  return !/^(0|aus|false|nein|off)$/i.test(v);
}

function zahl(v) {
  if (v == null || v === '') return null;
  const n = typeof v === 'number' ? v : Number(String(v).replace(/\./g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}
const komma2 = (x) => (Math.round(x * 100) / 100).toFixed(2).replace('.', ',');
const tausend = (x) => Math.round(x).toLocaleString('de-DE');
const sauber = (t) => String(t == null ? '' : t).replace(/\s*[–—]\s*/g, ', ').replace(/;/g, ',').replace(/[ \t]{2,}/g, ' ').trim();

/** €/m² der Angebotsmiete aus der Karte der Marktpreisindikation (karteAusBericht: mm = Monatsmiete der Fläche, ab v6170 auch mm.qm). */
function qmAusKarte(karte) {
  if (!karte || !karte.mm) return null;
  let q = zahl(karte.mm.qm);
  if (!(q > 0) && zahl(karte.mm.med) > 0 && zahl(karte.area) > 0) q = zahl(karte.mm.med) / zahl(karte.area);
  return q > 2 && q < 60 ? Math.round(q * 100) / 100 : null;
}

/** Fertige Annahme aus Quelle, €/m² und Fläche. */
function annahme(quelle, qm, wfl, stand, herkunft) {
  const monat = Math.round(qm * wfl);
  const satz = 'Kaltmiete stand nicht im Exposé. Angenommen: ' + komma2(qm) + ' €/m² ' + QUELLE_WORT[quelle] + ', also ' + tausend(monat) + ' € im Monat.';
  return {
    angenommen: true, quelle: quelle, eur_qm: Math.round(qm * 100) / 100, eur_monat: monat, wohnflaeche: wfl, stand: stand || null,
    hinweis: sauber(satz),
    herkunft: sauber(herkunft || QUELLE_KURZ[quelle]),
    /* für die Annahmen des Quick-Checks und die (interne) Begründung der Offerte */
    text: sauber('Miete angenommen: ' + komma2(qm) + ' Euro je Quadratmeter (' + QUELLE_KURZ[quelle] + '), ' + tausend(monat) + ' Euro im Monat. Im Exposé steht keine Kaltmiete.'),
    /* Kennzeichnung in der Ansicht bei der Miete */
    kennzeichen: 'angenommen, Quelle: ' + QUELLE_KURZ[quelle]
  };
}

/**
 * Bestimmt die Annahme. qa = Eingaben des Quick-Checks (wohnflaeche, plz, ort, objektart, baujahr, einheiten, zustand),
 * mpi = Ergebnis von marktAkquise() ({ karte, abgerufen_am }), QCM = mcp/quickcheck (vergleichsmiete).
 * → Annahme (angenommen true) oder { angenommen: false, hinweis } bzw. null, wenn die Kaltmiete gar nicht fehlt.
 */
async function bestimmen(ctx, qa, mpi, QCM) {
  if (zahl(qa && qa.nettokaltmiete_monat) > 0) return null;
  const wfl = zahl(qa && qa.wohnflaeche);
  if (!(wfl > 0)) return { angenommen: false, quelle: null, hinweis: 'Kaltmiete stand nicht im Exposé. Ohne Wohnfläche lässt sich keine Miete annehmen.' };
  /* a · Marktpreisindikation dieses Vorgangs */
  const qm = qmAusKarte(mpi && mpi.karte);
  if (qm) return annahme('marktpreisindikation', qm, wfl, mpi.abgerufen_am ? String(mpi.abgerufen_am).slice(0, 10) : null, null);
  /* b · ortsübliche Vergleichsmiete der Anschrift (Mietspiegel, fortgeschrieben, Mietmodell) */
  let vm = null;
  try { vm = QCM && QCM.vergleichsmiete ? await QCM.vergleichsmiete(ctx, qa) : null; } catch (e) { vm = null; }
  if (vm && vm.qm > 0) {
    const quelle = vm.quelle_art === 'dealpilot_naeherung' ? 'mietmodell' : (vm.fortgeschrieben ? 'fortgeschrieben' : 'vergleichsmiete');
    /* nach außen nur „DealPilot-Mietmodell, abgeglichen an n Mietspiegeln aus …“, keine Stadt-, Herausgeber- oder Datenquellennamen */
    const abg = (String(vm.herkunft || '').match(/abgeglichen an [^,.;]+/) || [])[0];
    return annahme(quelle, vm.qm, wfl, vm.stand || null, quelle === 'mietmodell' ? 'DealPilot-Mietmodell' + (abg ? ', ' + abg : '') + ', Mitte der Spanne'
      : QUELLE_KURZ[quelle] + (vm.wert_art && vm.wert_art !== 'Mitte der Spanne' ? ' (' + vm.wert_art + ')' : ''));
  }
  /* c · nichts */
  return { angenommen: false, quelle: null, hinweis: 'Kaltmiete stand nicht im Exposé. Für die Anschrift liegt weder eine Marktpreisindikation noch eine Vergleichsmiete vor, deshalb keine Annahme.' };
}

/** Für die Ansicht: gilt die gespeicherte Annahme noch für diese Eingaben (Miete unverändert)? */
function gilt(gespeichert, nkm) {
  return !!(gespeichert && gespeichert.angenommen && zahl(gespeichert.eur_monat) > 0 && Math.round(zahl(nkm) || 0) === Math.round(zahl(gespeichert.eur_monat)));
}

/**
 * v6150b · Für den Hub (er kürzt Felder über 300 Zeichen, Hub-nach-DealPilot.md 9a): miete_annahme knapp,
 * { angenommen, quelle, eur_qm, eur_monat, stand, hinweis } (ohne Annahme dazu eingeschaltet), als JSON höchstens 300 Zeichen.
 * Wird es länger, wird der hinweis an einer Satzgrenze bzw. hart gekürzt. Claude bekommt weiter das volle Objekt.
 */
const KOMPAKT_MAX = 300;
function kompakt(m) {
  if (!m || typeof m !== 'object') return m;
  const k = { angenommen: !!m.angenommen, quelle: m.quelle || null };
  if (m.angenommen) { k.eur_qm = m.eur_qm; k.eur_monat = m.eur_monat; k.stand = m.stand || null; }
  else if (m.eingeschaltet != null) k.eingeschaltet = !!m.eingeschaltet;
  k.hinweis = String(m.hinweis || '');
  const laenge = () => JSON.stringify(k).length;
  if (laenge() > KOMPAKT_MAX) { const s = k.hinweis.split(/(?<=\.)\s+/); while (s.length > 1 && laenge() > KOMPAKT_MAX) { s.pop(); k.hinweis = s.join(' '); } }
  if (laenge() > KOMPAKT_MAX) k.hinweis = k.hinweis.slice(0, Math.max(0, k.hinweis.length - (laenge() - KOMPAKT_MAX) - 1)).replace(/\s+\S*$/, '') + '…';
  return k;
}

module.exports = { bestimmen, eingeschaltet, qmAusKarte, gilt, kompakt, KOMPAKT_MAX, QUELLE_WORT, QUELLE_KURZ };

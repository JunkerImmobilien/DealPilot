/* tools/hilfe-fragen.mjs — v6440 · Die 20 Prüffragen der Hilfe-Suche, EINMAL für beide Prüfer
 *
 * Bis v6430 standen sie nur in tools/mcp-hilfe-pruefen.mjs (Connector). Seit v6440 suchen Pilot (F1) und Connector mit
 * demselben Kern (frontend/js/hilfe-suche-kern.js), also prüfen auch beide dieselben Fragen: mcp-hilfe-pruefen.mjs C und
 * pilot-pruefen.mjs F. Wer eine Frage oder Erwartung ändert, ändert sie hier.
 *
 * Erwartung je Frage: a (erste Antwort, eine der ids), text (am Antworttext), wz (Werkzeug im Connector), video, glossar, atlas,
 * app (Sprung in den Reiter), keinVideo. */
export const FRAGEN = [
  { q: 'Was ist der Liegenschaftszins?', a: ['glossar', 'h-marktbericht-8', 'h-marktbericht-9'], text: /Liegenschaftszins/, wz: 'marktbericht_preis', glossar: /Liegenschaftszins/ },
  { q: 'Was bedeutet DSCR?', a: ['h-kennzahlen-2', 'h-glossar-9', 'f-tab5.dscr'], wz: 'objekt_kennzahlen', glossar: /DSCR/ },
  { q: 'Wie funktioniert die Kappungsgrenze?', text: /Kappung|§ 558/, wz: 'mietspiegel', video: /mieterhoehung|miete/ },
  { q: 'Wo trage ich die AfA ein?', a: ['h-steuer_tief-3', 'f-tab4.afa_satz', 'h-glossar-0'], wz: 'objekt_steuer', video: /afa|steuer/, app: 's3-tax' },   /* v6450 · Anlage V mit Ansicht statt steuer_je_jahr */
  { q: 'Wie lege ich ein Objekt an?', a: ['c-objekt_neu', 'a-neu', 'c-anlegen'] },
  { q: 'Was ist der Sachwertfaktor?', a: ['h-marktbericht-8', 'h-marktbericht-6', 'glossar'], text: /Sachwert/, wz: 'marktbericht_preis' },
  { q: 'Wie funktioniert der Quick-Check?', a: ['a-quickcheck', 'c-quickcheck', 'h-quickcheck-0', 'h-ablaeufe-1'], video: /quick-boarding|deal-check/ },
  { q: 'Was ist die Mietpreisbremse?', text: /Mietpreisbremse/, wz: 'mietspiegel', glossar: /Mietpotenzial/ },
  { q: 'Wie verbinde ich ViVi?', a: ['h-einstellungen-9'], wz: 'integration_einrichten', video: /vivi-verbinden/ },
  { q: 'Was ist die 15-Prozent-Grenze?', a: ['f-tab2.15prozent_grenze'], video: /15-prozent-grenze/ },
  { q: 'Wie exportiere ich ein PDF für die Bank?', a: ['h-reiter-9', 'a-bankexport', 'h-pdf-0'], video: /bank-pdf/ },
  { q: 'Was ist der LTV?', a: ['h-kennzahlen-3', 'f-tab5.ltv', 'f-tab5.ltv_basis', 'glossar'], wz: 'objekt_kennzahlen', glossar: /LTV/ },
  { q: 'Was bedeutet Restnutzungsdauer?', a: ['glossar', 'h-zielbild-16', 'h-steuer_tief-3'], text: /Restnutzungsdauer/, video: /restnutzungsdauer/, atlas: /Restnutzungsdauer/ },
  { q: 'Wie funktioniert die Spekulationsfrist?', text: /Spekulationsfrist|Zehnjahresfrist|§ 23/, wz: 'objekt_verkauf' },
  { q: 'Was ist der Bodenrichtwert?', a: ['f-tab1.bodenrichtwert', 'h-marktbericht-4', 'glossar'], wz: 'marktbericht_preis', video: /bodenrichtwert/ },
  { q: 'Wie mache ich den Jahresabschluss?', a: ['c-jahresabschluss', 'h-claude-4'], wz: 'jahresabschluss', video: /jahresabgleich/ },
  { q: 'Was ist der Investor Deal Score?', a: ['f-tab8.investor_score', 'h-faq-8', 'h-kennzahlen-12'], wz: 'objekt_kennzahlen', atlas: /Investor Deal Score/ },
  { q: 'Wie lade ich Belege hoch?', a: ['h-import-5', 'c-belege', 'c-hochladen'], wz: 'unterlagen_hochladen', video: /belege|unterlagen/ },
  { q: 'Was kostet DealPilot?', a: ['c-kosten', 'h-claude-5'], wz: 'pakete_und_preise', keinVideo: true },
  { q: 'Was ist Erbbaurecht?', a: ['f-tab1.erbpacht', 'f-tab1.erbbaurecht'] }
];

/** Mängel einer Antwort e (Ergebnis von suchen) zur Frage f. ohneWerkzeug: im Piloten gibt es kein Connector-Werkzeug,
 *  der Sprung in den Reiter ist dort das Feld reiter statt eines Links. */
export function pruefeFrage(f, e, opt) {
  opt = opt || {};
  const g = [];
  const a = e && e.antwort;
  if (!a) return ['keine Antwort'];
  if (f.a && f.a.indexOf(a.id) < 0) g.push('Antwort ' + a.id + ' statt ' + f.a.join('/'));
  if (f.text && !f.text.test(a.titel + ' ' + a.text)) g.push('Antworttext ohne ' + f.text);
  if (f.wz && !opt.ohneWerkzeug && !(e.werkzeug && e.werkzeug.name === f.wz)) g.push('Werkzeug ' + (e.werkzeug ? e.werkzeug.name : '-') + ' statt ' + f.wz);
  if (f.video && !(e.videos || []).some((v) => f.video.test(v.id))) g.push('kein Video ' + f.video);
  if (f.keinVideo && (e.videos || []).length) g.push('Video bei einer Preisfrage');
  if (f.glossar && !(e.glossar || []).some((x) => f.glossar.test(x.begriff)) && !(a.id === 'glossar' && f.glossar.test(a.titel))) g.push('Glossar ohne ' + f.glossar);
  if (f.atlas && !(e.ablaeufe || []).some((x) => f.atlas.test(x.station))) g.push('Atlas ohne ' + f.atlas);
  if (f.app) {
    const mitLink = a.app && a.app.link && a.app.link.indexOf('reiter=' + encodeURIComponent(f.app)) >= 0;
    if (opt.ohneLink ? a.reiter !== f.app : !mitLink) g.push('kein Sprung in Reiter ' + f.app);
  }
  return g;
}

/** Fingerabdruck eines Ergebnisses für den Gleichlauf Pilot gegen Connector (Treffer für Treffer, ohne die Adressen der App) */
export function abdruck(e) {
  if (!e) return null;
  return {
    antwort: e.antwort ? [e.antwort.id, e.antwort.titel, e.antwort.reiter || null, e.antwort.atlas ? e.antwort.atlas.ablauf_id : null] : null,
    weitere: (e.weitere || []).map((x) => x.id),
    glossar: (e.glossar || []).map((x) => x.begriff + '|' + x.url),
    website: (e.website || []).map((x) => x.frage),
    videos: (e.videos || []).map((x) => x.id + '@' + (x.kapitel ? x.kapitel.t : '') + '|' + x.url),
    ablaeufe: (e.ablaeufe || []).map((x) => x.ablauf_id + '/' + x.station_id),
    werkzeug: e.werkzeug ? e.werkzeug.name : null,
    im_text: !!e.im_text, treffer: e.treffer
  };
}

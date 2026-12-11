/* landingAuswertung.js · landing-zaehlen-2 (30.11.2026)
   Marcel 30.11.2026: „seit wann die 390? steht das im Admin? koennen wir das auch so festlegen und ggf. auswerten
   und Empfehlung im Admin ausgeben fuer Strategie?“
   Auswertung der anonymen Landing-Zaehlung (landing_events, routes/track.js, frontend/landing/besucher-zaehlen.js).
   Je Sitzung eine Zeile aus der Datenbank, alles Weitere hier in reinen Funktionen, damit der Pruefer
   (tools/landing-zaehlen-pruefen.mjs) sie ohne Datenbank laufen lassen kann.
   Keine Einzelsitzung verlaesst diese Datei: zurueck gehen nur Summen, Anteile und Mediane. */
'use strict';

/* Beginn der heutigen Zaehlung (landing-zaehlen-1, Prod 23.11.2026). Davor lag die Zaehlung seit 24.09. still. */
const ZAEHL_BEGINN = '2026-11-23';
/* Ab diesem Tag zaehlt landing-zaehlen-2 auch Startbild, Bildband, hohe Abschnitte, feine Scroll-Tiefe und Lebenszeichen */
const ZAEHL_V2 = '2026-11-30';
/* landing-zaehlen-3 (30.11.2026 abends, Marcel „ja ok weiter“ zu Variante B): nichts mehr im Browser gespeichert.
   Jede Seite ist ein eigener Aufruf. Aufrufe von einer eigenen Seite (referrer 'intern') sind Folgeseiten und
   zaehlen nicht als neue Besucher. Wer in einem neuen Tab oeffnet oder spaeter wiederkommt, zaehlt neu.
   Ab dem 01.12.2026 ist die Zaehlung durchgehend so, der 30.11. ist gemischt. */
const ZAEHL_V3 = '2026-12-01';
/* Loeschfrist der Einzelereignisse (landing_events), Marcel 30.11.2026. Der Wochenstand bleibt. */
const LOESCH_MONATE = 12;

/* Abschnitte der Startseite in Seitenreihenfolge (frontend/landing/index.html). Der Pruefer haelt die Liste gegen die Seite:
   ein neuer Abschnitt ohne Eintrag hier ist rot. */
const ABSCHNITTE = [
  { id: 'hero', name: 'Startbild' },
  { id: 'vb', name: 'Videoband' },   /* 11.12.2026 · das Videoband ersetzte den Bildband, die Liste stand noch auf n6-band (F1 rot, Ausrollen blockiert) */
  { id: 'dealcheck', name: 'Deal-Check' },
  { id: 'pricing', name: 'Preise' },
  { id: 'workflow', name: 'Ablauf' },
  { id: 'einlesen', name: 'Einlesen' },
  { id: 'claude', name: 'Claude und ChatGPT' },   /* landing-connector-1 legte den Abschnitt an, ohne ihn hier einzutragen (landing-zaehlen-pruefen F1 rot) */
  { id: 'daten', name: 'Daten' },
  { id: 'fuer-partner', name: 'Für Partner' },
  { id: 'partner', name: 'Partner' },
  { id: 'ratgeber', name: 'Ratgeber' },
];
const IDX = {}; ABSCHNITTE.forEach((a, i) => { IDX[a.id] = i; });
const START_PFADE = new Set(['/', '/index.html']);

const SITZUNGS_SQL = `
  SELECT session_id,
         MIN(created_at) AS t0, MAX(created_at) AS t1,
         (ARRAY_AGG(path ORDER BY created_at) FILTER (WHERE event_type = 'pageview'))[1] AS einstieg,
         COUNT(*) FILTER (WHERE event_type = 'pageview') AS seiten,
         ARRAY_AGG(DISTINCT path) FILTER (WHERE event_type = 'pageview') AS pfade,
         ARRAY_AGG(DISTINCT section) FILTER (WHERE event_type = 'section' AND path IN ('/', '/index.html')) AS abschnitte,
         MAX(value) FILTER (WHERE event_type = 'scroll') AS tiefe,
         BOOL_OR(event_type = 'scroll') AS gescrollt,
         MAX(value) FILTER (WHERE event_type = 'exit') AS ende,
         MAX(value) FILTER (WHERE event_type = 'heartbeat') AS lebend,
         ARRAY_AGG(section) FILTER (WHERE event_type = 'cta') AS klicks,
         MAX(device) AS geraet, MAX(referrer) AS referrer, MAX(utm_source) AS utm, MAX(utm_campaign) AS kampagne
    FROM landing_events
   WHERE created_at >= $1 AND created_at < $2
   GROUP BY session_id
  HAVING BOOL_OR(event_type = 'pageview')
   LIMIT 200000`;

function herkunft(r) {
  const u = String(r.utm || '').toLowerCase();
  const ref = String(r.referrer || '');
  if (/^(ig|instagram|fb|facebook|meta)$/.test(u)) return r.kampagne ? 'Instagram-Anzeige' : 'Instagram';
  if (/chatgpt|openai|perplexity|gemini|copilot|claude/.test(u + ' ' + ref)) return 'KI-Assistent';
  if (ref === 'social') return 'Soziale Netzwerke';
  if (ref === 'search') return 'Suchmaschine';
  if (ref === 'intern') return 'Folgeseite';
  if (ref === 'direct' || !ref) return 'Direkt';
  return 'Verweis';
}

function num(v) { return v == null ? null : Number(v); }

/* Klick-Gruppe. Ab landing-zaehlen-2 sendet das Skript „gruppe:Beschriftung“. Aeltere Klicks tragen nur die
   Beschriftung, sie werden mit denselben Regeln wie im Skript (gruppe() in besucher-zaehlen.js) eingeordnet. */
const KLICK_GRUPPEN = ['registrieren', 'hauscheck', 'dealcheck', 'preise', 'video', 'kontakt', 'kauf', 'weiter'];
function klickGruppe(text) {
  const t = String(text || '');
  const p = t.split(':')[0];
  if (t.includes(':') && KLICK_GRUPPEN.includes(p)) return p;
  const x = t.toLowerCase();
  if (/register=1|registrier|kostenlos starten|einchecken|als pro, kostenlos|weiterrechnen/.test(x)) return 'registrieren';
  if (/haus-check|selbst nutzen|9,99/.test(x)) return 'hauscheck';
  if (/#dealcheck|deal jetzt pr|deal pr|startfreigabe|quick/.test(x)) return 'dealcheck';
  if (/preise|#pricing|pakete|tarif/.test(x)) return 'preise';
  if (/videothek|video ansehen/.test(x)) return 'video';
  if (/mailto:|anfrage|kontakt|termin/.test(x)) return 'kontakt';
  if (/kaufen|bezahlen|checkout/.test(x)) return 'kauf';
  return 'sonst';
}

/* Eine Sitzung einordnen.
   vorschau  = keine Interaktion und unter 1 s (Fehlklick, Link-Vorschau, Abbruch beim Laden)
   startbild = auf der Startseite gelandet, nichts getan, keinen Abschnitt unter dem Bildband erreicht
   kurz      = auf einer Unterseite gelandet, nichts getan
   aktiv     = gescrollt, geklickt, weitere Seite oder Abschnitt unter dem Startbild
   unbekannt = keine Interaktion und keine Dauer (weder Ende noch Lebenszeichen angekommen) */
function sitzung(r) {
  const abschnitte = (r.abschnitte || []).filter(Boolean);
  const klicks = (r.klicks || []).filter(Boolean);
  const tiefe = num(r.tiefe);
  const t0 = r.t0 ? new Date(r.t0).getTime() : null, t1 = r.t1 ? new Date(r.t1).getTime() : null;
  const spanne = t0 != null && t1 != null ? Math.round((t1 - t0) / 1000) : null;
  const werte = [num(r.ende), num(r.lebend), spanne].filter((x) => x != null && isFinite(x));
  const dauerBekannt = num(r.ende) != null || num(r.lebend) != null;
  const dauer = werte.length ? Math.max(...werte) : null;
  let tiefster = -1;
  abschnitte.forEach((a) => { if (IDX[a] != null && IDX[a] > tiefster) tiefster = IDX[a]; });
  const unterBand = tiefster >= IDX['dealcheck'];
  const seiten = Number(r.seiten || 0);
  const interaktion = !!(r.gescrollt || klicks.length || seiten > 1 || unterBand);
  const start = START_PFADE.has(r.einstieg) || (r.pfade || []).some((p) => START_PFADE.has(p));
  let klasse;
  if (interaktion) klasse = 'aktiv';
  else if (!dauerBekannt) klasse = 'unbekannt';
  else if (dauer < 1) klasse = 'vorschau';
  else klasse = START_PFADE.has(r.einstieg) ? 'startbild' : 'kurz';
  return {
    klasse, dauer: dauerBekannt ? dauer : null, start, seiten, tiefe, folge: r.referrer === 'intern',
    tiefster: start ? (tiefster < 0 ? 'hero' : ABSCHNITTE[tiefster].id) : null,
    abschnitte, klicks: klicks.map(klickGruppe),
    klickTexte: klicks, geraet: r.geraet || '?', herkunft: herkunft(r),
    kampagne: r.kampagne || null, pfade: (r.pfade || []).filter(Boolean),
    tag: r.t0 ? new Date(r.t0).toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' }) : null,
  };
}

function median(a) {
  const x = a.filter((v) => v != null && isFinite(v)).sort((p, q) => p - q);
  if (!x.length) return null;
  const m = Math.floor(x.length / 2);
  return x.length % 2 ? x[m] : (x[m - 1] + x[m]) / 2;
}
function pct(a, b) { return b > 0 ? Math.round((a / b) * 1000) / 10 : null; }
function zaehle(arr, key) {
  const m = new Map();
  arr.forEach((s) => { const k = typeof key === 'function' ? key(s) : s[key]; m.set(k, (m.get(k) || 0) + 1); });
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}
const KLASSEN = ['aktiv', 'startbild', 'kurz', 'vorschau', 'unbekannt'];

function gruppeStat(liste) {
  const n = liste.length;
  const k = {}; KLASSEN.forEach((c) => { k[c] = liste.filter((s) => s.klasse === c).length; });
  return {
    n, klassen: k,
    startbild_pct: pct(k.startbild, liste.filter((s) => s.start).length),
    aktiv_pct: pct(k.aktiv, n), vorschau_pct: pct(k.vorschau, n),
    dauer_median: median(liste.map((s) => s.dauer)),
    klick_pct: pct(liste.filter((s) => s.klicks.length).length, n),
  };
}

/* Kennzahlen aus den Sitzungen. umwandlung kommt aus der Route (Registrierungen, Kaeufe im selben Zeitraum). */
function auswerten(rows, opt) {
  opt = opt || {};
  /* landing-zaehlen-3: Folgeseiten (Aufruf von einer eigenen Seite) sind kein neuer Besucher. Sie zaehlen in
     Seiten und Klicks mit, nicht in Besuchern, Herkunft, Geraet und Trichter. Vor landing-zaehlen-3 gibt es sie nicht. */
  const A = rows.map(sitzung);
  const S = A.filter((s) => !s.folge);
  const folgeseiten = A.length - S.length;
  const start = S.filter((s) => s.start);
  const gesamt = gruppeStat(S);
  const tage = zaehle(S, 'tag').map(([tag]) => tag).filter(Boolean).sort().map((tag) => {
    const l = S.filter((s) => s.tag === tag);
    const g = gruppeStat(l);
    return { tag, n: g.n, aktiv: g.klassen.aktiv, startbild: g.klassen.startbild, vorschau: g.klassen.vorschau, kurz: g.klassen.kurz, unbekannt: g.klassen.unbekannt };
  });
  const trichter = ABSCHNITTE.map((a, i) => {
    const n = i === 0 ? start.length : start.filter((s) => s.abschnitte.includes(a.id)).length;
    return { id: a.id, name: a.name, n, pct: pct(n, start.length) };
  });
  const absprung = zaehle(start.filter((s) => s.seiten <= 1 && !s.klicks.length), 'tiefster')
    .map(([id, n]) => ({ id, name: (ABSCHNITTE[IDX[id]] || {}).name || id, n }));
  const nachHerkunft = zaehle(S, 'herkunft').map(([h]) => ({ herkunft: h, ...gruppeStat(S.filter((s) => s.herkunft === h)) }));
  const nachGeraet = zaehle(S, 'geraet').map(([g]) => ({ geraet: g, ...gruppeStat(S.filter((s) => s.geraet === g)) }));
  const kampagnen = zaehle(S.filter((s) => s.kampagne), 'kampagne').slice(0, 10)
    .map(([k]) => ({ kampagne: k, ...gruppeStat(S.filter((s) => s.kampagne === k)) }));
  const seiten = (() => { const m = new Map(); A.forEach((s) => s.pfade.forEach((p) => m.set(p, (m.get(p) || 0) + 1)));
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 20).map(([pfad, n]) => ({ pfad, n })); })();
  const klickGruppen = (() => { const m = new Map(); A.forEach((s) => new Set(s.klicks).forEach((k) => m.set(k, (m.get(k) || 0) + 1)));
    return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([gruppe, n]) => ({ gruppe, n, pct: pct(n, S.length) })); })();
  const klickTexte = (() => { const m = new Map(); A.forEach((s) => s.klickTexte.forEach((k) => m.set(k, (m.get(k) || 0) + 1)));
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([text, n]) => ({ text, n })); })();
  const tiefe = [1, 5, 10, 25, 50, 75, 90, 100].map((st) => ({ stufe: st, n: start.filter((s) => s.tiefe != null && s.tiefe >= st).length }));
  const k = { gesamt, trichter, absprung, nachHerkunft, nachGeraet, kampagnen, seiten, klickGruppen, klickTexte, tiefe, tage,
    startseite: start.length, folgeseiten, umwandlung: opt.umwandlung || null };
  k.empfehlungen = empfehlungen(k, opt);
  return k;
}

/* Regelbasierte Hinweise. Jede Regel nennt ihre Zahl und greift erst ab einer Mindestmenge (MIN).
   Kundentextregeln gelten auch hier: kein Gedankenstrich, kein Semikolon. */
const MIN = 30;
function f(x) { return x == null ? 'unbekannt' : String(x).replace('.', ','); }
function empfehlungen(k, opt) {
  const out = [];
  const add = (stufe, titel, text, zahl) => out.push({ stufe, titel, text, zahl });
  const g = k.gesamt;
  if (g.n < MIN) {
    add('info', 'Noch zu wenig Besucher', `Im Zeitraum sind es ${g.n} Besucher. Belastbare Hinweise gibt es ab ${MIN}.`, g.n);
    return out;
  }
  k.nachHerkunft.filter((h) => h.n >= MIN && h.startbild_pct != null && h.startbild_pct >= 60).forEach((h) => {
    add('hoch', `${h.herkunft}: Absprung im Startbild`,
      `${f(h.startbild_pct)} % der Besucher aus „${h.herkunft}“ verlassen die Startseite im Startbild, im Mittel nach ${f(h.dauer_median)} s. `
      + (h.herkunft.startsWith('Instagram') ? 'Versprechen der Anzeige und erste Zeile im Startbild angleichen. Zum Beispiel denselben Satz und dasselbe Bild verwenden, oder die Anzeige direkt auf den Deal-Check oder den Haus-Check zeigen lassen.'
        : 'Die erste Zeile im Startbild sollte in drei Sekunden sagen, was der Besucher hier bekommt.'),
      h.startbild_pct);
  });
  if (g.vorschau_pct != null && g.vorschau_pct >= 15) {
    add('mittel', 'Viele Kurzaufrufe unter einer Sekunde',
      `${f(g.vorschau_pct)} % der Aufrufe enden unter einer Sekunde ohne jede Bewegung. Das sind meist Fehlklicks oder Link-Vorschauen. Bei Anzeigen die Platzierungen prüfen (zum Beispiel Audience Network oder Reels-Ränder).`, g.vorschau_pct);
  }
  const mob = k.nachGeraet.find((x) => x.geraet === 'mobile'), desk = k.nachGeraet.find((x) => x.geraet === 'desktop');
  if (mob && desk && mob.n >= MIN && desk.n >= 10 && mob.startbild_pct != null && desk.startbild_pct != null && mob.startbild_pct - desk.startbild_pct >= 20) {
    add('hoch', 'Handy springt deutlich öfter ab',
      `Am Handy verlassen ${f(mob.startbild_pct)} % die Seite im Startbild, am Rechner ${f(desk.startbild_pct)} %. Startbild am Handy prüfen: Ladezeit, Größe der Überschrift, ist der erste Knopf ohne Scrollen zu sehen?`, mob.startbild_pct - desk.startbild_pct);
  }
  const tr = k.trichter;
  for (let i = 2; i < tr.length; i++) {
    const a = tr[i - 1], b = tr[i];
    if (a.n >= 20 && b.n / a.n <= 0.5) {
      add('mittel', `Verlust zwischen ${a.name} und ${b.name}`,
        `Von ${a.n} Besuchern, die „${a.name}“ sehen, kommen ${b.n} bis „${b.name}“ (${f(pct(b.n, a.n))} %). Den Übergang kürzen oder einen klaren Knopf ans Ende von „${a.name}“ setzen.`, pct(b.n, a.n));
      break;
    }
  }
  const preiseGesehen = (tr.find((x) => x.id === 'pricing') || {}).n || 0;
  const preisKlick = (k.klickGruppen.find((x) => x.gruppe === 'preise') || {}).n || 0;
  const regKlick = (k.klickGruppen.find((x) => x.gruppe === 'registrieren') || {}).n || 0;
  if (preiseGesehen >= 20 && (preisKlick + regKlick) / preiseGesehen < 0.1) {
    add('mittel', 'Preise gesehen, selten geklickt',
      `${preiseGesehen} Besucher sehen den Preisteil, nur ${preisKlick + regKlick} klicken auf Preise oder Starten. Ein Paket hervorheben und den Nutzen in einem Satz neben den Preis schreiben.`, pct(preisKlick + regKlick, preiseGesehen));
  }
  const such = k.nachHerkunft.find((h) => h.herkunft === 'Suchmaschine');
  if (g.n >= 100 && (!such || such.n / g.n < 0.05)) {
    add('mittel', 'Kaum Besucher aus Suchmaschinen',
      `Nur ${such ? such.n : 0} von ${g.n} Besuchern kommen über eine Suchmaschine. Ratgeber-Seiten zu häufig gesuchten Fragen ausbauen und in der Search Console die Seiten mit Aufrufen ohne Klick ansehen.`, such ? pct(such.n, g.n) : 0);
  }
  const aktivKlick = pct(k.klickGruppen.reduce((a, x) => a + (['registrieren', 'dealcheck', 'hauscheck'].includes(x.gruppe) ? x.n : 0), 0), g.klassen.aktiv);
  if (g.klassen.aktiv >= MIN && aktivKlick != null && aktivKlick < 10) {
    add('mittel', 'Interessierte klicken selten den Hauptknopf',
      `Von ${g.klassen.aktiv} Besuchern, die sich die Seite ansehen, klicken ${f(aktivKlick)} % auf Deal-Check, Haus-Check oder Starten. Den Hauptknopf nach jedem zweiten Abschnitt wiederholen.`, aktivKlick);
  }
  const u = k.umwandlung;
  if (u && g.n >= MIN) {
    const kaeufe = (u.kauf_bezahlt || 0);
    add('info', 'Umwandlung im Zeitraum',
      `${g.n} Besucher, ${u.registrierungen || 0} neue Konten (${f(pct(u.registrierungen || 0, g.n))} %), ${u.kauf_begonnen || 0} begonnene und ${kaeufe} bezahlte Einzelberichte. Die Zahlen stehen nebeneinander, eine Sitzung wird keinem Konto zugeordnet.`, pct(u.registrierungen || 0, g.n));
  }
  if (opt.vonTag && opt.vonTag < ZAEHL_V2) {
    add('info', 'Zählweise geändert am 30.11.2026',
      'Bis zum 30.11.2026 wurden Startbild, Bildband und der hohe Abschnitt „Ablauf“ nicht gezählt, Scroll-Tiefe nur grob und ohne Lebenszeichen. Trichter und Absprung sind für die Zeit davor zu niedrig. Vergleiche ab dem 01.12.2026 sind belastbar.', null);
  }
  if (opt.vonTag && opt.vonTag < ZAEHL_V3) {
    add('info', 'Zählung ohne Speicherung im Browser seit 30.11.2026',
      'Seit dem Abend des 30.11.2026 speichert die Zählung nichts mehr im Browser. Jede Seite ist ein eigener Aufruf. Wer von einer unserer Seiten kommt, zählt als Folgeseite und nicht als neuer Besucher. Wer die Seite in einem neuen Tab öffnet oder später wiederkommt, zählt neu. Davor galt ein Tab als ein Besucher. Besucherzahlen ab dem 01.12.2026 liegen deshalb etwas höher als davor.', null);
  }
  const rang = { hoch: 0, mittel: 1, info: 2 };
  return out.sort((a, b) => rang[a.stufe] - rang[b.stufe]);
}

/* Wochenstand: kleine Auswahl, die dauerhaft gespeichert wird (landing_wochenstand) */
function wochenstand(k) {
  const h = (name) => { const x = k.nachHerkunft.find((y) => y.herkunft === name); return x ? { n: x.n, startbild_pct: x.startbild_pct } : null; };
  return {
    besucher: k.gesamt.n, folgeseiten: k.folgeseiten || 0, aktiv: k.gesamt.klassen.aktiv, startbild: k.gesamt.klassen.startbild, vorschau: k.gesamt.klassen.vorschau,
    startbild_pct: k.gesamt.startbild_pct, dauer_median: k.gesamt.dauer_median, klick_pct: k.gesamt.klick_pct,
    instagram_anzeige: h('Instagram-Anzeige'), suche: h('Suchmaschine'), direkt: h('Direkt'),
    preise_gesehen: (k.trichter.find((x) => x.id === 'pricing') || {}).n || 0,
    registrierungen: k.umwandlung ? k.umwandlung.registrierungen : null,
    kauf_bezahlt: k.umwandlung ? k.umwandlung.kauf_bezahlt : null,
  };
}

/* Montag einer Woche (Europe/Berlin) als YYYY-MM-DD */
function montag(d) {
  const t = new Date(d + 'T12:00:00Z'); const wd = (t.getUTCDay() + 6) % 7;
  t.setUTCDate(t.getUTCDate() - wd); return t.toISOString().slice(0, 10);
}
function plusTage(d, n) { const t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); }

async function umwandlung(db, von, bis) {
  const out = { registrierungen: null, kauf_begonnen: null, kauf_bezahlt: null, je_produkt: {} };
  try {
    const r = await db.query(
      `SELECT COUNT(*) AS n FROM users
        WHERE created_at >= $1 AND created_at < $2 AND deleted_at IS NULL AND COALESCE(is_test_user, false) = false
          AND email !~* '(\\.test|\\.invalid|@example\\.(com|org|net))$'`, [von, bis]);
    out.registrierungen = Number(r.rows[0].n);
  } catch (e) { /* Tabelle fehlt: bleibt null */ }
  try {
    const r = await db.query(
      `SELECT COALESCE(produkt, 'einzelcheck') AS produkt, COUNT(*) AS begonnen,
              COUNT(*) FILTER (WHERE status = 'bezahlt') AS bezahlt
         FROM einzelcheck_kaeufe WHERE erstellt_am >= $1 AND erstellt_am < $2 GROUP BY 1`, [von, bis]);
    let b = 0, z = 0;
    r.rows.forEach((x) => { out.je_produkt[x.produkt] = { begonnen: Number(x.begonnen), bezahlt: Number(x.bezahlt) }; b += Number(x.begonnen); z += Number(x.bezahlt); });
    out.kauf_begonnen = b; out.kauf_bezahlt = z;
  } catch (e) { /* ohne Kaufweg */ }
  return out;
}

async function sitzungen(db, von, bis) {
  const r = await db.query(SITZUNGS_SQL, [von, bis]);
  return r.rows;
}

/* Fehlende Wochenstaende fuer abgeschlossene Wochen ab ZAEHL_BEGINN nachtragen (hoechstens 8 je Aufruf) */
async function wochenNachtragen(db, heute) {
  let angelegt = 0;
  try {
    const vorhanden = new Set((await db.query('SELECT woche::text AS w FROM landing_wochenstand')).rows.map((x) => x.w.slice(0, 10)));
    const aktuell = montag(heute);
    /* Wochen, deren Einzelereignisse schon geloescht sind, nie nachtragen (sie kaemen leer an) */
    const frueheste = loeschGrenzeTag(heute);
    for (let w = montag(ZAEHL_BEGINN); w < aktuell && angelegt < 8; w = plusTage(w, 7)) {
      if (vorhanden.has(w) || w < frueheste) continue;
      const von = w + 'T00:00:00+01:00', bis = plusTage(w, 7) + 'T00:00:00+01:00';
      const k = auswerten(await sitzungen(db, von, bis), { umwandlung: await umwandlung(db, von, bis), vonTag: w });
      await db.query(
        `INSERT INTO landing_wochenstand (woche, kennzahlen) VALUES ($1, $2) ON CONFLICT (woche) DO NOTHING`,
        [w, JSON.stringify(wochenstand(k))]);
      angelegt++;
    }
  } catch (e) { /* Tabelle fehlt (Migration nicht da): Wochenstand bleibt leer */ }
  return angelegt;
}

async function wochen(db) {
  try {
    const r = await db.query('SELECT woche::text AS woche, kennzahlen FROM landing_wochenstand ORDER BY woche DESC LIMIT 26');
    return r.rows.map((x) => ({ woche: x.woche.slice(0, 10), ...x.kennzahlen }));
  } catch (e) { return []; }
}

/* ── Loeschfrist landing_events (landing-zaehlen-3) ───────────────────────
   Einzelereignisse aelter als LOESCH_MONATE werden geloescht. Vorher werden fehlende Wochenstaende angelegt.
   Fehlt trotzdem ein Wochenstand, wird nur bis zum Beginn dieser Woche geloescht, damit keine Woche verloren
   geht, die noch nicht verdichtet ist. Der Wochenstand braucht die Einzelereignisse danach nicht mehr:
   er wird einmal je abgeschlossene Woche geschrieben (ON CONFLICT DO NOTHING) und nie neu gerechnet. */
function loeschGrenzeTag(heute) {
  const t = new Date(heute + 'T12:00:00Z'); t.setUTCMonth(t.getUTCMonth() - LOESCH_MONATE); return t.toISOString().slice(0, 10);
}
/* reine Rechnung: bis zu welchem Tag (ausschliesslich) darf geloescht werden */
function loeschBis(heute, vorhandeneWochen) {
  const grenze = loeschGrenzeTag(heute);
  const da = new Set(vorhandeneWochen || []);
  const aktuell = montag(heute);
  for (let w = montag(ZAEHL_BEGINN); w < aktuell && w < grenze; w = plusTage(w, 7)) {
    if (plusTage(w, 7) > grenze) break;      /* Woche reicht ueber die Grenze: ihre Ereignisse bleiben ohnehin */
    if (!da.has(w)) return w;                /* nicht verdichtet: nur bis davor loeschen */
  }
  return grenze;
}
async function loeschen(db, heute, opt) {
  opt = opt || {};
  heute = heute || new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });
  for (let i = 0; i < 10; i++) { if ((await wochenNachtragen(db, heute)) < 8) break; }
  const vorhanden = (await db.query('SELECT woche::text AS w FROM landing_wochenstand')).rows.map((x) => x.w.slice(0, 10));
  const bis = loeschBis(heute, vorhanden);
  const grenze = bis + 'T00:00:00+01:00';
  if (opt.trocken) {
    const r = await db.query('SELECT COUNT(*) AS n FROM landing_events WHERE created_at < $1', [grenze]);
    return { bis, geloescht: 0, waeren: Number(r.rows[0].n) };
  }
  const r = await db.query('DELETE FROM landing_events WHERE created_at < $1', [grenze]);
  return { bis, geloescht: r.rowCount || 0 };
}
function starteTakt(pool) {
  const _ts = require('../utils/taktSperre');
  const lauf = _ts.takt('landingLoeschen', function () {
    return loeschen(pool).then(function (r) { if (r.geloescht) console.log('[landing-loeschen] ' + r.geloescht + ' Ereignisse vor ' + r.bis + ' gelöscht'); })
      .catch(function (e) { console.error('[landing-loeschen] Fehler:', e.message); });
  });
  setTimeout(lauf, 7 * 60 * 1000);
  setInterval(lauf, 24 * 60 * 60 * 1000);
}

module.exports = { ZAEHL_V3, LOESCH_MONATE, loeschGrenzeTag, loeschBis, loeschen, starteTakt,
  klickGruppe, ZAEHL_BEGINN, ZAEHL_V2, ABSCHNITTE, SITZUNGS_SQL, herkunft, sitzung, auswerten, empfehlungen, wochenstand,
  montag, plusTage, umwandlung, sitzungen, wochenNachtragen, wochen };

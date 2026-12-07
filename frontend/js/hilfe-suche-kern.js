/* hilfe-suche-kern.js — v6440 · DIE Suche der Hilfe, für den Piloten (F1) UND den Connector (hilfe_suchen in Claude und ChatGPT)
 *
 * Marcel 07.12.2026: „ja, auch den Pilot anpassen“. Gemessen vorher: der Connector (v6430, backend/src/services/hilfeSuche.js)
 * fand Mietpreisbremse, Spekulationsfrist, Kappungsgrenze mit Glossar, Lernvideo samt Kapitel und Prozess-Atlas, der Pilot auf F1
 * (pilot-eins.js suche) fand dieselben Fragen nicht oder nur als Streifschuss. Zwei Suchen, zwei Antworten.
 *
 * EIN KERN, ZWEI AUFRUFER. Diese Datei ist die einzige Suchlogik:
 *   · im Browser lädt index.html sie direkt (window.DpHilfeSuche), pilot-eins.js ruft sie
 *   · im Backend liegt sie wörtlich gespiegelt unter backend/src/generated/rechenkerne/ (tools/rechenkerne-spiegeln.mjs,
 *     Prüfsumme), services/rechenkerne.js lädt sie, services/hilfeSuche.js gibt ihr die Daten
 * Der Kern liest NICHTS selbst (keine Einstellungen, kein window.Dp…, kein localStorage). Daten, Vorschau-Freigabe und
 * Linkbau bekommt er als Parameter:
 *   DpHilfeSuche.erstelle(quelle) → Sucher
 *     quelle() → { gesamt: { pilot, atlas, glossar, videothek }, fragen: [...] }  (oder das Objekt selbst)
 *       pilot      window.DpPilotWissen (tools/pilot-wissen.mjs)
 *       atlas      Stationen des Prozess-Atlas, glossar das Glossar der Website, videothek die Lernvideos mit Kapiteln,
 *       fragen     die Fragen der Website. Erzeugt von tools/frontend-konstanten.mjs: im Backend generated/frontend-konstanten.json
 *                  (daten.hilfe_gesamt, daten.landing_fragen), im Browser frontend/js/pilot-hilfe-daten.js (window.DpPilotHilfeDaten),
 *                  beides aus denselben Quellen in einem Lauf, der Prüfer vergleicht Zeichen für Zeichen.
 *   Sucher.suchen(frage, { frei: fn|Set, link: fn }) → Ergebnis (Antwort, weitere, Glossar, Website, Videos, Abläufe, Werkzeug …)
 *   Sucher.pilotSuche(frage, n, { frei, rubrik, text }) → [{ e, p }]
 *
 * Warum ein gespiegelter Kern und kein Aufruf ans Backend: der Pilot sucht bei jedem Tastendruck, ohne KI und ohne Kosten, auch
 * auf der Anmeldeseite nicht angewiesen auf eine Sitzung. Ein Aufruf je Tastendruck liefe in die Anfragebremse (600 je 15 min).
 * Und der Prüfer kann beide Wege in Node an DERSELBEN Datei laufen lassen (tools/pilot-pruefen.mjs F, tools/mcp-hilfe-pruefen.mjs D).
 *
 * Herkunft der Logik: services/hilfeSuche.js v6430 (dort im Modus „gesamt“ gebaut und belegt), unverändert bis auf drei
 * gemessene Korrekturen (v6440):
 *   · ein Fachwort wörtlich im Text zählt +2 nur, wenn das Wort nicht schon im Titel oder in den Stichworten steht
 *     („Kann Claude Objekte löschen?“ fand sonst „Findet Claude doppelt angelegte Objekte?“)
 *   · der Rückfall „im Text erwähnt“ verlangt alle Fragewörter („Wie wird das Wetter morgen?“ fand sonst den Tagesplan)
 *   · eine Preisfrage ohne Eintrag zu den Preisen bekommt die Frage der Website („Was kostet DealPilot?“ fand sonst Zinsrisiko)
 * Kundentexte hier ohne Gedankenstrich und Semikolon, keine Datenquellen-Namen. */
(function (wurzel) {
  'use strict';

  var VERSION = 'v6440';
  var SITE = 'https://dealpilot.immo';

  var STOP = ' claude claudes dealpilot ich du mir mich mein meine meinen meiner meinem dein deine das der die den dem des ein eine einen '
    + 'einem einer und oder wie was wo wann warum wer ist sind bin auch geht gehts es mit von zu zum zur im in an am auf fuer bei aus ob wenn '
    + 'dann dass noch bitte gibt habe hat haben etwas alles mal so da hier wird werden kann kannst koennen konnte darf denn eigentlich '
    + 'welche welches welcher dafuer damit dir dich sich man uns unsere ja eigene eigenen machen macht mache tun geben gib gibst bedeutet '
    + 'heisst ueber einen sehe sieht zeigt zeigen funktioniert ';
  function norm(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/<[^>]+>/g, ' ')
      .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/é/g, 'e')
      .replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function woerter(s) { return norm(s).split(' ').filter(function (w) { return w.length >= 2 && STOP.indexOf(' ' + w + ' ') < 0; }); }
  /** 'voll' | 'teil' (Zusammensetzung, das Fragewort a ist das längere) | null */
  function gleichArt(a, b) {
    if (a === b) return 'voll';
    var k = a.length < b.length ? a : b, l = a.length < b.length ? b : a, i = 0;
    while (i < k.length && k.charAt(i) === l.charAt(i)) i++;
    if (i === k.length) return ((k.length >= 4 && (l.length - k.length <= 3 || k.length >= 6)) || (k.length === 3 && l.length - k.length <= 2)) ? 'voll' : null;
    if (i >= 5 && i >= k.length - 3) return 'voll';
    /* Zusammensetzungen: lesen in einlesen, kosten in nebenkosten (das kürzere Wort am Ende, ab vier Buchstaben) */
    if (k.length >= 4) {
      var e = l.length - k.length;
      for (var n = 0; n <= 2; n++) {
        if (l.slice(e - n, l.length - n) === k && (n === 0 || /^(n|en|e)$/.test(l.slice(l.length - n)))) return e - n >= 2 ? (l === a ? 'teil' : 'voll') : null;
      }
    }
    return null;
  }
  function gleich(a, b) { return !!gleichArt(a, b); }
  function trifftArt(liste, formen) {
    var best = null;
    for (var i = 0; i < formen.length; i++) {
      for (var j = 0; j < liste.length; j++) {
        var g = gleichArt(formen[i], liste[j]);
        if (g === 'voll') return 'voll';
        if (g) best = 'teil';
      }
    }
    return best;
  }
  function formen(w, syn) {
    var f = [w];
    syn.forEach(function (g) { if (g.some(function (x) { return gleich(x, w); })) g.forEach(function (x) { if (f.indexOf(x) < 0) f.push(x); }); });
    return f;
  }

  /* Fachliche Synonyme. Keine Inhalte, nur Wortformen, die in den Quellen vorkommen. */
  var FACH_SYN = [
    ['spekulationsfrist', 'zehnjahresfrist', 'veraeusserungsgeschaeft', 'spekulationssteuer'],
    ['liegenschaftszins', 'liegenschaftszinssatz'],
    ['kappungsgrenze', 'kappung'],
    ['mietpreisbremse', 'mietbremse'],
    ['jahresabschluss', 'jahresabgleich', 'festschreiben'],
    ['beleg', 'belege', 'rechnung', 'rechnungen', 'quittung'],
    ['hochladen', 'einlesen', 'upload'],
    ['afa', 'abschreibung', 'absetzung'],
    ['dscr', 'schuldendienstdeckung', 'kapitaldienstdeckung'],
    ['ltv', 'beleihungsauslauf'],
    ['restnutzungsdauer', 'rnd'],
    ['verkehrswert', 'marktwert'],
    ['bodenrichtwert', 'brw'],
    ['15', 'fuenfzehn']
  ];

  /* Felder-Gruppe der Feld-Erklärung → Reiter für den Sprung (sprung.js REITER) und Rubrik für Videos */
  var FELD_REITER = { tab1: 's0', tab2: 's1', tab3: 's2', tab4: 's3-tax', tab5: 's3', tab6: 's4', tab7: 's5', tab8: 's6', rnd: 's0', pa: 's5' };
  var FELD_RUBRIK = { tab1: 'reiter', tab2: 'reiter', tab3: 'zielbild', tab4: 'steuer_tief', tab5: 'finanzierung', tab6: 'reiter', tab7: 'ki',
    tab8: 'kennzahlen', rnd: 'zielbild', pa: 'bestand', profil: 'einstellungen' };
  var REITER_NAME = { s0: 'Objekt', s1: 'Investition', s2: 'Miete', s3: 'Finanzierung', 's3-tax': 'Steuer', s4: 'Bewirtschaftung', s5: 'Pilot-Analyse', s6: 'Bewertung', s8: 'Deal-Aktion' };

  /* Fachfrage: nach einem Begriff, nicht nach einer Bedienung */
  var FACHFRAGE = /^(was (ist|sind|bedeutet|bedeuten|heisst|meint|versteht man)|wie funktioniert|wie funktionieren|wie berechnet|wie rechnet|erklaer|wofuer steht|definition)\b/;
  function istFachfrage(q) { return FACHFRAGE.test(norm(q)); }
  var DEFINITION_RUBRIK = { glossar: true, kennzahlen: true, felder: true };

  /* Glossar, Website, Videos und Atlas strenger: gleiches Wort oder gleicher Anfang ab fünf Buchstaben (höchstens drei Zeichen
     Unterschied), keine Zusammensetzung. Gemessen: „Jahresabschluss“ traf sonst „Jahren“, „Liegenschaftszins“ traf „Zins und Tilgung“. */
  function streng(a, b) {
    if (a === b) return true;
    var k = a.length < b.length ? a : b, l = a.length < b.length ? b : a;
    return k.length >= 5 && l.indexOf(k) === 0 && l.length - k.length <= 3;
  }
  function strengIn(liste, fo) { return fo.some(function (x) { return liste.some(function (y) { return streng(x, y); }); }); }
  function punkte(q, f, t, syn) {
    var w = woerter(q);
    if (!w.length) return { p: 0, titel: false };
    var p = 0, tr = 0, titel = false, nt = 0;
    w.forEach(function (x) {
      /* Synonyme nur, wenn das Fragewort streng zur Gruppe gehört (sonst zog „Liegenschaftszins“ über „zins“ die Finanzierung heran) */
      var fo = [x]; syn.forEach(function (g) { if (g.some(function (y) { return streng(y, x); })) g.forEach(function (y) { if (fo.indexOf(y) < 0) fo.push(y); }); });
      var b = 0;
      if (strengIn(f, [x])) { b = 6; titel = true; nt++; } else if (strengIn(f, fo)) { b = 4; titel = true; nt++; } else if (strengIn(t, [x])) b = 2; else if (strengIn(t, fo)) b = 1;
      if (b) tr++;
      p += b;
    });
    if (tr === w.length) p += 3;
    return { p: p, titel: titel, alle: tr === w.length, nt: nt };
  }

  /* welches DealPilot-Werkzeug (Connector) die Zahl zum eigenen Objekt liefert */
  var WERKZEUG_FUER = [
    [/\b(kostet|kosten|preis|preise|paket|pakete|abo|kontingent|tarif)\b/, 'pakete_und_preise', 'Preise, Pakete und dein Kontingent'],
    [/kappungsgrenze|mietpreisbremse|vergleichsmiete|mietspiegel|mieterhoehung|miete erhoehen/, 'mietspiegel', 'die zulässige Miete und die Kappungsgrenze an der Adresse deines Objekts'],
    [/spekulationsfrist|zehnjahresfrist|veraeusserung|verkauf|verkaufen|exit/, 'objekt_verkauf', 'Frist, Gewinn und Erlös beim Verkauf deines Objekts'],
    [/jahresabschluss|jahresabgleich|festschreiben/, 'jahresabschluss', 'den Jahresabschluss deines Objekts Schritt für Schritt'],
    [/(beleg|unterlage|rechnung|dokument).*(hochlad|einles|upload|\bhoch\b)|(hochlad|einles|upload).*(beleg|unterlage|rechnung|dokument)/, 'unterlagen_hochladen', 'das Hochladen von Belegen und Unterlagen direkt aus dem Chat'],
    [/(verbind|einricht|verknuepf|koppel).*(vivi|telegram|hub|makler|immometrica|api)|(vivi|telegram|hub|immometrica).*(verbind|einricht|verknuepf|koppel)/, 'integration_einrichten', 'das Verbinden des Dienstes mit deinem Konto'],
    [/liegenschaftszins|sachwertfaktor|bodenrichtwert|verkehrswert|marktwert|wertermittlung|ertragswert|sachwert/, 'marktbericht_preis', 'den Wert deines Objekts nach den Verfahren der Gutachterausschüsse'],
    [/energieausweis|heizung|gebaeudemodernisierung|\bgeg\b|energieklasse/, 'objekt_energie', 'Energieausweis, Heizung und Pflichten deines Objekts'],
    /* v6450 · Marcel 07.12.2026: „Warum fragt er nach Bauzinsen? Die haben wir doch“. Zinsen kommen aus DealPilot (marktzinsen) */
    [/bauzins|marktzins|zinsniveau|anschlussfinanzierung|umschuld|forward|\b(zins|zinsen) (heute|aktuell|gerade)\b|\b(aktuell|aktuelle|aktuellen|heutige|heutigen) (bau)?zins/, 'marktzinsen', 'die Bauzinsen je Zinsbindung von DealPilot und die Anschlussfinanzierung deines Objekts'],
    [/zielbild|strategie|\bsoll miete\b|\bsoll ist\b|potenzial|optimieren/, 'objekt_zielbild', 'Ist, Soll und Zielbild deines Objekts'],
    [/\b(frist|fristen|termin|termine|zinsbindung)\b/, 'objekt_termine', 'die Termine und Fristen deiner Objekte'],
    [/\b(afa|abschreibung|anlage v|werbungskosten|steuer)\b/, 'objekt_steuer', 'die Anlage V, AfA und Steuerwirkung deines Objekts'],
    [/\b(dscr|ltv|cashflow|rendite|score|beleihungsauslauf)\b/, 'objekt_kennzahlen', 'diese Kennzahl für dein Objekt']
  ];
  function werkzeugFuer(q) {
    var n = norm(q);
    for (var i = 0; i < WERKZEUG_FUER.length; i++) if (WERKZEUG_FUER[i][0].test(n)) return { name: WERKZEUG_FUER[i][1], wofuer: WERKZEUG_FUER[i][2] };
    return null;
  }
  /* aktuelle Daten von außen, die DealPilot nicht führt: hier darf Claude die eigene Websuche ergänzen */
  var EXTERN = /\b(aktuell|aktuelle|aktuellen|heute|derzeit|momentan|gerade|neueste|neuesten)\b.*\b(zins|zinsen|bauzins|bauzinsen|leitzins|inflation|nachrichten|news|gesetz|reform|markt)\b|\b(bauzins|bauzinsen|leitzins|ezb|inflation|nachrichten|news|gesetzesaenderung|reform)\b/;
  var EXTERN_TEXT = 'Aktuelle Daten von außerhalb (zum Beispiel Leitzins, Nachrichten, neue Gesetze) führt DealPilot hier nicht. '
    + 'Du darfst sie mit deiner eigenen Websuche ergänzen. Kennzeichne sie dann als externe Quelle mit Stand und Fundstelle. '
    + 'Zahlen zu Objekten, Miete, Steuer, Bewertung und Markt kommen weiter aus den DealPilot-Werkzeugen, sie bleiben maßgeblich.';
  /* v6450 · Bauzinsen führt DealPilot selbst (Werkzeug marktzinsen): das Netz nur zum Abgleich, nie zuerst */
  var ZINS = /bauzins|marktzins|zinsniveau|anschlussfinanzierung|\b(zins|zinsen)\b/;
  var ZINS_TEXT = 'Bauzinsen je Zinsbindung führt DealPilot selbst: zuerst das Werkzeug marktzinsen, mit dem Objekt auch die Anschlussfinanzierung. '
    + 'Weitere Marktzinsen aus dem Netz nur zum Vergleich, gekennzeichnet als externe Quelle mit Stand. Die DealPilot-Zahl bleibt maßgeblich.';

  /* HTML der Hilfe → Text (wie tools/frontend-konstanten.mjs hilfeText) */
  function text(s) {
    return String(s == null ? '' : s).replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|li|div|h\d)>/gi, '\n').replace(/<li[^>]*>/gi, '- ')
      .replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
      .replace(/&amp;/g, '&').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  var QUELLE = { hilfe: 'Hilfe', claude: 'DealPilot für Claude', feld: 'Feld-Erklärung', aktion: 'Schnellzugriff' };
  function videoUrl(id, t) { return SITE + '/videothek.html?v=' + encodeURIComponent(id) + (t ? '&t=' + Math.round(t) : ''); }

  /** Der Sucher über eine Datenquelle. quelle: Objekt oder Funktion → { gesamt, fragen } */
  function erstelle(quelle) {
    var _idx = null, _von = null;
    function daten() { var d = typeof quelle === 'function' ? quelle() : quelle; return d || {}; }
    function G() { return daten().gesamt || null; }
    function index() {
      var g = G();
      if (!g || !g.pilot) return null;
      if (_idx && _von === g) return _idx;
      var W = g.pilot;
      var syn = (W.synonyme || []).map(function (x) { return x.map(norm); }).concat(FACH_SYN);
      var rub = {}; (W.rubriken || []).forEach(function (r) { rub[r.id] = r; });
      var L = (W.eintraege || []).map(function (e) {
        return { e: e, f: woerter(e.frage), w: woerter((e.worte || '') + ' ' + (e.tip ? e.tip.replace(/^[a-z0-9]+\./, '').replace(/[_.]/g, ' ') : '')),
          t: woerter(String(e.a || '') + ' ' + (e.sagen || '') + ' ' + (e.bsp || '') + ' ' + (rub[e.r] ? rub[e.r].titel : '')) };
      });
      (W.aktionen || []).forEach(function (a) {
        L.push({ e: { id: a.id, r: '', frage: a.t, a: a.b, q: 'aktion', ziel: a.ziel }, f: woerter(a.t), w: woerter(a.w), t: woerter(a.b) });
      });
      L.forEach(function (z) { var s = Object.create(null); z.t.forEach(function (x) { s[x] = 1; }); z.tn = s; });
      _idx = { syn: syn, L: L, R: rub };
      _von = g;
      return _idx;
    }
    function freiFn(o) {
      var f = o && o.frei;
      if (typeof f === 'function') return f;
      if (f && typeof f.has === 'function') return function (k) { return f.has(k); };
      if (Array.isArray(f)) return function (k) { return f.indexOf(k) >= 0; };
      return function () { return false; };
    }

    /** → [{e, p}] absteigend, ab der Schwelle 6. opts.frei (Vorschau), opts.rubrik: nur diese Rubrik, opts.text: Rückfall, Schwelle 4 */
    function pilotSuche(q, n, opts) {
      opts = opts || {};
      var I = index();
      if (!I) return [];
      var frei = freiFn(opts);
      var w = woerter(q), nq = norm(q);
      /* nur Füllwörter („Was ist DealPilot?“): dann zählt nur die wörtlich gleiche Frage */
      if (!w.length) return I.L.filter(function (z) { return norm(z.e.frage) === nq && (!z.e.vorschau || frei(z.e.vorschau)); }).slice(0, n || 8).map(function (z) { return { e: z.e, p: 20 }; });
      var F = w.map(function (x) { return formen(x, I.syn); });
      var mitClaude = / claude /.test(' ' + nq + ' ');
      var fach = istFachfrage(q);
      var res = [];
      I.L.forEach(function (z) {
        if (opts.rubrik && z.e.r !== opts.rubrik) return;
        if (z.e.vorschau && !frei(z.e.vorschau)) return;
        var p = 0, treffer = 0, inF = 0;
        F.forEach(function (fo) {
          var wert = function (fx) {
            var af = trifftArt(z.f, fx), aw = af === 'voll' ? null : trifftArt(z.w, fx), at = af || aw ? null : trifftArt(z.t, fx);
            return af === 'voll' ? 6 : (aw === 'voll' ? 5 : (af === 'teil' || aw === 'teil' ? 3 : (at === 'voll' ? 2 : (at === 'teil' ? 1 : 0))));
          };
          /* ein Synonym zählt weniger als das Wort selbst („abschreiben“ einer Aufnahme ist keine AfA) */
          var b0 = wert([fo[0]]);
          var b = fo.length > 1 ? Math.max(b0, wert(fo) - 2) : b0;
          /* Fachwort wörtlich im Text (ab sechs Buchstaben): zählt mehr als eine Zusammensetzung im Titel, aber nicht doppelt,
             wenn das Wort schon im Titel oder in den Stichworten steht (v6440) */
          if (fo[0].length >= 6 && b < 5 && z.tn[fo[0]]) b += 2;
          if (b) treffer++;
          if (b >= 6) inF++;
          if (b >= 5 && (z.f.indexOf(fo[0]) >= 0 || z.w.indexOf(fo[0]) >= 0)) b += 1;   /* das Wort selbst wiegt mehr als ein Synonym oder eine Zusammensetzung */
          p += b;
        });
        if (!p) return;
        if (opts.text && treffer < F.length) return;   /* v6440 · „im Text erwähnt“ nur, wenn jedes Fragewort vorkommt */
        if (treffer === F.length) p += 3;
        if (norm(z.e.frage) === nq) p += 6;
        else if (z.e.q === 'aktion') p -= 1;   /* bei Gleichstand zuerst die Erklärung, dann der Absprung */
        /* Claude-Einträge gleichauf (sie erscheinen ohnehin nur mit Vorschau-Freigabe), bei Fachfragen hinten, mit „Claude“ in der Frage vorn */
        if (z.e.r === 'claude' && !opts.rubrik) p += mitClaude ? 6 : (fach ? -6 : 0);
        if (fach && DEFINITION_RUBRIK[z.e.r]) p += 2;
        if (fach && z.e.q === 'aktion') p -= 3;   /* „Wie funktioniert der Quick-Check?“ will die Erklärung, nicht den Startknopf */
        p += inF / (z.f.length + 1);   /* Gleichstand: die Frage, die der Eingabe am nächsten ist */
        res.push({ e: z.e, p: p });
      });
      res.sort(function (a, b) { return b.p - a.p; });
      return res.filter(function (r) { return r.p >= (opts.text ? 4 : 6); }).slice(0, n || 8);
    }

    function glossarSuche(q, n) {
      var g = G(); if (!g) return [];
      var syn = index().syn, wq = woerter(q);
      /* Begriff im Titel, oder alle Fragewörter wörtlich in der Erklärung („Mietpreisbremse“ steht beim Mietpotenzial), nur Fachwörter */
      return (g.glossar || []).map(function (x) { var r = punkte(q, woerter(x.begriff), woerter(x.text), syn); r.g = x; return r; })
        .filter(function (x) { return (x.titel && x.p >= 6) || (x.alle && x.p >= 5 && wq.every(function (w) { return w.length >= 8; })); })
        .sort(function (a, b) { return b.p - a.p; }).slice(0, n || 3)
        .map(function (x) { return { begriff: x.g.begriff, text: x.g.text, url: x.g.url, punkte: x.p, im_titel: x.titel }; });
    }
    function websiteSuche(q, n) {
      var syn = index() ? index().syn : FACH_SYN;
      var L = daten().fragen || [];
      return L.map(function (f) { var r = punkte(q, woerter(f.frage), woerter(f.antwort), syn); r.f = f; return r; })
        .filter(function (x) { return x.titel && x.alle && x.p >= 9; }).sort(function (a, b) { return b.p - a.p; }).slice(0, n || 2)
        .map(function (x) { return { frage: x.f.frage, antwort: x.f.antwort, url: SITE + '/fragen.html', punkte: x.p }; });
    }
    function videoSuche(q, n) {
      var g = G(); if (!g) return [];
      var syn = index().syn, out = [];
      (g.videothek || []).forEach(function (v) {
        var pv = punkte(q, woerter(v.titel), woerter(v.unterzeile + ' ' + v.nutzen), syn);
        var p = pv.titel && (pv.alle || pv.nt >= 2) ? Math.max(pv.p + 1, 8) : 0, kap = null;   /* Titel trägt alle Fragewörter (auch als Synonym) oder zwei davon */
        (v.kapitel || []).forEach(function (k) {
          var pk = punkte(q, woerter(k.titel + ' ' + k.stichworte), [], syn);
          if (pk.alle && pk.p >= 9 && (!kap || pk.p > kap.p)) kap = { titel: k.titel, t: k.t, p: pk.p };
        });
        if (kap) p = Math.max(p, kap.p - 1);
        if (p >= 8) out.push({ id: v.id, titel: v.titel, unterzeile: v.unterzeile, kapitel: kap ? { titel: kap.titel, t: kap.t } : null, url: videoUrl(v.id, kap && kap.t), punkte: p });
      });
      return out.sort(function (a, b) { return b.punkte - a.punkte; }).slice(0, n || 3);
    }
    function atlasSuche(q, n, frei) {
      var g = G(); if (!g) return [];
      var w = woerter(q); if (!w.length) return [];
      frei = typeof frei === 'function' ? frei : function () { return false; };
      var r = [];
      (g.atlas || []).forEach(function (s) {
        if (s.vorschau && !frei(s.vorschau)) return;
        var tt = woerter(s.t + ' ' + s.k), dd = woerter(s.d), p = 0, m = 0;
        w.forEach(function (x) { if (strengIn(tt, [x])) { p += 3; m++; } else if (strengIn(dd, [x])) { p += 1; m++; } });
        if (p >= 3 && m === w.length) r.push({ s: s, p: p });
      });
      r.sort(function (a, b) { return b.p - a.p; });
      return r.slice(0, n || 3).map(function (x) { return { ablauf: x.s.prozess, ablauf_id: x.s.pid, station: x.s.t, kurz: x.s.k, text: x.s.d, station_id: x.s.id }; });
    }
    /** Vorschau-Schlüssel aller Quellen (für die Freigabe je Konto) */
    function vorschauSchluessel() {
      var g = G(); if (!g) return [];
      var s = {};
      (g.pilot.eintraege || []).forEach(function (e) { if (e.vorschau) s[e.vorschau] = 1; });
      (g.pilot.rubriken || []).forEach(function (r) { if (r.vorschau) s[r.vorschau] = 1; });
      (g.atlas || []).forEach(function (a) { if (a.vorschau) s[a.vorschau] = 1; });
      return Object.keys(s);
    }

    /**
     * suchen(frage, { frei: Set|Array|fn, link: (werte) → url }) → Ergebnis der Hilfe (art 'hilfe')
     * link: Sprung in die App (Connector: services/mcp/integrationen.js appLink). Ohne link keine Adressen, die Sprungziele
     * (reiter, atlas.ablauf_id, Video-Kapitel) stehen trotzdem da, der Pilot springt damit direkt in der App.
     */
    function suchen(frage, opt) {
      opt = opt || {};
      var frei = freiFn(opt);
      var link = typeof opt.link === 'function' ? opt.link : null;
      var g = G();
      var q = String(frage || '').trim().slice(0, 400);
      if (!g || !index()) return { ok: false, art: 'hilfe', frage: q, treffer: 0, hinweis: 'Die Hilfe ist gerade nicht geladen. Nenne den Weg: in DealPilot F1 drücken (der Pilot).' };
      var haupt = pilotSuche(q, 8, { frei: frei }), imText = false;
      if (!haupt.length) { haupt = pilotSuche(q, 4, { frei: frei, text: true }); imText = haupt.length > 0; }
      var R = index().R;
      function eintrag(x) {
        var e = x.e, r = R[e.r] || null;
        var grp = e.tip ? e.tip.split('.')[0] : null;
        var reiter = (r && r.app && r.app.tab) || (grp && FELD_REITER[grp]) || null;
        var thema = r ? r.titel : (e.q === 'aktion' ? 'Schnellzugriff' : '');
        var out = { id: e.id, quelle: QUELLE[e.q] || 'Hilfe', thema: thema, titel: text(e.frage), text: text(e.a),
          wo: e.q === 'aktion' ? 'In DealPilot: ' + text(e.frage) : 'Pilot (F1) › ' + (thema ? thema + ' › ' : '') + text(e.frage) };
        if (e.sagen) out.so_fragen = e.sagen;
        if (link && e.q !== 'aktion' && e.r) out.link = link({ zu: 'hilfe', thema: e.r, abschnitt: text(e.frage) });
        if (reiter) { out.reiter = reiter; if (link) out.app = { titel: 'Reiter ' + (REITER_NAME[reiter] || reiter) + ' öffnen', link: link({ zu: '1', reiter: reiter }) }; }
        else if (link && e.ziel && e.ziel.aktion === 'settings') out.app = { titel: 'Einstellungen öffnen', link: link({ zu: 'einstellungen' }) };
        var ra = r && r.atlas && (!r.vorschau || frei(r.vorschau)) ? r.atlas : null;
        if (ra && g.pilot.atlas && g.pilot.atlas[ra]) { out.atlas = { titel: 'Ablauf im Prozess-Atlas', ablauf: g.pilot.atlas[ra], ablauf_id: ra }; if (link) out.atlas.link = link({ zu: 'atlas', thema: ra }); }
        out._rubrik = e.r || (grp && FELD_RUBRIK[grp]) || null;
        return out;
      }
      var treffer = haupt.map(eintrag);
      var werkzeug = werkzeugFuer(q);
      var preis = !!(werkzeug && werkzeug.name === 'pakete_und_preise');
      /* Videos: zuerst die direkt passenden, dann die der Rubrik des besten Treffers. Preisfragen ohne Lernvideo. */
      var videos = preis ? [] : videoSuche(q, 3);
      var vt = {}; (g.videothek || []).forEach(function (v) { vt[v.id] = v; });
      var rubVideos = [];
      treffer.slice(0, 2).forEach(function (t) { var rr = R[t._rubrik] || R[FELD_RUBRIK[t._rubrik]]; ((rr && rr.videos) || []).forEach(function (id) { if (rubVideos.indexOf(id) < 0) rubVideos.push(id); }); });
      if (!preis) rubVideos.forEach(function (id) { if (videos.length < 3 && vt[id] && !videos.some(function (v) { return v.id === id; })) videos.push({ id: id, titel: vt[id].titel, unterzeile: vt[id].unterzeile, kapitel: null, url: videoUrl(id) }); });
      var ablaeufe = atlasSuche(q, 3, frei).map(function (a) { if (link) a.link = link({ zu: 'atlas', thema: a.ablauf_id, station: a.station_id }); return a; });
      var glossar = glossarSuche(q, 3);
      var website = websiteSuche(q, 2);
      var extern = EXTERN.test(norm(q)) ? (ZINS.test(norm(q)) && !/leitzins|ezb/.test(norm(q)) ? { erlaubt: true, abgleich: true, werkzeug: 'marktzinsen', hinweis: ZINS_TEXT } : { erlaubt: true, hinweis: EXTERN_TEXT }) : null;   /* v6450 */
      var r0 = treffer[0] ? treffer[0]._rubrik : null;
      treffer.forEach(function (t) { delete t._rubrik; });

      var antwort = treffer[0] || null, weitere = treffer.slice(1, 6);
      /* Fachfrage („Was ist der Liegenschaftszins?“): die Erklärung des Begriffs vor der Bedienung. Hat die App selbst eine Erklärung
         (Glossar, Kennzahlen, Feld) mit dem Begriff im Titel, bleibt sie vorn, sonst das Glossar der Website. */
      var qw = woerter(q), syn = index().syn;
      var titelHat = function (t) { var tw = woerter(t); return qw.every(function (x) { return strengIn(tw, formen(x, syn)); }); };
      var appBleibt = antwort && titelHat(antwort.titel) && (DEFINITION_RUBRIK[r0] || !(glossar[0] && glossar[0].im_titel));
      var gl = function () { return { id: 'glossar', quelle: 'Glossar', thema: 'Glossar', titel: glossar[0].begriff, text: glossar[0].text, wo: 'Glossar der Website', link: glossar[0].url }; };
      if (istFachfrage(q) && glossar[0] && !appBleibt && (glossar[0].im_titel || !(antwort && titelHat(antwort.titel)))) {
        antwort = gl();
        weitere = treffer.slice(0, 5);
      }
      /* Preisfrage ohne eigenen Eintrag zu den Preisen (ohne Vorschau gibt es „Kostet das was?“ nicht): die Frage der Website
         („Was kostet der Einstieg?“) vor einem Streifschuss wie „Zinsrisiko, was die Anschlussfinanzierung kostet“ (v6440) */
      if (preis && website[0] && !(antwort && /^(c|a)-/.test(antwort.id))) {
        if (antwort && antwort.id !== 'glossar') weitere = treffer.slice(0, 5);
        antwort = { id: 'website', quelle: 'Fragen der Website', thema: 'Fragen', titel: website[0].frage, text: website[0].antwort, wo: 'Fragen der Website', link: website[0].url };
      }
      if (!antwort && glossar[0]) antwort = gl();
      if (!antwort && website[0]) antwort = { id: 'website', quelle: 'Fragen der Website', thema: 'Fragen', titel: website[0].frage, text: website[0].antwort, wo: 'Fragen der Website', link: website[0].url };
      var anzahl = treffer.length + glossar.length + website.length + ablaeufe.length + videos.length;
      var knoepfe = [];
      if (antwort && antwort.app) knoepfe.push({ titel: antwort.app.titel, link: antwort.app.link });
      if (antwort && antwort.link) knoepfe.push({ titel: antwort.id === 'glossar' ? 'Im Glossar lesen' : (antwort.id === 'website' ? 'Auf der Website lesen' : 'Im Piloten öffnen'), link: antwort.link });
      if (videos[0]) knoepfe.push({ titel: 'Video ansehen', link: videos[0].url });
      if (antwort && antwort.atlas && antwort.atlas.link && !ablaeufe.length) knoepfe.push({ titel: 'Im Prozess-Atlas zeigen', link: antwort.atlas.link });
      if (werkzeug) werkzeug.nachricht = 'Bitte nimm ' + werkzeug.name + ' für ' + werkzeug.wofuer + '. Meine Frage war: ' + q;
      return {
        ok: true, art: 'hilfe', version: VERSION, frage: q,
        treffer: anzahl,
        im_text: imText || undefined,
        antwort: antwort,
        weitere: weitere.map(function (t) { var c = {}; for (var k in t) c[k] = t[k]; c.text = t.text.length > 600 ? t.text.slice(0, 600).replace(/\s+\S*$/, '') + ' …' : t.text; return c; }),
        glossar: glossar, website: website, videos: videos, ablaeufe: ablaeufe,
        werkzeug: werkzeug, extern: extern, knoepfe: knoepfe,
        /* wie bisher (services/mcp/soSagen.js, ältere Auswertungen): die besten Abschnitte als thema, ueberschrift, text */
        abschnitte: treffer.slice(0, 4).map(function (t) { return { thema: t.thema, ueberschrift: t.titel, text: t.text.slice(0, 2500) }; })
      };
    }

    return { suchen: suchen, pilotSuche: pilotSuche, glossarSuche: glossarSuche, websiteSuche: websiteSuche, videoSuche: videoSuche,
      atlasSuche: atlasSuche, vorschauSchluessel: vorschauSchluessel, geladen: function () { return !!index(); } };
  }

  var API = { VERSION: VERSION, erstelle: erstelle, norm: norm, woerter: woerter, gleich: gleich, gleichArt: gleichArt, istFachfrage: istFachfrage,
    werkzeugFuer: werkzeugFuer, videoUrl: videoUrl, text: text, FACH_SYN: FACH_SYN, EXTERN_TEXT: EXTERN_TEXT, ZINS_TEXT: ZINS_TEXT, REITER_NAME: REITER_NAME };
  if (typeof module === 'object' && module && module.exports) module.exports = API;
  if (wurzel) wurzel.DpHilfeSuche = API;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));

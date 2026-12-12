'use strict';
/* ═══════════════════════════════════════════════════════════════════════
   ONBOARDING · v1740 — das Grund-Setup vor dem Rundgang
   ═══════════════════════════════════════════════════════════════════════
   Marcel am 01.10.2026:

     „Ich würde es jetzt wichtig finden, dass wenn sich ein Kunde das erste
      Mal anmeldet, dass er vor dem Rundgang einmal gefragt wird, welches
      Aussehen er haben möchte … und dass man ihn einmal die
      Grundeinstellungen setzen lässt … Wir aber auch immer sagen: Das
      kannst du später auch in den Einstellungen machen."

   ── WAS HIER NICHT NEU GEBAUT WIRD ────────────────────────────────────
   Nichts von dem, was dieses Modal speichert, bekommt einen eigenen
   Speicher. Es schreibt in die drei, die es schon gibt:

     Aussehen      `DealPilotLayout.setze()` + `DealPilotKartenVariante`
     Stammdaten    `Settings.save()`            (dp_user_settings)
     Rechenwerte   `DealPilotInvestmentProfile` (dp_investment_profile)

   > Ein Einrichtungsassistent, der eigene Werte hält, erzeugt ein zweites
   > Gedächtnis neben den Einstellungen. Spätestens beim ersten Ändern in
   > den Einstellungen weiß dann niemand mehr, welcher Wert gilt.

   Deshalb ist dieses Modul eine OBERFLÄCHE auf vorhandene Speicher, kein
   eigener Zustand. Wer einen Schritt überspringt, behält exakt die
   Vorbelegung, die er ohne dieses Modal auch gehabt hätte.

   ── WARUM VOR DEM RUNDGANG ────────────────────────────────────────────
   Der Rundgang zeigt die Oberfläche. Welche Oberfläche das ist, entscheidet
   das Aussehen — eine Tour durch die Aktenmappe sieht anders aus als eine
   durch den Tower. Erst einrichten, dann zeigen.
   ═══════════════════════════════════════════════════════════════════════ */

window.DealPilotOnboarding = (function () {

  var FERTIG_KEY = 'dp_onboarding_done_v1';
  var SCHRITT_KEY = 'dp_onboarding_step';

  /* ── Die Aussehen-Wahl ──────────────────────────────────────────────
     Marcel: „Standardmäßig würde ich bei Aktenmappe, Kanzlei und Tower
     dann halt einfach die Bordkarte dort nehmen als Objektkarten."

     ── v2083 · AKTENMAPPE IST DIE VORGABE (Backlog N60.21) ───────────
     Marcel am 10.10.2026: „Ich würde gerne, dass wir das Standard-Design
     … auf die Aktenmappe legen. Den könnte man dann auch oben
     reinsetzen: Aktenmappe, Standard." Dazu die Objektkarte als
     **Datenzeile**.

     Geändert hat sich damit DREIERLEI:
       1. Aktenmappe steht an ERSTER Stelle — die Reihenfolge ist die
          erste Empfehlung, noch vor jeder Markierung.
       2. Sie trägt `standard: true` und ist vorausgewählt (`_wahl`
          startet auf 'v1b'). Vorher stand dort `null`, also musste der
          Nutzer aktiv etwas wählen, bevor es weiterging.
       3. Ihre Objektkarte ist `datenzeile`, nicht mehr `bordkarte`.

     Die anderen drei behalten die Bordkarte — Marcels Satz von damals
     galt für „Aktenmappe, Kanzlei und Tower", und für zwei davon gilt
     er weiter. Für die Aktenmappe ist er durch die neue Vorgabe
     ersetzt.                                                            */
  var KARTENSTIL = 'buetten';   /* v2251: fuer jede Ansicht dieselbe */
  var AUSSEHEN = [
    { id: 'v1b', name: 'Aktenmappe', karte: 'bordkarte', standard: true,   /* v2216c: Marcel 14.10. - Auslieferung Aktenmappe mit Bordkarte */
      unter: 'Menü links, Reiter oben im Kopf',
      fuer: 'Wie eine Mappe mit Registern. Ruhig und vertraut.' },
    /* v3235 · Marcel 09.11.2026: „Unter Aussehen fällt DealPilot raus.“ Hier stand
       { id: '', name: 'DealPilot', karte: 'kennzahlen' } - beides ist nicht mehr waehlbar
       (layout-varianten.js, objektkarten-stil.js), das Einrichtungsfenster bietet es deshalb
       auch nicht mehr an. */
    { id: 'v2',  name: 'Kanzlei',    karte: 'bordkarte',
      unter: 'Navigation links, Aktionen rechts',
      fuer: 'Zwei Schienen: links wo du bist, rechts was du tun kannst.' },
    { id: 'v2b', name: 'Tower',      karte: 'bordkarte',
      unter: 'Aktionen links, Score und Ausgaben rechts',
      fuer: 'Alles im Blick wie im Cockpit, für den zweiten Bildschirm.' }
  ];

  /* Die Vorgabe steht an EINER Stelle und wird nicht zweimal genannt. */
  function _aussehenStandard() {
    var s = AUSSEHEN.filter(function (a) { return a.standard; })[0];
    return s ? s.id : '';
  }

  /* Die Beschriftung des Kartenstils kommt aus dem Modul, das ihn führt.
     v2083: hier stand hartkodiert „Objektkarten als Bordkarte" — auch
     für eine Variante, die etwas anderes setzt. Ein Text, der die
     Einstellung nicht kennt, beschreibt sie irgendwann falsch. */
  function _karteName(id) {
    if (!id) return null;
    try {
      var OK = window.DealPilotObjektkarte;
      if (OK && OK.stile && OK.stile[id] && OK.stile[id].name) return OK.stile[id].name;
    } catch (e) {}
    /* Rückfall: der Bezeichner selbst, groß geschrieben. */
    return id.charAt(0).toUpperCase() + id.slice(1);
  }

  /* ═══════════════════════════════════════════════════════════════════
     v1749 · DIE INVESTORTYPEN SIND DIE DEALSCORE-PROFILE
     ═══════════════════════════════════════════════════════════════════

     Marcel am 01.10.2026: „Die Investorentypen sind nicht die, die wir im
     DealPilot als Profile für den Investor DealScore hinterlegt haben."

     Er hat recht, und es war schlimmer. Gemessen:

       DealScore2.getPresets()   balanced · conservative · optimistic ·
                                 lage · cashflow · sicherheit        (6)
       onboarding INVESTORTYP    konservativ · ausgewogen · offensiv  (3)

     Nicht nur drei fehlten — die Schlüssel waren ANDERE (`konservativ`
     gegen `conservative`), „Offensiv" gibt es im DealScore gar nicht, und
     das Setup rief `setActivePreset()` NIE. Der Kunde wählte also einen
     Typ, und der Score rechnete weiter mit dem, was vorher dastand.

     > Derselbe Fehlertyp wie bei der Bordkarte in v1748b: ein Versprechen
     > im Einrichtungsfenster, für das kein Code existiert, der es einlöst.

     Deshalb wird die Liste jetzt **gelesen, nicht gepflegt** —
     `DealScore2.getPresets()` ist die einzige Quelle. Kommt dort ein
     siebtes Profil dazu, steht es hier von allein. Eine zweite Liste
     daneben läuft auseinander, sobald eine von beiden gepflegt wird.

     Was der DealScore NICHT trägt, sind DSCR, LTV und Eigenkapitalquote —
     das sind Finanzierungsgrenzen, keine Score-Gewichte. Diese Brücke
     steht hier, und nur sie: */
  var GRENZEN = {
    /* Die ersten drei sind die bisherigen Werte, unverändert übernommen. */
    conservative: { dscr: 1.35, ltv: 80, ek: 20, risk: 'Konservativ (sicherheitsorientiert)' },
    balanced:     { dscr: 1.20, ltv: 90, ek: 10, risk: 'Moderat (ausgewogen)' },
    optimistic:   { dscr: 1.05, ltv: 95, ek: 5,  risk: 'Chancenorientiert (höheres Risiko)' },
    /* ⚠ Die drei folgenden sind VORSCHLÄGE und von Marcel noch nicht
       abgenommen — sie standen bisher nirgends, weil es die Profile im
       Setup gar nicht gab. Sie sind aus der Beschreibung des jeweiligen
       Profils abgeleitet, nicht gemessen. */
    lage:         { dscr: 1.15, ltv: 85, ek: 15, risk: 'Moderat (ausgewogen)' },
    cashflow:     { dscr: 1.30, ltv: 85, ek: 15, risk: 'Moderat (ausgewogen)' },
    sicherheit:   { dscr: 1.40, ltv: 75, ek: 25, risk: 'Konservativ (sicherheitsorientiert)' }
  };

  /* Fällt der DealScore aus, bleibt das Setup bedienbar — mit genau dem
     einen Profil, das auch sonst die Vorbelegung ist. */
  function _profile() {
    var ps = null;
    try {
      if (window.DealScore2 && typeof window.DealScore2.getPresets === 'function') {
        ps = window.DealScore2.getPresets();
      }
    } catch (e) {}
    if (!ps || !ps.length) {
      return [{ id: 'balanced', name: 'Ausgewogen',
        unter: 'Der Mittelweg, die Vorbelegung, wenn du dich nicht festlegst.',
        dscr: 1.20, ltv: 90, ek: 10, risk: 'Moderat (ausgewogen)' }];
    }
    return ps.map(function (p) {
      var g = GRENZEN[p.key] || GRENZEN.balanced;
      return { id: p.key, name: p.label, unter: p.description || '',
               dscr: g.dscr, ltv: g.ltv, ek: g.ek, risk: g.risk };
    });
  }

  /* ═══ v1770 · DER DEFAULT WAR EIN TOTER SCHLUESSEL ═══════════════

     Hier stand `typ: 'ausgewogen'`. Das ist der Schluessel aus der Zeit
     VOR v1749, als das Setup eine eigene Dreierliste fuehrte. Die sechs
     echten Profile heissen `balanced`, `conservative`, `optimistic`,
     `lage`, `cashflow`, `sicherheit`.

     Gemessen am laufenden System (02.10.2026):

       DealScore2.getPresets()    6 Profile
       Default im Setup           "ausgewogen"
       in der Liste enthalten     NEIN

     Folge: `_profile().filter(x => x.id === _wahl.typ)` findet nichts,
     `if (t)` ist falsch, und WER DAS PROFIL-FENSTER OHNE KLICK
     DURCHLAEUFT, BEKOMMT WEDER FINANZIERUNGSGRENZEN NOCH EIN
     SCORE-PROFIL. Dazu war die Kachel "Ausgewogen" beim Oeffnen nie
     markiert, weil `_wahl.typ === t.id` nie zutraf.

     > v1749 hat die Liste richtig gemacht und den Default vergessen.
     > Eine halbe Umstellung ist schwerer zu finden als keine: die
     > Kacheln stimmen, also sieht alles richtig aus.

     Deshalb kommt der Default jetzt AUS der Liste und kann nicht mehr
     daneben liegen. */
  function _typDefault() {
    try {
      var ps = _profile();
      if (ps && ps.length) {
        /* `balanced` ist auch im DealScore die Vorbelegung
           (dealscore2.js, DEFAULT_PRESET_KEY). Fehlt sie, gilt das
           erste Profil der Liste — nie ein Literal von hier. */
        var b = ps.filter(function (x) { return x.id === 'balanced'; })[0];
        return (b || ps[0]).id;
      }
    } catch (e) {}
    return 'balanced';
  }

  var _schritt = 0, _ov = null;
  /* v2083: die Vorauswahl ist der Standard (Aktenmappe), nicht null -
     vorher musste der Nutzer erst klicken, bevor es weiterging. */
  var _wahl = { aussehen: _aussehenStandard(), typ: _typDefault(), pilot: null, set: 'dp', basis: 'balanced' };

  function _ls(k)      { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function _lsSet(k,v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function el(id)      { return document.getElementById(id); }
  function esc(s)      { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
    return ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;' })[c]; }); }

  /* ══ v2249 · DER MERKER GILT JE KONTO, NICHT JE BROWSER ═══════════
     Marcel am 15.10.2026: „ich habe majunker@gmx.net neu angemeldet und
     bekomme keine Aufforderung für die Grunddaten … und auch keine Tour."

     Gemessen: `dp_onboarding_done_v1` lag im localStorage - also am
     BROWSER. Wer in diesem Browser schon einmal mit einem anderen Konto
     das Setup abgeschlossen hatte, bekam es fuer jedes neue Konto nie
     wieder. Jetzt traegt der Merker die Nutzerkennung.

     Der alte Merker ohne Kennung zaehlt nur noch fuer Konten, die AELTER
     sind als 30 Tage (oder deren Alter die Sitzung nicht kennt): die haben
     das Setup mit ihm abgeschlossen und sollen es nicht noch einmal sehen.
     Ein neues Konto ignoriert ihn. */
  function _sitzung() {
    try { return (window.Auth && Auth.getSession && Auth.getSession()) || null; } catch (e) { return null; }
  }
  function _uid() { var s = _sitzung(); return (s && s.userId) ? String(s.userId) : ''; }
  function _neuesKonto() {
    var s = _sitzung(), t = s && s.createdAt ? Date.parse(s.createdAt) : NaN;
    return Number.isFinite(t) && (Date.now() - t) < 30 * 864e5;
  }
  function _fertigKey()  { var u = _uid(); return u ? FERTIG_KEY + ':' + u : FERTIG_KEY; }
  function _schrittKey() { var u = _uid(); return u ? SCHRITT_KEY + ':' + u : SCHRITT_KEY; }
  function istFertig() {
    var u = _uid();
    if (!u) return !!_ls(FERTIG_KEY);
    if (_ls(_fertigKey())) return true;
    if (_neuesKonto()) return false;
    if (_ls(FERTIG_KEY)) { _lsSet(_fertigKey(), _ls(FERTIG_KEY)); return true; }
    return false;
  }

  /* ── Profil lesen/schreiben über das vorhandene Modul ─────────────── */
  function profil(k, fallback) {
    try {
      var P = window.DealPilotInvestmentProfile;
      if (P && typeof P.get === 'function') {
        var v = P.get(k);
        if (v !== undefined && v !== null && v !== '') return v;
      }
    } catch (e) {}
    return fallback;
  }
  function profilSchreiben(obj) {
    try {
      var P = window.DealPilotInvestmentProfile;
      if (!P) return false;
      var akt = (typeof P.load === 'function') ? P.load() : {};
      Object.keys(obj).forEach(function (k) { if (obj[k] !== '' && obj[k] != null) akt[k] = obj[k]; });
      if (typeof P.save === 'function') return P.save(akt);
    } catch (e) {}
    return false;
  }

  /* ═══════════════════════════════════════════════════════════════════
     v1753b · DIE VORSCHAU ZEIGT DIE AUFTEILUNG, NICHT ZWEI RECHTECKE
     ═══════════════════════════════════════════════════════════════════

     Marcel am 01.10.2026: „Die Bilder der einzelnen Designs sind
     nichtssagend."

     Er hat recht, und es war messbar: die vier Vorschauen bestanden aus
     denselben zwei Elementen (`.dpo-v-leiste`, `.dpo-v-flaeche`).
     Aktenmappe und Kanzlei unterschieden sich um GENAU eine Zahl —
     `right:5px` gegen `right:14px`. Das sieht niemand.

     > Eine Vorschau, die alle Möglichkeiten gleich aussehen lässt, ist
     > kein Bild, sondern eine Verzierung. Sie kostet den Nutzer die
     > Entscheidung, für die sie da ist.

     Was die vier Ansichten WIRKLICH unterscheidet, ist der Raum:

       DealPilot    dunkel · Reiter oben · ein Arbeitsbereich
       Aktenmappe   hell · Menü links · Reiter oben im Kopf
       Kanzlei      hell · zwei Schienen: Navigation links, Aktionen rechts
       Tower        dunkel · Aktionen links, Score und Ausgaben rechts

     Die Miniatur zeigt genau das: Kopf, Spalten, Inhaltskacheln — in der
     Helligkeit der jeweiligen Ansicht. Gold bleibt der Akzent, nicht die
     Fläche (sonst tritt nichts mehr hervor). */
  function _vorschau(id) {
    var dunkel = (!id || id === 'v2b');            /* DealPilot und Tower */
    var teile = '<i class="dpo-m-kopf"></i>';
    if (!id) {
      /* DealPilot: Reiter im Kopf, darunter ein breiter Bereich */
      teile += '<i class="dpo-m-reiter"></i><i class="dpo-m-haupt dpo-m-voll"></i>';
    } else if (id === 'v1b') {
      /* Aktenmappe: Menüspalte links */
      teile += '<i class="dpo-m-links"></i><i class="dpo-m-reiter dpo-m-reiter-ein"></i>'
            +  '<i class="dpo-m-haupt dpo-m-ein"></i>';
    } else if (id === 'v2') {
      /* Kanzlei: zwei Schienen */
      teile += '<i class="dpo-m-links"></i><i class="dpo-m-rechts"></i>'
            +  '<i class="dpo-m-haupt dpo-m-mitte"></i>';
    } else {
      /* Tower: zwei Schienen, dunkel, rechts breiter (Score + Ausgaben) */
      teile += '<i class="dpo-m-links"></i><i class="dpo-m-rechts dpo-m-rechts-breit"></i>'
            +  '<i class="dpo-m-haupt dpo-m-mitte dpo-m-mitte-schmal"></i>';
    }
    return '<span class="dpo-k-vorschau dpo-mini' + (dunkel ? ' dpo-mini-dunkel' : ' dpo-mini-hell')
      + '" aria-hidden="true">' + teile + '</span>';
  }

  /* ══ SCHRITT 1 · AUSSEHEN ═════════════════════════════════════════ */
  /* v3016l · Marcel 28.10.2026: „bei der Erstanmeldung, wenn man übers Handy reingeht, eine
     Benachrichtigung, dass es empfehlenswert ist, DealPilot am Desktop oder Tablet zu verwenden
     aufgrund der Vollumfänglichkeit". Nur auf kleinen Schirmen (dieselbe Grenze wie die
     Handyansicht, 768 px) - am Desktop wäre der Hinweis Lärm. */
  function _handy() {
    try { return window.matchMedia('(max-width: 768px)').matches; } catch (e) { return false; }
  }
  function _handyHinweis() {
    if (!_handy()) return '';
    return '<div class="dpo-handy" style="margin:0 0 14px;padding:11px 13px;border-radius:10px;border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 55%, transparent);'
      + 'background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 10%, transparent);font-size:13px;line-height:1.5">'
      + '<b>Tipp: am Desktop oder Tablet arbeitet es sich am besten.</b> '
      + 'DealPilot läuft auch auf dem Handy, Quick-Check, Objekte und Co-Pilot sind unterwegs da. '
      + 'Den vollen Umfang mit Wertermittlung, Einheiten erfassen, Unterlagen einlesen, PDF-Berichten '
      + 'und Portfolio-Cockpit nutzt du am großen Bildschirm am bequemsten.</div>';
  }
  /* v3340 · Marcel 12.11.2026: „am Anfang ein Hinweis, dass empfohlen wird, das Programm im
     Browser oder auf dem Tablet zu nutzen — wegen der Vollumfänglichkeit." Der Hinweis in
     Schritt 1 (oben) erreicht nur, wer die Einrichtung noch vor sich hat. Alle anderen sehen
     auf dem Handy (bis 640 px - ein Tablet hochkant ist 768 px und braucht ihn nicht) EINMAL
     eine Karte am unteren Rand. Der Merker gilt je Browser: wer die Karte (oder Schritt 1 auf
     dem Handy) gesehen hat, bekommt sie nicht wieder. */
  var HANDY_KEY = 'dp_handy_hinweis_v1';
  function _klein() {
    try { return window.matchMedia('(max-width: 640px)').matches; } catch (e) { return false; }
  }
  function _handyKarte() {
    if (!_klein() || _ls(HANDY_KEY) || el('dp-handy-hinweis')) return;
    if (el('dp-onboarding') || el('auth-modal') || el('dp-register-modal')) return;
    try { if (window.Auth && Auth.isLoggedIn && !Auth.isLoggedIn()) return; } catch (e) { return; }
    if (!el('dp-handy-hinweis-css')) {
      var s = document.createElement('style');
      s.id = 'dp-handy-hinweis-css';
      s.textContent = [
        '#dp-handy-hinweis{position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:99990;',
        '  background:#0E0D0B;color:#F4EFE3;border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 55%, transparent);border-radius:14px;',
        '  box-shadow:0 18px 40px rgba(0,0,0,.45);padding:14px 14px 12px;font:13px/1.5 Inter,system-ui,sans-serif;overflow:hidden;',
        '  animation:dpHhEin .35s ease-out both}',
        '#dp-handy-hinweis::before{content:"";position:absolute;left:0;right:0;top:0;height:3px;',
        '  background:linear-gradient(110deg, var(--wl-e8cc7a, #E8CC7A), var(--wl-c9a84c, #C9A84C) 55%, var(--wl-b8932f, #b8932f))}',
        '#dp-handy-hinweis .hh-kopf{display:flex;align-items:center;gap:10px;margin:0 34px 6px 0}',
        '#dp-handy-hinweis .hh-ic{flex:0 0 32px;height:32px;border-radius:9px;display:flex;align-items:center;justify-content:center;',
        '  background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 16%, transparent);color:var(--wl-e8cc7a, #E8CC7A)}',
        '#dp-handy-hinweis .hh-t{font:700 15px/1.25 "Space Grotesk",Inter,sans-serif;color:#FDFCFA}',
        '#dp-handy-hinweis .hh-x{position:absolute;top:8px;right:8px;width:36px;height:36px;border:0;border-radius:9px;background:transparent;',
        '  color:#CFC7B6;font-size:22px;line-height:1;cursor:pointer}',
        '#dp-handy-hinweis p{margin:0 0 10px;color:#D9D2C3}',
        '#dp-handy-hinweis .hh-ok{display:block;width:100%;min-height:42px;border:0;border-radius:10px;cursor:pointer;',
        '  font:700 14px/1 "Space Grotesk",Inter,sans-serif;color:#050505;',
        '  background:linear-gradient(110deg, var(--wl-e8cc7a, #E8CC7A), var(--wl-c9a84c, #C9A84C) 55%, var(--wl-b8932f, #b8932f))}',
        '@keyframes dpHhEin{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}',
        '@media (min-width:641px){#dp-handy-hinweis{display:none}}'
      ].join('\n');
      document.head.appendChild(s);
    }
    var k = document.createElement('div');
    k.id = 'dp-handy-hinweis';
    k.setAttribute('role', 'dialog');
    k.setAttribute('aria-label', 'Hinweis zur Nutzung am Handy');
    k.innerHTML = '<button type="button" class="hh-x" aria-label="Hinweis schließen">×</button>'
      + '<div class="hh-kopf"><span class="hh-ic" aria-hidden="true">'
      + '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'
      + '<rect x="2" y="4" width="14" height="10" rx="1.5"/><path d="M6 18h6"/><rect x="17" y="8" width="5" height="12" rx="1.2"/></svg></span>'
      + '<span class="hh-t">Am Rechner oder Tablet am besten</span></div>'
      + '<p>Für den vollen Funktionsumfang empfehlen wir DealPilot im Browser am Rechner oder auf dem Tablet. '
      + 'Auf dem Handy funktioniert alles Wichtige, Quick-Check, Objekte, Kennzahlen und Co-Pilot.</p>'
      + '<button type="button" class="hh-ok">Verstanden</button>';
    function zu() { _lsSet(HANDY_KEY, String(Date.now())); if (k.parentNode) k.parentNode.removeChild(k); }
    k.querySelector('.hh-x').addEventListener('click', zu);
    k.querySelector('.hh-ok').addEventListener('click', zu);
    document.body.appendChild(k);
  }
  function _handyKarteSpaeter() {
    if (!_klein() || _ls(HANDY_KEY)) return;
    (function warten(seit) {
      seit = seit || Date.now();
      if (!document.querySelector('#sb-list, #sidebar') && (Date.now() - seit) < 6000) { setTimeout(function () { warten(seit); }, 200); return; }
      setTimeout(function () { if (!_faellig()) _handyKarte(); }, 1200);
    })();
  }

  function s1() {
    if (_klein()) _lsSet(HANDY_KEY, 'einrichtung-' + Date.now());   /* v3340: Schritt 1 nennt es schon */
    return _handyHinweis()
      + '<p class="dpo-vor">Womit möchtest du arbeiten? Du kannst das jederzeit '
      + 'unter <b>Darstellung</b> ändern, auch mitten im Betrieb.'
      /* v2096: Der Hinweis steht NUR, wo er stimmt. Unter 900 px fuellt der
         Kasten den Schirm, dann gibt es kein „dahinter" — ein Hinweis, der
         auf etwas Unsichtbares zeigt, ist schlimmer als keiner. Die Grenze
         ist dieselbe wie in der Regel `.dpo-ov-schau`. */
      + '<span class="dpo-nur-breit"> <b>Die App dahinter wechselt sofort mit</b> '
      + '— klick die vier Kacheln einmal durch.</span></p>'
      + '<div class="dpo-kacheln">'
      + AUSSEHEN.map(function (a) {
          return '<button type="button" class="dpo-kachel' + (_wahl.aussehen === a.id ? ' an' : '')
            + '" data-aussehen="' + esc(a.id) + '">'
            + _vorschau(a.id)
            + '<span class="dpo-k-name">' + esc(a.name) + '</span>'
            + '<span class="dpo-k-unter">' + esc(a.unter) + '</span>'
            + '<span class="dpo-k-fuer">' + esc(a.fuer) + '</span>'
            /* v2083: der Kartenstil wird beim Namen genannt, nicht geraten. */
            + (a.karte ? '<span class="dpo-k-zusatz">Objektkarten als '
                + esc(_karteName(a.karte)) + ', Kartenstil Bütten</span>' : '')
            + (a.standard ? '<span class="dpo-k-std">Standard</span>' : '')
            + '</button>';
        }).join('')
      + '</div>';
  }

  /* ══ SCHRITT 2 · DEINE DATEN ══════════════════════════════════════ */
  function s2() {
    var s = {};
    try { s = (window.Settings && Settings.get()) || {}; } catch (e) {}
    /* Die E-Mail kennt die Anmeldung bereits — danach noch einmal zu
       fragen wäre eine Frage nach etwas, das schon beantwortet ist. */
    var mail = s.pdf_email || _mailAusSitzung() || '';
    /* `user_name` traegt im Bestand oft die E-Mail-Adresse - die Anmeldung
       hat sie dort hinterlassen. Als Vorbelegung fuer „Name" sieht das aus
       wie ein gefuelltes Feld, ist aber keines: niemand heisst
       info@firma.de. Dann lieber leer lassen, damit die Frage noch als
       Frage erkennbar ist. */
    var name = (s.user_name && s.user_name.indexOf('@') < 0) ? s.user_name : '';
    /* v2252 · Marcel: „In den Anfangseingaben wird der Vor- und Nachname
       nicht übernommen." Er steht seit der Registrierung in der Sitzung. */
    if (!name) {
      try {
        var ses = window.Auth && Auth.getSession && Auth.getSession();
        if (ses && ses.name && String(ses.name).indexOf('@') < 0) name = String(ses.name);
      } catch (e) {}
    }
    return ''
      + '<p class="dpo-vor">Diese Angaben stehen später im Kopf deiner '
      + '<b>Investment-PDFs und Bankunterlagen</b>, dort, wo sonst ein '
      + 'leeres Feld steht. Du kannst den Schritt überspringen und es '
      + 'später unter <b>Einstellungen → Profil</b> nachtragen.</p>'
      + '<div class="dpo-raster">'
      +   _feld('dpo_name',    'Name',            name,              'Vor- und Nachname')
      +   _feld('dpo_firma',   'Firma (optional)',s.user_company || '', 'z. B. Muster Immobilien GmbH')
      +   _feld('dpo_strasse', 'Straße + Nr.',    s.pdf_address  || '', 'Musterstraße 12')
      +   _feld('dpo_plz',     'PLZ',             s.pdf_plz      || '', '12345')
      +   _feld('dpo_ort',     'Ort',             s.pdf_city     || '', 'Musterstadt')
      +   _feld('dpo_tel',     'Telefon',         s.pdf_phone    || '', '+49 …')
      +   _feld('dpo_mail',    'E-Mail',          mail,              'name@firma.de')
      + '</div>'
      + '<p class="dpo-fuss">Aus der PLZ leiten wir das <b>Bundesland</b> ab — '
      + 'davon hängt die Grunderwerbsteuer ab, die bei jedem neuen Objekt '
      + 'vorbelegt wird.</p>';
  }

  function _mailAusSitzung() {
    try {
      if (window.Auth && typeof Auth.getSession === 'function') {
        var ses = Auth.getSession();
        if (ses && ses.email) return ses.email;
        if (ses && ses.user && ses.user.email) return ses.user.email;
      }
    } catch (e) {}
    return '';
  }

  function _feld(id, label, wert, ph) {
    return '<div class="dpo-f"><label for="' + id + '">' + esc(label) + '</label>'
      + '<input id="' + id + '" type="text" value="' + esc(wert) + '" placeholder="' + esc(ph) + '"></div>';
  }

  /* ══ SCHRITT 3 · FINANZIERUNG UND BEWIRTSCHAFTUNG ═════════════════ */
  function s3() {
    var mr = (window.DealPilotConfig && DealPilotConfig.marketRates) || {};
    var stand = mr.asOf ? (' · Stand ' + mr.asOf) : '';
    return ''
      + '<p class="dpo-vor">Mit diesen Werten rechnet jeder neue Quick-Check, '
      + 'bis du am Objekt etwas anderes einträgst.</p>'
      /* ══ v2184 · EIN STANDARD-SET STATT NEUN FELDERN ═══════════════════
         Marcel am 13.10.2026: „achte darauf, dass am Anfang bei Neuanmeldung
         nur die Werte gesetzt werden, die wichtig sind. Hier koennen wir ja
         dann Standards nehmen. Standard-Set zum Auswaehlen oder so."
         Bisher standen hier neun Eingaben, darunter zwei Prozentsaetze fuer
         die Bewirtschaftung, die seit v2184 je Objektart kommen
         (bwk-profil.js). Jetzt: eine Karte mit dem DealPilot-Standard, die
         Felder erst auf Wunsch. Die Felder bleiben im Dokument - wer
         „Standard" waehlt, speichert genau ihre Vorbelegung. */
      /* v2551 · ANLEGERPROFIL auch in der Ersteinrichtung. Marcel 21.10.2026: „ist das
         auch bei der erstanmeldung in dem modal geloest mit dem Bewertungsprofil?" Es war
         es nicht: hier stand EIN Standard, und Schritt 5 bot alle sechs Score-Profile
         getrennt davon an. Jetzt dieselben drei Profile wie unter Einstellungen ›
         Standardwerte (standardwerte-karten.js SETS) - sie setzen die Rechenwerte UND
         die Gewichte des Deal Scores. Schritt 5 justiert nur noch fein. */
      + (_sets() ? _setKarten() : '')
      + '<div class="dpo-set" role="radiogroup" aria-label="Rechenwerte"' + (_sets() ? ' style="display:none"' : '') + '>'
      +   '<label class="dpo-set-k an"><input type="radio" name="dpo_set" value="standard"' + (_sets() ? '' : ' checked') + '>'
      +     '<span><b>DealPilot-Standard</b> <span class="dpo-k-std">empfohlen</span>'
      +     '<span class="dpo-set-t">Indikativer Marktzins · Zinsbindung ' + esc(String(profil('zinsbindung_default', 10))) + ' Jahre · '
      +     'Tilgung ' + esc(String(profil('tilgung_default', 1.5)).replace('.', ',')) + ' % · Eigenkapital ' + esc(String(profil('ek_quote_default', 10))) + ' % · '
      +     'Mietausfall ' + esc(String(profil('mietausfall_pct', 1)).replace('.', ',')) + ' % · Mindest-DSCR ' + esc(String(profil('min_dscr', 1.20)).replace('.', ',')) + ' · '
      +     'Bewirtschaftung je Objektart nach ImmoWertV</span></span></label>'
      +   '<label class="dpo-set-k"><input type="radio" name="dpo_set" value="eigen"' + (_sets() ? ' data-alt="1"' : '') + '>'
      +     '<span><b>Selbst festlegen</b><span class="dpo-set-t">Zins, Tilgung, Eigenkapital und Grenzen einzeln einstellen. '
      +     'Alles bleibt später in den Einstellungen änderbar.</span></span></label>'
      + '</div>'
      + '<div id="dpo-s3-eigen"' + (_wahl.set === 'eigen' ? '' : ' hidden') + '>'
      /* v1750 · DER ZINS IST EINE WAHL, KEINE ANSAGE.
         Marcel: „Man sollte eine Checkbox haben, ob er sich den automatisch
         ziehen soll, und wenn nicht, dass man einen angeben kann … den
         indikativen Marktzins, der von uns kommt, oder ob wir selber einen
         eingeben."

         Der Leser dafuer existiert laengst: `investment-profile.js:74`
         nimmt `zins_override`, wenn er gesetzt ist, sonst den indikativen
         Satz. Gebaut wird hier also nur das SCHREIBEN - und genau deshalb
         gegengelesen, bevor gebaut wurde. Zweimal an diesem Tag hatte das
         Setup Werte geschrieben, die niemand abholt (Bordkarte, Score). */
      + '<div class="dpo-hinweis">'
      +   '<b>Zinssatz:</b> DealPilot zieht den <b>aktuellen Marktzins</b> '
      +   'und nimmt ihn indikativ' + esc(stand) + '. Die <b>Zinsstufe</b> '
      +   'sagt, mit welchem Aufschlag gerechnet wird; „Standard" ist der '
      +   'vorsichtige Mittelweg. Hast du ein eigenes Angebot, nimm den Haken '
      +   'raus und trag deinen Satz ein.'
      + '</div>'
      + '<label class="dpo-haken" for="dpo_zins_auto">'
      +   '<input type="checkbox" id="dpo_zins_auto"' + (_eigenerZins() == null ? ' checked' : '') + '>'
      +   '<span>Indikativen Marktzins von DealPilot verwenden</span>'
      + '</label>'
      + '<div class="dpo-raster">'
      +   _sel('dpo_zinsbindung', 'Zinsbindung', [[5,'5 Jahre'],[10,'10 Jahre'],[15,'15 Jahre'],[20,'20 Jahre']], profil('zinsbindung_default', 10),
          'Wie lange der Zins festgeschrieben ist. Je länger, desto teurer, dafür planbar.')
      +   _sel('dpo_margin', 'Zinsstufe', [['premium','Premium (LTV 60 %)'],['standard','Standard (LTV 80 %)'],['schwach','Schwach (LTV 90 %)'],['voll','Vollfinanzierung (LTV 100 %)']], profil('zins_margin', 'standard'),
          'Der Aufschlag der Bank auf den Pfandbriefsatz. Er hängt am Beleihungsauslauf: wer wenig Eigenkapital mitbringt, zahlt mehr.')
      +   _num('dpo_zins', 'Eigener Zinssatz', _eigenerZins(), '% p. a.',
          'Nur wenn der Haken oben raus ist. Dann rechnet DealPilot mit DIESEM Satz statt mit dem Marktzins.')
      +   _num('dpo_tilgung', 'Anfangstilgung', profil('tilgung_default', 1.5), '%',
          'Wie viel du im ersten Jahr tilgst. 1,5 % ist der übliche Einstieg, darunter läuft die Finanzierung sehr lang, darüber drückt es den Cashflow.')
      +   _num('dpo_ek', 'Eigenkapital', profil('ek_quote_default', 10), '% vom Kaufpreis',
          'Vorbelegt mit 10 %, das deckt in der Regel die Kaufnebenkosten. 0 % ist die Vollfinanzierung inklusive Nebenkosten.')
      +   _num('dpo_ltv', 'Beleihungsauslauf (LTV)', profil('max_ltv', 90), '% vom Kaufpreis',
          'Wie viel vom Kaufpreis die Bank beleiht. 100 % ist die Vollfinanzierung des Kaufpreises, über 100 % geht nur mit zusätzlicher Sicherheit. Der DealScore warnt, wenn ein Objekt darüber liegt.')
      +   _num('dpo_mietausfall', 'Kalkulatorischer Mietausfall', profil('mietausfall_pct', 1), '% der Nettokaltmiete',
          'Rücklage für Leerstand und Zahlungsausfall. 1 % ist vorsichtig gerechnet und entspricht etwa einer ausgefallenen Monatsmiete in acht Jahren.')
      +   _num('dpo_dscr', 'Mindest-DSCR', profil('min_dscr', 1.20), 'ab hier kaufst du',
          'Debt Service Coverage Ratio: Jahresreinertrag geteilt durch Kapitaldienst. 1,0 heißt, die Miete deckt Zins und Tilgung genau. 1,20 lässt 20 % Luft, darunter wird es bei jeder Mietminderung eng. Banken verlangen meist 1,1 bis 1,3.')
      + '</div>'
      + '</div>';   /* v2184: Ende #dpo-s3-eigen */
  }

  /* v2551 · die Anlegerprofile aus standardwerte-karten.js (eine Liste, nicht zwei) */
  function _sets() { var K = window.DpStandardKarten; return (K && K.SETS && K.SETS.length) ? K.SETS : null; }
  function _setGewaehlt() {
    var S = _sets(); if (!S || _wahl.set === 'eigen') return null;
    return S.filter(function (s) { return s.id === _wahl.set; })[0] || S[0];
  }
  function _setKarten() {
    var S = _sets(), akt = _wahl.set || S[0].id;
    var z = function (v) { return String(v).replace('.', ','); };
    return '<div class="dpo-set" role="radiogroup" aria-label="Anlegerprofil">'
      + S.map(function (st) {
          var w = st.werte || {}, an = akt === st.id;
          var ab = String(w.ip_angebot_abschlag_pct || '').trim();
          return '<label class="dpo-set-k' + (an ? ' an' : '') + '"><input type="radio" name="dpo_set" value="' + esc(st.id) + '"' + (an ? ' checked' : '') + '>'
            + '<span><b>' + esc(st.name) + '</b>' + (st.id === 'dp' ? ' <span class="dpo-k-std">empfohlen</span>' : '')
            + '<span class="dpo-set-t">' + esc(st.txt) + ' Tilgung ' + z(w.ip_tilgung_default) + ' % · Eigenkapital ' + z(w.ip_ek_quote_default)
            + ' % · Mietausfall ' + z(w.ip_mietausfall_pct) + ' % · Mindest-DSCR ' + z(w.ip_min_dscr)
            + ' · Angebotsabschlag ' + (ab ? z(ab) + ' %' : 'Ø Markt') + ' · gewichtet auch den Deal Score</span></span></label>';
        }).join('')
      + '<label class="dpo-set-k' + (akt === 'eigen' ? ' an' : '') + '"><input type="radio" name="dpo_set" value="eigen"' + (akt === 'eigen' ? ' checked' : '') + '>'
      +   '<span><b>Selbst festlegen</b><span class="dpo-set-t">Zins, Tilgung, Eigenkapital und Grenzen einzeln einstellen. '
      +   'Alles bleibt später in den Einstellungen änderbar.</span></span></label>'
      + '</div>';
  }

  /* Haken an → das Zinsfeld ist gesperrt und zeigt, was DealPilot gerade
     zieht. Haken aus → frei. Ein gesperrtes Feld, das den aktuellen
     Marktzins ANZEIGT, ist ehrlicher als ein leeres: der Nutzer sieht,
     womit gerechnet wird, bevor er entscheidet, ob er es ersetzt. */
  function _zinsFeld() {
    var h = el('dpo_zins_auto'), f = el('dpo_zins');
    if (!h || !f) return;
    var auto = !!h.checked;
    f.disabled = auto;
    f.classList.toggle('dpo-gesperrt', auto);
    if (auto) {
      var z = null;
      try {
        if (typeof window.dpGetIndicativeZins === 'function') {
          z = window.dpGetIndicativeZins(
            parseFloat((el('dpo_zinsbindung') || {}).value || 10),
            (el('dpo_margin') || {}).value || 'standard');
        }
      } catch (e) {}
      f.value = (typeof z === 'number' && isFinite(z))
        ? String(Math.round(z * 100) / 100).replace('.', ',') : '';
      f.placeholder = (f.value === '') ? 'wird beim Rechnen gezogen' : '';
    } else if (!f.value) {
      f.placeholder = 'z. B. 3,65';
    }
  }

  /* Leer heisst „nimm den Marktzins" — so liest es auch getZins(). */
  function _eigenerZins() {
    var v = profil('zins_override', null);
    return (v == null || String(v).trim() === '' || !isFinite(parseFloat(v))) ? null : v;
  }

  /* ══ SCHRITT 4 · STEUER ═══════════════════════════════════════════ */
  function s4() {
    return ''
      + '<p class="dpo-vor">Der <b>Grenzsteuersatz</b> ist der Satz auf den '
      + '<i>nächsten</i> verdienten Euro. DealPilot rechnet damit die '
      + 'Steuerwirkung deiner Immobilie, Abschreibung, Werbungskosten, '
      + 'Cashflow nach Steuern.</p>'
      + '<div class="dpo-raster dpo-raster-2">'
      +   _num('dpo_grenz', 'Grenzsteuersatz', profil('grenzsteuersatz', 40.45), '%',
          'Nicht dein Durchschnittssatz, sondern der Satz auf den nächsten Euro. '
        + 'Er ist immer höher als der Durchschnitt und ist die richtige Größe, '
        + 'wenn man wissen will, was eine zusätzliche Einnahme oder eine '
        + 'Abschreibung wirklich bringt. Vorbelegt mit 40,45 %, das ist der '
        + 'Satz eines Alleinstehenden mit rund 66.000 € zu versteuerndem '
        + 'Einkommen (Einkommensteuer; Soli fällt dort noch nicht an).')
      + '</div>'
      /* ══ v1750 · WAS DER RECHNER TUT, UND WO DIE ZAHL STEHT ══════════
         Marcel: „Bei der Steuer, was macht der genau? … Man sollte nur genau
         sagen, wo das zvE zu finden ist."

         Der Gehaltsrechner bleibt bewusst draussen (Marcels Entscheidung vom
         01.10.2026). Vom Bruttolohn zum zvE fuehrt kein exakter Weg ohne
         Werbungskosten, Vorsorgeaufwand und Freibetraege — ein Rechner, der
         so tut, erfindet eine Zahl. Stattdessen der genaue Fundort. */
      + '<div class="dpo-rechner">'
      +   '<div class="dpo-r-kopf">Du kennst den Satz nicht? Dann rechnen wir ihn aus.</div>'
      +   '<p class="dpo-fuss">Du gibst dein <b>zu versteuerndes Einkommen</b> ein, '
      +   'DealPilot wendet darauf den Einkommensteuertarif nach <b>§ 32a EStG</b> an '
      +   'und misst, wie viel Steuer auf den <i>nächsten</i> Euro entfällt — '
      +   'zuzüglich Solidaritätszuschlag und, wenn angegeben, Kirchensteuer. '
      +   'Genau diesen Satz trägt DealPilot dann oben ein.</p>'
      +   '<div class="dpo-raster dpo-raster-2">'
      +     _num('dpo_zve', 'Zu versteuerndes Einkommen', '', '€ im Jahr')
      +     _sel('dpo_veranl', 'Veranlagung', [['0','einzeln'],['1','zusammen (Splitting)']], (profil('splitting', false) === true ? '1' : '0'))
      +     _sel('dpo_kirche', 'Kirchensteuer', [['0','keine'],['8','8 % (BY, BW)'],['9','9 % (übrige)']], String(profil('kirchensteuer', 0) || 0))
      +     '<div class="dpo-f"><label>&nbsp;</label><button type="button" class="dpo-r-btn" id="dpo-rechnen">Ausrechnen</button></div>'
      +   '</div>'
      +   '<div class="dpo-r-erg" id="dpo-r-erg"></div>'
      +   '<div class="dpo-fund">'
      +     '<b>Wo du das zu versteuernde Einkommen findest</b>'
      +     '<ul>'
      +       '<li>In deinem letzten <b>Einkommensteuerbescheid</b> vom Finanzamt, '
      +         'im Abschnitt <b>„Besteuerungsgrundlagen"</b>.</li>'
      +       '<li>Dort ist es die Zeile <b>„zu versteuerndes Einkommen"</b> — '
      +         'die <b>letzte Zeile der Berechnung</b>, direkt über der '
      +         '„Einkommensteuer laut Grund-/Splittingtabelle".</li>'
      +       '<li>Hast du den Bescheid digital, liegt er in <b>ELSTER</b> unter '
      +         '<i>Meine Formulare → Bescheide</i>.</li>'
      +     '</ul>'
      +     '<p class="dpo-fuss"><b>Nicht verwechseln:</b> das Bruttogehalt ist es '
      +       'nicht, und in der <b>Lohnsteuerbescheinigung</b> steht es gar nicht — '
      +       'die kennt nur den Bruttoarbeitslohn. Wer nie eine Steuererklärung '
      +       'abgegeben hat, hat auch keinen Bescheid, dann trag den Satz oben '
      +       'direkt ein oder frag deinen Steuerberater. '
      +       '<b>Diese Rechnung ersetzt keine Steuerberatung.</b></p>'
      +   '</div>'
      + '</div>';
  }

  /* ══ SCHRITT 5 · INVESTORTYP ══════════════════════════════════════ */
  function s5() {
    return ''
      + '<p class="dpo-vor">Wonach soll DealPilot deine Objekte bewerten? '
      + 'Das Profil gewichtet Rendite, Finanzierung, Risiko, Lage und Upside '
      + 'im DealScore, und lässt sich jederzeit ändern.</p>'
      /* v1776: Der Satz sagt jetzt, WAS das Profil tut und was es NICHT
         tut. Vorher stand hier „setzt die Schwellen für Score und
         Empfehlung" — und genau das stimmte zur Haelfte: es setzte auch
         DSCR, LTV und Eigenkapital, die der Nutzer zwei Schritte vorher
         selbst eingegeben hatte. */
      /* v2554b: mit Anlegerprofil entfaellt der Absatz - die Kacheln tragen keine Zahlen mehr */
      + (_sets() ? '' : '<p class="dpo-vor dpo-vor-klein">Deine Finanzierungsgrenzen aus '
      + 'Schritt <b>Finanzierung</b> bleiben, wie du sie eingestellt hast. '
      + 'Die Zahlen auf den Kacheln zeigen nur, was für das jeweilige Profil '
      + 'typisch ist. Ändern kannst du sie dort, oder später unter '
      + '<b>Einstellungen › Investmentprofil</b>.</p>')
      /* v2551 · Ist ein Anlegerprofil gewählt, steht hier nur noch seine Kachel
         und darunter die Feinjustierung (wie im Reiter Deal Score). */
      + (function () {
          var ps = _profile(), H = { balanced: 1, conservative: 1, optimistic: 1 };
          if (!_sets()) return '';
          var haupt = ps.filter(function (t) { return H[t.id] && (!_wahl.basis || t.id === _wahl.basis); });
          var fein = ps.filter(function (t) { return !H[t.id]; });
          var kachel = function (t, vor) {
            return '<button type="button" class="dpo-kachel' + (_wahl.typ === t.id ? ' an' : '') + '" data-typ="' + t.id + '">'
              + '<span class="dpo-k-name">' + esc((vor || '') + t.name) + '</span>'
              + '<span class="dpo-k-unter">' + esc(t.unter) + '</span></button>';
          };
          return '<p class="dpo-vor dpo-vor-klein">' + (_wahl.basis
              ? 'Dein Anlegerprofil aus Schritt <b>Finanzierung</b> gewichtet den Deal Score. Willst du einen Schwerpunkt setzen, wähle ihn darunter, die Rechenwerte bleiben.'
              : 'Du hast die Rechenwerte selbst festgelegt. Wähle, wie der Deal Score gewichten soll.') + '</p>'
            + '<div class="dpo-kacheln dpo-kacheln-3">' + haupt.map(function (t) { return kachel(t, _wahl.basis ? 'Anlegerprofil · ' : ''); }).join('') + '</div>'
            + '<p class="dpo-vor dpo-vor-klein" style="margin-top:12px"><b>Feinjustierung</b> · optional, nur die Gewichte des Deal Scores</p>'
            + '<div class="dpo-kacheln dpo-kacheln-3">' + fein.map(function (t) { return kachel(t); }).join('') + '</div>';
        })()
      + '<div class="dpo-kacheln dpo-kacheln-3"' + (_sets() ? ' style="display:none"' : '') + '>'   /* v2554a: [hidden] verlor gegen .dpo-kacheln{display:grid} */
      + _profile().map(function (t) {
          return '<button type="button" class="dpo-kachel' + (_wahl.typ === t.id ? ' an' : '')
            + '" data-typ="' + t.id + '">'
            + '<span class="dpo-k-name">' + esc(t.name) + '</span>'
            + '<span class="dpo-k-unter">' + esc(t.unter) + '</span>'
            /* v1776: Diese Zahlen sind ORIENTIERUNG, kein Beschluss. Was
               wirklich gilt, hat der Nutzer in Schritt 3 eingegeben; das
               Profil ueberschreibt es nicht mehr. */
            + '<span class="dpo-k-werte">typisch: DSCR ab ' + String(t.dscr).replace('.', ',')
            +   ' · LTV bis ' + t.ltv + ' % · EK ' + t.ek + ' %</span>'
            + '</button>';
        }).join('')
      + '</div>'
      /* ══ v1961 · DIE LAGEKLASSEN IN DER ERSTEINRICHTUNG ═══════════════
         Marcel am 07.10.2026: „das sollte man vielleicht auch, wenn man
         sich neu anmeldet, bei der Ersteinrichtung mit berücksichtigen."

         Hier stehen NUR die drei Zielrenditen. Die Zusatzwerte je Klasse
         (Mietausfall, Bewirtschaftung, Eigenkapital) gehören nicht in
         eine Ersteinrichtung: sie sind freiwillig, und ein Assistent, der
         zwölf Felder zeigt, wird weggeklickt. Der Kollege schreibt genau
         das in `Anmerkungen.docx`: „sehr viele Eingabefelder und teilweise
         noch etwas verwirrend."

         Die Werte stehen vorbelegt da (3,5 / 5,0 / 7,0) und sind sofort
         gültig - wer nichts anfasst, hat trotzdem ein brauchbares Profil.
         Gespeichert wird bei jeder Änderung sofort über
         `DealPilotLageProfil`, nicht erst beim Abschluss: der Assistent
         lässt sich abbrechen, und was eingetippt war, soll dann stehen. */
      + (function () {
          var LP = window.DealPilotLageProfil;
          if (!LP) return '';
          return '<p class="dpo-vor dpo-vor-klein" style="margin-top:18px">'
            + '<b>Lageklassen.</b> Investoren gliedern Standorte in A, B und C '
            + 'und knüpfen daran eine Mindestrendite. Im Quick-Check wählst du '
            + 'die Klasse, und DealPilot rechnet aus, auf welchen Kaufpreis du '
            + 'verhandeln müsstest. Die Vorbelegung ist marktüblich, gute Lage, '
            + 'wenig Rendite.</p>'
            + '<div class="dpo-lage">'
            + LP.KLASSEN.map(function (k) {
                var z = LP.zielBmr(k);
                return '<label class="dpo-lage-z">'
                  + '<span>' + esc(LP.ETIKETT[k].name) + '</span>'
                  + '<input type="number" step="any" class="dpo-lage-f" data-k="' + k + '" '
                  /* v1961a: KEIN Komma. <input type="number"> verwirft
                     einen Wert mit Komma stillschweigend - das Feld stand
                     dann LEER da. Gemessen im laufenden Assistenten: A
                     (3,5) war leer, B (5) und C (7) nicht, weil ganze
                     Zahlen kein Komma haben. Ein Fehler, der sich hinter
                     runden Zahlen versteckt. */
                  +   'value="' + (z != null ? z : '') + '">'
                  + '<span class="dpo-lage-e">% brutto</span>'
                  + '</label>';
              }).join('')
            + '</div>'
            /* v2159 · N62.11 — die Standardklasse. Marcel am 12.10.2026:
               „dass wir auch einen Standard wählen können. So mit einer
               kleinen Begründung wird dann im Quickcheck als Standard
               gesetzt." Ohne Wahl bleibt es bei „keine Vorgabe" — der
               Quick-Check bekommt dann keine Klasse und rechnet wie bisher. */
            + (function () {
                var std = LP.standard ? LP.standard() : null;
                return '<label class="dpo-lage-z dpo-lage-std-z">'
                  + '<span>Meine Objekte liegen meistens in</span>'
                  + '<select class="dpo-lage-std">'
                  +   '<option value="">keine Vorgabe</option>'
                  +   LP.KLASSEN.map(function (k) {
                        return '<option value="' + k + '"' + (std === k ? ' selected' : '') + '>'
                          + esc(LP.ETIKETT[k].name) + '</option>';
                      }).join('')
                  + '</select>'
                  + '</label>'
                  + '<p class="dpo-vor dpo-vor-klein dpo-lage-std-why">'
                  + 'Diese Klasse steht in jedem neuen Quick-Check vorausgewählt, '
                  + 'damit die Zielrendite sofort greift. Sie ist als Vorgabe '
                  + 'gekennzeichnet, du änderst sie dort im Feld oder sagst beim '
                  + 'Diktat einfach „B-Lage", was du ausdrücklich angibst, gilt.</p>';
              })();
        })();
  }

  /* ══ v2249 · SCHRITT 6 · HILFE ════════════════════════════════════
     Marcel am 15.10.2026: „Den Hilfe-Pilot sollte man auch am Anfang
     auswählen können, ob man den haben möchte oder nicht. Also am Ende
     des Modals."

     Keine neue Einstellung: die Wahl schreibt dieselbe, die unter
     Einstellungen › Allgemein steht (`DealPilotPilot.setOrt`, Merker
     `dp_pilot_ort`). „Nein" heisst dort „Nur auf F1" - der Pilot ist
     unsichtbar, laesst sich aber jederzeit rufen. Darunter der Rundgang,
     der nach dem Setup startet: wer ihn nicht will, nimmt den Haken raus. */
  function _pilotOrt() {
    try { if (window.DealPilotPilot && DealPilotPilot.ort) return DealPilotPilot.ort(); } catch (e) {}
    return 'seite';
  }
  function s6() {
    var an = (_wahl.pilot || _pilotOrt()) !== 'aus';
    /* v3218 · W-4: Hilfe-Pilot und Co-Pilot sind EINE Blase unten rechts (pilot-blase.js) -
       es gibt keinen Ruheort mehr zu waehlen, also auch keine Kacheln dafuer. */
    var blase = !!window.DealPilotBlase;
    return ''
      + (blase
        ? '<p class="dpo-vor">Der <b>Pilot</b> sitzt als Blase unten rechts, in jeder Ansicht: '
          + 'Fragen zum Objekt, Änderungen per Chat (du bestätigst jede) und Unterlagen über die Klammer. '
          + '<b>F1</b> oder <b>?</b> erklärt das Feld, auf dem du gerade bist.</p>'
        : '')
      + (blase ? '' : '<p class="dpo-vor">Der <b>Hilfe-Pilot</b> wartet am Rand und erklärt '
      + 'dir das Feld, auf dem du gerade bist, oder beantwortet deine Frage. '
      + 'Gerufen wird er mit <b>F1</b> oder <b>?</b>.</p>'
      + '<div class="dpo-kacheln">'
      +   '<button type="button" class="dpo-kachel' + (an ? ' an' : '') + '" data-pilotwahl="seite">'
      +     '<span class="dpo-k-name">Ja, Pilot anzeigen</span>'
      +     '<span class="dpo-k-unter">Er steht sichtbar am Rand und hilft auf Klick oder F1.</span>'
      +   '</button>'
      +   '<button type="button" class="dpo-kachel' + (an ? '' : ' an') + '" data-pilotwahl="aus">'
      +     '<span class="dpo-k-name">Nein, nur auf F1</span>'
      +     '<span class="dpo-k-unter">Unsichtbar, bis du F1 oder ? drückst.</span>'
      +   '</button>'
      + '</div>')
      /* v3016l · Marcel 28.10.2026: „fragen, ob man eine Tour möchte, dann startet die nicht
         automatisch". Bis hier war der Haken vorgesetzt - wer nichts tat, bekam die Tour.
         Jetzt eine Frage mit zwei Antworten, vorgewählt ist „Nein“. Der Haken bleibt als
         Speicher (versteckt), damit _abschliessen() unverändert liest. */
      + '<p class="dpo-vor" style="margin-top:18px"><b>Möchtest du einen kurzen Rundgang?</b> '
      + 'Zwei Minuten durch die wichtigsten Stellen der App.</p>'
      + '<div class="dpo-kacheln" data-gruppe="tour">'
      +   '<button type="button" class="dpo-kachel" data-tourwahl="ja">'
      +     '<span class="dpo-k-name">Ja, Rundgang starten</span>'
      +     '<span class="dpo-k-unter">Startet direkt nach der Einrichtung.</span>'
      +   '</button>'
      +   '<button type="button" class="dpo-kachel an" data-tourwahl="nein">'
      +     '<span class="dpo-k-name">Nein, danke</span>'
      +     '<span class="dpo-k-unter">Du kannst ihn jederzeit über das Hilfe-Symbol oben starten.</span>'
      +   '</button>'
      + '</div>'
      + '<input type="checkbox" id="dpo_tour" hidden>'
      + (blase ? '<p class="dpo-vor dpo-vor-klein">Den Rundgang startest du jederzeit über das Hilfe-Symbol oben.</p>'
        : '<p class="dpo-vor dpo-vor-klein">Beides lässt sich später ändern: den Pilot unter '
        + '<b>Einstellungen › Allgemein</b>, den Rundgang über das Hilfe-Symbol oben.</p>');
  }

  /* ══ v3073 · DETAILGRAD · Marcel 02.11.2026: „Die Stufenauswahl mit den
     Feldern sollten wir bei der Ersteinrichtung in dem Modal abfragen." ═══
     Die Wahl ist die VORGABE für neue Objekte (DpDetailgrad.vorgabeSetzen,
     js/detailgrad.js) — jedes Objekt merkt sich danach seinen eigenen
     Detailgrad. Ohne Wahl bleibt es für einen neuen Nutzer bei Einsteiger.
     Gesetzt wird beim Klick auf die Kachel, wie bei der Tour-Wahl. */
  var DETAILGRAD = [
    { n: 1, name: 'Einsteiger', unter: 'Marktbericht Stufe 1 · Marktpreisindikation',
      fuer: 'Nur die wichtigsten Felder je Reiter (rund 50). Der Rest rechnet mit deinen Standardwerten.' },
    { n: 2, name: 'Fortgeschritten', unter: 'Marktbericht Stufe 2 · erweiterte Indikation',
      fuer: 'Dazu Gewerke, Sanierung, Mietvertrag, zweites Darlehen und Erbbaurecht (rund 155 Felder).' },
    { n: 3, name: 'Experte', unter: 'Marktbericht Stufe 3 · Wertermittlung nach ImmoWertV',
      fuer: 'Alle Felder, mit Mieterhöhung und Zielbild, Bauteilen und Sach- und Ertragswert, wie ein Gutachten.' }
  ];
  function _dgVorgabe() {
    try { var n = parseInt(localStorage.getItem('dp_detailgrad_zuletzt'), 10); return (n >= 1 && n <= 3) ? n : 1; } catch (e) { return 1; }
  }
  function sDetailgrad() {
    var akt = _wahl.detailgrad || _dgVorgabe();
    return '<p class="dpo-vor">Wie viele Felder möchtest du bei einem Objekt sehen? '
      + 'Das lässt sich <b>jederzeit umschalten</b>, in den Einstellungen unter Mein Profil, '   /* v3720: seit v3077 je Nutzer, nicht mehr über den Reitern */
      + 'für alle Objekte. <b>Nichts geht verloren:</b> ausgeblendete Felder behalten '
      + 'ihre Werte und rechnen weiter.</p>'
      + '<div class="dpo-kacheln dpo-kacheln-3">'
      + DETAILGRAD.map(function (d) {
          return '<button type="button" class="dpo-kachel' + (akt === d.n ? ' an' : '') + '" data-dgwahl="' + d.n + '">'
            + '<span class="dpo-k-name">' + esc(d.name) + '</span>'
            + '<span class="dpo-k-unter">' + esc(d.unter) + '</span>'
            + '<span class="dpo-k-fuer">' + esc(d.fuer) + '</span>'
            + (d.n === 1 ? '<span class="dpo-k-std">Standard</span>' : '')
            + '</button>';
        }).join('')
      + '</div>'
      + '<p class="dpo-fuss">Die Wahl gilt für <b>neue</b> Objekte. Objekte, die du schon angelegt hast, '
      + 'behalten ihren Stand.</p>';
  }

  var SCHRITTE = [
    { titel: 'Wie soll DealPilot aussehen?', kurz: 'Aussehen',    bau: s1 },
    { titel: 'Deine Daten',                  kurz: 'Daten',       bau: s2 },
    { titel: 'Dein Anlegerprofil, womit sollen wir rechnen?', kurz: 'Finanzierung',bau: s3 },
    { titel: 'Steuer',                       kurz: 'Steuer',      bau: s4 },
    { titel: 'Wie soll DealPilot bewerten?', kurz: 'Bewertung',   bau: s5 },
    { titel: 'Wie tief möchtest du einsteigen?', kurz: 'Detailgrad', bau: sDetailgrad },   /* v3073 */
    { titel: 'Möchtest du Hilfe beim Start?', kurz: 'Hilfe',      bau: s6 }
  ];

  /* ══ v7610 · ERSTEINRICHTUNG MIT CLAUDE ODER CHATGPT ══════════════════════════════════════════════════════════
     Marcel 12.12.2026: „und für die promts für den mcp wäre eine ersteinrichtung in dealpilot auch gut. direkt wenn man
     sich angemeldet hat kommt ja ein modal wo man sachen eingibt. vlt dort auch direkt schon fragen einrichtung über MCP
     oder so und dann die einrichtung und den absprung und dann wird man halt durchgeführt“, zur Demo
     (Dateien/Demos/ersteinrichtung-mcp-2026-12-12): „die ist gut. so machen … ja vor aussehen, kunden ohne investor ganz
     normales modal der einrichtung.“

     WAS GEBAUT IST
       · Ein Schritt „Wie willst du einrichten?“ VOR „Aussehen“, nur mit Plan-Merkmal mcp_lesen oder mcp_schreiben
         (DealPilotPlanReady.features, wie mcp-apps.js paketHinweis). Unbekannter Plan = kein Schritt (Feature-Regel:
         unbekannter Schluessel ist false). Ohne das Merkmal kommt das Fenster wie bisher, ohne diesen Schritt.
       · Weg „Hier in DealPilot“: die sieben Schritte wie bisher. Weg „Mit Claude oder ChatGPT“: drei Ansichten
         verbinden → verbunden (Absprung mit der Bitte) → zurueck (Stand mit Herkunft, dazu Aussehen und Rundgang),
         bzw. leer (noch nichts angekommen).
       · Verbindung: DpPromptAuswahl.standLesen() (GET /api/v1/mcp-zugaenge, v7590), kein zweiter Abruf. „Weiter“ erst
         bei geprueft verbundenem Assistenten. „Doch hier einrichten“ geht immer.
       · Stand: DpVorgabenSync.nachziehen() und DpKontoStammdaten.nachziehen() (v7610) holen, was einrichtung_speichern
         geschrieben hat, und wenden es OHNE Neuladen an. Ausgeloest beim Zurueckkehren in den Tab (visibilitychange) und
         ueber „Stand prüfen“, kein Takt.
       · Die Bitte nennt keine Werte des Kunden, weder Name noch E-Mail (Entscheidung Koordinator 12.12.: sie gingen sonst
         als Text an Anthropic bzw. OpenAI). Absprung https://claude.ai/new?q= bzw. https://chatgpt.com/?q= im neuen Tab,
         gleiches Muster wie prompt-auswahl.js.
       · Am Handy bleibt der Weg sichtbar, mit dem Hinweis, dass Verbinden am Rechner geht.
     Pruefer: tools/ersteinrichtung-mcp-pruefen.mjs */
  var KI_NAME = { claude: 'Claude', chatgpt: 'ChatGPT' };
  /* Die Bitte folgt dem echten Ablauf von einrichtung_gefuehrt und einrichtung_speichern (services/mcp/einrichtung.js):
     alle Antworten zurueckgeben, ueberspringen, eine Rueckfrage mit alt und neu, naechster_aufruf erst nach dem Ja. */
  var KI_BITTE = [
    'Richte bitte mein DealPilot ein. Ich habe mich gerade neu angemeldet.',
    '',
    'So gehst du vor:',
    '1. Ruf das DealPilot-Werkzeug einrichtung_gefuehrt ohne Antworten auf und zeig mir kurz, welche Schritte es gibt und was schon steht.',
    '2. Stell mir immer nur den aktuellen Schritt, mit den Karten bzw. Fragen, Einheiten und erlaubten Werten, die das Werkzeug liefert. Erklär kurz, wofür der Wert gut ist. Schätz nichts und nimm keinen Wert an.',
    '3. Nach jeder Antwort rufst du einrichtung_gefuehrt wieder auf, immer mit ALLEN meinen bisherigen Antworten. Sage ich „weiß ich nicht“ oder „später“, kommt der Schritt in ueberspringen.',
    '4. Sind alle Schritte durch, zeig mir die Zusammenfassung mit alt und neu und frag mich, ob du speichern sollst. Erst nach meinem ausdrücklichen Ja sendest du genau den naechster_aufruf.',
    '5. Aussehen, Rundgang, Logo, Steuernummer und alle Zugangsdaten mache ich in der App. Nenn mir dafür nur den Link, frag nie nach Passwörtern.',
    '6. Zum Schluss sag mir, dass ich zurück in DealPilot auf „Stand prüfen“ klicken soll.',
    '',
    'Findest du kein Werkzeug einrichtung_gefuehrt, sag mir, dass DealPilot in diesem Chat nicht verbunden ist, und hör dort auf.'
  ].join('\n');
  function _kiUrl(ki, bitte) {
    var b = encodeURIComponent(bitte == null ? KI_BITTE : bitte);
    return ki === 'chatgpt' ? 'https://chatgpt.com/?q=' + b : 'https://claude.ai/new?q=' + b;
  }
  /** Darf der Weg angeboten werden? Nur mit Plan-Merkmal. Ohne bekannte Merkmale: nein. */
  function _kiFrei(features) {
    var f = features;
    if (f === undefined) {
      try { f = (window.DealPilotPlanReady && window.DealPilotPlanReady.features) || (window.Sub && Sub.getCachedFeatures && Sub.getCachedFeatures()) || null; } catch (e) { f = null; }
    }
    return !!(f && (f.mcp_lesen === true || f.mcp_schreiben === true));
  }
  function _marke() {
    try { if (window.DpPromptAuswahl && DpPromptAuswahl.marke) return DpPromptAuswahl.marke(); } catch (e) {}
    return 'DealPilot';
  }
  /* Der Connector steht zusaetzlich unter der Vorschau-Freigabe 'mcp' (vorschau-funktionen.json, mcp-frei-1). Ist sie fuer
     dieses Konto zu, gibt es den Weg nicht: ohne Freigabe liest auch DpPromptAuswahl.standLesen() nie „verbunden“. */
  function _kiVorschau() {
    var V = window.DpVorschau;
    var frei = (V && typeof V.frei === 'function') ? window.DpVorschau.frei('mcp') : Promise.resolve(false);
    Promise.resolve(frei).then(function (ok) { return ok === true; }, function () { return false; }).then(function (ok) {
      if (ok || !_mitWeg) return;
      _mitWeg = false;
      if (_imWeg) { _imWeg = false; _schritt = 0; _ki.weg = 'app'; }
      if (_ov && _ov.isConnected) _zeichne();
    });
  }
  function _kiAdresse() { try { return location.origin + '/mcp'; } catch (e) { return '/mcp'; } }
  function _kiLanding() { return (window.DpPromptAuswahl && DpPromptAuswahl.LANDING) || 'https://dealpilot.immo/claude-chatgpt.html'; }

  var _mitWeg = false, _imWeg = false;
  var _ki = { weg: 'app', wer: 'claude', ansicht: 'wahl', stand: null, seit: 0, abgesprungen: false, laeuft: false, zeilen: null, zeit: null };
  function _kiZuruecksetzen() { _ki = { weg: 'app', wer: 'claude', ansicht: 'wahl', stand: null, seit: 0, abgesprungen: false, laeuft: false, zeilen: null, zeit: null }; }

  function _uhr(t) {
    var d = new Date(t); if (!isFinite(d.getTime())) return '';
    return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  }
  function _zeit(v) { var t = v ? Date.parse(v) : NaN; return isFinite(t) ? t : null; }

  /** Stand nach der Rueckkehr: je Schritt Wert und Herkunft. Reine Funktion, der Pruefer ruft sie direkt.
      bv = Blob browser_vorgaben, sd = Blob stammdaten, seit = ab wann etwas als „aus dem Chat“ gilt (ms). */
  function _kiStandZeilen(bv, sd, seit, ki) {
    bv = bv || {}; sd = sd || {};
    var keys = bv.keys || {}, mcp = bv.mcp_gesetzt || {}, st = sd.settings || {};
    var ip = {}; try { ip = JSON.parse(keys.dp_investment_profile || '{}') || {}; } catch (e) { ip = {}; }
    var name = KI_NAME[ki] || 'Claude';
    var spaet = [];
    var frisch = function (t) { return t != null && t >= seit; };
    var von = function (t) { if (frisch(t)) { spaet.push(t); return 'aus ' + name + ' · ' + _uhr(t); } return ''; };
    var tFertig = _zeit(sd.onboarding_fertig), tStand = _zeit(bv.stand);
    var tSd = sd.mcp_angelegt ? _zeit(sd.mcp_angelegt.am) : null;
    var z = [];
    /* Deine Daten */
    var daten = [st.user_name, st.user_company, st.pdf_city].filter(function (x) { return x && String(x).trim(); }).join(' · ');
    z.push({ id: 'daten', titel: 'Deine Daten', wert: daten || '', herkunft: daten ? von(frisch(tSd) ? tSd : (frisch(tFertig) ? tFertig : null)) : '' });
    /* Anlegerprofil */
    var setId = keys.dp_std_set, setName = '';
    if (setId === 'eigen') setName = 'Eigene Werte';
    else if (setId) {
      try { var S = window.DpStandardKarten && DpStandardKarten.SETS; var f = S && S.filter(function (x) { return x.id === setId; })[0]; setName = f ? f.name : ''; } catch (e) { setName = ''; }
      if (!setName) setName = ({ dp: 'Ausgewogen', vor: 'Vorsichtig', ren: 'Renditeorientiert' })[setId] || String(setId);
    }
    z.push({ id: 'anlegerprofil', titel: 'Anlegerprofil', wert: setName, herkunft: setName ? von(mcp.dp_std_set ? _zeit(mcp.dp_std_set.am) : null) : '' });
    /* Steuer */
    var steuer = [];
    if (ip.splitting === true || ip.splitting === 'true') steuer.push('Zusammenveranlagung');
    else if (ip.splitting === false || ip.splitting === 'false') steuer.push('Einzelveranlagung');
    if (ip.kirchensteuer != null && ip.kirchensteuer !== '') steuer.push(Number(ip.kirchensteuer) > 0 ? 'Kirchensteuer ' + String(ip.kirchensteuer).replace('.', ',') + ' %' : 'ohne Kirchensteuer');
    if (ip.grenzsteuersatz != null && ip.grenzsteuersatz !== '') steuer.push('Grenzsteuersatz ' + String(ip.grenzsteuersatz).replace('.', ',') + ' %');
    z.push({ id: 'steuer', titel: 'Steuer', wert: steuer.join(' · '), herkunft: steuer.length && frisch(tStand) && Object.keys(mcp).length ? von(tStand) : '' });
    /* Bewertung */
    var pr = keys.dp_dealscore2_preset, prName = '';
    if (pr) {
      try { var P = window.DealScore2 && DealScore2.getPresets ? DealScore2.getPresets() : []; var g = P.filter(function (x) { return x.key === pr; })[0]; prName = g ? g.label : ''; } catch (e) { prName = ''; }
      if (!prName) prName = ({ balanced: 'Ausgewogen', conservative: 'Vorsichtig', optimistic: 'Renditeorientiert', custom: 'Eigene Gewichte' })[pr] || String(pr);
    }
    z.push({ id: 'bewertung', titel: 'Bewertung', wert: prName, herkunft: prName ? von(mcp.dp_dealscore2_preset ? _zeit(mcp.dp_dealscore2_preset.am) : null) : '' });
    /* Detailgrad */
    var dg = parseInt(keys.dp_detailgrad_zuletzt, 10), dgName = (dg >= 1 && dg <= 3) ? DETAILGRAD[dg - 1].name : '';
    z.push({ id: 'detailgrad', titel: 'Detailgrad', wert: dgName, herkunft: dgName ? von(mcp.dp_detailgrad_zuletzt ? _zeit(mcp.dp_detailgrad_zuletzt.am) : null) : '' });
    if (frisch(tFertig)) spaet.push(tFertig);
    var zeit = spaet.length ? Math.max.apply(null, spaet) : null;
    return { angekommen: zeit != null, zeit: zeit, zeilen: z };
  }

  function sWeg() {
    var m = esc(_marke());
    return _handyHinweis()
      + '<p class="dpo-vor">Bevor du loslegst, stellen wir einmal ein, womit ' + m + ' rechnet: Finanzierung, Steuer, Bewertung '
      + 'und wie viele Felder du siehst. Beide Wege landen in <b>denselben Einstellungen</b>. Du kannst alles später unter '
      + '<b>Einstellungen</b> ändern.</p>'
      + '<div class="dpo-kacheln" data-gruppe="weg">'
      +   '<button type="button" class="dpo-kachel' + (_ki.weg === 'app' ? ' an' : '') + '" data-weg="app">'
      +     '<span class="dpo-k-name">Hier in ' + m + '</span>'
      +     '<span class="dpo-k-unter">Sieben kurze Schritte in diesem Fenster, mit Kacheln und Vorschlagswerten.</span>'
      +     '<span class="dpo-k-fuer">Aussehen, Deine Daten, Finanzierung, Steuer, Bewertung, Detailgrad, Hilfe und Rundgang</span>'
      +     '<span class="dpo-k-zusatz">Rund 3 Minuten</span>'
      +     '<span class="dpo-k-std">Standard</span>'
      +   '</button>'
      +   '<button type="button" class="dpo-kachel' + (_ki.weg === 'ki' ? ' an' : '') + '" data-weg="ki">'
      +     '<span class="dpo-k-name">Mit Claude oder ChatGPT</span>'
      +     '<span class="dpo-k-unter">Dein Assistent fragt dich im Chat Schritt für Schritt, du antwortest in eigenen Worten. '
      +     'Gespeichert wird erst nach deinem Ja.</span>'
      +     '<span class="dpo-k-fuer">Verbinden in drei Schritten, Einrichtung im Chat mit Erklärung zu jedem Wert, Aussehen und Rundgang danach hier</span>'
      +     '<span class="dpo-k-zusatz">Rund 5 Minuten</span>'
      +     '<span class="dpo-k-std">Neu</span>'
      +   '</button>'
      + '</div>'
      + '<p class="dpo-fuss">Danach ist ' + m + ' auch gleich mit deinem Assistenten verbunden. Auf der Startseite warten dann '
      + 'fertige Fragen, etwa zu Portfolio, Mietpotenzial und Steuer.</p>';
  }

  function _kiStatusHtml() {
    var s = _ki.stand, n = KI_NAME[_ki.wer];
    if (!s || s.stand === 'laedt' || _ki.laeuft) return '<div class="dpo-ki-status" data-ki-status="laedt"><i></i>Verbindung wird geprüft</div>';
    if (s[_ki.wer] === true) {
      var seit = s.seit ? ' seit ' + new Date(s.seit).toLocaleDateString('de-DE') : '';
      return '<div class="dpo-ki-status ja" data-ki-status="ja"><i></i>Verbunden mit ' + n + seit + '</div>';
    }
    if (s.stand === 'unbekannt') return '<div class="dpo-ki-status" data-ki-status="unbekannt"><i></i>Der Stand ist gerade nicht lesbar. Versuch es gleich noch einmal.</div>';
    return '<div class="dpo-ki-status nein" data-ki-status="nein"><i></i><span><b>Noch nicht verbunden.</b> Wir sehen noch keine Verbindung von ' + n + ' mit deinem Konto.</span></div>';
  }
  function _kiVerbunden() { return !!(_ki.stand && _ki.stand[_ki.wer] === true); }

  function sKiVerbinden() {
    var adr = '<span class="dpo-ki-adr"><code>' + esc(_kiAdresse()) + '</code><button type="button" class="dpo-r-btn" data-ki-adresse>Adresse kopieren</button></span>';
    var schritte = _ki.wer === 'chatgpt'
      ? ['Öffne <b>chatgpt.com</b> im Browser am Rechner. Geh links auf <b>Plugins</b>, klick auf das <b>Plus</b> und wähle <b>Add custom MCP server</b>.',
         'Trag als Name <b>DealPilot</b> ein, als Anmeldung <b>OAuth</b> und diese Adresse: ' + adr,
         'DealPilot öffnet sich. Lies die Details und klick auf <b>Zugriff erlauben</b>. Im Chat wählst du danach über das Plus im Eingabefeld <b>DealPilot</b> aus.']
      : ['Öffne <b>claude.ai</b> am Rechner und geh auf <b>Einstellungen › Connectors</b>. Wähle <b>Eigenen Connector hinzufügen</b>.',
         'Trag als Name <b>DealPilot</b> ein und diese Adresse: ' + adr,
         'Klick auf <b>Verbinden</b>. DealPilot öffnet sich, du liest, was Claude darf, und bestätigst mit <b>Zugriff erlauben</b>. Danach bist du zurück in Claude.'];
    return (_handy() ? '<div class="dpo-hinweis" data-ki-handy><b>Verbinden geht am Rechner.</b> Richte die Verbindung einmal am Rechner ein. '
        + 'Danach steht ' + esc(_marke()) + ' auch in der App deines Assistenten auf dem Handy bereit, und du machst hier weiter.</div>' : '')
      + '<p class="dpo-vor">Einmal am Rechner verbinden. Danach steht ' + esc(_marke()) + ' auch in der App des Assistenten auf dem Handy bereit.</p>'
      + '<div class="dpo-ki-reiter" role="tablist">'
      +   '<button type="button" role="tab" data-ki="claude" aria-selected="' + (_ki.wer === 'claude') + '" class="' + (_ki.wer === 'claude' ? 'an' : '') + '">Claude</button>'
      +   '<button type="button" role="tab" data-ki="chatgpt" aria-selected="' + (_ki.wer === 'chatgpt') + '" class="' + (_ki.wer === 'chatgpt' ? 'an' : '') + '">ChatGPT</button>'
      + '</div>'
      + '<ol class="dpo-ki-schritte">' + schritte.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ol>'
      + (_ki.wer === 'chatgpt' ? '<div class="dpo-hinweis" data-ki-tarif>In ChatGPT Plus und Pro kann der Assistent durch die Einrichtung führen, speichern geht dort nicht. Dann übernimmst du die Werte hier.</div>' : '')
      + _kiStatusHtml()
      + '<div class="dpo-ki-zeile"><button type="button" class="dpo-r-btn" data-ki-pruefen>Ich bin verbunden, prüfen</button>'
      + '<a class="dpo-ki-link" href="' + esc(_kiLanding()) + '" target="_blank" rel="noopener">Ausführlich mit Bildern</a></div>';
  }

  function sKiAbsprung() {
    var n = KI_NAME[_ki.wer];
    return _kiStatusHtml()
      + '<div class="dpo-ki-start">'
      +   '<b>Einrichtung in ' + n + ' starten</b>'
      +   '<p>' + n + ' öffnet sich in einem neuen Tab, die Bitte steht schon im Eingabefeld. Du schickst sie selbst ab. '
      +   (_ki.wer === 'chatgpt' ? 'Wähle vorher über das Plus im Eingabefeld DealPilot aus. ' : '')
      +   'Dieses Fenster bleibt offen.</p>'
      +   '<div class="dpo-ki-zeile">'
      +     '<a class="dpo-b dpo-b-gold" data-ki-start href="' + esc(_kiUrl(_ki.wer)) + '" target="_blank" rel="noopener">In ' + n + ' starten ↗</a>'
      +     '<button type="button" class="dpo-r-btn" data-ki-kopie>Bitte kopieren</button>'
      +   '</div>'
      +   '<details class="dpo-ki-bitte"><summary>Ganz lesen</summary><pre>' + esc(KI_BITTE) + '</pre></details>'
      + '</div>'
      + '<p class="dpo-fuss">Im Chat fragt ' + n + ' nacheinander: Deine Daten für die PDFs, Anlegerprofil, Steuer, Bewertung und Detailgrad. '
      + 'Am Ende zeigt ' + n + ' dir alt und neu und speichert erst nach deinem Ja. Danach klickst du hier auf <b>Stand prüfen</b>.</p>';
  }

  function _kiZeilenHtml(zeilen, offen) {
    return '<ul class="dpo-ki-stand">' + zeilen.map(function (r) {
      var ok = !offen && r.wert;
      return '<li class="' + (ok ? 'ok' : 'offen') + '"><i>' + (ok ? '✓' : '·') + '</i><b>' + esc(r.titel) + '</b>'
        + '<span>' + esc(ok ? r.wert : 'noch offen') + '</span>'
        + (ok && r.herkunft ? '<em>' + esc(r.herkunft) + '</em>' : '') + '</li>';
    }).join('') + '</ul>';
  }

  function sKiZurueck() {
    var n = KI_NAME[_ki.wer];
    return '<div class="dpo-ki-ok">' + n + ' hat deine Einrichtung um ' + esc(_uhr(_ki.zeit)) + ' gespeichert. Die Werte gelten ab sofort '
      + 'für neue Objekte und Quick-Checks. Ändern kannst du alles unter <b>Einstellungen</b>.</div>'
      + _kiZeilenHtml(_ki.zeilen || [], false)
      + '<p class="dpo-vor" style="margin-top:16px"><b>Zwei Dinge noch hier, sie gehören zum Gerät.</b> Wie soll ' + esc(_marke()) + ' aussehen?</p>'
      + '<div class="dpo-kacheln dpo-kacheln-3" data-gruppe="aussehen">'
      + AUSSEHEN.map(function (a) {
          return '<button type="button" class="dpo-kachel' + (_wahl.aussehen === a.id ? ' an' : '') + '" data-aussehen="' + esc(a.id) + '">'
            + '<span class="dpo-k-name">' + esc(a.name) + '</span><span class="dpo-k-unter">' + esc(a.unter) + '</span>'
            + (a.standard ? '<span class="dpo-k-std">Standard</span>' : '') + '</button>';
        }).join('')
      + '</div>'
      + '<p class="dpo-vor" style="margin-top:16px"><b>Möchtest du einen kurzen Rundgang?</b> Zwei Minuten durch die wichtigsten Stellen der App.</p>'
      + '<div class="dpo-kacheln" data-gruppe="tour">'
      +   '<button type="button" class="dpo-kachel" data-tourwahl="ja"><span class="dpo-k-name">Ja, Rundgang starten</span>'
      +     '<span class="dpo-k-unter">Startet direkt nach der Einrichtung.</span></button>'
      +   '<button type="button" class="dpo-kachel an" data-tourwahl="nein"><span class="dpo-k-name">Nein, danke</span>'
      +     '<span class="dpo-k-unter">Du kannst ihn jederzeit über das Hilfe-Symbol oben starten.</span></button>'
      + '</div>'
      + '<input type="checkbox" id="dpo_tour" hidden>'
      + '<p class="dpo-fuss">Weiter geht es auf der Startseite. Dort warten fertige Fragen für ' + n + ', ein Klick, und ' + n
      + ' rechnet mit deinen Objekten.</p>';
  }

  function sKiLeer() {
    var n = KI_NAME[_ki.wer];
    return '<div class="dpo-hinweis" data-ki-leer>' + n + ' hat bisher nichts in ' + esc(_marke()) + ' gespeichert. Gespeichert wird erst, '
      + 'wenn du am Ende der Einrichtung im Chat Ja sagst. Ist der Chat noch offen, mach dort weiter und klick danach hier noch einmal auf <b>Stand prüfen</b>.'
      + (_ki.wer === 'chatgpt' ? ' In ChatGPT Plus und Pro geht speichern nicht, dann übernimmst du die Werte hier.' : '') + '</div>'
      + _kiZeilenHtml((_ki.zeilen || _kiStandZeilen(null, null, 0, _ki.wer).zeilen), true)
      + '<p class="dpo-fuss">Klappt es im Chat nicht, richtest du alles einfach hier ein. Was ' + n + ' schon gespeichert hat, ist dann vorbelegt.</p>';
  }

  var KI_ANSICHT = {
    wahl:      { titel: 'Wie willst du einrichten?', bau: sWeg, weiter: 'Weiter', links: 'Diesen Schritt überspringen' },
    verbinden: { titel: 'Verbinde deinen Assistenten', bau: sKiVerbinden, weiter: 'Weiter', links: 'Doch hier einrichten' },
    verbunden: { titel: 'Einrichtung im Chat starten', bau: sKiAbsprung, weiter: 'Stand prüfen', links: 'Doch hier einrichten' },
    zurueck:   { titel: 'Willkommen zurück', bau: sKiZurueck, weiter: 'Fertig, zur Startseite', links: '' },
    leer:      { titel: 'Noch nichts angekommen', bau: sKiLeer, weiter: 'Stand prüfen', links: 'Doch hier einrichten' }
  };

  /* Verbindung pruefen: derselbe Stand wie in der Fragen-Galerie (prompt-auswahl.js) */
  function _kiVerbindungPruefen() {
    var P = window.DpPromptAuswahl;
    if (!P || typeof P.standLesen !== 'function') { _ki.stand = { stand: 'unbekannt' }; _zeichne(); return Promise.resolve(_ki.stand); }
    _ki.laeuft = true; _zeichne();
    return Promise.resolve(P.standLesen()).then(function (s) { _ki.stand = s; }, function () { _ki.stand = { stand: 'unbekannt' }; })
      .then(function () { _ki.laeuft = false; if (_ov && _imWeg) _zeichne(); return _ki.stand; });
  }
  /* Stand am Konto lesen und anwenden. auto = beim Zurueckkehren in den Tab: nur weiter, wenn etwas angekommen ist. */
  function _kiStandPruefen(auto) {
    var V = window.DpVorgabenSync, K = window.DpKontoStammdaten;
    var a = V && typeof V.nachziehen === 'function' ? V.nachziehen() : Promise.resolve(null);
    var b = K && typeof K.nachziehen === 'function' ? K.nachziehen() : Promise.resolve(null);
    _ki.laeuft = true;
    return Promise.all([a, b]).then(function (r) {
      _ki.laeuft = false;
      var e = _kiStandZeilen(r[0] && r[0].wert, r[1] && r[1].wert, _ki.seit, _ki.wer);
      _ki.zeilen = e.zeilen;
      if (e.angekommen) { _ki.zeit = e.zeit; _ki.ansicht = 'zurueck'; }
      else if (!auto) _ki.ansicht = 'leer';
      if (_ov && _imWeg) _zeichne();
      return e;
    }, function () { _ki.laeuft = false; if (!auto) { _ki.ansicht = 'leer'; if (_ov && _imWeg) _zeichne(); } });
  }
  function _kiSichtbar() {
    if (!_ov || !_imWeg || _ki.weg !== 'ki' || document.visibilityState !== 'visible' || _ki.laeuft) return;
    if (_ki.ansicht === 'verbinden') _kiVerbindungPruefen();
    else if ((_ki.ansicht === 'verbunden' || _ki.ansicht === 'leer') && _ki.abgesprungen) _kiStandPruefen(true);
  }
  function _kiKopieren(text, knopf) {
    var fertig = function () { if (knopf) { var t = knopf.textContent; knopf.textContent = 'Kopiert'; setTimeout(function () { knopf.textContent = t; }, 1600); } };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(fertig, function () {}); return; }
    } catch (e) {}
    try {
      var ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); fertig();
    } catch (e) {}
  }
  /* „Doch hier einrichten“: weiter mit Schritt Aussehen. Was der Assistent schon gespeichert hat, ist vorbelegt. */
  function _hierEinrichten() {
    _ki.weg = 'app'; _imWeg = false; _schritt = 0;
    var V = window.DpVorgabenSync, K = window.DpKontoStammdaten;
    try { if (V && V.nachziehen) V.nachziehen(); } catch (e) {}
    try { if (K && K.nachziehen) K.nachziehen(); } catch (e) {}
    _zeichne();
  }
  /* Weiter im Weg-Zweig */
  function _kiWeiter() {
    if (_ki.ansicht === 'wahl') {
      if (_ki.weg !== 'ki') { _imWeg = false; _schritt = 0; _zeichne(); return; }
      _ki.ansicht = 'verbinden'; _zeichne(); _kiVerbindungPruefen(); return;
    }
    if (_ki.ansicht === 'verbinden') {
      if (!_kiVerbunden()) return;   /* erst nach geprüfter Verbindung */
      _ki.ansicht = 'verbunden'; if (!_ki.seit) _ki.seit = Date.now() - 10 * 60 * 1000; _zeichne(); return;
    }
    if (_ki.ansicht === 'verbunden' || _ki.ansicht === 'leer') { _kiStandPruefen(false); return; }
    if (_ki.ansicht === 'zurueck') { _abschliessen(true); }
  }
  function _kiZurueck() {
    if (_ki.ansicht === 'verbinden') _ki.ansicht = 'wahl';
    else if (_ki.ansicht === 'verbunden') _ki.ansicht = 'verbinden';
    else if (_ki.ansicht === 'leer' || _ki.ansicht === 'zurueck') _ki.ansicht = 'verbunden';
    _zeichne();
  }
  /** Die Punkte oben: mit Weg-Schritt, wenn er angeboten wird. Reine Funktion fuer den Pruefer. */
  function _liste(mitWeg) {
    return (mitWeg ? [{ titel: KI_ANSICHT.wahl.titel, kurz: 'Weg', weg: true }] : []).concat(SCHRITTE);
  }


  /* v1750 · ERKLAERUNGEN AN JEDES FELD.
     Marcel: „Es müssen Erklärungen, so Infofelder dran. Was ist zum Beispiel
     DSCR und wo setzen wir Standardwerte und erklären beim Tooltip warum."

     Zwei Dinge, nicht eines: WAS die Groesse ist und WARUM genau dieser
     Vorschlagswert dasteht. Der zweite Teil ist der wichtigere - er macht
     aus einer Zahl, die vom Himmel faellt, eine nachvollziehbare
     Empfehlung. Deshalb traegt jeder Text unten beides.

     Kein `title`-Attribut: das erscheint erst nach einer Sekunde Verharren,
     auf dem Handy nie. Ein eigener Knopf mit Klappbereich erreicht beide. */
  function _hilfe(id, text) {
    if (!text) return '';
    return '<button type="button" class="dpo-i" data-hilfe="' + id + '" '
      + 'aria-label="Erklärung" title="Erklärung einblenden">i</button>'
      + '<div class="dpo-i-text" id="dpo-h-' + id + '" hidden>' + esc(text) + '</div>';
  }

  function _num(id, label, wert, einheit, hilfe) {
    return '<div class="dpo-f"><label for="' + id + '">' + esc(label) + _hilfe(id, hilfe) + '</label>'
      + '<div class="dpo-iw"><input id="' + id + '" type="text" inputmode="decimal" value="'
      + esc(String(wert == null ? '' : wert).replace('.', ',')) + '">'
      + '<span class="dpo-eh">' + esc(einheit) + '</span></div></div>';
  }
  function _sel(id, label, opt, wert, hilfe) {
    return '<div class="dpo-f"><label for="' + id + '">' + esc(label) + _hilfe(id, hilfe) + '</label>'
      + '<select id="' + id + '">'
      + opt.map(function (o) {
          return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(wert) ? ' selected' : '') + '>'
            + esc(o[1]) + '</option>';
        }).join('')
      + '</select></div>';
  }

  /* ══ v1740d · HIER STAND EIN ZWEITER EINKOMMENSTEUERTARIF ══
     Ich hatte § 32a EStG selbst nachgebaut — und damit gegen die Regel
     „Rechenkerne nie duplizieren" verstossen, während drei Zeilen weiter
     oben steht, dass dieses Modul genau das vermeiden soll.

     Gemessen, was die Doppelung kostete:

       zvE       App (Tax)   mein Nachbau   Abweichung
       20.000      24,90        24,89         -0,01
       30.000      28,30        28,42         +0,12
       50.000      35,30        35,49         +0,19
       65.000      40,50        40,79         +0,29
       80.000      42,00        42,00          0

     > Keine dieser Abweichungen fällt auf. Genau das ist das Problem:
     > zwei Zahlen, die fast gleich sind, erkennt niemand als Widerspruch —
     > man hält die eine für einen Rundungsfehler der anderen.

     `Tax.calcGrenzsteuersatz()` ist der Kern, mit dem die App rechnet;
     derselbe, den die Automatik im Steuer-Tab nutzt. Gibt es ihn nicht,
     wird NICHT geschätzt, sondern nichts geliefert — eine Vorbelegung ist
     keinen eigenen Tarif wert.

     Die Kirchensteuer kommt oben drauf: sie ist ein Prozentsatz DER
     Einkommensteuer, keine eigene Tariffrage. */
  /* v2891 · DER SATZ DER GANZEN LAST aus tax.js (Tax.grenzsatzGesamt):
     Einkommensteuer (Grund- oder Splittingtabelle), Solidaritaetszuschlag mit
     Freigrenze und Milderungszone, Kirchensteuer MIT Sonderausgabenabzug.
     Hier stand Grenzsatz × (1 + Kirchensteuer) - ohne Soli, obwohl der Text
     ihn versprach, und ohne den Abzug (42 % und 9 % ergaben 45,78 % statt
     rund 44,1 %). */
  function _grenzsatz(zve, kirchePct, splitting) {
    if (!(zve > 0)) return null;
    var grenz = null;
    try {
      if (window.Tax && typeof Tax.grenzsatzGesamt === 'function') {
        grenz = Tax.grenzsatzGesamt(zve, undefined, { splitting: !!splitting, kist: Number(kirchePct) || 0 });
      }
    } catch (e) { grenz = null; }
    if (grenz == null || !isFinite(grenz)) return null;
    return Math.round(grenz * 10000) / 100;   /* in % */
  }

  /* ══ Modal ════════════════════════════════════════════════════════ */
  function zeige(ab) {
    /* v1740b · `if (_ov) return` allein reicht nicht: wird das Overlay von
       aussen aus dem DOM genommen - durch fremden Code, einen Neuaufbau
       der Seite oder beim Messen -, bleibt die Modulvariable gesetzt und
       das Modal laesst sich NIE WIEDER oeffnen. Der Merker sitzt dann an
       zwei Orten und nur einer wurde aufgeraeumt. Gefragt wird deshalb das
       DOM, nicht die Variable. */
    if (_ov && !_ov.isConnected) _ov = null;
    if (_ov) return;
    var alt = document.getElementById('dp-onboarding');
    if (alt) alt.remove();
    _schritt = Math.max(0, Math.min(SCHRITTE.length - 1, ab || 0));
    /* v7610 · Weg-Schritt nur mit Plan-Merkmal mcp_lesen oder mcp_schreiben, und nur am Anfang */
    _mitWeg = _kiFrei();
    _kiZuruecksetzen();
    _imWeg = _mitWeg && !(ab > 0);
    _kiVorschau();
    try { window.__dpOnboardingAktiv = true; } catch (e) {}

    _ov = document.createElement('div');
    _ov.id = 'dp-onboarding';
    _ov.className = 'dpo-ov';
    _ov.innerHTML =
      '<div class="dpo-kasten" role="dialog" aria-modal="true" aria-labelledby="dpo-titel">'
      + '<div class="dpo-kopf">'
      +   '<div class="dpo-marke">DealPilot</div>'
      /* v3410 · Schliessen-Knopf wie in allen Fenstern (Marcel 15.11.2026: „das soll einheitlich
         aussehen"). Schliessen heisst „spaeter weiter", nicht „erledigt" - siehe _schliessen(). */
      +   '<button type="button" class="dpo-zu" id="dpo-zu" aria-label="Schließen" title="Schließen, beim nächsten Start geht es hier weiter">'
      +     '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>'
      +   '</button>'
      +   '<div class="dpo-schritte" id="dpo-schritte"></div>'
      + '</div>'
      + '<div class="dpo-leib">'
      +   '<h2 id="dpo-titel"></h2>'
      +   '<div id="dpo-inhalt"></div>'
      + '</div>'
      + '<div class="dpo-fuss-leiste">'
      +   '<button type="button" class="dpo-b dpo-b-still" id="dpo-ueberspringen">Diesen Schritt überspringen</button>'
      +   '<div class="dpo-fuss-r">'
      +     '<button type="button" class="dpo-b dpo-b-still" id="dpo-zurueck">Zurück</button>'
      +     '<button type="button" class="dpo-b dpo-b-gold" id="dpo-weiter">Weiter</button>'
      +   '</div>'
      + '</div>'
      + '</div>';
    document.body.appendChild(_ov);
    _stil();
    _zeichne();

    /* v1749 · Ein Klick daneben darf nichts tun.
       Marcel: „Wenn man neben das Modal klickt, soll es sich nicht
       schließen." Im Code stand kein solcher Weg — der Eindruck kann also
       auch von einem durchgereichten Klick auf die App DAHINTER kommen, die
       dann ihrerseits etwas oeffnet. Beides erledigt dieselbe Zeile: der
       Klick stirbt am Hintergrund, statt weiterzulaufen. */
    _ov.addEventListener('mousedown', function (ev) {
      if (ev.target === _ov) { ev.preventDefault(); ev.stopPropagation(); }
    }, true);

    /* ══ v1961a · DIE LAGEFELDER BRAUCHEN 'change', NICHT 'click' ══════
       v1961 hat sie in den Klick-Faenger darunter gehaengt. Der faengt
       Klicks - eine Eingabe erreicht ihn nie.

       Dass das Haekchen daneben (dpo_zins_auto) dort funktioniert, hat
       den Fehler verdeckt: ein Klick auf eine Checkbox IST ein Klick.

       Gemessen im laufenden Assistenten: 4,75 getippt, im Profil stand
       weiterhin 3,5. */
    _ov.addEventListener('change', function (ev) {
      var t = ev.target;
      if (t && t.classList && t.classList.contains('dpo-lage-std')) {
        try {
          if (window.DealPilotLageProfil && window.DealPilotLageProfil.setzeStandard) {
            window.DealPilotLageProfil.setzeStandard(t.value);
          }
        } catch (e) {}
        return;
      }
      if (!t || !t.classList || !t.classList.contains('dpo-lage-f')) return;
      try {
        if (window.DealPilotLageProfil) {
          window.DealPilotLageProfil.setze(t.getAttribute('data-k'), 'ziel_bmr', t.value);
        }
      } catch (e) {}
    });

    _ov.addEventListener('click', function (ev) {
      if (ev.target === _ov) { ev.preventDefault(); ev.stopPropagation(); return; }
      /* v7610 · Weg-Schritt und Einrichtung mit Claude oder ChatGPT */
      var kz = ev.target.closest ? ev.target.closest('[data-weg],[data-ki],[data-ki-pruefen],[data-ki-adresse],[data-ki-kopie],[data-ki-start]') : null;
      if (kz) {
        if (kz.hasAttribute('data-weg')) {
          _ki.weg = kz.getAttribute('data-weg') === 'ki' ? 'ki' : 'app';
          Array.prototype.forEach.call(kz.parentNode.querySelectorAll('.dpo-kachel'), function (x) { x.classList.remove('an'); });
          kz.classList.add('an');
          return;
        }
        if (kz.hasAttribute('data-ki')) { _ki.wer = kz.getAttribute('data-ki') === 'chatgpt' ? 'chatgpt' : 'claude'; _zeichne(); return; }
        if (kz.hasAttribute('data-ki-pruefen')) { _kiVerbindungPruefen(); return; }
        if (kz.hasAttribute('data-ki-adresse')) { _kiKopieren(_kiAdresse(), kz); return; }
        if (kz.hasAttribute('data-ki-kopie')) { _ki.abgesprungen = true; _kiKopieren(KI_BITTE, kz); return; }
        if (kz.hasAttribute('data-ki-start')) { _ki.abgesprungen = true; return; }   /* der Link oeffnet selbst im neuen Tab */
      }
      var k = ev.target.closest ? ev.target.closest('[data-aussehen],[data-typ],[data-pilotwahl],[data-tourwahl],[data-dgwahl]') : null;
      if (k) {
        if (k.hasAttribute('data-dgwahl')) {   /* v3073 · Detailgrad = Vorgabe für neue Objekte */
          _wahl.detailgrad = parseInt(k.getAttribute('data-dgwahl'), 10) || 1;
          try {
            if (window.DpDetailgrad && DpDetailgrad.vorgabeSetzen) DpDetailgrad.vorgabeSetzen(_wahl.detailgrad);
            else localStorage.setItem('dp_detailgrad_zuletzt', String(_wahl.detailgrad));
          } catch (e) {}
          Array.prototype.forEach.call(k.parentNode.querySelectorAll('.dpo-kachel'), function (x) { x.classList.remove('an'); });
          k.classList.add('an');
          return;
        }
        if (k.hasAttribute('data-tourwahl')) {   /* v3016l */
          var tc = el('dpo_tour'); if (tc) tc.checked = k.getAttribute('data-tourwahl') === 'ja';
          Array.prototype.forEach.call(k.parentNode.querySelectorAll('.dpo-kachel'), function (x) { x.classList.remove('an'); });
          k.classList.add('an');
          return;
        }
        if (k.hasAttribute('data-pilotwahl')) {
          _wahl.pilot = k.getAttribute('data-pilotwahl');
          try { if (window.DealPilotPilot && DealPilotPilot.setOrt) DealPilotPilot.setOrt(_wahl.pilot); } catch (e) {}
        } else if (k.hasAttribute('data-aussehen')) {
          _wahl.aussehen = k.getAttribute('data-aussehen');
          _aussehenAnwenden(_wahl.aussehen);
        } else { _wahl.typ = k.getAttribute('data-typ'); }
        Array.prototype.forEach.call((k.parentNode || _ov).querySelectorAll('.dpo-kachel'), function (x) { x.classList.remove('an'); });
        k.classList.add('an');
        return;
      }
      /* v1750 · Erklärung auf- und zuklappen */
      var ib = ev.target.closest ? ev.target.closest('[data-hilfe]') : null;
      if (ib) {
        var box = document.getElementById('dpo-h-' + ib.getAttribute('data-hilfe'));
        if (box) { box.hidden = !box.hidden; ib.classList.toggle('an', !box.hidden); }
        return;
      }
      if (ev.target.id === 'dpo_zins_auto') { _zinsFeld(); return; }
      /* v2184: Standard-Set oder selbst festlegen */
      if (ev.target.name === 'dpo_set') {
        if (_sets() && ev.target.value !== 'standard') _wahl.set = ev.target.value;
        var eigen = ev.target.value === 'eigen', box = el('dpo-s3-eigen');
        if (box) box.hidden = !eigen;
        [].forEach.call(document.querySelectorAll('.dpo-set-k'), function (k) {
          k.classList.toggle('an', !!(k.querySelector('input') || {}).checked);
        });
        return;
      }
      /* v1961a: hier stand die Behandlung der Lagefelder. Sie gehoert
         nicht in den KLICK-Faenger - eine Eingabe ist kein Klick. Sie
         sitzt jetzt in einem eigenen 'change'-Listener weiter oben. */
      if (ev.target.id === 'dpo-rechnen') { _rechnen(); return; }
      if (ev.target.id === 'dpo-weiter') { if (_imWeg) { _kiWeiter(); return; } _sichern(); _vor(); return; }
      if (ev.target.id === 'dpo-zurueck') {
        if (_imWeg) { _kiZurueck(); return; }
        if (_schritt === 0 && _mitWeg) { _sichern(); _imWeg = true; _ki.ansicht = 'wahl'; _zeichne(); return; }   /* v7610 */
        _sichern(); _zurueck(); return;
      }
      if (ev.target.id === 'dpo-ueberspringen') {
        if (_imWeg) { if (_ki.ansicht === 'wahl') { _ki.weg = 'app'; _imWeg = false; _schritt = 0; _zeichne(); } else _hierEinrichten(); return; }   /* v7610 */
        _vor(); return;
      }
      if (ev.target.closest && ev.target.closest('#dpo-zu')) { _schliessen(); return; }
    });
  }

  function _rechnen() {
    var zve = parseFloat(String((el('dpo_zve') || {}).value || '').replace(/\./g, '').replace(',', '.'));
    var k = (el('dpo_kirche') || {}).value || '0';
    var erg = el('dpo-r-erg');
    if (!erg) return;
    var g = _grenzsatz(zve, k, ((el('dpo_veranl') || {}).value === '1'));
    if (g == null) {
      erg.innerHTML = '<span class="dpo-r-fehl">'
        + (zve > 0 ? 'Der Steuerrechner ist gerade nicht geladen, trag den Satz bitte direkt ein.'
                   : 'Bitte ein zu versteuerndes Einkommen eintragen.')
        + '</span>';
      return;
    }
    erg.innerHTML = 'Geschätzter Grenzsteuersatz: <b>' + String(g).replace('.', ',') + ' %</b>'
      + '<button type="button" class="dpo-r-uebernehmen" id="dpo-uebernehmen">übernehmen</button>';
    var b = el('dpo-uebernehmen');
    if (b) b.onclick = function () {
      var f = el('dpo_grenz'); if (f) f.value = String(g).replace('.', ',');
      erg.innerHTML = '<span class="dpo-r-ok">Übernommen: ' + String(g).replace('.', ',') + ' %</span>';
    };
  }

  function _aussehenAnwenden(id) {
    var a = AUSSEHEN.filter(function (x) { return x.id === id; })[0];
    try { if (window.DealPilotLayout && DealPilotLayout.setze) DealPilotLayout.setze(id || ''); } catch (e) {}
    try {
      /* v1748b · DAS FALSCHE MODUL.
         Hier stand `DealPilotKartenVariante.setze('bordkarte')`. Gemessen am
         01.10.2026 am laufenden System:

           DealPilotKartenVariante.varianten   "" v1 v2 v3 v4 v5 v6  (Farbfassungen)
           DealPilotKartenStil.stile           zeile · kartei · buetten
           DealPilotObjektkarte.stile          "" bordkarte kante datenzeile ampel …

         „bordkarte" kennt nur das DRITTE Modul. Die anderen beiden setzen bei
         einem unbekannten Wert still auf "" zurueck — kein Fehler, keine
         Meldung, nur keine Bordkarte.

         > Ein Versprechen im Einrichtungsfenster, das keinen Code hat, der es
         > einloest, faellt niemandem auf: der Nutzer kennt die Bordkarte ja
         > nicht und vermisst sie deshalb auch nicht. */
      if (a && a.karte && window.DealPilotObjektkarte && DealPilotObjektkarte.setze) {
        DealPilotObjektkarte.setze(a.karte);
      }
    } catch (e) {}
    /* v2251 · Marcel am 15.10.2026: „Standard-Aussehen Karte immer Bütten
       nehmen." Der Kartenstil (karten-stil.js: zeile · kartei · buetten)
       ist eine eigene Ebene neben der Objektkarte darüber - er gilt in
       allen vier Ansichten gleich. */
    try {
      if (window.DealPilotKartenStil && DealPilotKartenStil.setze) DealPilotKartenStil.setze(KARTENSTIL);
    } catch (e) {}
  }

  function _zahl(id) {
    var e = el(id); if (!e) return null;
    var v = parseFloat(String(e.value || '').replace(/\./g, '').replace(',', '.'));
    return isFinite(v) ? v : null;
  }

  function _sichern() {
    if (_imWeg) return;   /* v7610 · der Weg-Schritt hat keine Felder */
    /* v2251: wer im ersten Schritt nur „Weiter" drückt, bekommt den
       Standard trotzdem gesetzt - bisher wirkte die Wahl nur per Klick. */
    if (_schritt === 0) { try { _aussehenAnwenden(_wahl.aussehen); } catch (e) {} }
    if (_schritt === 1) {
      try {
        var s = (window.Settings && Settings.get()) || {};
        var neu = {};
        Object.keys(s).forEach(function (k) { neu[k] = s[k]; });
        var m = { dpo_name:'user_name', dpo_firma:'user_company', dpo_strasse:'pdf_address',
                  dpo_plz:'pdf_plz', dpo_ort:'pdf_city', dpo_tel:'pdf_phone', dpo_mail:'pdf_email' };
        Object.keys(m).forEach(function (id) { var e = el(id); if (e && e.value.trim()) neu[m[id]] = e.value.trim(); });
        if (window.Settings && Settings.save) Settings.save(neu);
        /* Bundesland aus der PLZ — davon haengt die Grunderwerbsteuer ab */
        var plz = (el('dpo_plz') || {}).value || '';
        var bl = _blAusPlz(plz);
        if (bl) profilSchreiben({ bundesland: bl });
      } catch (e) {}
    }
    if (_schritt === 2) {
      /* v2551 · Ein gewähltes Anlegerprofil schreibt SEINE Werte - die Felder stehen
         dann zugeklappt und tragen nur die Vorbelegung. */
      var _st = _setGewaehlt(), _w = _st ? (_st.werte || {}) : null;
      var _p = function (k, id) { var x = _w ? parseFloat(_w[k]) : NaN; return isFinite(x) ? x : _zahl(id); };
      if (_st) {
        _wahl.basis = _st.ds; _wahl.typ = _st.ds;
        if (String(_w.ip_angebot_abschlag_pct || '').trim()) profilSchreiben({ angebot_abschlag_pct: parseFloat(_w.ip_angebot_abschlag_pct) });
        else {   /* v2554b: leer = Marktdurchschnitt - ein frueher gewaehltes 9 % darf nicht stehen bleiben */
          try { var _IP = window.DealPilotInvestmentProfile, _pp = _IP && _IP.load ? _IP.load() : null;
                if (_pp && _pp.angebot_abschlag_pct != null) { delete _pp.angebot_abschlag_pct; _IP.save(_pp); } } catch (e) {}
        }
        try { if (window.DpStandardKarten && DpStandardKarten.perScore) DpStandardKarten.perScore(_st.ds); } catch (e) {}
      } else if (_sets()) { _wahl.basis = null; }
      profilSchreiben({
        zinsbindung_default: _zahl('dpo_zinsbindung'),
        zins_margin: (el('dpo_margin') || {}).value || 'standard',
        tilgung_default: _p('ip_tilgung_default', 'dpo_tilgung'),
        ek_quote_default: _p('ip_ek_quote_default', 'dpo_ek'),
        mietausfall_pct: _p('ip_mietausfall_pct', 'dpo_mietausfall'),
        min_dscr: _p('ip_min_dscr', 'dpo_dscr'),
        max_ltv: _zahl('dpo_ltv'),
        /* v1750 · Haken an = null, und genau das liest getZins() als
           „nimm den indikativen Satz". Der angezeigte Wert im gesperrten
           Feld wird bewusst NICHT geschrieben: er ist eine Anzeige des
           heutigen Marktzinses, kein Beschluss. Wer ihn einfrieren wollte,
           hätte den Haken rausgenommen. */
        zins_override: ((el('dpo_zins_auto') || {}).checked ? null : _zahl('dpo_zins'))
      });
    }
    if (_schritt === 3) {
      var g = _zahl('dpo_grenz');
      if (g != null) profilSchreiben({ grenzsteuersatz: g });
      /* v2891: Veranlagung und Kirchensteuer in DENSELBEN Speicher wie die
         Steuerangaben im Tab Steuern - ein Wert, kein zweiter. */
      var _ve = el('dpo_veranl'), _ki = el('dpo_kirche');
      try {
        var P = window.DealPilotInvestmentProfile;
        if (P && P.load && P.save) {
          var akt = P.load() || {};
          if (_ve) akt.splitting = (_ve.value === '1');
          if (_ki) akt.kirchensteuer = parseInt(_ki.value, 10) || 0;
          P.save(akt);
        }
      } catch (e) {}
      var _zv = _zahl('dpo_zve');
      if (_zv != null && _zv > 0 && window.DealPilotZvE && DealPilotZvE.setCurrent) DealPilotZvE.setCurrent(_zv);
    }
    if (_schritt === 4) {
      var t = _profile().filter(function (x) { return x.id === _wahl.typ; })[0];
      /* v1770 · PASST DER SCHLUESSEL NICHT, FIEL HIER ALLES STILL AUS.
         Genau das ist mit "ausgewogen" passiert: kein Treffer, kein `t`,
         kein Schreiben — und keine Meldung. Jetzt gilt das erste Profil,
         und die Konsole sagt es.

         > Ein Rueckfall ohne Hinweis ist eine zweite Tarnung fuer
         > denselben Fehler. */
      if (!t) {
        var alle = _profile() || [];
        t = alle.length ? alle[0] : null;
        try {
          console.warn('[dpo] Investortyp nicht bekannt: ' + _wahl.typ
            + ' -> es gilt ' + (t ? t.id : '(keines)')
            + ' | bekannt: ' + alle.map(function (x) { return x.id; }).join(', '));
        } catch (e) {}
      }
      if (t) {
        /* ═══ v1776 · DAS PROFIL ÜBERSCHRIEB, WAS DER NUTZER EINGEGEBEN HAT ═══

           Marcel am 02.10.2026: „Also ich weiß gar nicht, wofür du diese
           drei Finanzierungsgrenzen haben möchtest. … Ich würde dann die
           bestehenden nehmen, die wir jetzt hier haben. Die halte ich für
           sehr realistisch. … wichtig ist natürlich auch, dass man sich
           die selber setzen kann."

           Die Frage war berechtigt, und die Messung gibt ihm recht:

             Schritt 3 „Finanzierung"   dpo_ek · dpo_ltv · dpo_dscr
                                        -> ek_quote_default, max_ltv, min_dscr
             Schritt 5 „Profil"         ueberschrieb GENAU DIESE DREI

           Der Nutzer gibt sie zwei Schritte vorher selbst ein, mit je
           einem Absatz Erklaerung daneben — und das Profil warf sie weg.

           > Ein Fenster, das erst nach einem Wert fragt und ihn zwei
           > Schritte spaeter selbst ueberschreibt, hat nicht gefragt,
           > sondern sich erkundigt.

           Dass die Werte WIRKEN, ist gemessen: `dealscore2-ui.js:286/291`
           zeigt sie seit v1356 als eigene Ampel neben dem Score. Und
           selbst setzen kann man sie an zwei Stellen — hier in Schritt 3
           und spaeter unter `investment-profile.js` (`ip_min_dscr`,
           `ip_max_ltv`, `ip_ek_quote_default`).

           Geschrieben wird deshalb nur noch, was zum PROFIL gehoert: der
           Risikotext. Die Zahlen auf der Kachel bleiben als Orientierung
           stehen — sie sagen, was fuer dieses Profil typisch ist, und
           beschliessen nichts. */
        profilSchreiben({ ai_risk: t.risk });
        /* v1749 · DAS WAR DIE EIGENTLICHE LUECKE.
           Hier endete das Setup bisher: es schrieb die Finanzierungsgrenzen
           und war fertig. Der DealScore las davon nichts — sein Profil
           steht in `dp_dealscore2_preset`, und das blieb unberuehrt.

           > Ein Fenster, das nach dem Investortyp fragt und die Antwort
           > dann nicht an die Stelle gibt, die danach rechnet, hat nur
           > gefragt. */
        try {
          if (window.DealScore2 && typeof window.DealScore2.setActivePreset === 'function') {
            window.DealScore2.setActivePreset(t.id);
          }
        } catch (e) {}
      }
    }
  }

  /* PLZ → Bundesland, grob nach Leitzahlbereichen. Fuer die
     Grunderwerbsteuer-Vorbelegung genau genug; am Objekt wird sie ohnehin
     aus der echten Adresse bestimmt. */
  /* Je Leitregion (erste zwei Ziffern) ein Land. Als KETTE geschrieben
     hatte ich sie zuerst falsch - zwei Bedingungen ueberdeckten einander
     und eine Zeile war unerreichbar. Eine Tabelle laesst sich lesen und
     gegenpruefen, eine Kette aus 20 Vergleichen nicht. */
  var PLZ_LAND = {
    '01':'SN','02':'SN','03':'BB','04':'SN','06':'ST','07':'TH','08':'SN','09':'SN',
    '10':'BE','12':'BE','13':'BE','14':'BB','15':'BB','16':'BB',
    '17':'MV','18':'MV','19':'MV',
    '20':'HH','21':'HH','22':'HH','23':'SH','24':'SH','25':'SH',
    '26':'NI','27':'NI','28':'HB','29':'NI','30':'NI','31':'NI',
    '32':'NW','33':'NW','34':'HE','35':'HE','36':'HE','37':'NI','38':'NI','39':'ST',
    '40':'NW','41':'NW','42':'NW','44':'NW','45':'NW','46':'NW','47':'NW','48':'NW','49':'NI',
    '50':'NW','51':'NW','52':'NW','53':'NW','54':'RP','55':'RP','56':'RP',
    '57':'NW','58':'NW','59':'NW',
    '60':'HE','61':'HE','63':'HE','64':'HE','65':'HE','66':'SL','67':'RP','68':'BW','69':'BW',
    '70':'BW','71':'BW','72':'BW','73':'BW','74':'BW','75':'BW','76':'BW','77':'BW','78':'BW','79':'BW',
    '80':'BY','81':'BY','82':'BY','83':'BY','84':'BY','85':'BY','86':'BY','87':'BY',
    '88':'BW','89':'BW',
    '90':'BY','91':'BY','92':'BY','93':'BY','94':'BY','95':'BY','96':'BY','97':'BY',
    '98':'TH','99':'TH'
  };
  function _blAusPlz(plz) {
    var p = String(plz || '').replace(/\D/g, '').slice(0, 2);
    if (p.length < 2) return null;
    return PLZ_LAND[p] || null;
  }

  function _vor() {
    if (_schritt < SCHRITTE.length - 1) { _schritt++; _lsSet(_schrittKey(), String(_schritt)); _zeichne(); }
    else { _abschliessen(); }
  }
  function _zurueck() { if (_schritt > 0) { _schritt--; _zeichne(); } }

  /* v3299 · Befund 2j: der Kunde eines Partners las beim ersten Start
     "Wie soll DealPilot aussehen?". Mit aktivem Partner-Branding neutral;
     ohne Partner bleibt der Titel, wie er ist. */
  function _titelFuerMarke(t) {
    try {
      var W = window.DealPilotWhitelabel;
      if (!(W && W.isActive && W.isActive() && W.label && W.label())) return t;
      if (t === 'Wie soll DealPilot aussehen?') return 'Wie soll deine App aussehen?';
      if (t === 'Wie soll DealPilot bewerten?') return 'Wonach soll bewertet werden?';
      return String(t).replace(/DealPilot/g, W.label());
    } catch (e) { return t; }
  }

  function _zeichne() {
    /* v7610 · Weg-Schritt (Wie willst du einrichten?) vor Aussehen, nur mit Plan-Merkmal */
    var liste = _liste(_mitWeg), idx = _imWeg ? 0 : _schritt + (_mitWeg ? 1 : 0);
    var A = _imWeg ? KI_ANSICHT[_ki.ansicht] : null;
    var s = A || SCHRITTE[_schritt];
    /* v2096: im Schritt „Aussehen" den Schleier wegnehmen und den Kasten
       zur Seite legen, damit die App dahinter WAHRHEITSGEMAESS zu sehen
       ist. Die Begruendung mit den gemessenen Zahlen steht am CSS. */
    try { if (_ov) _ov.classList.toggle('dpo-ov-schau', !_imWeg && _schritt === 0); } catch (e) {}
    el('dpo-titel').textContent = _titelFuerMarke(s.titel);
    el('dpo-inhalt').innerHTML = s.bau();
    el('dpo-schritte').innerHTML = liste.map(function (x, i) {
      return '<span class="dpo-pkt' + (i === idx ? ' an' : (i < idx ? ' fertig' : '')) + '">'
        + '<i></i>' + esc(x.kurz) + '</span>';
    }).join('');
    el('dpo-zurueck').style.visibility = (A ? _ki.ansicht === 'wahl' : (_schritt === 0 && !_mitWeg)) ? 'hidden' : '';
    el('dpo-weiter').textContent = A ? A.weiter : ((_schritt === SCHRITTE.length - 1) ? 'Fertig, los geht’s' : 'Weiter');
    /* v7610 · Weiter beim Verbinden erst nach geprüfter Verbindung, „Doch hier einrichten“ geht immer */
    el('dpo-weiter').disabled = !!(A && _ki.ansicht === 'verbinden' && !_kiVerbunden());
    var ueb = el('dpo-ueberspringen');
    if (ueb) { ueb.textContent = A ? (A.links || '') : 'Diesen Schritt überspringen'; ueb.style.display = (A && !A.links) ? 'none' : ''; }
    try { el('dpo-inhalt').scrollTop = 0; } catch (e) {}

    /* v1750 · Das Zinsfeld richtet sich nach dem Haken — beim Zeichnen UND
       wenn Zinsbindung oder Zinsstufe wechseln. Ohne das Zweite zeigt das
       gesperrte Feld den Satz der vorigen Bindung, und niemand sieht den
       Unterschied zwischen 5 und 20 Jahren, über den dieser Schritt
       entscheiden lässt. */
    if (el('dpo_zins_auto')) {
      _zinsFeld();
      ['dpo_zinsbindung', 'dpo_margin'].forEach(function (id) {
        var e = el(id);
        if (e && !e._dpoWired) { e._dpoWired = 1; e.addEventListener('change', _zinsFeld); }
      });
    }
  }

  /* ══ v2251 · NACH DEM SETUP STEHT EIN LEERES OBJEKT DA ════════════
     Marcel am 15.10.2026: „Standard soll auch ein leeres Objekt angezeigt
     werden, je nachdem ob man die Tour macht oder nicht."

     Bisher stand nach der Anmeldung der Quick-Check offen (auth.js V225)
     oder, nach der Tour, das Formular des eben GELOESCHTEN Demo-Objekts.

     ANGEZEIGT, nicht ANGELEGT: der Knopf „Neues Objekt" speichert sofort
     eine leere Karte (newobj-fixes.js `saveEmptyCard`). Ein neues Konto hat
     aber schon das Demo aus der Bestaetigung (registerWithVerify.js,
     `assignDemoObject`), und das Demo zaehlt gegen die Plan-Grenze - eine
     zweite, leere Karte koennte im Free-Plan am Limit scheitern und waere
     ohnehin eine Karteileiche. Deshalb haelt der Sperrmerker
     `_dpEmptyCardSaving` das Speichern an; das Formular steht leer da, und
     der Auto-Save legt das Objekt an, sobald etwas eingetragen ist.
     Auf den Rundgang ruft `tour-engine.js` dieselbe Funktion, nachdem er
     beendet ist. */
  function leeresObjekt() {
    try {
      if (document.body.classList.contains('qc-standalone-active') && typeof window.exitQuickCheckMode === 'function') {
        window.exitQuickCheckMode();
      }
    } catch (e) {}
    try {
      if (typeof window.newObj !== 'function') return;
      /* Ein geloeschtes Demo darf nicht mehr als „geladen" gelten - sonst
         sichert newObj es vor dem Leeren und legt es neu an (v1268). */
      window._currentObjKey = null;
      window._dpEmptyCardSaving = true;
      window.newObj({ ohneAuswahl: true });
      setTimeout(function () { window._dpEmptyCardSaving = false; }, 2000);
    } catch (e) { window._dpEmptyCardSaving = false; }
  }

  /* v3410 · Schliessen ohne Abschluss. Der FERTIG-Merker bleibt UNGESETZT (lokal und damit auch
     im Konto-Abgleich konto-stammdaten.js, der nur onboarding_fertig hochlaedt): beim naechsten
     Laden oder Anmelden kommt die Einrichtung wieder, und zwar am gemerkten Schritt. Nichts wird
     gesichert, was nicht schon „Weiter" gesichert hat - wie „Diesen Schritt überspringen".
     Der Rundgang startet nicht (tour-engine.js wartet auf istFertig()). */
  function _schliessen() {
    _lsSet(_schrittKey(), String(_schritt));
    try { window.__dpOnboardingAktiv = false; } catch (e) {}
    if (_ov) { _ov.remove(); _ov = null; }
  }

  function _abschliessen(zurStart) {   /* v7610 · zurStart: Einrichtung mit Claude oder ChatGPT endet auf der Startseite */
    if (zurStart) { try { _aussehenAnwenden(_wahl.aussehen); } catch (e) {} }
    /* v2249: der Haken im letzten Schritt entscheidet ueber den Rundgang.
       Gelesen, BEVOR das Fenster verschwindet. Fehlt er (alter Stand),
       gilt das Bisherige: Rundgang. */
    var tourEl = el('dpo_tour'), mitTour = tourEl ? !!tourEl.checked : true;
    var jetzt = new Date().toISOString();
    _lsSet(_fertigKey(), jetzt);
    _lsSet(FERTIG_KEY, jetzt);
    try { localStorage.removeItem(_schrittKey()); localStorage.removeItem(SCHRITT_KEY); } catch (e) {}
    try { window.__dpOnboardingAktiv = false; } catch (e) {}
    if (_ov) { _ov.remove(); _ov = null; }
    /* Jetzt erst der Rundgang — er zeigt die Oberflaeche, die eben
       gewaehlt wurde. */
    try {
      if (mitTour && window.DpTour && typeof DpTour.start === 'function') {
        window.__dpNachSetup = true;   /* die Tour zeigt danach das leere Objekt */
        setTimeout(function () { DpTour.start(); }, 500);
      } else if (zurStart && window.DpStartbereich && typeof DpStartbereich.oeffnen === 'function') DpStartbereich.oeffnen();
      else leeresObjekt();
    } catch (e) {}
  }

  function _stil() {
    if (el('dpo-stil')) return;
    var s = document.createElement('style');
    s.id = 'dpo-stil';
    s.textContent = [
      /* v1749 · DER HINTERGRUND MUSS SICHTBAR BLEIBEN.
         Marcel: „Der Hintergrund sollte nicht so ausgegraut sein, damit man
         sehen kann, wie sich die Optik im Hintergrund ändert."
         Hier stand `rgba(5,5,5,.82)` PLUS `blur(4px)`. Beides zusammen macht
         genau die Ansicht unlesbar, über die Schritt 1 entscheiden lässt.
         Jetzt .34 statt .82 und keine Unschaerfe — der Kasten traegt seinen
         Kontrast selbst (heller Grund, kraeftiger Schatten). */
      '.dpo-ov{position:fixed;inset:0;z-index:100000;background:rgba(5,5,5,.34);display:flex;align-items:center;justify-content:center;padding:18px;font-family:Inter,system-ui,sans-serif}',
      '.dpo-kasten{background:#FDFCFA;color:#1b1815;border-radius:18px;width:min(760px,100%);max-height:min(92vh,860px);display:flex;flex-direction:column;box-shadow:0 30px 80px -20px rgba(0,0,0,.6);overflow:hidden}',
      '.dpo-kopf{background:linear-gradient(110deg,var(--wl-e8cc7a,#E8CC7A),var(--wl-c9a84c,#C9A84C) 55%,var(--wl-b8932f,#b8932f));padding:13px 20px;display:flex;align-items:center;gap:16px;flex-wrap:wrap}',
      '.dpo-marke{font-family:"Space Grotesk",Inter,sans-serif;font-weight:700;font-size:15px;color:#1a1508;letter-spacing:.2px}',
      '.dpo-schritte{display:flex;gap:12px;flex-wrap:wrap;margin-left:auto}',
      /* v3410 · Schliessen wie der Haus-Knopf (v3358/v3370, .dp-band-close in Einstellungen und Hilfe):
         quadratisch 32 px, Radius 9 px, dunkle Flaeche mit Goldkante; auf dem Handy 44 px.
         Steht im DOM VOR den Schritten, damit er auf dem Handy oben rechts bleibt, wenn die Schritte
         auf eine eigene Zeile brechen; am Rechner rueckt er per order ans Ende. */
      '#dp-onboarding .dpo-zu{order:3;flex:0 0 32px;width:32px;height:32px;padding:0;margin:0;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;'
        + 'background:#17130d;border:1.5px solid var(--wl-e8cc7a,rgba(232,204,122,.8));color:var(--gold-hi,var(--wl-e8cc7a,#E8CC7A));border-radius:9px;box-shadow:0 2px 8px rgba(0,0,0,.35);cursor:pointer;line-height:1}',
      '#dp-onboarding .dpo-zu svg{width:15px;height:15px;pointer-events:none}',
      '#dp-onboarding .dpo-zu:hover{background:var(--gold,var(--wl-c9a84c,#C9A84C));border-color:var(--gold-hi,var(--wl-e8cc7a,#E8CC7A));color:#1a1508}',
      '#dp-onboarding .dpo-zu:focus-visible{outline:2px solid #1a1508;outline-offset:2px}',
      '.dpo-pkt{display:flex;align-items:center;gap:5px;font-family:"JetBrains Mono",monospace;font-size:9.5px;letter-spacing:.6px;text-transform:uppercase;color:rgba(26,21,8,.5)}',
      '.dpo-pkt i{width:7px;height:7px;border-radius:50%;background:rgba(26,21,8,.25);display:block}',
      '.dpo-pkt.an{color:#1a1508;font-weight:700}.dpo-pkt.an i{background:#1a1508}',
      '.dpo-pkt.fertig{color:rgba(26,21,8,.75)}.dpo-pkt.fertig i{background:rgba(26,21,8,.6)}',
      '.dpo-leib{padding:22px 24px;overflow-y:auto;flex:1 1 auto;min-height:0}',
      '.dpo-leib h2{font-family:"Space Grotesk",Inter,sans-serif;font-size:21px;margin:0 0 10px;color:#1b1815}',
      '.dpo-vor-klein{font-size:12.5px;opacity:.78;margin-top:-4px}',   /* v1776 */
      '.dpo-vor{font-size:13.5px;line-height:1.6;color:#55504a;margin:0 0 16px}',
      '.dpo-fuss{font-size:11.5px;line-height:1.55;color:#7A7370;margin:12px 0 0}',

      /* ── v1750 · Erklärungen, Häkchen, Fundort ───────────────────────
         Der i-Knopf sitzt IM Label, damit er mit der Beschriftung
         zusammen umbricht statt daneben zu stehen. Die Erklärung klappt
         unter das ganze Feld (grid-column:1/-1), sonst quetscht sie die
         Rasterspalte zusammen. */
      '.dpo-f label{display:flex;align-items:center;gap:6px}',
      '.dpo-i{flex:0 0 auto;width:15px;height:15px;border-radius:50%;border:1px solid #C9BFA8;'
        + 'background:#fff;color:#8A7F6B;font-size:10px;line-height:1;font-weight:700;'
        + 'cursor:pointer;padding:0;font-family:Inter,system-ui,sans-serif}',
      '.dpo-i:hover{border-color:var(--wl-b8932f,#b8932f);color:var(--wl-b8932f,#b8932f)}',
      '.dpo-i.an{background:var(--wl-c9a84c,#C9A84C);border-color:var(--wl-c9a84c,#C9A84C);color:#1b1815}',
      '.dpo-i-text{grid-column:1/-1;margin:-2px 0 2px;padding:9px 11px;border-radius:7px;'
        + 'background:#F6F3EC;border:1px solid #E6E1D6;font-size:11.5px;line-height:1.6;color:#5E574F;'
        /* v2178: der Text sitzt im <label> und erbte dessen Versalien und Monospace (Marcel: ‚die ganzen Infotexte ... sind gross geschrieben') */
        + 'text-transform:none;letter-spacing:normal;font-family:Inter,system-ui,sans-serif;font-weight:400}',

      '.dpo-haken{display:flex;align-items:center;gap:9px;margin:0 0 12px;padding:10px 12px;'
        + 'border:1px solid #E6E1D6;border-radius:9px;background:#FBF9F4;cursor:pointer;font-size:12.5px}',
      '.dpo-haken input{width:15px;height:15px;flex:0 0 auto;cursor:pointer}',

      /* Gesperrt heisst „wird gerade von uns gefüllt", nicht „kaputt" —
         deshalb lesbar grau und nicht ausgeblichen. */
      '.dpo-gesperrt{background:#F2EFE8;color:#8A8278;cursor:not-allowed}',

      '.dpo-fund{margin-top:14px;padding:12px 14px;border-radius:9px;background:#FBF9F4;'
        + 'border:1px solid #E6E1D6}',
      '.dpo-fund>b{display:block;font-size:12.5px;margin-bottom:6px}',
      '.dpo-fund ul{margin:0;padding-left:17px;font-size:11.5px;line-height:1.7;color:#5E574F}',
      '.dpo-fund .dpo-fuss{margin-top:9px}',
      '.dpo-hinweis{background:#F6F2E6;border:1px solid #E8E1CE;border-radius:10px;padding:11px 13px;font-size:12.5px;line-height:1.6;color:#4a453f;margin-bottom:16px}',
      '.dpo-kacheln{display:grid;grid-template-columns:repeat(2,1fr);gap:11px}',
      '.dpo-kacheln-3{grid-template-columns:repeat(3,1fr)}',
      '.dpo-kachel{position:relative;text-align:left;background:#fff;border:1.5px solid #E7E2D6;border-radius:12px;padding:13px;cursor:pointer;display:flex;flex-direction:column;gap:4px;transition:.14s;font:inherit}',
      '.dpo-kachel:hover{border-color:var(--wl-c9a84c,#C9A84C);transform:translateY(-1px)}',
      '.dpo-kachel.an{border-color:var(--wl-b8932f,#b8932f);box-shadow:0 0 0 3px color-mix(in srgb,var(--wl-c9a84c,#C9A84C) 22%,transparent)}',
      '.dpo-k-name{font-family:"Space Grotesk",Inter,sans-serif;font-weight:700;font-size:14.5px;color:#1b1815}',
      /* v2178: hier standen Versalien in Monospace - in Schritt 5 sind das ganze Saetze (Profilbeschreibungen) */
      '.dpo-set{display:grid;gap:8px;margin:0 0 14px}',
      '.dpo-set-k{display:flex;gap:10px;align-items:flex-start;padding:12px 14px;border:1.5px solid #E6E1D6;border-radius:12px;cursor:pointer;background:#fff}',
      '.dpo-set-k.an{border-color:var(--wl-b8932f,#b8932f);box-shadow:0 0 0 3px color-mix(in srgb,var(--wl-c9a84c,#C9A84C) 18%,transparent)}',
      '.dpo-set-k input{margin-top:3px;flex:0 0 auto}',
      '.dpo-set-t{display:block;font-size:12px;line-height:1.5;color:#6b6358;margin-top:3px}',
      '.dpo-k-unter{font-family:Inter,system-ui,sans-serif;font-size:11.5px;line-height:1.45;color:#7a7368;text-transform:none}',
      '.dpo-k-fuer{font-size:12px;line-height:1.5;color:#55504a;margin-top:2px}',
      /* v1961: die drei Lage-Zeilen. Schmal und ruhig - sie sollen den
         Assistenten nicht dominieren, die Profilkacheln daruaber sind
         die eigentliche Wahl des Schritts. */
      '.dpo-lage{display:flex;flex-direction:column;gap:7px;margin-top:8px}',
      '.dpo-lage-z{display:grid;grid-template-columns:1fr 84px auto;align-items:center;gap:10px;font-size:12.5px}',
      '.dpo-lage-f{width:100%;box-sizing:border-box;padding:6px 8px;font-size:13px;text-align:right}',
      '.dpo-lage-e{font-size:10.5px;opacity:.6;white-space:nowrap}',
      '.dpo-lage-std-z{grid-template-columns:1fr 130px;margin-top:10px}',
      '.dpo-lage-std{width:100%;box-sizing:border-box;padding:6px 8px;font-size:13px}',
      '.dpo-lage-std-why{margin-top:6px}',
      '@media (max-width:420px){.dpo-lage-z{grid-template-columns:1fr 72px auto}.dpo-lage-std-z{grid-template-columns:1fr 120px}}',
      '.dpo-k-werte{font-family:"JetBrains Mono",monospace;font-size:10.5px;color:#6b6660;margin-top:4px}',
      '.dpo-k-zusatz{font-size:10.5px;color:var(--wl-b8932f,#b8932f);margin-top:4px;font-weight:600}',
      /* v2083 · Die Standard-Markierung. Marcel: „Den könnte man dann auch
         oben reinsetzen: Aktenmappe, Standard." Sie sitzt IN der Kachel,
         nicht in der Überschrift — verglichen wird an den Kacheln, also
         muss sie dort stehen. Die Kachel ist `position:relative` (eine
         Hauptregel gesetzt), damit die Pille nicht wandert. Eine zweite
         `.dpo-kachel`-Regel nur fuer `position` hatte ich zuerst daneben
         geschrieben und wieder entfernt — zwei Regeln auf denselben
         Selektor sind der Anfang jedes Kaskadenstreits. */
      '.dpo-k-std{position:absolute;top:7px;right:7px;'
        + 'background:var(--wl-c9a84c,#C9A84C);color:#0c0b09;'
        + 'font:700 8.5px/1 "JetBrains Mono",monospace;letter-spacing:.1em;'
        + 'text-transform:uppercase;padding:3px 6px;border-radius:3px}',
      /* v1753c · 38 px war das eigentliche Problem.
         Gemessen: 322 x 38 — ein Verhaeltnis von 8:1. Kein Bildschirm
         sieht so aus, und in einem so flachen Band ist jede Aufteilung
         unkenntlich, egal wie genau sie gezeichnet ist. Mit 84 px wird
         daraus 3,8:1: Kopf, Spalten und Arbeitsbereich sind als solche
         zu erkennen. */
      '.dpo-k-vorschau{display:block;height:84px;border-radius:7px;overflow:hidden;position:relative;margin-bottom:8px;background:#0c0b09}',
      '.dpo-k-vorschau i{position:absolute;display:block}',
      /* ── v1753b · Die Miniaturen der vier Ansichten ──────────────────
         Jede zeigt die Aufteilung: Kopf, Spalten, Inhalt. Die alten
         Regeln (.dpo-v-*) bleiben stehen, bis klar ist, dass sie
         nirgends sonst gebraucht werden — sie kosten nichts. */
      '.dpo-mini{position:relative;overflow:hidden;border-radius:4px}',
      '.dpo-mini-dunkel{background:#0A0A09}',
      '.dpo-mini-hell{background:#FDFCFA;box-shadow:inset 0 0 0 1px #E6E1D6}',
      '.dpo-mini i{position:absolute;display:block}',
      /* Kopfleiste: in beiden Fassungen vorhanden, dunkel kräftiger */
      '.dpo-mini .dpo-m-kopf{left:0;right:0;top:0;height:16%;background:var(--wl-c9a84c,#C9A84C);opacity:.85}',
      /* Reiterzeile unter dem Kopf */
      '.dpo-mini .dpo-m-reiter{left:4%;right:4%;top:22%;height:7%;border-radius:1px;background:rgba(255,255,255,.3)}',
      '.dpo-mini-hell .dpo-m-reiter{background:rgba(26,21,8,.22)}',
      '.dpo-mini .dpo-m-reiter-ein{left:34%}',
      /* Seitenschienen */
      '.dpo-mini .dpo-m-links{left:0;top:16%;bottom:0;width:28%;background:rgba(255,255,255,.14)}',
      '.dpo-mini-hell .dpo-m-links{background:rgba(26,21,8,.1)}',
      '.dpo-mini .dpo-m-rechts{right:0;top:16%;bottom:0;width:22%;background:rgba(255,255,255,.14)}',
      '.dpo-mini-hell .dpo-m-rechts{background:rgba(26,21,8,.1)}',
      '.dpo-mini .dpo-m-rechts-breit{width:30%}',
      /* Arbeitsbereich */
      '.dpo-mini .dpo-m-haupt{top:33%;bottom:6%;border-radius:2px;background:rgba(255,255,255,.08)}',
      '.dpo-mini-hell .dpo-m-haupt{background:rgba(26,21,8,.05);box-shadow:inset 0 0 0 1px rgba(26,21,8,.08)}',
      '.dpo-mini .dpo-m-voll{left:5%;right:5%}',
      '.dpo-mini .dpo-m-ein{left:34%;right:5%}',
      '.dpo-mini .dpo-m-mitte{left:32%;right:26%;top:22%}',
      '.dpo-mini .dpo-m-mitte-schmal{left:32%;right:34%}',

      '.dpo-v-leiste{background:var(--wl-c9a84c,#C9A84C)}.dpo-v-flaeche{background:rgba(255,255,255,.14)}',
      '.dpo-v-std .dpo-v-leiste{left:0;right:0;top:0;height:7px}.dpo-v-std .dpo-v-flaeche{left:5px;right:5px;top:12px;bottom:5px}',
      '.dpo-v-v1b{background:#FDFCFA}.dpo-v-v1b .dpo-v-leiste{left:0;top:0;bottom:0;width:11px}.dpo-v-v1b .dpo-v-flaeche{left:16px;right:5px;top:5px;bottom:5px;background:rgba(26,21,8,.1)}',
      '.dpo-v-v2{background:#FDFCFA}.dpo-v-v2 .dpo-v-leiste{left:0;top:0;bottom:0;width:11px}.dpo-v-v2 .dpo-v-flaeche{left:16px;right:14px;top:5px;bottom:5px;background:rgba(26,21,8,.1)}',
      '.dpo-v-v2b .dpo-v-leiste{left:0;top:0;bottom:0;width:9px}.dpo-v-v2b .dpo-v-flaeche{left:13px;right:13px;top:5px;bottom:5px}',
      '.dpo-raster{display:grid;grid-template-columns:repeat(2,1fr);gap:11px}',
      '.dpo-raster-2{grid-template-columns:repeat(2,1fr);max-width:50%}',
      '.dpo-raster-3{grid-template-columns:1.4fr 1fr auto;align-items:end}',
      '.dpo-f{display:flex;flex-direction:column;gap:4px;min-width:0}',
      '.dpo-f label{font-family:"JetBrains Mono",monospace;font-size:9.5px;letter-spacing:.5px;text-transform:uppercase;color:#8a837a}',
      '.dpo-f input,.dpo-f select{border:1.5px solid #E7E2D6;border-radius:9px;padding:9px 11px;font:inherit;font-size:13.5px;color:#1b1815;background:#fff;min-width:0;width:100%;box-sizing:border-box}',
      '.dpo-f input:focus,.dpo-f select:focus{outline:none;border-color:var(--wl-c9a84c,#C9A84C)}',
      '.dpo-iw{position:relative;display:flex;align-items:center}',
      '.dpo-eh{position:absolute;right:10px;font-family:"JetBrains Mono",monospace;font-size:10px;color:#9a948a;pointer-events:none;background:#fff;padding-left:5px}',
      '.dpo-rechner{margin-top:18px;background:#F6F2E6;border:1px solid #E8E1CE;border-radius:11px;padding:14px}',
      '.dpo-r-kopf{font-weight:600;font-size:13px;margin-bottom:10px;color:#1b1815}',
      '.dpo-r-btn{border:1.5px solid var(--wl-c9a84c,#C9A84C);background:#fff;color:#1b1815;border-radius:8px;padding:9px 14px;font:inherit;font-size:13px;font-weight:600;cursor:pointer;white-space:nowrap}',
      '.dpo-r-erg{margin-top:10px;font-size:13.5px;color:#1b1815;display:flex;align-items:center;gap:10px;flex-wrap:wrap}',
      '.dpo-r-uebernehmen{border:none;background:var(--wl-c9a84c,#C9A84C);color:#1a1508;border-radius:7px;padding:5px 11px;font:inherit;font-size:12px;font-weight:700;cursor:pointer}',
      '.dpo-r-fehl{color:#B8625C}.dpo-r-ok{color:#3FA56C;font-weight:600}',
      '.dpo-fuss-leiste{border-top:1px solid #EDE8DC;padding:13px 20px;display:flex;align-items:center;gap:12px;flex-wrap:wrap;background:#fff}',
      '.dpo-fuss-r{margin-left:auto;display:flex;gap:9px}',
      /* v3410: Knoepfe 8 px wie .btn in den Reitern (vorher 10 / 9 px) */
      '.dpo-b{border-radius:8px;padding:10px 18px;font:inherit;font-size:13.5px;font-weight:600;cursor:pointer;border:1.5px solid transparent}',
      '.dpo-b-still{background:transparent;color:#7A7370;border-color:#E7E2D6}',
      '.dpo-b-still:hover{color:#1b1815;border-color:#C9C3B6}',
      '.dpo-b-gold{background:linear-gradient(110deg,var(--wl-e8cc7a,#E8CC7A),var(--wl-c9a84c,#C9A84C) 55%,var(--wl-b8932f,#b8932f));color:#1a1508;border:none}',
      /* v7610 · Einrichtung mit Claude oder ChatGPT */
      '.dpo-b[disabled]{opacity:.45;cursor:not-allowed}',
      'a.dpo-b{display:inline-flex;align-items:center;text-decoration:none}',
      '.dpo-ki-reiter{display:inline-flex;gap:4px;padding:4px;border-radius:10px;background:#F2EEE4;margin:0 0 12px}',
      '.dpo-ki-reiter button{border:0;background:transparent;border-radius:7px;padding:7px 16px;font:inherit;font-size:13px;font-weight:600;color:#7A7370;cursor:pointer}',
      '.dpo-ki-reiter button.an{background:#fff;color:#1b1815;box-shadow:0 1px 3px rgba(0,0,0,.12)}',
      '.dpo-ki-schritte{margin:0 0 14px;padding-left:20px;font-size:13.5px;line-height:1.65;color:#3d3833}',
      '.dpo-ki-schritte li{margin-bottom:7px}',
      '.dpo-ki-adr{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:6px}',
      '.dpo-ki-adr code{font-family:"JetBrains Mono",monospace;font-size:12px;background:#F6F2E6;border:1px solid #E8E1CE;border-radius:6px;padding:5px 8px;word-break:break-all}',
      '.dpo-ki-status{display:flex;align-items:flex-start;gap:9px;padding:10px 12px;border-radius:9px;border:1px solid #E6E1D6;background:#FBF9F4;font-size:13px;line-height:1.5;margin:0 0 12px}',
      '.dpo-ki-status i{flex:0 0 9px;height:9px;border-radius:50%;background:#B9B2A4;margin-top:5px}',
      '.dpo-ki-status.ja{border-color:rgba(63,165,108,.45);background:rgba(63,165,108,.08)}.dpo-ki-status.ja i{background:#3FA56C}',
      '.dpo-ki-status.nein{border-color:rgba(184,98,92,.4);background:rgba(184,98,92,.07)}.dpo-ki-status.nein i{background:#B8625C}',
      '.dpo-ki-zeile{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:6px 0 4px}',
      '.dpo-ki-link{font-size:12.5px;color:#1b1815;text-decoration:underline;text-decoration-color:var(--wl-c9a84c,#C9A84C);text-underline-offset:3px}',
      '.dpo-ki-start{border:1.5px solid color-mix(in srgb,var(--wl-c9a84c,#C9A84C) 55%,transparent);border-radius:12px;padding:14px;background:#fff;margin:0 0 6px}',
      '.dpo-ki-start>b{font-family:"Space Grotesk",Inter,sans-serif;font-size:15px}',
      '.dpo-ki-start p{font-size:13px;line-height:1.6;color:#55504a;margin:6px 0 10px}',
      '.dpo-ki-bitte{margin-top:10px;font-size:12.5px}.dpo-ki-bitte summary{cursor:pointer;color:#7A7370}',
      '.dpo-ki-bitte pre{white-space:pre-wrap;font-family:Inter,system-ui,sans-serif;font-size:12px;line-height:1.55;background:#F6F3EC;border:1px solid #E6E1D6;border-radius:8px;padding:10px;margin:8px 0 0;color:#4a453f}',
      '.dpo-ki-ok{border:1px solid rgba(63,165,108,.45);background:rgba(63,165,108,.08);border-radius:10px;padding:11px 13px;font-size:13px;line-height:1.6;margin:0 0 12px}',
      '.dpo-ki-stand{list-style:none;margin:0;padding:0;border:1px solid #E6E1D6;border-radius:10px;overflow:hidden}',
      '.dpo-ki-stand li{display:grid;grid-template-columns:18px 130px 1fr auto;gap:8px;align-items:baseline;padding:9px 12px;font-size:13px;border-top:1px solid #EFEADF}',
      '.dpo-ki-stand li:first-child{border-top:0}',
      '.dpo-ki-stand li i{font-style:normal;font-weight:700;color:#3FA56C}.dpo-ki-stand li.offen i,.dpo-ki-stand li.offen span{color:#9a948a}',
      '.dpo-ki-stand em{font-style:normal;font-family:"JetBrains Mono",monospace;font-size:10px;color:#8a837a;white-space:nowrap}',
      '@media(max-width:680px){.dpo-ki-stand li{grid-template-columns:18px 1fr}.dpo-ki-stand li span,.dpo-ki-stand li em{grid-column:2}}',
      /* ══ v2096 · DER SCHLEIER HAT DIE VORSCHAU VERFAELSCHT ═══════════
         Marcel, 10.10.2026: „Da sind irgendwie so ganz komische Bilder
         drinne. Koennen wir da irgendwie vernuenftige Bilder nehmen? …
         dann kann man das im Hintergrund einmal sehen, wie die App
         aussehen wuerde … Kann man das irgendwie in place anzeigen?"

         GEMESSEN am 10.10.2026, und der Befund war ein anderer als
         erwartet: die Vorschau in place EXISTIERT. Ein Klick auf eine
         Kachel ruft `_aussehenAnwenden()`, und das setzt wirklich um —

           Aktenmappe -> dp-layout="v1b"  dp-objkarte="datenzeile"
           Kanzlei    -> dp-layout="v2"   dp-objkarte="bordkarte"
           Tower      -> dp-layout="v2b"  dp-objkarte="bordkarte"
           DealPilot  -> dp-layout=null   dp-objkarte="bordkarte"

         Und `.dpo-ov` ist kein deckender Vorhang, sondern ein Schleier:
         `rgba(5,5,5,.34)`. Die App ist dahinter zu 66 % sichtbar.

         DER FEHLER WAR SUBTILER UND SCHLIMMER. Ein DUNKLER Schleier
         ueber der Wahl zwischen HELL und DUNKEL. Nachgerechnet, was er
         mit den Flaechen macht, um die es geht:

           Creme   #FDFCFA -> rgb(169,168,167)   -60 % Helligkeit
           Weiss   #FFFFFF -> rgb(170,170,170)   -60 %
           Gold    #C9A84C -> rgb(134,113,52)    -58 %
           Obsidian#050505 -> rgb(5,5,5)           -0 %

         Die hellen Fassungen verlieren 60 % ihrer Helligkeit, Obsidian
         keine einzige. Unter dem Schleier sieht HELL grau aus und DUNKEL
         unveraendert — die Vorschau verfaelscht genau den Unterschied,
         den der Nutzer waehlen soll.

         > Eine Vorschau, die das Gewaehlte dunkler zeigt als es ist, ist
         > schlimmer als keine: sie laesst den Nutzer eine Entscheidung
         > gegen etwas treffen, das er nie gesehen hat.

         Deshalb KEIN neuer Mechanismus und kein zweites iframe (das
         waere eine zweite App im Speicher und ein zweiter Zustand).
         Im Schritt „Aussehen" wird der Schleier weggenommen und der
         Kasten in die untere rechte Ecke gelegt, damit Kopf und
         Seitenschienen frei liegen — genau die Teile, die sich zwischen
         den vier Fassungen unterscheiden.

         Erst ab 900 px: darunter fuellt der Kasten den Schirm ohnehin
         (Regel unten), da gibt es kein „dahinter". Dort tragen die
         Miniaturen die Entscheidung weiter — sie bleiben deshalb. */
      '.dpo-nur-breit{display:none}',
      '@media(min-width:900px){',
      '  .dpo-nur-breit{display:inline}',
      '  .dpo-ov.dpo-ov-schau{background:transparent;align-items:flex-end;justify-content:flex-end;padding:16px}',
      '  .dpo-ov.dpo-ov-schau .dpo-kasten{width:min(620px,100%);max-height:min(74vh,660px);',
      '    box-shadow:0 20px 64px rgba(5,5,5,.5),0 0 0 1px rgba(5,5,5,.18)}',
      '}',
      /* Handy und Tablet: eine Spalte, Fussleiste bricht um */
      '@media(max-width:680px){',
      '  .dpo-ov{padding:0;align-items:stretch}',
      '  .dpo-kasten{border-radius:0;max-height:100vh;width:100%}',
      '  .dpo-kacheln,.dpo-kacheln-3,.dpo-raster,.dpo-raster-2,.dpo-raster-3{grid-template-columns:1fr;max-width:none}',
      '  .dpo-schritte{margin-left:0;width:100%;gap:8px;order:4}',
      '  #dp-onboarding .dpo-zu{order:2;margin-left:auto}',   /* v3410 */
      '  .dpo-pkt{font-size:8.5px}',
      '  .dpo-leib{padding:16px}',
      '  .dpo-leib h2{font-size:18px}',
      '  .dpo-fuss-leiste{padding:11px 14px}',
      '  .dpo-fuss-r{margin-left:0;width:100%}',
      '  .dpo-b{flex:1;padding:12px 14px;text-align:center}',
      '  .dpo-b-still#dpo-ueberspringen{width:100%;order:9}',
      '}',
      /* v3410 · Handy-Grenze des Haus-Knopfs ist 640 px (style.css v3370), nicht die 680 des Kastens */
      '@media(max-width:640px){#dp-onboarding .dpo-zu{flex:0 0 44px;width:44px;height:44px}}'
    ].join('\n');
    document.head.appendChild(s);
  }

  /* ══ Auslöser ═════════════════════════════════════════════════════ */
  /* v1743 · `?setup=1` erzwingt das Setup, `?setup=neu` zusaetzlich den
     Rundgang danach — damit sich der ganze Weg eines neuen Nutzers
     nachspielen laesst, ohne ein Konto anzulegen. */
  function _erzwungen() {
    try {
      var q = (window.location && location.search) || '';
      var m = /[?&]setup=([a-z0-9]+)/i.exec(q);
      return m ? m[1].toLowerCase() : null;
    } catch (e) { return null; }
  }

  function _faellig() {
    if (_erzwungen()) return true;
    if (istFertig()) return false;
    try { if (sessionStorage.getItem('dp_auth_flow')) return false; } catch (e) {}
    if (document.getElementById('auth-modal') || document.getElementById('dp-register-modal')) return false;
    try { if (window.Auth && Auth.isLoggedIn && !Auth.isLoggedIn()) return false; } catch (e) { return false; }
    return true;
  }

  function _vielleichtZeigen() {
    if (!_faellig()) { _handyKarteSpaeter(); return; }
    /* Dieselbe Bedingung wie beim Rundgang: warten, bis die Oberflaeche
       wirklich steht - nicht eine Zahl von Millisekunden raten. */
    (function warten(seit) {
      seit = seit || Date.now();
      var da = !!document.querySelector('#sb-list, #sidebar');
      if (!da && (Date.now() - seit) < 2500) { setTimeout(function () { warten(seit); }, 120); return; }
      /* v3040 · erst den Abgleich mit dem Konto abwarten (konto-stammdaten.js):
         ob die Einrichtung schon erledigt ist, weiss der Server, nicht der
         Browser. Hoechstens 6 s, danach gilt der Browserstand. */
      var K = window.DpKontoStammdaten;
      if (K && !_erzwungen()) {
        try { K.start(); } catch (e) {}
        if (!K.fertig() && (Date.now() - seit) < 6000) { setTimeout(function () { warten(seit); }, 150); return; }
      }
      if (!_faellig()) return;
      /* v7690 · Marcel 12.12.2026: „mein Kollege sagte mir, dass er die Einrichtung wieder machen musste.“
         Ursache: ob die Einrichtung erledigt ist, weiss der Server. Kam seine Antwort nicht rechtzeitig (langsamer Start,
         429, Netz) oder ist der Browser neu (anderes Geraet, geleerter Speicher), galt der leere Browserstand und das
         Fenster kam erneut. Jetzt: ohne echte Antwort des Servers nie, und von selbst nur fuer neue Konten (unter 30 Tagen).
         Bestandskonten arbeiten laengst mit der App; sie erreichen die Einrichtung ueber ?setup= bzw. die Einstellungen. */
      if (!_erzwungen()) {
        if (K && K.serverGeantwortet && !K.serverGeantwortet()) return;
        if (!_neuesKonto()) return;
      }
      var modus = _erzwungen();
      if (modus) {
        /* Erzwungen heisst: von vorn. Ein gemerkter Zwischenschritt waere
           hier das Gegenteil dessen, was geprueft werden soll. */
        try { localStorage.removeItem(FERTIG_KEY); localStorage.removeItem(SCHRITT_KEY); localStorage.removeItem(_fertigKey()); localStorage.removeItem(_schrittKey()); } catch (e) {}
        if (modus === 'neu') {
          ['dp_tour_completed_v1', 'dp_tour_seen_v1', 'dp_tour_offer_count', 'dp_tour_offer_day']
            .forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} });
        }
        zeige(0);
        return;
      }
      zeige(parseInt(_ls(_schrittKey()) || '0', 10) || 0);
    })();
  }

  /* v2249 · Nach der Anmeldung erneut fragen. Die Anmeldung laedt die
     Seite nicht neu; geprueft wurde bisher nur beim Laden - als noch
     niemand angemeldet war. Gibt zurueck, ob das Setup jetzt kommt. Der
     Merker `dp_auth_flow` gehoert zum Anmeldeweg und ist hier vorbei. */
  function pruefen() {
    try { sessionStorage.removeItem('dp_auth_flow'); } catch (e) {}
    if (!_faellig()) { _handyKarteSpaeter(); return false; }
    setTimeout(_vielleichtZeigen, 300);
    return true;
  }

  /* v7610 · Zurueck aus Claude oder ChatGPT: Stand lesen, sobald der Tab wieder vorn ist (kein Takt). Esc schliesst wie ×,
     ein Klick daneben nie. Kommt der Plan erst nach dem Oeffnen, erscheint bzw. verschwindet der Weg-Schritt. */
  document.addEventListener('visibilitychange', function () { try { _kiSichtbar(); } catch (e) {} });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && _ov && _ov.isConnected) { try { _schliessen(); } catch (e) {} }
  });
  window.addEventListener('dp:plan-ready', function () {
    if (!_ov || !_ov.isConnected) return;
    var f = _kiFrei();
    if (f === _mitWeg) return;
    _mitWeg = f;
    if (f && !_imWeg && _schritt === 0) { _imWeg = true; _ki.ansicht = 'wahl'; }
    if (!f && _imWeg) { _imWeg = false; _schritt = 0; _ki.weg = 'app'; }
    _zeichne();
    if (f) _kiVorschau();
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(_vielleichtZeigen, 300); });
  } else {
    setTimeout(_vielleichtZeigen, 300);
  }

  return {
    zeige: zeige,
    istFertig: istFertig,
    pruefen: pruefen,
    leeresObjekt: leeresObjekt,
    zuruecksetzen: function () {
      try {
        localStorage.removeItem(FERTIG_KEY); localStorage.removeItem(SCHRITT_KEY);
        localStorage.removeItem(_fertigKey()); localStorage.removeItem(_schrittKey());
      } catch (e) {}
    },
    /* ══ v1743 · DAS SETUP NOCH EINMAL SEHEN ══
       Marcel am 01.10.2026: „Ich würde auch gerne das einmal ausprobieren.
       Das kann man ja einmal erzwingen bei der nächsten Anmeldung, dass ich
       sehe mit den Pflichteingaben und sowas, ob das passt."

       Drei Wege, alle ohne Entwicklerwerkzeuge:

         ?setup=1        an die URL haengen — zeigt es sofort
         ?setup=neu      zusaetzlich Rundgang-Marker loeschen: wie beim
                         allerersten Anmelden, inklusive Tour danach
         DealPilotOnboarding.nochmal()   aus der Konsole

       Der FERTIG-Marker wird dabei geloescht, nicht nur umgangen - sonst
       waere der naechste Seitenaufruf wieder stumm und man koennte den
       Ablauf nicht zu Ende pruefen. */
    nochmal: function (auchTour) {
      try {
        localStorage.removeItem(FERTIG_KEY);
        localStorage.removeItem(SCHRITT_KEY); localStorage.removeItem(_fertigKey()); localStorage.removeItem(_schrittKey());
        if (auchTour) {
          ['dp_tour_completed_v1', 'dp_tour_seen_v1', 'dp_tour_offer_count', 'dp_tour_offer_day']
            .forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} });
        }
      } catch (e) {}
      var alt = document.getElementById('dp-onboarding');
      if (alt) alt.remove();
      _ov = null;
      _wahl = { aussehen: _aussehenStandard(), typ: _typDefault(), pilot: null, set: 'dp', basis: 'balanced' };   /* v1770, v2083, v2551 */
      zeige(0);
      return 'Setup neu gestartet' + (auchTour ? ' (Rundgang-Marker ebenfalls gelöscht)' : '');
    },
    _grenzsatz: _grenzsatz,
    _blAusPlz: _blAusPlz,
    /* v7610 · fuer tools/ersteinrichtung-mcp-pruefen.mjs */
    _ki: { BITTE: KI_BITTE, url: _kiUrl, frei: _kiFrei, liste: _liste, standZeilen: _kiStandZeilen, ANSICHT: KI_ANSICHT,
      ansichtHtml: function (ansicht, wer, stand, zeilen) {
        var alt = _ki; _ki = { weg: 'ki', wer: wer || 'claude', ansicht: ansicht, stand: stand || null, seit: 0, abgesprungen: false, laeuft: false, zeilen: zeilen || null, zeit: Date.now() };
        try { return KI_ANSICHT[ansicht].bau(); } finally { _ki = alt; }
      } }
  };
})();

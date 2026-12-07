/* pilot-eins.js — pilot-eins-1 · Der EINE Pilot: Hilfe, Feld-Erklärung, Claude-Wissen, Support und Feedback
 *
 * Marcel 06.12.2026: „Unter ‚Mit Claude verbinden‘ wird der ‚Pilot · Claude mit DealPilot‘ nicht gut dargestellt. Man muss
 * innerhalb des Modals zweimal scrollen … Mit Klick auf Sicherheit wird es auf einmal groß und zeigt zig Fragen, das muss
 * kompakter, als Liste, Dropdown oder so. Und auch die Farbe in Schwarz passt nicht, bitte hell darstellen, so wie der Pilot
 * unten rechts. Dann können wir die Pilot-Hilfe und den Pilot, den man mit F1 ruft, kombinieren … das gesamte Hilfe-Modal
 * rausnehmen und das Wissen ausschließlich darüber anzeigen, mit Absprung zum Prozess-Atlas und so.“
 * Zusatz 06.12.2026: „Auch Feedback und Support kannst du über die Pilot-Hilfe steuern.“
 *
 * Diese Datei ist NUR die Komponente (hell, Whitelabel-Tokens). Sie steht
 *   · in der Pilot-Blase unten rechts (pilot-blase.js, Reiter „Hilfe“, EIN Scrollbereich: der Rumpf der Blase)
 *   · im Fenster „DealPilot mit Claude verbinden“ (mcp-apps.js), kompakt mit Rubrik Claude, OHNE eigenen Scrollbereich
 * Wissen: pilot-wissen.js (erzeugt von tools/pilot-wissen.mjs aus help.js, claude-pilot-wissen.js, tooltip-content.js),
 * dazu zur Laufzeit die Stationen des Prozess-Atlas. Die Suche läuft OHNE KI und kostet nichts. Der KI-Weg ist der
 * Co-Pilot der Blase (opts.onKi), klar abgesetzt. Support und Feedback öffnen den VORHANDENEN Ablauf (feedback-modal.js,
 * showFeedback mit host), dieselben Felder, dieselbe Ablage (POST /api/v1/feedback → support_tickets bzw. feedback_entries).
 *
 * Eigene Kundentexte stehen in TEXTE (tools/pilot-pruefen.mjs: kein „–“, kein „;“). Speichert nichts. */
(function () {
  'use strict';
  if (window.DpPilot) return;

  var TEXTE = {
    suche: 'Frag mich oder such ein Stichwort',
    sucheHandy: 'Frage oder Stichwort',
    themen: 'Themen',
    alle: 'Alle Themen',
    zurueck: 'Zurück',
    weitere: 'Weitere anzeigen',
    nichts: 'Dazu finde ich nichts in der Hilfe.',
    treffer: 'Gefunden',
    atlas: 'Im Prozess-Atlas zeigen',
    atlasOeffnen: 'Prozess-Atlas öffnen',
    app: 'In der App öffnen',
    feldZeigen: 'Zeig mir das Feld',
    video: 'Video ansehen',
    ki: 'Frag den Co-Pilot (KI)',
    kiSatz: 'Die Suche oben kostet nichts. Der Co-Pilot antwortet mit KI und zählt auf dein Tageslimit.',
    ticket: 'Daraus ein Support-Ticket machen?',
    ticketSatz: 'Klingt nach einem Problem. Ich kann daraus ein Support-Ticket machen, deine Frage steht dann schon drin. Gesendet wird erst, wenn du auf Senden klickst.',
    problem: 'Problem melden',
    feedback: 'Feedback geben',
    tour: 'App-Tour',
    videothek: 'Videothek',
    einstieg: 'Einstiegsvideos',   /* v6260 · holt die Videothek-Empfehlung in den Start zurück (startbereich.js) */
    imAtlas: 'Im Prozess-Atlas:',
    sag: 'Sag zum Beispiel in Claude:',
    beispiel: 'Beispiel',
    feld: 'Feld',
    ansicht: 'Ansicht',
    pdf: 'PDF',
    fragt: 'Fragt vorher',
    kostet: 'Kostet Kontingent',
    hub: 'Mit verknüpftem Makler-Hub',
    ganz: 'Ganze Pilot-Hilfe öffnen',
    glossar: 'Im Glossar lesen',
    website: 'Auf der Website lesen',
    ausGlossar: 'Glossar',
    ausWebsite: 'Fragen der Website',
    videos: 'Lernvideos',
    ab: 'ab',
    imText: 'Nur im Text erwähnt, keine eigene Erklärung dazu.',
    auchGlossar: 'Auch im Glossar:',
    ladeFehlt: 'Der Ablauf ist gerade nicht geladen, lade die Seite bitte neu.'
  };
  var SITE = 'https://dealpilot.immo';
  var SICHTBAR = 6;

  /* ── Suche: v6440 EIN Kern für Pilot und Connector (js/hilfe-suche-kern.js, window.DpHilfeSuche) ──
     Marcel 07.12.2026: „ja, auch den Pilot anpassen“. Bis v6430 stand hier eine eigene Suche, der Connector (hilfe_suchen) hatte
     eine zweite, bessere. Jetzt rufen beide denselben Kern über dieselben Daten: window.DpPilotWissen (pilot-wissen.js) und
     window.DpPilotHilfeDaten (pilot-hilfe-daten.js: Atlas-Stationen, Glossar und Fragen der Website, Videothek mit Kapiteln),
     erzeugt im selben Lauf wie generated/frontend-konstanten.json. tools/pilot-pruefen.mjs F vergleicht Treffer für Treffer. */
  var _K = null;
  function kern() { return _K || (_K = window.DpHilfeSuche || null); }
  function norm(s) { return kern() ? kern().norm(s) : String(s == null ? '' : s).toLowerCase(); }
  function woerter(s) { return kern() ? kern().woerter(s) : []; }
  function trifft(liste, formen) {
    for (var i = 0; i < formen.length; i++) for (var j = 0; j < liste.length; j++) if (kern() && kern().gleich(formen[i], liste[j])) return true;
    return false;
  }
  function frei(v) {
    if (!v) return true;
    try { return !!(window.DpVorschau && window.DpVorschau.istFrei && window.DpVorschau.istFrei(v) === true); } catch (e) { return false; }
  }
  var _idx = null;
  function index() {
    var W = window.DpPilotWissen;
    if (!W) return null;
    if (_idx && _idx.W === W) return _idx;
    var rub = {}; (W.rubriken || []).forEach(function (r) { rub[r.id] = r; });
    var E = {}; (W.eintraege || []).forEach(function (e) { E[e.id] = e; });
    _idx = { W: W, E: E, R: rub };
    return _idx;
  }
  /* die Daten für den Kern, einmal je Stand (der Kern merkt sich seinen Index an diesem Objekt) */
  var _daten = null, _sucher = null;
  function sucher() {
    var K = kern();
    if (!K) return null;
    var W = window.DpPilotWissen, D = window.DpPilotHilfeDaten || null;
    if (!W) return null;
    if (!_daten || _daten.W !== W || _daten.D !== D) {
      D = D || {};
      _daten = { W: window.DpPilotWissen, D: window.DpPilotHilfeDaten || null,
        wert: { gesamt: { pilot: W, atlas: D.atlas || [], glossar: D.glossar || [], videothek: D.videothek || [] }, fragen: D.fragen || [] } };
    }
    if (!_sucher) _sucher = K.erstelle(function () { return _daten ? _daten.wert : null; });
    return _sucher;
  }
  /** → [{e, p}] absteigend, nur Treffer ab der Schwelle. opts.rubrik: nur diese Rubrik. opts.alle: auch Vorschau-Einträge */
  function suche(q, n, opts) {
    opts = opts || {};
    var s = sucher();
    if (!s) return [];
    return s.pilotSuche(q, n || 8, { frei: opts.alle ? function () { return true; } : frei, rubrik: opts.rubrik || null });
  }
  /** Die ganze Antwort wie hilfe_suchen im Connector: Antwort, weitere Treffer, Glossar, Fragen der Website, Videos mit Kapitel, Abläufe */
  function hilfe(q, opts) {
    var s = sucher();
    if (!s) return null;
    return s.suchen(q, { frei: opts && opts.alle ? function () { return true; } : frei });
  }
  /** „funktioniert nicht“, „Fehler“ … → Support-Ticket anbieten */
  function klingtNachProblem(q) {
    return /funktioniert nicht|geht nicht|klappt nicht|laedt nicht|lädt nicht|fehler|kaputt|\bbug\b|absturz|stuerzt|stürzt|haengt|hängt|falsch berechnet|rechnet falsch|problem/i.test(String(q || ''));
  }

  /* ── Darstellung ── */
  var G = 'var(--wl-c9a84c, #C9A84C)', GH = 'var(--wl-e8cc7a, #E8CC7A)', GL = 'var(--wl-b8932f, #b8932f)';
  var GM = function (p) { return 'color-mix(in srgb, var(--wl-c9a84c, #C9A84C) ' + p + '%, transparent)'; };
  var CSS = [
    '.dpp{color:#1b1815;font:400 13.5px/1.5 Inter,system-ui,sans-serif;text-align:left}',
    '.dpp *{box-sizing:border-box}',
    '.dpp button{font-family:inherit;min-height:0;margin:0;box-shadow:none;text-transform:none;letter-spacing:0}',
    '.dpp-such{display:flex;gap:6px;align-items:center;position:relative}',
    '.dpp-such input{flex:1;min-width:0;padding:10px 34px 10px 12px;border-radius:10px;border:1px solid #E7E1D3;background:#fff;color:#1b1815;font:500 14px Inter,sans-serif;min-height:0;height:auto;box-shadow:none}',
    '.dpp-such input:focus{outline:2px solid ' + G + ';outline-offset:0;border-color:' + G + '}',
    '.dpp-such .dpp-leeren{position:absolute;right:6px;top:50%;transform:translateY(-50%);border:0;background:transparent;color:#8a8170;font-size:18px;line-height:1;cursor:pointer;padding:4px 6px;display:none}',
    '.dpp-such.voll .dpp-leeren{display:block}',
    '.dpp-schnell{display:flex;flex-wrap:wrap;gap:6px;margin:9px 0 2px}',
    '.dpp-chip{border:1px solid #E7E1D3;background:#FBF6E9;color:#3a342c;border-radius:999px;padding:5px 11px;font:600 12px/1.3 Inter,sans-serif;cursor:pointer;white-space:nowrap}',
    '.dpp-chip:hover,.dpp-chip:focus-visible{border-color:' + G + ';outline:none;background:' + GM(14) + '}',
    '.dpp-chip.stark{background:#141210;color:' + GH + ';border-color:#141210}',
    '.dpp-chip.stark:hover{background:#26211b}',
    '.dpp-feld{margin:0 0 10px;padding:11px 12px;border-radius:12px;background:#FBF6E9;border:1px solid ' + GM(35) + '}',
    '.dpp-feld .t{font:600 14px "Space Grotesk",sans-serif;color:#1b1815}',
    '.dpp-feld .t small{font:500 10.5px "JetBrains Mono",monospace;color:#6B6356;margin-left:6px}',
    '.dpp-feld p{margin:5px 0 0;color:#3a342c}',
    '.dpp-feld ul{margin:6px 0 0;padding-left:17px;color:#5C554E;font-size:12.5px}',
    '.dpp-k{font:600 10.5px "JetBrains Mono",monospace;letter-spacing:.12em;text-transform:uppercase;color:#8a7a52;margin:14px 0 6px}',
    '.dpp-rubs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px}',
    '.dpp-rub{display:flex;align-items:center;gap:6px;width:100%;text-align:left;border:1px solid #EFE9DC;background:#fff;color:#1b1815;border-radius:9px;padding:7px 9px;font:500 12.5px/1.3 Inter,sans-serif;cursor:pointer}',
    '.dpp-rub:hover,.dpp-rub:focus-visible{border-color:' + G + ';background:' + GM(10) + ';outline:none}',
    '.dpp-rub span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.dpp-rub small{flex:0 0 auto;font:600 10px "JetBrains Mono",monospace;color:#9a8f7a}',
    '.dpp-kopf{display:flex;align-items:center;gap:8px;margin:12px 0 4px}',
    '.dpp-back{border:0;background:transparent;color:' + GL + ';font:600 12.5px Inter,sans-serif;cursor:pointer;padding:2px 0}',
    '.dpp-titel{font:600 16px "Space Grotesk",sans-serif;color:#1b1815;margin:2px 0 2px}',
    '.dpp-satz{color:#6B6356;font-size:12.5px;margin:0 0 6px}',
    '.dpp-gr{border-top:1px solid #EFE9DC}',
    '.dpp-gr:last-child{border-bottom:1px solid #EFE9DC}',
    '.dpp-grk{display:flex;align-items:center;gap:8px;width:100%;border:0;background:transparent;color:#1b1815;padding:9px 2px;font:600 13px Inter,sans-serif;cursor:pointer;text-align:left}',
    '.dpp-grk span{flex:1}.dpp-grk small{font:600 10px "JetBrains Mono",monospace;color:#9a8f7a}',
    '.dpp-grk::after{content:"›";color:' + G + ';font-weight:700;transition:transform .15s}',
    '.dpp-gr.auf>.dpp-grk::after{transform:rotate(90deg)}',
    '.dpp-gr>.dpp-fl{display:none}.dpp-gr.auf>.dpp-fl{display:block}',
    '.dpp-fl{list-style:none;margin:2px 0 6px;padding:0}',
    '.dpp-fl>li{margin:0;padding:0}',
    '.dpp-q{display:flex;gap:8px;align-items:flex-start;width:100%;text-align:left;border:0;background:transparent;color:#1b1815;border-radius:8px;padding:6px 6px;font:500 13px/1.4 Inter,sans-serif;cursor:pointer}',
    '.dpp-q:hover,.dpp-q:focus-visible{background:' + GM(10) + ';outline:none}',
    '.dpp-q::before{content:"›";color:' + G + ';font-weight:700;flex:0 0 auto}',
    '.dpp-q.auf{font-weight:600}.dpp-q.auf::before{transform:rotate(90deg)}',
    '.dpp-q small{display:block;font:500 10px "JetBrains Mono",monospace;letter-spacing:.06em;text-transform:uppercase;color:#9a8f7a;margin-bottom:1px}',
    '.dpp-mehr{border:0;background:transparent;color:' + GL + ';font:600 12px Inter,sans-serif;cursor:pointer;padding:4px 6px 4px 22px}',
    '.dpp-a{margin:2px 0 8px 20px;padding:10px 12px;border-radius:10px;background:#FDFCFA;border:1px solid #EFE9DC;color:#2b2621;font-size:13px}',
    '.dpp-a p{margin:0 0 6px}.dpp-a p:last-child{margin-bottom:0}',
    '.dpp-a code{font:500 12px "JetBrains Mono",monospace;background:#F4EFE3;padding:0 4px;border-radius:4px}',
    '.dpp-sag{margin-top:8px;padding:8px 10px;border-radius:9px;background:' + GM(10) + ';border:1px solid ' + GM(30) + '}',
    '.dpp-sag small,.dpp-bsp small{display:block;font:500 10px "JetBrains Mono",monospace;letter-spacing:.08em;text-transform:uppercase;color:#8a7a52;margin-bottom:2px}',
    '.dpp-bsp{margin-top:8px;padding:8px 10px;border-radius:9px;background:#F7F3EA}',
    '.dpp-kosten{margin-top:6px;font-size:12px;color:#6B6356}',
    '.dpp-marken{display:flex;flex-wrap:wrap;gap:5px;margin-top:8px}',
    '.dpp-m{font:600 9.5px/1.7 "JetBrains Mono",monospace;padding:0 6px;border-radius:5px;background:#F1EBDC;color:#6b5a2e;text-transform:uppercase;letter-spacing:.05em}',
    '.dpp-m.fragt{background:#E3F1E8;color:#2f6b47}.dpp-m.hub{background:#EEE6F3;color:#6b4a80}.dpp-m.kostet{background:#F8EBDD;color:#8a5520}',
    '.dpp-wege{display:flex;flex-wrap:wrap;gap:6px;margin-top:9px}',
    '.dpp-weg{border:1px solid ' + GM(60) + ';background:#fff;color:#4a3f22;border-radius:8px;padding:5px 10px;font:600 12px Inter,sans-serif;cursor:pointer}',
    '.dpp-weg:hover,.dpp-weg:focus-visible{border-color:' + G + ';background:' + GM(12) + ';outline:none}',
    '.dpp-weg.ki{background:#141210;color:' + GH + ';border-color:#141210}',
    '.dpp-hinweis{margin:10px 0;padding:10px 12px;border-radius:10px;background:#FBF6E9;border:1px dashed ' + GM(55) + ';color:#4a4238;font-size:12.5px}',
    '.dpp-ki{margin-top:14px;padding:10px 12px;border-radius:12px;background:#141210;color:#f3ead0;display:flex;gap:10px;align-items:center;flex-wrap:wrap}',
    '.dpp-ki span{flex:1 1 200px;font-size:12px;color:#cfc4a8}',
    '.dpp-ki button{border:0;border-radius:9px;padding:8px 12px;background:linear-gradient(110deg,' + GH + ',' + G + ' 55%,' + GL + ');color:#1a1407;font:600 12.5px "Space Grotesk",sans-serif;cursor:pointer}',
    '.dpp-flow{margin-top:8px}',
    '.dpp-gl{margin:2px 0 8px;padding:10px 12px;border-radius:10px;background:#FDFCFA;border:1px solid ' + GM(40) + ';color:#2b2621;font-size:13px}',
    '.dpp-gl .t{font:600 14px "Space Grotesk",sans-serif;color:#1b1815;margin:0 0 4px}',
    '.dpp-gl .t small{display:block;font:500 10px "JetBrains Mono",monospace;letter-spacing:.08em;text-transform:uppercase;color:#8a7a52;margin-bottom:2px}',
    '.dpp-gl p{margin:0}',
    '.dpp-vids{display:flex;flex-direction:column;gap:5px}',
    '.dpp-vid{display:flex;gap:8px;align-items:flex-start;width:100%;text-align:left;border:1px solid #EFE9DC;background:#fff;color:#1b1815;border-radius:9px;padding:7px 9px;font:500 12.5px/1.35 Inter,sans-serif;cursor:pointer}',
    '.dpp-vid:hover,.dpp-vid:focus-visible{border-color:' + G + ';background:' + GM(10) + ';outline:none}',
    '.dpp-vid::before{content:"▶";color:' + G + ';font-size:10px;line-height:18px;flex:0 0 auto}',
    '.dpp-vid span{flex:1;min-width:0}.dpp-vid small{display:block;color:#6B6356;font-size:11.5px}',
    '.dpp.kompakt .dpp-k{margin-top:10px}',
    '@media (max-width:560px){.dpp-such input{font-size:16px !important}.dpp-rubs{grid-template-columns:1fr 1fr}.dpp-a{margin-left:8px}'
    + '.dpp-schnell{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch;padding-bottom:2px}.dpp-schnell::-webkit-scrollbar{display:none}.dpp-chip{flex:0 0 auto}}',
    '@media (max-width:340px){.dpp-rubs{grid-template-columns:1fr}}'
  ].join('\n');

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  /* Texte der Hilfe tragen <strong>, <em>, <code>, <b>, <br> und Zeilenumbrüche (wie help.js _renderBody) */
  function koerper(s) {
    if (!s) return '';
    var safe = String(s).replace(/&(?!(amp|lt|gt|quot|nbsp);)/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/&lt;(\/?)(strong|em|code|b|i)&gt;/g, '<$1$2>').replace(/&lt;br\s*\/?&gt;/g, '<br>')
      .replace(/\n\n/g, '</p><p>').replace(/\n/g, '<br>');
    return '<p>' + safe + '</p>';
  }
  function ohneTags(s) { return String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); }

  /* beste Station eines Ablaufs zu einem Eintrag (zur Laufzeit aus DealPilotAtlas.stationen) */
  function station(e, pid) {
    try {
      if (!pid || !window.DealPilotAtlas || !DealPilotAtlas.stationen) return null;
      var w = woerter(e.frage); if (!w.length) return null;
      var best = null, bp = 0;
      DealPilotAtlas.stationen().forEach(function (s) {
        if (s.pid !== pid) return;
        var tt = woerter(s.t + ' ' + s.k), dd = woerter(s.d), p = 0;
        w.forEach(function (x) { if (trifft(tt, [x])) p += 2; else if (trifft(dd, [x])) p += 1; });
        if (p > bp) { bp = p; best = s; }
      });
      return bp >= 2 ? best : null;
    } catch (x) { return null; }
  }
  function marken(e) {
    var m = (e.m || []).map(function (k) { return '<span class="dpp-m ' + k + '">' + esc(TEXTE[k] || k) + '</span>'; });
    return m.length ? '<div class="dpp-marken">' + m.join('') + '</div>' : '';
  }
  function zielAttr(z) { return ' data-dpp-ziel="' + esc(JSON.stringify(z)) + '"'; }

  /* ── Navigation aus dem Piloten ── */
  function springe(z, opts) {
    if (!z) return;
    if (opts && opts.onSprung) { try { opts.onSprung(z); } catch (e) {} }
    if (z.atlas != null) { if (window.DealPilotAtlas && DealPilotAtlas.oeffne) DealPilotAtlas.oeffne(z.atlas || null, z.station || null); return; }
    if (z.video != null) { window.open(SITE + '/videothek.html' + (z.video ? '?v=' + encodeURIComponent(z.video) + (z.t ? '&t=' + Math.round(z.t) : '') : ''), '_blank', 'noopener'); return; }
    if (z.url) { window.open(z.url, '_blank', 'noopener'); return; }
    if (window.DealPilotPilot && DealPilotPilot.fliegeNach) { DealPilotPilot.fliegeNach(z); return; }
    if (z.aktion && typeof window.sbActionsAction === 'function') window.sbActionsAction(z.aktion);
    else if (z.fn && typeof window[z.fn] === 'function') window[z.fn]();
  }

  /** Baut den Piloten in host. → Steuerung { zeige(opts), feld(f), host } oder null */
  function mount(host, opts) {
    var W = window.DpPilotWissen;
    if (!host || !W || !(W.eintraege || []).length) return null;
    opts = opts || {};
    if (!document.getElementById('dpp-css')) { var st = document.createElement('style'); st.id = 'dpp-css'; st.textContent = CSS; document.head.appendChild(st); }
    var I = index();
    var nur = opts.nurRubrik || null;
    host.innerHTML = '<div class="dpp' + (opts.kompakt ? ' kompakt' : '') + '" data-dpp>'
      + '<div class="dpp-feldbox"></div>'
      + '<form class="dpp-such" autocomplete="off" role="search"><input type="text" maxlength="200" aria-label="' + esc(TEXTE.suche) + '" placeholder="' + esc(innerWidth <= 420 ? TEXTE.sucheHandy : TEXTE.suche) + '">'
      + '<button type="button" class="dpp-leeren" aria-label="Leeren">×</button></form>'
      + (nur ? '' : '<div class="dpp-schnell">'
        + '<button type="button" class="dpp-chip stark"' + zielAttr({ atlas: '' }) + '>' + esc(TEXTE.atlasOeffnen) + '</button>'
        + '<button type="button" class="dpp-chip" data-dpp-flow="support">' + esc(TEXTE.problem) + '</button>'
        + '<button type="button" class="dpp-chip" data-dpp-flow="feedback">' + esc(TEXTE.feedback) + '</button>'
        + '<button type="button" class="dpp-chip"' + zielAttr({ fn: 'helpStartTour' }) + '>' + esc(TEXTE.tour) + '</button>'
        + '<button type="button" class="dpp-chip"' + zielAttr({ video: '' }) + '>' + esc(TEXTE.videothek) + '</button>'
        + (typeof window.dpStartVideothek === 'function' ? '<button type="button" class="dpp-chip"' + zielAttr({ fn: 'dpStartVideothek' }) + '>' + esc(TEXTE.einstieg) + '</button>' : '') + '</div>')
      + '<div class="dpp-inhalt" aria-live="polite"></div>'
      + (opts.onKi ? '<div class="dpp-ki"><span>' + esc(TEXTE.kiSatz) + '</span><button type="button" data-dpp-ki>' + esc(TEXTE.ki) + '</button></div>' : '')
      + '</div>';
    var root = host.querySelector('[data-dpp]'), inhalt = root.querySelector('.dpp-inhalt'), inp = root.querySelector('.dpp-such input'), form = root.querySelector('.dpp-such');
    var zustand = { ansicht: 'start', rubrik: null };

    function eintraegeVon(ids) { return ids.map(function (id) { return I.E[id]; }).filter(function (e) { return e && (!e.vorschau || frei(e.vorschau)); }); }
    function rubriken() { return (W.rubriken || []).filter(function (r) { return !r.vorschau || frei(r.vorschau); }); }
    function anzahl(r) { var n = {}; r.gruppen.forEach(function (g) { eintraegeVon(g.e).forEach(function (e) { n[e.id] = 1; }); }); return Object.keys(n).length; }

    function antwortHtml(e, ohneVideo) {
      var r = I.R[e.r] || {};
      var h = '';
      if (e.q === 'claude') h += '<p>' + esc(e.a) + '</p>';
      else if (e.q === 'aktion') h += '<p>' + esc(e.a) + '</p>';
      else h += koerper(e.a);
      if (e.sagen) h += '<div class="dpp-sag"><small>' + esc(TEXTE.sag) + '</small>„' + esc(e.sagen) + '“</div>';
      if (e.bsp) h += '<div class="dpp-bsp"><small>' + esc(TEXTE.beispiel) + '</small>' + koerper(e.bsp) + '</div>';
      if (e.par) h += '<div class="dpp-kosten">' + esc(ohneTags(e.par)) + '</div>';
      if (e.kosten) h += '<div class="dpp-kosten">' + esc(e.kosten) + '</div>';
      h += marken(e);
      var w = [];
      if (e.q === 'aktion') w.push('<button type="button" class="dpp-weg"' + zielAttr(e.ziel) + '>' + esc(e.frage) + ' →</button>');
      if (r.atlas) { var s = station(e, r.atlas); w.push('<button type="button" class="dpp-weg"' + zielAttr({ atlas: r.atlas, station: s ? s.id : null }) + '>' + esc(TEXTE.atlas) + (s ? ': ' + esc(s.t) : '') + '</button>'); }
      if (e.tip) w.push('<button type="button" class="dpp-weg"' + zielAttr({ tip: e.tip }) + '>' + esc(TEXTE.feldZeigen) + '</button>');
      else if (r.app) w.push('<button type="button" class="dpp-weg"' + zielAttr(r.app) + '>' + esc(TEXTE.app) + ': ' + esc(r.app.t) + '</button>');
      if (!ohneVideo && r.videos && r.videos.length) w.push('<button type="button" class="dpp-weg"' + zielAttr({ video: r.videos[0] }) + '>' + esc(TEXTE.video) + ': ' + esc((W.videos || {})[r.videos[0]] || '') + '</button>');
      if (opts.onKi && e.q !== 'aktion') w.push('<button type="button" class="dpp-weg ki" data-dpp-ki="' + esc(e.frage) + '">' + esc(TEXTE.ki) + '</button>');
      if (w.length) h += '<div class="dpp-wege">' + w.join('') + '</div>';
      return h;
    }
    function frageLi(e, mitRubrik, offen, ohneVideo) {
      var r = I.R[e.r];
      return '<li data-dpp-li="' + esc(e.id) + '"><button type="button" class="dpp-q' + (offen ? ' auf' : '') + '" data-dpp-e="' + esc(e.id) + '" aria-expanded="' + (offen ? 'true' : 'false') + '"><span>'
        + (mitRubrik && (r || e.q === 'aktion') ? '<small>' + esc(e.q === 'aktion' ? 'Aktion' : r.titel) + '</small>' : '') + esc(e.frage) + '</span></button>'
        + (offen ? '<div class="dpp-a">' + antwortHtml(e, ohneVideo) + '</div>' : '') + '</li>';
    }
    function liste(es, offenId, mitRubrik, ohneVideo) {
      var h = '<ul class="dpp-fl">', mehr = es.length > SICHTBAR;
      es.forEach(function (e, i) {
        var li = frageLi(e, mitRubrik, e.id === offenId, ohneVideo);
        if (mehr && i >= SICHTBAR && e.id !== offenId) li = li.replace('<li ', '<li hidden data-dpp-rest ');
        h += li;
      });
      h += '</ul>';
      if (mehr) h += '<button type="button" class="dpp-mehr" data-dpp-mehr>' + esc(TEXTE.weitere) + ' (' + (es.length - SICHTBAR) + ')</button>';
      return h;
    }
    function oeffneFrage(li) {
      var id = li.getAttribute('data-dpp-li'), e = I.E[id] || null;
      if (!e) { (W.aktionen || []).some(function (a) { if (a.id === id) { e = { id: a.id, r: '', frage: a.t, a: a.b, q: 'aktion', ziel: a.ziel }; return true; } return false; }); }
      if (!e) return;
      var btn = li.querySelector('.dpp-q'), auf = btn.classList.contains('auf');
      /* nur EINE Antwort offen: die Liste bleibt kurz */
      Array.prototype.forEach.call(root.querySelectorAll('.dpp-q.auf'), function (b) { b.classList.remove('auf'); b.setAttribute('aria-expanded', 'false'); var a = b.parentNode.querySelector('.dpp-a'); if (a) a.remove(); });
      if (auf) return;
      btn.classList.add('auf'); btn.setAttribute('aria-expanded', 'true');
      var d = document.createElement('div'); d.className = 'dpp-a'; d.innerHTML = antwortHtml(e);
      li.appendChild(d);
      try { li.scrollIntoView({ block: 'nearest' }); } catch (x) {}
    }

    /* verlässt der Pilot den Support- oder Feedback-Ablauf, wird das eingebettete Formular ordentlich geschlossen */
    function flowZu() {
      if (zustand.ansicht !== 'flow') return;
      zustand = { ansicht: 'zu' };
      try { if (document.getElementById('feedback-modal') && typeof window.closeFeedback === 'function') window.closeFeedback(); } catch (e) {}
    }
    function zeigeStart() {
      flowZu();
      zustand = { ansicht: 'start' };
      if (nur) { zeigeRubrik(nur, opts.gruppe); return; }
      var R = rubriken();
      inhalt.innerHTML = '<div class="dpp-k">' + esc(TEXTE.themen) + '</div><div class="dpp-rubs">' + R.map(function (r) {
        return '<button type="button" class="dpp-rub" data-dpp-r="' + esc(r.id) + '" title="' + esc(r.satz || r.titel) + '"><span>' + esc(r.titel) + '</span><small>' + anzahl(r) + '</small></button>';
      }).join('') + '</div>';
    }
    function zeigeRubrik(id, gruppe, eintrag) {
      var r = I.R[id];
      flowZu();
      if (!r || (r.vorschau && !frei(r.vorschau))) { zeigeStart(); return; }
      zustand = { ansicht: 'rubrik', rubrik: id };
      var h = '';
      if (!nur) h += '<div class="dpp-kopf"><button type="button" class="dpp-back" data-dpp-start>‹ ' + esc(TEXTE.alle) + '</button></div>';
      if (!opts.kompakt || !nur) h += '<div class="dpp-titel">' + esc(r.titel) + '</div>' + (r.satz ? '<p class="dpp-satz">' + esc(r.satz) + '</p>' : '');
      var mehrere = r.gruppen.length > 1;
      var offenG = gruppe || null;
      if (eintrag && !offenG) r.gruppen.some(function (g) { if (g.e.indexOf(eintrag) >= 0) { offenG = g.id; return true; } return false; });
      if (!offenG && mehrere && !nur) offenG = r.gruppen[0].id;
      if (mehrere) {
        h += r.gruppen.map(function (g) {
          var es = eintraegeVon(g.e); if (!es.length) return '';
          var auf = g.id === offenG;
          return '<div class="dpp-gr' + (auf ? ' auf' : '') + '" data-dpp-g="' + esc(g.id) + '"><button type="button" class="dpp-grk" aria-expanded="' + auf + '"><span>' + esc(g.titel) + '</span><small>' + es.length + '</small></button>'
            + '<div class="dpp-fl">' + (g.satz ? '<p class="dpp-satz" style="margin:0 6px 4px">' + esc(g.satz) + '</p>' : '') + liste(es, eintrag) + '</div></div>';
        }).join('');
      } else h += liste(eintraegeVon(r.gruppen[0].e), eintrag);
      inhalt.innerHTML = h;
      if (eintrag) { var li = inhalt.querySelector('[data-dpp-li="' + eintrag + '"]'); if (li) { li.hidden = false; try { li.scrollIntoView({ block: 'nearest' }); } catch (x) {} } }
    }
    function ticketAngebot(q) {
      return '<div class="dpp-hinweis">' + esc(TEXTE.ticketSatz) + '<div class="dpp-wege"><button type="button" class="dpp-weg" data-dpp-flow="support" data-dpp-text="' + esc(q) + '">' + esc(TEXTE.ticket) + '</button></div></div>';
    }
    /* v6440 · Mit Rubrik (Fenster „Mit Claude verbinden“) die Liste der Rubrik, sonst die ganze Antwort des Kerns wie im Connector:
       Antwort (offen), weitere Treffer, Glossar und Fragen der Website, Lernvideos mit Kapitel-Sprung, Stationen im Prozess-Atlas. */
    function minSek(t) { t = Math.max(0, Math.round(t || 0)); var m = Math.floor(t / 60), x = t % 60; return m + ':' + (x < 10 ? '0' : '') + x; }
    function glossarKarte(a) {
      var url = a.link || '';
      return '<div class="dpp-gl" data-dpp-quelle="' + esc(a.id) + '"><div class="t"><small>' + esc(a.id === 'website' ? TEXTE.ausWebsite : TEXTE.ausGlossar) + '</small>' + esc(a.titel) + '</div>'
        + '<p>' + esc(a.text) + '</p>'
        + (url ? '<div class="dpp-wege"><button type="button" class="dpp-weg"' + zielAttr({ url: url }) + '>' + esc(a.id === 'website' ? TEXTE.website : TEXTE.glossar) + '</button></div>' : '') + '</div>';
    }
    function eintragVon(id) {
      if (I.E[id]) return I.E[id];
      var e = null;
      (W.aktionen || []).some(function (a) { if (a.id === id) { e = { id: a.id, r: '', frage: a.t, a: a.b, q: 'aktion', ziel: a.ziel }; return true; } return false; });
      return e;
    }
    function zeigeSuche(q) {
      flowZu();
      zustand = { ansicht: 'suche', q: q };
      var h = '';
      if (klingtNachProblem(q)) h += ticketAngebot(q);
      var nichts = function () {
        h += '<p class="dpp-hinweis" style="border-style:solid">' + esc(TEXTE.nichts) + '</p>';
        if (!klingtNachProblem(q)) h += ticketAngebot(q);
        if (opts.onKi) h += '<div class="dpp-wege"><button type="button" class="dpp-weg ki" data-dpp-ki="' + esc(q) + '">' + esc(TEXTE.ki) + '</button></div>';
      };
      if (nur) {
        var t = suche(q, 8, { rubrik: nur });
        if (!t.length) nichts();
        else h += '<div class="dpp-k">' + esc(TEXTE.treffer) + '</div>' + liste(t.map(function (x) { return x.e; }), t[0].e.id, false);
        inhalt.innerHTML = h;
        return;
      }
      var r = hilfe(q) || {};
      var a = r.antwort || null;
      zustand.ergebnis = r;
      if (!a) nichts();
      else {
        var vids = r.videos || [];
        var es = (a.id === 'glossar' || a.id === 'website' ? [] : [a]).concat(r.weitere || []).map(function (x) { return eintragVon(x.id); }).filter(Boolean);
        h += '<div class="dpp-k">' + esc(TEXTE.treffer) + '</div>';
        if (r.im_text) h += '<p class="dpp-satz">' + esc(TEXTE.imText) + '</p>';
        if (a.id === 'glossar' || a.id === 'website') h += glossarKarte(a);
        if (es.length) h += liste(es, a.id === 'glossar' || a.id === 'website' ? null : a.id, true, vids.length > 0);
        if (vids.length) h += '<div class="dpp-k">' + esc(TEXTE.videos) + '</div><div class="dpp-vids">' + vids.map(function (v) {
          return '<button type="button" class="dpp-vid" data-dpp-video="' + esc(v.id) + '"' + zielAttr({ video: v.id, t: v.kapitel ? v.kapitel.t : 0 }) + '><span>' + esc(v.titel)
            + (v.kapitel ? '<small>' + esc(v.kapitel.titel) + ' · ' + esc(TEXTE.ab) + ' ' + minSek(v.kapitel.t) + '</small>' : (v.unterzeile ? '<small>' + esc(v.unterzeile) + '</small>' : '')) + '</span></button>';
        }).join('') + '</div>';
        var gl = (r.glossar || []).filter(function (g) { return !(a.id === 'glossar' && g.begriff === a.titel); });
        if (gl.length) h += '<div class="dpp-k">' + esc(TEXTE.auchGlossar) + '</div><div class="dpp-wege">' + gl.map(function (g) {
          return '<button type="button" class="dpp-weg"' + zielAttr({ url: g.url }) + '>' + esc(g.begriff) + '</button>'; }).join('') + '</div>';
      }
      var st = r.ablaeufe || [];
      if (st.length) h += '<div class="dpp-k">' + esc(TEXTE.imAtlas) + '</div><div class="dpp-wege">' + st.map(function (s) {
        return '<button type="button" class="dpp-weg"' + zielAttr({ atlas: s.ablauf_id, station: s.station_id }) + '>' + esc(s.station) + ' · ' + esc(s.ablauf) + '</button>'; }).join('') + '</div>';
      inhalt.innerHTML = h;
    }
    function zeigeFlow(typ, text) {
      flowZu();
      zustand = { ansicht: 'flow', typ: typ };
      inhalt.innerHTML = '<div class="dpp-kopf"><button type="button" class="dpp-back" data-dpp-start>‹ ' + esc(TEXTE.zurueck) + '</button></div><div class="dpp-flow"></div>';
      var box = inhalt.querySelector('.dpp-flow');
      if (typeof window.showFeedback !== 'function') { box.innerHTML = '<p class="dpp-hinweis">' + esc(TEXTE.ladeFehlt) + '</p>'; return; }
      window.showFeedback({ host: box, typ: typ, text: text || '', onClose: function () { if (zustand.ansicht === 'flow') zeigeStart(); } });
    }
    function feld(f) {
      var box = root.querySelector('.dpp-feldbox');
      if (!f) { box.innerHTML = ''; return; }
      var w = (f.wofuer || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('');
      var z = f.tip ? { tip: f.tip } : (f.feldId ? { feld: f.feldId } : null);
      box.innerHTML = '<div class="dpp-feld"><div class="t">' + esc(f.titel) + (f.zusatz ? '<small>' + esc(f.zusatz) + '</small>' : '') + (f.quelle ? '<small>' + esc(f.quelle) + '</small>' : '') + '</div>'
        + (f.body ? koerper(f.body) : '') + (w ? '<ul>' + w + '</ul>' : '')
        + (z ? '<div class="dpp-wege"><button type="button" class="dpp-weg"' + zielAttr(z) + '>' + esc(TEXTE.feldZeigen) + '</button></div>' : '') + '</div>';
    }

    function zeige(o) {
      o = o || {};
      /* Feld mit gepflegtem Text: der Eintrag in „Felder erklärt“ steht offen da, die Feldkarte oben wäre doppelt */
      var tipE = o.feld && o.feld.tip && I.E['f-' + o.feld.tip];
      feld(tipE ? null : (o.feld || null));
      inp.value = o.frage || ''; form.classList.toggle('voll', !!inp.value);
      if (o.flow) { zeigeFlow(o.flow, o.text); return; }
      if (o.frage) { zeigeSuche(o.frage); return; }
      if (o.feld) {
        /* Feld-Fragezeichen und F1: passender Eintrag direkt offen, sonst die Treffer zum Feldnamen */
        if (o.feld.tip && I.E['f-' + o.feld.tip]) { zeigeRubrik('felder', null, 'f-' + o.feld.tip); return; }
        var t = suche(o.feld.titel, 6);
        if (t.length) { flowZu(); zustand = { ansicht: 'suche' }; inhalt.innerHTML = '<div class="dpp-k">' + esc(TEXTE.treffer) + '</div>' + liste(t.map(function (x) { return x.e; }), null, true); return; }
        zeigeStart(); return;
      }
      if (o.eintrag && I.E[o.eintrag]) { zeigeRubrik(I.E[o.eintrag].r, null, o.eintrag); return; }
      if (o.rubrik) { zeigeRubrik(o.rubrik, o.gruppe); return; }
      zeigeStart();
    }

    var _t = null;
    inp.addEventListener('input', function () {
      form.classList.toggle('voll', !!inp.value);
      clearTimeout(_t);
      _t = setTimeout(function () { var q = inp.value.trim(); if (q.length >= 2) zeigeSuche(q); else if (zustand.ansicht === 'suche') zeigeStart(); }, 180);
    });
    form.addEventListener('submit', function (ev) { ev.preventDefault(); var q = inp.value.trim(); if (q) zeigeSuche(q); });
    root.querySelector('.dpp-leeren').addEventListener('click', function () { inp.value = ''; form.classList.remove('voll'); feld(null); zeigeStart(); try { inp.focus(); } catch (e) {} });
    root.addEventListener('click', function (ev) {
      var t = ev.target, x;
      if ((x = t.closest('[data-dpp-r]'))) { zeigeRubrik(x.getAttribute('data-dpp-r')); return; }
      if ((x = t.closest('[data-dpp-start]'))) { if (zustand.ansicht === 'flow' && typeof window.closeFeedback === 'function') { zustand.ansicht = 'zu'; window.closeFeedback(); } feld(null); inp.value = ''; form.classList.remove('voll'); zeigeStart(); return; }
      if ((x = t.closest('[data-dpp-flow]'))) { zeigeFlow(x.getAttribute('data-dpp-flow'), x.getAttribute('data-dpp-text') || inp.value.trim()); return; }
      if ((x = t.closest('[data-dpp-ki]'))) { if (opts.onKi) opts.onKi(x.getAttribute('data-dpp-ki') || inp.value.trim()); return; }
      if ((x = t.closest('[data-dpp-ziel]'))) { try { springe(JSON.parse(x.getAttribute('data-dpp-ziel')), opts); } catch (e) {} return; }
      if ((x = t.closest('[data-dpp-mehr]'))) { var ul = x.previousElementSibling; if (ul) Array.prototype.forEach.call(ul.querySelectorAll('[data-dpp-rest]'), function (li) { li.hidden = false; }); x.remove(); return; }
      if ((x = t.closest('.dpp-grk'))) { var g = x.parentNode, auf = !g.classList.contains('auf');
        Array.prototype.forEach.call(root.querySelectorAll('.dpp-gr.auf'), function (o) { o.classList.remove('auf'); o.querySelector('.dpp-grk').setAttribute('aria-expanded', 'false'); });
        if (auf) { g.classList.add('auf'); x.setAttribute('aria-expanded', 'true'); try { g.scrollIntoView({ block: 'nearest' }); } catch (e) {} } return; }
      if ((x = t.closest('[data-dpp-e]'))) { oeffneFrage(x.closest('li')); return; }
    });
    zeige(opts);
    return { zeige: zeige, feld: feld, host: host, fokus: function () { try { inp.focus({ preventScroll: true }); } catch (e) {} }, zustand: function () { return zustand; } };
  }

  /* ── Weiche für alle bisherigen Hilfe-Aufrufe (showHelp, DealPilotHilfe.oeffne, F1, Feld-Fragezeichen, Feedback & Support) ──
     pilotprod-2 (06.12.2026, Abnahme): der Schalter dp_alte_hilfe / ?altehilfe ist entfernt, das alte Hilfe-Fenster gibt es
     nicht mehr. Ohne Anmeldung (Anmeldeseite) gibt es keine Blase: showHelp tut dort nichts, Feedback und Feld-Fragezeichen
     nehmen ihren eigenen kleinen Weg. */
  function aktiv() {
    if (!window.DpPilotWissen || !(window.DealPilotBlase && DealPilotBlase.hilfe)) return false;
    if (document.getElementById('auth-modal')) return false;
    try { return !!(window.Auth && typeof Auth.isLoggedIn === 'function' && Auth.isLoggedIn()); } catch (e) { return false; }
  }
  /** → true, wenn der Pilot geöffnet hat (sonst nimmt der Aufrufer seinen alten Weg) */
  function oeffnen(o) {
    if (!aktiv()) return false;
    try { DealPilotBlase.hilfe(o || {}); return true; } catch (e) { return false; }
  }

  /* ── F1 und ? (pilot-tower.js ist seit pilotprod-2 nur noch Brücke in den iframes Quick-Check und Marktbericht) ──
     Dieser Hörer sitzt am window in der Einfangphase. Ist der Pilot aktiv, öffnet er ihn mit dem Feld unter Cursor
     bzw. Maus und hält die Taste an. */
  function tippt(el) { var t = (el && el.tagName || '').toUpperCase(); return t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT' || !!(el && el.isContentEditable); }
  var _maus = null;
  function feldUnter(el) {
    try {
      if (!el || !el.closest || el.closest('#dp-blase')) return null;
      var f = el.closest('.f');
      if (f && window.DealPilotFeldHilfe && DealPilotFeldHilfe.textFuer) {
        var d = DealPilotFeldHilfe.textFuer(f);
        if (d && (d.titel || d.body)) {
          var tb = f.querySelector('.dp-tip[data-tip-id]');
          return { el: f, titel: d.titel, body: d.body, zusatz: d.zusatz, wofuer: d.wofuer || [], tip: tb ? tb.getAttribute('data-tip-id') : null, feldId: d.id || null };
        }
      }
      var tip = el.closest('[data-tip-id]'), C = window.DpTooltips && window.DpTooltips.content;
      if (tip && C && C[tip.getAttribute('data-tip-id')]) { var c = C[tip.getAttribute('data-tip-id')]; return { el: tip.closest('.f, .card, .kpi') || tip, titel: c.title, body: c.body, tip: tip.getAttribute('data-tip-id') }; }
    } catch (e) {}
    return null;
  }
  function f1(von) {
    var f = null;
    if (von && von.titel) {
      f = { titel: von.titel, body: '', quelle: von.quelle };
      try { var C = window.DpTooltips && window.DpTooltips.content, nt = norm(von.titel); if (C) Object.keys(C).some(function (k) { if (C[k] && norm(C[k].title) === nt) { f.body = C[k].body; f.tip = k; return true; } return false; }); } catch (e) {}
    } else {
      var ae = document.activeElement;
      f = (ae && ae !== document.body && feldUnter(ae)) || feldUnter(_maus);
    }
    if (f && f.el) { f.el.classList.add('dp-pilot-spot'); var x = f.el; setTimeout(function () { x.classList.remove('dp-pilot-spot'); }, 3800); }
    var o = f ? { feld: { titel: f.titel, body: f.body, zusatz: f.zusatz, wofuer: f.wofuer, quelle: f.quelle, tip: f.tip, feldId: f.feldId } } : {};
    return oeffnen(o);
  }
  try {
    document.addEventListener('mouseover', function (e) { var b = document.getElementById('dp-blase'); if (!b || !b.contains(e.target)) _maus = e.target; }, true);
    window.addEventListener('keydown', function (e) {
      var ae = document.activeElement;
      if (!(e.key === 'F1' || (e.key === '?' && !tippt(ae) && !e.ctrlKey && !e.metaKey))) return;
      if (!aktiv()) return;
      var b = document.getElementById('dp-blase');
      e.preventDefault(); e.stopPropagation();
      if (b && b.classList.contains('an') && b.contains(ae)) { if (e.key === 'F1') DealPilotBlase.zu(); return; }
      f1();
    }, true);
  } catch (e) {}
  /* Brücke aus Quick-Check und Marktbericht (pilot-tower.js im iframe ruft window.parent.DealPilotPilot.rufen) */
  function brueckeAnschliessen() {
    var P = window.DealPilotPilot;
    if (!P || P.bruecke || P._pilotEins || typeof P.rufen !== 'function') return;
    var alt = P.rufen;
    P.rufen = function (von) { if (aktiv() && f1(von)) return; return alt.apply(this, arguments); };
    P._pilotEins = true;
  }
  try { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', brueckeAnschliessen); else brueckeAnschliessen(); setTimeout(brueckeAnschliessen, 1500); } catch (e) {}

  window.DpPilot = { mount: mount, f1: f1, suche: suche, hilfe: hilfe, klingtNachProblem: klingtNachProblem, norm: norm, TEXTE: TEXTE, oeffnen: oeffnen, aktiv: aktiv, VERSION: 'v6440' };
})();

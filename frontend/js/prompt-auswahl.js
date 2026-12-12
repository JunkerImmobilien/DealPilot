/* prompt-auswahl.js · v7600 (v7590) · Start › „Mit Claude oder ChatGPT prüfen“

   v7600 · Marcel 12.12.2026: „die fragen an MCP aber als auswahlliste nicht karten das wird zu voll. am besten machen wir es so
   das wir ein promt haben der dann diese fragen zeigt mit auswahl direkt in claude oder chatgpt“, nach seinem Test dann: die
   Karten bleiben, aber als EIN Streifen zum Durchschieben. Also:
     · oben EIN Starttext („Zeig mir, was ich mit DealPilot fragen kann.“) mit Claude, ChatGPT und Kopieren. Er ruft im Assistenten
       das Werkzeug fragen_auswahl (backend/src/services/mcp/fragenAuswahl.js): Auswahlliste in Claude, nummerierte Liste ohne Ansicht.
     · darunter die Karten als Streifen in einer Reihe (overflow-x, scroll-snap), Pfeile links und rechts, am Rand deaktiviert und
       unsichtbar, am Handy wischen (eine Karte und ein Stück der nächsten).
     · die Fragen kommen aus EINER Quelle: frontend/js/prompt-fragen.js (window.DpPromptFragen), dieselbe, die der Connector über
       generated/frontend-konstanten.json liest. Reihenfolge nach Marcel: Quick-Check, genaue Prüfung, Jahresabgleich (Jahr auf der
       Karte wählbar, Vorgabe Vorjahr, die letzten fünf Jahre), Soll-Ist, Steuer, Markt und Lage, Portfolio, Mietpotenzial, Cashflow.

   Vorlage: Dateien/Demos/prompt-auswahl-2026-12-12/ (Demo, README mit den acht Fragen und den geprüften Werkzeugen).
   Übernommen ist die Gestaltung, nicht der Demo-Code.

   Marcels Entscheidungen vom 12.12.2026 („1. ja 2. ne dann kommt man zum connecten 3. zielrendite aus den einstellungen
   4. ja 5. fütr alle 6. ja kann man auch das label des kundne durchgeben dann“):
     1  eigener Block auf „Start“ (startbereich.js ruft DpPromptAuswahl.einsetzen() in einen eigenen Behälter #dps-prompts)
     2  ohne Verbindung sind die Knöpfe Claude/ChatGPT nicht tot, der Klick führt zum Verbinden (DpMcpApps.anleitung,
        dasselbe Fenster wie die Kachel „Mit Claude oder ChatGPT verbinden“, sonst die Anleitung auf der Landingseite).
        Kopieren geht immer.
     3  Frage 1 nimmt die Zielrendite aus den Einstellungen: DealPilotLageProfil.zielBmr(DealPilotLageProfil.standard())
        (lage-profil.js, Einstellungen › Mein Profil › Lageklassen, Standard für neue Quick-Checks). Ist keine
        Standardklasse gewählt oder keine Zahl hinterlegt, gilt der Rückfall 6 Prozent, derselbe wie
        ZIEL_BMR_RUECKFALL in qc-heuristik.js und die Hilfe („Ohne Lageklasse rechnet DealPilot mit 6 %“).
     4  am Objekt ein Knopf „In Claude prüfen“ im Kopf (header.hdr .hdr-actions-v61), mit Anschrift und Objektnummer
        schon eingesetzt. Das Objekt gibt es, also kein Link zum Hochladen, sondern die abgelegten Unterlagen lesen.
     5  für alle, keine eigene Vorschau-Funktion. Nur der STAND der Verbindung hängt an der Vorschau 'mcp' des
        Connectors selbst (seit mcp-frei-1 für alle frei): ohne sie gibt /mcp-zugaenge 403, dann gilt „nicht verbunden“
        und der Weg führt auf die Anleitung der Landingseite.
     6  auch bei Whitelabel-Mandanten, in den Texten steht die Marke des Mandanten (DealPilotWhitelabel.label(),
        whitelabel-override.js). Die Fragen selbst nennen keine Marke: der Connector heißt im Assistenten so, wie der
        Kunde ihn eingetragen hat, die Fragen funktionieren mit jedem Namen.

   STAND DER VERBINDUNG: GET /api/v1/mcp-zugaenge (routes/mcpZugaenge.js, dieselbe Liste wie Einstellungen › Konto
   › „Mit Claude verbunden“ und das Fenster „Verbindungen“ im Start), getrennt nach Anbieter am gespeicherten
   Namen (DpMcpApps.anbieterVon). Kein neuer Endpunkt. Ist der Stand nicht lesbar (Netz, 500), bleiben die Knöpfe
   Links: lieber eine Frage zu viel als ein verbundener Kunde, der nicht weiterkommt.

   AUFTEILUNG: seit v7570 kann der Connector den Haken setzen, der Satz steht als AUFTEILUNG in prompt-fragen.js und erscheint in
   der genauen Prüfung und in der Objekt-Frage (Zeile '{aufteilung}').

   Öffnen: https://claude.ai/new?q=<encodeURIComponent> bzw. https://chatgpt.com/?q=<…>, neuer Tab, der Kunde schickt
   selbst ab. Das Fenster schließt nur per × oder Esc (Marcel 24.11.2026). Gold nur über Whitelabel-Tokens. */
(function () {
  'use strict';
  var W = typeof window !== 'undefined' ? window : this;
  if (W.DpPromptAuswahl) return;

  var Q = W.DpPromptFragen;   /* v7600 · die eine Quelle der Fragen (prompt-fragen.js, in index.html davor geladen) */
  if (!Q || !Array.isArray(Q.FRAGEN)) { try { console.warn('[prompt-auswahl] prompt-fragen.js fehlt'); } catch (e) {} return; }
  var LANDING = 'https://dealpilot.immo/claude-chatgpt.html';
  var ZIEL_RUECKFALL = Q.ZIEL_RUECKFALL;   /* Prozent brutto, wenn in den Einstellungen keine Zielrendite gilt (wie qc-heuristik.js) */

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function zwei(n) { return (n < 10 ? '0' : '') + n; }

  /* ── Marke: die des Mandanten, sonst DealPilot ─────────────────────────────────────────────────────────────── */
  function marke() {
    try {
      var wl = W.DealPilotWhitelabel;
      var l = wl && typeof wl.label === 'function' ? String(wl.label() || '').trim() : '';
      if (l && (typeof wl.isActive !== 'function' || wl.isActive())) return l;
    } catch (e) {}
    return 'DealPilot';
  }

  /* ── Zielrendite aus den Einstellungen ─────────────────────────────────────────────────────────────────────── */
  function zielrendite() {
    try {
      var lp = W.DealPilotLageProfil;
      if (lp && typeof lp.standard === 'function' && typeof lp.zielBmr === 'function') {
        var k = lp.standard();
        var z = k ? lp.zielBmr(k) : null;
        if (z != null && isFinite(z) && z > 0) return { wert: z, klasse: k, rueckfall: false };
      }
    } catch (e) {}
    return { wert: ZIEL_RUECKFALL, klasse: null, rueckfall: true };   /* Rückfall 6 %, siehe Kopf */
  }

  /* ── Die Fragen: aus prompt-fragen.js. Jahr des Jahresabgleichs: auf der Karte gewählt, Vorgabe das Vorjahr. ─────── */
  var FRAGEN = Q.FRAGEN, OBJEKT_FRAGE = Q.OBJEKT;
  var JAHR = null;
  function jahr() { var l = Q.jahre(); return JAHR != null && l.indexOf(JAHR) >= 0 ? JAHR : l[0]; }

  function zusammenhang(extra) {
    var c = { ziel: zielrendite(), objekt: null, jahr: jahr() };
    if (extra) for (var k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) c[k] = extra[k];
    return c;
  }
  function text(f, c) { c = c || zusammenhang(); return Q.fuellen(f, { ziel: c.ziel && c.ziel.wert, objekt: c.objekt, jahr: c.jahr }); }
  function startText() { return Q.start(marke()); }
  function urlClaude(p) { return 'https://claude.ai/new?q=' + encodeURIComponent(p); }
  function urlGpt(p) { return 'https://chatgpt.com/?q=' + encodeURIComponent(p); }
  function url(wer, p) { return wer === 'chatgpt' ? urlGpt(p) : urlClaude(p); }

  /* ── Stand der Verbindung ──────────────────────────────────────────────────────────────────────────────────── */
  /* stand: 'ja' (mindestens ein Assistent), 'nein', 'unbekannt' (nicht lesbar), 'laedt' */
  var STAND = { stand: 'laedt', claude: false, chatgpt: false, seit: null, dokumente: false, frei: false };
  function anbieterVon(n) {
    try { if (W.DpMcpApps && typeof W.DpMcpApps.anbieterVon === 'function') return String(W.DpMcpApps.anbieterVon(n)).toLowerCase(); } catch (e) {}
    n = String(n || ''); return /alexa/i.test(n) ? 'alexa' : (/chatgpt|openai/i.test(n) ? 'chatgpt' : 'claude');
  }
  /** Liste aus /mcp-zugaenge → Stand. Reine Funktion, der Prüfer ruft sie direkt. */
  function standAus(zugaenge) {
    var z = Array.isArray(zugaenge) ? zugaenge : [];
    var s = { stand: 'nein', claude: false, chatgpt: false, seit: null, dokumente: false, frei: true };
    z.forEach(function (x) {
      var a = anbieterVon(x && x.client_name);
      if (a !== 'claude' && a !== 'chatgpt') return;   /* Alexa zählt hier nicht */
      s[a] = true;
      if (x.dokumente_lesen === true) s.dokumente = true;
      var t = x.created_at ? Date.parse(x.created_at) : NaN;
      if (isFinite(t) && (s.seit == null || t < s.seit)) s.seit = t;
    });
    if (s.claude || s.chatgpt) s.stand = 'ja';
    return s;
  }
  function standLesen() {
    var frei = W.DpVorschau && typeof W.DpVorschau.frei === 'function' ? W.DpVorschau.frei('mcp') : Promise.resolve(false);
    return Promise.resolve(frei).then(function (ok) {
      if (!ok) return { stand: 'nein', claude: false, chatgpt: false, seit: null, dokumente: false, frei: false };
      if (!(W.Auth && typeof W.Auth.apiCall === 'function')) return { stand: 'unbekannt', claude: false, chatgpt: false, seit: null, dokumente: false, frei: true };
      return W.Auth.apiCall('/mcp-zugaenge', {}).then(function (r) { return standAus(r && r.zugaenge); }, function () {
        return { stand: 'unbekannt', claude: false, chatgpt: false, seit: null, dokumente: false, frei: true };
      });
    }, function () { return { stand: 'nein', claude: false, chatgpt: false, seit: null, dokumente: false, frei: false }; })
      .then(function (s) { STAND = s; return s; });
  }
  /** Darf der Knopf direkt öffnen? Ohne Verbindung führt er zum Verbinden (Entscheidung 2). */
  function oeffnetDirekt(s, wer) { return s.stand === 'unbekannt' || s.stand === 'laedt' || s[wer] === true; }

  /** Weg zum Verbinden: das Fenster der App, wenn der Connector frei ist, sonst die Anleitung der Landingseite. */
  function verbinden(wer) {
    var ziel = wer === 'chatgpt' ? 'chatgpt' : (wer === 'claude' ? undefined : 'beide');
    if (STAND.frei && W.DpMcpApps && typeof W.DpMcpApps.anleitung === 'function') {
      Promise.resolve(W.DpMcpApps.anleitung(ziel)).then(function (ok) { if (ok === false) W.open(LANDING, '_blank', 'noopener'); });
      return 'app';
    }
    W.open(LANDING, '_blank', 'noopener');
    return 'landing';
  }

  /* ── Darstellung ───────────────────────────────────────────────────────────────────────────────────────────── */
  var IC = {
    claude: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/><path d="M9 10h6M12 7v6"/></svg>',
    kopie: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/></svg>'
  };
  var CSS = ''
    + '#dps-prompts{margin:26px 0 0}'
    + '.dppa-eye{font:600 10.5px "JetBrains Mono",monospace;letter-spacing:.12em;text-transform:uppercase;color:#7A7266;margin:0 0 4px}'
    + '.dppa-kopf h3{font:600 20px/1.2 "Space Grotesk",system-ui,sans-serif;margin:0 0 4px;color:#050505}'
    + '.dppa-kopf p{margin:0 0 12px;font-size:13.5px;line-height:1.45;color:#5C564C;max-width:720px}'
    + '.dppa-status{display:flex;align-items:center;gap:10px 14px;flex-wrap:wrap;border:1px solid #E9E1D0;background:#fff;border-radius:14px;padding:12px 16px;margin:0 0 14px}'
    + '.dppa-punkt{width:10px;height:10px;border-radius:50%;flex:0 0 10px;background:#B9B2A4}'
    + '.dppa-status.ja .dppa-punkt{background:#3FA56C;box-shadow:0 0 0 4px rgba(63,165,108,.15)}'
    + '.dppa-status.nein .dppa-punkt{background:#B8625C;box-shadow:0 0 0 4px rgba(184,98,92,.15)}'
    + '.dppa-was{font-weight:600;font-size:14px;color:#050505}'
    + '.dppa-wo{color:#6B6356;font-size:13px}'
    + '.dppa-rechts{margin-left:auto;display:flex;gap:8px;align-items:center;flex-wrap:wrap}'
    + '.dppa-pille{font:600 11px "JetBrains Mono",monospace;letter-spacing:.06em;padding:4px 9px;border-radius:999px;border:1px solid #E9E1D0;color:#5C564C;background:#FBF6E9;text-transform:uppercase}'
    + '.dppa-pille.ok{color:#22603f;border-color:rgba(63,165,108,.35);background:rgba(63,165,108,.08)}'
    + '.dppa-weg{width:100%;border-top:1px dashed #E9E1D0;margin-top:4px;padding-top:12px}'
    + '.dppa-weg h4{font:600 14.5px "Space Grotesk",system-ui,sans-serif;margin:0 0 9px;color:#050505}'
    + '.dppa-schritte{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:0;padding:0;list-style:none}'
    + '.dppa-schritte li{background:#FBF6E9;border-radius:10px;padding:11px 13px;font-size:13px;line-height:1.45;color:#2A2727}'
    + '.dppa-schritte b{display:block;font:600 10.5px "JetBrains Mono",monospace;color:var(--wl-b8932f,#b8932f);letter-spacing:.08em;margin-bottom:3px}'
    + '.dppa-schritte code{font:12px "JetBrains Mono",monospace;background:#fff;border:1px solid #E9E1D0;padding:1px 5px;border-radius:5px;overflow-wrap:anywhere}'
    + '.dppa-link{display:inline-block;margin-top:9px;border:0;background:transparent;padding:0;font:600 13px Inter,system-ui,sans-serif;color:#050505;text-decoration:underline;text-decoration-color:var(--wl-c9a84c,#C9A84C);text-underline-offset:3px;cursor:pointer;min-height:0!important;padding:0!important}'
    /* v7600 · der eine Starttext über dem Streifen */
    + '.dppa-start{display:flex;align-items:center;gap:12px 18px;flex-wrap:wrap;background:#fff;border:1px solid var(--wl-c9a84c,#C9A84C);border-radius:14px;padding:14px 16px;margin:0 0 14px}'
    + '.dppa-start-l{flex:1 1 320px;min-width:0}'
    + '.dppa-start-l h4{font:600 15px/1.25 "Space Grotesk",system-ui,sans-serif;margin:0 0 6px;color:#050505}'
    + '.dppa-start-l .dppa-prompt{margin:0}'
    + '.dppa-start-l p{margin:7px 0 0;font-size:12.5px;line-height:1.4;color:#6B6356}'
    + '.dppa-start-l p.dppa-sprache{font-style:italic}'
    + '.dppa-start .dppa-knoepfe{margin:0;padding:0}'
    /* v7600 · Karten als EIN Streifen: eine Reihe, waagerecht scrollbar mit Einrasten, Pfeile links und rechts.
       Flex-Kinder in einem scrollenden Behälter schrumpfen sonst, statt zu scrollen (CLAUDE.md): flex:0 0 auto. */
    + '.dppa-streifen-w{position:relative}'
    + '.dppa-streifen{display:flex;flex-wrap:nowrap;gap:12px;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;scroll-padding:0 2px;padding:2px 2px 10px;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch;scrollbar-width:thin}'
    + '.dppa-streifen>.dppa-karte{flex:0 0 auto;width:272px;scroll-snap-align:start}'
    + '.dppa-pfeil{position:absolute;top:calc(50% - 5px);transform:translateY(-50%);z-index:2;width:38px;height:38px;border-radius:50%;border:1px solid #E9E1D0;background:#fff;color:#050505;box-shadow:0 4px 14px rgba(5,5,5,.14);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0!important;min-height:0!important;font:600 20px/1 Inter,system-ui,sans-serif;transition:opacity .15s}'
    + '.dppa-pfeil.links{left:4px}.dppa-pfeil.rechts{right:4px}'
    + '.dppa-pfeil:hover{border-color:var(--wl-c9a84c,#C9A84C)}'
    + '.dppa-pfeil[disabled]{opacity:0;pointer-events:none}'
    + '.dppa-jahr{display:flex;align-items:center;gap:8px;font-size:12.5px;color:#5C564C}'
    + '.dppa-jahr select{font:600 12.5px Inter,system-ui,sans-serif;border:1px solid #E9E1D0;border-radius:8px;padding:4px 8px;background:#fff;color:#050505;min-height:0;cursor:pointer}'
    + '.dppa-karte{background:#fff;border:1px solid #E9E1D0;border-radius:14px;padding:14px 14px 12px;display:flex;flex-direction:column;gap:7px;min-width:0;cursor:pointer;transition:border-color .15s,box-shadow .15s}'
    + '.dppa-karte:hover,.dppa-karte:focus-visible{border-color:var(--wl-c9a84c,#C9A84C);box-shadow:0 6px 18px rgba(5,5,5,.07);outline:none}'
    + '.dppa-nr{font:600 10.5px "JetBrains Mono",monospace;color:var(--wl-b8932f,#b8932f);letter-spacing:.08em}'
    + '.dppa-karte h4{font:600 15px/1.25 "Space Grotesk",system-ui,sans-serif;margin:0;color:#050505}'
    + '.dppa-karte p{margin:0;color:#5C564C;font-size:12.5px;line-height:1.4}'
    + '.dppa-karte details{font-size:12.5px}'
    + '.dppa-karte summary{cursor:pointer;color:#050505;font-weight:600;list-style:none;text-decoration:underline;text-decoration-color:var(--wl-c9a84c,#C9A84C);text-underline-offset:3px}'
    + '.dppa-karte summary::-webkit-details-marker{display:none}'
    + '.dppa-prompt{white-space:pre-wrap;background:#FBF6E9;border-radius:9px;padding:9px 11px;margin-top:7px;font:12px/1.5 "JetBrains Mono",monospace;color:#3b372f;overflow-wrap:anywhere}'
    + '.dppa-knoepfe{display:flex;gap:6px;flex-wrap:wrap;margin-top:auto;padding-top:4px}'
    + '.dppa-kn{font:600 12.5px Inter,system-ui,sans-serif;border-radius:9px;padding:7px 11px;border:1px solid #E9E1D0;background:#fff;color:#050505;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:0;line-height:1.2}'
    + '.dppa-kn.dunkel{background:#050505;border-color:#050505;color:#fff}'
    + '.dppa-kn.gold{background:linear-gradient(110deg,var(--wl-e8cc7a,#E8CC7A),var(--wl-c9a84c,#C9A84C) 55%,var(--wl-b8932f,#b8932f));border-color:transparent;color:#1a1712}'
    + '.dppa-kn.verb{border-style:dashed}'
    + '.dppa-kn:hover{filter:brightness(1.05)}'
    + '.dppa-kn:focus-visible{outline:none;box-shadow:0 0 0 3px color-mix(in srgb,var(--wl-c9a84c,#C9A84C) 45%,transparent)}'
    + '.dppa-fuss{margin:12px 0 0;font-size:12.5px;color:#7A7266}'
    /* Auswahlfenster, Look wie das Fenster „Was hast du vor?“ (startbereich.js .dpsw-*) */
    + '.dppa-ov{position:fixed;inset:0;z-index:2147482400;display:grid;place-items:center;padding:16px;background:rgba(5,5,5,.62);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);overflow:auto}'
    + '.dppa-k{width:min(580px,100%);background:#FDFCFA;border-radius:16px;color:#2A2727;box-shadow:0 30px 80px rgba(0,0,0,.45);overflow:hidden;font-family:Inter,system-ui,sans-serif}'
    + '.dppa-brand{display:flex;align-items:center;gap:12px;background:#070707;padding:12px 16px 12px 20px}'
    + '.dppa-brand .logo{font:700 16px "Space Grotesk",Inter,system-ui,sans-serif;color:#fff;letter-spacing:.3px}'
    + '.dppa-brand .tag{margin-left:auto;font:700 10px "JetBrains Mono",monospace;letter-spacing:2px;color:var(--wl-c9a84c,#C9A84C)}'
    + '.dppa-x{position:relative;width:32px;height:32px;border-radius:9px;background:#17130d;border:1.5px solid var(--wl-e8cc7a,#E8CC7A);color:var(--wl-e8cc7a,#E8CC7A);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0!important;min-height:0!important;flex:0 0 auto;font-size:18px;line-height:1}'
    + '.dppa-x:hover{background:var(--wl-c9a84c,#C9A84C);color:#1a1508}'
    + '.dppa-hero{background:linear-gradient(110deg,var(--wl-e8cc7a,#E8CC7A),var(--wl-c9a84c,#C9A84C) 60%,var(--wl-b8932f,#b8932f));padding:14px 20px 12px}'
    + '.dppa-kick{font:700 11px "JetBrains Mono",monospace;letter-spacing:3px;color:#5a4a14;margin-bottom:4px;text-transform:uppercase}'
    + '.dppa-hero h3{margin:0;font:700 20px/1.2 "Space Grotesk",Inter,system-ui,sans-serif;color:#1a1407}'
    + '.dppa-body{padding:14px 20px 18px}'
    + '.dppa-body .dppa-prompt{max-height:240px;overflow:auto;margin:0}'
    + '.dppa-wahl{display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;margin-top:14px}'
    + '.dppa-wahl .dppa-kn{padding:12px 10px;font-size:13.5px}'
    + '.dppa-hinweis{font-size:12.5px;line-height:1.45;color:#6B6356;margin:12px 0 0}'
    + '.dppa-toast{position:fixed;bottom:22px;left:50%;transform:translateX(-50%);background:#050505;color:#fff;padding:9px 16px;border-radius:999px;font-size:13px;z-index:2147482500;pointer-events:none}'
    /* Knopf am Objekt im Kopf */
    + 'header.hdr #dppa-obj{display:inline-flex;align-items:center;gap:6px;border:0;border-radius:9px;padding:7px 12px!important;min-height:0!important;width:auto!important;font:600 12.5px Inter,system-ui,sans-serif;cursor:pointer;color:#1a1712;background:linear-gradient(110deg,var(--wl-e8cc7a,#E8CC7A),var(--wl-c9a84c,#C9A84C) 55%,var(--wl-b8932f,#b8932f));white-space:nowrap;flex:0 0 auto}'
    + 'header.hdr #dppa-obj[hidden],html[data-dp-start="1"] header.hdr #dppa-obj{display:none!important}'
    + 'header.hdr #dppa-obj svg{flex:0 0 14px}'
    /* Handy: wischen, eine Karte und ein Stück der nächsten, keine Pfeile */
    + '@media (max-width:640px){.dppa-streifen{gap:10px}.dppa-streifen>.dppa-karte{width:calc(100% - 56px)}.dppa-pfeil{display:none}.dppa-schritte{grid-template-columns:minmax(0,1fr)}'
    + '.dppa-jahr select{min-height:40px}'
    + '.dppa-rechts{margin-left:0;width:100%}.dppa-kn{min-height:44px}.dppa-kopf h3{font-size:18px}'
    + 'header.hdr #dppa-obj{padding:0!important;width:36px!important;height:36px;justify-content:center}header.hdr #dppa-obj span{display:none}}'
    + '@media (max-width:560px){.dppa-ov{padding:10px;place-items:start center}.dppa-wahl{grid-template-columns:1fr}.dppa-brand .tag{display:none}.dppa-x{margin-left:auto}.dppa-body{padding:12px 14px 16px}.dppa-hero{padding:12px 14px 10px}}';

  function css() {
    if (typeof document === 'undefined' || document.getElementById('dppa-css')) return;
    var s = document.createElement('style'); s.id = 'dppa-css'; s.textContent = CSS; document.head.appendChild(s);
  }

  function datum(t) { var d = new Date(t); return zwei(d.getDate()) + '.' + zwei(d.getMonth() + 1) + '.' + d.getFullYear(); }

  /** Knopf Claude oder ChatGPT: verbunden (oder Stand unbekannt) ein Link, sonst der Weg zum Verbinden. */
  function knopf(wer, p, s, i) {
    var name = wer === 'chatgpt' ? 'ChatGPT' : 'Claude', art = wer === 'chatgpt' ? 'gold' : 'dunkel';
    if (oeffnetDirekt(s, wer)) return '<a class="dppa-kn ' + art + '" href="' + esc(url(wer, p)) + '" target="_blank" rel="noopener" data-pa-auf="' + wer + '">' + esc(name) + '</a>';
    return '<button type="button" class="dppa-kn ' + art + ' verb" data-pa="verbinden" data-wer="' + wer + '" title="' + esc(name + ' erst verbinden') + '">' + esc(name) + ' verbinden</button>';
  }

  function statusHtml(s, m) {
    var ja = s.stand === 'ja', nein = s.stand === 'nein';
    var was = ja ? m + ' ist verbunden' : nein ? m + ' ist noch nicht verbunden' : s.stand === 'laedt' ? 'Stand der Verbindung wird geladen' : 'Stand der Verbindung nicht lesbar';
    var wo = ja ? (s.seit ? 'seit ' + datum(s.seit) + ' · ' : '') + (s.dokumente ? 'Unterlagen lesen erlaubt' : 'Unterlagen lesen nicht freigegeben')
      : nein ? 'Ohne Verbindung kennt der Assistent deine Objekte nicht.' : s.stand === 'laedt' ? '' : 'Die Knöpfe öffnen trotzdem. Den Stand siehst du unter Einstellungen › Konto.';
    var rechts = '';
    if (ja) {
      rechts = (s.claude ? '<span class="dppa-pille ok">Claude ✓</span>' : '<button type="button" class="dppa-kn verb" data-pa="verbinden" data-wer="claude">Claude verbinden</button>')
        + (s.chatgpt ? '<span class="dppa-pille ok">ChatGPT ✓</span>' : '<button type="button" class="dppa-kn verb" data-pa="verbinden" data-wer="chatgpt">ChatGPT verbinden</button>');
    } else if (nein) {
      rechts = '<button type="button" class="dppa-kn gold" data-pa="verbinden" data-wer="beide">Jetzt verbinden</button>';
    }
    var adr = (typeof location !== 'undefined' && location.origin ? location.origin : 'https://app.dealpilot.immo') + '/mcp';
    var weg = nein ? '<div class="dppa-weg"><h4>So verbindest du ' + esc(m) + '</h4><ol class="dppa-schritte">'
      + '<li><b>01 · Adresse eintragen</b>In Claude unter Einstellungen › Connectors einen eigenen Connector hinzufügen, in ChatGPT unter Apps einen eigenen MCP-Server. Adresse: <code>' + esc(adr) + '</code></li>'
      + '<li><b>02 · Zugriff erlauben</b>' + esc(m) + ' öffnet sich. Du meldest dich an, liest, was der Assistent darf, und bestätigst mit „Zugriff erlauben“.</li>'
      + '<li><b>03 · Einfach fragen</b>Danach funktionieren die Fragen unten. Getrennt wird jederzeit unter Einstellungen › Konto.</li>'
      + '</ol><button type="button" class="dppa-link" data-pa="anleitung">Ausführliche Anleitung ansehen ›</button></div>' : '';
    return '<div class="dppa-status ' + (ja ? 'ja' : nein ? 'nein' : 'offen') + '"><span class="dppa-punkt"></span><span class="dppa-was">' + esc(was) + '</span>'
      + (wo ? '<span class="dppa-wo">' + esc(wo) + '</span>' : '') + (rechts ? '<span class="dppa-rechts">' + rechts + '</span>' : '') + weg + '</div>';
  }

  /** Eine Karte des Streifens. Der Jahresabgleich trägt das Auswahlfeld für das Jahr. */
  function karteHtml(f, i, s, c) {
    var p = text(f, c), nr = 'Frage ' + zwei(i + 1);
    var jahrFeld = f.jahr ? '<label class="dppa-jahr">Jahr <select data-pa-jahr="' + i + '" aria-label="Jahr für den Jahresabgleich">'
      + Q.jahre().map(function (j) { return '<option value="' + j + '"' + (j === c.jahr ? ' selected' : '') + '>' + j + '</option>'; }).join('') + '</select></label>' : '';
    return '<article class="dppa-karte" role="listitem" tabindex="0" data-pa-karte="' + i + '" aria-label="' + esc(nr + ' ' + f.t) + '"><div class="dppa-nr">' + esc(nr.toUpperCase()) + '</div><h4>' + esc(f.t) + '</h4><p>' + esc(f.k) + '</p>'
      + jahrFeld
      + '<details><summary>Frage ansehen</summary><div class="dppa-prompt">' + esc(p) + '</div></details>'
      + '<div class="dppa-knoepfe">' + knopf('claude', p, s, i) + knopf('chatgpt', p, s, i)
      + '<button type="button" class="dppa-kn" data-pa="kopie" data-i="' + i + '">' + IC.kopie + 'Kopieren</button></div></article>';
  }

  function blockHtml(s, c) {
    var m = marke();
    c = c || zusammenhang();
    var st = startText();
    return '<div class="dppa-kopf"><div class="dppa-eye">Co-Pilot außer Haus</div><h3>Mit Claude oder ChatGPT prüfen</h3>'
      + '<p>Fertige Fragen für deinen Assistenten. Antippen, in Claude oder ChatGPT öffnen, absenden. Die Zahlen kommen aus deinem ' + esc(m) + '.</p></div>'
      + statusHtml(s, m)
      /* v7600 · EIN Starttext: im Assistenten erscheint die Auswahl aller Fragen (Werkzeug fragen_auswahl) */
      + '<div class="dppa-start"><div class="dppa-start-l"><h4>Alle Fragen direkt im Assistenten</h4><div class="dppa-prompt">' + esc(st) + '</div>'
      + '<p>Der Assistent zeigt dir die Fragen als Auswahl. Du tippst eine an, er führt sie aus.</p>'
      /* v7670 · Marcel 12.12.2026: „bei Sprache dann sagen, dass man es direkt in den Chat diktieren kann“ */
      + (Q.SPRACHE ? '<p class="dppa-sprache">' + esc(Q.SPRACHE) + '</p>' : '') + '</div>'
      + '<div class="dppa-knoepfe">' + knopf('claude', st, s).replace('>Claude<', '>In Claude öffnen<') + knopf('chatgpt', st, s).replace('>ChatGPT<', '>In ChatGPT öffnen<')
      + '<button type="button" class="dppa-kn" data-pa="kopie-start">' + IC.kopie + 'Kopieren</button></div></div>'
      + '<div class="dppa-streifen-w"><button type="button" class="dppa-pfeil links" data-pa="zurueck" aria-label="Vorige Fragen" disabled>‹</button>'
      + '<div class="dppa-streifen" role="list" aria-label="Fertige Fragen">' + FRAGEN.map(function (f, i) { return karteHtml(f, i, s, c); }).join('') + '</div>'
      + '<button type="button" class="dppa-pfeil rechts" data-pa="vor" aria-label="Weitere Fragen">›</button></div>'
      + '<p class="dppa-fuss">Die Frage wird im Assistenten nur vorausgefüllt. Abgeschickt wird sie erst von dir. Was etwas ändert oder Kontingent kostet, fragt der Assistent vorher nach.</p>';
  }

  function fensterHtml(f, p, nr, s) {
    var m = marke();
    var hinweis = (s.stand === 'nein' || (s.stand === 'ja' && !(s.claude && s.chatgpt)))
      ? (s.stand === 'nein' ? m + ' ist noch nicht verbunden. Ohne Verbindung kann der Assistent deine Zahlen nicht lesen. Der Knopf führt dich zum Verbinden.' : 'Ein Assistent ist noch nicht verbunden. Sein Knopf führt dich zum Verbinden.')
      : 'Öffnet einen neuen Tab mit der Frage im Eingabefeld. Du schickst sie selbst ab.';
    if (f.id === 'objekt' && s.stand === 'ja' && !s.dokumente) hinweis += ' Das Lesen deiner Unterlagen ist für die Verbindung noch nicht freigegeben. Einschalten unter Einstellungen › Konto › „Mit Claude verbunden“.';
    return '<div class="dppa-k" role="dialog" aria-modal="true" aria-labelledby="dppa-t">'
      + '<div class="dppa-brand"><span class="logo">' + esc(m) + '</span><span class="tag">CO-PILOT AUSSER HAUS</span><button type="button" class="dppa-x" data-pa="zu" aria-label="Schließen">×</button></div>'
      + '<div class="dppa-hero"><div class="dppa-kick">' + esc(nr) + '</div><h3 id="dppa-t">' + esc(f.t) + '</h3></div>'
      + '<div class="dppa-body"><div class="dppa-prompt">' + esc(p) + '</div>'
      + '<div class="dppa-wahl">' + knopf('claude', p, s).replace('>Claude<', '>In Claude öffnen<') + knopf('chatgpt', p, s).replace('>ChatGPT<', '>In ChatGPT öffnen<')
      + '<button type="button" class="dppa-kn" data-pa="kopie-f">' + IC.kopie + 'Kopieren</button></div>'
      + '<p class="dppa-hinweis">' + esc(hinweis) + '</p></div></div>';
  }

  /* ── Verhalten ─────────────────────────────────────────────────────────────────────────────────────────────── */
  function toast(t) {
    if (typeof document === 'undefined') return;
    var el = document.createElement('div'); el.className = 'dppa-toast'; el.setAttribute('role', 'status'); el.textContent = t;
    document.body.appendChild(el); setTimeout(function () { el.remove(); }, 1800);
  }
  function kopiere(p) {
    function alt() {
      try {
        var ta = document.createElement('textarea'); ta.value = p; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select(); var ok = document.execCommand('copy'); ta.remove();
        toast(ok ? 'Frage kopiert' : 'Kopieren nicht möglich, bitte markieren');
      } catch (e) { toast('Kopieren nicht möglich, bitte markieren'); }
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(p).then(function () { toast('Frage kopiert'); }, alt); return; }
    } catch (e) {}
    alt();
  }

  var offenesFenster = null;
  function fensterZu() {
    if (!offenesFenster) return;
    offenesFenster.ov.remove(); document.removeEventListener('keydown', offenesFenster.esc, true); offenesFenster = null;
  }
  function fenster(f, c, nr) {
    css(); fensterZu();
    var p = text(f, c);
    var ov = document.createElement('div'); ov.className = 'dppa-ov'; ov.id = 'dppa-ov';
    ov.innerHTML = fensterHtml(f, p, nr, STAND);
    function esc_(e) { if (e.key === 'Escape') { e.stopPropagation(); fensterZu(); } }
    offenesFenster = { ov: ov, esc: esc_ };
    document.addEventListener('keydown', esc_, true);
    /* Schließen nur per × oder Esc, ein Klick daneben schließt nicht (Marcel 24.11.2026) */
    ov.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-pa]') : null; if (!b) return;
      var a = b.getAttribute('data-pa');
      if (a === 'zu') fensterZu();
      else if (a === 'kopie-f') kopiere(p);
      else if (a === 'verbinden') { fensterZu(); verbinden(b.getAttribute('data-wer')); }
    });
    document.body.appendChild(ov);
    var x = ov.querySelector('.dppa-x'); if (x) try { x.focus(); } catch (e) {}
  }

  /** In den Behälter des Starts setzen (startbereich.js). Liest den Stand und zeichnet einmal neu, wenn er da ist. */
  var host = null;
  /** Pfeile: am Rand deaktiviert (und unsichtbar), ohne Überlauf beide aus. Reine Rechnung, der Prüfer ruft sie direkt. */
  function pfeilZustand(links, breite, sicht) {
    var max = breite - sicht;
    return { links: max > 2 && links > 2, rechts: max > 2 && links < max - 2 };
  }
  function pfeilStand() {
    if (!host || !host.querySelector) return;
    var r = host.querySelector('.dppa-streifen'), l = host.querySelector('.dppa-pfeil.links'), v = host.querySelector('.dppa-pfeil.rechts');
    if (!r || !l || !v) return;
    var z = pfeilZustand(r.scrollLeft, r.scrollWidth, r.clientWidth);
    l.disabled = !z.links; v.disabled = !z.rechts;
  }
  function schieben(richtung) {
    var r = host && host.querySelector('.dppa-streifen'); if (!r) return;
    var k = r.querySelector('.dppa-karte'), schritt = k ? k.getBoundingClientRect().width + 12 : 284;
    try { r.scrollBy({ left: richtung * schritt, behavior: 'smooth' }); } catch (e) { r.scrollLeft += richtung * schritt; }
  }
  function zeichnen() {
    if (!(host && host.isConnected !== false)) return;
    var r = host.querySelector && host.querySelector('.dppa-streifen'), x = r ? r.scrollLeft : 0;
    host.innerHTML = blockHtml(STAND, zusammenhang());
    r = host.querySelector && host.querySelector('.dppa-streifen');
    if (r) { r.scrollLeft = x; r.addEventListener('scroll', pfeilStand, { passive: true }); }
    pfeilStand();
  }
  function einsetzen(h) {
    if (!h) return;
    css(); host = h; zeichnen();
    if (!h.__dppa) {
      h.__dppa = true;
      h.addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('[data-pa],a[data-pa-auf],summary,.dppa-prompt,.dppa-jahr') : null;
        if (b) {
          var a = b.getAttribute && b.getAttribute('data-pa');
          if (a === 'kopie') kopiere(text(FRAGEN[+b.getAttribute('data-i')], zusammenhang()));
          else if (a === 'kopie-start') kopiere(startText());
          else if (a === 'verbinden') verbinden(b.getAttribute('data-wer'));
          else if (a === 'anleitung') W.open(LANDING, '_blank', 'noopener');
          else if (a === 'zurueck') schieben(-1);
          else if (a === 'vor') schieben(1);
          return;   /* Link, Aufklappen, Frage markieren, Jahr wählen: nicht zusätzlich das Fenster */
        }
        var k = e.target.closest ? e.target.closest('[data-pa-karte]') : null;
        if (k) { var i = +k.getAttribute('data-pa-karte'); fenster(FRAGEN[i], zusammenhang(), 'Frage ' + zwei(i + 1)); }
      });
      /* Jahr des Jahresabgleichs: nur diese Karte neu, der Streifen bleibt, wo er ist */
      h.addEventListener('change', function (e) {
        var sel = e.target; if (!sel || !sel.getAttribute || sel.getAttribute('data-pa-jahr') == null) return;
        JAHR = +sel.value;
        var i = +sel.getAttribute('data-pa-jahr'), alt = sel.closest('[data-pa-karte]');
        if (!alt) return;
        var t = document.createElement('div'); t.innerHTML = karteHtml(FRAGEN[i], i, STAND, zusammenhang());
        var neu = t.firstChild; alt.parentNode.replaceChild(neu, alt);
        var s2 = neu.querySelector('select'); if (s2) try { s2.focus(); } catch (x) {}
      });
      h.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' || !e.target.matches || !e.target.matches('[data-pa-karte]')) return;
        var i = +e.target.getAttribute('data-pa-karte'); fenster(FRAGEN[i], zusammenhang(), 'Frage ' + zwei(i + 1));
      });
      if (typeof window !== 'undefined') window.addEventListener('resize', pfeilStand);
    }
    standLesen().then(zeichnen);
  }
  /* Zurück aus Claude oder ChatGPT (nach dem Verbinden): Stand neu lesen, solange der Block steht */
  if (typeof window !== 'undefined') window.addEventListener('focus', function () {
    if (host && document.body.contains(host)) standLesen().then(zeichnen);
  });

  /* ── Knopf „In Claude prüfen“ am Objekt ────────────────────────────────────────────────────────────────────── */
  function wert(id) { var e = typeof document !== 'undefined' && document.getElementById(id); return e && e.value != null ? String(e.value).trim() : ''; }
  function objektAngaben() {
    var str = [wert('str'), wert('hnr')].filter(Boolean).join(' ');
    var ort = [wert('plz'), wert('ort')].filter(Boolean).join(' ');
    var nrEl = typeof document !== 'undefined' && document.getElementById('hdr-obj-num');
    return { adresse: [str, ort].filter(Boolean).join(', '), nr: nrEl ? String(nrEl.textContent || '').trim() : '' };
  }
  function objektKnopfStand() {
    var b = document.getElementById('dppa-obj'); if (!b) return;
    b.hidden = !W._currentObjKey;
  }
  function objektKnopf() {
    if (document.getElementById('dppa-obj')) return objektKnopfStand();
    var leiste = document.querySelector('header.hdr .hdr-actions-v61'); if (!leiste) return;
    css();
    var b = document.createElement('button'); b.type = 'button'; b.id = 'dppa-obj'; b.title = 'Dieses Objekt in Claude oder ChatGPT prüfen';
    b.setAttribute('aria-label', 'In Claude prüfen');
    b.innerHTML = IC.claude + '<span>In Claude prüfen</span>';
    /* hinter dem Hilfe-Knopf, vor der Kontingent-Pille: die Hilfe bleibt nth-child(1) (style.css blendet ab dem dritten
       .hdr-icon-btn aus, dieser Knopf ist keiner) */
    var pille = leiste.querySelector('#hdr-credits-pill');
    leiste.insertBefore(b, pille || null);
    b.addEventListener('click', function () {
      if (!W._currentObjKey) { toast('Erst das Objekt speichern'); return; }
      var c = zusammenhang({ objekt: objektAngaben() });
      var auf = function () { fenster(OBJEKT_FRAGE, c, 'Objekt' + (c.objekt.nr ? ' ' + c.objekt.nr : '')); };
      if (STAND.stand === 'laedt') standLesen().then(auf, auf); else auf();
    });
    objektKnopfStand();
    var name = document.getElementById('hdr-obj');
    if (name && typeof MutationObserver === 'function') new MutationObserver(objektKnopfStand).observe(name, { childList: true, characterData: true, subtree: true });
  }
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', objektKnopf); else objektKnopf();
    window.addEventListener('dp:object-ready', function () { objektKnopf(); objektKnopfStand(); });
    window.addEventListener('dp:plan-ready', function () { standLesen(); }, { once: true });
  }

  W.DpPromptAuswahl = {
    VERSION: 'v7600',
    FRAGEN: FRAGEN, OBJEKT_FRAGE: OBJEKT_FRAGE, ZIEL_RUECKFALL: ZIEL_RUECKFALL, LANDING: LANDING,
    zielrendite: zielrendite, zusammenhang: zusammenhang, text: text, startText: startText, urlClaude: urlClaude, urlGpt: urlGpt,
    karteHtml: karteHtml, pfeilZustand: pfeilZustand, jahrSetzen: function (j) { JAHR = j; },
    marke: marke, standAus: standAus, standLesen: standLesen /* v7610 · Einrichtungsfenster liest den Stand hier, kein zweiter Abruf */, oeffnetDirekt: oeffnetDirekt, verbinden: verbinden,
    blockHtml: blockHtml, statusHtml: statusHtml, fensterHtml: fensterHtml,
    einsetzen: einsetzen, stand: function () { return STAND; },
    standSetzen: function (s) { STAND = s; }   /* nur für tools/prompt-auswahl-pruefen.mjs */
  };
}).call(this);

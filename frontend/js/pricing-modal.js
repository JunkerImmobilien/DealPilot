/**
 * DealPilot V63.5 — Pricing-Modal
 *
 * Integriert das angehängte DealPilot-Pakete-Plugin als In-App-Modal.
 * Wird von "Mein Plan" im Sidebar-User-Submenü geöffnet.
 * Stripe-Anbindungs-Hooks vorbereitet (siehe _onPlanSelect / _onCreditsBuy / _onSupportBuy).
 *
 * Plan-Datenstruktur ist mit DealPilotConfig.pricing.plans synchronisiert,
 * aber zusätzlich angereichert für die Plugin-UI (lead, result, ctaText etc.).
 */
(function() {
  'use strict';

  // ═══════════════════════════════════════════════════════════════
  // PLAN-DEFINITION (synchronisiert mit DealPilotConfig.pricing.plans)
  // ═══════════════════════════════════════════════════════════════
  var PLANS = [
    {
      key: 'free', letter: 'F', label: 'Free', tag: '', title: 'Free',
      lead: 'Beeindrucken, nicht arbeiten. Lernen Sie DealPilot kennen, mit voller Score-Logik im Hintergrund, aber Wasserzeichen auf den Exporten.',
      price_monthly: 0, price_yearly: 0,
      features: [   /* landing-preise-2 · dieselben fünf Punkte wie die Karten auf preise.html und der Startseite (config.js PRICING, Migration 146) */
        '1 Objekt',
        '4 Wochen voller Pro-Umfang',
        'danach 1 Bewertung im Monat',
        'Investment-PDF mit Wasserzeichen',
        'Co-Pilot: 10 Fragen am Tag'
      ],
      not_included: null,
      result: 'Sie sehen die volle Tiefe von DealPilot, und entscheiden danach, ob Sie upgraden.',
      ctaText: 'Kostenlos starten',
      /* TR7-trial, v1185: aus sieben Tagen werden vier Wochen, und die
         Testphase traegt jetzt ein eigenes Bewertungspaket. */
      footnote: '4 Wochen voller Pro-Umfang · danach automatisch Free'   /* landing-preise-2 · ohne „keine Kreditkarte“ */
    },
    {
      key: 'starter', letter: 'S', label: 'Starter', tag: '', title: 'Starter',   /* landing-preise-2 · ein Name je Paket */
      lead: 'Fühlt sich vollständig an. Volle PDFs ohne Wasserzeichen, Werbungskosten-Modul, Mietspiegel-Vergleich, für die ersten echten Deals.',
      price_monthly: 19.99, price_yearly: 219,   /* v1246: 1 Freimonat statt 2 */
      features: [   /* landing-preise-2 · dieselben fünf Punkte wie die Karten auf preise.html und der Startseite (config.js PRICING, Migration 146) */
        '5 Objekte',
        '5 Bewertungen im Monat',
        'Investment-PDF ohne Wasserzeichen',
        'Co-Pilot: 20 Fragen am Tag',
        'Claude und ChatGPT ab Investor'
      ],
      not_included: [
        'Investor Deal Score (24 KPIs)',
        'Track-Record',
        'Bankexport',
        'Logo im PDF',
        'Live-Marktzinsen',
        'BMF-Rechner & Export'
      ],
      result: 'Sie liefern professionelle Unterlagen, und sparen sich Excel-Kämpfe.',
      ctaText: 'Starter-Plan starten',
      footnote: ''   /* landing-preise-2 · Ersparnis rechnet _jahrNotiz() aus den Preisen (hier stand falsch 58 € und ~17 %) */
    },
    {
      key: 'investor', letter: 'I', label: 'Investor', tag: '', title: 'Investor',
      lead: 'Der Plan für aktive Investoren. Investor Deal Score mit 24 KPIs, Track-Record-PDF, Bankexport, Live-Marktzinsen und BMF-Rechner, alles, was Sie für ernstgemeinte Investments brauchen.',
      price_monthly: 34.99, price_yearly: 384,  /* v1246: Preisrunde 07.09.2026 */
      best: true,
      features: [   /* landing-preise-2 · dieselben fünf Punkte wie die Karten auf preise.html und der Startseite (config.js PRICING, Migration 146) */
        '25 Objekte',
        '10 Bewertungen im Monat',
        'Investment-PDF mit eigenem Logo und Bankexport',
        'Co-Pilot: 50 Fragen am Tag',
        'Mit Claude und ChatGPT verbinden'
      ],
      not_included: null,
      result: 'Sie investieren wie ein institutioneller Investor, mit allen KPIs, die Banken und Steuerberater erwarten.',
      ctaText: 'Investor-Plan starten',
      footnote: ''
    },
    {
      key: 'pro', letter: 'P', label: 'Pro', tag: '', title: 'Pro',
      lead: 'Für Investoren, Sachverständige und Vermögensverwalter. Unbegrenzte Objekte, Premium-PDF-Layouts, Custom Track-Record Cover und 100 Co-Pilot-Fragen am Tag.',
      price_monthly: 49.99, price_yearly: 549,  /* v1246: Preisrunde 07.09.2026 */
      features: [   /* landing-preise-2 · dieselben fünf Punkte wie die Karten auf preise.html und der Startseite (config.js PRICING, Migration 146) */
        'Unbegrenzt Objekte',
        '15 Bewertungen im Monat, davon 5 Wertermittlungen nach ImmoWertV',
        'Premium-PDF-Layouts und Rohdatenexport',
        'Co-Pilot: 100 Fragen am Tag',
        'Claude und ChatGPT, dazu API-Zugang'
      ],
      not_included: null,
      result: 'Sie skalieren Ihre Analyse-Kapazität, und können DealPilot direkt im Kundengespräch einsetzen.',
      ctaText: 'Pro-Plan starten',
      footnote: ''
    }
  ];

  // ═══════════════════════════════════════════════════════════════
  // STATE
  // ═══════════════════════════════════════════════════════════════
  var STATE = {
    period: 'monthly',     // 'monthly' | 'yearly'
    activeKey: 'investor'  // V63.6: Default IMMER 'investor' beim ersten Öffnen
  };

  // ═══════════════════════════════════════════════════════════════
  // PUBLIC API
  // ═══════════════════════════════════════════════════════════════
  window.openPricingModal = function(opts) {
    // V63.6: Beim Öffnen IMMER auf Investor starten (Bestseller-Highlight),
    // unabhängig vom aktuellen Plan. Der aktuelle Plan ist im UI als "✓ Aktueller Plan"
    // markiert (auf der jeweiligen Plan-Karte), aber initial sichtbar ist Investor.
    STATE.activeKey = 'investor';
    /* v3960 · Intervall beim Öffnen (Landing „Jetzt buchen“ mit intervall=yearly, partner-plan-kauf.js vonDerLanding).
       Ohne Angabe Monatlich: der Umschalter wird monatlich gezeichnet, ein Jahr aus dem letzten Öffnen blieb sonst
       in STATE stehen, waehrend der Knopf „Monatlich“ zeigte. Jaehrlich wird nach dem Aufbau per Klick gesetzt,
       damit Umschalter, Plan-Karten und Partner-Karte denselben Weg nehmen wie beim Klick des Nutzers. */
    STATE.period = (opts && opts.period === 'yearly') ? 'yearly' : 'monthly';
    /* landing-preise-2 · Rabatt im ersten Jahr (js/erstjahr-rabatt.js): nur zeigen, wenn das Backend fuer dieses Konto
       erstjahr_rabatt meldet (noch nie ein Abo). Kommt die Antwort nach dem Zeichnen, werden die Notizen neu gesetzt. */
    STATE.erstjahr = false;
    STATE.erstjahrMonat = false;   /* landing-preise-3 · Investor monatlich 12 Monate 24,99 statt 34,99 */
    try {
      if (window.Sub && typeof Sub.getCurrent === 'function') Sub.getCurrent().then(function (c) {
        STATE.erstjahr = !!(c && c.erstjahr_rabatt === true);
        STATE.erstjahrMonat = !!(c && c.erstjahr_rabatt_monat === true);
        if (STATE.erstjahr || STATE.erstjahrMonat) _updatePpgPrices(STATE.period || 'monthly');
      }).catch(function () {});
    } catch (e) {}
    /* v1674 · Erst den echten Katalog, dann zeichnen.
       Der Preis, der hier steht, muss der sein, der abgebucht wird —
       und der kommt aus `/credits/bewertungen`, nicht aus einer
       Ableitung. Der Abruf ist schnell und einmalig; scheitert er,
       zeichnen wir trotzdem, dann eben mit dem abgeleiteten Wert.

       > Lieber 200 ms warten als einen Preis zeigen, den die Kasse
       > nicht kennt. */
    var P = (window.DealPilotConfig && window.DealPilotConfig.pricing) || {};
    if (typeof P.preiseAusKatalog === 'function') {
      P.preiseAusKatalog()
        .then(function () { KPACKS = _nkListe(); _renderModal(); })
        .catch(function () { _renderModal(); });
    } else {
      _renderModal();
    }
  };
  window.closePricingModal = function() {
    var modal = document.getElementById('pricing-modal');
    if (modal) modal.remove();
  };

  // ═══════════════════════════════════════════════════════════════
  // MODAL-RENDER
  // ═══════════════════════════════════════════════════════════════
  /* v884-flugklassen: Plan-Karten im Landing-Look (geteilte Optik) */
  function _esc(v){return String(v==null?'':v).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  /* v1176 · Deutsche Schreibweise fuer Preise mit Nachkommastellen. Ganze
     Zahlen bleiben ohne Nachkomma — „0 €", nicht „0,00 €". */
  function _pnum(v){var r=Math.round(v*100)/100;
    return (Math.abs(r-Math.round(r))<0.005)?String(Math.round(r)):r.toFixed(2).replace('.',',');}
  function _planCardsHtml(){
    /* v1176 · Aus dem Litertank wird die Zahl der enthaltenen Bewertungen.
       Sie ist die Summe der drei Kontingente — dieselbe Zahl, die auch in
       der Kopfpille steht, damit Preisseite und Werkzeug nicht auseinander
       laufen. */
    var KONT={free:{m:1,e:0,w:0},starter:{m:5,e:0,w:0},
              investor:{m:5,e:5,w:0},pro:{m:5,e:5,w:5}};
    function _kontSumme(k){var q=KONT[k];return q?(q.m+q.e+q.w):0;}
    var _cur=(window.DealPilotConfig&&DealPilotConfig.pricing&&DealPilotConfig.pricing.currentKey)?DealPilotConfig.pricing.currentKey():'';
    return '<div class="ppg">'+PLANS.map(function(p,i){
      var stars=''; for(var z=0;z<=i;z++)stars+='\u2605';
      /* v1176: die Kontingentzeile steht schon als eigene Zeile ueber der
         Liste (tk-ker) — in der Liste waere sie doppelt. Frueher filterte
         derselbe Ausdruck das Wort „Kerosin". */
      /* v2966e · Messkabine 26.10.2026: Investor hat 9 Zeilen - slice(0,8) schnitt die letzte ab, und das war „50 Co-Pilot-Fragen am Tag“ (seit v2955). Die Co-Pilot-Zeile bleibt immer stehen. */
      /* landing-preise-2 · die fünf Punkte stehen in PLANS in der Reihenfolge der Landing, nichts wird mehr gefiltert */
      var feats=(p.features||[]).slice();
      var note=(p.price_yearly>0)?('oder '+_pnum(p.price_yearly)+' \u20ac im Jahr'):(p.footnote||'');
      return '<div class="tk'+(p.best?' best':'')+'" data-plan="'+p.key+'">'+
        '<div class="tk-stub"><div class="tk-stars">'+stars+'</div>'+
          (p.best?'<span class="tk-bs">\u2605 Beliebtestes Paket</span>':'')+
          '<div class="tk-name">'+_esc(p.title||p.label)+'</div></div>'+
        '<div class="tkperf"></div>'+
        '<div class="tk-body">'+
          /* v1176: Preise haben Nachkommastellen (19,99) \u2014 ohne _pnum st\u00fcnde
             \u201e19.99" mit Punkt da. data-m/data-y bleiben maschinenlesbar. */
          '<div class="tk-price" data-m="'+(p.price_monthly||0)+'" data-y="'+(p.price_yearly||0)+'"><b>'+_pnum(p.price_monthly||0)+'</b><span class="cur">\u20ac</span>'+(p.price_monthly>0?'<span class="per">/ Monat</span>':'')+'</div>'+
          '<div class="tk-note">'+_esc(note)+'</div>'+
          /* v1185: Fuer Free steht hier die Testphase statt der einen
             Indikation. Sie ist der Zustand, in dem ein neues Konto
             wirklich startet — die Monatszahl gilt erst ab Woche fuenf.
             GEMESSEN im Browser: die Feature-Liste darunter filtert alles
             mit „/ Monat" heraus (Zeile darueber), die Testphase waere
             sonst nirgends auf der Karte sichtbar. */
          /* landing-preise-2 · die Kontingentzeile (tk-ker) ist jetzt der zweite Punkt der Liste, wie auf der Landing */
          '<ul class="tk-feat">'+feats.map(function(f){return '<li'+(/^Claude und ChatGPT ab/.test(f)?' class="nein"':'')+'>'+_esc(f)+'</li>';}).join('')+'</ul>'+
          (p.key===_cur?'<a class="tk-cta tk-cta-cur" href="#" data-plan="'+p.key+'">\u2713 Dein aktueller Plan</a>':'<a class="tk-cta" href="#" data-plan="'+p.key+'">'+_esc(p.ctaText||((p.title||p.label)+' w\u00e4hlen'))+'</a>')+
          '<div class="tk-rip"><span class="bar"></span><span class="bp-txt">\u2708 Boarding Pass \u00b7 DP-0'+(i+1)+'</span></div>'+
        '</div>'+
      '</div>';
    }).join('')+'</div>';
  }
  function _injectPlanCss(){
    if(document.getElementById('ppg-css'))return;
    var st=document.createElement('style'); st.id='ppg-css';
    var P='#pricing-modal .ppg';
    st.textContent=
      P+'{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin:8px 0 4px;align-items:stretch}'+
      P+' .tk{display:flex;flex-direction:column;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 30px 66px -38px rgba(0,0,0,.8),0 0 0 1px rgba(201,168,76,.28)}'+
      P+' .tk.best{box-shadow:0 42px 92px -38px rgba(201,168,76,.5),0 0 0 1.6px #C9A84C}'+
      P+' .tk-stub{background:linear-gradient(110deg,#E8CC7A,#C9A84C 55%,#b8932f);color:#221a06;padding:14px 20px 12px;position:relative}'+
      P+' .tk-stars{font-size:11px;letter-spacing:3px;color:#221a06;line-height:1;margin-bottom:5px}'+
      P+" .tk-bs{position:absolute;top:13px;right:14px;font-family:'JetBrains Mono',monospace;font-size:8.5px;letter-spacing:.08em;text-transform:uppercase;background:#0a0a0a;color:#E8CC7A;border-radius:20px;padding:3px 9px;font-weight:700}"+
      P+" .tk-tag{font-family:'JetBrains Mono',monospace;font-size:10px;letter-spacing:.09em;text-transform:uppercase;color:#5a4711}"+
      P+" .tk-name{font-family:'Space Grotesk',sans-serif;font-size:23px;font-weight:700;color:#1a1305;margin-top:1px}"+
      P+' .tk-body{background:#fff;padding:16px 20px 20px;display:flex;flex-direction:column;flex:1}'+
      P+' .tk-price{display:flex;align-items:baseline;gap:3px;margin-bottom:2px}'+
      P+" .tk-price b{font-family:'Space Grotesk',sans-serif;font-size:42px;font-weight:700;color:#1a1305;line-height:1}"+
      P+' .tk.best .tk-price b{background:linear-gradient(110deg,#b8932f,#8a6d24);-webkit-background-clip:text;background-clip:text;color:transparent}'+
      P+" .tk-price .cur{font-family:'Space Grotesk',sans-serif;font-size:18px;color:#1a1305}"+
      P+" .tk-price .per{font-family:'JetBrains Mono',monospace;font-size:11px;color:#6b6250;margin-left:3px}"+
      P+" .tk-note{font-family:'JetBrains Mono',monospace;font-size:10px;color:#b8932f;min-height:14px;margin-bottom:14px}"+
      P+" .tk-ker{font-family:'JetBrains Mono',monospace;font-size:10px;letter-spacing:.03em;color:#1a1305;background:rgba(201,168,76,.14);border:1px solid rgba(201,168,76,.34);border-radius:9px;padding:7px 10px;display:flex;align-items:center;gap:7px;margin-bottom:16px}"+
      P+' .tk-ker span{color:#b8932f}'+
      P+' .tk-feat{list-style:none;padding:0;margin:0 0 20px;display:flex;flex-direction:column;gap:9px;flex:1}'+
      P+' .tk-feat li{font-size:13px;line-height:1.4;color:#3a352c;padding-left:22px;position:relative}'+
      P+" .tk-feat li::before{content:'\u2713';position:absolute;left:0;top:0;color:#2f8a58;font-weight:700}"+
      P+" .tk-feat li.nein{color:#9a917e}"+P+" .tk-feat li.nein::before{content:'\u2013';color:#b9b19c}"+   /* landing-preise-2 */
      P+" .tk-price .pm-alt{font-family:'Space Grotesk',sans-serif;font-size:17px;font-weight:600;color:#756e61;text-decoration:none;margin-right:6px;white-space:nowrap}"+   /* landing-preise-3 */
      P+" .tk-price .pm-alt-z{position:relative;display:inline-block}"+P+" .tk-price .pm-alt-z::after{content:'';position:absolute;left:-3px;right:-3px;top:50%;height:3px;margin-top:-1.5px;background:#D8564C;border-radius:2px;transform:rotate(-12deg);pointer-events:none}"+   /* landing-preise-3b · dick rot schräg durchgestrichen, Balken am inneren Span (das del ist hier zeilenbreit) */
      "@media (forced-colors:active){"+P+" .tk-price .pm-alt{text-decoration:line-through}"+P+" .tk-price .pm-alt-z::after{display:none}}"+
      P+" .tk-price .pm-sr{position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}"+
      P+" .tk-price{flex-wrap:wrap}"+P+" .tk-price .pm-alt{flex-basis:100%;margin:0 0 2px}"+   /* landing-preise-3 · im schmalen Fenster der Regelpreis über dem Preis, sonst bricht „/ Monat“ um */
      P+" .tk-note .pm-erst{display:inline-block;font-weight:700;color:#1d6b42;background:rgba(63,165,108,.13);border:1px solid rgba(63,165,108,.38);border-radius:7px;padding:2px 7px;margin-bottom:3px}"+
      P+" .tk-cta{display:block;text-align:center;font-family:'JetBrains Mono',monospace;font-size:12px;letter-spacing:.05em;text-transform:uppercase;text-decoration:none;border-radius:11px;padding:13px 16px;border:1px solid #b8932f;color:#b8932f;cursor:pointer;transition:.16s}"+
      P+' .tk-cta:hover{background:linear-gradient(110deg,#E8CC7A,#C9A84C 55%,#b8932f);color:#221a06;border-color:transparent;font-weight:700}'+
      P+' .tk.best .tk-cta{background:linear-gradient(110deg,#E8CC7A,#C9A84C 55%,#b8932f);color:#221a06;border-color:transparent;font-weight:700}'+
      P+' .tkperf{height:15px;position:relative;background:linear-gradient(110deg,#E8CC7A,#C9A84C 55%,#b8932f)}'+
      P+' .tkperf::before{content:"";position:absolute;left:14px;right:14px;top:50%;transform:translateY(-50%);border-top:2px dotted rgba(10,8,3,.5)}'+
      P+' .tk-rip{position:relative;background:#fff;border-top:2px dashed #d8d2c2;padding:9px 4px 2px;display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:6px}'+
      P+' .tk-rip .bar{flex:1;max-width:56%;height:20px;background:repeating-linear-gradient(90deg,#1a1305 0 2px,transparent 2px 4px,#1a1305 4px 5px,transparent 5px 9px);border-radius:2px;opacity:.8}'+
      P+" .tk-rip .bp-txt{font-family:'JetBrains Mono',monospace;font-size:8.5px;letter-spacing:.16em;text-transform:uppercase;color:#8a7c60;white-space:nowrap}"+
      '@media(max-width:820px){'+P+'{grid-template-columns:1fr 1fr}}'+
      '@media(max-width:520px){'+P+'{grid-template-columns:1fr}}'+
      /* ═══ v1296 · DIESE REGELN HINGEN AM FALSCHEN ANKER ══════════════════
         Hier stand `P + " .pm-einzel…"`, und `P` ist `#pricing-modal .ppg`
         — die Planraster-Flaeche. Der Einzelkauf-Streifen liegt aber in
         `#pricing-modal #pricing-plugin-host.dp-wrap`, NICHT in `.ppg`.

         GEMESSEN am 11.09.2026 mit dem Kaskaden-Walker: auf `.pm-menge`
         trafen ZWEI Regeln, beide Sammelregeln (`*` und `.dp-wrap *`).
         Keine einzige eigene. `.pm-einzel-row` stand auf `display:block`
         und `padding:0` — die Einzelkauf-Liste war seit v1294 nackte
         Divs, und der Mengenwaehler lief auf 1180 px Breite.

         ICH HABE DAS BEI v1294 ALS "FERTIG" GEMELDET. Gemessen hatte ich
         damals, DASS die fuenf Zeilen da sind — nicht, WIE sie aussehen.
         Eine Existenzpruefung ist keine Gestaltpruefung.

         Richtiger Anker ist `#pricing-modal` (dasselbe, was die
         `.bw`-Regeln weiter unten als `M` benutzen — die greifen deshalb).
         Er steht hier als eigene Konstante, damit beim naechsten Mal
         sichtbar ist, dass dieser Block NICHT zum Planraster gehoert. */
      (function () {
        var S = '#pricing-modal';   /* der Streifen, nicht das Planraster */

        /* DER GRUND IST DUNKEL — gemessen rgb(26,24,24), Helligkeit 25.
           Beide Orte, an denen der Waehler laeuft (dieses Modal und die
           Einstellungen), stehen auf Obsidian. `color:inherit` half nicht:
           geerbt kam SCHWARZ an, also schwarze Ziffern auf schwarzem
           Grund. Deshalb jetzt ausdruecklich Creme.
           Gold laeuft ueber `--wl-…`, damit es sich beim Mandanten
           umfaerbt. CREME NICHT: ein `--wl-f4efe6` gibt es nicht, und ein
           Token zu erfinden, das `whitelabel-override.js` nie setzt, waere
           ein toter Anker mit plausiblem Aussehen — dieselbe Sorte wie die
           `#app`-Regel, die v1147 einen Ausrollzyklus gekostet hat. Creme
           ist die Schriftfarbe auf Obsidian und bleibt in jeder Marke. */
        var CREME  = '#F4EFE6';
        var RAHMEN = 'rgba(244,239,230,.24)';

        return '' +
        S+" .pm-einzel{margin-top:18px;padding:16px 18px;border:1px solid var(--wl-c9a84c, rgba(201,168,76,.3));border-radius:14px;background:var(--wl-c9a84c, rgba(201,168,76,.06))}"+
        S+" .pm-einzel-h{font-family:'JetBrains Mono',monospace;font-size:10px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--wl-c9a84c, #C9A84C);margin-bottom:11px}"+
        S+" .pm-einzel-grid{display:flex;flex-direction:column;gap:1px}"+
        S+" .pm-einzel-row{display:flex;align-items:center;gap:12px;padding:9px 0;border-bottom:1px solid "+RAHMEN+"}"+
        S+" .pm-einzel-row:last-child{border-bottom:none}"+
        S+" .pm-einzel-l{flex:1 1 auto;min-width:0;font-size:13px;color:"+CREME+"}"+
        S+" .pm-einzel-p{flex:0 0 auto;font-family:'JetBrains Mono',ui-monospace,monospace;font-size:13px;font-weight:700;white-space:nowrap;text-align:right;min-width:78px;color:var(--wl-c9a84c, #C9A84C)}"+
        S+" .pm-einzel-p small{display:block;font-family:Inter,system-ui,sans-serif;font-size:9.5px;font-weight:400;opacity:.55;color:"+CREME+"}"+
        S+" .pm-einzel-cta{flex:0 0 auto;padding:5px 13px;border-radius:8px;border:1px solid var(--wl-c9a84c, #C9A84C);color:var(--wl-c9a84c, #C9A84C);font-size:11.5px;font-weight:700;text-decoration:none;white-space:nowrap}"+
        S+" .pm-einzel-cta:hover{background:var(--wl-c9a84c, #C9A84C);color:#221c08}"+

        /* Mengenwaehler. Die Ziffer sitzt in JetBrains Mono, damit ein- und
           zweistellige Mengen gleich breit bleiben und die Zeile beim
           Tippen nicht springt. `flex:0 0 auto` ist Pflicht: die Zeile ist
           ein Flex-Behaelter, sonst laeuft der Waehler auf volle Breite. */
        S+" .pm-menge{flex:0 0 auto;display:inline-flex;align-items:center;gap:0;border:1px solid "+RAHMEN+";border-radius:9px;overflow:hidden;background:rgba(255,255,255,.04);color:"+CREME+"}"+
        S+" .pm-menge-b{flex:0 0 auto;width:26px;height:26px;border:0;background:transparent;cursor:pointer;font:600 15px/1 Inter,system-ui,sans-serif;color:var(--wl-c9a84c, #C9A84C);padding:0}"+
        S+" .pm-menge-b:hover:not(:disabled){background:var(--wl-c9a84c, rgba(201,168,76,.20))}"+
        S+" .pm-menge-b:disabled{opacity:.3;cursor:default}"+
        S+" .pm-menge-n{flex:0 0 auto;width:30px;height:26px;border:0;border-left:1px solid "+RAHMEN+";border-right:1px solid "+RAHMEN+";text-align:center;font:700 12px/1 'JetBrains Mono',ui-monospace,monospace;color:"+CREME+";background:transparent;padding:0}"+
        S+" .pm-menge-n:focus{outline:2px solid var(--wl-c9a84c, rgba(201,168,76,.55));outline-offset:-2px}"+
        /* ═══ DER DRITTE GRUND — und der einzige HELLE ════════════════════
           GEMESSEN: `.bw-gate` (die Abriss-Seite des Boarding-Passes) hat
           `background:#fff`. Derselbe Waehler stand dort mit Creme-Schrift
           auf Weiss: Helligkeit 239 auf 255, KONTRAST 16. Lesbar war das
           nicht, sichtbar kaum.

           Das ist innerhalb eines Ausrollzyklus die DRITTE Auspraegung
           derselben Falle — erst dunkel fuer hell gehalten, dann hell fuer
           dunkel, jetzt ein heller Fleck mitten im dunklen Modal. Die
           Lehre steht in FALLEN.md: ein Baustein, der an mehreren Orten
           laeuft, braucht je Ort eine GEMESSENE Grundfarbe. Raten trifft
           irgendwann, aber nie zuverlaessig.

           `--ch` ist hier richtig (dunkle Schrift auf Weiss) — die Regel
           „--ch nie auf Obsidian" gilt fuer den umgekehrten Fall. */
        S+" .bw-gate .pm-menge{align-self:center;background:rgba(27,24,21,.05);border-color:rgba(27,24,21,.22);color:#2A2727}"+
        S+" .bw-gate .pm-menge-n{color:#2A2727;border-left-color:rgba(27,24,21,.18);border-right-color:rgba(27,24,21,.18)}"+
        S+" .bw-gate .pm-menge-b{color:var(--wl-b8932f, #b8932f)}"+
        S+" .bw-price-je{opacity:.75}"+
        '@media(max-width:520px){'+S+' .pm-einzel-row{flex-wrap:wrap}'+S+' .pm-einzel-l{flex:1 1 100%}}';
      })() +
      _kerosinMatrixCss();
    document.head.appendChild(st);
  }
  // ═══════════════════════════════════════════════════════════════
  // v885-plan-landing: Kerosin-Streifen (bw) + Cockpit-Matrix (mx) + CSS
  // ═══════════════════════════════════════════════════════════════
  /* ═══ v1294 · Nachkauf statt Pakete ═════════════════════════════════
     Hier standen die vier Bewertungs-Pakete zu 7,90 / 19,90 / 39,90 /
     69,90 EUR. Seit v1246 sind sie nicht mehr kaufbar: das Backend kennt
     nur noch `dp_nachkauf_*` und `dp_einzeln_*`, die alten Stripe-Preise
     sind stillgelegt.

     GEMESSEN am 11.09.2026 gegen den laufenden Checkout:

         paket_kurz        -> HTTP 400  invalid_pack
         paket_gross       -> HTTP 400  invalid_pack
         nachkauf_starter  -> HTTP 200
         nachkauf_pro      -> HTTP 200
         mpi               -> HTTP 200

     Vier Kaufknoepfe, die nichts kaufen — und zwar an der Stelle, an der
     jemand gerade Geld ausgeben will. Der Kommentar in config.js sagte
     seit v1246 „das ersetzt BEWERTUNGS_PAKETE"; die Ersetzung ist in
     settings.js angekommen, hier und auf der Landing nicht.

     Jetzt zeigt das Modal, was es wirklich gibt: das eigene Kontingent
     noch einmal, fuer ein Viertel des Monatsbeitrags. Die Zahlen kommen
     aus `nachkaufFuer()` — dieselbe Quelle wie in den Einstellungen,
     damit die beiden nicht auseinanderlaufen koennen. */
  /* ═══ v1297 · Drei Bewertungspakete mit NAMEN ═══════════════════════════
     Marcels Befund vom 11.09.2026: „Ich finde das Bewertungen nachkaufen
     nicht schön mit dem 5-5-5. Das ist irgendwie nicht gut. … Vielleicht
     bieten wir einfach dort drei Pakete an, die man kaufen kann, aber nenn
     sie besser."

     Er hat recht, und zwar aus drei Gründen:

     1. `5 · 5 · 5` ist keine Bezeichnung, sondern eine Notation aus der
        Cockpit-Matrix. Dort stehen Spaltenköpfe daneben, hier nicht — die
        Zahlenreihe erklärt sich nur dem, der sie schon kennt.
     2. „Für Pro" als Überschrift beschreibt den KÄUFER, nicht die Ware.
        Wer wissen will, was er bekommt, liest die falsche Zeile.
     3. Die Pakete hingen optisch am eigenen Plan, obwohl der Checkout sie
        NIE am Plan prüft (`_checkoutBewertung` fragt nur „nicht free").
        Jeder zahlende Kunde konnte längst jedes der drei kaufen; nur sah
        es nicht danach aus.

     Die NAMEN kommen aus der eigenen Bildsprache — Kurz-, Mittel- und
     Langstrecke standen schon an den alten Kerosin-Paketen und sind ohne
     Erklärung verständlich: je weiter der Flug, desto mehr ist an Bord.

     PREISE UND INHALTE BLEIBEN UNVERÄNDERT. Sie kommen weiter aus
     `nachkaufFuer()`, also aus derselben Quelle wie die Einstellungen, und
     hängen an denselben drei Stripe-Preisen (`dp_nachkauf_*`). Ein neues
     Paket hieße ein neuer Preis in zwei Stripe-Konten — das ist Marcels
     Entscheidung, nicht meine. Hier ändert sich, wie es heißt und aussieht. */
  var PAKET_NAMEN = {
    starter:  { name: 'Kurzstrecke',   flug: '✈',   claim: 'Ein paar Objekte durchrechnen' },
    investor: { name: 'Mittelstrecke', flug: '✈✈',  claim: 'Der normale Monat' },
    pro:      { name: 'Langstrecke',   flug: '✈✈✈', claim: 'Mit Wertermittlung nach ImmoWertV' }
  };

  /* Der Inhalt als LESBARE Zeilen statt als Zahlenreihe — und mit der
     Menge multipliziert. Marcels zweiter Befund: „Auch wenn man die Menge
     ändert, ändert sich nicht die Anzahl der Bewertungen."

     Das war schlicht falsch angezeigt: `reach` wurde EINMAL gebaut und
     blieb stehen, während Preis und Kaufknopf mitwanderten. Bei Menge 3
     stand „5 Marktpreisindikationen" über einem Preis für 15. */
  function _paketZeilen(kont, menge) {
    menge = Math.max(1, menge || 1);
    var arten = [
      { n: kont.mpi,      ein: 'Marktpreisindikation',        mehr: 'Marktpreisindikationen' },
      { n: kont.mpi_plus, ein: 'erweiterte Indikation',       mehr: 'erweiterte Indikationen' },
      { n: kont.wev,      ein: 'Wertermittlung nach ImmoWertV', mehr: 'Wertermittlungen nach ImmoWertV' }
    ];
    return arten.filter(function (a) { return a.n > 0; }).map(function (a) {
      var z = a.n * menge;
      return { zahl: z, text: (z === 1 ? a.ein : a.mehr) };
    });
  }

  /* ── v1674 · Den echten Katalog einmal holen ──────────────────────
     `nachkaufFuer()` leitet den Paketpreis aus dem Monatsbeitrag ab.
     Seit der Starter-Preis in Stripe auf 4,00 EUR steht, wäre diese
     Ableitung (5,00) falsch — die Anzeige liefe von der Abbuchung weg.

     `preiseAusKatalog()` holt `/credits/bewertungen`, also dieselbe
     Quelle, aus der auch abgebucht wird, und überholt die Ableitung.
     Bis sie da ist, steht der abgeleitete Wert — er kommt aus derselben
     Datei und ist nie leer.

     > Ein kurzer Moment mit der alten Zahl ist besser als ein leeres
     > Feld. Falsch wird sie erst, wenn sie bleibt. */
  function _nkListe() {
    var P = (window.DealPilotConfig && window.DealPilotConfig.pricing) || {};
    if (typeof P.nachkaufFuer !== 'function') return [];
    return ['starter', 'investor', 'pro'].map(function (k) {
      var n = P.nachkaufFuer(k);
      if (!n) return null;
      var b = PAKET_NAMEN[k] || { name: k, flug: '', claim: '' };
      return {
        plan: k,
        name: b.name,
        flug: b.flug,
        claim: b.claim,
        l: n.label,                         /* „5 · 5 · 5" — nur noch klein */
        p: n.preis_eur.toFixed(2).replace('.', ','),
        preis_cent: Math.round(n.preis_eur * 100),
        id: n.key,
        kontingent: n.kontingent,
        menge: n.menge,                     /* Bewertungen im Paket, gesamt */
        best: k === 'investor'
      };
    }).filter(Boolean);
  }

  /* Der eigene Plan zuerst — wer nachkauft, kauft meistens seine Menge
     noch einmal. Das ist jetzt nur noch eine VORAUSWAHL, keine Bindung:
     jedes der drei Pakete ist für jeden kaufbar. */
  function _nkIndex(liste) {
    try {
      var cur = window.DealPilotConfig.pricing.currentKey();
      for (var i = 0; i < liste.length; i++) if (liste[i].plan === cur) return i;
    } catch (e) {}
    for (var j = 0; j < liste.length; j++) if (liste[j].best) return j;
    return 0;
  }

  var KPACKS = _nkListe();
  /* v1297: Die Segmente tragen den NAMEN, nicht die Zahlenreihe. `5 · 5 · 5`
     stand hier als Hauptbeschriftung und war fuer niemanden lesbar, der die
     Cockpit-Matrix nicht auswendig kennt. Die Reihe steht jetzt klein
     darunter — als Kurzform fuer den, der sie kennt, nicht als Titel. */
  function _bwSegsHtml(idx){
    return '<div class="bw-segs">' + KPACKS.map(function(k,i){
      return '<div class="bw-seg'+(i===idx?' on':'')+'" data-i="'+i+'">' +
        '<span class="bw-seg-l">'+k.name+'</span>' +
        '<span class="bw-seg-s">'+k.menge+' Bewertungen · '+k.p+' €</span></div>';
    }).join('') + '</div>';
  }

  /* ═══ v1296 · Der Mengenwähler ══════════════════════════════════════════
     Marcels Vorgabe vom 11.09.2026: „Ich würde gerne was haben, wo der
     Kunde selber auswählen kann, wieviele er nachkaufen möchte."

     Ein Baustein für beide Stellen — die Nachkauf-Karte und jede
     Einzelkauf-Zeile. Er trägt die Menge in `data-menge` am Kaufknopf und
     schreibt den Gesamtpreis fort, damit niemand im Kopf multiplizieren
     muss. Der Server nimmt sie als `menge` entgegen und kappt bei 25;
     dieselbe Grenze steht hier, damit der Knopf nicht mehr verspricht,
     als der Checkout einlöst.

     WARUM KEIN <input type="number">: der Zahlenpfeil sieht in jedem
     Browser anders aus, lässt sich kaum gestalten und nimmt auf dem Handy
     die falsche Tastatur. Zwei Knöpfe und eine Zahl tun dasselbe und sehen
     überall gleich aus. Eingetippt wird trotzdem — das Feld ist `inputmode
     numeric`, nur ohne die Pfeile. */
  var MENGE_MAX = 25;

  function _mengeHtml(id, preisCent) {
    return '<div class="pm-menge" data-mid="' + id + '" data-cent="' + preisCent + '">' +
      '<button type="button" class="pm-menge-b" data-d="-1" aria-label="Weniger">−</button>' +
      '<input class="pm-menge-n" value="1" inputmode="numeric" aria-label="Anzahl">' +
      '<button type="button" class="pm-menge-b" data-d="1" aria-label="Mehr">+</button>' +
    '</div>';
  }

  /* Eine Änderung: Zahl begrenzen, Knopf beschriften, Preis nachziehen.
     `wurzel` ist der Behälter, in dem Wähler, Preisfeld und Kaufknopf
     zusammen liegen — so bleibt der Baustein mehrfach verwendbar, ohne
     dass die Stellen voneinander wissen. */
  function _mengeSetzen(wurzel, n) {
    var w = wurzel.querySelector('.pm-menge');
    if (!w) return;
    n = Math.min(MENGE_MAX, Math.max(1, parseInt(n, 10) || 1));
    var feld = w.querySelector('.pm-menge-n');
    if (feld) feld.value = String(n);
    w.querySelectorAll('.pm-menge-b').forEach(function (b) {
      var d = parseInt(b.dataset.d, 10);
      b.disabled = (d < 0 && n <= 1) || (d > 0 && n >= MENGE_MAX);
    });
    var cent = parseInt(w.dataset.cent, 10) || 0;
    var summe = wurzel.querySelector('[data-summe]');
    if (summe) summe.textContent = ((cent * n) / 100).toFixed(2).replace('.', ',') + ' €';
    var cta = wurzel.querySelector('[data-pack-id]');
    if (cta) cta.dataset.menge = String(n);

    /* ═══ v1297 · DER INHALT MUSS MITZAEHLEN ═══════════════════════════
       Marcels Befund: „Auch wenn man die Menge ändert, ändert sich nicht
       die Anzahl der Bewertungen."

       Genau so war es. Preis und Kaufknopf wanderten mit, die Liste
       darueber stand still — bei Menge 3 also „5 Marktpreisindikationen"
       ueber einem Preis fuer 15. Der Kunde musste glauben, dass das
       Dreifache ankommt, obwohl die Karte etwas anderes behauptete.

       Dieselbe Sorte wie eine Waehrungsangabe, die nach der Umstellung
       stehenblieb: nicht falsch gerechnet, sondern falsch GESAGT. */
    var inhalt = wurzel.querySelector('[data-inhalt]');
    if (inhalt) {
      var plan = (wurzel.dataset && wurzel.dataset.plan) ||
                 (wurzel.closest && wurzel.closest('[data-plan]') ? wurzel.closest('[data-plan]').dataset.plan : null);
      var k = null;
      for (var i = 0; i < KPACKS.length; i++) if (KPACKS[i].plan === plan) k = KPACKS[i];
      if (k) {
        /* ZWEI DARSTELLUNGEN, EINE QUELLE. Im Preis-Modal stehen die
           Inhalte als Zeilen mit grosser Zahl vorn; in den Einstellungen
           ist dafuer kein Platz, dort reicht eine Aufzaehlung. Welche
           gebraucht wird, sagt der Behaelter selbst — `.bw` ist der
           Boarding-Pass. So bleibt die RECHNUNG (`_paketZeilen`) einmal
           im Code, und nur die Schreibweise unterscheidet sich. */
        inhalt.innerHTML = wurzel.closest && wurzel.closest('.bw')
          ? _inhaltHtml(k, n)
          : _paketZeilen(k.kontingent, n).map(function (z) {
              return z.zahl + ' ' + z.text;
            }).join(' · ');
      }
    }
  }

  /* EIN Zuhörer am Dokument statt einer je Knopf: die Karten werden neu
     gezeichnet, sobald jemand das Segment wechselt, und ein Zuhörer an
     einem Knopf, den es nicht mehr gibt, tut nichts mehr. */
  function _mengeBinden() {
    if (window.__pmMengeGebunden) return;
    window.__pmMengeGebunden = true;
    document.addEventListener('click', function (ev) {
      var b = ev.target.closest && ev.target.closest('.pm-menge-b');
      if (!b) return;
      ev.preventDefault();
      var w = b.closest('.pm-menge');
      var wurzel = b.closest('.pm-menge-wrap') || b.closest('.bw') || b.closest('.pm-einzel-row');
      if (!w || !wurzel) return;
      var jetzt = parseInt(w.querySelector('.pm-menge-n').value, 10) || 1;
      _mengeSetzen(wurzel, jetzt + parseInt(b.dataset.d, 10));
    });
    document.addEventListener('input', function (ev) {
      var f = ev.target;
      if (!f.classList || !f.classList.contains('pm-menge-n')) return;
      var wurzel = f.closest('.pm-menge-wrap') || f.closest('.bw') || f.closest('.pm-einzel-row');
      if (wurzel) _mengeSetzen(wurzel, f.value);
    });
  }

  /* Der Waehler wird an ZWEI Stellen gebraucht: hier im Preis-Modal und in
     den Einstellungen unter „Plan wechseln". Deshalb liegt er EINMAL hier
     und wird exportiert — zwei Kopien laufen sonst auseinander, so wie es
     die Nachkauf-Zahlen schon einmal getan haben (v1294).

     `settings.js` laedt VOR dieser Datei (index.html:3360/3361). Das ist
     unkritisch, weil beide erst beim Klick bzw. beim Oeffnen des Reiters
     laufen — dann steht der Export. Einen Rueckfall hat settings.js
     trotzdem, damit eine alte ausgelieferte Fassung nicht auf einen
     Knopf ohne Menge fuehrt. */
  window.DealPilotMenge = {
    html:   _mengeHtml,
    setzen: _mengeSetzen,
    binden: _mengeBinden,
    MAX:    MENGE_MAX,
    /* v1297: Namen und Inhalte gehoeren dazu — die Einstellungen zeichnen
       dieselbe Karte und muessen sie genauso nennen. Zwei Listen mit
       Paketnamen wuerden auseinanderlaufen, sobald einer umbenannt wird. */
    paket:  function (planKey) { return PAKET_NAMEN[planKey] || { name: planKey, flug: '', claim: '' }; },
    zeilen: _paketZeilen
  };
  /* Der Inhalt als Zeilen — `data-inhalt` markiert den Behaelter, damit der
     Mengenwaehler ihn beim Zaehlen wiederfindet. Die Zahl steht VORNE und
     gross: sie ist die Antwort auf „was bekomme ich dafuer". */
  function _inhaltHtml(k, menge) {
    return _paketZeilen(k.kontingent, menge).map(function (z) {
      return '<div class="bw-inh"><b>' + z.zahl + '</b><span>' + z.text + '</span></div>';
    }).join('');
  }

  function _bwPassHtml(idx){
    var k = KPACKS[idx];
    if (!k) return '';
    return '<div class="bw'+(k.best?' best':'')+'" id="pm-bw" data-plan="'+k.plan+'">' +
      (k.best?'<span class="bw-pop">Beliebt</span>':'') +
      /* Der Abriss traegt jetzt den NAMEN, nicht den Kaeufer. Der Preis
         steht rechts am Kaufknopf, wo entschieden wird — zweimal derselbe
         Betrag an zwei Stellen war schon vorher unruhig, und mit der Menge
         waeren es zwei Betraege gewesen, die auseinanderlaufen. */
      '<div class="bw-stub">' +
        '<div class="bw-flug">'+k.flug+'</div>' +
        '<div class="bw-name">'+k.name+'</div>' +
        '<div class="bw-ll">Bewertungspaket</div>' +
      '</div>' +
      '<div class="bw-perf"></div>' +
      '<div class="bw-body">' +
        '<div class="bw-col bw-col-inh"><span class="bw-k">Du bekommst</span>' +
          '<div class="bw-inhalte" data-inhalt>' + _inhaltHtml(k, 1) + '</div></div>' +
        '<div class="bw-col"><span class="bw-k">Wofür</span><span class="bw-v">'+k.claim+'</span></div>' +
        '<div class="bw-col"><span class="bw-k">Verfall</span><span class="bw-v"><span class="dp">nie</span> · kein Abo</span></div>' +
      '</div>' +
      '<div class="bw-gate">' +
        '<div class="bw-price"><span data-summe>'+k.p+' €</span>' +
          '<small>einmalig · <span class="bw-price-je">'+k.p+' € je Paket</span></small></div>' +
        _mengeHtml('nk-'+k.plan, Math.round(k.preis_cent)) +
        '<a class="bw-cta" href="#" data-pack-id="'+k.id+'" data-menge="1" onclick="window._buyCreditPackDirect(this); return false;">Paket kaufen</a>' +
      '</div>' +
    '</div>';
  }

  /* Der Einzelkauf: genau die eine, die gerade fehlt. Er funktioniert seit
     v1183, wurde aber nirgends angeboten — in settings.js hing er hinter
     einer Bedingung auf die leere Paketliste. */
  function _einzelHtml() {
    var P = (window.DealPilotConfig && window.DealPilotConfig.pricing) || {};
    var e = P.einzelkauf || [];
    if (!e.length) return '';
    return '<div class="pm-einzel">' +
      '<div class="pm-einzel-h">Oder einzeln, genau die eine, die gerade fehlt</div>' +
      '<div class="pm-einzel-grid">' +
      e.map(function (x) {
        /* v1296: auch hier die Menge. Wer fünf Marktpreisindikationen
           braucht, soll nicht fünfmal durch den Checkout. Der Preis rechts
           ist der GESAMTPREIS und wandert mit; der Einzelpreis steht klein
           darunter, sonst weiß bei Menge 5 niemand mehr, was eine kostet. */
        var cent = Math.round(x.price_eur * 100);
        return '<div class="pm-einzel-row">' +
          '<span class="pm-einzel-l">' + x.label + '</span>' +
          _mengeHtml('ez-' + x.key, cent) +
          '<span class="pm-einzel-p"><b data-summe>' + x.price_eur.toFixed(2).replace('.', ',') + ' €</b>' +
            '<small>' + x.price_eur.toFixed(2).replace('.', ',') + ' € je Stück</small></span>' +
          '<a class="pm-einzel-cta" href="#" data-pack-id="' + x.key + '" data-menge="1" ' +
            'onclick="window._buyCreditPackDirect(this); return false;">Kaufen</a>' +
        '</div>';
      }).join('') +
      '</div></div>';
  }

  function _kerosinStripHtml(){
    if (!KPACKS.length) KPACKS = _nkListe();
    if (!KPACKS.length) return '';
    var i = _nkIndex(KPACKS);
    return '<div id="pm-kerosin-strip">' + _bwSegsHtml(i) + _bwPassHtml(i) + _einzelHtml() + '</div>';
  }
  function _wireKerosinStrip(){
    var wrap = document.getElementById('pm-kerosin-strip');
    if (!wrap) return;
    _mengeBinden();          /* v1296 — einmal je Sitzung, am Dokument */
    function bind(){
      Array.prototype.forEach.call(wrap.querySelectorAll('.bw-seg'), function(seg){
        seg.addEventListener('click', function(){
          var i = +seg.getAttribute('data-i');
          /* v1296 — GEMESSEN beim Einbau des Mengenwaehlers: hier stand
             `_bwSegsHtml(i) + _bwPassHtml(i)` OHNE `_einzelHtml()`. Ein
             Klick auf ein anderes Segment loeschte damit den kompletten
             Einzelkauf-Block aus dem Modal, und er kam erst beim naechsten
             Oeffnen wieder.

             Seit v1294 drin, beim Nachmessen nicht gesehen, weil ich das
             Segment nie gewechselt habe — dasselbe Muster wie beim
             Markt-Angebot (Sprachweg geprueft, Klickweg nicht). Wer eine
             Ansicht an ZWEI Stellen zusammensetzt, muss beide gleich
             halten. */
          wrap.innerHTML = _bwSegsHtml(i) + _bwPassHtml(i) + _einzelHtml();
          bind();
        });
      });
    }
    bind();
  }
  function _mxCell(v){
    if (v === '\u2713') return '<span class="mxck">\u2713</span>';
    if (v === '\u2013') return '<span class="mxds">\u2013</span>';
    if (v === '\u221e') return '<span class="mxinf">\u221e</span>';
    if (v.indexOf('\u2713 ') === 0) return '<span class="mxck">\u2713</span> <span class="mxlbl">'+v.slice(2)+'</span>';
    return '<span class="mxlbl">'+v+'</span>';
  }
  function _cockpitMatrixHtml(){
    var R = [
      /* v1185 · Steht ganz oben, weil es der Zustand ist, in dem jedes
         neue Konto startet. Ohne diese Zeile las sich die Free-Spalte so,
         als bekaeme man vom ersten Tag an eine Indikation im Monat. */
      ['Die ersten 4 Wochen','✓ Pro · 5 · 3 · 1 Bewertungen','–','–','–'],
      ['Objekte','1','5','25','\u221e'],
      /* v1176 \u00b7 Aus einer Kerosin-Zeile werden vier Kontingent-Zeilen. */
      ['Marktpreisindikation / Monat','1','5','5','5'],
      ['Erweiterte Marktpreisindikation / Monat','\u2013','\u2013','5','5'],
      ['Wertermittlung nach ImmoWertV / Monat','\u2013','\u2013','\u2013','5'],
      /* landing-preise-2 · „Nicht genutzte Abrufe bleiben erhalten“ ist raus: das Monatskontingent verfaellt (config.js v1296) */
      ['Bewertungen nachkaufen','\u2013','\u2713','\u2713','\u2713'],
      ['DealPilot Score (5 Faktoren)','\u2713','\u2713','\u2713','\u2713'],
      ['Investor Deal Score (24 KPIs)','Demo','\u2013','\u2713','\u2713'],
      ['Boarding (Schnellpr\u00fcfung)','\u2713','\u2713','\u2713','\u2713'],
      ['Co-Pilot (KI-Fragen am Tag, Sprache: je 2 Min. eine)','10','20','50','100'],
      ['Pilot-Analyse (KI)','vereinfacht','vereinfacht','Vollversion','Vollversion'],
      ['Pilot-Lagebewertung (KI)','\u2013','\u2713','\u2713','\u2713'],
      ['DealPilot Marktreport','\u2013','\u2713','\u2713','\u2713'],
      ['Deal-Aktion (Anfragen / Gutachten)','\u2713','\u2713','\u2713','\u2713'],
      ['RND-Einsch\u00e4tzung &amp; Gutachten-Anfrage','nur Anfrage','nur Anfrage','\u2713','\u2713'],
      ['Marktdatenfelder','gesperrt*','gesperrt*','\u2713','\u2713'],
      ['Live-Marktzinsen','\u2013','\u2013','\u2713','\u2713'],
      ['Mietspiegel-Vergleich','\u2013','manuell','automatisch','automatisch'],
      ['Marktdaten-Schnittstellen (Marktwert-Abrufe)','Demo','zubuchbar','zubuchbar','zubuchbar'],
      ['BMF-Rechner &amp; Export','\u2013','\u2013','\u2713','\u2713 Advanced'],
      ['Finanzierung','alle Modelle als Demo','Hauptdarlehen','Haupt- + Zusatz + KfW + BSV','wie Investor'],
      ['AfA-Methoden','Demo','linear + \u00a7 7b','linear + degressiv + \u00a7 7b','wie Investor'],
      ['Werbungskosten-Modul','Demo','\u2713','\u2713','\u2713'],
      ['Investment-PDF','Wasserzeichen','\u2713','\u2713','\u2713'],
      ['Werbungskosten-PDF','\u2013','\u2013','\u2713','\u2713'],
      ['Steuer-Mappe \u00fcber alle Objekte','\u2013','\u2013','\u2013','\u2713'],
      ['Track-Record-PDF','Wasserzeichen','\u2013','\u2713','\u2713'],
      ['Eigenes Logo &amp; Footer im PDF','\u2013','\u2013','\u2713','\u2713'],
      ['Bankexport (PDF / Excel)','\u2013','\u2013','\u2713','\u2713'],
      ['Rohdatenexport (CSV / XLSX)','\u2013','\u2013','\u2013','\u2713'],
      ['JSON-Objektsicherung','\u2013','\u2013','\u2013','\u2713'],
      ['Expos\u00e9-Import','\u2713','\u2713','\u2713','\u2713'],
      ['Marktbericht-Import','\u2713','\u2713','\u2713','\u2713'],
      ['Excel-Import','\u2013','\u2713','\u2713','\u2713'],
      ['ViVi-Anbindung (Objektverwaltung)','\u2013','\u2013','\u2713','\u2713'],
      ['Mit Claude und ChatGPT verbinden','\u2013','\u2013','\u2713','\u2713'],   /* landing-preise-2 · wie Landing (Migration 146, ab Investor) */
      ['API-Zugang','\u2013','\u2013','\u2013','\u2713']
    ];
    var h = '<div class="mx-wrap"><table class="mx"><thead><tr>' +
      '<th class="ft">Funktion</th><th>Free</th><th>Starter</th>' +
      '<th class="best"><span class="bstar">\u2605</span>Investor</th><th>Pro</th></tr></thead><tbody>';
    R.forEach(function(r){
      h += '<tr><td class="ft">'+r[0]+'</td>' +
        '<td>'+_mxCell(r[1])+'</td>' +
        '<td>'+_mxCell(r[2])+'</td>' +
        '<td class="best">'+_mxCell(r[3])+'</td>' +
        '<td>'+_mxCell(r[4])+'</td></tr>';
    });
    return h + '</tbody></table></div>';
  }
  function _kerosinMatrixCss(){
    var M = '#pricing-modal ';
    return (
      M+'.dp-ac{background:linear-gradient(110deg,#E8CC7A,#C9A84C 55%,#b8932f);-webkit-background-clip:text;background-clip:text;color:transparent}' +
      M+'.ppg .tk-cta-cur{border-color:rgba(201,168,76,.4);color:#8a7c60;background:#f7f2e6;pointer-events:none;font-weight:600}' +
      /* bw-Streifen */
      M+'.bw-segs{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;max-width:720px;margin:8px auto 20px}' +
      M+'.bw-seg{display:flex;flex-direction:column;gap:2px;align-items:center;font-family:\'JetBrains Mono\',monospace;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);border-radius:12px;padding:12px 8px;cursor:pointer;transition:.15s;color:rgba(255,255,255,.6)}' +
      /* v1297: Der Name traegt die Zeile, die Zahlen stehen klein darunter.
         Die Schriftgroesse faellt von 19 auf 16 px — „Mittelstrecke" ist
         laenger als „5 · 5 · 0" und bricht sonst im Segment um. */
      M+'.bw-seg .bw-seg-l{font-family:\'Space Grotesk\',sans-serif;font-size:16px;font-weight:700;color:#fff;line-height:1.2}' +
      M+'.bw-seg .bw-seg-s{display:block;font-family:\'JetBrains Mono\',ui-monospace,monospace;font-size:9.5px;letter-spacing:.02em;color:rgba(255,255,255,.62);margin-top:3px}' +
      M+'.bw-seg .bw-seg-p{font-size:11px}' +
      M+'.bw-seg.on{background:linear-gradient(110deg,#E8CC7A,#C9A84C 55%,#b8932f);border-color:transparent}' +
      M+'.bw-seg.on .bw-seg-l,'+M+'.bw-seg.on .bw-seg-p{color:#221a06}' +
      M+'.bw-seg.on .bw-seg-s{color:rgba(34,26,6,.72)}' +
      M+'.bw{width:100%;margin:0;position:relative;display:grid;grid-template-columns:220px 22px 1fr 230px;align-items:stretch;background:#fff;border-radius:18px;overflow:hidden;box-shadow:0 40px 90px -40px rgba(0,0,0,.8),0 0 0 1px rgba(201,168,76,.35)}' +
      M+'.bw.best{box-shadow:0 44px 100px -40px rgba(201,168,76,.5),0 0 0 1.5px #C9A84C}' +
      M+'.bw-pop{position:absolute;top:12px;right:18px;font-family:\'JetBrains Mono\',monospace;font-size:9px;letter-spacing:.09em;text-transform:uppercase;color:#221a06;background:linear-gradient(110deg,#E8CC7A,#C9A84C 55%,#b8932f);border-radius:20px;padding:3px 11px;font-weight:700;z-index:3}' +
      M+'.bw-stub{background:linear-gradient(110deg,#E8CC7A,#C9A84C 55%,#b8932f);color:#221a06;padding:26px 20px;text-align:center;display:flex;flex-direction:column;justify-content:center}' +
      M+'.bw-class{font-family:\'JetBrains Mono\',monospace;font-size:9.5px;letter-spacing:.05em;text-transform:uppercase;font-weight:700;opacity:.88}' +
      M+'.bw-l{font-family:\'Space Grotesk\',sans-serif;font-size:50px;font-weight:700;line-height:1;margin-top:3px}' +
      M+'.bw-ll{font-family:\'JetBrains Mono\',monospace;font-size:9px;font-weight:600}' +
      /* v1297 · Der Abriss traegt den Paketnamen. Grund ist der Gold-Verlauf
         aus `.bw-stub`, die Schrift dort ist #221a06 — GEMESSEN, nicht
         angenommen: derselbe dunkle Ton, den `.bw-class` und `.bw-ll`
         daneben schon benutzen, damit der Abriss einheitlich bleibt.
         Die Namen sind laenger als eine Zahl, deshalb 27 px statt 50 und
         ein weicher Umbruch statt `white-space:nowrap`. */
      M+'.bw-flug{font-size:15px;letter-spacing:.16em;opacity:.72;margin-bottom:6px}' +
      M+'.bw-name{font-family:\'Space Grotesk\',sans-serif;font-size:27px;font-weight:700;line-height:1.08;margin-bottom:5px}' +
      /* Die Inhaltszeilen: Zahl vorn und gross, Text dahinter. Sie sind die
         Antwort auf „was bekomme ich", und sie ZAEHLEN MIT der Menge. */
      M+'.bw-inhalte{display:flex;flex-direction:column;gap:5px}' +
      M+'.bw-inh{display:flex;align-items:baseline;gap:7px;line-height:1.25}' +
      M+'.bw-inh b{font-family:\'Space Grotesk\',sans-serif;font-size:17px;font-weight:700;color:#1a1305;min-width:24px;text-align:right}' +
      M+'.bw-inh span{font-size:12px;color:#463f32}' +
            M+'.bw-perf{background-image:radial-gradient(circle,#0d0c0a 3.5px,transparent 3.8px);background-size:20px 14px;background-position:center;background-repeat:repeat-y}' +
      /* v1297: DREI Spalten statt vier. „Preis" und „Einsatz" sind raus —
         der Preis steht rechts am Kaufknopf (zweimal derselbe Betrag war
         schon vorher unruhig und waere mit der Menge auseinandergelaufen),
         und „Dein Kontingent noch einmal" stimmt nicht mehr, seit jedes
         Paket fuer jeden kaufbar ist. Die Inhaltsspalte bekommt mehr
         Breite, weil dort jetzt drei Zeilen stehen statt einer.
         `grid-template-columns` MUSS mitgezogen werden: bei `repeat(4,1fr)`
         und drei Kindern bliebe rechts eine leere Spalte stehen. */
      M+'.bw-body{background:#fff;display:grid;grid-template-columns:1.45fr 1fr 1fr;gap:0}' +
      M+'.bw-col{padding:22px;border-right:1px solid rgba(27,24,21,.08);display:flex;flex-direction:column;justify-content:center}' +
      M+'.bw-col:last-child{border-right:0}' +
      M+'.bw-k{display:block;font-family:\'JetBrains Mono\',monospace;font-size:9px;letter-spacing:.06em;text-transform:uppercase;color:#6b6250;margin-bottom:5px}' +
      M+'.bw-v{font-size:13px;color:#1a1305;font-weight:500;line-height:1.35}' +
      M+'.bw-v .dp{color:#b8932f;font-weight:600}' +
      M+'.bw-gate{background:#fff;padding:22px 20px;text-align:center;border-left:1px dashed rgba(27,24,21,.22);display:flex;flex-direction:column;justify-content:center;gap:12px}' +
      M+'.bw-price{font-family:\'Space Grotesk\',sans-serif;font-size:34px;font-weight:700;color:#1a1305}' +
      M+'.bw-price small{font-family:\'JetBrains Mono\',monospace;font-size:10px;color:#6b6250;display:block;font-weight:400;margin-top:2px}' +
      M+'.bw-cta{font-family:\'JetBrains Mono\',monospace;font-size:12px;letter-spacing:.05em;text-transform:uppercase;text-decoration:none;border-radius:11px;padding:12px 16px;background:linear-gradient(110deg,#E8CC7A,#C9A84C 55%,#b8932f);color:#221a06;font-weight:700;cursor:pointer}' +
      /* mx-Matrix */
      M+'.mx-wrap{overflow-x:auto;border-radius:16px;background:#fff;box-shadow:0 30px 66px -40px rgba(0,0,0,.8),0 0 0 1px rgba(201,168,76,.3)}' +
      M+'.mx{width:100%;border-collapse:collapse;min-width:720px;font-size:13px}' +
      M+'.mx thead th{position:sticky;top:0;background:linear-gradient(110deg,#E8CC7A,#C9A84C 55%,#b8932f);color:#221a06;font-family:\'JetBrains Mono\',monospace;font-size:11px;letter-spacing:.04em;text-transform:uppercase;font-weight:700;padding:15px 14px;text-align:center}' +
      M+'.mx thead th.ft{text-align:left;background:#efe6cf;color:#5a4711}' +
      M+'.mx thead th.best .bstar{margin-right:5px}' +
      M+'.mx td{padding:12px 14px;text-align:center;border-bottom:1px solid rgba(27,24,21,.07);color:#1a1305;background:#fff;vertical-align:middle}' +
      M+'.mx td.ft{text-align:left;font-weight:500}' +
      M+'.mx td.best{background:rgba(201,168,76,.1)}' +
      M+'.mx tbody tr:hover td{background:#faf6ea}' +
      M+'.mx tbody tr:hover td.best{background:rgba(201,168,76,.16)}' +
      M+'.mx tbody tr:last-child td{border-bottom:0}' +
      M+'.mxck{color:#2f8a58;font-weight:700}' +
      M+'.mxds{color:rgba(27,24,21,.28)}' +
      M+'.mxinf{font-family:\'Space Grotesk\',sans-serif;font-weight:700;font-size:18px;color:#1a1305}' +
      M+'.mxlbl{font-family:\'JetBrains Mono\',monospace;font-size:10px;color:#6b5410;font-weight:600;background:rgba(201,168,76,.16);border:1px solid rgba(201,168,76,.32);border-radius:6px;padding:3px 8px;display:inline-block;line-height:1.35}' +
      M+'.mx-foot{font-family:\'JetBrains Mono\',monospace;font-size:10px;color:rgba(255,255,255,.55);margin-top:12px;text-align:center}' +
      '@media(max-width:900px){'+M+'.bw{grid-template-columns:150px 16px 1fr}'+M+'.bw-gate{grid-column:1/-1;border-left:0;border-top:1px dashed rgba(27,24,21,.22);flex-direction:row;justify-content:space-between}'+M+'.bw-body{grid-template-columns:1fr}'+M+'.bw-col{border-right:0;border-bottom:1px solid rgba(27,24,21,.08)}'+M+'.bw-col:last-child{border-bottom:0}}' +
      '@media(max-width:520px){'+M+'.bw-segs{grid-template-columns:1fr 1fr}}'
    );
  }

  function _updatePpgPrices(period){
    var host=document.getElementById('pricing-plugin-host'); if(!host)return;
    try{ if(window.DpPartnerPlan) DpPartnerPlan.periode(period); }catch(e){}   /* v3610 */
    Array.prototype.forEach.call(host.querySelectorAll('.ppg .tk-price'),function(pr){
      var m=pr.getAttribute('data-m'),y=pr.getAttribute('data-y');
      var b=pr.querySelector('b'),per=pr.querySelector('.per');
      /* v1176b: derselbe Formatierer wie beim Aufbau. Diese Funktion laeuft
         direkt nach _mountPlanCards und ueberschrieb die formatierte Zahl
         mit dem rohen Attributwert — „19.99" statt „19,99". */
      if(period==='yearly'&&y&&(+y)>0){ if(b)b.textContent=_pnum(+y); if(per)per.textContent='/ Jahr'; }
      else { if(b)b.textContent=_pnum(+m); if(per)per.textContent=((+m)>0?'/ Monat':''); }
      /* landing-preise-3 · Investor monatlich, Neukunde (erstjahr_rabatt_monat): Regelpreis echt durchgestrichen, groß der
         Preis der ersten 12 Monate, Notiz „in den ersten 12 Monaten, danach …“. Zahlen nur aus DpErstjahr.MONAT. */
      var _alt=pr.querySelector('.pm-alt'); if(_alt)_alt.parentNode.removeChild(_alt);
      var _tk=pr.closest('.tk'), _M=window.DpErstjahr&&window.DpErstjahr.MONAT;
      if(period!=='yearly'&&_M&&STATE.erstjahrMonat===true&&_tk&&_tk.getAttribute('data-plan')===_M.PLAN&&Math.abs((+m)-_M.MONATSPREIS)<0.005&&b){
        var _d=document.createElement('del'); _d.className='pm-alt';
        _d.innerHTML='<span class="pm-sr">regul\u00e4r </span><span class="pm-alt-z">'+_pnum(_M.MONATSPREIS)+' \u20ac</span>';
        pr.insertBefore(_d,b); b.textContent=_pnum(_M.ERSTER_PREIS);
        var _n=_tk.querySelector('.tk-note'); if(_n){ _n.innerHTML='<span class="pm-erst">'+_esc(_M.notiz())+'</span>'; }
        return;
      }
      /* landing-preise-2 · Notiz unter dem Preis wie auf der Landing (preise-seite.js): monatlich „oder X € im Jahr“,
         jährlich „entspricht X € im Monat“ und die echte Ersparnis, bei Investor jährlich der Rabatt im ersten Jahr,
         aber nur, wenn das Backend für dieses Konto erstjahr_rabatt meldet (Neukunde, GET /subscription). */
      var tk=pr.closest('.tk'), note=tk&&tk.querySelector('.tk-note'); if(!note||!((+m)>0)||!((+y)>0))return;
      if(period!=='yearly'){ note.textContent='oder '+_pnum(+y)+' \u20ac im Jahr'; return; }
      var E=window.DpErstjahr;
      if(E&&STATE.erstjahr===true&&tk.getAttribute('data-plan')===E.PLAN&&Math.abs((+y)-E.JAHRESPREIS)<0.005){
        note.innerHTML='<span class="pm-erst">'+_esc(E.text())+'</span>'; return;
      }
      var spar=Math.round(((+m)*12-(+y))*100)/100;
      note.textContent='entspricht '+_pnum(Math.round((+y)/12*100)/100)+' \u20ac im Monat'+(spar>0?' \u00b7 du sparst '+_pnum(spar)+' \u20ac':'');
    });
  }
  function _mountPlanCards(){
    var host=document.getElementById('pricing-plugin-host'); if(!host)return;
    var tl=host.querySelector('.dp-timeline'); if(tl){var tc=tl.closest('.dp-container'); if(tc)tc.style.display='none';}
    var card=host.querySelector('.dp-card'); var target=card?card.closest('.dp-container'):null; if(!target)return;
    target.innerHTML=_planCardsHtml();
    /* v3610 · Partner-Plan als eigene Karte unter den vier Plaenen (partner-plan-kauf.js) */
    try{ if(window.DpPartnerPlan) DpPartnerPlan.einhaengen(target,(typeof STATE!=='undefined'&&STATE.period)||'monthly'); }catch(e){}
    Array.prototype.forEach.call(host.querySelectorAll('.ppg .tk-cta'),function(a){
      a.addEventListener('click',function(e){e.preventDefault();_onPlanSelect(a.getAttribute('data-plan'),(typeof STATE!=='undefined'&&STATE.period)||'monthly');});
    });
    Array.prototype.forEach.call(host.querySelectorAll('.dp-toggle-btn'),function(bt){
      bt.addEventListener('click',function(){_updatePpgPrices(bt.getAttribute('data-period')||'monthly');});
    });
    _updatePpgPrices((typeof STATE!=='undefined'&&STATE.period)||'monthly');
  }

  function _renderModal() {
    // Wenn schon offen, nicht doppelt rendern
    if (document.getElementById('pricing-modal')) return;

    var modal = document.createElement('div');
    modal.id = 'pricing-modal';
    modal.className = 'pricing-modal-overlay';
    modal.innerHTML =
      '<div class="pricing-modal-shell">' +
        '<button class="pricing-modal-close" type="button" onclick="closePricingModal()" aria-label="Schließen">' +
          '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>' +
        '</button>' +
        '<div class="dp-wrap" id="pricing-plugin-host">' + _pluginHtml() + '</div>' +
      '</div>';
    document.body.appendChild(modal);

    // Klick aufs Overlay (nicht aufs Shell) → schließen
    modal.addEventListener('click', function(e) {
      if (e.target === modal) window.closePricingModal();
    });

    // Plugin-JS initialisieren (nach kurzem Delay damit DOM ready ist)
    setTimeout(function() {
      _injectPlanCss(); /* v884-flugklassen */
      _initToggle();
      _bindCtaHandlers();
      _mountPlanCards();
      _wireKerosinStrip();
    }, 30);
    if (STATE.period === 'yearly') setTimeout(function () {   /* v3960 · eigener Takt nach der Kette */
      var yb = document.querySelector('#pricing-plugin-host .dp-toggle-btn[data-period="yearly"]');
      if (yb) yb.click();
    }, 90);

    /* ── v2132a · DIE FALTE HAENGT NICHT MEHR AN DER KETTE ──────────
       Sie stand als FUENFTER Aufruf in einem setTimeout hinter
       _injectPlanCss, _initToggle, _bindCtaHandlers, _mountPlanCards
       und _wireKerosinStrip. Stuerzt einer davon, laeuft sie nicht -
       und niemand sieht einen Fehler, nur einen fehlenden Knopf.

       Gemessen am 12.10.2026 war es NICHT so (0 Fehler im Lauf, der
       Knopf kam bei 390 und 768 px), aber die Bauart traegt das
       Risiko: dieselbe Form, die schon einmal einen Pruefabschnitt
       hinter einem process.exit verschwinden liess.

       Eigener Takt, eigenes try/catch, und spaeter als die Kette -
       sie braucht das fertige Markup, nicht umgekehrt. */
    setTimeout(function(){ try { _pmMatrixFalten(); } catch (e) {} }, 90);
  }

  /* ══ v2132 · DIE COCKPIT-MATRIX WIRD AUF DEM HANDY AUFGEKLAPPT ══

     Marcel am 12.10.2026: "mach es so das es funktioniert und passend
     bedient werden kann."

     GEMESSEN, 390 px, direkte Kinder von #pricing-plugin-host:

        243 px   .dp-header
         24 px   .dp-container (Zeitstrahl)
        440 px   .dp-container (Plan-Karte)
        901 px   .dp-section
       1674 px   .dp-feature-table-wrap   <- 45 % des Fensters
         77 px   .dp-footer-note
       ------
       3686 px   Shell, bei 757 px Viewport

     Darin steckt `table.mx` mit 1338 px: die vollstaendige
     Gegenueberstellung aller Leistungen je Plan. Auf einem 390 px
     breiten Schirm ist das keine Tabelle mehr, sondern ein Marsch.

     > **Eine Vergleichstabelle vergleicht nur, wenn man zwei Spalten
     > gleichzeitig sieht.** Auf dem Handy sieht man eine - und wischt
     > fuer die zweite so weit, dass die erste nicht mehr erinnert
     > wird. Der Platz, den sie kostet, ist dann doppelt verloren.

     Deshalb: zugeklappt starten, mit einem Knopf davor, der sagt was
     dahinter liegt. **Kein Inhalt faellt weg** - Marcels Pruefauftrag
     ausdruecklich: "Wenn Informationen mobil nicht gleichzeitig
     dargestellt werden koennen, verwende sinnvoll aufgebaute Listen,
     Detailansichten, aufklappbare Bereiche oder alternative Layouts."

     Preise, Plaene, Reihenfolge und Knoepfe bleiben unberuehrt - es
     wird nur eine Tabelle zugeklappt. Ueber 900 px passiert gar
     nichts: dort hat die Matrix ihren Platz.

     Der Knopf traegt `aria-expanded` und seine Beschriftung wechselt
     mit dem Zustand - ein Knopf, der nicht sagt was er tun wird, ist
     keine Bedienung. */
  function _pmMatrixFalten() {
    try {
      if (!window.matchMedia || !window.matchMedia('(max-width: 900px)').matches) return;
      var wrap = document.querySelector('#pricing-modal .dp-feature-table-wrap');
      if (!wrap || wrap.getAttribute('data-pm-falte')) return;
      wrap.setAttribute('data-pm-falte', '1');

      /* Titel und Unterzeile bleiben SICHTBAR - sie sind die
         Beschriftung der Falte, nicht ihr Inhalt. Zugeklappt wird nur,
         was darunter kommt. */
      var kopf = wrap.querySelector('.dp-feature-table-h');
      var sub  = wrap.querySelector('.dp-feature-table-sub');
      var rest = [];
      [].forEach.call(wrap.children, function (c) {
        if (c === kopf || c === sub) return;
        rest.push(c);
      });
      if (!rest.length) return;

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pm-falte-btn';
      btn.setAttribute('aria-expanded', 'false');

      function stand(offen) {
        rest.forEach(function (c) { c.classList.toggle('pm-falte-zu', !offen); });
        btn.setAttribute('aria-expanded', offen ? 'true' : 'false');
        btn.textContent = offen ? 'Cockpit-Matrix ausblenden' : 'Cockpit-Matrix anzeigen';
      }
      stand(false);
      btn.addEventListener('click', function () {
        stand(btn.getAttribute('aria-expanded') !== 'true');
      });

      /* hinter die Unterzeile, also direkt ueber den Inhalt */
      var nach = sub || kopf;
      if (nach && nach.parentNode === wrap) wrap.insertBefore(btn, nach.nextSibling);
      else wrap.insertBefore(btn, wrap.firstChild);
    } catch (e) { /* eine Falte darf das Fenster nie verhindern */ }
  }

  // ═══════════════════════════════════════════════════════════════
  // PLUGIN-HTML (aus dem angehängten Plugin extrahiert + adaptiert)
  // ═══════════════════════════════════════════════════════════════
  function _pluginHtml() {
    return '' +
      // Header
      '<div class="dp-container dp-header">' +
        '<span class="dp-pill">Dein Plan</span>' +
        '<h2 class="dp-h1">Vier Pakete. <span class="dp-ac">Ein Cockpit.</span></h2>' +
        '<p class="dp-sub">Vom kostenlosen Testflug bis zum Profi-Cockpit f\u00fcr Sachverst\u00e4ndige. Jederzeit wechselbar, kein Abo-Kleingedrucktes.</p>' +
        '<div class="dp-toggle" role="tablist" aria-label="Abrechnungszeitraum">' +
          '<button type="button" class="dp-toggle-btn dp-on" data-period="monthly" aria-selected="true">Monatlich</button>' +
          '<button type="button" class="dp-toggle-btn" data-period="yearly" aria-selected="false">Jährlich <span class="dp-toggle-save">1 Monat gratis</span></button>' +
        '</div>' +
      '</div>' +

      // Timeline
      '<div class="dp-container">' +
        '<nav class="dp-timeline" aria-label="Pläne">' +
          '<div class="dp-timeline-line" aria-hidden="true"></div>' +
        '</nav>' +
      '</div>' +

      // Plan-Detail-Karte
      '<div class="dp-container">' +
        '<article class="dp-card" aria-live="polite">' +
          '<div class="dp-card-left">' +
            '<div class="dp-card-meta">' +
              '<span class="dp-card-badge" data-field="badge"></span>' +
              '<span class="dp-card-tag" data-field="tag"></span>' +
            '</div>' +
            '<h3 class="dp-card-title" data-field="title"></h3>' +
            '<p class="dp-card-lead" data-field="lead"></p>' +
            '<ul class="dp-card-features" data-field="features"></ul>' +
            '<div class="dp-card-notincl" data-field="notincl-wrap" hidden>' +
              '<div class="dp-card-notincl-label">Nicht enthalten:</div>' +
              '<ul class="dp-card-notincl-list" data-field="notincl"></ul>' +
            '</div>' +
            '<a class="dp-cta" href="#" data-field="cta-link" onclick="return false;">' +
              '<span data-field="cta-text">Plan wählen</span>' +
              '<span class="dp-cta-arrow" aria-hidden="true">⟶</span>' +
            '</a>' +
          '</div>' +
          '<div class="dp-card-right">' +
            '<span class="dp-card-watermark" data-field="watermark" aria-hidden="true"></span>' +
            '<div class="dp-card-right-inner">' +
              '<span class="dp-card-pricelabel">Preis</span>' +
              '<div class="dp-card-price" data-field="price"></div>' +
              '<div class="dp-card-pricenote" data-field="price-note"></div>' +
              '<div class="dp-card-divider"></div>' +
              '<span class="dp-card-resultlabel">Ihr Ergebnis</span>' +
              '<p class="dp-card-result" data-field="result"></p>' +
            '</div>' +
          '</div>' +
        '</article>' +
      '</div>' +

      // v885-plan-landing: Kerosin-Nachtank-Streifen (bw-Boarding-Pass, Landing-Look)
      '<div class="dp-container dp-section">' +
        '<div class="dp-section-head">' +
          '<span class="dp-pill dp-pill-alt">Bewertungen nachkaufen</span>' +
          '<h2 class="dp-h2">Mehr Reichweite. Ohne Abo.</h2>' +
          '<p class="dp-sub"><strong>Gez\u00e4hlt werden Bewertungen, getrennt nach Art.</strong> Ein Pass, umschaltbar \u2014 Zugekauftes kommt obendrauf, wird zuletzt verbraucht und verf\u00e4llt nie.</p>' +
        '</div>' +
        _kerosinStripHtml() +
        '<p class="dp-note" style="text-align:center;margin-top:14px">Bewertungen sind ab dem Starter-Plan zubuchbar \u00b7 zugekaufte verfallen nicht \u00b7 kein Abo.</p>' +
      '</div>' +

      // V63.82: Feature-Übersicht — vollständige Vergleichstabelle
      '<div class="dp-container dp-feature-table-wrap">' +
        '<h3 class="dp-feature-table-h">Cockpit-Matrix</h3>' +
        '<p class="dp-feature-table-sub">Klare Gegen\u00fcberstellung aller Features pro Plan.</p>' +
        _cockpitMatrixHtml() +
        '<div class="mx-foot">* Marktdatenfelder in Free &amp; Starter als Vorschau gesperrt, ab Investor freigeschaltet.<br>' +
        'Jedes neue Konto läuft die ersten vier Wochen als Pro, mit 5 Marktpreisindikationen, 3 erweiterten und 1 Wertermittlung. ' +
        'Danach automatisch Free, ohne Kündigung. Nicht genutzte Bewertungen aus der Testphase verfallen.</div>' +
      '</div>' +

      // V192: Service & Support-Block entfernt (auf User-Wunsch)


      // Footer-Hinweise
      '<div class="dp-container dp-footer-note">' +
        '<p>Pläne jederzeit kündbar. Plan-Änderungen werden zum Beginn der nächsten Abrechnungsperiode wirksam. Zugekaufte Bewertungen verfallen nicht.</p>' +
      '</div>';
  }

  // V63.82: Service-Card-Helper
  // V63.82: Feature-Übersicht-Tabelle — alle Features alle Pläne
  function _renderFeatureTable() {
    var rows = [ /* v493-matrix — Feature-Matrix Stand 05.06.2026 */
      { cat: 'Nutzung & Kontingent', items: [
        /* v1185 · Dieselbe Zeile wie in der Kurzmatrix oben — sie muessen
           zusammen wandern, sonst stehen zwei Wahrheiten im selben Modal. */
        ['Die ersten 4 Wochen',                  '✓ Pro · 5 · 3 · 1', '–', '–', '–'],
        ['Objekte',                              '1', '5', '25', '∞'],
        /* v1176 · dieselben vier Zeilen wie in der Kurzmatrix oben. Es sind
           zwei Listen fuer dieselbe Sache — sie muessen zusammen wandern. */
        ['Marktpreisindikation / Monat',         '1', '5', '5', '5'],
        ['Erweiterte Marktpreisindikation / Monat', '–', '–', '5', '5'],
        ['Wertermittlung nach ImmoWertV / Monat', '–', '–', '–', '5'],
        ['Bewertungen nachkaufen',               '–', '✓', '✓', '✓']
      ]},
      { cat: 'Analyse & Bewertung', items: [
        ['DealPilot Score (5 Faktoren)',         '✓', '✓', '✓', '✓'],
        ['Investor Deal Score (24 KPIs)',        'Demo', '–', '✓', '✓'],
        ['Quick-Check (Schnellbewertung)',       '✓', '✓', '✓', '✓'],
        ['Co-Pilot (KI-Fragen am Tag, Sprache: je 2 Min. eine)', '10', '20', '50', '100'],
        ['Pilot-Analyse (KI)',                   'vereinfacht', 'vereinfacht', 'Vollversion', 'Vollversion'],
        ['Pilot-Lagebewertung (KI)',             '–', '✓', '✓', '✓'],
        ['DealPilot Marktreport',                '–', '✓', '✓', '✓'],
        ['Deal-Aktion (Anfragen / Gutachten)',   '✓', '✓', '✓', '✓'],
        ['RND-Einschätzung & Gutachten-Anfrage', 'nur Anfrage', 'nur Anfrage', '✓', '✓']
      ]},
      { cat: 'Markt & Daten', items: [
        ['Marktdatenfelder',                     'gesperrt*', 'gesperrt*', '✓', '✓'],
        ['Live-Marktzinsen',                     '–', '–', '✓', '✓'],
        ['Mietspiegel-Vergleich',                '–', 'manuell', 'automatisch', 'automatisch'],
        ['Marktdaten-Schnittstellen (Marktwert-Abrufe)', 'Demo', 'zubuchbar', 'zubuchbar', 'zubuchbar'],
        ['BMF-Rechner & Export',                 '–', '–', '✓', '✓ Advanced']
      ]},
      { cat: 'Finanzierung & Steuer', items: [
        ['Finanzierung',                         'alle Modelle als Demo', 'Hauptdarlehen', 'Haupt- + Zusatzdarlehen + KfW + BSV', 'wie Investor'],
        ['AfA-Methoden',                         'Demo', 'linear + § 7b', 'linear + degressiv + § 7b', 'wie Investor'],
        ['Werbungskosten-Modul',                 'Demo', '✓', '✓', '✓']
      ]},
      { cat: 'Reports & Exporte', items: [
        ['Investment-PDF',                       'Wasserzeichen', '✓', '✓', '✓'],
        ['Werbungskosten-PDF',                   '–', '–', '✓', '✓'],
        ['Steuer-Mappe über alle Objekte',       '–', '–', '–', '✓'],
        ['Track-Record-PDF',                     'Wasserzeichen', '–', '✓', '✓'],
        ['Eigenes Logo & Footer im PDF',         '–', '–', '✓', '✓'],
        ['Bankexport (PDF / Excel)',             '–', '–', '✓', '✓'],
        ['Rohdatenexport (CSV / XLSX)',          '–', '–', '–', '✓'],
        ['JSON-Objektsicherung',                 '–', '–', '–', '✓']
      ]},
      { cat: 'Import & Datenübernahme', items: [
        ['Exposé-Import',                   '✓', '✓', '✓', '✓'],
        ['Marktbericht-Import',                  '✓', '✓', '✓', '✓'],
        ['Excel-Import',                         '–', '✓', '✓', '✓'],
        ['ViVi-Anbindung (Objektverwaltung)',    '–', '–', '✓', '✓']   /* v4350 */
      ]},
      { cat: 'Service & Integration', items: [
        ['API-Zugang',                           '–', '–', '–', '✓']
      ]}
    ];

    var html = '<table class="dp-feature-table">' +
      '<thead><tr>' +
        '<th class="dp-ft-feature">Feature</th>' +
        '<th class="dp-ft-plan">Free</th>' +
        '<th class="dp-ft-plan">Starter</th>' +
        '<th class="dp-ft-plan dp-ft-plan-best">Investor ⭐</th>' +
        '<th class="dp-ft-plan">Pro</th>' +
      '</tr></thead><tbody>';

    rows.forEach(function(group) {
      html += '<tr class="dp-ft-cat-row"><td colspan="5">' + group.cat + '</td></tr>';
      group.items.forEach(function(row) {
        html += '<tr>' +
          '<td class="dp-ft-feature">' + row[0] + '</td>' +
          '<td class="dp-ft-cell">' + _ftCell(row[1]) + '</td>' +
          '<td class="dp-ft-cell">' + _ftCell(row[2]) + '</td>' +
          '<td class="dp-ft-cell dp-ft-cell-best">' + _ftCell(row[3]) + '</td>' +
          '<td class="dp-ft-cell">' + _ftCell(row[4]) + '</td>' +
        '</tr>';
      });
    });
    html += '</tbody></table>' +
      '<p class="dp-note" style="margin-top:10px;font-size:11.5px">* sichtbar, aber deaktiviert, die Felder zeigen, was im Upgrade steckt.</p>';
    return html;
  }

  function _ftCell(value) {
    if (value === '✓')   return '<span class="dp-ft-yes">✓</span>';
    if (value === '–')   return '<span class="dp-ft-no">–</span>';
    return '<span class="dp-ft-text">' + value + '</span>';
  }

  function _serviceCard(key, icon, title, price, benefits, highlight) {
    return '<div class="dp-service-card' + (highlight ? ' dp-service-card-best' : '') + '" data-service="' + key + '">' +
      (highlight ? '<div class="dp-service-best-badge">Empfohlen</div>' : '') +
      '<div class="dp-service-icon">' + icon + '</div>' +
      '<div class="dp-service-title">' + title + '</div>' +
      '<div class="dp-service-price">' + price + '</div>' +
      '<ul class="dp-service-list">' +
        benefits.map(function(b) { return '<li>' + b + '</li>'; }).join('') +
      '</ul>' +
      '<button type="button" class="dp-service-cta" onclick="_dpServiceSelect(\'' + key + '\')">Anfragen</button>' +
    '</div>';
  }
  // Globaler Handler für Service-Anfrage
  window._dpServiceSelect = function(key) {
    if (typeof toast === 'function') toast('Service "' + key + '" angefragt, Marcel meldet sich.');
    // V63.82: Bei aktivem Backend-Mailer wäre hier ein POST /service-request möglich.
    // Für jetzt: einfach toasten — Marcel sieht's beim Plan-Wechsel-Workflow.
  };

  /* v490-kerosin-modal: Tacho-Karte — CTA nutzt den bestehenden Direkt-Checkout */
  function _kerosinGauge(off, deg) {
    var gid = 'kgm' + String(Math.abs(off)).replace('.', '');
    return '<svg class="kp-tacho" viewBox="0 0 184 96" aria-hidden="true">' +
      '<path d="M28 88 A64 64 0 0 1 156 88" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="8" stroke-linecap="round"/>' +
      '<path d="M149 59 A64 64 0 0 1 156 88" fill="none" stroke="rgba(184,98,80,.55)" stroke-width="8" stroke-linecap="round"/>' +
      '<path class="kp-arc" style="--off:' + off + '" d="M28 88 A64 64 0 0 1 156 88" fill="none" stroke="url(#' + gid + ')" stroke-width="8" stroke-linecap="round"/>' +
      '<g stroke="rgba(244,236,216,.2)" stroke-width="2"><line x1="28" y1="88" x2="36" y2="88"/><line x1="46.8" y1="42.8" x2="52.4" y2="48.4"/><line x1="92" y1="24" x2="92" y2="32"/><line x1="137.2" y1="42.8" x2="131.6" y2="48.4"/><line x1="156" y1="88" x2="148" y2="88"/></g>' +
      '<g class="kp-needle" style="--deg:' + deg + 'deg"><line x1="92" y1="88" x2="92" y2="34" stroke="#F4ECD8" stroke-width="3" stroke-linecap="round"/></g>' +
      '<circle cx="92" cy="88" r="5.5" fill="#C9A84C"/>' +
      '<defs><linearGradient id="' + gid + '" x1="0" x2="1"><stop offset="0" stop-color="#C9A84C"/><stop offset="1" stop-color="#3FA56C"/></linearGradient></defs>' +
    '</svg>';
  }

  function _kerosinCard(liter, price, perLiter, packId, target, flight, off, deg, reach, best) {
    var perLiterStr = perLiter.toFixed(perLiter < 0.17 ? 3 : 2).replace('.', ',') + ' €';
    return '<div class="dp-credits-card kp-card' + (best ? ' dp-credits-card-best' : '') + '">' +
      (best ? '<span class="dp-credits-best">Beliebt</span>' : '') +
      '<div class="kp-flight">' + flight + '</div>' +
      _kerosinGauge(off, deg) +
      '<div class="dp-credits-amount">' + liter + '</div>' +
      /* v2097: hier stand „Liter = X Pilot-Anfragen". Die Einheit „Liter"
         ist mit dem Begriff „Kerosin" gefallen (CLAUDE.md). Das steht im
         PREIS-FENSTER — genau dort, wo Marcel den Begriff „die ganze Zeit"
         gesehen hat. Mein eigener Waechter hatte die Zeile als Bezeichner
         eingeordnet, weil zu wenige deutsche Woerter darin stehen; von
         Hand nachgesehen ist sie kundensichtbar. */
      '<div class="dp-credits-amount-label">= ' + liter + ' Pilot-Anfragen</div>' +
      '<div class="dp-credits-divider"></div>' +
      '<div class="dp-credits-price">' + price + ' €</div>' +
      /* v2097: „/ Liter" -> „/ Anfrage". Dieselbe Begruendung wie oben;
         `perLiter` rechnet den Preis je Anfrage, der Name der Variablen
         stammt aus der alten Einheit und bleibt (Bezeichner, kein Text). */
      '<div class="dp-credits-perunit">' + perLiterStr + ' / Anfrage</div>' +
      '<div class="dp-credits-target">' + target + '</div>' +
      '<div class="kp-reach">' + reach + '</div>' +
      '<a class="dp-credits-cta" href="#" data-pack-id="' + packId + '" onclick="window._buyCreditPackDirect(this); return false;">Bewertungen kaufen</a>' +
    '</div>';
  }

  function _creditCard(credits, price, packId, target, best) {
    // V197.2: Direkt zu Stripe, ohne Zwischenmodal.
    // 1 Credit = 2 Anfragen → Anfragen-Anzahl + Preis pro Anfrage berechnet.
    var anfragen = credits * 2;
    var perAnfrage = (price / anfragen);
    var perAnfrageStr = perAnfrage.toFixed(2).replace('.', ',') + ' €';
    return '<div class="dp-credits-card' + (best ? ' dp-credits-card-best' : '') + '">' +
      (best ? '<span class="dp-credits-best">Beliebt</span>' : '') +
      '<div class="dp-credits-amount">' + credits + '</div>' +
      '<div class="dp-credits-amount-label">Credits = ' + anfragen + ' Anfragen</div>' +
      '<div class="dp-credits-divider"></div>' +
      '<div class="dp-credits-price">' + price + ' €</div>' +
      '<div class="dp-credits-perunit">' + perAnfrageStr + ' / Anfrage</div>' +
      '<div class="dp-credits-target">' + target + '</div>' +
      '<a class="dp-credits-cta" href="#" data-pack-id="' + packId + '" onclick="window._buyCreditPackDirect(this); return false;">Credits kaufen</a>' +
    '</div>';
  }

  function _avmCard(credits, price, packId, target, best) {
    var priceStr = price.toFixed(2).replace('.', ',');
    var perCallStr = (price / credits).toFixed(2).replace('.', ',') + ' €';
    var credLabel = credits === 1 ? '1 Credit' : credits + ' Credits';
    var abrufLabel = credits === 1 ? '1 Abruf' : credits + ' Abrufe';
    return '<div class="dp-credits-card' + (best ? ' dp-credits-card-best' : '') + '">' +
      (best ? '<span class="dp-credits-best">Beliebt</span>' : '') +
      '<div class="dp-credits-amount">' + credits + '</div>' +
      '<div class="dp-credits-amount-label">' + credLabel + ' = ' + abrufLabel + '</div>' +
      '<div class="dp-credits-divider"></div>' +
      '<div class="dp-credits-price">' + priceStr + ' €</div>' +
      '<div class="dp-credits-perunit">' + perCallStr + ' / Abruf</div>' +
      '<div class="dp-credits-target">' + target + '</div>' +
      '<a class="dp-credits-cta" href="#" data-pack-id="' + packId + '" onclick="window._buyCreditPackDirect(this); return false;">Credits kaufen</a>' +
    '</div>';
  }

  // V197.2: Direkter Checkout-Aufruf — Stripe ohne Zwischenmodal
  window._buyCreditPackDirect = async function(el) {
    var packId = el.dataset.packId;
    /* v1296: die gewaehlte Menge haengt am Knopf selbst (der Mengenwaehler
       schreibt sie dorthin). Fehlt sie — ein Kaufknopf ohne Waehler, etwa
       in einer aelteren Ansicht —, ist 1 richtig. */
    var menge = Math.max(1, parseInt(el.dataset.menge, 10) || 1);
    var origText = el.textContent;
    /* v2933 · Widerrufsverzicht (§ 356 Abs. 5 BGB) vor dem Checkout */
    var _wv = (window.DpWiderruf && typeof DpWiderruf.einholen === 'function') ? await DpWiderruf.einholen('Kontingent kaufen') : null;
    if (!_wv) return;
    el.style.pointerEvents = 'none';
    el.textContent = 'Wird gestartet…';
    try {
      var token = localStorage.getItem('ji_token') || '';
      var apiBase = (window.JI_API_BASE || '/api/v1');
      var r = await fetch(apiBase + '/credits/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + token
        },
        body: JSON.stringify({ pack_id: packId, menge: menge, widerruf_verzicht: true, widerruf_version: _wv.widerruf_version })
      });
      var data = null;
      try { data = await r.json(); } catch (e) {}
      if (r.ok && data && data.url) {
        window.location.href = data.url;
        return;
      }
      el.style.pointerEvents = '';
      el.textContent = origText;
      // Spezialbehandlung Free-User
      if (r.status === 403 && data && data.error === 'upgrade_required') {
        alert(data.message || 'Credits können nur ab dem Starter-Plan zugebucht werden. Bitte upgrade dein Abo.');
        return;
      }
      alert('Fehler: ' + ((data && (data.message || data.error)) || 'Checkout konnte nicht gestartet werden'));
    } catch (err) {
      el.style.pointerEvents = '';
      el.textContent = origText;
      alert('Netzwerkfehler: ' + err.message);
    }
  };

  // ═══════════════════════════════════════════════════════════════
  // TIMELINE (Plan-Steps)
  // ═══════════════════════════════════════════════════════════════
  function _initTimeline() {
    var nav = document.querySelector('#pricing-plugin-host .dp-timeline');
    if (!nav) return;
    var html = '<div class="dp-timeline-line" aria-hidden="true"></div>';
    PLANS.forEach(function(p) {
      var isBest = p.best;
      var isActive = p.key === STATE.activeKey;
      html += '<button type="button" class="dp-step' + (isActive ? ' dp-active' : '') + (isBest ? ' dp-best' : '') + '" data-key="' + p.key + '">' +
        '<span class="dp-step-circle">' + p.letter + '</span>' +
        '<span class="dp-step-label">' + p.label + '</span>' +
        (isBest ? '<span class="dp-step-bestmark">★ Bestseller</span>' : '') +
      '</button>';
    });
    nav.innerHTML = html;
    nav.querySelectorAll('.dp-step').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var k = btn.getAttribute('data-key');
        STATE.activeKey = k;
        nav.querySelectorAll('.dp-step').forEach(function(b) { b.classList.remove('dp-active'); });
        btn.classList.add('dp-active');
        _renderCard(k);
      });
    });
  }

  // ═══════════════════════════════════════════════════════════════
  // TOGGLE Monatlich / Jährlich
  // ═══════════════════════════════════════════════════════════════
  function _initToggle() {
    var toggle = document.querySelector('#pricing-plugin-host .dp-toggle');
    if (!toggle) return;
    toggle.querySelectorAll('.dp-toggle-btn').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var p = btn.getAttribute('data-period');
        STATE.period = p;
        toggle.querySelectorAll('.dp-toggle-btn').forEach(function(b) {
          var on = b.getAttribute('data-period') === p;
          b.classList.toggle('dp-on', on);
          b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        _renderCard(STATE.activeKey);
      });
    });
  }

  // ═══════════════════════════════════════════════════════════════
  // PLAN-KARTE rendern
  // ═══════════════════════════════════════════════════════════════
  function _renderCard(key) {
    var plan = PLANS.filter(function(p) { return p.key === key; })[0];
    if (!plan) return;
    var host = document.querySelector('#pricing-plugin-host .dp-card');
    if (!host) return;

    // V63.6: Investor-Ribbon-Overlay auf der Karte wenn investor aktiv ist
    host.classList.remove('dp-card-with-investor-ribbon');
    var existingRibbon = host.querySelector('.dp-card-investor-ribbon');
    if (existingRibbon) existingRibbon.remove();
    if (key === 'investor' || plan.best) {
      host.classList.add('dp-card-with-investor-ribbon');
      var ribbon = document.createElement('div');
      ribbon.className = 'dp-card-investor-ribbon';
      ribbon.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg> <span>INVESTOR</span>';
      host.appendChild(ribbon);
    }

    function _set(field, val) {
      var el = host.querySelector('[data-field="' + field + '"]');
      if (el) el.innerHTML = val;
    }

    _set('badge', plan.letter);
    _set('tag', plan.tag);
    _set('title', plan.title);
    _set('lead', plan.lead);
    _set('watermark', plan.label);

    // Preis
    var price, priceNote;
    if (STATE.period === 'monthly') {
      price = plan.price_monthly === 0 ? '0 €' : plan.price_monthly + ' €<small>/ Monat</small>';
      priceNote = plan.price_monthly === 0 ? 'kostenlos' : 'monatliche Abrechnung';
    } else {
      price = plan.price_yearly === 0 ? '0 €' : plan.price_yearly + ' €<small>/ Jahr</small>';
      priceNote = plan.price_yearly === 0 ? 'kostenlos' : 'entspricht ' + Math.round(plan.price_yearly / 12) + ' € / Monat';
    }
    _set('price', price);
    _set('price-note', priceNote);
    _set('result', plan.result);

    // Features
    var feat = host.querySelector('[data-field="features"]');
    if (feat) {
      feat.innerHTML = plan.features.map(function(f) {
        return '<li>' + f + '</li>';
      }).join('');
    }

    // Not-included
    var notInclWrap = host.querySelector('[data-field="notincl-wrap"]');
    var notIncl = host.querySelector('[data-field="notincl"]');
    if (plan.not_included && plan.not_included.length) {
      notInclWrap.removeAttribute('hidden');
      notIncl.innerHTML = plan.not_included.map(function(f) {
        return '<li>' + f + '</li>';
      }).join('');
    } else {
      notInclWrap.setAttribute('hidden', '');
    }

    // CTA — bei aktivem Plan deaktiviert, sonst Plan-Wechsel-Trigger
    var ctaText = host.querySelector('[data-field="cta-text"]');
    var ctaLink = host.querySelector('[data-field="cta-link"]');
    var isCurrent = (window.DealPilotConfig && DealPilotConfig.pricing && DealPilotConfig.pricing.currentKey() === key);
    if (isCurrent) {
      if (ctaText) ctaText.textContent = '✓ Aktueller Plan';
      if (ctaLink) {
        ctaLink.classList.add('dp-cta-current');
        ctaLink.onclick = function(e) { e.preventDefault(); return false; };
      }
    } else {
      if (ctaText) ctaText.textContent = plan.ctaText;
      if (ctaLink) {
        ctaLink.classList.remove('dp-cta-current');
        ctaLink.onclick = function(e) {
          e.preventDefault();
          _onPlanSelect(key, STATE.period);
          return false;
        };
      }
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // STRIPE-HOOKS — hier kommt später Stripe rein
  // ═══════════════════════════════════════════════════════════════

  /**
   * Plan-Wechsel angefordert.
   *
   * STRIPE-INTEGRATION (später):
   * 1. POST /api/stripe/create-checkout-session  { plan, period }
   * 2. Backend ruft stripe.checkout.sessions.create() mit dem zugehörigen
   *    price_id (siehe DealPilotConfig.pricing.plans[plan].stripe_price_id_{monthly|yearly})
   * 3. Frontend redirected mit der zurückgelieferten URL: window.location = data.url
   * 4. Webhook /api/stripe/webhook empfängt 'checkout.session.completed' und
   *    aktualisiert subscriptions in PostgreSQL
   * 5. Bei Erfolg-Redirect zurück → Sub.invalidateCache() + applyFeatureGates()
   *
   * Aktuell (Dev-Mode): direkter setOverride()-Call für lokales Testen.
   */
  function _onPlanSelect(planKey, period) {
    if (!window.DealPilotConfig || !DealPilotConfig.pricing) return;

    // v885-plan-landing: status-basiert. Aktueller Plan -> Hinweis; zahlendes Abo -> Portal;
    // Free/kein Abo -> Stripe-Checkout (Entscheidung A).
    var _cur = (DealPilotConfig.pricing.currentKey ? DealPilotConfig.pricing.currentKey() : 'free') || 'free';
    if (planKey === _cur) {
      if (typeof toast === 'function') toast('Das ist bereits dein aktueller Plan.');
      return;
    }
    /* v3610 · im Partner-Abo stehen Plan und Plaetze zusammen - das Portal kann es nicht in einen anderen Plan umbauen */
    if (_cur === 'partner') {
      if (typeof toast === 'function') toast('Du hast den Partner-Plan. Für einen anderen Plan kündige ihn zum Laufzeitende (Karte Partner-Plan unten).');
      return;
    }
    if (_cur !== 'free' && typeof Sub !== 'undefined' && typeof Sub.openPortal === 'function') {
      // bestehendes zahlendes Abo -> Plan-Wechsel im Stripe Customer Portal
      Sub.openPortal();
      return;
    }

    // V181: Stripe-Checkout ist jetzt der einzige Flow (kein Demo-Switch mehr).
    _startStripeCheckout(planKey, period);
    return;

    // ──────────────────────────────────────────────────────────────────
    // Folgender Code ist V181 deaktiviert — nur als Fallback aufgehoben:
    // Dev-Mode: Plan-Override setzen
    DealPilotConfig.pricing.setOverride(planKey);
    if (typeof toast === 'function') {
      toast('✓ Plan auf "' + DealPilotConfig.pricing.get(planKey).label + '" gewechselt');
    }
    // Cache invalidieren + UI refresh
    if (typeof Sub !== 'undefined' && typeof Sub.invalidateCache === 'function') {
      Sub.invalidateCache();
    }
    if (typeof window.renderSubscriptionBadge === 'function') {
      window.renderSubscriptionBadge();
    }
    if (typeof applyFeatureGates === 'function') {
      applyFeatureGates();
    } else if (typeof window.applyFeatureGates === 'function') {
      window.applyFeatureGates();
    }
    if (typeof updHeaderBadges === 'function') updHeaderBadges();
    // Modal nach kurzem Delay schließen
    setTimeout(function() {
      window.closePricingModal();
    }, 800);
  }

  /**
   * Stripe-Checkout starten (Stub für später).
   */
  async function _startStripeCheckout(planKey, period) {
    // V181: Stripe-Checkout aktiviert.
    console.log('[pricing-modal stripe-checkout] starting:', planKey, period);

    if (typeof Sub === 'undefined' || typeof Sub.startCheckout !== 'function') {
      console.error('[pricing-modal] Sub-Modul nicht geladen');
      if (typeof toast === 'function') toast('❌ Stripe-Modul nicht geladen, Seite neu laden');
      return;
    }

    // billingInterval: pricing-modal nutzt 'monthly'/'yearly', Sub erwartet auch das
    var interval = (period === 'yearly') ? 'yearly' : 'monthly';

    try {
      // V234: Doppelklick-Schutz — wenn User schon auf diesem Plan ist,
      // biete Customer-Portal statt erneutem Checkout an.
      if (typeof window._v234CheckPlanBeforeCheckout === 'function') {
        var shouldContinue = await window._v234CheckPlanBeforeCheckout(planKey);
        if (!shouldContinue) {
          console.log('[pricing-modal V234] Checkout abgebrochen, User bereits auf', planKey);
          return;
        }
      }
      await Sub.startCheckout(planKey, interval);
      // Erfolg: Browser redirected zu Stripe — falls hier ankommen, ist was schiefgelaufen
    } catch (e) {
      console.error('[pricing-modal stripe-checkout] error:', e);
      var msg = (e && e.message) ? e.message : 'Stripe-Checkout fehlgeschlagen';
      if (msg.indexOf('not yet available') >= 0 || msg.indexOf('503') >= 0) {
        msg = 'Dieser Plan kann aktuell nicht online abonniert werden. Bitte info@dealpilot.immo kontaktieren.';
      }
      if (typeof toast === 'function') toast('❌ ' + msg);
    }
  }

  /**
   * KI-Credit-Paket gekauft.
   *
   * STRIPE-INTEGRATION (später):
   * 1. POST /api/stripe/buy-credits  { credits: 5|15|40|100 }
   * 2. Backend erstellt einmaliges Stripe-Payment-Intent
   * 3. Frontend zeigt Stripe Elements oder Redirect auf Checkout
   * 4. Webhook /api/stripe/webhook → 'payment_intent.succeeded' →
   *    Backend addiert credits in user_credits Tabelle
   */
  function _onCreditsBuy(credits) {
    if (typeof toast === 'function') {
      toast('💳 Credit-Paket "' + credits + ' Credits", Stripe-Checkout noch nicht aktiv.');
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // CTA-Handler binden
  // ═══════════════════════════════════════════════════════════════
  function _bindCtaHandlers() {
    var host = document.getElementById('pricing-plugin-host');
    if (!host) return;
    // Credit-Pakete
    host.querySelectorAll('[data-credits-cta]').forEach(function(a) {
      a.addEventListener('click', function(e) {
        e.preventDefault();
        var credits = parseInt(a.getAttribute('data-credits-cta'), 10);
        _onCreditsBuy(credits);
      });
    });
  }

  // ═══════════════════════════════════════════════════════════════
  // ESC-Key zum Schließen
  // ═══════════════════════════════════════════════════════════════
  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape' && document.getElementById('pricing-modal')) {
      window.closePricingModal();
    }
  });

})();

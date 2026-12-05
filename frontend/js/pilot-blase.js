'use strict';
/* ═════════════════════════════════════════════════════════════════════
   pilot-blase.js — v3218 · W-4 · EINE Pilot-Blase in jeder Ansicht

   Wunsch des Entwicklungspartners (W-4, Staging 06.11.2026): der Chat soll
   ueberall erreichbar sein, nicht nur im Reiter Pilot-Analyse. Marcels
   Entscheidung 08.11.2026: Hilfe-Pilot (F1, pilot-tower.js) und Co-Pilot-
   Chat (copilot.js) werden EINE Blase unten rechts.

   NICHTS DOPPELT. Diese Datei baut nur das Gehaeuse:
     · den runden Knopf unten rechts und das Fenster darueber
     · copilot.js montiert seinen Chat (#dp-cp) HIER statt in #s5 - derselbe
       Endpunkt /ai/copilot, dieselbe Aenderungs-Logik (copilot-aenderungen.js:
       Feldkatalog reist mit, Vorschlag, Uebernehmen/Verwerfen), dieselben
       Grenzen (Monatszaehler in copilot.js, Tageslimit 429 am Server)
     · den Bezug: das offene Objekt (window._currentObjKey). Ohne Objekt geht
       kein Feldkatalog mit (copilot.js prueft das selbst) - also nur Fragen.
     · Datei anhaengen: KEINE neue Auslesung - die Datei geht an den
       Unterlagen-Eingang (unterlagen-eingang.js -> ObjectActions.openImport),
       dort zeigt das Pruef-Fenster, was gelesen wurde.
     · F1 / ? bleibt die Taste fuer die Feld-Hilfe (pilot-tower.js). Die
       ruhende Figur ist kein zweiter Knopf mehr: pilot-tower.js ruht immer
       unsichtbar und erscheint nur noch auf F1.

   Platz unten rechts (gemessen im Code, 08.11.2026):
     #dp-bb-fab   Bordbuch-Mechaniker right:18 bottom:14, 46x76 - nur fuer
                  Entwicklungspartner; er rueckt hier nach links.
     #dp-kv-panel / .dpl-schalter  Ansichtswerkzeuge, unter 900 px aus;
                  wo sie stehen, steigt die Blase ueber sie (platz()).
     unter 641 px die Datenaufnahme-Schublade (.dp-pf-scroll.dp-pf-open,
                  z 1100): offen tritt die Blase zurueck.

   v3223 · Marcel 08.11.2026: „der Pilot soll echt aussehen, den anderen Piloten
   kannst du rausnehmen. Aus dem Chatfenster kann man den anderen aufrufen und in
   die Hilfe gelangen. Wenn er ausgeschaltet ist, soll er oben über das Fragezeichen
   gerufen werden können."
     · Knopf = die GANZE Figur (pilot-figur.js), stehend, ohne Kreis - wie der
       Mechaniker des Bordbuchs. Der Tower-Pilot (#dp-pilot) wird nicht mehr gezeigt;
       der Tower selbst (Feld-Erklärung, Suche, Abläufe) bleibt und ist im Fenster
       über „Feld erklären“ erreichbar, die Hilfe über „Hilfe“.
     · Ein/Aus: Einstellungen › Allgemein › Pilot, am Konto (DpHinweise 'pilot_blase',
       Rückfall localStorage). Aus = keine Figur; das Fragezeichen oben öffnet das Fenster.
   ═════════════════════════════════════════════════════════════════════ */
(function () {
  if (window.DealPilotBlase) return;

  var G = 'var(--wl-c9a84c, #C9A84C)', GH = 'var(--wl-e8cc7a, #E8CC7A)', GL = 'var(--wl-b8932f, #b8932f)';
  var fab = null, fenster = null, offen = false;

  function el(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function css() {
    if (el('dp-blase-css')) return;
    var st = document.createElement('style'); st.id = 'dp-blase-css';
    st.textContent = [
      /* v3223: die ganze Figur, stehend, ohne Kreis (wie der Bordbuch-Mechaniker) */
      '#dp-blase-fab{position:fixed;right:16px;bottom:12px;width:56px;height:89px;z-index:10055;cursor:pointer;padding:0;border:0;background:transparent;filter:drop-shadow(0 8px 10px rgba(0,0,0,.32));display:none;transition:transform .15s,bottom .25s}',
      '#dp-blase-fab.an{display:block}',
      '#dp-blase-fab:hover{transform:translateY(-3px)}',
      '#dp-blase-fab:focus-visible{outline:3px solid ' + GH + ';outline-offset:2px;border-radius:10px}',
      '#dp-blase-fab .pf-wrap{display:block;width:100%;height:100%;pointer-events:none}',
      '#dp-blase-fab .pf-wrap svg{width:100%;height:100%;display:block;overflow:visible}',
      '#dp-blase-fab .dpb-schild{position:absolute;right:0;bottom:calc(100% + 4px);white-space:nowrap;font:600 10.5px "JetBrains Mono",monospace;letter-spacing:.04em;background:#141210;color:#f3ead0;border:1px solid ' + G + ';border-radius:6px;padding:3px 7px;opacity:0;transition:opacity .2s;pointer-events:none}',
      '#dp-blase-fab:hover .dpb-schild,#dp-blase-fab:focus-visible .dpb-schild{opacity:1}',
      '#dp-blase-fab.auf .dpb-schild{display:none}',
      /* der Tower-Pilot ist nicht mehr zu sehen - sein Tower bleibt */
      '#dp-pilot{display:none !important}',
      '#dp-blase-fab .ersatz{display:grid;place-items:center;width:100%;height:100%;color:' + GH + '}',
      '#dp-blase-fab .ersatz svg{width:24px;height:24px}',
      '#dp-blase-fab.auf{filter:drop-shadow(0 0 6px color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 70%, transparent)) drop-shadow(0 8px 10px rgba(0,0,0,.32))}',
      /* Bordbuch-Mechaniker (nur Entwicklungspartner) rueckt links neben die Blase */
      'body.dp-blase-an #dp-bb-fab{right:82px !important}',
      'body.dp-blase-offen #dp-bb-fab{display:none !important}',   /* v3223: offenes Fenster hat Vorrang */
      '#dp-blase{position:fixed;right:18px;bottom:86px;z-index:10054;width:min(430px,calc(100vw - 24px));height:min(640px,calc(100vh - 120px));display:none;flex-direction:column;background:#fff;border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 45%, transparent);border-radius:16px;box-shadow:0 30px 80px -20px rgba(0,0,0,.45);overflow:hidden;font-family:Inter,system-ui,sans-serif}',
      '#dp-blase.an{display:flex;animation:dpb-auf .22s cubic-bezier(.2,1.2,.4,1)}',
      '@keyframes dpb-auf{from{opacity:0;transform:translateY(10px) scale(.98)}to{opacity:1;transform:none}}',
      '#dp-blase .dpb-k{display:flex;align-items:center;gap:8px;padding:10px 12px;background:#141210;color:#f3ead0}',
      '#dp-blase .dpb-tt{flex:1;min-width:0;display:flex;flex-direction:column;line-height:1.2}',
      '#dp-blase .dpb-t{font:600 14px "Space Grotesk",sans-serif;color:' + GH + '}',
      '#dp-blase .dpb-s{font:500 10.5px "JetBrains Mono",monospace;color:#b9ad8f;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '#dp-blase .dpb-f1{border:1px solid ' + G + ';background:transparent;color:' + GH + ';border-radius:7px;padding:4px 8px;font:600 11px Inter,sans-serif;cursor:pointer;white-space:nowrap}',
      '#dp-blase .dpb-hilfe{border:1px solid rgba(243,234,208,.35);background:transparent;color:#f3ead0;border-radius:7px;padding:4px 8px;font:600 11px Inter,sans-serif;cursor:pointer;white-space:nowrap}',
      '#dp-blase .dpb-hilfe:hover,#dp-blase .dpb-f1:hover{background:rgba(243,234,208,.08)}',
      '#dp-blase.ohne-fab{bottom:18px !important}',
      '#dp-blase .dpb-zu{background:none;border:0;color:#b9ad8f;font-size:22px;line-height:1;cursor:pointer;padding:0 4px}',
      /* pilot-aus-1 · „Ausblenden“ im Kopf: Pilot ganz weg (Blase weg), Rückweg F1 und Fragezeichen */
      '#dp-blase .dpb-aus{flex:0 0 auto;border:1px solid rgba(243,234,208,.22);background:transparent;color:#cfc4a8;border-radius:7px;padding:4px 8px;font:600 11px Inter,sans-serif;cursor:pointer;white-space:nowrap;min-height:0}',
      '#dp-blase .dpb-aus:hover{border-color:' + G + ';color:' + GH + '}',
      '#dp-blase.schmal .dpb-aus{display:none}',
      '#dp-aus-hinweis{position:fixed;right:18px;bottom:18px;z-index:10057;max-width:min(360px,calc(100vw - 32px));background:#141210;color:#f3ead0;border:1px solid ' + G + ';border-radius:12px;padding:12px 14px;font:500 13px/1.45 Inter,sans-serif;box-shadow:0 18px 40px -12px rgba(0,0,0,.5);opacity:0;transform:translateY(8px);transition:opacity .2s,transform .2s;pointer-events:none}',
      '#dp-aus-hinweis.an{opacity:1;transform:none}#dp-aus-hinweis b{color:' + GH + '}#dp-aus-hinweis kbd{font:600 11px "JetBrains Mono",monospace;border:1px solid rgba(243,234,208,.35);border-radius:4px;padding:0 4px}',
      '#dp-blase .dpb-rumpf{flex:1 1 auto;min-height:0;display:flex;flex-direction:column}',
      /* copilot.js baut #dp-cp als Karte (style.css) - im Fenster fuellt er die Hoehe */
      '#dp-blase #dp-cp{margin:0 !important;border:0 !important;border-radius:0 !important;box-shadow:none !important;flex:1 1 auto;min-height:0;display:flex;flex-direction:column}',
      '#dp-blase #dp-cp .dp-cp-head{display:none}',
      '#dp-blase .dpb-leiste{display:flex;align-items:center;gap:8px;padding:6px 12px;border-bottom:1px solid #EFECE4;background:#FBFAF6;font-size:11.5px;color:#5C554E}',
      '#dp-blase .dpb-leiste .dp-cp-badge{margin-right:auto}',
      '#dp-blase #dp-cp .dp-cp-log{flex:1 1 auto;max-height:none;min-height:0}',
      '#dp-blase.ohne-objekt .dp-cpp{display:none}',
      '#dp-blase .dpb-anh{flex:0 0 auto;border:1px solid #E7E4DC;background:#fff;color:#5C554E;border-radius:9px;width:38px;cursor:pointer;display:grid;place-items:center}',
      '#dp-blase .dpb-anh:hover{border-color:' + G + ';color:' + GL + '}',
      '#dp-blase .dpb-anh svg{width:17px;height:17px}',
      /* v4012 · Marcel 23.11.2026 (Handy): Mikrofon, Klammer und Senden waren ungleich (30x44, 38x60, 76x60),
         das Eingabefeld war 60 px hoch (Handy-Regel textarea min-height 60). Radius bleibt 2 px (Hausregel v3410, einheitlich.css). Jetzt eine Leiste:
         alles 44 px hoch, Klammer und Mikrofon als Obsidian-Quadrat mit Gold, Senden im Gold-Verlauf. */
      '#dp-blase .dp-cp-bar{align-items:flex-end;gap:8px}',
      'html body #dp-blase .dp-cp-bar textarea.dp-cp-in{min-height:44px !important;height:44px !important;border:1px solid #E7E4DC !important;padding:11px 12px !important;line-height:1.4 !important;box-shadow:none !important;background:#fff !important}',
      'html body #dp-blase .dp-cp-bar textarea.dp-cp-in:focus{border-color:' + G + ' !important}',
      'html body #dp-blase .dp-cp-bar .dpb-anh,html body #dp-blase .dp-cp-bar button.dp-dik{flex:0 0 44px;width:44px !important;min-width:44px !important;height:44px !important;padding:0 !important;margin:0 !important;border-radius:10px !important;background:#141210 !important;color:' + GH + ' !important;border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 60%, transparent) !important;display:grid !important;place-items:center;box-shadow:none !important}',
      'html body #dp-blase .dp-cp-bar .dpb-anh:hover,html body #dp-blase .dp-cp-bar button.dp-dik:hover{border-color:' + G + ' !important;background:#1f1c18 !important}',
      'html body #dp-blase .dp-cp-bar button.dp-dik svg,html body #dp-blase .dp-cp-bar .dpb-anh svg{width:18px;height:18px}',
      'html body #dp-blase .dp-cp-bar button.dp-dik.dp-dik-an{background:#D8564C !important;border-color:#D8564C !important;color:#fff !important}',
      'html body #dp-blase .dp-cp-bar .dp-cp-send{flex:0 0 auto;height:44px;min-height:44px;padding:0 16px !important;border-radius:10px !important;border:0 !important;background:linear-gradient(110deg, var(--wl-e8cc7a, #E8CC7A), var(--wl-c9a84c, #C9A84C) 55%, var(--wl-b8932f, #b8932f)) !important;color:#141210 !important;font:600 13px/1 Inter,sans-serif !important}',
      '#dp-blase.zieht{outline:3px dashed ' + G + ';outline-offset:-6px}',
      /* pilot-eins-1 · EIN Pilot: Reiter Hilfe (Wissen, kostenlos) und Co-Pilot (KI), je EIN Scrollbereich */
      '#dp-blase .dpb-reiter{display:flex;gap:4px;background:rgba(243,234,208,.08);border-radius:9px;padding:3px}',
      '#dp-blase .dpb-reiter button{border:0;background:transparent;color:#cfc4a8;border-radius:7px;padding:5px 10px;font:600 11.5px Inter,sans-serif;cursor:pointer;white-space:nowrap;min-height:0}',
      '#dp-blase .dpb-reiter button.an{background:' + GH + ';color:#1a1407}',
      '#dp-blase .dpb-wissen{flex:1 1 auto;min-height:0;overflow:auto;overscroll-behavior:contain;padding:12px 14px 16px;background:#fff;display:none}',
      '#dp-blase.modus-hilfe .dpb-wissen{display:block}#dp-blase.modus-hilfe .dpb-rumpf{display:none}',
      '#dp-cp-verweis{margin-top:18px;padding:12px 16px;border:1px dashed color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 55%, transparent);border-radius:14px;background:#FBFAF6;font:13px/1.5 Inter,sans-serif;color:#5C554E;display:flex;gap:12px;align-items:center;flex-wrap:wrap}',
      '#dp-cp-verweis button{border:0;border-radius:9px;background:' + G + ';color:#1a1407;font:600 12.5px Inter,sans-serif;padding:7px 12px;cursor:pointer}',
      '@media (max-width:640px){#dp-blase-fab{right:10px;bottom:10px;width:46px;height:73px}'
        /* pilot-eins-1 · am Handy ein Blatt von unten, volle Breite, nie höher als der Bildschirm */
        + 'html body #dp-blase,html body #dp-blase.ohne-fab{left:0 !important;right:0 !important;bottom:0 !important;width:auto !important;height:min(86vh,calc(100dvh - 48px));border-radius:16px 16px 0 0;border-bottom:0;z-index:10056}'
        + '#dp-blase .dpb-reiter button{padding:5px 8px}#dp-blase .dpb-s{display:none}'
        + '#dp-blase .dp-cp-in{font-size:16px !important}#dp-blase .dpb-f1{display:none}body.dp-blase-an #dp-bb-fab{right:64px !important}}',
      '@media (prefers-reduced-motion:reduce){#dp-blase.an{animation:none}#dp-blase-fab{transition:none}}'
    ].join('\n');
    document.head.appendChild(st);
  }

  var KLAMMER = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21.4 11.1l-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/></svg>';
  var FLIEGER = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4z"/></svg>';

  /* ── Bau: synchron beim Laden, damit copilot.js seinen Chat hier findet ── */
  function bauen() {
    if (fab || !document.body) return;
    css();
    fab = document.createElement('button');
    fab.type = 'button'; fab.id = 'dp-blase-fab';
    fab.title = 'Pilot: Fragen, Änderungen per Chat, Feld-Erklärung und Hilfe';
    fab.setAttribute('aria-label', 'Pilot-Chat öffnen');
    fab.setAttribute('aria-expanded', 'false');
    try {
      if (window.DealPilotFigur) { DealPilotFigur.css(); fab.innerHTML = '<span class="pf-wrap">' + DealPilotFigur.svg({}) + '</span><span class="dpb-schild">Pilot fragen</span>'; }
      else fab.innerHTML = '<span class="ersatz">' + FLIEGER + '</span>';
    } catch (e) { fab.innerHTML = '<span class="ersatz">' + FLIEGER + '</span>'; }
    fab.addEventListener('click', function () { offen ? zu() : aufLetzter(); });

    fenster = document.createElement('div');
    fenster.id = 'dp-blase'; fenster.setAttribute('role', 'dialog'); fenster.setAttribute('aria-label', 'Pilot');
    fenster.innerHTML = '<div class="dpb-k"><div class="dpb-tt"><span class="dpb-t">Pilot</span><span class="dpb-s" id="dp-blase-bezug"></span></div>'
      /* pilot-eins-1 · statt „Feld erklären · F1“ und „Hilfe“ zwei Reiter: Hilfe (ohne KI, kostenlos) und Co-Pilot (KI) */
      + '<div class="dpb-reiter" role="tablist"><button type="button" role="tab" data-modus="hilfe" title="Hilfe, Feld-Erklärungen, Abläufe, Support und Feedback. Ohne KI, kostet nichts. Überall auch mit F1">Hilfe</button>'
      + '<button type="button" role="tab" data-modus="ki" title="Co-Pilot: Fragen und Änderungen per Chat, mit KI (Tageslimit)">Co-Pilot · KI</button></div>'
      + '<button type="button" class="dpb-aus" title="Pilot ganz ausblenden, auch die Figur unten rechts. Zurück mit F1 oder dem Fragezeichen oben">Ausblenden</button>'
      + '<button type="button" class="dpb-zu" aria-label="Schließen" title="Fenster schließen (Esc)">×</button></div>'
      + '<div class="dpb-wissen" id="dp-blase-wissen"></div>'
      + '<div class="dpb-rumpf" id="dp-blase-rumpf"></div>';
    document.body.appendChild(fenster);
    document.body.appendChild(fab);
    fenster.querySelector('.dpb-zu').addEventListener('click', zu);
    fenster.querySelector('.dpb-aus').addEventListener('click', function () { if (istAn()) setzeAn(false); else setzeAn(true); });
    fenster.querySelector('.dpb-reiter').addEventListener('click', function (e) {
      var b = e.target.closest('[data-modus]'); if (b) modus(b.getAttribute('data-modus'), true);
    });
    /* Datei auf das Fenster ziehen = anhaengen */
    fenster.addEventListener('dragover', function (e) { if (e.dataTransfer && [].indexOf.call(e.dataTransfer.types || [], 'Files') >= 0) { e.preventDefault(); fenster.classList.add('zieht'); } });
    fenster.addEventListener('dragleave', function (e) { if (!fenster.contains(e.relatedTarget)) fenster.classList.remove('zieht'); });
    fenster.addEventListener('drop', function (e) {
      fenster.classList.remove('zieht');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) { e.preventDefault(); anhaengen(e.dataTransfer.files); }
    });
  }

  /* ── Der Chat: copilot.js montiert ihn hier; wir ergaenzen Leiste und Klammer ── */
  function ausstatten() {
    var cp = el('dp-cp');
    if (!cp || !fenster || !fenster.contains(cp) || cp.getAttribute('data-blase')) return !!(cp && cp.getAttribute('data-blase'));
    cp.setAttribute('data-blase', '1');
    /* Kontingent-Pille und Web-Recherche aus dem (ausgeblendeten) Kopf in eine schmale Leiste */
    var head = cp.querySelector('.dp-cp-head'), leiste = document.createElement('div');
    leiste.className = 'dpb-leiste';
    var badge = head && head.querySelector('.dp-cp-badge'), web = head && head.querySelector('.dp-cp-web');
    if (badge) leiste.appendChild(badge);
    if (web) leiste.appendChild(web);
    if (head) head.parentNode.insertBefore(leiste, head.nextSibling); else cp.insertBefore(leiste, cp.firstChild);
    /* Klammer vor dem Senden-Knopf */
    var bar = cp.querySelector('.dp-cp-bar'), snd = el('dp-cp-send');
    if (bar && !bar.querySelector('.dpb-anh')) {
      var k = document.createElement('button');
      k.type = 'button'; k.className = 'dpb-anh'; k.innerHTML = KLAMMER;
      k.title = 'Datei anhängen: Mietvertrag, Wirtschaftsplan, Protokoll, Rechnung …, geht in den Unterlagen-Eingang';
      k.setAttribute('aria-label', 'Datei anhängen');
      var inp = document.createElement('input');
      inp.type = 'file'; inp.multiple = true; inp.style.display = 'none';
      inp.accept = 'application/pdf,.pdf,image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp';
      inp.addEventListener('change', function () { if (inp.files && inp.files.length) anhaengen(inp.files); inp.value = ''; });
      k.addEventListener('click', function () {
        if (!window._currentObjKey) { sag('Unterlagen gehören zu einem Objekt. Öffne zuerst das Objekt, dann nehme ich die Datei entgegen.'); return; }
        inp.click();
      });
      bar.insertBefore(k, snd || null);
      bar.appendChild(inp);
    }
    bezug();
    return true;
  }

  function sag(text) {
    try { if (typeof window.__dpCpAddMsg === 'function') { window.__dpCpAddMsg('assistant', text); return; } } catch (e) {}
    try { if (window.showToast) showToast(text); } catch (e) {}
  }

  /* ── Datei anhaengen: an den bestehenden Unterlagen-Eingang ─────────── */
  function anhaengen(files) {
    var liste = [].slice.call(files || []);
    if (!liste.length) return;
    if (!window._currentObjKey) { sag('Unterlagen gehören zu einem Objekt. Öffne zuerst das Objekt, dann nehme ich die Datei entgegen.'); return; }
    if (!(window.DpEingang && typeof DpEingang.oeffnen === 'function')) { sag('Der Unterlagen-Eingang ist gerade nicht geladen, lade die Seite bitte neu.'); return; }
    var namen = liste.map(function (f) { return '„' + f.name + '“'; }).join(', ');
    zu();
    DpEingang.oeffnen();
    var eingabe = el('oabi-input'), uebergeben = false;
    try {
      if (eingabe && typeof DataTransfer === 'function') {
        var dt = new DataTransfer();
        liste.forEach(function (f) { dt.items.add(f); });
        eingabe.files = dt.files;
        eingabe.dispatchEvent(new Event('change', { bubbles: true }));
        uebergeben = true;
      }
    } catch (e) { uebergeben = false; }
    sag(uebergeben
      ? 'Ich habe ' + namen + ' an den Unterlagen-Eingang gegeben. Im Fenster siehst du, was ausgelesen wurde, und entscheidest selbst, was übernommen wird.'
      : 'Der Unterlagen-Eingang ist offen, wähle ' + namen + ' dort bitte noch einmal aus (dein Browser lässt die Übergabe nicht zu).');
  }

  /* ── Bezug: welches Objekt, oder nur Fragen ─────────────────────────── */
  function bezug() {
    if (!fenster) return;
    var mit = !!window._currentObjKey;
    fenster.classList.toggle('ohne-objekt', !mit);
    var s = el('dp-blase-bezug');
    if (s) {
      var nr = el('hdr-obj-num'), nm = el('hdr-obj');
      var txt = mit ? ((nr && nr.textContent.trim() ? nr.textContent.trim() + ' · ' : '') + (nm ? nm.textContent.trim() : '')) : '';
      s.textContent = mit ? 'zu ' + (txt || 'diesem Objekt') + ' · Fragen und Änderungen' : 'kein Objekt offen · nur Fragen';
      s.title = s.textContent;
    }
    var inp = el('dp-cp-in');
    if (inp && fenster.contains(inp)) inp.placeholder = mit ? 'Frage oder Änderung' : 'Deine Frage';
    var hint = fenster.querySelector('.dp-cp-hint');
    if (hint) hint.textContent = mit
      ? 'Frag mich zu Lage, Verhandlung, Finanzierung oder Bank, ich arbeite mit den Daten dieses Objekts. Änderungen wie „Miete auf 9 €/m² erhöhen“ schlage ich vor, du bestätigst. Mit der Klammer gibst du eine Unterlage in den Eingang.'
      : 'Es ist kein Objekt offen, ich beantworte Fragen zu DealPilot, Kennzahlen und Vorgehen. Für Änderungen und Unterlagen öffne zuerst ein Objekt.';
  }

  /* ── pilot-eins-1 · Modus Hilfe (Wissen) oder Co-Pilot (KI) ──────────── */
  var _modus = 'hilfe', _wissen = null;
  function letzterModus() { try { return localStorage.getItem('dp_pilot_modus') === 'ki' ? 'ki' : 'hilfe'; } catch (e) { return 'hilfe'; } }
  function wissenBauen() {
    if (_wissen || !fenster || !window.DpPilot) return _wissen;
    _wissen = DpPilot.mount(el('dp-blase-wissen'), {
      onKi: function (q) { ki(q); },
      /* Absprung in die App oder den Atlas: die Blase geht zu. Video und Handbuch öffnen einen neuen Tab, dann bleibt sie. */
      onSprung: function (z) { if (z && z.video == null && !z.url) zu(); }
    });
    return _wissen;
  }
  function modus(m, merken) {
    if (m === 'hilfe' && !wissenBauen()) m = 'ki';
    _modus = m;
    if (merken) { try { localStorage.setItem('dp_pilot_modus', m); } catch (e) {} }
    if (!fenster) return;
    fenster.classList.toggle('modus-hilfe', m === 'hilfe');
    fenster.classList.toggle('modus-ki', m === 'ki');
    [].forEach.call(fenster.querySelectorAll('.dpb-reiter [data-modus]'), function (b) { var an = b.getAttribute('data-modus') === m; b.classList.toggle('an', an); b.setAttribute('aria-selected', an ? 'true' : 'false'); });
    if (m === 'ki') {
      if (!el('dp-cp') && typeof window._dpCopilotMount === 'function') { try { window._dpCopilotMount(); } catch (e) {} }
      ausstatten(); bezug();
      var inp = el('dp-cp-in');
      setTimeout(function () { try { if (inp) inp.focus({ preventScroll: true }); } catch (e) {} }, 60);
      var log = el('dp-cp-log'); if (log) log.scrollTop = log.scrollHeight;
    } else if (_wissen) setTimeout(function () { _wissen.fokus(); }, 60);
  }
  /** Hilfe öffnen: opts wie DpPilot.mount (rubrik, gruppe, eintrag, frage, feld, flow, text) */
  function hilfe(o) {
    offnen();
    modus('hilfe');
    if (_wissen) { _wissen.zeige(o || {}); var w = el('dp-blase-wissen'); if (w && !(o && o.eintrag)) w.scrollTop = 0; }
  }
  /** Co-Pilot (KI) mit vorbelegter Frage. Gesendet wird erst mit dem Senden-Knopf (zählt aufs Tageslimit). */
  function ki(q) {
    offnen();
    modus('ki', true);
    var inp = el('dp-cp-in');
    if (inp && q) { inp.value = q; try { inp.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {} }
  }
  /* Knopf, Fragezeichen, Menü: letzter Modus, zuerst die Hilfe */
  function aufLetzter() { offnen(); modus(letzterModus()); }
  /* auf() ohne Angabe = Co-Pilot wie bisher (vivi-copilot.js, messe-drehbuch.js, Verweis im Reiter Pilot-Analyse) */
  function auf(o) {
    if (o && o.modus === 'hilfe') { hilfe(o); return; }
    offnen(); modus('ki');
  }
  function offnen() {
    bauen();
    if (!el('dp-cp') && typeof window._dpCopilotMount === 'function') { try { window._dpCopilotMount(); } catch (e) {} }
    ausstatten();
    bezug();
    offen = true;
    fenster.classList.toggle('ohne-fab', !istAn() || schmal());
    knopf();
    var hw = el('dp-aus-hinweis'); if (hw) hw.classList.remove('an');   /* der Hinweis läge sonst über dem Fuß des Fensters */
    fenster.classList.add('an'); fab.classList.add('auf'); fab.setAttribute('aria-expanded', 'true');
    document.body.classList.add('dp-blase-offen');
  }
  function zu() {
    if (!fenster) return;
    offen = false;
    fenster.classList.remove('an'); document.body.classList.remove('dp-blase-offen'); if (fab) { fab.classList.remove('auf'); fab.setAttribute('aria-expanded', 'false'); }
  }

  /* ── Verweis im Reiter Pilot-Analyse: dort stand der Chat bis v3217 ── */
  function verweis() {
    var s5 = el('s5');
    if (!s5 || el('dp-cp-verweis')) return;
    var d = document.createElement('div'); d.id = 'dp-cp-verweis';
    d.innerHTML = '<span style="flex:1 1 260px">Der <b>Co-Pilot</b> sitzt jetzt in der Pilot-Blase unten rechts. Er ist in jeder Ansicht da, mit denselben Fragen, Änderungen und Unterlagen.</span>'
      + '<button type="button">Co-Pilot öffnen</button>';
    d.querySelector('button').addEventListener('click', auf);
    s5.appendChild(d);
  }

  /* ── Sichtbarkeit und Platz ─────────────────────────────────────────── */
  function angemeldet() {
    if (el('auth-modal')) return false;
    try { return !!(window.Auth && typeof Auth.isLoggedIn === 'function' && Auth.isLoggedIn()); } catch (e) { return false; }
  }
  function sichtbar(x) {
    if (!x) return false;
    var cs = getComputedStyle(x);
    if (cs.display === 'none' || cs.visibility === 'hidden') return false;
    var r = x.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight;
  }
  /* v3223 · Ein/Aus am Konto (DpHinweise speichert in user_settings), Rueckfall dieses Geraet */
  function istAn() {
    try { if (window.DpHinweise && DpHinweise.aus) return !DpHinweise.aus('pilot_blase'); } catch (e) {}
    try { return localStorage.getItem('dp_pilot_blase') !== 'aus'; } catch (e) { return true; }
  }
  function setzeAn(an) {
    try { localStorage.setItem('dp_pilot_blase', an ? 'an' : 'aus'); } catch (e) {}
    try { if (window.DpHinweise && DpHinweise.setze) DpHinweise.setze('pilot_blase', !an); } catch (e) {}
    if (!an && offen) zu();
    platz();
    knopf();
    /* pilot-aus-1 · bis hier rief das showToast, das es im Hauptfenster nicht gibt: der Hinweis kam nie an */
    hinweis(an ? '<b>Pilot eingeblendet.</b> Er steht wieder unten rechts.'
      : '<b>Pilot ausgeblendet.</b> Zurück holst du ihn jederzeit mit <kbd>F1</kbd> oder dem Fragezeichen oben. Dauerhaft wieder einblenden unter Einstellungen › Allgemein › Pilot.');
    var cb = el('dp-pilot-blase-an'); if (cb) cb.checked = !!an;
  }
  var _hinweisT = null;
  function hinweis(html) {
    var h = el('dp-aus-hinweis');
    if (!h) { h = document.createElement('div'); h.id = 'dp-aus-hinweis'; h.setAttribute('role', 'status'); h.setAttribute('aria-live', 'polite'); document.body.appendChild(h); }
    h.innerHTML = html;
    void h.offsetWidth; h.classList.add('an');
    clearTimeout(_hinweisT); _hinweisT = setTimeout(function () { h.classList.remove('an'); }, 6000);
  }
  /* Kopf-Knopf folgt dem Schalter: an = „Ausblenden“, aus (per F1 geöffnet) = „Einblenden“ */
  function knopf() {
    var b = fenster && fenster.querySelector('.dpb-aus'); if (!b) return;
    var an = istAn();
    b.textContent = an ? 'Ausblenden' : 'Einblenden';
    b.title = an ? 'Pilot ganz ausblenden, auch die Figur unten rechts. Zurück mit F1 oder dem Fragezeichen oben' : 'Pilot wieder unten rechts anzeigen';
    fenster.classList.toggle('schmal', schmal());
  }
  /* Fragezeichen in der Kopfleiste: oeffnet das Pilot-Fenster (darin: Feld erklaeren, Hilfe) */
  function fragezeichen() {
    if (!angemeldet()) { try { if (typeof window.showHelp === 'function') window.showHelp(); } catch (e) {} return; }
    offen ? zu() : aufLetzter();
  }
  /* v3962 · Marcel 22.11.2026: „Der Hilfe-Pilot soll bitte in der App-Version nie angezeigt
     werden. Füge auf dem Handy dann doch lieber ‚Hilfe (Pilot)‘ unter Aktionen im Menü unter
     System. Aber nur dort.“ Bis 1080 px (Handy und Tablet, dieselbe Grenze wie der Kopf v3952)
     steht die Figur NIE - unabhaengig vom Schalter in den Einstellungen. Das Fenster bleibt:
     es oeffnet sich ueber Aktionen › System › „Hilfe (Pilot)“ (index.html, .sb-act-pilot,
     ausMenue() unten). Am Desktop bleibt alles wie es war. */
  var SCHMAL = 1080;
  function schmal() { return innerWidth <= SCHMAL; }
  /* Aus dem Aktionen-Menue: wie sbActionsAction (ui.js) erst das Register zuklappen, dann
     oeffnen. Die Schublade schliesst closeMobileSidebarOnAction() ueber .sb-act-item. */
  function ausMenue() {
    var a = el('sb-actions-accordion');
    try { if (a && a.classList.contains('sb-actions-open') && typeof window.sbActionsToggle === 'function') window.sbActionsToggle(); } catch (e) {}
    setTimeout(function () { if (!angemeldet()) { try { if (typeof window.showHelp === 'function') window.showHelp(); } catch (e) {} return; } aufLetzter(); }, 220);
  }
  var GRUND = 12;
  function platz() {
    if (!fab) return;
    var an = angemeldet() && istAn() && !schmal();
    /* Handy: offene Datenaufnahme-Schublade (z 1100, von unten) hat Vorrang */
    var schublade = innerWidth <= 640 && document.querySelector('.dp-pf-scroll.dp-pf-open');
    var zeigen = an && !schublade;
    /* liegt ein Fenster ueber dem Platz (Einstellungen, Hilfe, Import), tritt die Blase zurueck */
    if (zeigen && !offen) {
      var r = fab.classList.contains('an') ? fab.getBoundingClientRect() : null, unter = null;
      if (r && r.width) {
        try { unter = document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2).filter(function (x) { return x !== fab && !fab.contains(x); })[0]; } catch (e) {}
        if (unter && unter.closest && unter.closest('.global-view-overlay, .modal-backdrop, .oabi-ov, #dp-atlas, #dp-tower, [role="dialog"]:not(#dp-blase)')) zeigen = false;
      }
    }
    fab.classList.toggle('an', zeigen);
    document.body.classList.toggle('dp-blase-an', zeigen);
    if (!angemeldet() && offen) zu();
    if (fenster) fenster.classList.toggle('ohne-fab', !an);
    if (!zeigen) return;
    /* Werkzeuge unten rechts: die Blase steigt ueber sie */
    var grund = innerWidth <= 640 ? 10 : GRUND, boden = grund;
    ['.dpl-schalter', '#dp-kv-panel', '.dp-pf-mtrigger'].forEach(function (sel) {
      var x = document.querySelector(sel);
      if (!x || !sichtbar(x)) return;
      var rr = x.getBoundingClientRect();
      if (rr.right > innerWidth - 90 && rr.bottom > innerHeight - 140 && getComputedStyle(x).position === 'fixed') boden = Math.max(boden, Math.round(innerHeight - rr.top + 10));
    });
    var px = boden + 'px';
    if (fab.style.bottom !== px) fab.style.bottom = px;
    if (fenster && innerWidth > 640) { var fb = (boden + 100) + 'px'; if (fenster.style.bottom !== fb) fenster.style.bottom = fb; }
  }

  /* ── Tasten ─────────────────────────────────────────────────────────── */
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && offen) {
      var t = document.getElementById('dp-tower');
      if (t && t.classList.contains('an')) return;   /* der Tower schliesst zuerst */
      zu();
    }
  });

  /* Objektwechsel: Kopfzeile neu lesen. Kein eigenes Ereignis noetig - beim Oeffnen
     und im Takt von platz() wird der Bezug nachgezogen, solange das Fenster offen ist. */
  function start() {
    bauen();
    verweis();
    platz();
    setInterval(function () { platz(); if (offen) bezug(); }, 1000);
    var t; window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(platz, 150); });
    /* copilot.js baut seinen Chat beim DOMContentLoaded - danach ausstatten */
    if (!ausstatten()) {
      var mo = new MutationObserver(function () { if (ausstatten()) { try { mo.disconnect(); } catch (e) {} } });
      try { mo.observe(fenster, { childList: true, subtree: true }); } catch (e) {}
    }
  }

  bauen();   /* synchron: der Rumpf muss stehen, bevor copilot.js montiert */
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  window.DealPilotBlase = { VERSION: 'pilot-aus-1', auf: auf, zu: zu, hilfe: hilfe, ki: ki, modus: function () { return _modus; }, anhaengen: anhaengen, platz: platz, ausMenue: ausMenue,
    istOffen: function () { return offen; }, istAn: istAn, setzeAn: setzeAn, fragezeichen: fragezeichen };
})();

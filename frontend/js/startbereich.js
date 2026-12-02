/* startbereich.js · v5660 — „Womit willst du starten?“

   Marcel 02.12.2026 (Auftragspaket abends, Punkt 3): „beim Start der App einen Arbeitsbereich … Schnellabsprünge …
   dass der Kunde einen einfachen Start hat“. Nach der Demo (Dateien/Demos/auftragspaket-2026-12-02/startbereich.html):
   „Bei dem Startarbeitsbereich finde ich das Hineinziehen gut. Da steht aber Exposé hier hineinziehen. Eigentlich
   können wir ja alles reinziehen, also jegliche Dokumente … Dann aber auch im hellen Bereich.“

   WAS ES IST: eine eigene Hauptansicht „start“ im Register DealPilotAnsichten (ui.js), so wie Cockpit oder Tabelle.
   Sie erscheint von selbst einmal beim Laden der App, wenn danach kein Objekt geladen ist, und jederzeit über
   Aktionen › Start. Lädt die App doch noch ein Objekt (Deep-Link, Übernahme, Onboarding), räumt sie sich weg.

   NICHTS NEU GERECHNET ODER GELESEN, nur Wege, die es gibt:
     Unterlagen hineinziehen  → newObj() (fragt Vermieten / Selbst nutzen, nutzung-anlegen.js), danach derselbe
                                Import wie „Unterlagen einlesen“ (ObjectActions.openImport = openCombinedImport,
                                object-actions.js): Art jeder Datei wird erkannt, übernommen wird nur, was man wählt.
     Neues Objekt             → sbActionsAction('new')
     Quick Boarding           → sbActionsAction('quickcheck')
     Bestand                  → sbActionsAction('cockpit') mit Bestand, sonst sbActionsAction('view-all')
     Partner-Cockpit          → sbActionsAction('partner-cockpit'), nur wenn der Menüeintrag frei ist (.dp-frei)
     Videothek                → dealpilot.immo/videothek.html (eigener Tab)
     Zuletzt bearbeitet       → loadSaved(key) der Karten in der Seitenleiste (storage.js), nach data-updated
   Farben über die Whitelabel-Tokens, Gold nur als Akzent. Kein Modal, also nichts mit Klick daneben. */
(function () {
  'use strict';
  if (window.DpStartbereich) return;
  var ID = 'dp-start', SITE = 'https://dealpilot.immo';

  function el(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function aktion(a) { try { if (typeof window.sbActionsAction === 'function') window.sbActionsAction(a); } catch (e) {} }

  var CSS = ''
    + '#dp-start{display:none;padding:26px 22px 40px;font-family:Inter,system-ui,sans-serif;color:#050505}'
    + '#dp-start.an{display:block}'
    + '#dp-start .dps-in{max-width:1040px;margin:0 auto}'
    + '#dp-start .dps-eye{font:600 10.5px "JetBrains Mono",monospace;letter-spacing:.14em;text-transform:uppercase;color:var(--wl-b8932f,#b8932f);margin:0 0 6px}'
    + '#dp-start h2{font:600 28px/1.15 "Space Grotesk",system-ui,sans-serif;margin:0 0 6px;color:#050505;letter-spacing:-.01em}'
    + '#dp-start .dps-unter{margin:0 0 18px;font-size:14px;color:#5C564C}'
    + '#dp-start .dps-drop{position:relative;border:2px dashed color-mix(in srgb,var(--wl-c9a84c,#C9A84C) 60%,#E6DCC6);border-radius:16px;background:#FDFCFA;padding:30px 24px;text-align:center;cursor:pointer;transition:background .15s,border-color .15s,transform .15s}'
    + '#dp-start .dps-drop:hover,#dp-start .dps-drop.zieh{background:color-mix(in srgb,var(--wl-c9a84c,#C9A84C) 7%,#FDFCFA);border-color:var(--wl-c9a84c,#C9A84C)}'
    + '#dp-start .dps-drop.zieh{transform:scale(1.005)}'
    + '#dp-start .dps-pfeil{width:52px;height:52px;margin:0 auto 10px;border-radius:50%;display:grid;place-items:center;background:#050505;color:var(--wl-e8cc7a,#E8CC7A)}'
    + '#dp-start .dps-drop b{display:block;font:600 19px "Space Grotesk",system-ui,sans-serif;margin:0 0 6px}'
    + '#dp-start .dps-drop p{margin:0 auto 14px;max-width:620px;font-size:13.5px;line-height:1.5;color:#5C564C}'
    + '#dp-start .dps-arten{display:flex;flex-wrap:wrap;justify-content:center;gap:6px;margin:0 0 16px}'
    + '#dp-start .dps-arten span{font:500 11.5px Inter,system-ui,sans-serif;padding:4px 10px;border-radius:999px;background:#F4EEE1;color:#3a352c}'
    + '#dp-start .dps-knopf{display:inline-flex;align-items:center;gap:8px;border:0;border-radius:10px;padding:11px 20px;font:600 14px Inter,system-ui,sans-serif;cursor:pointer;color:#1a1712;background:linear-gradient(110deg,var(--wl-e8cc7a,#E8CC7A),var(--wl-c9a84c,#C9A84C) 55%,var(--wl-b8932f,#b8932f))}'
    + '#dp-start .dps-status{margin:12px 0 0;font-size:12.5px;color:#5C564C;min-height:1em}'
    + '#dp-start .dps-titel2{font:600 10.5px "JetBrains Mono",monospace;letter-spacing:.12em;text-transform:uppercase;color:#7A7266;margin:26px 0 10px}'
    + '#dp-start .dps-raster{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px}'
    + '#dp-start .dps-k{display:flex;gap:12px;align-items:flex-start;text-align:left;border:1px solid #E9E1D0;border-radius:14px;background:#fff;padding:15px 15px;cursor:pointer;font:inherit;color:inherit;transition:border-color .15s,box-shadow .15s,transform .15s}'
    + '#dp-start .dps-k:hover,#dp-start .dps-k:focus-visible{border-color:var(--wl-c9a84c,#C9A84C);box-shadow:0 8px 22px rgba(5,5,5,.07);transform:translateY(-1px);outline:none}'
    + '#dp-start .dps-ic{flex:0 0 36px;height:36px;border-radius:10px;display:grid;place-items:center;background:#FBF6E9;color:var(--wl-b8932f,#b8932f)}'
    + '#dp-start .dps-k b{display:block;font:600 14.5px Inter,system-ui,sans-serif;margin:1px 0 3px;color:#050505}'
    + '#dp-start .dps-k small{display:block;font-size:12.5px;line-height:1.4;color:#5C564C}'
    + '#dp-start .dps-zuletzt{display:flex;flex-direction:column;gap:8px}'
    + '#dp-start .dps-z{display:flex;align-items:center;gap:10px;border:1px solid #E9E1D0;border-radius:12px;background:#fff;padding:10px 14px;cursor:pointer;font:inherit;color:inherit;text-align:left}'
    + '#dp-start .dps-z:hover,#dp-start .dps-z:focus-visible{border-color:var(--wl-c9a84c,#C9A84C);outline:none}'
    + '#dp-start .dps-z span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13.5px}'
    + '#dp-start .dps-z i{font:600 10px "JetBrains Mono",monospace;font-style:normal;letter-spacing:.06em;color:#7A7266}'
    + '#dp-start .dps-fuss{margin:22px 0 0;font-size:12.5px;color:#7A7266}'
    + '#dp-start .dps-fuss button{border:0;background:transparent;padding:0;font:inherit;color:#050505;text-decoration:underline;text-decoration-color:var(--wl-c9a84c,#C9A84C);text-underline-offset:3px;cursor:pointer}'
    + '@media (max-width:640px){#dp-start{padding:16px 12px 30px}#dp-start h2{font-size:23px}#dp-start .dps-drop{padding:22px 14px}'
    + '#dp-start .dps-raster{grid-template-columns:1fr 1fr;gap:10px}#dp-start .dps-k{flex-direction:column;gap:8px;padding:12px}#dp-start .dps-k small{font-size:11.5px}}'
    + '@media (max-width:360px){#dp-start .dps-raster{grid-template-columns:1fr}}';

  var IC = {
    neu: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    qb: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/></svg>',
    bestand: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18M5 21V8l7-5 7 5v13M9 21v-6h6v6"/></svg>',
    partner: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.8c1.6.7 2.6 2.4 3 5.2"/></svg>',
    video: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9 5 3-5 3z"/></svg>',
    hoch: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4M6 10l6-6 6 6M4 20h16"/></svg>'
  };

  function css() {
    if (el('dp-start-css')) return;
    var s = document.createElement('style'); s.id = 'dp-start-css'; s.textContent = CSS; document.head.appendChild(s);
  }
  function istPartner() { var p = document.querySelector('.sb-act-partner'); return !!(p && p.classList.contains('dp-frei')); }
  function hatObjekte() { return document.documentElement.getAttribute('data-dp-objekte') === 'n' || !!document.querySelector('.sb-card[data-key]'); }
  function hatBestand() { return document.documentElement.getAttribute('data-dp-lz-bestand') === '1'; }

  function zuletzt() {
    var k = Array.prototype.slice.call(document.querySelectorAll('.sb-card[data-key]'));
    k.sort(function (a, b) { return String(b.getAttribute('data-updated') || '').localeCompare(String(a.getAttribute('data-updated') || '')); });
    var gesehen = {};
    return k.filter(function (c) { var key = c.getAttribute('data-key'); if (gesehen[key]) return false; gesehen[key] = 1; return true; }).slice(0, 3).map(function (c) {
      var a = c.querySelector('.sbc-address'), s = c.querySelector('.sbc-seq');
      return { key: c.getAttribute('data-key'), text: (a && a.textContent.trim()) || c.getAttribute('data-tip') || 'Objekt', seq: (s && s.textContent.trim()) || '' };
    });
  }

  function karte(ic, titel, text, attr) {
    return '<button type="button" class="dps-k" ' + attr + '><span class="dps-ic">' + IC[ic] + '</span><span><b>' + esc(titel) + '</b><small>' + esc(text) + '</small></span></button>';
  }

  function html() {
    var k = karte('neu', 'Neues Objekt', 'Zum Vermieten oder selbst nutzen, dann Daten aufnehmen.', 'data-dps="neu"')
      + karte('qb', 'Quick Boarding', 'Sechs Zahlen, Urteil in 30 Sekunden.', 'data-dps="qb"')
      + (hatObjekte() ? karte('bestand', hatBestand() ? 'Mein Bestand' : 'Alle Objekte', hatBestand() ? 'Portfolio-Cockpit mit Cashflow und Darlehen.' : 'Lage, Rendite und DSCR nebeneinander.', 'data-dps="bestand"') : '')
      + (istPartner() ? karte('partner', 'Partner-Cockpit', 'Kunden, Objekte senden und Anmerkungen.', 'data-dps="partner"') : '')
      + karte('video', 'Videothek', 'Jeder Bereich in wenigen Minuten erklärt.', 'data-dps="video"');
    var z = zuletzt();
    return '<div class="dps-in">'
      + '<div class="dps-eye">Pre-Flight · Start</div>'
      + '<h2>Womit willst du starten?</h2>'
      + '<p class="dps-unter">Zieh deine Unterlagen hinein oder wähl einen Weg. Alles andere findest du links im Menü.</p>'
      + '<div class="dps-drop" id="dps-drop" role="button" tabindex="0" aria-label="Unterlagen auswählen oder hineinziehen">'
      + '<div class="dps-pfeil">' + IC.hoch + '</div>'
      + '<b>Unterlagen hier hineinziehen</b>'
      + '<p>PDFs oder Fotos, auch mehrere auf einmal. DealPilot erkennt die Art jeder Datei, legt ein neues Objekt an und schlägt die Werte vor. Übernommen wird nur, was du auswählst.</p>'
      + '<div class="dps-arten"><span>Exposé</span><span>Mieterliste</span><span>Mietvertrag</span><span>Energieausweis</span><span>Grundbuch</span><span>Teilungserklärung</span><span>Wirtschaftsplan</span><span>Protokolle</span><span>Rechnungen</span></div>'
      + '<button type="button" class="dps-knopf" id="dps-waehlen">Dateien auswählen</button>'
      + '<input type="file" id="dps-input" multiple accept="application/pdf,.pdf,image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" style="display:none">'
      + '<div class="dps-status" id="dps-status" aria-live="polite"></div></div>'
      + '<div class="dps-titel2">Oder direkt</div><div class="dps-raster">' + k + '</div>'
      + (z.length ? '<div class="dps-titel2">Zuletzt bearbeitet</div><div class="dps-zuletzt">' + z.map(function (o) {
          return '<button type="button" class="dps-z" data-dps-key="' + esc(o.key) + '"><span>' + esc(o.text) + '</span>' + (o.seq ? '<i>' + esc(o.seq) + '</i>' : '') + '</button>';
        }).join('') + '</div>' : '')
      + '<p class="dps-fuss">Unterlagen für ein Objekt, das es schon gibt? Öffne das Objekt und nutze <b>Belege, Unterlagen und Rechnungen</b>. '
      + '<button type="button" data-dps="leer">Ohne Auswahl weiter</button></p>'
      + '</div>';
  }

  function status(t) { var s = el('dps-status'); if (s) s.textContent = t || ''; }

  /* Unterlagen → neues Objekt → derselbe Import wie „Unterlagen einlesen“ */
  function dateienNehmen(liste) {
    var dateien = Array.prototype.slice.call(liste || []).filter(function (f) { return f && /pdf|image\//i.test(f.type || '') || /\.(pdf|jpe?g|png|webp)$/i.test((f && f.name) || ''); });
    if (!dateien.length) { status('Bitte PDFs oder Fotos (JPG, PNG, WEBP) wählen.'); return; }
    status(dateien.length === 1 ? '1 Datei bereit. Wofür ist das Objekt?' : dateien.length + ' Dateien bereit. Wofür ist das Objekt?');
    var vorher = window._currentObjKey || null, t0 = Date.now();
    zeigen(false);
    if (typeof window.setMainView === 'function') window.setMainView('single');
    if (typeof window.newObj === 'function') window.newObj();
    (function warten() {
      var neu = window._currentObjKey && window._currentObjKey !== vorher && !window._dpEmptyCardSaving;
      if (!neu) {
        if (Date.now() - t0 < 60000 && (document.getElementById('dpnu') || Date.now() - t0 < 8000)) return setTimeout(warten, 200);
        return;   /* Auswahl abgebrochen (× oder Esc): kein Objekt, kein Import */
      }
      try {
        if (!(window.ObjectActions && typeof window.ObjectActions.openImport === 'function')) return;
        window.ObjectActions.openImport(null, {});
        setTimeout(function () {
          var inp = document.getElementById('oabi-input'); if (!inp) return;
          try {
            var dt = new DataTransfer(); dateien.forEach(function (f) { dt.items.add(f); });
            inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true }));
          } catch (e) { /* ältere Browser: Fenster ist offen, Dateien dort erneut wählen */ }
        }, 150);
      } catch (e) {}
    })();
  }

  function verdrahten(box) {
    var drop = el('dps-drop'), inp = el('dps-input');
    if (drop && inp) {
      drop.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('#dps-input')) return; inp.click(); });
      drop.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inp.click(); } });
      ['dragenter', 'dragover'].forEach(function (t) { drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.add('zieh'); }); });
      ['dragleave', 'dragend'].forEach(function (t) { drop.addEventListener(t, function () { drop.classList.remove('zieh'); }); });
      drop.addEventListener('drop', function (e) { e.preventDefault(); drop.classList.remove('zieh'); if (e.dataTransfer && e.dataTransfer.files) dateienNehmen(e.dataTransfer.files); });
      inp.addEventListener('change', function () { if (inp.files && inp.files.length) dateienNehmen(inp.files); inp.value = ''; });
    }
    box.addEventListener('click', function (e) {
      var z = e.target.closest ? e.target.closest('[data-dps-key]') : null;
      if (z) { zeigen(false); if (typeof window.setMainView === 'function') window.setMainView('single'); try { window.loadSaved(z.getAttribute('data-dps-key')); } catch (x) {} return; }
      var b = e.target.closest ? e.target.closest('[data-dps]') : null; if (!b) return;
      var w = b.getAttribute('data-dps');
      if (w === 'video') { window.open(SITE + '/videothek.html', '_blank', 'noopener'); return; }
      zeigen(false);
      if (w === 'neu') { if (typeof window.setMainView === 'function') window.setMainView('single'); aktion('new'); }
      else if (w === 'qb') aktion('quickcheck');
      else if (w === 'bestand') aktion(hatBestand() ? 'cockpit' : 'view-all');
      else if (w === 'partner') aktion('partner-cockpit');
      else if (w === 'leer' && typeof window.setMainView === 'function') window.setMainView('single');
    });
  }

  function behaelter() {
    var box = el(ID); if (box) return box;
    var tabs = document.querySelector('nav.tabs'); if (!tabs || !tabs.parentNode) return null;
    box = document.createElement('section'); box.id = ID; box.setAttribute('aria-label', 'Start');
    tabs.parentNode.insertBefore(box, tabs.nextSibling);
    return box;
  }

  var offen = false;
  function zeigen(an) {
    css();
    var box = behaelter(); if (!box) return;
    if (an) {
      try { if (window.DealPilotAnsichten) window.DealPilotAnsichten.abraeumen('start'); } catch (e) {}
      box.innerHTML = html(); verdrahten(box);
      box.classList.add('an'); offen = true;
      document.documentElement.setAttribute('data-dp-start', '1');
      try { window.scrollTo(0, 0); } catch (e) {}
    } else {
      box.classList.remove('an'); offen = false;
      document.documentElement.removeAttribute('data-dp-start');
    }
  }

  /* Register: wer eine andere Hauptansicht öffnet, räumt den Start weg */
  function anmelden() {
    if (!window.DealPilotAnsichten) return false;
    window.DealPilotAnsichten.melde('start', function () { if (offen) zeigen(false); });
    return true;
  }
  if (!anmelden()) document.addEventListener('DOMContentLoaded', anmelden);

  /* Einmal beim Laden: nur in der App, angemeldet, ohne Objekt, ohne Sonderaufruf */
  function sonderaufruf() {
    try {
      if (window.top !== window.self) return true;   /* iframe: Messkabine, Vorschau */
      var q = location.search + location.hash;
      if (/[?&#](obj|objekt|key|qc|quickcheck|demo|drehbuch|messe|tour|uebergabe|kunde|einladung|token|partner|register|import|dealcheck)\b/i.test(q)) return true;
      if (document.documentElement.classList.contains('dp-messe') || window.__dpDrehbuch) return true;
    } catch (e) {}
    return false;
  }
  function angemeldet() { try { return !!(window.Auth && typeof Auth.isLoggedIn === 'function' && Auth.isLoggedIn()); } catch (e) { return false; } }
  var geprueft = false;
  function beimStart() {
    if (geprueft) return;
    if (!angemeldet() || sonderaufruf()) { geprueft = true; return; }
    if (window._currentObjKey) { geprueft = true; return; }
    /* Quick-Check-Modus, Cockpit oder Tabelle schon offen? Dann nicht dazwischen */
    var qc = document.querySelector('.sec.qc-standalone-active, body.qc-mode, html.qc-mode');
    var ao = el('all-objects-main');
    if (qc || (ao && ao.style.display === 'block')) { geprueft = true; return; }
    geprueft = true; zeigen(true);
  }
  window.addEventListener('load', function () { setTimeout(beimStart, 1800); });
  /* Kommt doch noch ein Objekt (Deep-Link, Übernahme), weg mit dem Start */
  window.addEventListener('dp:object-ready', function () {
    if (!offen) return;
    setTimeout(function () { if (offen && window._currentObjKey) { zeigen(false); if (typeof window.setMainView === 'function') window.setMainView('single'); } }, 50);
  });

  window.DpStartbereich = { VERSION: 'v5660', oeffnen: function () { zeigen(true); }, schliessen: function () { zeigen(false); }, offen: function () { return offen; } };
})();

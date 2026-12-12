/* startbereich.js · v5660, start-wahl-2 — „Womit willst du starten?“

   Marcel 02.12.2026 (Auftragspaket abends, Punkt 3): „beim Start der App einen Arbeitsbereich … Schnellabsprünge …
   dass der Kunde einen einfachen Start hat“. Nach der Demo (Dateien/Demos/auftragspaket-2026-12-02/startbereich.html):
   „Bei dem Startarbeitsbereich finde ich das Hineinziehen gut. Da steht aber Exposé hier hineinziehen. Eigentlich
   können wir ja alles reinziehen, also jegliche Dokumente … Dann aber auch im hellen Bereich.“

   WAS ES IST: eine eigene Hauptansicht „start“ im Register DealPilotAnsichten (ui.js), so wie Cockpit oder Tabelle.
   Sie erscheint von selbst einmal beim Laden der App, wenn danach kein Objekt geladen ist, und jederzeit über
   Aktionen › Start. Lädt die App doch noch ein Objekt (Deep-Link, Übernahme, Onboarding), räumt sie sich weg.

   NICHTS NEU GERECHNET ODER GELESEN, nur Wege, die es gibt:
     Unterlagen hineinziehen  → Fenster „Was hast du vor?“ (start-wahl-1, siehe wahl()), danach neues Objekt mit dem
                                Import wie „Unterlagen einlesen“ (ObjectActions.openImport = openCombinedImport,
                                object-actions.js) oder Quick Boarding mit seinem eigenen Exposé-Import.
     Neues Objekt             → sbActionsAction('new')
     Quick Boarding           → sbActionsAction('quickcheck')
     Bestand                  → sbActionsAction('cockpit') mit Bestand, sonst sbActionsAction('view-all')
     Partner-Cockpit          → sbActionsAction('partner-cockpit'), nur wenn der Menüeintrag frei ist (.dp-frei)
     Zweiter Bereich „Verbinden und lernen“ (start-verbinden-1), kleinere Kacheln:
     Videothek                → dealpilot.immo/videothek.html (eigener Tab)
     Mit Claude verbinden     → DpMcpApps.anleitung() (mcp-apps.js), nur mit Vorschau 'mcp' (DpVorschau.frei)
     Mit ChatGPT verbinden    → DpMcpApps.anleitung('chatgpt'), dasselbe Fenster mit dem ChatGPT-Teil offen (v6250)
     Verbindungen             → Fenster mit dem Stand je Integration (nur lesende GETs der vorhandenen Karten) und dem
                                Sprung in die vorhandene Einstellungs-Karte über sprung.js (dp_sprung, DpSprung.ausfuehren)
     Hilfe                    → DealPilotHilfe.oeffne() bzw. showHelp()
     Zuletzt bearbeitet       → loadSaved(key) der Karten in der Seitenleiste (storage.js), nach data-updated
   v6260 · Marcel 06.12.2026: „Wenn ein Kunde startet, sollte er am Anfang auch die Videothek vorgeschlagen bekommen. Das
   Investorenset sollte vielleicht auch unter Start zu finden sein.“
     Videothek-Empfehlung  → Kachel oben im Start mit drei Einstiegsvideos aus der EINEN Liste
                             landing/assets/videothek/videos.json (dieselbe Datei wie dealpilot.immo/videothek.html), Klick
                             öffnet videothek.html?v=<id>. Investor: Spot und Überblick 1 und 2, Partner (Menü Partner-Cockpit
                             frei): Partner 1 bis 3. Selbstnutzer ist keine Eigenschaft des Kontos, sondern des Objekts, deshalb
                             keine eigene Auswahl. Nur für neue Konten (createdAt jünger als 30 Tage, dieselbe Regel wie
                             onboarding.js _neuesKonto), bis die Videothek einmal aus dem Start geöffnet oder die Kachel per ×
                             geschlossen ist. Gemerkt am KONTO: user_settings „hinweise“ (hinweise.js) Schlüssel
                             start_videothek, gelesen und gemischt geschrieben, damit andere Hinweise erhalten bleiben.
                             Zurück über die Pilot-Hilfe, Chip „Einstiegsvideos“ (window.dpStartVideothek).
     Dein Anlegerprofil     → Einstellungen › Mein Profil (showSettings('standardwerte'), dort „Dein Anlegerprofil“ mit den
                             Sets aus standardwerte-karten.js). Der vorhandene Ort, nichts doppelt.
   Farben über die Whitelabel-Tokens, Gold nur als Akzent. Das Fenster nach dem Dateiwählen schließt nur per × oder Esc. */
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
    /* start-verbinden-1 · zweiter Bereich: kleinere Kacheln, vier in einer Reihe, am Handy zwei */
    + '#dp-start .dps-raster2{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px}'
    + '#dp-start .dps-k2{display:flex;gap:10px;align-items:center;text-align:left;border:1px solid #EFE9DC;border-radius:12px;background:#FDFCFA;padding:11px 12px;cursor:pointer;font:inherit;color:inherit;transition:border-color .15s,box-shadow .15s,background .15s}'
    + '#dp-start .dps-k2:hover,#dp-start .dps-k2:focus-visible{border-color:var(--wl-c9a84c,#C9A84C);background:#fff;box-shadow:0 6px 16px rgba(5,5,5,.06);outline:none}'
    + '#dp-start .dps-k2 .dps-ic{flex:0 0 30px;height:30px;border-radius:8px;background:#F4EFE4;color:#2A2727}'
    + '#dp-start .dps-k2 .dps-ic svg{width:16px;height:16px}'
    + '#dp-start .dps-k2 b{display:block;font:600 13px Inter,system-ui,sans-serif;color:#050505;margin:0 0 1px}'
    + '#dp-start .dps-k2 small{display:block;font-size:11.5px;line-height:1.35;color:#6B6356}'
    + '#dp-start .dps-k2 .neu{display:inline-block;margin-left:6px;font:700 8.5px "JetBrains Mono",monospace;letter-spacing:.08em;color:#5a4a14;background:color-mix(in srgb,var(--wl-c9a84c,#C9A84C) 22%,#fff);border-radius:999px;padding:1px 6px;vertical-align:1px}'
    + '#dp-start .dps-k2[hidden]{display:none}'
    /* v6260 · Videothek-Empfehlung für neue Konten */
    + '#dp-start .dps-vt{position:relative;border:1px solid #E9E1D0;border-radius:16px;background:#fff;padding:16px 18px 14px;margin:0 0 16px;box-shadow:0 1px 2px rgba(5,5,5,.04)}'
    + '#dp-start .dps-vt[hidden]{display:none}'
    + '#dp-start .dps-vt-kopf{display:flex;align-items:flex-start;gap:12px;margin:0 36px 12px 0}'
    + '#dp-start .dps-vt-kopf .dps-ic{flex:0 0 36px;height:36px;border-radius:10px;display:grid;place-items:center;background:#FBF6E9;color:var(--wl-b8932f,#b8932f)}'
    + '#dp-start .dps-vt-kopf b{display:block;font:600 16px "Space Grotesk",system-ui,sans-serif;color:#050505;margin:1px 0 3px}'
    + '#dp-start .dps-vt-kopf small{display:block;font-size:12.5px;line-height:1.45;color:#5C564C}'
    + '#dp-start .dps-vt-x{position:absolute;top:10px;right:10px;width:30px;height:30px;border-radius:8px;border:1px solid #E9E1D0;background:#FDFCFA;color:#5C564C;display:grid;place-items:center;cursor:pointer;padding:0;min-height:0}'
    + '#dp-start .dps-vt-x:hover,#dp-start .dps-vt-x:focus-visible{border-color:var(--wl-c9a84c,#C9A84C);color:#050505;outline:none}'
    + '#dp-start .dps-vt-x svg{width:14px;height:14px;pointer-events:none}'
    + '#dp-start .dps-vt-liste{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}'
    + '#dp-start .dps-vt-v{display:flex;flex-direction:column;gap:8px;text-align:left;border:1px solid #EFE9DC;border-radius:12px;background:#FDFCFA;padding:8px;cursor:pointer;font:inherit;color:inherit;min-width:0;transition:border-color .15s,box-shadow .15s,transform .15s}'
    + '#dp-start .dps-vt-v:hover,#dp-start .dps-vt-v:focus-visible{border-color:var(--wl-c9a84c,#C9A84C);background:#fff;box-shadow:0 6px 16px rgba(5,5,5,.06);transform:translateY(-1px);outline:none}'
    + '#dp-start .dps-vt-bild{position:relative;display:block;aspect-ratio:16/9;border-radius:8px;overflow:hidden;background:#F4EEE1}'
    + '#dp-start .dps-vt-bild img{display:block;width:100%;height:100%;object-fit:cover}'
    + '#dp-start .dps-vt-play{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:38px;height:38px;border-radius:50%;display:grid;place-items:center;background:rgba(5,5,5,.72);color:var(--wl-e8cc7a,#E8CC7A)}'
    + '#dp-start .dps-vt-play svg{width:16px;height:16px;margin-left:2px}'
    + '#dp-start .dps-vt-dauer{position:absolute;right:6px;bottom:6px;font:600 10px "JetBrains Mono",monospace;letter-spacing:.04em;color:#fff;background:rgba(5,5,5,.72);border-radius:5px;padding:2px 6px}'
    + '#dp-start .dps-vt-text{display:block;padding:0 4px 4px;min-width:0}'
    + '#dp-start .dps-vt-text b{display:block;font:600 13.5px Inter,system-ui,sans-serif;color:#050505;margin:0 0 2px}'
    + '#dp-start .dps-vt-text small{display:block;font-size:12px;line-height:1.4;color:#5C564C}'
    + '#dp-start .dps-vt-fuss{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:12px 0 0;font-size:12.5px;color:#7A7266}'
    + '#dp-start .dps-vt-alle{border:0;background:transparent;padding:0;font:600 13px Inter,system-ui,sans-serif;color:#050505;text-decoration:underline;text-decoration-color:var(--wl-c9a84c,#C9A84C);text-underline-offset:3px;cursor:pointer;min-height:0}'
    + '@media (max-width:640px){#dp-start .dps-vt{padding:14px 12px 12px}#dp-start .dps-vt-liste{grid-template-columns:1fr;gap:8px}'
    + '#dp-start .dps-vt-v{flex-direction:row;align-items:center;gap:10px;padding:6px}#dp-start .dps-vt-bild{flex:0 0 112px;width:112px}'
    + '#dp-start .dps-vt-play{width:28px;height:28px}#dp-start .dps-vt-play svg{width:12px;height:12px}#dp-start .dps-vt-text{padding:0;flex:1}}'
    + '@media (max-width:640px){#dp-start{padding:16px 12px 30px}#dp-start h2{font-size:23px}#dp-start .dps-drop{padding:22px 14px}'
    + '#dp-start .dps-raster{grid-template-columns:1fr 1fr;gap:10px}#dp-start .dps-k{flex-direction:column;gap:8px;padding:12px}#dp-start .dps-k small{font-size:11.5px}'
    + '#dp-start .dps-raster2{grid-template-columns:1fr 1fr;gap:8px}#dp-start .dps-k2{flex-direction:column;align-items:flex-start;gap:6px;padding:10px}#dp-start .dps-k2 small{font-size:11px}}'
    + '@media (max-width:360px){#dp-start .dps-raster,#dp-start .dps-raster2{grid-template-columns:1fr}}';

  var IC = {
    neu: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    qb: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/></svg>',
    bestand: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18M5 21V8l7-5 7 5v13M9 21v-6h6v6"/></svg>',
    partner: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.8c1.6.7 2.6 2.4 3 5.2"/></svg>',
    video: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9 5 3-5 3z"/></svg>',
    claude: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/><path d="M9 10h6M12 7v6"/></svg>',
    chatgpt: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/><path d="M8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01"/></svg>',
    verb: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 7H7a5 5 0 0 0 0 10h2M15 7h2a5 5 0 0 1 0 10h-2M8 12h8"/></svg>',
    profil: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/></svg>',   /* v6260 */
    play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    hilfe: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17h.01"/></svg>',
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

  function karte2(ic, titel, text, attr, neu) {
    return '<button type="button" class="dps-k2" ' + attr + '><span class="dps-ic">' + IC[ic] + '</span><span><b>' + esc(titel) + (neu ? '<span class="neu">' + esc(neu) + '</span>' : '') + '</b><small>' + esc(text) + '</small></span></button>';
  }

  function html() {
    var k = karte('neu', 'Neues Objekt', 'Zum Vermieten oder selbst nutzen, dann Daten aufnehmen.', 'data-dps="neu"')
      + karte('qb', 'Quick Boarding', 'Sechs Zahlen, Urteil in 30 Sekunden.', 'data-dps="qb"')
      + (hatObjekte() ? karte('bestand', hatBestand() ? 'Mein Bestand' : 'Alle Objekte', hatBestand() ? 'Portfolio-Cockpit mit Cashflow und Darlehen.' : 'Lage, Rendite und DSCR nebeneinander.', 'data-dps="bestand"') : '')
      + (istPartner() ? karte('partner', 'Partner-Cockpit', 'Kunden, Objekte senden und Anmerkungen.', 'data-dps="partner"') : '');
    /* start-verbinden-1 · Marcel 04.12.2026: „darunter solche Sachen wie Videothek, Verbindungen, Konnektoren mit den
       Absprüngen dazu. Das ein bisschen besser aufsplitten.“ Claude erst sichtbar, wenn DpVorschau.frei('mcp') ja sagt. */
    /* v6300 · Marcel 06.12.2026: „Verbinden und lernen könnte man trennen in Verbindungen und Einstellungen und
       darunter Lernen mit der Hilfe und der Videothek.“ k2 = Verbindungen und Einstellungen, k3 = Lernen. */
    /* start-ki-1 · Marcel 07.12.2026: „können wir unter Start ‚Mit Claude verbinden‘ und ‚Mit ChatGPT verbinden‘ verbinden?
       ist ja eigentlich dieselbe Einrichtung“. EINE Kachel, dasselbe Fenster mit Wahl Claude oder ChatGPT (anleitung('beide')).
       Freigabe wie bisher (Vorschau 'mcp', mcp-frei-1). Der Weg data-dps="chatgpt" bleibt für ältere Aufrufer bestehen.
       Vorher (v6250): eigene Kachel 'Mit ChatGPT verbinden' neben 'Mit Claude verbinden'. */
    var k2 = karte2('claude', 'Mit Claude oder ChatGPT verbinden', 'Deine Objekte im Chat. Eine Einrichtung, Schritt für Schritt.', 'data-dps="claude" hidden')
      /* v6260 · „Das Investorenset sollte vielleicht auch unter Start zu finden sein“: das Anlegerprofil (Sets Ausgewogen,
         Vorsichtig, Renditeorientiert) liegt in Einstellungen › Mein Profil. Die Kachel springt dorthin. */
      + karte2('profil', 'Dein Anlegerprofil', 'Ausgewogen, vorsichtig oder renditeorientiert. Damit rechnet jedes Objekt.', 'data-dps="profil"')
      + karte2('verb', 'Verbindungen', 'Claude, ChatGPT, Makler-Hub, ViVi, Telegram, API und mehr mit Stand.', 'data-dps="verbindungen"');
    var k3 = karte2('video', 'Videothek', 'Jeder Bereich in wenigen Minuten erklärt.', 'data-dps="video"')
      + karte2('hilfe', 'Hilfe', 'Themen, Prozess-Atlas und der Pilot auf F1.', 'data-dps="hilfe"');
    return '<div class="dps-in">'
      + '<div class="dps-eye">Pre-Flight · Start</div>'
      + '<h2>Womit willst du starten?</h2>'
      + '<p class="dps-unter">Zieh deine Unterlagen hinein oder wähl einen Weg. Alles andere findest du links im Menü.</p>'
      + '<div class="dps-drop" id="dps-drop" role="button" tabindex="0" aria-label="Unterlagen auswählen oder hineinziehen">'
      + '<div class="dps-pfeil">' + IC.hoch + '</div>'
      + '<b>Unterlagen hier hineinziehen</b>'
      + '<p>PDFs oder Fotos, auch mehrere auf einmal. Danach fragt DealPilot, ob du vermieten oder selbst nutzen willst und ob ein Objekt oder nur ein Quick-Check entstehen soll. Übernommen wird nur, was du auswählst.</p>'
      + '<div class="dps-arten"><span>Exposé</span><span>Mieterliste</span><span>Mietvertrag</span><span>Energieausweis</span><span>Grundbuch</span><span>Teilungserklärung</span><span>Wirtschaftsplan</span><span>Protokolle</span><span>Rechnungen</span></div>'
      + '<button type="button" class="dps-knopf" id="dps-waehlen">Dateien auswählen</button>'
      + '<input type="file" id="dps-input" multiple accept="application/pdf,.pdf,image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" style="display:none">'
      + '<div class="dps-status" id="dps-status" aria-live="polite"></div></div>'
      /* v7650 · Marcel 12.12.2026: „als erstes oben immer Unterlagen und auch was ich machen möchte. Und darunter erst mal
         reinschauen, die Videothek … dann die Objekte, neues Objekt, Quickboarding, Partnercockpit. Danach kommen Verbindungen
         und Einstellungen. Und ganz unten kommt dann Lernen und Videos.“ Vorher: Videothek ganz oben, Prompts nach den Objekten. */
      + '<section id="dps-prompts" aria-label="Mit Claude oder ChatGPT prüfen"></section>'   /* v7590 · gefüllt von DpPromptAuswahl.einsetzen() (prompt-auswahl.js) */
      + '<section class="dps-vt" id="dps-vt" hidden aria-label="Einstiegsvideos"></section>'   /* v6260 · gefüllt von vtFuellen() */
      + '<div class="dps-titel2">Objekte</div><div class="dps-raster">' + k + '</div>'
      + '<div class="dps-titel2">Verbindungen und Einstellungen</div><div class="dps-raster2">' + k2 + '</div>'
      /* v7660 · Marcel 12.12.2026: „wir können unter Start das zuletzt bearbeitet rausnehmen“. Die Objekte stehen links in der Liste. */
      + '<div class="dps-titel2">Lernen und Videos</div><div class="dps-raster2 dps-lernen">' + k3 + '</div>'
      + '<p class="dps-fuss">Unterlagen für ein Objekt, das es schon gibt? Öffne das Objekt und nutze <b>Belege, Unterlagen und Rechnungen</b>. '
      + '<button type="button" data-dps="leer">Ohne Auswahl weiter</button></p>'
      + '</div>';
  }

  function status(t) { var s = el('dps-status'); if (s) s.textContent = t || ''; }

  /* ── start-wahl-1 · Marcel 04.12.2026: „Wenn ich da Datei auswählen klicke oder Dateien reinziehe, egal was, dann soll
     er mich danach fragen, was ich damit vorhabe: einmal selbst genutzt und einmal vermieten. Und er soll fragen, was ich
     machen will: direkt als komplettes Objekt anlegen oder nur einen Quick-Check.“

     EIN Fenster mit zwei Fragen (Nutzung, Ziel), danach läuft ein Weg, den es schon gibt. Nichts wird neu gelesen
     oder gerechnet:
       Vermieten + Objekt        newObj({ohneAuswahl:true}) → derselbe Import wie „Unterlagen einlesen“
                                 (ObjectActions.openImport, object-actions.js) mit den gewählten Dateien
       Selbst nutzen + Objekt    wie oben, die Nutzung setzt DpNutzungAnlegen.setzen('eigen') (nutzung-anlegen.js,
                                 dasselbe Feld _nutzung wie der Umschalter im Reiter Objekt). Nur mit der
                                 Vorschau-Funktion eigennutzer (DpVorschau.frei('eigennutzer')), sonst ausgegraut.
       Vermieten + Quick-Check   Quick Boarding öffnen (sbActionsAction('quickcheck')), dann dieselbe Nachricht, die
                                 sein Knopf „Exposé/Marktbericht“ schickt ({source:'dp-qc', type:'qc-import-pdf'},
                                 qc-bridge.js _handleImportPdf → openImport im Quick-Check-Modus); die Werte gehen als
                                 qc-import-result in die Felder des Quick Boardings.
       Selbst nutzen + Quick-Check  gibt es nicht: der Eigennutzer-Umschalter im Quick-Check ist seit v5150qq6
                                 ausgebaut. Die Wahl ist ausgegraut, mit Satz.
     Die Dateien bleiben erhalten: Im Import steht wie bisher „Original aufbewahren“ (Ablage), im Quick-Check wandern
     sie beim Speichern als Objekt in die Ablage (object-actions.js v4860).
     Schließen nur per × oder Esc, ein Klick daneben schließt nicht (Marcel 24.11.2026). */
  /* start-wahl-2 · Marcel 04.12.2026: „erst mal muss das Modal im DealPilot-Look sein. Es muss aussehen, als man die
     beiden Stufen noch auswählen kann.“ Gestaltung wie die übrigen Fenster der App (modal-boarding-skin.js, Boarding-Look):
     Obsidian-Markenleiste mit Logo und Schließen-Kreuz, goldener Kopf mit Titel, helle Fläche. Die zwei Fragen als
     Auswahlkarten (Symbol, Titel, Satz, Auswahlkreis), Schrittanzeige „1 Nutzung · 2 Ziel“, „Weiter“ erst mit beiden
     Antworten. Ausgegraute Karten tragen ihren Grund in der Karte. Gold nur über Whitelabel-Tokens. */
  var WAHL_CSS = '.dpsw-ov{position:fixed;inset:0;z-index:2147482400;display:grid;place-items:center;padding:16px;background:rgba(5,5,5,.62);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);overflow:auto}'
    + '.dpsw-k{width:min(640px,100%);background:#FDFCFA;border-radius:16px;color:#2A2727;box-shadow:0 30px 80px rgba(0,0,0,.45);overflow:hidden;font-family:Inter,system-ui,sans-serif;display:flex;flex-direction:column}'
    + '.dpsw-brand{display:flex;align-items:center;gap:12px;background:#070707;padding:13px 18px 13px 22px}'
    + '.dpsw-brand .logo{font:700 17px "Space Grotesk",Inter,system-ui,sans-serif;color:#fff;letter-spacing:.3px}'
    + '.dpsw-brand .logo b{color:var(--wl-e8cc7a,#E8CC7A);font-weight:700}'
    + '.dpsw-brand .tag{margin-left:auto;font:700 10px "JetBrains Mono",monospace;letter-spacing:2px;color:var(--wl-c9a84c,#C9A84C)}'
    + '.dpsw-x{position:relative;width:32px;height:32px;border-radius:9px;background:#17130d;border:1.5px solid var(--wl-e8cc7a,#E8CC7A);color:var(--wl-e8cc7a,#E8CC7A);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0!important;min-height:0!important;flex:0 0 auto}'
    + '.dpsw-x svg{width:15px;height:15px;pointer-events:none}'
    + '.dpsw-x::after{content:"";position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:44px;height:44px}'
    + '.dpsw-x:hover{background:var(--wl-c9a84c,#C9A84C);color:#1a1508}'
    + '.dpsw-hero{background:linear-gradient(110deg,var(--wl-e8cc7a,#E8CC7A),var(--wl-c9a84c,#C9A84C) 60%,var(--wl-b8932f,#b8932f));padding:16px 22px 14px}'
    + '.dpsw-kick{font:700 11px "JetBrains Mono",monospace;letter-spacing:3px;color:#5a4a14;margin-bottom:5px;text-transform:uppercase}'
    + '.dpsw-hero h3{margin:0;font:700 22px/1.2 "Space Grotesk",Inter,system-ui,sans-serif;color:#1a1407}'
    + '.dpsw-dateien{margin:5px 0 0;font-size:12.5px;color:#3a2e08;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
    + '.dpsw-body{padding:16px 22px 6px}'
    + '.dpsw-schritte{display:flex;align-items:center;gap:8px;margin:0 0 4px;flex-wrap:wrap}'
    + '.dpsw-schritt{display:inline-flex;align-items:center;gap:7px;font:600 11px "JetBrains Mono",monospace;letter-spacing:.08em;text-transform:uppercase;color:#8A8276}'
    + '.dpsw-schritt i{font-style:normal;width:22px;height:22px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;border:1.5px solid #D9D2C4;background:#fff;color:#8A8276;font-size:11px}'
    + '.dpsw-schritt.jetzt{color:#2A2727}.dpsw-schritt.jetzt i{border-color:var(--wl-c9a84c,#C9A84C);color:#2A2727;box-shadow:0 0 0 3px color-mix(in srgb,var(--wl-c9a84c,#C9A84C) 22%,transparent)}'
    + '.dpsw-schritt.fertig{color:#2A2727}.dpsw-schritt.fertig i{background:#0a0a0a;border-color:#0a0a0a;color:var(--wl-e8cc7a,#E8CC7A)}'
    + '.dpsw-linie{flex:0 0 28px;height:1.5px;background:#D9D2C4}'
    + '.dpsw-frage{margin:16px 0 9px;font:600 14px "Space Grotesk",Inter,system-ui,sans-serif;color:#2A2727}'
    + '.dpsw-frage span{font:600 10.5px "JetBrains Mono",monospace;letter-spacing:.1em;color:#8A8276;margin-right:6px}'
    + '.dpsw-wahl{display:grid;grid-template-columns:1fr 1fr;gap:10px}'
    + '.dpsw-karte{position:relative;display:flex;gap:12px;align-items:flex-start;text-align:left;font:inherit;color:#2A2727;background:#fff;border:1.5px solid #E5DECF;border-radius:12px;padding:14px 40px 14px 14px;cursor:pointer;min-height:0;line-height:1.3;transition:border-color .15s,box-shadow .15s,transform .15s,background .15s;box-shadow:0 1px 2px rgba(0,0,0,.04)}'
    + '.dpsw-karte .ic{flex:0 0 auto;width:38px;height:38px;border-radius:10px;display:inline-flex;align-items:center;justify-content:center;background:#F4EFE4;color:#2A2727}'
    + '.dpsw-karte .ic svg{width:20px;height:20px}'
    + '.dpsw-karte b{display:block;font:600 15px "Space Grotesk",Inter,system-ui,sans-serif;color:#1d1b1b;margin:1px 0 4px}'
    + '.dpsw-karte small{display:block;font-size:12.5px;line-height:1.4;color:#6B6356}'
    + '.dpsw-karte .kreis{position:absolute;top:13px;right:13px;width:20px;height:20px;border-radius:50%;border:1.5px solid #CFC7B6;background:#fff;display:inline-flex;align-items:center;justify-content:center;color:transparent}'
    + '.dpsw-karte .kreis svg{width:12px;height:12px}'
    + '.dpsw-karte .grund{display:none;margin-top:7px;font-size:11.5px;line-height:1.4;color:#6B6356;border-top:1px dashed #DDD5C5;padding-top:6px}'
    + '.dpsw-karte:hover:not([aria-disabled="true"]){border-color:color-mix(in srgb,var(--wl-c9a84c,#C9A84C) 70%,transparent);transform:translateY(-1px);box-shadow:0 6px 16px rgba(0,0,0,.08)}'
    + '.dpsw-karte:focus-visible{outline:none;box-shadow:0 0 0 3px color-mix(in srgb,var(--wl-c9a84c,#C9A84C) 45%,transparent)}'
    + '.dpsw-karte.ist{border-color:var(--wl-c9a84c,#C9A84C);background:color-mix(in srgb,var(--wl-c9a84c,#C9A84C) 9%,#fff);box-shadow:0 0 0 1px var(--wl-c9a84c,#C9A84C) inset,0 6px 16px rgba(0,0,0,.06)}'
    + '.dpsw-karte.ist .ic{background:#0a0a0a;color:var(--wl-e8cc7a,#E8CC7A)}'
    + '.dpsw-karte.ist .kreis{background:var(--wl-c9a84c,#C9A84C);border-color:var(--wl-c9a84c,#C9A84C);color:#1a1508}'
    + '.dpsw-karte[aria-disabled="true"]{cursor:not-allowed;background:#F6F3EC;border-style:dashed;box-shadow:none}'
    + '.dpsw-karte[aria-disabled="true"] .ic,.dpsw-karte[aria-disabled="true"] b,.dpsw-karte[aria-disabled="true"] small:not(.grund){opacity:.5}'
    + '.dpsw-karte[aria-disabled="true"] .kreis{display:none}'
    + '.dpsw-karte[aria-disabled="true"] .grund{display:block}'
    + '.dpsw-fuss{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 22px 20px;border-top:1px solid #EFE9DC;margin-top:18px;background:#FDFCFA}'
    + '.dpsw-stand{font-size:12.5px;color:#6B6356;line-height:1.4}'
    + '.dpsw-los{border:0;border-radius:10px;padding:12px 22px;font:600 14px Inter,system-ui,sans-serif;cursor:pointer;background:#0a0a0a;color:var(--wl-e8cc7a,#E8CC7A);display:inline-flex;align-items:center;gap:8px;flex:0 0 auto;min-height:0}'
    + '.dpsw-los:hover:not(:disabled){background:#1a1a1a}'
    + '.dpsw-los:focus-visible{outline:none;box-shadow:0 0 0 3px color-mix(in srgb,var(--wl-c9a84c,#C9A84C) 45%,transparent)}'
    + '.dpsw-los:disabled{background:#E6E1D6;color:#8A8276;cursor:not-allowed}'
    + '@media (max-width:560px){.dpsw-ov{padding:10px;place-items:start center}.dpsw-wahl{grid-template-columns:1fr}.dpsw-brand{padding:11px 12px 11px 16px}.dpsw-brand .tag{display:none}.dpsw-x{margin-left:auto}'
    + '.dpsw-hero{padding:14px 16px 12px}.dpsw-hero h3{font-size:20px}.dpsw-body{padding:14px 16px 4px}.dpsw-fuss{padding:14px 16px 16px;flex-direction:column;align-items:stretch}.dpsw-los{justify-content:center;width:100%}.dpsw-karte{padding:12px 38px 12px 12px}}';

  function wahlCss() {
    if (el('dpsw-css')) return;
    var s = document.createElement('style'); s.id = 'dpsw-css'; s.textContent = WAHL_CSS; document.head.appendChild(s);
  }

  var WAHL_IC = {
    vermieten: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M15 8l2 2"/></svg>',
    eigen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/></svg>',
    objekt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8M8 11h8M8 15h5"/></svg>',
    qc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>',
    haken: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    pfeil: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'
  };
  function wahlKarte(wert, titel, satz) {
    return '<button type="button" class="dpsw-karte" role="radio" aria-checked="false" data-w="' + wert + '">'
      + '<span class="ic" aria-hidden="true">' + WAHL_IC[wert] + '</span>'
      + '<span><b>' + titel + '</b><small>' + satz + '</small><small class="grund" data-grund></small></span>'
      + '<span class="kreis" aria-hidden="true">' + WAHL_IC.haken + '</span></button>';
  }

  /** Fenster mit zwei Fragen. weiter({ nutzung: 'vermieten'|'eigen', ziel: 'objekt'|'qc' }), bei × oder Esc gar nicht. */
  function wahl(dateien, weiter) {
    var alt = el('dpsw'); if (alt) alt.remove();
    wahlCss();
    var namen = dateien.map(function (f) { return f.name; }).join(', ');
    var ov = document.createElement('div');
    ov.id = 'dpsw'; ov.className = 'dpsw-ov';
    ov.innerHTML = '<div class="dpsw-k" role="dialog" aria-modal="true" aria-labelledby="dpsw-t">'
      + '<div class="dpsw-brand"><span class="logo">Deal<b>Pilot</b></span><span class="tag">PRE-FLIGHT · START</span>'
      + '<button type="button" class="dpsw-x" aria-label="Schließen">' + WAHL_IC.x + '</button></div>'
      + '<div class="dpsw-hero"><div class="dpsw-kick">' + (dateien.length === 1 ? '1 Datei bereit' : dateien.length + ' Dateien bereit') + '</div>'
      + '<h3 id="dpsw-t">Was hast du vor?</h3>'
      + '<p class="dpsw-dateien" title="' + esc(namen) + '">' + esc(namen) + '</p></div>'
      + '<div class="dpsw-body">'
      + '<div class="dpsw-schritte" aria-hidden="true"><span class="dpsw-schritt" data-s="nutzung"><i>1</i>Nutzung</span><span class="dpsw-linie"></span><span class="dpsw-schritt" data-s="ziel"><i>2</i>Ziel</span></div>'
      + '<div class="dpsw-frage" id="dpsw-f1"><span>1</span>Wofür ist das Objekt?</div>'
      + '<div class="dpsw-wahl" data-frage="nutzung" role="radiogroup" aria-labelledby="dpsw-f1">'
      + wahlKarte('vermieten', 'Vermieten', 'Kapitalanlage mit Rendite, Cashflow und Investor-Score.')
      + wahlKarte('eigen', 'Selbst nutzen', 'Eigenes Zuhause mit Haus-Score und Leistbarkeit.')
      + '</div>'
      + '<div class="dpsw-frage" id="dpsw-f2"><span>2</span>Was möchtest du machen?</div>'
      + '<div class="dpsw-wahl" data-frage="ziel" role="radiogroup" aria-labelledby="dpsw-f2">'
      + wahlKarte('objekt', 'Komplettes Objekt anlegen', 'Neues Objekt. Die Werte aus den Unterlagen übernimmst du selbst.')
      + wahlKarte('qc', 'Nur Quick-Check', 'Schnelles Urteil mit den ausgelesenen Werten. Speichern geht später.')
      + '</div></div>'
      + '<div class="dpsw-fuss"><span class="dpsw-stand" aria-live="polite"></span><button type="button" class="dpsw-los" disabled>Weiter ' + WAHL_IC.pfeil + '</button></div>'
      + '</div>';
    document.body.appendChild(ov);
    var w = { nutzung: null, ziel: null }, eigFrei = false;
    function knopf(frage, wert) { return ov.querySelector('[data-frage="' + frage + '"] [data-w="' + wert + '"]'); }
    function sperren(b, grund) {
      b.setAttribute('aria-disabled', grund ? 'true' : 'false');
      var g = b.querySelector('[data-grund]'); if (g) g.textContent = grund || '';
    }
    function zeichnen() {
      var eig = knopf('nutzung', 'eigen'), qc = knopf('ziel', 'qc');
      if (!eigFrei && w.nutzung === 'eigen') w.nutzung = null;
      sperren(eig, eigFrei ? '' : 'In deinem Konto noch nicht freigeschaltet.');
      if (w.nutzung === 'eigen' && w.ziel === 'qc') w.ziel = null;
      sperren(qc, w.nutzung === 'eigen' ? 'Den Quick-Check gibt es für Kapitalanlagen. Für dein Zuhause legst du das Objekt an, dort stehen Haus-Score und Leistbarkeit.' : '');
      ov.querySelectorAll('.dpsw-karte').forEach(function (b) {
        var f = b.parentNode.getAttribute('data-frage'), an = w[f] === b.getAttribute('data-w');
        b.classList.toggle('ist', an);
        b.setAttribute('aria-checked', an ? 'true' : 'false');
      });
      ['nutzung', 'ziel'].forEach(function (f) {
        var s = ov.querySelector('[data-s="' + f + '"]'); if (!s) return;
        var fertig = !!w[f], jetzt = !fertig && (f === 'nutzung' || !!w.nutzung);
        s.classList.toggle('fertig', fertig); s.classList.toggle('jetzt', jetzt);
        s.querySelector('i').innerHTML = fertig ? WAHL_IC.haken.replace('<svg ', '<svg width="11" height="11" ') : (f === 'nutzung' ? '1' : '2');
      });
      var bereit = !!(w.nutzung && w.ziel);
      ov.querySelector('.dpsw-los').disabled = !bereit;
      ov.querySelector('.dpsw-stand').textContent = bereit
        ? (w.nutzung === 'eigen' ? 'Selbst nutzen' : 'Vermieten') + ', ' + (w.ziel === 'qc' ? 'nur Quick-Check' : 'komplettes Objekt') + '.'
        : !w.nutzung ? 'Wähle zuerst, wofür das Objekt ist.' : 'Wähle jetzt, was du machen möchtest.';
    }
    function escTaste(e) { if (e.key === 'Escape' && el('dpsw')) { e.stopPropagation(); zu(); } }
    function zu() { ov.remove(); document.removeEventListener('keydown', escTaste, true); }
    document.addEventListener('keydown', escTaste, true);
    ov.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('.dpsw-x')) { zu(); status(''); return; }
      if (e.target.closest && e.target.closest('.dpsw-los')) {
        if (!(w.nutzung && w.ziel)) return;
        var g = { nutzung: w.nutzung, ziel: w.ziel }; zu(); weiter(g); return;
      }
      var b = e.target.closest ? e.target.closest('.dpsw-karte') : null;
      if (!b || b.getAttribute('aria-disabled') === 'true') return;   /* Klick daneben schließt nicht */
      w[b.parentNode.getAttribute('data-frage')] = b.getAttribute('data-w');
      zeichnen();
      if (b.parentNode.getAttribute('data-frage') === 'nutzung' && !w.ziel) { try { var n = ov.querySelector('[data-frage="ziel"] .dpsw-karte:not([aria-disabled="true"])'); if (n) n.focus(); } catch (x) {} }
      else if (w.nutzung && w.ziel) { try { ov.querySelector('.dpsw-los').focus(); } catch (x) {} }
    });
    zeichnen();
    try { knopf('nutzung', 'vermieten').focus(); } catch (e) {}
    try {
      if (window.DpVorschau) DpVorschau.frei('eigennutzer').then(function (f) { eigFrei = !!f; if (el('dpsw') === ov) zeichnen(); });
    } catch (e) {}
  }

  /* Dateien in das Einlese-Fenster legen, sobald es offen ist (dasselbe Feld #oabi-input wie beim Wählen dort) */
  /* start-verbinden-1 · Fenster „Verbindungen“: je Integration der Stand aus den GETs, die die vorhandenen
     Einstellungs-Karten selbst lesen (nichts Neues im Backend, nichts geschrieben), und ein Knopf, der über sprung.js
     genau dorthin springt, wo DealPilot für Claude (services/mcp/integrationen.js) auch hinzeigt:
       Claude       /mcp-zugaenge          Anleitung (mcp-apps.js), nur mit Vorschau 'mcp'
       Makler-Hub   /hub/status            Paket mit Hub: Hub-Seite (dort „Mit DealPilot anmelden“), sonst Einstellungen › Paket
       ViVi         /vivi/verbindung       Einstellungen › Konto › pk-vivi-host (ab Investor, sonst 403)
       Telegram     /telegram/status       Einstellungen › Konto › dp-telegram-host
       ImmoMetrica  /immometrica/credentials  Einstellungen › Konto › anbieter-host
       API          /api-keys/             Einstellungen › Konto › dp-apikey-host (Plan-Merkmal api_access, sonst 403)
     Zugangsdaten gibt es hier nie, auch keine Endziffern. Schließen nur per ×, Esc oder „Fertig“. */
  var HUB_SEITE = 'https://makler-hub.junker-immobilien.io/';
  /* start-verbinden-1a · gemessen bei 1280 × 757: die Karte ist 867 px hoch, mittig im Raster lag ihr Kopf mit dem × bei −54 px und war nicht erreichbar. Flex mit margin:auto mittelt nur, solange sie passt. */
  var VERB_CSS = '#dpsv.dpsw-ov{display:flex;align-items:flex-start;justify-content:center}#dpsv .dpsw-k{margin:auto;flex:0 0 auto}'
    + '.dpsv-zeile{display:flex;align-items:center;gap:12px;border:1.5px solid #E5DECF;border-radius:12px;background:#fff;padding:11px 12px;margin:0 0 8px}'
    + '.dpsv-zeile[hidden]{display:none}'
    + '.dpsv-zeile .ic{flex:0 0 34px;height:34px;border-radius:9px;display:grid;place-items:center;background:#F4EFE4;color:#2A2727}'
    + '.dpsv-zeile .ic svg{width:17px;height:17px}'
    + '.dpsv-zeile .mitte{flex:1;min-width:0}'
    + '.dpsv-zeile b{display:block;font:600 14px "Space Grotesk",Inter,system-ui,sans-serif;color:#1d1b1b}'
    + '.dpsv-zeile small{display:block;font-size:12px;line-height:1.4;color:#6B6356}'
    + '.dpsv-pille{display:inline-flex;align-items:center;gap:5px;font:600 10px "JetBrains Mono",monospace;letter-spacing:.06em;text-transform:uppercase;border-radius:999px;padding:3px 8px;margin-top:4px;background:#F1ECE1;color:#6B6356}'
    + '.dpsv-pille::before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor}'
    + '.dpsv-pille.ok{background:rgba(63,165,108,.12);color:#2E7D52}'
    + '.dpsv-pille.paket{background:#F6F3EC;color:#8A8276}'
    + '.dpsv-pille.fehler{background:rgba(184,98,92,.12);color:#A04E48}'   /* v6250 · Statusfarbe Rot, nie tokenisiert */
    + '.dpsv-zeile[data-v="ki"] .dpsv-pille{text-transform:none;letter-spacing:.02em}'   /* v6250 · OpenAI ••••1234 nicht in Versalien */
    + '.dpsv-knopf{flex:0 0 auto;border:1.5px solid #0a0a0a;border-radius:9px;padding:8px 12px;font:600 12.5px Inter,system-ui,sans-serif;cursor:pointer;background:#0a0a0a;color:var(--wl-e8cc7a,#E8CC7A);min-height:0;white-space:nowrap}'
    + '.dpsv-knopf.leise{background:#fff;color:#2A2727;border-color:#D9D2C4}'
    + '.dpsv-knopf:hover{border-color:var(--wl-c9a84c,#C9A84C)}'
    + '.dpsv-zeile code{font:12px "JetBrains Mono",monospace;color:#2A2727;background:#F4EFE4;border-radius:6px;padding:1px 6px;display:inline-block;max-width:100%;overflow-wrap:anywhere}'   /* v6280 */
    + '.dpsv-knoepfe{flex:0 0 auto;display:flex;gap:6px}'
    + '.dpsv-satz{margin:0 0 12px;font-size:13px;line-height:1.5;color:#4A443B}'
    + '@media (max-width:560px){.dpsv-zeile{flex-wrap:wrap}.dpsv-zeile .mitte{flex:1 1 calc(100% - 50px)}.dpsv-knopf{width:100%}.dpsv-knoepfe{width:100%}.dpsv-knoepfe .dpsv-knopf{flex:1 1 0;width:auto}}';
  var VERB_IC = {
    claude: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/><path d="M9 10h6M12 7v6"/></svg>',
    hub: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/></svg>',
    vivi: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18M5 21V9l7-5 7 5v12M9 13h6M9 17h6"/></svg>',
    telegram: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 4 3 11l6 2 2 6 3-4 5 4z"/><path d="m9 13 7-5"/></svg>',
    immometrica: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19V9M10 19V5M16 19v-7M22 19H2"/></svg>',
    chatgpt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/><path d="M8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01"/></svg>',
    ki: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M18 15l.8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8z"/></svg>',
    /* v6280 · ViVi-Connector und Skill */
    vivimcp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18M5 21V9l7-5 7 5v12"/><path d="M10 14h4M12 12v4"/></svg>',
    skill: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>',
    api: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="14" r="4"/><path d="m11 11 9-9M16 6l3 3"/></svg>'
  };
  function verbZeile(id, titel, satz) {
    return '<div class="dpsv-zeile" data-v="' + id + '"><span class="ic" aria-hidden="true">' + VERB_IC[id] + '</span>'
      + '<span class="mitte"><b>' + esc(titel) + '</b><small>' + esc(satz) + '</small><span class="dpsv-pille" data-pille>Wird geprüft …</span></span>'
      + '<button type="button" class="dpsv-knopf leise" data-knopf>Öffnen</button></div>';
  }
  function zuEinstellungen(tab, feld) {
    try {
      var s = { zu: 'einstellungen', tab: tab }; if (feld) s.feld = feld;
      sessionStorage.setItem('dp_sprung', JSON.stringify(s));
      if (window.DpSprung && DpSprung.ausfuehren) { DpSprung.ausfuehren(); return; }
    } catch (e) {}
    if (typeof window.showSettings === 'function') window.showSettings(tab);
  }
  function verbindungen() {
    var alt = el('dpsv'); if (alt) alt.remove();
    wahlCss();
    if (!el('dpsv-css')) { var st = document.createElement('style'); st.id = 'dpsv-css'; st.textContent = VERB_CSS; document.head.appendChild(st); }
    var ov = document.createElement('div');
    ov.id = 'dpsv'; ov.className = 'dpsw-ov';
    ov.innerHTML = '<div class="dpsw-k" role="dialog" aria-modal="true" aria-labelledby="dpsv-t">'
      + '<div class="dpsw-brand"><span class="logo">Deal<b>Pilot</b></span><span class="tag">VERBINDUNGEN</span>'
      + '<button type="button" class="dpsw-x" data-zu aria-label="Schließen">' + WAHL_IC.x + '</button></div>'
      + '<div class="dpsw-hero"><div class="dpsw-kick">Konnektoren</div><h3 id="dpsv-t">Verbindungen</h3>'
      + '<p class="dpsw-dateien" style="white-space:normal">Was mit deinem Konto verbunden ist und wo du es einrichtest.</p></div>'
      + '<div class="dpsw-body">'
      + '<p class="dpsv-satz">Zugangsdaten trägst du nur in DealPilot ein, sie werden verschlüsselt gespeichert und nirgends angezeigt.</p>'
      + verbZeile('claude', 'Claude', 'DealPilot im Chat mit Claude, am Rechner und auf dem Handy.')
      + verbZeile('chatgpt', 'ChatGPT', 'Derselbe Connector in ChatGPT im Browser.')   /* v6250 */
      + verbZeile('ki', 'Eigener KI-Schlüssel', 'Pilot, Co-Pilot und Analysen über dein Konto bei OpenAI.')   /* v6250 · nur mit Vorschau ki_eigener_schluessel */
      + verbZeile('hub', 'Makler-Hub', 'Termine, Aufgaben und Mails, verknüpft mit deinem DealPilot-Konto.')
      + verbZeile('vivi', 'ViVi', 'Objektverwaltung: Objekte, Mieten und Darlehen abgleichen.')
      /* v6280 · Marcel 06.12.2026: den Skill „ausdrücklich auch unter Verbindungen“. Adresse und Download kommen aus
         mcp-apps.js (DpMcpApps.VIVI_MCP, DpMcpApps.skillZip), die Anleitung ist dieselbe wie dort. Nur mit Vorschau 'mcp'. */
      + '<div class="dpsv-zeile" data-v="vivimcp" hidden><span class="ic" aria-hidden="true">' + VERB_IC.vivimcp + '</span>'
      + '<span class="mitte"><b>ViVi in Claude/ChatGPT</b><small>Der eigene Connector von ViVi. Zusammen mit DealPilot prüft Claude Nebenkosten, Anlage V und Mieteingänge. Adresse: <code data-vivi-adr></code></small>'
      + '<span class="dpsv-pille" data-pille>Wird geprüft …</span></span>'
      + '<button type="button" class="dpsv-knopf leise" data-kopie-vivi>Adresse kopieren</button></div>'
      + '<div class="dpsv-zeile" data-v="skill" hidden><span class="ic" aria-hidden="true">' + VERB_IC.skill + '</span>'
      + '<span class="mitte"><b>Skill für Abrechnungen mit ViVi</b><small>Für Claude: Nebenkostenabrechnung prüfen, Anlage V vorbereiten, Mieteingänge gegen Soll, Jahresabschluss. In ChatGPT als Ablauf „Abrechnung mit ViVi“.</small></span>'
      + '<span class="dpsv-knoepfe"><a class="dpsv-knopf" data-skill-zip download="dealpilot-vivi-skill.zip" style="text-decoration:none;display:inline-flex;align-items:center;justify-content:center">Herunterladen</a>'
      + '<button type="button" class="dpsv-knopf leise" data-skill-anleitung>Anleitung</button></span></div>'
      + verbZeile('telegram', 'Telegram-Bot', 'Fragen und Quick-Checks unterwegs per Nachricht.')
      + verbZeile('immometrica', 'ImmoMetrica', 'Inserate aus Favoriten und Suchaufträgen übernehmen.')
      + verbZeile('api', 'API-Schlüssel', 'Eigene Anbindungen und Flow-Linien.')
      + '</div>'
      + '<div class="dpsw-fuss"><span class="dpsw-stand">Ein Klick öffnet die Stelle in den Einstellungen.</span><button type="button" class="dpsw-los" data-zu>Fertig</button></div>'
      + '</div>';
    document.body.appendChild(ov);
    var ziele = {};
    function setze(id, stand, text, knopf, ziel) {
      var z = ov.querySelector('[data-v="' + id + '"]'); if (!z) return;
      var p = z.querySelector('[data-pille]'), b = z.querySelector('[data-knopf]');
      p.className = 'dpsv-pille' + (stand === 'ok' ? ' ok' : stand === 'paket' ? ' paket' : stand === 'fehler' ? ' fehler' : '');
      p.textContent = text;
      b.textContent = knopf; b.classList.toggle('leise', stand === 'ok' || stand === 'paket');
      ziele[id] = ziel;
    }
    function status(e) { return e && (e.status || (/\b403\b/.test(String(e.message || '')) ? 403 : 0)); }
    function abruf(pfad) { return window.Auth && Auth.apiCall ? Auth.apiCall(pfad, {}) : Promise.reject(new Error('Auth fehlt')); }
    var konto = function (feld) { return { art: 'einst', tab: 'account', feld: feld }; };
    var paketZiel = { art: 'einst', tab: 'plan' };

    /* Claude und ChatGPT: nur mit Vorschau 'mcp'. v6250 · dieselbe Liste /mcp-zugaenge, getrennt nach Anbieter am
       gespeicherten Namen (Backend setzt bei ChatGPT „ChatGPT“ davor, mcpZugang.zugangsName, wie anbieterVon in mcp-apps.js).
       Alexa-Verbindungen zählen weder hier noch dort. */
    var cz = ov.querySelector('[data-v="claude"]'), gz = ov.querySelector('[data-v="chatgpt"]');
    if (cz) cz.hidden = true;
    if (gz) gz.hidden = true;
    function anbieterVon(n) { n = String(n || ''); return /alexa/i.test(n) ? 'alexa' : (/chatgpt|openai/i.test(n) ? 'chatgpt' : 'claude'); }
    function mcpStand(n) { return [n ? 'ok' : 'offen', n ? (n === 1 ? 'Verbunden' : n + ' Verbindungen') : 'Nicht verbunden', n ? 'Verwalten' : 'Einrichten']; }
    if (window.DpVorschau) DpVorschau.frei('mcp').then(function (f) {
      if (!f || !window.DpMcpApps || !cz) return;
      cz.hidden = false; if (gz) gz.hidden = false;
      abruf('/mcp-zugaenge').then(function (r) {
        var z = (r && r.zugaenge) || [];
        var nc = z.filter(function (x) { return anbieterVon(x.client_name) === 'claude'; }).length;
        var ng = z.filter(function (x) { return anbieterVon(x.client_name) === 'chatgpt'; }).length;
        var a = mcpStand(nc), b = mcpStand(ng);
        setze('claude', a[0], a[1], a[2], { art: 'claude' });
        setze('chatgpt', b[0], b[1], b[2], { art: 'chatgpt' });
      }).catch(function () {
        setze('claude', 'offen', 'Stand nicht lesbar', 'Anleitung', { art: 'claude' });
        setze('chatgpt', 'offen', 'Stand nicht lesbar', 'Anleitung', { art: 'chatgpt' });
      });
    });
    /* v6250 · Eigener KI-Schlüssel (Einstellungen › KI-Anbieter, js/ki-schluessel.js): nur mit Vorschau
       ki_eigener_schluessel, sonst bleibt die Zeile weg (die Route antwortet dann ohnehin 403). Gelesen wird nur der
       Stand, den der Reiter selbst zeigt: Anbieter, Endung ••••1234 und Status, nie der Schlüssel. */
    var kz = ov.querySelector('[data-v="ki"]');
    if (kz) kz.hidden = true;
    var KI_STAND = { ok: ['ok', 'gültig'], ungeprueft: ['offen', 'noch nicht geprüft'], ungueltig: ['fehler', 'abgelehnt'], guthaben: ['fehler', 'kein Guthaben'] };
    if (window.DpVorschau) DpVorschau.frei('ki_eigener_schluessel').then(function (f) {
      if (!f || !kz) return;
      kz.hidden = false;
      var ziel = { art: 'einst', tab: 'ki_anbieter' };
      abruf('/ki-schluessel').then(function (r) {
        var s = r && r.schluessel;
        if (!s) { setze('ki', 'offen', 'Kein Schlüssel', 'Verwalten', ziel); return; }
        var st = KI_STAND[s.status] || ['offen', String(s.status || '')];
        setze('ki', st[0], (s.anbieter === 'openai' || !s.anbieter ? 'OpenAI' : String(s.anbieter)) + ' ' + String(s.endung || '') + ', ' + st[1], 'Verwalten', ziel);
      }).catch(function () { setze('ki', 'offen', 'Stand nicht lesbar', 'Verwalten', ziel); });
    });
    abruf('/hub/status').then(function (r) {
      var imPaket = !!(r && r.paket && r.paket.makler_hub);
      if (r && r.verbunden) setze('hub', 'ok', 'Verknüpft', 'Hub öffnen', { art: 'url', url: HUB_SEITE });
      else if (imPaket) setze('hub', 'offen', 'Nicht verknüpft', 'Im Hub anmelden', { art: 'url', url: HUB_SEITE });
      else setze('hub', 'paket', 'Nicht in deinem Paket', 'Paket ansehen', paketZiel);
    }).catch(function () { setze('hub', 'offen', 'Stand nicht lesbar', 'Paket ansehen', paketZiel); });
    /* v6280 · ViVi-Connector und Skill: sichtbar mit Vorschau 'mcp' und geladenem mcp-apps.js. Die Pille der Connector-Zeile
       sagt, ob ViVi in DealPilot verbunden ist (dieselbe Antwort von /vivi/verbindung wie die ViVi-Zeile, kein zweiter Abruf). */
    var vmz = ov.querySelector('[data-v="vivimcp"]'), skz = ov.querySelector('[data-v="skill"]');
    function viviPille(t, ok) { var p = vmz && vmz.querySelector('[data-pille]'); if (p) { p.className = 'dpsv-pille' + (ok ? ' ok' : ''); p.textContent = t; } }
    if (window.DpVorschau) DpVorschau.frei('mcp').then(function (f) {
      var M = window.DpMcpApps;
      if (!f || !M || !M.skillZip || !vmz || !skz) return;
      vmz.querySelector('[data-vivi-adr]').textContent = M.VIVI_MCP;
      skz.querySelector('[data-skill-zip]').setAttribute('href', M.skillZip);
      vmz.hidden = false; skz.hidden = false;
    });
    abruf('/vivi/verbindung').then(function (r) {
      var ja = !!(r && r.vivi && r.vivi.exists);
      setze('vivi', ja ? 'ok' : 'offen', ja ? 'Verbunden' : 'Nicht verbunden', ja ? 'Verwalten' : 'Einrichten', konto('pk-vivi-host'));
      viviPille(ja ? 'ViVi in DealPilot verbunden' : 'ViVi in DealPilot nicht verbunden', ja);
    }).catch(function (e) {
      if (status(e) === 403) { setze('vivi', 'paket', 'Ab Investor', 'Paket ansehen', paketZiel); viviPille('ViVi in DealPilot ab Investor', false); }
      else { setze('vivi', 'offen', 'Stand nicht lesbar', 'Öffnen', konto('pk-vivi-host')); viviPille('Stand nicht lesbar', false); }
    });
    abruf('/telegram/status').then(function (r) {
      var ja = !!(r && r.verbunden), bot = !!(r && r.bot_bereit);
      setze('telegram', ja ? 'ok' : 'offen', ja ? 'Verbunden' : bot ? 'Bot da, Chat nicht verbunden' : 'Nicht eingerichtet', ja ? 'Verwalten' : 'Einrichten', konto('dp-telegram-host'));
    }).catch(function () { setze('telegram', 'offen', 'Stand nicht lesbar', 'Öffnen', konto('dp-telegram-host')); });
    abruf('/immometrica/credentials').then(function (r) {
      var ja = !!(r && r.immometrica && r.immometrica.exists);
      setze('immometrica', ja ? 'ok' : 'offen', ja ? 'Token hinterlegt' : 'Kein Token', ja ? 'Verwalten' : 'Einrichten', konto('anbieter-host'));
    }).catch(function () { setze('immometrica', 'offen', 'Stand nicht lesbar', 'Öffnen', konto('anbieter-host')); });
    abruf('/api-keys/').then(function (r) {
      var jetzt = Date.now();
      var n = ((r && r.keys) || []).filter(function (k) { return !k.revoked_at && (!k.expires_at || new Date(k.expires_at).getTime() > jetzt); }).length;
      setze('api', n ? 'ok' : 'offen', n ? (n === 1 ? '1 aktiver Schlüssel' : n + ' aktive Schlüssel') : 'Kein Schlüssel', n ? 'Verwalten' : 'Einrichten', konto('dp-apikey-host'));
    }).catch(function (e) {
      if (status(e) === 403) setze('api', 'paket', 'Nicht in deinem Paket', 'Paket ansehen', paketZiel);
      else setze('api', 'offen', 'Stand nicht lesbar', 'Öffnen', konto('dp-apikey-host'));
    });

    function escTaste(e) { if (e.key === 'Escape' && el('dpsv') === ov) { e.stopPropagation(); zu(); } }
    function zu() { ov.remove(); document.removeEventListener('keydown', escTaste, true); }
    document.addEventListener('keydown', escTaste, true);
    ov.addEventListener('click', function (e) {
      if (e.target.closest('[data-zu]')) { zu(); return; }
      /* v6280 · ViVi-Adresse kopieren (Fenster bleibt offen), Skill-Anleitung im Fenster von mcp-apps.js */
      var kv = e.target.closest('[data-kopie-vivi]');
      if (kv) {
        var adr = (window.DpMcpApps && DpMcpApps.VIVI_MCP) || '';
        var fertig = function () { kv.textContent = 'Kopiert'; setTimeout(function () { kv.textContent = 'Adresse kopieren'; }, 1800); };
        /* ohne Zugriff auf die Zwischenablage (Rechte, altes Gerät) die Adresse markieren statt eines blockierenden prompt() */
        var markieren = function () {
          try { var c = ov.querySelector('[data-vivi-adr]'), rg = document.createRange(); rg.selectNodeContents(c); var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(rg); } catch (y) {}
          kv.textContent = 'Markiert, jetzt kopieren'; setTimeout(function () { kv.textContent = 'Adresse kopieren'; }, 2500);
        };
        try { navigator.clipboard.writeText(adr).then(fertig, markieren); } catch (x) { markieren(); }
        return;
      }
      if (e.target.closest('[data-skill-anleitung]')) { zu(); if (window.DpMcpApps && DpMcpApps.anleitung) DpMcpApps.anleitung('skill'); return; }
      if (e.target.closest('[data-skill-zip]')) return;   /* Download über den Link selbst */
      var b = e.target.closest('[data-knopf]'); if (!b) return;
      var id = b.closest('[data-v]').getAttribute('data-v'), z = ziele[id];
      if (!z) return;   /* Stand noch nicht da */
      if (z.art === 'url') { window.open(z.url, '_blank', 'noopener'); return; }
      zu();
      if (z.art === 'claude') { if (window.DpMcpApps && DpMcpApps.anleitung) DpMcpApps.anleitung(); return; }
      if (z.art === 'chatgpt') { if (window.DpMcpApps && DpMcpApps.anleitung) DpMcpApps.anleitung('chatgpt'); return; }   /* v6250 */
      zeigen(false);
      zuEinstellungen(z.tab, z.feld);
    });
  }

  function inImport(dateien) {
    var t0 = Date.now();
    (function warte() {
      var inp = el('oabi-input');
      if (!inp) { if (Date.now() - t0 < 10000) setTimeout(warte, 150); return; }
      try {
        var dt = new DataTransfer(); dateien.forEach(function (f) { dt.items.add(f); });
        inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true }));
      } catch (e) { /* ältere Browser: Fenster ist offen, Dateien dort erneut wählen */ }
    })();
  }

  function alsObjekt(dateien, nutzung) {
    var vorher = window._currentObjKey || null, t0 = Date.now();
    if (typeof window.setMainView === 'function') window.setMainView('single');
    var r = null;
    try { if (typeof window.newObj === 'function') r = window.newObj({ ohneAuswahl: true }); } catch (e) { r = null; }
    function danach() {
      if (nutzung === 'eigen') { try { if (window.DpNutzungAnlegen && DpNutzungAnlegen.setzen) DpNutzungAnlegen.setzen('eigen'); } catch (e) {} }
      (function warten() {
        var neu = window._currentObjKey && window._currentObjKey !== vorher && !window._dpEmptyCardSaving;
        if (!neu) { if (Date.now() - t0 < 20000) setTimeout(warten, 200); return; }
        try {
          if (!(window.ObjectActions && typeof window.ObjectActions.openImport === 'function')) return;
          window.ObjectActions.openImport(null, {});
          inImport(dateien);
        } catch (e) {}
      })();
    }
    if (r && typeof r.then === 'function') r.then(danach, danach); else danach();
  }

  function alsQuickCheck(dateien) {
    aktion('quickcheck');
    var t0 = Date.now(), geladen = 0;
    (function warte() {
      if (Date.now() - t0 > 20000) return;
      var f = el('qc-v17-frame'), bereit = false;
      try { bereit = !!(f && f.contentWindow && f.contentDocument && f.contentDocument.readyState === 'complete' && /quickcheck-app/.test(f.contentWindow.location.href)); } catch (e) {}
      if (!bereit || !document.body.classList.contains('qc-standalone-active')) { geladen = 0; return setTimeout(warte, 200); }
      if (!geladen) geladen = Date.now();
      if (Date.now() - geladen < 800) return setTimeout(warte, 200);   /* der Quick-Check lädt beim Öffnen neu: erst ruhig, dann senden */
      try { window.postMessage({ source: 'dp-qc', type: 'qc-import-pdf' }, location.origin); } catch (e) { return; }
      inImport(dateien);
    })();
  }

  function dateienNehmen(liste) {
    var dateien = Array.prototype.slice.call(liste || []).filter(function (f) { return f && /pdf|image\//i.test(f.type || '') || /\.(pdf|jpe?g|png|webp)$/i.test((f && f.name) || ''); });
    if (!dateien.length) { status('Bitte PDFs oder Fotos (JPG, PNG, WEBP) wählen.'); return; }
    status(dateien.length === 1 ? '1 Datei bereit.' : dateien.length + ' Dateien bereit.');
    wahl(dateien, function (g) {
      zeigen(false);
      if (g.ziel === 'qc') alsQuickCheck(dateien);
      else alsObjekt(dateien, g.nutzung);
    });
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
      if (w === 'video') { vtErledigt(); window.open(SITE + '/videothek.html', '_blank', 'noopener'); return; }
      if (w === 'vt-v' || w === 'vt-alle') { vtErledigt(); window.open(SITE + '/videothek.html' + (b.getAttribute('data-vt') || ''), '_blank', 'noopener'); return; }   /* v6260 */
      if (w === 'vt-zu') { vtErledigt(); return; }
      if (w === 'profil') { try { if (typeof window.showSettings === 'function') window.showSettings('standardwerte'); } catch (x) {} return; }   /* v6260 · derselbe Weg wie erststart.js */
      if (w === 'claude') { if (window.DpMcpApps && DpMcpApps.anleitung) DpMcpApps.anleitung('beide'); return; }   /* start-ki-1 */
      if (w === 'chatgpt') { if (window.DpMcpApps && DpMcpApps.anleitung) DpMcpApps.anleitung('chatgpt'); return; }   /* v6250 */
      if (w === 'verbindungen') { verbindungen(); return; }
      if (w === 'hilfe') { if (typeof window.showHelp === 'function') window.showHelp(); return; }
      zeigen(false);
      if (w === 'neu') { if (typeof window.setMainView === 'function') window.setMainView('single'); aktion('new'); }
      else if (w === 'qb') aktion('quickcheck');
      else if (w === 'bestand') aktion(hatBestand() ? 'cockpit' : 'view-all');
      else if (w === 'partner') aktion('partner-cockpit');
      else if (w === 'leer' && typeof window.setMainView === 'function') window.setMainView('single');
    });
  }

  /* ── v6260 · Videothek-Empfehlung ─────────────────────────────────────────────────────────────────────────────── */
  var VT_KEY = 'start_videothek', VT_QUELLE = 'landing/assets/videothek/videos.json?v=landing-videothek-29';
  var VT_WAHL = {
    /* vid-1207 · Marcel 07.12.: „Einrichten: die ersten Schritte“ zuerst. Gezeigt werden die ersten DREI, die videos.json
       fertig führt (nicht geplant): solange das neue Video fehlt, bleibt es bei Ü1, Ü2 und Modul 03 wie seit v6290. */
    investor: ['ueberblick-0-einrichten', 'ueberblick-1-quick-boarding', 'ueberblick-2-objekt-bis-investment-pdf', 'modul-03-datenaufnahme-vier-wege'],
    partner: ['partner-1', 'partner-2', 'partner-3']
  };
  var vtZwingend = false;   /* aus der Pilot-Hilfe zurückgeholt: auch für ältere Konten zeigen */
  function sitzung() { try { return (window.Auth && Auth.getSession && Auth.getSession()) || null; } catch (e) { return null; } }
  function neuesKonto() {
    var s = sitzung(), t = s && s.createdAt ? Date.parse(s.createdAt) : NaN;
    return Number.isFinite(t) && (Date.now() - t) < 30 * 864e5;
  }
  function apiDa() { try { return !!(window.Auth && Auth.apiCall && (!Auth.isApiMode || Auth.isApiMode())); } catch (e) { return false; } }
  /** Stand der Hinweise am Konto (Server gewinnt), sonst der Browser. → Promise<{}> */
  function hinweiseLesen() {
    var lokal = {}; try { lokal = JSON.parse(localStorage.getItem('dp_hinweise') || '{}') || {}; } catch (e) {}
    if (!apiDa()) return Promise.resolve(lokal);
    return Auth.apiCall('/user-settings/hinweise').then(function (r) { return (r && r.wert && typeof r.wert === 'object') ? r.wert : lokal; }, function () { return lokal; });
  }
  /** Einen Schlüssel setzen oder löschen, die übrigen Hinweise bleiben (frisch gelesen, gemischt geschrieben). */
  function hinweisSetzen(an) {
    return hinweiseLesen().then(function (h) {
      h = h || {};
      if (an) h[VT_KEY] = true; else delete h[VT_KEY];
      try { localStorage.setItem('dp_hinweise', JSON.stringify(h)); } catch (e) {}
      var w = apiDa() ? Auth.apiCall('/user-settings/hinweise', { method: 'PUT', body: { wert: h } }).catch(function () {}) : Promise.resolve();
      return w.then(function () { try { if (window.DpHinweise && DpHinweise.laden) DpHinweise.laden(); } catch (e) {} });
    });
  }
  function vtErledigt() {
    vtZwingend = false;
    var v = el('dps-vt'); if (v) { v.hidden = true; v.innerHTML = ''; }
    hinweisSetzen(true);
  }
  function minuten(s) { var m = Math.max(1, Math.round((Number(s) || 0) / 60)); return m + ' Min.'; }
  function vtHtml(liste, partner) {
    return '<button type="button" class="dps-vt-x" data-dps="vt-zu" aria-label="Hinweis schließen">' + IC.x + '</button>'
      + '<div class="dps-vt-kopf"><span class="dps-ic">' + IC.video + '</span><span><b>Erst mal reinschauen: die Videothek</b>'
      + '<small>' + (partner ? 'Drei Videos für den Einstieg als Partner. So arbeitest du mit deinen Kunden in DealPilot.' : 'Drei Videos für den Einstieg. So sieht ein Objekt vom Exposé bis zum fertigen Investment-PDF aus.') + '</small></span></div>'
      + '<div class="dps-vt-liste">' + liste.map(function (v) {
          return '<button type="button" class="dps-vt-v" data-dps="vt-v" data-vt="?v=' + esc(encodeURIComponent(v.id)) + '">'
            + '<span class="dps-vt-bild">' + (v.poster ? '<img src="' + esc(v.bild) + '" alt="" loading="lazy" decoding="async">' : '')
            + '<span class="dps-vt-play">' + IC.play + '</span><span class="dps-vt-dauer">' + esc(minuten(v.dauer_ton || v.dauer)) + '</span></span>'
            + '<span class="dps-vt-text"><b>' + esc(v.titel) + '</b><small>' + esc(v.unterzeile || v.nutzen || '') + '</small></span></button>';
        }).join('') + '</div>'
      + '<div class="dps-vt-fuss"><span>Echte Aufnahmen aus der App, mit Sprecher.</span>'
      + '<button type="button" class="dps-vt-alle" data-dps="vt-alle" data-vt="' + (partner ? '#reihe-partner' : '') + '">Alle Videos</button></div>';
  }
  function vtFuellen(box) {
    var ziel = box.querySelector('#dps-vt'); if (!ziel) return;
    if (!vtZwingend && !neuesKonto()) return;   /* bestehende Konten: keine Kachel */
    var partner = istPartner();
    Promise.all([vtZwingend ? Promise.resolve({}) : hinweiseLesen(), fetch(VT_QUELLE, { credentials: 'same-origin' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })])
      .then(function (e) {
        if (!vtZwingend && e[0] && e[0][VT_KEY] === true) return;
        var D = e[1] || {}, alle = (D.videos || []).filter(function (v) { return v && v.datei && !v.geplant; });
        var basis = 'landing/' + (D.basis_bilder || 'assets/videothek/');
        var liste = VT_WAHL[partner ? 'partner' : 'investor'].map(function (id) { return alle.filter(function (v) { return v.id === id; })[0]; }).filter(Boolean).slice(0, 3);   /* vid-1207 · höchstens drei */
        if (liste.length < 3) {   /* umbenannt oder entfernt: mit der Reihe auffüllen, nie erfinden */
          alle.filter(function (v) { return v.kategorie === (partner ? 'partner' : 'ueberblick') && liste.indexOf(v) < 0 && v.dauer < 900; }).forEach(function (v) { if (liste.length < 3) liste.push(v); });
        }
        if (!liste.length || !el('dps-vt') || el('dps-vt') !== ziel) return;
        liste.forEach(function (v) { v.bild = basis + v.poster + '?v=v3650'; });
        ziel.innerHTML = vtHtml(liste, partner);
        ziel.hidden = false;
      }).catch(function () { /* ohne Liste keine Kachel, die Kachel Videothek unten bleibt */ });
  }
  /* Pilot-Hilfe › „Einstiegsvideos“: Hinweis am Konto zurücksetzen und den Start mit der Kachel öffnen */
  window.dpStartVideothek = function () {
    vtZwingend = true;
    hinweisSetzen(false);
    if (typeof window.setMainView === 'function') { try { window.setMainView('single'); } catch (e) {} }
    zeigen(true);
  };

  function behaelter() {
    var box = el(ID); if (box) return box;
    var tabs = document.querySelector('nav.tabs'); if (!tabs || !tabs.parentNode) return null;
    box = document.createElement('section'); box.id = ID; box.setAttribute('aria-label', 'Start');
    tabs.parentNode.insertBefore(box, tabs.nextSibling);
    return box;
  }

  var offen = false;
  var kopfAlt = null;   /* v7690 · Text der Kopfzeile vor dem Start */
  function zeigen(an) {
    css();
    var box = behaelter(); if (!box) return;
    if (an) {
      try { if (window.DealPilotAnsichten) window.DealPilotAnsichten.abraeumen('start'); } catch (e) {}
      /* start-wahl-1 · Marcel 04.12.2026: „wenn wir runterscrollen, kommt das QuickBoarding. Das soll so nicht sein.“
         Gemessen: Quick Boarding offen, dann Start. abraeumen() setzt #s-quick inline auf display:none, aber
         style.css (V63.76) zeigt es mit body.qc-standalone-active #s-quick{display:block !important} weiter, direkt
         unter dem Start (iframe 2.304 px hoch). Der Modus selbst wird verlassen, wie partner-kunden.js und
         marktbericht-view.js es beim Öffnen ihres Arbeitsbereichs tun. */
      try { if (document.body.classList.contains('qc-standalone-active') && typeof window.exitQuickCheckMode === 'function') window.exitQuickCheckMode(); } catch (e) {}
      box.innerHTML = html(); verdrahten(box); vtFuellen(box);
      /* v7590 · Marcel 12.12.2026 „1. ja … 5. für alle“: eigener Block mit acht fertigen Fragen für Claude und ChatGPT, für alle Konten */
      try { if (window.DpPromptAuswahl && DpPromptAuswahl.einsetzen) DpPromptAuswahl.einsetzen(el('dps-prompts')); } catch (e) {}
      if (window.DpVorschau) DpVorschau.frei('mcp').then(function (f) { if (!f || !window.DpMcpApps) return; ['claude', 'chatgpt'].forEach(function (k) { var c = box.querySelector('[data-dps="' + k + '"]'); if (c) c.hidden = false; }); });   /* v6250 · ChatGPT dazu */
      box.classList.add('an'); offen = true;
      document.documentElement.setAttribute('data-dp-start', '1');
      /* v7690 · Marcel 12.12.2026 („ja änder das“): die Kopfzeile sagte auf dem Start „Neues Objekt“. Auf dem Start heißt sie
         „Start“, beim Verlassen kommt der alte Text zurück, sofern ihn niemand inzwischen neu gesetzt hat. */
      try { var ho = document.getElementById('hdr-obj'); if (ho && ho.textContent !== 'Start') { kopfAlt = ho.textContent; ho.textContent = 'Start'; } } catch (e) {}
      try { window.scrollTo(0, 0); } catch (e) {}
    } else {
      box.classList.remove('an'); offen = false;
      document.documentElement.removeAttribute('data-dp-start');
      try { var hz = document.getElementById('hdr-obj'); if (hz && hz.textContent === 'Start' && kopfAlt != null) hz.textContent = kopfAlt; kopfAlt = null; } catch (e) {}
    }
  }

  /* Register: wer eine andere Hauptansicht öffnet, räumt den Start weg */
  function anmelden() {
    if (!window.DealPilotAnsichten) return false;
    window.DealPilotAnsichten.melde('start', function () { if (offen) zeigen(false); });
    return true;
  }
  if (!anmelden()) document.addEventListener('DOMContentLoaded', anmelden);

  /* start-wahl-1a · die Gegenrichtung: Quick Boarding über das Menü (sbActionsAction('quickcheck')) oder direkt
     enterQuickCheckMode() geht NICHT durch das Register DealPilotAnsichten, der Start blieb offen und das Boarding
     stand darunter (gemessen: Start 986 px hoch, #s-quick ab 1.045 px). Wer den Quick-Check-Modus einschaltet,
     setzt body.qc-standalone-active (ui.js), daran räumt der Start sich weg. Beobachtet wird die Klasse, nicht
     die Funktion, weil sidebar-collapse.js enterQuickCheckMode umhüllt und weitere Hüllen dazukommen können. */
  function qcWache() {
    if (!document.body || typeof MutationObserver !== 'function') return;
    new MutationObserver(function () {
      if (offen && document.body.classList.contains('qc-standalone-active')) zeigen(false);
    }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }
  if (document.body) qcWache(); else document.addEventListener('DOMContentLoaded', qcWache);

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
  /* v7660 · Marcel 12.12.2026: „beim Laden zeigt die App oft das alte UI und auch Tab Objekt oder Quickcheck“. Gemessen:
     bis zum Start (load + 1,8 s) stand der Reiter „Objekt & Fotos“ sichtbar da. Der Kopf von index.html setzt deshalb
     html[data-dp-start-wartet] und blendet Reiter und Arbeitsfläche aus (visibility, Layout bleibt). Aufgehoben wird er
     hier, sobald entschieden ist, ob der Start kommt, spätestens nach 12 s im Kopf selbst. */
  function wartenAus() { try { document.documentElement.removeAttribute('data-dp-start-wartet'); } catch (e) {} }
  function beimStart() {
    if (geprueft) return;
    try { beimStartEntscheiden(); } finally { wartenAus(); }
  }
  function beimStartEntscheiden() {
    if (!angemeldet() || sonderaufruf()) { geprueft = true; return; }
    if (window._currentObjKey) { geprueft = true; return; }
    /* Quick-Check-Modus, Cockpit oder Tabelle schon offen? Dann nicht dazwischen */
    var qc = document.querySelector('body.qc-standalone-active');   /* start-wahl-1 · die alte Liste (.sec.qc-standalone-active, body.qc-mode) traf nie: die Klasse sitzt am body */
    var ao = el('all-objects-main');
    if (qc || (ao && ao.style.display === 'block')) { geprueft = true; return; }
    geprueft = true; zeigen(true);
  }
  window.addEventListener('load', function () { setTimeout(beimStart, 1800); });
  /* Kommt doch noch ein Objekt (Deep-Link, Übernahme), weg mit dem Start */
  window.addEventListener('dp:object-ready', function () {
    wartenAus();   /* v7660 · ein Objekt kommt: sofort zeigen */
    if (!offen) return;
    setTimeout(function () { if (offen && window._currentObjKey) { zeigen(false); if (typeof window.setMainView === 'function') window.setMainView('single'); } }, 50);
  });

  window.DpStartbereich = { VERSION: 'v6280', oeffnen: function () { zeigen(true); }, schliessen: function () { zeigen(false); }, offen: function () { return offen; } };
})();

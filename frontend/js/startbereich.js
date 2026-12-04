/* startbereich.js · v5660, start-wahl-1 — „Womit willst du starten?“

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
     Videothek                → dealpilot.immo/videothek.html (eigener Tab)
     Zuletzt bearbeitet       → loadSaved(key) der Karten in der Seitenleiste (storage.js), nach data-updated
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
      + '<p>PDFs oder Fotos, auch mehrere auf einmal. Danach fragt DealPilot, ob du vermieten oder selbst nutzen willst und ob ein Objekt oder nur ein Quick-Check entstehen soll. Übernommen wird nur, was du auswählst.</p>'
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
  var WAHL_CSS = '.dpsw-ov{position:fixed;inset:0;z-index:2147482400;display:grid;place-items:center;padding:16px;background:rgba(5,5,5,.66);overflow:auto}'
    + '.dpsw-k{width:min(540px,100%);background:#0E0D0B;border:1px solid color-mix(in srgb,var(--wl-c9a84c,#C9A84C) 28%,transparent);border-radius:14px;padding:20px 22px 22px;color:#F2EDE3;box-shadow:0 24px 60px rgba(0,0,0,.55);position:relative;overflow:hidden;font-family:Inter,system-ui,sans-serif}'
    + '.dpsw-k::before{content:"";position:absolute;left:0;right:0;top:0;height:3px;background:linear-gradient(110deg,var(--wl-e8cc7a,#E8CC7A),var(--wl-c9a84c,#C9A84C) 55%,var(--wl-b8932f,#b8932f))}'
    + '.dpsw-eye{font:600 10px "JetBrains Mono",monospace;letter-spacing:.14em;text-transform:uppercase;color:var(--wl-c9a84c,#C9A84C);margin:2px 0 6px}'
    + '.dpsw-kopf{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:2px}'
    + '.dpsw-kopf b{font-family:"Space Grotesk",system-ui,sans-serif;font-size:20px;font-weight:600;color:#FDFCFA;line-height:1.2}'
    + '.dpsw-x{border:0;background:transparent;font-size:24px;line-height:1;cursor:pointer;color:#8C8578;padding:0 4px}'
    + '.dpsw-x:hover{color:#FDFCFA}'
    + '.dpsw-dateien{margin:2px 0 14px;font-size:12.5px;color:#A39C8F;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
    + '.dpsw-frage{margin:14px 0 8px;font:600 10.5px "JetBrains Mono",monospace;letter-spacing:.1em;text-transform:uppercase;color:#C9C1B3}'
    + '.dpsw-wahl{display:grid;grid-template-columns:1fr 1fr;gap:10px}'
    + '.dpsw-wahl button{font:600 15px Inter,sans-serif;padding:13px 14px;border-radius:10px;cursor:pointer;text-align:left;border:1px solid rgba(242,237,227,.14);background:rgba(242,237,227,.03);color:#FDFCFA;line-height:1.25}'
    + '.dpsw-wahl button small{display:block;font-weight:400;font-size:11.5px;color:#A39C8F;margin-top:5px}'
    + '.dpsw-wahl button:hover:not(:disabled),.dpsw-wahl button:focus-visible{border-color:color-mix(in srgb,var(--wl-c9a84c,#C9A84C) 60%,transparent);outline:none}'
    + '.dpsw-wahl button.ist{border-color:var(--wl-c9a84c,#C9A84C);background:color-mix(in srgb,var(--wl-c9a84c,#C9A84C) 12%,transparent)}'
    + '.dpsw-wahl button:disabled{opacity:.42;cursor:not-allowed}'
    + '.dpsw-satz{margin:8px 0 0;font-size:12px;line-height:1.45;color:#A39C8F;min-height:0}'
    + '.dpsw-fuss{display:flex;justify-content:flex-end;margin-top:18px}'
    + '.dpsw-los{border:0;border-radius:10px;padding:11px 20px;font:600 14px Inter,system-ui,sans-serif;cursor:pointer;color:#1a1712;background:linear-gradient(110deg,var(--wl-e8cc7a,#E8CC7A),var(--wl-c9a84c,#C9A84C) 55%,var(--wl-b8932f,#b8932f))}'
    + '.dpsw-los:disabled{opacity:.4;cursor:not-allowed}'
    + '@media (max-width:480px){.dpsw-wahl{grid-template-columns:1fr}.dpsw-k{padding:18px 16px 18px}.dpsw-los{width:100%}}';

  function wahlCss() {
    if (el('dpsw-css')) return;
    var s = document.createElement('style'); s.id = 'dpsw-css'; s.textContent = WAHL_CSS; document.head.appendChild(s);
  }

  /** Fenster mit zwei Fragen. weiter({ nutzung: 'vermieten'|'eigen', ziel: 'objekt'|'qc' }), bei × oder Esc gar nicht. */
  function wahl(dateien, weiter) {
    var alt = el('dpsw'); if (alt) alt.remove();
    wahlCss();
    var namen = dateien.map(function (f) { return f.name; }).join(', ');
    var ov = document.createElement('div');
    ov.id = 'dpsw'; ov.className = 'dpsw-ov';
    ov.innerHTML = '<div class="dpsw-k" role="dialog" aria-modal="true" aria-label="Was hast du mit den Unterlagen vor?">'
      + '<div class="dpsw-eye">Pre-Flight · Start</div>'
      + '<div class="dpsw-kopf"><b>Was hast du vor?</b><button type="button" class="dpsw-x" aria-label="Schließen">×</button></div>'
      + '<p class="dpsw-dateien" title="' + esc(namen) + '">' + (dateien.length === 1 ? '1 Datei: ' : dateien.length + ' Dateien: ') + esc(namen) + '</p>'
      + '<div class="dpsw-frage">Wofür ist das Objekt?</div>'
      + '<div class="dpsw-wahl" data-frage="nutzung">'
      + '<button type="button" data-w="vermieten">Vermieten<small>Kapitalanlage mit Rendite, Cashflow und Investor-Score</small></button>'
      + '<button type="button" data-w="eigen">Selbst nutzen<small>Eigenes Zuhause mit Haus-Score und Leistbarkeit</small></button>'
      + '</div><p class="dpsw-satz" data-satz="nutzung"></p>'
      + '<div class="dpsw-frage">Was möchtest du machen?</div>'
      + '<div class="dpsw-wahl" data-frage="ziel">'
      + '<button type="button" data-w="objekt">Komplettes Objekt anlegen<small>Neues Objekt, die Werte aus den Unterlagen übernimmst du selbst</small></button>'
      + '<button type="button" data-w="qc">Nur Quick-Check<small>Schnelles Urteil mit den ausgelesenen Werten, speichern geht später</small></button>'
      + '</div><p class="dpsw-satz" data-satz="ziel"></p>'
      + '<div class="dpsw-fuss"><button type="button" class="dpsw-los" disabled>Weiter</button></div>'
      + '</div>';
    document.body.appendChild(ov);
    var w = { nutzung: null, ziel: null }, eigFrei = false;
    function knopf(frage, wert) { return ov.querySelector('[data-frage="' + frage + '"] [data-w="' + wert + '"]'); }
    function satz(frage, t) { var s = ov.querySelector('[data-satz="' + frage + '"]'); if (s) s.textContent = t || ''; }
    function zeichnen() {
      var eig = knopf('nutzung', 'eigen'), qc = knopf('ziel', 'qc');
      eig.disabled = !eigFrei;
      if (!eigFrei && w.nutzung === 'eigen') w.nutzung = null;
      satz('nutzung', eigFrei ? '' : 'Selbst nutzen ist in deinem Konto noch nicht freigeschaltet.');
      qc.disabled = w.nutzung === 'eigen';
      if (qc.disabled && w.ziel === 'qc') w.ziel = null;
      satz('ziel', w.nutzung === 'eigen' ? 'Den Quick-Check gibt es für Kapitalanlagen. Für dein Zuhause legst du das Objekt an, dort stehen Haus-Score und Leistbarkeit.' : '');
      ov.querySelectorAll('.dpsw-wahl button').forEach(function (b) {
        var f = b.parentNode.getAttribute('data-frage');
        b.classList.toggle('ist', w[f] === b.getAttribute('data-w'));
        b.setAttribute('aria-pressed', w[f] === b.getAttribute('data-w') ? 'true' : 'false');
      });
      ov.querySelector('.dpsw-los').disabled = !(w.nutzung && w.ziel);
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
      var b = e.target.closest ? e.target.closest('.dpsw-wahl button') : null;
      if (!b || b.disabled) return;   /* Klick daneben schließt nicht */
      w[b.parentNode.getAttribute('data-frage')] = b.getAttribute('data-w');
      zeichnen();
    });
    zeichnen();
    try { knopf('nutzung', 'vermieten').focus(); } catch (e) {}
    try {
      if (window.DpVorschau) DpVorschau.frei('eigennutzer').then(function (f) { eigFrei = !!f; if (el('dpsw') === ov) zeichnen(); });
    } catch (e) {}
  }

  /* Dateien in das Einlese-Fenster legen, sobald es offen ist (dasselbe Feld #oabi-input wie beim Wählen dort) */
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
      /* start-wahl-1 · Marcel 04.12.2026: „wenn wir runterscrollen, kommt das QuickBoarding. Das soll so nicht sein.“
         Gemessen: Quick Boarding offen, dann Start. abraeumen() setzt #s-quick inline auf display:none, aber
         style.css (V63.76) zeigt es mit body.qc-standalone-active #s-quick{display:block !important} weiter, direkt
         unter dem Start (iframe 2.304 px hoch). Der Modus selbst wird verlassen, wie partner-kunden.js und
         marktbericht-view.js es beim Öffnen ihres Arbeitsbereichs tun. */
      try { if (document.body.classList.contains('qc-standalone-active') && typeof window.exitQuickCheckMode === 'function') window.exitQuickCheckMode(); } catch (e) {}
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
  function beimStart() {
    if (geprueft) return;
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
    if (!offen) return;
    setTimeout(function () { if (offen && window._currentObjKey) { zeigen(false); if (typeof window.setMainView === 'function') window.setMainView('single'); } }, 50);
  });

  window.DpStartbereich = { VERSION: 'start-wahl-1a', oeffnen: function () { zeigen(true); }, schliessen: function () { zeigen(false); }, offen: function () { return offen; } };
})();

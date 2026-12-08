'use strict';
/* W35-wl-token: Gold zeigt auf die Whitelabel-Ebene. */

/* modal-boarding-skin.js (v666)
   Legt den "Boarding-Look" (Obsidian-Brand-Bar + Gold-Hero + Obsidian-CTA, wie die
   welcome-mail / ImmoMetrica-Demo) ueber ALLE oabi-Modale: Exposé/Marktbericht-Import,
   Sprachaufzeichnung, ImmoMetrica. Per MutationObserver -> kein Eingriff in die
   Modal-Logik. Marktbericht-PDF (pdfi-*) ist KEIN oabi -> bleibt unberuehrt. */
(function () {
  if (window.__bdgSkin) return; window.__bdgSkin = true;

  function injectStyle() {
    if (document.getElementById('bdg-skin-style')) return;
    var css = [
      ".oabi-ov.oabi-boarding .oabi-modal{display:flex;flex-direction:column;overflow:hidden;padding:0;background:#fff}",
      ".oabi-boarding .bdg-brand{flex:none;background:#070707;padding:14px 22px;display:flex;align-items:center;gap:12px}",
      ".oabi-boarding .bdg-brand .logo{font:700 17px 'Space Grotesk','Inter',system-ui,sans-serif;color:#fff;letter-spacing:.3px}",
      ".oabi-boarding .bdg-brand .logo b{color:var(--wl-e8cc7a, #E8CC7A);font-weight:700}",
      ".oabi-boarding .bdg-brand .tag{margin-left:auto;font:700 10px 'JetBrains Mono',monospace;letter-spacing:2px;color:var(--wl-c9a84c, #C9A84C)}",
      /* v1116-x: war ein nacktes Text-x (24px, #8a8a90, ohne Flaeche).
         Fassung B, gewaehlt am 08.08.2026. margin-left bleibt — das ist
         Layout, nicht Optik. */
      ".oabi-boarding .bdg-brand .x{width:32px;height:32px;border-radius:9px;background:#17130d;border:1.5px solid var(--wl-e8cc7a, rgba(232,204,122,.8));color:var(--wl-e8cc7a, #E8CC7A);box-shadow:0 2px 8px rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:0;margin-left:8px;cursor:pointer;position:relative;flex:0 0 auto;transition:background .16s,border-color .16s,color .16s,transform .16s}",
      ".oabi-boarding .bdg-brand .x svg{width:15px;height:15px;pointer-events:none;flex:0 0 auto}",
      /* v3029b · Messkabine 28.10.2026: das Kreuz war 2 x 15 px breit - .btn,button in style.css setzt padding 8px 14px !important,
         bei 32 px Breite blieben dem SVG 2 px. Innenabstand hier ausdruecklich null, Tippflaeche bleibt ::after (44 px). */
      ".oabi-boarding .bdg-brand .x{padding:0 !important;min-height:0 !important;display:inline-flex;align-items:center;justify-content:center}",
      ".oabi-boarding .bdg-brand .x::after{content:'';position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:max(100%,44px);height:max(100%,44px);background:transparent}",
      ".oabi-boarding .bdg-brand .x:hover{background:var(--wl-c9a84c, #C9A84C);border-color:var(--wl-e8cc7a, #E8CC7A);color:#1a1508}",
      ".oabi-boarding .bdg-brand .x:active{transform:scale(.94)}",
      ".oabi-boarding .bdg-brand .x:hover{color:#fff}",
      ".oabi-boarding .bdg-hero{flex:none;background:linear-gradient(110deg,var(--wl-e8cc7a, #E8CC7A),var(--wl-c9a84c, #C9A84C) 60%,var(--wl-b8932f, #b8932f))}",
      ".oabi-boarding .bdg-hero .oabi-head{background:none;padding:16px 22px 4px;margin:0;display:block}",
      ".oabi-boarding .bdg-hero .oabi-head>span{display:none}",
      ".oabi-boarding #imo-x{display:none}",
      ".oabi-boarding .bdg-kick{font:700 11px 'JetBrains Mono',monospace;letter-spacing:3px;color:#5a4a14;margin-bottom:5px}",
      ".oabi-boarding .bdg-hero .oabi-head h3{color:#1a1407;font:700 21px 'Space Grotesk','Inter',system-ui,sans-serif;margin:0;line-height:1.2}",
      ".oabi-boarding .bdg-hero .oabi-sub{background:none;color:#3a2e08;padding:3px 22px 16px;margin:0;font-size:13px;line-height:1.5}",
      ".oabi-boarding .oabi-body{flex:1 1 auto;min-height:0;overflow:auto;background:#fff}",
      ".oabi-boarding .oabi-foot{flex:none;background:#fff}",
      ".oabi-boarding .oabi-btn.primary{background:#0a0a0a;color:var(--wl-e8cc7a, #E8CC7A);border-color:transparent}",
      ".oabi-boarding .oabi-btn.primary:hover{background:#141414}",
      ".oabi-boarding .oabi-btn.primary[disabled]{opacity:.5}"
    ].join('\n');
    var st = document.createElement('style'); st.id = 'bdg-skin-style'; st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  }

  // Hero-Text je Modal (anhand des h3-Titels erkannt)
  function heroFor(title) {
    var t = (title || '').toLowerCase();
    if (t.indexOf('in vivi anlegen') >= 0 || t.indexOf('vivi-objekt') >= 0) return { kick: 'OBJEKTVERWALTUNG · VIVI', title: null };   /* v4400 · Anlegen und Verknüpfen (js/vivi.js) */
    if (t.indexOf('vivi') >= 0 || t.indexOf('vorauszahlung') >= 0) return { kick: 'ABGLEICH MIT VIVI', title: null };   /* v4120 · ViVi-Fenster im Boarding-Rahmen */
    if (t.indexOf('jahresabschluss') >= 0) return { kick: 'BESTAND · JAHRESABSCHLUSS', title: null };   /* v4110 · Assistent Jahresabschluss (jahresabschluss.js) */
    if (t.indexOf('aus dem marktbericht') >= 0) return { kick: 'MARKTBERICHT · STUFE 3', title: null };
    if (t.indexOf('marktberichte dieses objekts') >= 0) return { kick: 'MARKTBERICHTE · ALLE BERICHTE', title: null };   /* v6690 · Fenster „Alle Berichte“ (mb-berichtsliste.js), vor der Regel 'markt' unten */   /* v6640 · Übernahme nach Rückfrage (mb-berichtsliste.js), vor der Regel 'markt' unten */
    if (t.indexOf('immometrica') >= 0) return { kick: 'OBJEKT-IMPORT', title: 'ImmoMetrica' };
    if (t.indexOf('sprach') >= 0) return { kick: 'FREI EINSPRECHEN', title: 'Sprachaufzeichnung' };
    if (t.indexOf('expos') >= 0 || t.indexOf('markt') >= 0) return { kick: 'OBJEKT EINLESEN', title: 'Unterlagen: PDF oder Foto' };   /* v3090: Fotos dazu (Marcel 02.11.2026); v2218h: Dokumente laufen hier mit */
    return { kick: 'DEALPILOT', title: null };
  }

  function decorate(ov) {
    if (!ov || !ov.classList || !ov.classList.contains('oabi-ov')) return;
    var modal = ov.querySelector('.oabi-modal');
    if (!modal || modal.dataset.bdg === '1') return;
    modal.dataset.bdg = '1';
    ov.classList.add('oabi-boarding');

    // Brand-Bar
    var brand = document.createElement('div');
    brand.className = 'bdg-brand';
    brand.innerHTML = '<span class="logo">Deal<b>Pilot</b></span>' +
      '<span class="tag">PRE-FLIGHT \u00b7 BOARDING</span>' +
      '<button type="button" class="x" aria-label="Schlie\u00dfen">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>'; /* v1116-x */
    modal.insertBefore(brand, modal.firstChild);

    // Gold-Hero um head + sub
    var head = modal.querySelector('.oabi-head');
    var sub = modal.querySelector('.oabi-sub');
    if (head) {
      var hero = document.createElement('div');
      hero.className = 'bdg-hero';
      modal.insertBefore(hero, head);
      hero.appendChild(head);
      if (sub) hero.appendChild(sub);
      var h3 = head.querySelector('h3');
      var cfg = heroFor(h3 ? h3.textContent : '');
      var kick = document.createElement('div');
      kick.className = 'bdg-kick';
      kick.textContent = cfg.kick;
      head.insertBefore(kick, head.firstChild);
      if (cfg.title && h3) h3.textContent = cfg.title;
    }

    // × -> bestehenden Abbrechen/Schliessen-Button klicken (sauberer Cleanup), sonst entfernen
    var x = brand.querySelector('.x');
    if (x) x.onclick = function () {
      var cancel = ov.querySelector('.oabi-foot .oabi-btn:not(.primary)');
      if (cancel) cancel.click();
      else if (ov.parentNode) ov.parentNode.removeChild(ov);
    };
  }

  function scan(node) {
    if (!node || node.nodeType !== 1) return;
    if (node.classList && node.classList.contains('oabi-ov')) { decorate(node); return; }
    if (node.querySelector) { var ov = node.querySelector('.oabi-ov'); if (ov) decorate(ov); }
  }

  function start() {
    injectStyle();
    try { document.querySelectorAll('.oabi-ov').forEach(decorate); } catch (e) {}
    try {
      var mo = new MutationObserver(function (muts) {
        muts.forEach(function (m) {
          if (m.addedNodes) { for (var i = 0; i < m.addedNodes.length; i++) scan(m.addedNodes[i]); }
        });
      });
      mo.observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();

/* besucher-zaehlen.js · landing-zaehlen-3 (30.11.2026), landing-kopf-e2-1: Menüklicks als Gruppe nav
   Marcel 30.11.2026 („ja ok weiter“ zu Variante B): die Zaehlung speichert und liest NICHTS mehr auf dem Geraet.
   Kein sessionStorage, kein localStorage, kein Cookie. Die Besuchskennung lebt nur, solange diese Seite offen ist
   (Variable im Speicher). Damit greift § 25 TDDDG nicht. Folge: jede Seite ist ein eigener Aufruf. Kommt der Aufruf
   von einer eigenen Seite (document.referrer gleicher Host), meldet das Skript referrer 'intern', die Auswertung
   zaehlt ihn als Folgeseite und nicht als neuen Besucher (landingAuswertung.js, ZAEHL_V3).
   Interne Links ausserhalb der festen Gruppen melden sich als cta 'weiter:...', damit ein Wechsel auf eine
   Unterseite nicht als Absprung gilt.
   ---- landing-zaehlen-2 (30.11.2026) ----
   Vorgaenger landing-zaehlen-1 (23.11.2026). Marcel 30.11.2026: „pruef das ... und Empfehlung im Admin fuer Strategie“.
   Gemessen an Prod (23.11. bis 30.11., 396 Sitzungen) und an der Startseite bei 1536 px:
   - Startbild (.hero) und Bildband (.n6-band) haben keine id und wurden nie gemeldet.
   - #workflow ist 3.411 px hoch, das Fenster 826 px: hoechstens 24 % sichtbar, Schwelle 0,4 nie erreicht. Wer dort
     war, fehlte im Trichter. Neu: ein Abschnitt zaehlt, sobald er 40 % von SICH ODER 40 % des FENSTERS fuellt.
   - Scroll nur in 25-%-Schritten der ganzen Seite (12.600 px): 25 % lagen schon bei #workflow. Neu: 5/10/25/50/75/90/100
     und value 1 = ueberhaupt gescrollt.
   - Ohne Ende-Ereignis (In-App-Browser schliessen hart) fehlte die Verweildauer. Neu: Lebenszeichen nach 5/15/30/60/120/300 s.
   Weiter anonym: kein Cookie, keine IP, kein Fingerabdruck, seit landing-zaehlen-3 keine Speicherung im Browser.
   Dieselben Ereignisarten wie bisher (pageview, scroll, section, cta, exit, heartbeat), Endpunkt /api/v1/track. */
(function () {
  try {
    var EP = '/api/v1/track';
    /* Kennung nur fuer diese Seite, nie gespeichert (landing-zaehlen-3) */
    var sid = Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
    var q = new URLSearchParams(location.search);
    var dev = (function () { var w = Math.min(screen.width || 9999, window.innerWidth || 9999);
      if (matchMedia && matchMedia('(pointer:coarse)').matches && w < 900) return w < 560 ? 'mobile' : 'tablet'; return 'desktop'; })();
    var ref = (function () { try { var r = document.referrer; if (!r) return 'direct';
      var h = new URL(r).hostname.replace(/^www\./, ''); if (location.hostname && h === location.hostname.replace(/^www\./, '')) return 'intern';
      /* landing-seo-7 · KI-Assistenten vor der Suche pruefen, sonst landet gemini.google.com als 'search' (Host bleibt, Auswertung ordnet ihn als KI-Assistent ein) */
      if (/chatgpt|openai|perplexity|gemini|copilot|claude/.test(h)) return h;
      if (/google|bing|duckduck|ecosia|yahoo/.test(h)) return 'search';
      if (/facebook|instagram|linkedin|twitter|x\.com|t\.co|youtube|tiktok/.test(h)) return 'social'; return h; } catch (e) { return 'direct'; } })();
    var t0 = Date.now(), maxScroll = 0, lastSection = 'hero', sent = {};
    function send(type, extra) { try {
      var body = Object.assign({ session_id: sid, event_type: type, path: location.pathname, referrer: ref, device: dev,
        utm_source: q.get('utm_source'), utm_campaign: q.get('utm_campaign'),
        /* v7630 · Medium und Motiv dazu (Admin: Anmeldungen je Kampagne), Backend kappt auf 80 Zeichen */
        utm_medium: q.get('utm_medium'), utm_content: q.get('utm_content') }, extra || {});
      var s = JSON.stringify(body);
      if (navigator.sendBeacon) navigator.sendBeacon(EP, new Blob([s], { type: 'application/json' }));
      else fetch(EP, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: s, keepalive: true }).catch(function () {});
    } catch (e) {} }
    function sek() { return Math.round((Date.now() - t0) / 1000); }
    send('pageview');

    /* Scroll-Tiefe in Prozent der Seite, dazu „ueberhaupt gescrollt“ (value 1) als Zeichen einer Interaktion */
    var STUFEN = [5, 10, 25, 50, 75, 90, 100];
    window.addEventListener('scroll', function () {
      if (!sent.s1 && window.scrollY > 40) { sent.s1 = 1; send('scroll', { value: 1 }); }
      var sc = (window.scrollY / ((document.documentElement.scrollHeight - window.innerHeight) || 1)) * 100;
      if (sc > maxScroll) maxScroll = sc;
      STUFEN.forEach(function (m) { if (sc >= m && !sent['s' + m]) { sent['s' + m] = 1; send('scroll', { value: m }); } });
    }, { passive: true });

    /* Abschnitte: jede <section> der Seite. Name = id, sonst data-zaehl, sonst die erste Klasse (hero, n6-band). */
    function name(s) { return s.id || s.getAttribute('data-zaehl') || String(s.className || '').split(/\s+/)[0] || ''; }
    try { if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) {
        if (!e.isIntersecting) return;
        var vh = window.innerHeight || 1;
        if (e.intersectionRatio < 0.4 && e.intersectionRect.height < vh * 0.4) return;
        var id = name(e.target); if (!id) return; lastSection = id;
        if (!sent['sec_' + id]) { sent['sec_' + id] = 1; send('section', { section: id }); } }); },
        { threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.6, 0.8, 1] });
      document.querySelectorAll('section').forEach(function (s) { if (name(s)) io.observe(s); });
    } } catch (e) {}

    /* Knopf-Klicks in festen Gruppen. Gespeichert wird Gruppe:Beschriftung, nie eine Adresse mit Daten */
    function gruppe(href, lbl) {
      var t = (href + ' ' + lbl).toLowerCase();
      if (/register=1|registrier|kostenlos starten|einchecken|als pro, kostenlos|weiterrechnen/.test(t)) return 'registrieren';
      if (/haus-check|selbst nutzen|9,99/.test(t)) return 'hauscheck';
      if (/#dealcheck|deal jetzt pr|deal pr|startfreigabe|quick/.test(t)) return 'dealcheck';
      if (/preise|#pricing|pakete|tarif/.test(t)) return 'preise';
      if (/videothek|video ansehen/.test(t)) return 'video';
      if (/mailto:|anfrage|kontakt|termin/.test(t)) return 'kontakt';
      if (/kaufen|bezahlen|checkout/.test(t)) return 'kauf';
      return '';
    }
    document.addEventListener('click', function (e) {
      var a = e.target.closest('a,button'); if (!a) return;
      /* landing-kopf-e2-1 · Klicks im Kopf (Menü E2) als eigene Gruppe „nav“ mit dem Namen des Punkts, damit man
         sieht, welche Menüpunkte gebraucht werden. Eine eigene Ereignisart braucht es nicht, der Endpunkt kennt cta. */
      var nv = a.getAttribute('data-nav');
      if (nv && a.closest('.nav-e2')) { send('cta', { section: ('nav:' + nv).slice(0, 60) }); return; }
      var lbl = (a.getAttribute('data-cta') || a.textContent || '').replace(/\s+/g, ' ').trim();
      var roh = a.getAttribute('href') || '';
      var href = roh.split('?')[0] + (/register=1/.test(roh) ? '?register=1' : '');
      var g = gruppe(href, lbl);
      if (!g && a.tagName === 'A' && roh && roh.charAt(0) !== '#' && !/^(https?:)?\/\//.test(roh) && !/^(mailto|tel|javascript):/.test(roh)) g = 'weiter';
      if (!g) return;
      send('cta', { section: (g + ':' + lbl).slice(0, 60) });
    }, true);

    /* Lebenszeichen: Verweildauer auch dann, wenn der In-App-Browser ohne Ende-Ereignis schliesst */
    [5, 15, 30, 60, 120, 300].forEach(function (s) {
      setTimeout(function () { if (document.visibilityState !== 'hidden' && !sent.exit) send('heartbeat', { value: s, section: lastSection }); }, s * 1000);
    });

    function bye() { if (sent.exit) return; sent.exit = 1; send('exit', { section: lastSection, value: sek() }); }
    window.addEventListener('pagehide', bye); window.addEventListener('beforeunload', bye);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') bye(); });
  } catch (e) {}
})();

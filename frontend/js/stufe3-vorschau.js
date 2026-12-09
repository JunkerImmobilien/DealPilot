/* js/stufe3-vorschau.js · stufe3-vorschau-1 (v6680) · stufenkarten-1 (v6680c) · stufenkarten-kompakt-1 (v6970)
 *
 * Marcel 08.12.2026: „was auch noch gut wäre, wenn wir prüfen während der Eingabe, welches Level A–D
 * oder was wir mit Stufe-3-Marktbericht erreichen können. So sieht der Kunde gleich, ob es sich für ihn
 * lohnt, einen Marktbericht abzurufen. … Klein, kompakt, mit Erklärung, wenn man drüber fährt mit der Maus."
 * Und: „Die Karten unter ‚Marktbericht abrufen' der einzelnen Stufen, kann man die noch professioneller und
 * optisch besser darstellen? Bei Stufe 3 bitte auch rein, welche Abstufung zu erwarten ist."
 *
 * 1 Stufenkarten: objekt-reiter.js stufen() zeichnet die drei Karten (#oe-stufen .oe-abruf-zeilen). Dieses
 *   Modul gibt ihnen nach jedem Zeichnen die Gestalt (Klasse .oe-sk, Nummer, Stufenname), ohne an Inhalt,
 *   Auswahl, Kontingent oder Abruf etwas zu ändern. CSS hier, mit #id-Anker (die Karten tragen in style.css
 *   mehrere !important-Regeln aus v1858/v1868).
 * 2 Qualitätsvorschau IN der Karte Stufe 3: je Verfahren eine Pille mit der erwartbaren Stufe (A amtlich …
 *   D Auffangwert, M Angebotspreise, N DealPilot-Formel). Überfahren (am Handy Antippen) zeigt je Kennzahl
 *   die Stufe, die Erklärung und den Weg zu einem genaueren Wert.
 *
 * Gerechnet wird hier NICHTS. POST /marktbericht/stufe3-vorschau läuft im Marktbericht-Dienst denselben
 * Weg wie der Bericht bis zum Quercheck (ohne KI, ohne Kontingent, ohne Marktdatenabruf) und liest die
 * Stufen mit derselben Funktion wie aus dem gespeicherten Bericht (lib/stufe3_vorschau.js).
 * Statusfarben (Grün, Rot, Orange) bewusst nicht tokenisiert, Gold über die Whitelabel-Tokens.
 *
 * v6970 · stufenkarten-kompakt-1, Marcel 08.12.2026: „bekommen wir die neuen Karten der Stufen kompakter
 *   dargestellt?“ Neue Standardgestalt K (Segment-Leiste): am Desktop EINE Leiste mit drei Zellen nebeneinander
 *   (Nummer, Name, Kontingent und Status, Knopf rechts), die Qualitäts-Pillen klein in der Zelle Stufe 3. Am Handy
 *   eine Zeile je Stufe. Der Beschreibungssatz steht im title der Zeile (wie vor v6680c). Gemessen auf Staging:
 *   Kartenzeile 206/234 px → 77 px (1280), 406/444 px → 173/196 px (390). A (Karten mit Abriss) und B (Leiste mit
 *   Text) bleiben per localStorage dp_sk_variante=a|b zum Vergleich schaltbar, Marcel hatte zwischen ihnen noch
 *   nicht entschieden. Bilder: Dateien/Demos/stufenkarten-kompakt-2026-12-08.
 */
(function () {
  'use strict';
  var VERSION = 'v6970a';   /* stufe3-vorschau-1, stufenkarten-1, stufenkarten-kompakt-1 */
  var KLASSE = { A: 's3a', B: 's3b', C: 's3b', E: 's3b', N: 's3n', M: 's3n', D: 's3x', S: 's3x', F: 's3x' };
  var ZUORDNUNG = {   /* welche Kennzahlen je Verfahren in die Erklärung gehören */
    ertragswert: ['lzs', 'brw', 'miete', 'uk', 'wgfz'],
    sachwert: ['swf', 'brw', 'uk', 'wgfz'],
    vergleichswert: ['vergleich']
  };
  var ART = { 1: 'Marktpreisindikation', 2: 'Erweiterte Indikation', 3: 'Wertermittlung' };
  var _sig = null, _antwort = null, _timer = null, _laeuft = 0, _offen = null;
  var _variante = 'k';   /* v6970: kompakt; a, b zum Vergleich */
  var VARIANTEN = { a: 1, b: 1, k: 1 };
  try { var _v = localStorage.getItem('dp_sk_variante'); if (VARIANTEN[_v]) _variante = _v; } catch (e) { /* ohne Speicher */ }

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var hover = function () { return !!(window.matchMedia && window.matchMedia('(hover: hover)').matches); };

  var GOLD = 'var(--wl-c9a84c,#C9A84C)', GOLD_D = 'var(--wl-b8932f,#b8932f)', GOLD_H = 'var(--wl-e8cc7a,#E8CC7A)';
  var RUNWAY = 'linear-gradient(110deg,' + GOLD_H + ',' + GOLD + ' 55%,' + GOLD_D + ')';
  function stil() {
    if ($('oe-s3v-stil')) return;
    var s = document.createElement('style'); s.id = 'oe-s3v-stil';
    var S = '#oe-stufen .oe-abruf-zeilen.oe-sk';
    var R = S + '>.oe-row';
    s.textContent = [
      /* ── gemeinsam: Nummer, Kopf, Text, Fuß ─────────────────────────────────── */
      R + '{position:relative;cursor:pointer;min-height:0;transition:border-color .15s,box-shadow .15s,background .15s}',
      R + '::before{content:attr(data-oe-zeile);grid-area:n;width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font:600 13px "JetBrains Mono",monospace;color:' + GOLD_D + ';border:1.5px solid ' + GOLD + ';background:#fff;box-sizing:border-box;align-self:start}',
      R + '.on::before{background:' + RUNWAY + ';color:#050505;border-color:transparent}',
      R + '>.oe-k{grid-area:k;display:flex!important;flex-direction:column;gap:1px;min-width:0}',
      R + ' .oe-sk-kick{font:500 9.5px "JetBrains Mono",monospace;letter-spacing:.08em;text-transform:uppercase;color:#7A7370}',
      R + ' .oe-sk-name{font:600 14px "Space Grotesk",Inter,sans-serif;color:#2A2727;line-height:1.2}',
      R + '>.oe-q{grid-area:q;font-size:12px!important;line-height:1.42!important;color:#5f5955!important;display:block!important;white-space:normal!important;overflow:visible!important}',
      R + '>.oe-w{grid-area:w;display:flex!important;align-items:center;gap:6px;font:500 11px "JetBrains Mono",monospace;color:#5f5955;white-space:nowrap}',
      R + '>.oe-w .oe-st{margin:0!important;min-width:0!important}',
      R + '>span:last-child{grid-area:a;display:flex;justify-content:flex-end;align-items:center}',
      R + '>span:last-child:empty{display:none}',
      /* Knopf: im Reiter Objekt greifen allgemeine Knopfregeln (gemessen: weiße Fläche, 44 px hoch) */
      R + ' .oe-btn{padding:5px 16px!important;border-radius:999px!important;font:600 12px Inter,system-ui,sans-serif!important;min-height:0!important;height:auto!important;line-height:18px!important;background:transparent!important;border:1px solid ' + GOLD + '!important;color:' + GOLD_D + '!important;box-shadow:none!important}',
      R + ' .oe-btn:hover{background:color-mix(in srgb,' + GOLD + ' 10%,transparent)!important}',
      R + '.on .oe-btn{background:' + RUNWAY + '!important;color:#050505!important;border-color:transparent!important}',
      R + ' .oe-btn[disabled]{opacity:.5}',
      /* Stufe 2 trägt zwei Fassungen (Vermieter, selbst genutzt); die Umschaltregel kommt sonst erst mit eigennutzer-app.js */
      R + ' .eig-nur{display:none}',
      'body.eig-obj ' + R + ' .eig-nur{display:inline}',
      'body.eig-obj ' + R + ' .eig-aus{display:none}',
      R + '>.oe-s3v{grid-area:z}',
      /* ── Variante A · Karten nebeneinander, Fuß wie ein Abriss (Boarding-Karte) ── */
      S + '.oe-sk-a{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:10px!important;border:0!important;background:none!important}',
      S + ',' + R + '{overflow:visible!important}',   /* der Hinweis der Vorschau ragt über die Karte */
      S + '.oe-sk-a>.oe-row{display:grid!important;grid-template-columns:28px minmax(0,1fr) auto!important;grid-template-rows:auto auto auto 1fr;grid-template-areas:"n k k" "q q q" "z z z" "w w a"!important;gap:8px 10px!important;padding:12px 14px 10px!important;border:1px solid var(--border-g,#e9dcb3)!important;border-radius:12px!important;background:#fff!important;box-shadow:0 1px 2px rgba(5,5,5,.04)}',
      S + '.oe-sk-a>.oe-row:hover{box-shadow:0 6px 18px rgba(5,5,5,.08)}',
      S + '.oe-sk-a>.oe-row.on{border-color:' + GOLD + '!important;box-shadow:inset 0 0 0 1px ' + GOLD + ',0 6px 18px color-mix(in srgb,' + GOLD + ' 16%,transparent)!important;background:linear-gradient(180deg,color-mix(in srgb,' + GOLD + ' 8%,#fff),#fff 55%)!important}',
      /* Fuß wie ein Abriss: Kontingent und Knopf auf einer Linie, am unteren Rand */
      S + '.oe-sk-a>.oe-row>.oe-w,' + S + '.oe-sk-a>.oe-row>span:last-child{border-top:1px dashed var(--border-g,#e9dcb3);padding-top:8px;align-self:end;min-height:38px;box-sizing:border-box;display:flex!important;align-items:center}',
      S + '.oe-sk-a>.oe-row>span:last-child:empty{display:flex!important}',
      S + '.oe-sk-a>.oe-row>.oe-w{margin-right:-10px;padding-right:10px}',   /* eine durchgehende Abrisslinie */
      /* ── Variante B · eine Leiste, Stufen untereinander mit Verbindungslinie ─────── */
      S + '.oe-sk-b{display:flex!important;flex-direction:column;gap:0!important;border:1px solid var(--border-g,#e9dcb3)!important;border-radius:12px!important;background:#fff!important}',
      S + '.oe-sk-b>.oe-row{display:grid!important;grid-template-columns:28px minmax(0,1fr) auto auto!important;grid-template-areas:"n k w a" "n q q a" "n z z z"!important;gap:4px 14px!important;padding:10px 14px!important;border:0!important;border-top:1px solid var(--border-g,#e9dcb3)!important;border-radius:0!important;background:transparent!important;box-shadow:none!important}',
      S + '.oe-sk-b>.oe-row:first-child{border-top:0!important;border-radius:12px 12px 0 0!important}',
      S + '.oe-sk-b>.oe-row:last-child{border-radius:0 0 12px 12px!important}',
      S + '.oe-sk-b>.oe-row.on{background:color-mix(in srgb,' + GOLD + ' 7%,#fff)!important;box-shadow:inset 3px 0 0 ' + GOLD + '!important}',
      S + '.oe-sk-b>.oe-row:not(:last-child)::after{content:"";position:absolute;left:27px;top:40px;bottom:-12px;width:2px;background:color-mix(in srgb,' + GOLD + ' 35%,transparent);z-index:0}',
      S + '.oe-sk-b>.oe-row::before{position:relative;z-index:1}',
      /* ── Variante K (v6970) · Segment-Leiste: eine Leiste, je Stufe eine Zelle, Pillen klein in Stufe 3 ── */
      (function () {
        var K = S + '.oe-sk-k', KR = K + '>.oe-row', RAND = 'var(--border-g,#e9dcb3)';
        return [
          K + '{display:grid!important;grid-template-columns:none!important;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:0!important;border:1px solid ' + RAND + '!important;border-radius:12px!important;background:#fff!important}',
          KR + '{display:grid!important;grid-template-columns:24px minmax(0,1fr) auto!important;grid-template-rows:auto auto 1fr!important;grid-template-areas:"n k a" "n w a" "z z z"!important;gap:1px 10px!important;padding:8px 12px!important;align-content:start;border:0!important;border-left:1px solid ' + RAND + '!important;border-radius:0!important;box-shadow:none!important;background:transparent!important}',
          KR + ':first-child{border-left:0!important;border-radius:12px 0 0 12px!important}',
          KR + ':last-child{border-radius:0 12px 12px 0!important}',
          KR + ':only-child{border-radius:12px!important}',
          KR + '.on{background:color-mix(in srgb,' + GOLD + ' 7%,#fff)!important;box-shadow:inset 0 -3px 0 ' + GOLD + '!important}',
          KR + '::before{width:24px;height:24px;font-size:12px;align-self:center}',
          KR + '>.oe-q,' + KR + ' .oe-sk-kick{display:none!important}',   /* Satz und Art stehen im title der Zeile */
          KR + ' .oe-sk-name{font-size:13.5px}',
          KR + '>.oe-w{font-size:10.5px!important;gap:5px!important}',
          KR + '>.oe-w,' + KR + '>span:last-child{align-self:center!important}',
          KR + ' .oe-btn{padding:3px 13px!important;font-size:11.5px!important;line-height:16px!important}',
          KR + ' .oe-sk-ab{display:inline;font:500 10px "JetBrains Mono",monospace;color:#7A7370}',
          KR + '>.oe-s3v{margin-top:6px;padding:0;border:0;background:none;gap:4px}',
          K + ' .oe-s3v-lbl{flex:0 0 auto;font-size:8.5px;letter-spacing:.06em}',
          K + ' .oe-s3v-lang{display:none}',
          K + ' .oe-s3v-kurz{display:inline}',
          K + ' .oe-s3v-p{font-size:10.5px;padding:0 5px;line-height:17px;gap:3px}',   /* gemessen: zwei Pillen plus „Qualität“ passen bei 1280 px in eine Zeile */
          K + ' .oe-s3v-p b{height:14px;line-height:12px;font-size:9.5px;min-width:14px}',
          K + ' .oe-s3v-p i{font-size:8.5px}',
          K + ' .oe-s3v-q{font-size:10.5px}',
          K + ' .oe-s3v-tip{left:auto;right:0}',   /* Stufe 3 ist die rechte Zelle: der Hinweis öffnet nach links */
          '@media (max-width:760px){'
            + K + '{display:flex!important;flex-direction:column}'
            + KR + '{padding:7px 12px!important;border-left:0!important;border-top:1px solid ' + RAND + '!important}'
            + KR + ':first-child{border-top:0!important;border-radius:12px 12px 0 0!important}'
            + KR + ':last-child{border-radius:0 0 12px 12px!important}'
            + KR + ':only-child{border-radius:12px!important}'
            + KR + '.on{box-shadow:inset 3px 0 0 ' + GOLD + '!important}'
            + KR + ' .oe-btn{min-height:30px!important}'
            + K + ' .oe-s3v-tip{left:0;right:auto}'
          + '}'
        ].join('\n');
      })(),
      /* ── Handy: A und B als kompakte Leiste untereinander ─────────────── */
      (function () {
        /* gleiche Spezifität wie die Variantenregeln (#id + 3 Klassen), danach notiert: gewinnt */
        var M = [S + '.oe-sk-a', S + '.oe-sk-b'], MR = M.map(function (x) { return x + '>.oe-row'; });
        var j = function (arr, suf) { return arr.map(function (x) { return x + (suf || ''); }).join(','); };
        return '@media (max-width:760px){'
          + j(M) + '{display:flex!important;flex-direction:column;gap:0!important;border:1px solid var(--border-g,#e9dcb3)!important;border-radius:12px!important;background:#fff!important}'
          + j(MR) + '{display:grid!important;grid-template-columns:28px minmax(0,1fr) auto!important;grid-template-rows:none;grid-template-areas:"n k a" "n w w" "n q q" "n z z"!important;gap:4px 10px!important;padding:10px 12px!important;border:0!important;border-top:1px solid var(--border-g,#e9dcb3)!important;border-radius:0!important;background:transparent!important;box-shadow:none!important}'
          + j(MR, ':first-child') + '{border-top:0!important}'
          + j(MR, '.on') + '{background:color-mix(in srgb,' + GOLD + ' 7%,#fff)!important;box-shadow:inset 3px 0 0 ' + GOLD + '!important}'
          + j(MR, '>.oe-w') + ',' + j(MR, '>span:last-child') + '{border-top:0!important;padding-top:0!important;min-height:0!important;margin-right:0!important}'
          + j(MR, ' .oe-btn') + '{min-height:34px;padding:4px 14px}'
          + j(MR, ':not(:last-child)::after') + '{content:"";position:absolute;left:25px;top:40px;bottom:-12px;width:2px;background:color-mix(in srgb,' + GOLD + ' 35%,transparent);z-index:0}'
          + '}';
      })(),
      /* ── Qualitätsvorschau in der Karte Stufe 3 ──────────────────────────────── */
      '.oe-s3v{display:flex;align-items:center;gap:5px;flex-wrap:wrap;position:relative;font:12px Inter,system-ui,sans-serif;color:var(--text,#2A2727);padding:7px 8px;border-radius:8px;background:color-mix(in srgb,' + GOLD + ' 6%,#fff);border:1px solid color-mix(in srgb,' + GOLD + ' 28%,transparent)}',
      '.oe-s3v[hidden]{display:none}',
      '.oe-s3v-kurz,.oe-sk-ab{display:none}',
      '.oe-s3v-lbl{flex:1 1 100%;font:500 9.5px "JetBrains Mono",monospace;letter-spacing:.08em;text-transform:uppercase;color:#7A7370}',
      '.oe-s3v-p{display:inline-flex;align-items:center;gap:5px;padding:2px 8px 2px 7px;border-radius:999px;border:1px solid var(--border-g,#e9dcb3);background:#fff;cursor:help;line-height:18px;white-space:nowrap;font-size:11.5px}',
      '.oe-s3v-p:focus-visible{outline:2px solid ' + GOLD + ';outline-offset:1px}',
      '.oe-s3v-p b{font:600 10.5px "JetBrains Mono",monospace;min-width:16px;height:16px;line-height:14px;text-align:center;border-radius:4px;border:1px solid;padding:0 2px;box-sizing:border-box}',
      '.oe-s3v-p.s3fu{border-color:' + GOLD + ';box-shadow:inset 0 0 0 1px color-mix(in srgb,' + GOLD + ' 35%,transparent)}',
      '.oe-s3v-p i{font-style:normal;font-size:9.5px;color:' + GOLD_D + ';font-weight:600;text-transform:uppercase;letter-spacing:.04em}',
      '.oe-s3v-p u.s3dot{display:inline-block;width:6px;height:6px;border-radius:50%;background:#B8625C;margin-left:-2px;text-decoration:none}',
      '.oe-s3v .s3a{color:#3FA56C;border-color:#3FA56C}',
      '.oe-s3v .s3b{color:' + GOLD_D + ';border-color:' + GOLD + '}',
      '.oe-s3v .s3n{color:#B87A46;border-color:#B87A46}',
      '.oe-s3v .s3x{color:#B8625C;border-color:#B8625C}',
      '.oe-s3v .s3g{color:#7A7370;border-color:#b9b2aa}',
      '.oe-s3v-q{font-size:11px;color:#5f5955}',
      '.oe-s3v-tip{position:absolute;z-index:60;left:0;top:calc(100% + 6px);width:min(420px,calc(100vw - 32px));background:#fff;border:1px solid var(--border-g,#e9dcb3);border-left:3px solid ' + GOLD + ';border-radius:10px;box-shadow:0 10px 28px rgba(5,5,5,.16);padding:10px 12px;font-size:12px;line-height:1.45;color:#2A2727;white-space:normal;cursor:default;text-align:left}',
      '.oe-s3v-tip h4{margin:0 0 4px;font:600 12.5px "Space Grotesk",Inter,sans-serif}',
      '.oe-s3v-tip p{margin:0 0 6px;color:#5f5955}',
      '.oe-s3v-tip ul{list-style:none;margin:6px 0 0;padding:0;display:grid;gap:6px}',
      '.oe-s3v-tip li{display:grid;grid-template-columns:22px 1fr;gap:6px;align-items:start}',
      '.oe-s3v-tip li b{font:600 10.5px "JetBrains Mono",monospace;text-align:center;border:1px solid;border-radius:4px;line-height:16px}',
      '.oe-s3v-tip li span{display:block}',
      '.oe-s3v-tip li em{display:block;font-style:normal;color:#5f5955;font-size:11.5px;margin-top:1px}',
      '.oe-s3v-tip .fuss{margin-top:8px;padding-top:6px;border-top:1px dashed var(--border-g,#e9dcb3);font-size:11px;color:#7A7370}',
      '@media (max-width:600px){.oe-s3v-tip{position:fixed;left:16px;right:16px;top:auto;bottom:16px;width:auto;max-height:60vh;overflow:auto;z-index:100001}}'
    ].join('\n');
    document.head.appendChild(s);
  }

  /* ── Karten gestalten (nach jedem Zeichnen durch objekt-reiter.js stufen()) ── */
  function kartenGestalten() {
    var z = document.querySelector('#oe-stufen .oe-abruf-zeilen'); if (!z) return;
    stil();
    z.classList.add('oe-sk'); Object.keys(VARIANTEN).forEach(function (v) { z.classList.toggle('oe-sk-' + v, _variante === v); });
    [].slice.call(z.querySelectorAll('[data-oe-zeile]')).forEach(function (row) {
      var n = row.getAttribute('data-oe-zeile'), k = row.querySelector('.oe-k');
      if (k && !k.querySelector('.oe-sk-name')) {
        /* „Einsteiger · Stufe 1“ → Kopf „Stufe 1 · Marktpreisindikation“ und Name „Einsteiger“ */
        var name = String(k.textContent || '').split('·')[0].trim();
        k.innerHTML = '<span class="oe-sk-kick">Stufe ' + esc(n) + ' · ' + esc(ART[n] || '') + '</span><span class="oe-sk-name">' + esc(name) + '</span>';
      }
      /* v6970 · „ab Investor“/„ab Pro“ bei aufgebrauchtem Kontingent stand nur im Satz (.oe-q), den K ausblendet */
      var q = row.querySelector('.oe-q'), w = row.querySelector('.oe-w'), m = q && /·\s*(ab \S+)\s*$/.exec(q.textContent || '');
      if (m && w && !w.querySelector('.oe-sk-ab')) w.insertAdjacentHTML('beforeend', ' <span class="oe-sk-ab">' + esc(m[1]) + '</span>');
    });
  }

  function host() {
    var row = document.querySelector('#oe-stufen [data-oe-zeile="3"]'); if (!row) return null;
    var h = row.querySelector('#oe-s3v');
    if (h) return h;
    h = document.createElement('div'); h.id = 'oe-s3v'; h.className = 'oe-s3v';
    h.setAttribute('aria-live', 'polite');
    var letzter = row.lastElementChild;   /* der Knopf-Behälter bleibt letztes Kind (style.css span:last-child) */
    if (letzter && letzter.tagName === 'SPAN') row.insertBefore(h, letzter); else row.appendChild(h);
    return h;
  }

  function objekt() {
    try { return (window.DealPilotMB && typeof DealPilotMB.inputs === 'function') ? DealPilotMB.inputs() : null; } catch (e) { return null; }
  }
  function signatur(o) {
    if (!o) return null;
    try { return JSON.stringify(o); } catch (e) { return null; }
  }

  /* Offene Bausteine des Verfahrens (Sperre oder fehlend): ein roter Punkt an der Pille, die Erklärung im Hinweis */
  function offen(a, id) {
    var K = {}; ((a && a.kennzahlen) || []).forEach(function (k) { K[k.id] = k; });
    return (ZUORDNUNG[id] || []).filter(function (kid) { return K[kid] && (K[kid].stufe === 'S' || K[kid].stufe === 'F'); }).length;
  }
  function pilleHtml(v, a) {
    var st = v.stufe, cls = st ? (KLASSE[st] || 's3g') : 's3g';
    var zeichen = st ? (st === 'F' ? '?' : st) : '·';
    var o = (st && st !== 'F') ? offen(a, v.id) : 0;
    return '<span class="oe-s3v-p' + (v.fuehrend ? ' s3fu' : '') + '" tabindex="0" role="button" aria-haspopup="true" data-s3v="' + esc(v.id) + '"'
      + ' aria-label="' + esc(v.name + ' Stufe ' + zeichen + (o ? ', eine Angabe offen' : '')) + '">'
      + esc(v.name) + ' <b class="' + cls + '">' + esc(zeichen) + '</b>' + (o ? '<u class="s3dot" title="Ein Baustein ist offen, Details beim Überfahren"></u>' : '') + (v.fuehrend ? '<i>führt</i>' : '') + '</span>';
  }

  var LBL = '<span class="oe-s3v-lbl" title="Welche Qualität ein Marktbericht Stufe 3 mit deinen bisherigen Angaben erreicht"><span class="oe-s3v-lang">Erwartete Qualität</span><span class="oe-s3v-kurz">Qualität</span></span>';
  function zeichnen(h, a) {
    h = h || host(); if (!h) return;
    stil();
    if (!a) { h.innerHTML = ''; return; }
    if (a.laedt) { h.innerHTML = LBL + '<span class="oe-s3v-q">wird geprüft …</span>'; return; }
    if (!a.verfuegbar) { h.innerHTML = LBL + '<span class="oe-s3v-q">' + esc(a.grund || 'Noch keine Vorschau möglich.') + '</span>'; return; }
    var vs = (a.verfahren || []).filter(function (v) { return v.gezeigt != null ? v.gezeigt : (v.massgeblich || v.fuehrend); });
    h.innerHTML = LBL + vs.map(function (v) { return pilleHtml(v, a); }).join('');
    if (_offen) tipZeigen(_offen);
  }

  function tipHtml(id) {
    var a = _antwort; if (!a || !a.verfuegbar) return '';
    var v = (a.verfahren || []).filter(function (x) { return x.id === id; })[0]; if (!v) return '';
    var K = {}; (a.kennzahlen || []).forEach(function (k) { K[k.id] = k; });
    var S = a.stufen || {};
    var kopf = v.name + (v.stufe === 'F' ? ': noch offen' : (v.stufe && S[v.stufe] ? ': Stufe ' + v.stufe + ', ' + S[v.stufe].name : ': nicht maßgeblich'));
    var zeilen = (ZUORDNUNG[id] || []).map(function (kid) { return K[kid]; }).filter(function (k) { return k && k.stufe; });
    /* bei „offen“ steht der Grund des Verfahrens (z. B. was fehlt), sonst die Erklärung der Stufe */
    var satz = (v.stufe && v.stufe !== 'F' && S[v.stufe]) ? S[v.stufe].text : (v.text || '');
    return '<h4>' + esc(kopf) + (v.fuehrend ? ' · führt' : (v.stuetzend ? ' · stützt' : '')) + '</h4>'
      + (satz ? '<p>' + esc(satz) + '</p>' : '')
      + (zeilen.length ? '<ul>' + zeilen.map(function (k) {
        return '<li><b class="' + (KLASSE[k.stufe] || 's3g') + '">' + esc(k.stufe === 'F' ? '?' : k.stufe) + '</b><span>' + esc(k.name) + ': ' + esc(k.text || '')
          + (k.weg ? '<em>Genauer: ' + esc(k.weg) + '</em>' : '') + '</span></li>';
      }).join('') + '</ul>' : '')
      + '<div class="fuss">A amtlich · B amtlich, übergeordnet · C indikativ · N DealPilot-Formel · M Angebotspreise · D Auffangwert · E eigene Angabe. '
      + esc(a.hinweis || 'Vorschau aus deinen bisherigen Angaben.') + '</div>';
  }
  function tipZu() {
    var t = document.querySelector('#oe-s3v .oe-s3v-tip'); if (t) t.remove();
    _offen = null;
  }
  function tipZeigen(id) {
    var h = $('oe-s3v'); if (!h) return;
    var alt = h.querySelector('.oe-s3v-tip'); if (alt) alt.remove();
    var html = tipHtml(id); if (!html) return;
    var p = h.querySelector('[data-s3v="' + id + '"]');
    var t = document.createElement('div'); t.className = 'oe-s3v-tip'; t.setAttribute('role', 'tooltip'); t.innerHTML = html;
    h.appendChild(t);
    if (window.innerWidth > 600) {
      /* im sichtbaren Bereich halten: die Karte Stufe 3 steht rechts, der Hinweis darf nach links ragen */
      var hr = h.getBoundingClientRect(), tw = t.offsetWidth;
      var x = p ? p.offsetLeft : 0;
      var rechts = hr.left + x + tw - (window.innerWidth - 16);
      if (rechts > 0) x -= rechts;
      t.style.left = x + 'px';
    }
    _offen = id;
  }

  function anzeigen() {
    kartenGestalten();
    var h = host(); if (!h) { tipZu(); return; }
    if (_antwort && _sig) zeichnen(h, _antwort);   /* nach neuem Zeichnen der Karten sofort wieder da */
    planen(_antwort ? 600 : 0);
  }

  function planen(ms) {
    clearTimeout(_timer);
    _timer = setTimeout(holen, ms == null ? 1200 : ms);
  }

  function holen() {
    var h = host(); if (!h) return;
    var o = objekt(); var sig = signatur(o);
    if (!o || !sig) return;
    if (sig === _sig && _antwort) { zeichnen(h, _antwort); return; }
    if (!String(o.plz || '').trim() || !String(o.str || '').trim() || !String(o.objart || '').trim()) {
      _sig = sig; _antwort = { verfuegbar: false, grund: 'Mit Anschrift und Objektart zeigt sich hier, welche Qualität der Bericht erreicht.' };
      zeichnen(h, _antwort); return;
    }
    if (!window.Auth || typeof Auth.apiCall !== 'function') return;
    var nr = ++_laeuft;
    if (!_antwort || _sig !== sig) zeichnen(h, { laedt: true });
    Auth.apiCall('/marktbericht/stufe3-vorschau', { method: 'POST', body: { object: o } }).then(function (r) {
      if (nr !== _laeuft) return;   /* eine neuere Eingabe ist unterwegs */
      _sig = sig; _antwort = r || { verfuegbar: false };
      zeichnen(null, _antwort);
    }).catch(function () {
      if (nr !== _laeuft) return;
      _antwort = { verfuegbar: false, grund: 'Die Vorschau ist gerade nicht verfügbar.' }; _sig = null;
      zeichnen(null, _antwort);
    });
  }

  /* Die Karten zeichnet objekt-reiter.js neu (Eingabe, Wahl, Kontingent): danach Gestalt und Vorschau wieder
     anbringen. Beobachtet wird nur #oe-stufen selbst (childList), die eigenen Änderungen liegen darunter. */
  var _beob = null;
  function beobachten() {
    var box = $('oe-stufen'); if (!box || _beob === box) return;
    _beob = box;
    try { new MutationObserver(function () { anzeigen(); }).observe(box, { childList: true }); } catch (e) { /* ohne Beobachter */ }
    anzeigen();
  }

  /* Eingaben: entprellt neu prüfen. Gefragt wird nur, wenn sich die Objektdaten (DealPilotMB.inputs, dieselben
     wie beim Abruf des Berichts) wirklich geändert haben, siehe Signatur in holen(). */
  function istRelevant(el) { return !!(el && el.id && /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) && !(el.closest && el.closest('#oe-s3v'))); }
  document.addEventListener('change', function (e) { if (istRelevant(e.target) && host()) planen(); }, true);
  document.addEventListener('input', function (e) { if (istRelevant(e.target) && host()) planen(1500); }, true);

  /* Überfahren zeigt, Antippen schaltet, Esc und ein Klick daneben schließen den Hinweis.
     Klicks in der Vorschau gehen NICHT an die Karte (sie wählt sonst die Stufe und zeichnet neu). */
  document.addEventListener('mouseover', function (e) {
    var p = e.target && e.target.closest ? e.target.closest('#oe-s3v [data-s3v]') : null;
    if (p && hover()) { var id = p.getAttribute('data-s3v'); if (_offen !== id) tipZeigen(id); }
  });
  document.addEventListener('mouseout', function (e) {
    if (!_offen || !hover()) return;
    var h = $('oe-s3v'); var nach = e.relatedTarget;
    if (h && (!nach || !h.contains(nach))) tipZu();
  });
  document.addEventListener('click', function (e) {
    var inV = e.target && e.target.closest ? e.target.closest('#oe-s3v') : null;
    if (inV) {
      e.stopPropagation();
      var p = e.target.closest('[data-s3v]');
      if (p) { var id = p.getAttribute('data-s3v'); if (_offen === id && !hover()) tipZu(); else tipZeigen(id); }
      return;
    }
    if (_offen) tipZu();
  }, true);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && _offen) tipZu();
    if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.matches && e.target.matches('#oe-s3v [data-s3v]')) { e.preventDefault(); e.stopPropagation(); tipZeigen(e.target.getAttribute('data-s3v')); }
  }, true);
  document.addEventListener('focusin', function (e) { if (e.target && e.target.matches && e.target.matches('#oe-s3v [data-s3v]')) tipZeigen(e.target.getAttribute('data-s3v')); });
  ['dp:detailgrad', 'dp:object-ready', 'dp:mb-ready'].forEach(function (ev) {
    var f = function () { _sig = null; setTimeout(function () { beobachten(); anzeigen(); }, 150); };
    document.addEventListener(ev, f); window.addEventListener(ev, f);
  });

  function start() { beobachten(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(start, 400); }); else setTimeout(start, 400);
  setInterval(function () { if (!_beob || !document.contains(_beob)) { _beob = null; beobachten(); } }, 3000);   /* #oe-stufen kommt mit dem Reiter */

  window.DpStufe3Vorschau = { VERSION: VERSION, zeichnen: zeichnen, tipZeigen: tipZeigen, tipZu: tipZu, karten: kartenGestalten,
    aktualisieren: function () { _sig = null; beobachten(); anzeigen(); },
    variante: function (v) { if (VARIANTEN[v]) { _variante = v; kartenGestalten(); } return _variante; },
    _setzen: function (a) { _antwort = a; _sig = '__test__'; kartenGestalten(); var h = host(); if (h) zeichnen(h, a); } };
})();

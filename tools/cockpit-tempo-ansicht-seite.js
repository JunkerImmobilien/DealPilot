/* tools/cockpit-tempo-ansicht-seite.js · cockpit-tempo-2 (05.12.2026)
   Wird von tools/cockpit-tempo-pruefen.mjs --ansicht in die Seite gegeben (Runtime.evaluate, Rumpf einer async-Funktion).
   Misst „Ansicht anpassen“ (pf-werkstatt.js) im offenen Portfolio-Cockpit: Öffnen bis bedienbar, bis alle Bilder da sind,
   und je Aktion die Dauer im Klick, Long Tasks danach, Neuzeichnen des Cockpits (lauf), gezeichnete Bausteine
   (DpPfModell.zeichne), neue Chart.js-Grafiken und Speicherversuche. Schreibende Abrufe weist der Prüfer im Browser ab.
   Ergebnis: { oeffnen, aktionen: [...], staende: [...] } – staende = Ansicht-Stand nach jeder Aktion (zum Vergleich alt/neu). */
var W = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
var LT = []; try { new PerformanceObserver(function (l) { l.getEntries().forEach(function (e) { LT.push({ s: e.startTime, d: e.duration }); }); }).observe({ type: 'longtask' }); } catch (e) {}
/* Zähler: Cockpit-Neuzeichnen (lauf ruft vbZeichnen/pfmZeichnen, beide fassen #dp-stage an), Bausteine, Grafiken, Speichern */
var Z = { pfm: 0, chart: 0, put: 0, cockpitMut: 0 };
try { if (window.Chart && !window.Chart.__ct) { var OC = window.Chart; var NC = function () { window.__ctZ.chart++; return Reflect.construct(OC, arguments, new.target || NC); }; Object.setPrototypeOf(NC, OC); NC.prototype = OC.prototype; NC.__ct = 1; window.Chart = NC; } } catch (e) {}
window.__ctZ = Z;   /* je Lauf neu: die Hüllen unten werden nur einmal gelegt und zählen in den Zähler des laufenden Laufs */
try { if (window.DpPfModell && DpPfModell.zeichne && !DpPfModell.__ct) { var oz = DpPfModell.zeichne; DpPfModell.zeichne = function () { window.__ctZ.pfm++; return oz.apply(this, arguments); }; DpPfModell.__ct = 1; } } catch (e) {}
try { if (!Auth.__ctA) { var oa = Auth.apiCall.bind(Auth); Auth.__ctA = 1; Auth.apiCall = function (u, o) { if (o && o.method && o.method !== 'GET' && /user-settings\/cockpit_ansicht/.test(u)) window.__ctZ.put++; return oa(u, o); }; } } catch (e) {}
var stage = document.getElementById('dp-stage');
try { new MutationObserver(function (ms) { ms.forEach(function (m) { if (!(m.target.closest && m.target.closest('#dp-pw,#pw-off'))) Z.cockpitMut++; }); }).observe(stage || document.body, { childList: true, subtree: true }); } catch (e) {}
/* Verzögerung einer Eingabe: wie lange wartet ein Klick, der jetzt käme (Nachricht an die Hauptschleife) */
var lag = [], lagAn = true;
(function probe() { if (!lagAn) return; var t = performance.now(); setTimeout(function () { lag.push({ s: t, d: performance.now() - t }); setTimeout(probe, 50); }, 0); })();
function fenster(t0, t1) {
  var l = LT.filter(function (x) { return x.s >= t0 - 1 && x.s < t1; }), g = lag.filter(function (x) { return x.s >= t0 && x.s < t1; });
  return { lt: Math.round(l.reduce(function (s, x) { return s + x.d; }, 0)), ltMax: Math.round(l.reduce(function (s, x) { return Math.max(s, x.d); }, 0)), ltN: l.length,
    tbt: Math.round(l.reduce(function (s, x) { return s + Math.max(0, x.d - 50); }, 0)), lagMax: Math.round(g.reduce(function (s, x) { return Math.max(s, x.d); }, 0)) };
}
function stand() { try { var A = DpGrafikenPortfolio.api.stand(); return JSON.stringify({ an: A.an, ord: A.ord, ordVb: A.ordVb, br: A.br, kz: A.kz, vorlage: A.vorlage }); } catch (e) { return 'fehler ' + e.message; } }
/* wartende Bilder, die gerade zu sehen sind (Arbeitsbereich, Palette, Vorlagenleiste, große Vorschau). Seit cockpit-tempo-2
   laden unsichtbare erst beim Blättern; vorher luden alle, dann ist „sichtbar“ ohnehin enthalten. */
function wartetSichtbar(p) {
  if (!p) return 0;
  return [].filter.call(p.querySelectorAll('.pw-wartet'), function (x) {
    var box = x.closest('#pw-pop,.pw-ab,.pw-pliste,.pw-vlw'); if (!box || !box.getClientRects().length) return false;
    var r = x.getBoundingClientRect(), b = box.getBoundingClientRect(); return r.bottom > b.top && r.top < b.bottom && r.right > b.left && r.left < b.right;
  }).length;
}
async function ruhig(maxMs) {   /* wartet, bis keine Bilder mehr nachladen und die Hauptschleife 400 ms frei war */
  var t0 = performance.now(), frei = 0;
  while (performance.now() - t0 < maxMs) {
    var a = performance.now(); await W(100); var d = performance.now() - a;
    var p = document.getElementById('dp-pw'), wartet = wartetSichtbar(p);
    frei = (d < 160 && !wartet) ? frei + d : 0; if (frei >= 400) break;
  }
  return performance.now() - t0;
}
var out = { oeffnen: null, aktionen: [], staende: [] };
if (document.getElementById('dp-pw')) { try { DpPfWerkstatt.zu(); } catch (e) {} }
await ruhig(8000);
var knopf = document.querySelector('[data-dp-gp="kopf"] [data-gp-a="ansicht"]');
if (!knopf) return { fehler: 'Knopf Ansicht anpassen fehlt' };
/* ── Öffnen ── */
var z0 = JSON.parse(JSON.stringify(Z)), t0 = performance.now();
knopf.click();
var tKlick = performance.now() - t0, tDialog = null, tBilder = null, tBedienbar = null;
for (var i = 0; i < 800; i++) {
  var p = document.getElementById('dp-pw');
  if (p && tDialog === null && p.querySelector('.pw-raster .pw-b, .pw-raster .pw-drop')) { tDialog = performance.now() - t0; }
  if (p && tDialog !== null && !wartetSichtbar(p)) { tBilder = performance.now() - t0; break; }
  await W(25);
}
var tRuhig = await ruhig(15000);
var t1 = performance.now();
var pw = document.getElementById('dp-pw');
/* bedienbar: ab hier antwortet die Seite auf jeden Klick in unter 100 ms (letzte Probe mit mehr als 100 ms Wartezeit) */
var spaet = lag.filter(function (x) { return x.s >= t0 && x.s < t1 && x.d > 100; }).pop();
tBedienbar = spaet ? (spaet.s + spaet.d - t0) : tDialog;
out.oeffnen = Object.assign({ klick: Math.round(tKlick), dialog: Math.round(tDialog), bilder: Math.round(tBilder), bedienbar: Math.round(tBedienbar), ruhig: Math.round(t1 - t0),
  wartenNoch: pw ? pw.querySelectorAll('.pw-wartet').length : 0, bausteine: pw ? pw.querySelectorAll('.pw-b').length : 0, palette: pw ? pw.querySelectorAll('.pw-pi').length : 0, minis: pw ? pw.querySelectorAll('.pw-mini').length : 0,
  knoten: pw ? pw.getElementsByTagName('*').length : 0, offscreen: (document.getElementById('pw-off') || { getElementsByTagName: function () { return []; } }).getElementsByTagName('*').length,
  pfm: Z.pfm - z0.pfm, chart: Z.chart - z0.chart, put: Z.put - z0.put, cockpitMut: Z.cockpitMut - z0.cockpitMut }, fenster(t0, t1));
out.staende.push({ a: 'offen', s: stand() });
/* ── Aktionen ── */
async function aktion(name, tun) {
  var p = document.getElementById('dp-pw'); if (!p) { out.aktionen.push({ a: name, fehler: 'Fenster zu' }); return; }
  var z = JSON.parse(JSON.stringify(Z)), k0 = p.getElementsByTagName('*').length, a = performance.now(), r = null;
  try { r = tun(p); } catch (e) { out.aktionen.push({ a: name, fehler: e.message }); return; }
  if (r === false) { out.aktionen.push({ a: name, fehler: 'Ziel fehlt' }); return; }
  var sync = performance.now() - a;
  await W(1300);   /* Speichern (500 ms entprellt) und Cockpit-Nachlauf (260 ms) fallen in dieses Fenster */
  await ruhig(6000);
  var b = performance.now(), p2 = document.getElementById('dp-pw');
  out.aktionen.push(Object.assign({ a: name, sync: Math.round(sync), dauer: Math.round(b - a), pfm: Z.pfm - z.pfm, chart: Z.chart - z.chart, put: Z.put - z.put, cockpitMut: Z.cockpitMut - z.cockpitMut,
    knotenNeu: p2 ? p2.getElementsByTagName('*').length - k0 : null }, fenster(a, b)));
  out.staende.push({ a: name, s: stand() });
}
function klick(sel) { return function (p) { var e = p.querySelector(sel); if (!e) return false; e.click(); }; }
var neuK = null;
await aktion('baustein-hinzu', function (p) { var e = p.querySelector('.pw-pim[data-pw="hinzu"]'); if (!e) return false; neuK = e.getAttribute('data-k'); e.click(); });
await aktion('breite', function (p) { var e = p.querySelector('[data-pw="breite"][data-k="' + neuK + '"]') || p.querySelector('[data-pw="breite"]'); if (!e) return false; e.click(); });
await aktion('verschieben', function (p) { var e = p.querySelector('.pw-b[data-k="' + neuK + '"]') || p.querySelector('.pw-b'); if (!e) return false; e.focus(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true })); });
await aktion('baustein-weg', function (p) { var e = p.querySelector('[data-pw="weg"][data-k="' + neuK + '"]'); if (!e) return false; e.click(); });
var kzK = null;
await aktion('kennzahl-hinzu', function (p) { var e = p.querySelector('.pw-pkz[data-pw="kzhinzu"]'); if (!e) return false; kzK = e.getAttribute('data-k'); e.click(); });
await aktion('kennzahl-weg', function (p) { var e = p.querySelector('[data-pw="kzweg"][data-k="' + kzK + '"]'); if (!e) return false; e.click(); });
await aktion('vorschau-gross', function (p) { var e = p.querySelectorAll('.pw-pim')[2] || p.querySelector('.pw-pim'); if (!e) return false; e.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); });
await aktion('palette-blaettern', function (p) { var pl = p.querySelector('.pw-pliste'); if (!pl) return false; pl.scrollTop = pl.scrollHeight; pl.dispatchEvent(new Event('scroll')); });
await aktion('palette-oben', function (p) { var pl = p.querySelector('.pw-pliste'); if (!pl) return false; pl.scrollTop = 0; pl.dispatchEvent(new Event('scroll')); });
await aktion('handy', klick('[data-pw="geraet"][data-k="handy"]'));
await aktion('bildschirm', klick('[data-pw="geraet"][data-k="pc"]'));
await aktion('vorlage', function (p) { var e = [].filter.call(p.querySelectorAll('[data-pw="vorlage"]'), function (x) { return !x.classList.contains('an'); })[1]; if (!e) return false; e.click(); });
await aktion('rueckgaengig', klick('[data-pw="rueck"]'));
await aktion('zuruecksetzen', klick('[data-pw="reset"]'));
await aktion('rueckgaengig-2', klick('[data-pw="rueck"]'));
await aktion('fertig', klick('.btn-gold[data-pw="zu"]'));
await ruhig(6000);
/* Cockpit nach dem Schließen: jedes Modul sichtbar genau dann, wenn die Ansicht es einschaltet, Reihenfolge und Breite wie im Stand */
out.cockpit = (function () {
  try {
    var G = DpGrafikenPortfolio, A = G.api.stand(), f = [];
    G.ANSICHT.forEach(function (a) { if (a.fest || a.vb) return; var el = G.api.ziel(a.k); if (!el) return;
      if (el.classList.contains('gp-aus') === G.sichtbar(a.k)) f.push(a.k + ' sichtbar falsch');
      var i = A.ord.indexOf(a.k); if (i >= 0 && el.style.order !== String(10 + i)) f.push(a.k + ' Reihenfolge ' + el.style.order + ' statt ' + (10 + i));
      if (i >= 0 && el.classList.contains('gp-halb') !== (((A.br && A.br[a.k]) || a.b || 'ganz') === 'halb')) f.push(a.k + ' Breite'); });
    return f;
  } catch (e) { return ['Fehler ' + e.message]; }
})();
lagAn = false;
out.zuletzt = stand();
return out;

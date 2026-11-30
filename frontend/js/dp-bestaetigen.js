/* ═══════════════════════════════════════════════════════════════════════
   dp-bestaetigen.js · v5290f5 · Rückfrage im DealPilot-Design statt Browser-confirm

   Marcel 30.11.2026 (zur Objektkarte, K1): jedes Löschen löste oben im Browser
   „wirklich löschen“ aus, „geht das vlt anders und einfacher … am besten nah am
   cursor“. Dasselbe gilt für „Stand neu nehmen“ in der Deal-Aktion: das
   Browser-confirm blockierte dort den ganzen Tab (gemessen 30.11.2026 an
   Habighorst 17, Staging 2026-1132).

   DpBestaetigen.frage({ text, titel?, ja?, nein?, gefahr?, anker? }) -> Promise<boolean>
     Kleine Karte direkt am Knopf, der geklickt wurde (anker, sonst das Ziel des
     laufenden Klicks, sonst oben mittig). Schließt NUR über die beiden Knöpfe
     oder Esc (= Nein), nie über einen Klick daneben (Marcel 24.11.2026).
   DpBestaetigen.hinweis(text, { anker? }) -> Promise<void>
     dieselbe Karte mit nur „OK“, für Meldungen, die vorher alert() waren.

   Farben: Gold nur als Whitelabel-Token (var(--wl-…)), Rot bleibt Statusfarbe.
   Kundentext ohne Gedankenstrich und Semikolon.
   ═══════════════════════════════════════════════════════════════════════ */
(function (global) {
  'use strict';
  if (global.DpBestaetigen) return;

  function stil() {
    if (document.getElementById('dp-bst-stil')) return;
    var s = document.createElement('style');
    s.id = 'dp-bst-stil';
    s.textContent = [
      '.dp-bst{position:fixed;z-index:2147483000;max-width:min(340px,calc(100vw - 24px));box-sizing:border-box;padding:14px 14px 12px;',
      'border-radius:12px;background:#15130F;color:#EDE7DA;border:1px solid var(--wl-c9a84c,#C9A84C);',
      'box-shadow:0 14px 40px rgba(0,0,0,.45);font:400 13px/1.45 Inter,system-ui,sans-serif}',
      '.dp-bst-t{font:600 13.5px/1.3 "Space Grotesk",Inter,sans-serif;margin:0 0 6px;color:var(--wl-e8cc7a,#E8CC7A)}',
      '.dp-bst-x{margin:0 0 12px;white-space:pre-line}',
      '.dp-bst-k{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}',
      '.dp-bst-k button{min-height:34px;padding:0 14px;border-radius:8px;font:600 12.5px Inter,sans-serif;cursor:pointer}',
      '.dp-bst-nein{background:transparent;color:#EDE7DA;border:1px solid rgba(237,231,218,.35)}',
      '.dp-bst-ja{background:linear-gradient(110deg,var(--wl-e8cc7a,#E8CC7A),var(--wl-c9a84c,#C9A84C) 55%,var(--wl-b8932f,#b8932f));color:#050505;border:0}',
      '.dp-bst-ja.gefahr{background:#B8625C;color:#fff}',
      '.dp-bst-k button:focus-visible{outline:2px solid var(--wl-e8cc7a,#E8CC7A);outline-offset:2px}'
    ].join('');
    document.head.appendChild(s);
  }

  function ankerVon(a) {
    if (a && a.getBoundingClientRect) return a;
    try { var ev = global.event; if (ev && ev.target && ev.target.getBoundingClientRect) return ev.target.closest ? (ev.target.closest('button,a,[role="button"]') || ev.target) : ev.target; } catch (e) {}
    try { var f = document.activeElement; if (f && f !== document.body && f.getBoundingClientRect) return f; } catch (e) {}
    return null;
  }

  function platzieren(karte, anker) {
    var vw = global.innerWidth, vh = global.innerHeight, kb = karte.getBoundingClientRect();
    var x = (vw - kb.width) / 2, y = 24;
    if (anker) {
      var r = anker.getBoundingClientRect();
      if (r.width || r.height) {
        x = r.left + r.width / 2 - kb.width / 2;
        y = r.bottom + 8;
        if (y + kb.height > vh - 8) y = r.top - kb.height - 8;
      }
    }
    x = Math.max(12, Math.min(x, vw - kb.width - 12));
    y = Math.max(12, Math.min(y, vh - kb.height - 12));
    karte.style.left = Math.round(x) + 'px';
    karte.style.top = Math.round(y) + 'px';
  }

  var offen = null;

  function oeffnen(o, nurOk) {
    stil();
    if (offen) offen(false);
    var anker = ankerVon(o.anker);
    return new Promise(function (fertig) {
      var karte = document.createElement('div');
      karte.className = 'dp-bst';
      karte.setAttribute('role', 'alertdialog');
      karte.setAttribute('aria-modal', 'false');
      var t = document.createElement('div'); t.className = 'dp-bst-t'; t.textContent = o.titel || (nurOk ? 'Hinweis' : 'Bitte bestätigen');
      var x = document.createElement('div'); x.className = 'dp-bst-x'; x.textContent = o.text || '';
      var k = document.createElement('div'); k.className = 'dp-bst-k';
      var nein = null;
      if (!nurOk) { nein = document.createElement('button'); nein.type = 'button'; nein.className = 'dp-bst-nein'; nein.textContent = o.nein || 'Abbrechen'; k.appendChild(nein); }
      var ja = document.createElement('button'); ja.type = 'button'; ja.className = 'dp-bst-ja' + (o.gefahr ? ' gefahr' : ''); ja.textContent = o.ja || (nurOk ? 'OK' : 'Ja');
      k.appendChild(ja);
      karte.appendChild(t); karte.appendChild(x); karte.appendChild(k);
      karte.style.left = '-9999px'; karte.style.top = '0';
      document.body.appendChild(karte);
      platzieren(karte, anker);
      var zu = function (wert) {
        if (!karte.parentNode) return;
        karte.parentNode.removeChild(karte);
        document.removeEventListener('keydown', taste, true);
        if (offen === zu) offen = null;
        try { if (anker && anker.focus) anker.focus({ preventScroll: true }); } catch (e) {}
        fertig(!!wert);
      };
      var taste = function (ev) { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); zu(nurOk); } };
      document.addEventListener('keydown', taste, true);
      ja.addEventListener('click', function (ev) { ev.stopPropagation(); zu(true); });
      if (nein) nein.addEventListener('click', function (ev) { ev.stopPropagation(); zu(false); });
      karte.addEventListener('click', function (ev) { ev.stopPropagation(); });
      offen = zu;
      try { (nein || ja).focus({ preventScroll: true }); } catch (e) {}
    });
  }

  /* v5380p2 · Vorschau-Funktion bestaetigen_karte (Marcel 30.11.2026: „als extra deklarieren“).
     Ohne Freigabe bleibt es beim Browser-confirm bzw. alert wie bisher auf Prod. */
  try { if (global.DpVorschau) global.DpVorschau.frei('bestaetigen_karte'); } catch (e) {}   /* Stand frueh laden */
  function _frei() { try { return !!(global.DpVorschau && global.DpVorschau.istFrei && global.DpVorschau.istFrei('bestaetigen_karte') === true); } catch (e) { return false; } }
  function _text(o) { return (o.titel ? o.titel + '\n\n' : '') + (o.text || ''); }

  global.DpBestaetigen = {
    frage: function (o) {
      o = typeof o === 'string' ? { text: o } : (o || {});
      if (!_frei()) return Promise.resolve(global.confirm(_text(o)));
      return oeffnen(o, false);
    },
    hinweis: function (text, o) {
      o = o || {}; o.text = text;
      if (!_frei()) { global.alert(_text(o)); return Promise.resolve(); }
      return oeffnen(o, true).then(function () {});
    }
  };
})(window);

'use strict';
/* ═══════════════════════════════════════════════════════════════════════
   mb-berichtsliste.js — v6640 · Berichte am Objekt und Übernahme nach Rückfrage

   Marcel, 08.12.2026 (Habighorst 17, selbst genutzt): „ich habe einen neuen
   Marktbericht erzeugt. leider taucht der nirgendwo auf. in irgendeinem
   Reiter sollte dort eine Liste sein, und wenn ein neuer Stufe-3-Bericht
   vorliegt, auch die Daten und Werte nach Frage, ob übernommen werden soll,
   angepasst werden.“

   GEMESSEN vorher (Staging, nur lesend): Bericht 703 vom 08.12.2026 06:47
   trägt die Objekt-ID (mb.object_snapshots.external_ref, object_key dp:…),
   die Karte (_mb_state) ist im selben Augenblick geschrieben. Er stand aber
   nur versteckt im Reiter Objekt: in der Auswahl am Verkehrswert (eine von
   34 Zeilen) und im Abgleich. Die Liste der Berichte gibt es nur im Reiter
   Deal-Aktion, und „Berichte ansehen →“ sprang dorthin. Im Modus „Selbst
   nutzen“ gibt es diesen Reiter in der Navigation nicht. Sechs ältere
   Berichte derselben Anschrift (alte Marktbericht-App, 04.11.2026) tragen
   keine Objekt-ID und fehlten in jeder Liste.

   Dieses Modul:
     · Liste aller Berichte des Objekts im Reiter Objekt, in der Box
       „Marktbericht abrufen“ (dort, wo Stufe 3 abgerufen wird): Datum,
       Stufe, Verkehrswert bzw. Marktpreisindikation, PDF, bei Stufe 3
       „Werte übernehmen“. Drei offen, der Rest aufklappbar.
     · Vorschläge: Berichte ohne Objektbezug an GENAU dieser Anschrift
       (Straße, Hausnummer, PLZ; geprüft im mb-Backend), zugeordnet nur
       auf Klick mit Rückfrage (lib/bericht_zuordnung.js).
     · Übernahme: liegt ein Stufe-3-Bericht vor, der neuer ist als der
       übernommene Stand (#_mb_uebernahme), fragt die App EINMAL je
       Bericht: Tabelle alt → neu, Haken je Zeile, „Übernehmen“ /
       „Nicht jetzt“. Leere Felder sind vorgehakt, eigene Angaben nicht.
       Liegenschaftszins und Sachwertfaktor nie vorgehakt: die App holt
       sie je Abruf amtlich, eine Übernahme schreibt sie als eigenen
       Ansatz fest. Fenster schließt nur über Schließen, × oder Esc.
   Rechnet nichts neu: alle Zahlen stehen so im Bericht.

   v6690 · Marcel 08.12.2026: „Du zeigst jetzt die ganze Liste an. Vielleicht zeigen wir immer nur den ersten
   aktiven Marktbericht … oben in die Zeile kompakt, da, wo wir die Stufen haben … und dann geht bei beiden,
   egal welcher Modus, ein Modal auf im DealPilot-Stil, wo man die Liste der Marktberichte hat, die man sich
   ansehen kann, die man auch löschen kann.“
     · Kopfzeile der Box „Marktbericht abrufen“ (#oe-mb-letzter): NUR der jüngste eingeblendete Bericht,
       gleich welche Stufe: Datum, Stufe, Wert, Ansehen/PDF, „Alle Berichte (n)“, bei Kapitalanlage
       „in Deal-Aktion →“. Die große Liste in der Box (v6640) ist weg.
     · Fenster „Marktberichte dieses Objekts“ (#dp-mbl-ov, Boarding-Rahmen): Liste mit Ansehen, PDF,
       Werte übernehmen, Ausblenden; Vorschläge für Altberichte; Ausgeblendete mit „wieder einblenden“.
     · Löschen = Ausblenden (#_mb_ausgeblendet am Objekt), nie endgültig, kein Backend-Aufruf.
   ═══════════════════════════════════════════════════════════════════════ */
(function (global) {
  if (global.DpMbBerichte) return;
  var VERSION = 'v6690';
  /* Automatisch gefragt wird nur bei Berichten ab Einführung dieser Rückfrage. Ältere Stufe-3-Berichte stehen in
     der Liste mit „Werte übernehmen“, sonst ginge das Fenster beim ersten Öffnen an jedem Bestandsobjekt auf. */
  var AB = Date.parse('2026-12-08T00:00:00Z');
  var OFFEN = 3;
  var doc = global.document;
  var $ = function (id) { return doc.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  function zahl(v) {
    if (v == null || v === '') return null;
    if (typeof v === 'number') return isFinite(v) ? v : null;
    var s = String(v).trim(); if (!s) return null;
    var n = (typeof global.parseDe === 'function') ? global.parseDe(s) : parseFloat(s.replace(/\./g, '').replace(',', '.'));
    return (n != null && isFinite(n)) ? n : null;
  }
  function de(n, d) {
    if (n == null || !isFinite(n)) return '–';
    try { return new Intl.NumberFormat('de-DE', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }).format(n); } catch (e) { return String(n); }
  }
  function eur(n) { return n == null ? '–' : de(Math.round(n), 0) + ' €'; }
  function datum(iso) { try { return new Date(iso).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }); } catch (e) { return String(iso || '').slice(0, 10); } }
  function uhr(iso) { try { return new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } }
  function isoTag(s) { var m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + '.' + m[2] + '.' + m[1] : String(s || ''); }
  function key() { return (typeof global._currentObjKey === 'string' && global._currentObjKey) ? global._currentObjKey : null; }
  function api(pfad, opt) {
    if (!global.Auth || typeof Auth.apiCall !== 'function') return Promise.resolve(null);
    return Auth.apiCall(pfad, opt || { method: 'GET' }).then(function (r) { return r || null; }, function (e) { return { _fehler: (e && e.message) || 'Fehler' }; });
  }
  function fv(id) { var e = $(id); return e ? String(e.value == null ? '' : e.value).trim() : ''; }

  /* ── Stand der Übernahme am Objekt (#_mb_uebernahme, gespeichert wie jedes Feld) ── */
  function stand() { try { var o = JSON.parse(fv('_mb_uebernahme') || 'null'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
  function standSetzen(o) {
    var e = $('_mb_uebernahme'); if (!e) return;
    e.value = JSON.stringify(o);
    try { e.dispatchEvent(new Event('input', { bubbles: true })); } catch (x) {}
  }

  /* ── Wert eines Verlaufseintrags: führendes Verfahren (Stufe 3) bzw. Marktpreisindikation ──
     Dieselbe Auswahl wie die Liste in der Deal-Aktion (deal-action-boarding.js v5160v1) und die Auswahl am
     Verkehrswert (objekt-reiter.js v1963/v6120): nur die ausgewiesenen Verfahren, Sachwert nur marktangepasst. */
  function hauptwert(h) {
    var st = String(h.wert_stufe || ''), drei = st === '3';
    var zv = Array.isArray(h.verfahren_ausgewiesen) ? h.verfahren_ausgewiesen : null;
    var zeig = function (k) { return !zv || zv.indexOf(k) >= 0; };
    var da = function (v) { return v != null && v !== '' && isFinite(Number(v)) && Number(v) > 0; };
    var ew = drei && zeig('ertragswert') && da(h.ertragswert_eur) ? Number(h.ertragswert_eur) : null;
    var sw = drei && zeig('sachwert') && da(h.sachwert_eur) && !(h.sachwert_vorlaeufig === true || h.sw_marktangepasst === false) ? Number(h.sachwert_eur) : null;
    var vg = drei ? (da(h.irw_vergleichswert_eur) ? Number(h.irw_vergleichswert_eur) : (h.vergleichsfaktor_amtlich && da(h.vergleichswert_eur) ? Number(h.vergleichswert_eur) : null)) : null;
    var fu = String(h.fuehrend || ''), haupt = null;
    if (fu === 'ertragswert' && ew != null) haupt = { wert: ew, art: 'Ertragswert' };
    else if (fu === 'sachwert' && sw != null) haupt = { wert: sw, art: 'Sachwert' };
    else if (fu === 'vergleichswert' && vg != null) haupt = { wert: vg, art: 'Vergleichswert' };
    else if (ew != null) haupt = { wert: ew, art: 'Ertragswert' };
    else if (sw != null) haupt = { wert: sw, art: 'Sachwert' };
    else if (vg != null) haupt = { wert: vg, art: 'Vergleichswert' };
    /* market_value ist seit v2367 schon um den Angebotsabschlag bereinigt; fehlt der Satz, ist der Bericht älter
       und wird NICHT nachgerechnet (v6540) */
    var mpi = da(h.market_value) ? { wert: Number(h.market_value), ohneAbschlag: !(h.angebot_abschlag_pct != null && h.angebot_abschlag_pct !== '') } : null;
    return { stufe: st, haupt: haupt, mpi: mpi, fuehrend: !!(haupt && fu && haupt.art.toLowerCase() === fu) };
  }

  /* ── Was der Bericht liefert und die App als Feld hat (rein, für den Prüfer) ──────────────────
     payload = voller Bericht (/reports/one data), h = Verlaufszeile (für den Verkehrswert, wie in der Liste),
     akt = { svwert, svw_herkunft, brw, brw_manuell, brw_stichtag, lzs_pct, sachwertfaktor, standardstufe }.
     Jede Zeile: { k, label, feld, alt, neu, altText, neuText, status: 'leer'|'gleich'|'anders', an, hinweis }.
     info: Zeilen ohne Feld (zur Kenntnis). */
  function werteAus(payload, h, akt) {
    payload = payload || {}; akt = akt || {}; h = h || {};
    var cc = payload.cross_check || {}, z = [], info = [];
    function zeile(k, label, feld, alt, neu, altText, neuText, o) {
      o = o || {};
      var gleich = alt != null && neu != null && (o.gleich ? o.gleich(alt, neu) : Math.abs(Number(alt) - Number(neu)) < 1e-9);
      var status = alt == null || alt === '' ? 'leer' : (gleich ? 'gleich' : 'anders');
      z.push({ k: k, label: label, feld: feld, alt: alt, neu: neu, altText: altText, neuText: neuText, status: status,
        an: status === 'leer' && !o.nieVorgehakt, hinweis: o.hinweis || '', setzen: o.setzen || null });
    }
    /* 1 · Verkehrswert: das führende Verfahren nach ImmoWertV (nie die Marktpreisindikation) */
    var hw = hauptwert(Object.assign({}, h, { wert_stufe: '3' }));
    if (hw.haupt) {
      var svAlt = zahl(akt.svwert);
      var herk = String(akt.svw_herkunft || '');
      var herkText = { gutachten: 'aus einem Gutachten', bank: 'Bankbewertung', marktbericht: 'aus einem Marktbericht', indikation: 'Marktpreisindikation', eigen: 'eigene Schätzung' }[herk] || '';
      zeile('svwert', 'Verkehrswert (' + hw.haupt.art + (hw.fuehrend ? ', führendes Verfahren' : '') + ')', 'svwert',
        svAlt, Math.round(hw.haupt.wert), svAlt == null ? '' : eur(svAlt) + (herkText ? ' · ' + herkText : ''), eur(hw.haupt.wert),
        { gleich: function (a, b) { return Math.abs(a - b) < 1; }, hinweis: [herk === 'gutachten' || herk === 'bank' ? 'Dein Wert stammt aus ' + (herk === 'bank' ? 'einer Bankbewertung' : 'einem Gutachten') + ', er bleibt, wenn du den Haken nicht setzt.' : '',
          /* Erbbaurecht: das Feld trägt den Wert wie Volleigentum, den Abschlag nach § 50 rechnet die App im Abschnitt Erbbaurecht (objekt-reiter) */
          cc.erbbaurecht && cc.erbbaurecht.ok && zahl(cc.erbbaurecht.erbbaurechtswert) ? 'Wert wie Volleigentum. Den Erbbaurechtswert (laut Bericht ' + eur(zahl(cc.erbbaurecht.erbbaurechtswert)) + ') rechnet die App im Abschnitt Erbbaurecht daraus.' : ''].filter(Boolean).join(' ') });
    }
    /* 2 · Bodenrichtwert und Stichtag (BORIS des Berichts) */
    var lv = payload.land_value || {};
    var brwNeu = lv.available !== false ? zahl(lv.value_sqm) : null;
    if (brwNeu != null && brwNeu > 0) {
      var brwAlt = zahl(akt.brw);
      zeile('brw', 'Bodenrichtwert', 'brw', brwAlt, brwNeu, brwAlt == null ? '' : de(brwAlt, brwAlt % 1 ? 2 : 0) + ' €/m²', de(brwNeu, brwNeu % 1 ? 2 : 0) + ' €/m²',
        { hinweis: zahl(akt.brw_manuell) != null ? 'Dein eigener Ansatz (' + de(zahl(akt.brw_manuell), 0) + ' €/m²) bleibt davon unberührt.' : '' });
      var stNeu = /^\d{4}-\d{2}-\d{2}/.test(String(lv.stichtag || '')) ? String(lv.stichtag).slice(0, 10) : null;
      if (stNeu) {
        var stAlt = String(akt.brw_stichtag || '').trim() || null;
        zeile('brw_stichtag', 'Stichtag Bodenrichtwert', 'brw_stichtag', stAlt, stNeu, stAlt ? isoTag(stAlt) : '', isoTag(stNeu),
          { gleich: function (a, b) { return String(a).slice(0, 10) === String(b).slice(0, 10); } });
      }
    }
    /* 3 · Liegenschaftszins - nur wenn der Bericht ein Ertragswertverfahren ausweist */
    var ew = cc.ertragswert || {};
    var lzs = ew.available !== false && !ew.nicht_ausgewiesen ? zahl(ew.liegenschaftszins_pct) : null;
    if (lzs != null && lzs > 0) {
      var lzsAlt = zahl(akt.lzs_pct);
      zeile('lzs_pct', 'Liegenschaftszins' + (ew.liegenschaftszins_stufe ? ' (Stufe ' + ew.liegenschaftszins_stufe + ')' : ''), 'lzs_pct', lzsAlt, lzs,
        lzsAlt == null ? 'automatisch je Abruf' : de(lzsAlt, 2) + ' % · eigener Ansatz', de(lzs, 2) + ' %',
        { nieVorgehakt: true, gleich: function (a, b) { return Math.abs(a - b) < 0.005; }, hinweis: 'Ohne Eintrag holt die App den amtlichen Satz bei jedem Abruf selbst. Ein Haken schreibt ihn als eigenen Ansatz fest.' });
    }
    /* 4 · Sachwertfaktor - nur marktangepasst und als Zahl */
    var sw = cc.sachwert || {};
    var f = sw.sachwertfaktor, fw = f && typeof f === 'object' ? zahl(f.wert) : zahl(f);
    if (fw != null && fw > 0 && sw.marktangepasst !== false && sw.vorlaeufig !== true) {
      var fAlt = zahl(akt.sachwertfaktor);
      zeile('sachwertfaktor', 'Sachwertfaktor' + (f && f.stufe ? ' (Stufe ' + f.stufe + ')' : ''), 'sachwertfaktor', fAlt, fw,
        fAlt == null ? 'automatisch je Abruf' : de(fAlt, 3) + ' · eigener Ansatz', de(fw, 3),
        { nieVorgehakt: true, gleich: function (a, b) { return Math.abs(a - b) < 0.0005; }, hinweis: 'Ohne Eintrag liest die App den Faktor des Ausschusses je Abruf selbst. Ein Haken schreibt ihn als eigenen Ansatz fest.' });
    }
    /* Zur Kenntnis: im Bericht gerechnet, aber kein Eingabefeld, das ihn trägt */
    var gs = sw.ausstattung_gewogen && zahl(sw.ausstattung_gewogen.gewogene_stufe);
    if (gs != null) info.push({ k: 'standardstufe', label: 'Standardstufe', alt: akt.standardstufe ? String(akt.standardstufe) : '–', neu: de(gs, 2) + ' (gewogen aus den Bauteilen)' });
    var rnd = zahl(sw.restnutzungsdauer_jahre) || zahl(ew.restnutzungsdauer_jahre), gnd = zahl(sw.gesamtnutzungsdauer_jahre) || zahl(ew.gesamtnutzungsdauer_jahre);
    if (rnd != null) info.push({ k: 'rnd', label: 'Restnutzungsdauer', alt: 'aus Baujahr und Modernisierung', neu: de(rnd, 0) + ' Jahre' + (gnd ? ' von ' + de(gnd, 0) : '') });
    var rent = (payload.valuation && payload.valuation.rent) || payload.rent || {};
    if (zahl(rent.median_per_sqm) != null) info.push({ k: 'marktmiete', label: 'Marktmiete (aktueller Marktdurchschnitt)', alt: '', neu: de(zahl(rent.median_per_sqm), 2) + ' €/m²' });
    var band = cc.miete_band && cc.miete_band.spanne;
    if (band && zahl(band.unten) != null && zahl(band.oben) != null) info.push({ k: 'vergleichsmiete', label: 'Vergleichsmiete', alt: '', neu: de(zahl(band.unten), 2) + ' bis ' + de(zahl(band.oben), 2) + ' €/m²' });
    return { zeilen: z, info: info, waehlbar: z.filter(function (x) { return x.status !== 'gleich'; }).length };
  }
  function aktuelleWerte() {
    var o = {}; ['svwert', 'svw_herkunft', 'brw', 'brw_manuell', 'brw_stichtag', 'lzs_pct', 'sachwertfaktor', 'standardstufe'].forEach(function (k) { o[k] = fv(k); });
    return o;
  }

  /* ── Stil ─────────────────────────────────────────────────────────── */
  function stil() {
    if ($('dp-mbl-stil')) return;
    var G = 'var(--wl-c9a84c, #C9A84C)', GD = 'var(--wl-b8932f, #b8932f)', T = 'var(--ch, #2A2727)', M = 'var(--muted, #7A7370)', L = 'var(--border-g, #e9dcb3)';
    var s = doc.createElement('style'); s.id = 'dp-mbl-stil';
    s.textContent = [
      /* v6690 · der jüngste aktive Bericht kompakt in der Kopfzeile der Box „Marktbericht abrufen“ (über den Stufen) */
      '#oe-abruf-box > .card-title{flex-wrap:wrap;row-gap:6px}',
      '#oe-abruf-box > .card-title.mbk-an .oe-ct-hint{display:none}',
      '.oe-mbk{margin-left:auto;display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;min-width:0;text-transform:none;letter-spacing:0;font:400 12px Inter,system-ui,sans-serif;color:' + T + '}',
      '.oe-mbk:empty{display:none}',
      '.oe-mbk-lbl{font:600 9.5px "JetBrains Mono",monospace;letter-spacing:.6px;text-transform:uppercase;color:' + M + '}',
      '.oe-mbk-dat{font:600 12px "JetBrains Mono",monospace}',
      '.oe-mbk-wert{font:700 12.5px "JetBrains Mono",monospace;white-space:nowrap}.oe-mbk-wert small{font:500 10.5px Inter,system-ui,sans-serif;color:' + M + ';margin-left:2px}',
      '.oe-mbk-leer{color:' + M + '}',
      '.oe-mbk .oe-btn{padding:3px 9px !important;font-size:11.5px !important;min-height:0 !important;line-height:1.4}',
      '.oe-mbk-alle,.oe-mbk-deal{border:0;background:none;padding:3px 2px;font:600 11.5px Inter,system-ui,sans-serif;color:' + GD + ';cursor:pointer;text-decoration:underline;text-underline-offset:3px;text-decoration-color:' + L + ';white-space:nowrap}',
      '.oe-mbk-alle:hover,.oe-mbk-deal:hover{text-decoration-color:' + G + '}',
      '.oe-mbl-pille{display:inline-block;font:600 9.5px "JetBrains Mono",monospace;padding:1px 6px;border-radius:4px;border:1px solid ' + G + ';color:' + GD + ';margin-left:6px;vertical-align:1px;letter-spacing:0;text-transform:none}',
      '.oe-mbk .oe-mbl-pille{margin-left:0}',
      '.oe-mbl-pille.neu{background:' + G + ';color:#050505}',
      '@media (max-width:620px){.oe-mbk{margin-left:0;flex-basis:100%}.oe-mbk .oe-btn,.oe-mbk-alle,.oe-mbk-deal{min-height:36px !important}}',
      /* Fenster „Marktberichte dieses Objekts“: Bausteine von object-actions.js / modal-boarding-skin.js (.oabi-*) */
      '.oabi-ov.dp-mbl-mode .oabi-modal{width:min(880px,100%);max-height:92vh;display:flex;flex-direction:column}',
      '.dp-mbl-mode .oabi-body{padding:6px 22px 16px;font:400 13px/1.5 Inter,system-ui,sans-serif;color:' + T + ';overflow:auto}',
      '.oe-mbl-z{display:grid;grid-template-columns:92px minmax(0,1fr) auto auto;gap:10px;align-items:center;padding:9px 0;border-top:1px solid ' + L + ';font-size:12.5px}',
      '.oe-mbl-z:first-child{border-top:0}',
      '.oe-mbl-dat{font-family:"JetBrains Mono",monospace;font-size:11.5px}.oe-mbl-dat small{display:block;color:' + M + ';font-size:10.5px}',
      '.oe-mbl-art{min-width:0}.oe-mbl-art b{font-weight:600}.oe-mbl-art small{display:block;color:' + M + ';font-size:11px;line-height:1.35}',
      '.oe-mbl-wert{font-family:"JetBrains Mono",monospace;font-weight:700;text-align:right;white-space:nowrap}.oe-mbl-wert small{display:block;font:600 9.5px Inter,system-ui,sans-serif;letter-spacing:.4px;text-transform:uppercase;color:' + GD + '}',
      '.oe-mbl-akt{display:flex;gap:6px;justify-content:flex-end;flex-wrap:wrap}',
      '.dp-mbl-mode .oe-btn.solid{background:linear-gradient(110deg,var(--wl-e8cc7a, #E8CC7A),' + G + ' 55%,' + GD + ');color:#050505;border-color:transparent;font-weight:600}',
      '.oe-mbl-aus{color:' + M + ' !important}',
      '.oe-mbl-teil{margin:14px 0 2px;font:600 10px "JetBrains Mono",monospace;letter-spacing:.6px;text-transform:uppercase;color:' + M + '}',
      '.oe-mbl-teil+p{margin:0 0 4px;color:' + M + ';font-size:11.5px;line-height:1.45}',
      '.oe-mbl-leer{padding:14px 0;color:' + M + '}',
      '.oe-mbl-hinweis{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:10px 0 2px;padding:8px 12px;border:1px solid ' + L + ';border-radius:8px;background:color-mix(in srgb, ' + G + ' 7%, #fff);font-size:12.5px}',
      '.oe-mbl-hinweis span{flex:1;min-width:180px}',
      '.oe-mbl-ausgeblendet .oe-mbl-z{opacity:.72}',
      '.dp-mbl-mode .oabi-foot{display:flex;align-items:center;gap:10px;flex:none;flex-wrap:wrap}.dp-mbl-mode .oabi-foot>span{flex:1;color:' + M + ';font-size:12px}',
      '@media (max-width:640px){.oabi-ov.dp-mbl-mode{padding:0;align-items:stretch}.oabi-ov.dp-mbl-mode .oabi-modal{max-height:none;height:100%;width:100%;border-radius:0;border:0}.dp-mbl-mode .oabi-body{padding:4px 14px 12px}'
        + '.oe-mbl-z{grid-template-columns:78px minmax(0,1fr);row-gap:6px}.oe-mbl-wert{text-align:left;grid-column:2}.oe-mbl-akt{grid-column:1/-1;justify-content:flex-start}.oe-mbl-akt .oe-btn{min-height:40px}.dp-mbl-mode .oabi-foot>span{display:none}}',
      /* Fenster „Werte übernehmen“ (v6640) */
      '.oabi-ov.dp-mbu-mode .oabi-modal{width:min(760px,100%);max-height:92vh;display:flex;flex-direction:column}',
      '.dp-mbu-mode .oabi-body{padding:14px 22px 16px;font:400 13px/1.5 Inter,system-ui,sans-serif;color:' + T + ';overflow:auto}',
      '.dp-mbu-t{width:100%;border-collapse:collapse;font-size:12.5px}',
      '.dp-mbu-t th{font:600 10px "JetBrains Mono",monospace;letter-spacing:.6px;text-transform:uppercase;color:' + M + ';text-align:left;padding:6px 8px;border-bottom:1px solid var(--border, #E7E2DC)}',
      '.dp-mbu-t td{padding:8px;border-bottom:1px solid rgba(42,39,39,.07);vertical-align:top}',
      '.dp-mbu-t td.z{font-family:"JetBrains Mono",monospace;white-space:nowrap}',
      '.dp-mbu-t td.neu{font-weight:700}.dp-mbu-t small{display:block;color:' + M + ';font-size:11px;font-weight:400;font-family:Inter,system-ui,sans-serif;white-space:normal}',
      '.dp-mbu-t tr.gleich td{color:' + M + '}.dp-mbu-t input[type=checkbox]{width:17px;height:17px;accent-color:' + G + ';cursor:pointer}',
      '.dp-mbu-st{display:inline-block;font:600 9.5px "JetBrains Mono",monospace;padding:1px 6px;border-radius:4px;border:1px solid;margin-left:6px}',
      '.dp-mbu-st.leer{color:#3FA56C;border-color:#3FA56C}.dp-mbu-st.anders{color:' + GD + ';border-color:' + G + '}.dp-mbu-st.gleich{color:' + M + ';border-color:var(--border, #E7E2DC)}',
      '.dp-mbu-info{margin:12px 0 0;padding:8px 12px;border:1px solid var(--border, #E7E2DC);border-radius:8px;background:#fff;font-size:12px}',
      '.dp-mbu-info b{display:block;font:600 10px "JetBrains Mono",monospace;letter-spacing:.6px;text-transform:uppercase;color:' + M + ';margin-bottom:4px}',
      '.dp-mbu-info div{display:flex;justify-content:space-between;gap:12px;padding:2px 0}',
      '.dp-mbu-mode .oabi-foot{display:flex;align-items:center;gap:10px;flex:none}.dp-mbu-mode .oabi-foot>span{flex:1;color:' + M + ';font-size:12px}',
      '@media (max-width:640px){.oabi-ov.dp-mbu-mode{padding:0;align-items:stretch}.oabi-ov.dp-mbu-mode .oabi-modal{max-height:none;height:100%;width:100%;border-radius:0;border:0}.dp-mbu-mode .oabi-body{padding:12px 14px}.dp-mbu-t th:nth-child(3),.dp-mbu-t td:nth-child(3){display:none}.dp-mbu-mode .oabi-foot>span{display:none}}'
    ].join('\n');
    doc.head.appendChild(s);
  }

  /* ── Zustand ─────────────────────────────────────────────────────── */
  var Z = { key: null, lauf: 0, liste: [], vor: [], laedt: false, zuordnenFrage: null, ausFrage: null, zuletztAus: null };

  /* ── Ausblenden statt Löschen (v6690) ──────────────────────────────
     Marcel 08.12.2026: „… die man sich ansehen kann, die man auch löschen kann“. Gelöscht wird nichts
     (Memory verloren-statt-loeschen): der Bericht bleibt in der Datenbank, das Objekt merkt sich nur, dass er
     ausgeblendet ist (#_mb_ausgeblendet, {report_id: Zeitpunkt}, gespeichert wie jedes Feld, beim Laden
     zurückgesetzt). Kein Aufruf ans Backend, also auch keine Wirkung auf das Kontingent (ein Abruf bleibt
     verbraucht). Übernommene Werte (#_mb_uebernahme) und die Karte (#_mb_state) bleiben, wie sie sind: was im
     Objekt steht, ist eine Angabe des Objekts, kein Teil der Liste. Wieder einblenden im Fenster. */
  function aus() { try { var o = JSON.parse(fv('_mb_ausgeblendet') || 'null'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } }
  function istAus(rid) { return Object.prototype.hasOwnProperty.call(aus(), String(rid | 0)); }
  function ausSetzen(o) {
    var e = $('_mb_ausgeblendet'); if (!e) return false;
    e.value = Object.keys(o).length ? JSON.stringify(o) : '';
    try { e.dispatchEvent(new Event('input', { bubbles: true })); } catch (x) {}
    return true;
  }
  function aktive() { return Z.liste.filter(function (x) { return !istAus(x.report_id); }); }
  function ausgeblendete() { return Z.liste.filter(function (x) { return istAus(x.report_id); }); }
  function geaendert() {
    zeichnen();
    try { global.dispatchEvent(new CustomEvent('dp:mb-berichte-geaendert')); } catch (e) {}
  }
  function ausblenden(rid) {
    rid = rid | 0; if (!rid) return false;
    var o = aus(); o[String(rid)] = new Date().toISOString();
    if (!ausSetzen(o)) return false;
    Z.zuletztAus = rid; Z.ausFrage = null;
    speichern(); geaendert();
    return true;
  }
  function einblenden(rid) {
    rid = rid | 0;
    var o = aus(); if (!Object.prototype.hasOwnProperty.call(o, String(rid))) return false;
    delete o[String(rid)];
    if (!ausSetzen(o)) return false;
    if (Z.zuletztAus === rid) Z.zuletztAus = null;
    speichern(); geaendert();
    return true;
  }
  function zeileVon(rid) { return Z.liste.filter(function (x) { return (x.report_id | 0) === (rid | 0); })[0] || null; }
  /* Rückfrage vor dem Ausblenden: Karte am Knopf (dp-bestaetigen.js), ohne sie zweiter Klick */
  function ausblendenFragen(rid, anker) {
    rid = rid | 0; var h = zeileVon(rid);
    var was = h ? 'Bericht vom ' + datum(h.created_at) + ', ' + uhr(h.created_at) + ' Uhr (Stufe ' + (h.wert_stufe || '?') + ').\n\n' : '';
    var text = was + 'Gelöscht wird nichts: der Bericht bleibt gespeichert und lässt sich im Fenster „Alle Berichte“ unter „Ausgeblendet“ wieder einblenden. Übernommene Werte bleiben im Objekt, das Kontingent ändert sich nicht.';
    if (global.DpBestaetigen && typeof DpBestaetigen.frage === 'function') {
      return DpBestaetigen.frage({ titel: 'Diesen Bericht ausblenden?', text: text, ja: 'Ausblenden', nein: 'Abbrechen', anker: anker || null })
        .then(function (ok) { if (ok) { ausblenden(rid); if (typeof global.toast === 'function') toast('Bericht ausgeblendet, er bleibt gespeichert'); } return !!ok; });
    }
    if (Z.ausFrage !== rid) { Z.ausFrage = rid; zeichnen(); return Promise.resolve(false); }
    ausblenden(rid); return Promise.resolve(true);
  }

  /* ── Kopfzeile: nur der jüngste aktive Bericht (v6690) ─────────────
     Marcel 08.12.2026: „Wir zeigen immer nur den ersten an … oben in die Zeile kompakt, da, wo wir die Stufen
     haben.“ Die Zeile steht im Kopf der Box „Marktbericht abrufen“, gleich welche Stufe der Bericht hat.
     Gemessen auf Staging 1280 px: Kopf 959 px breit, Titel rund 160 px, frei rund 790 px; der Hinweis
     „Stufe frei wählbar …“ (209 px) weicht, solange die Zeile steht. Darunter bricht sie in eine eigene Zeile um. */
  function kapitalanlage() { return !(doc.body && doc.body.classList && doc.body.classList.contains('eig-obj')); }
  function streifenHost() {
    var h = $('oe-mb-letzter'); if (h) return h;
    var t = doc.querySelector('#oe-abruf-box > .card-title'); if (!t) return null;
    h = doc.createElement('span'); h.id = 'oe-mb-letzter'; h.className = 'oe-mbk'; t.appendChild(h);
    return h;
  }
  function refVon(h) { return /^[0-9a-f-]{36}$/i.test(String(h.external_ref || '')) ? String(h.external_ref) : ''; }
  function knoepfe(h) {
    var rid = h.report_id | 0, drei = String(h.wert_stufe) === '3';
    return (drei ? '<button type="button" class="oe-btn btn-clean" data-mbl-ansehen="' + rid + '" data-mbl-ref="' + esc(refVon(h)) + '" title="Profi-Bericht ansehen, dort auch drucken oder als PDF speichern">Ansehen</button>' : '')
      + '<button type="button" class="oe-btn btn-clean" data-mbl-pdf="' + rid + '" title="Marktbericht als PDF (Profi-Bericht)">PDF</button>';
  }
  function streifenHtml() {
    if (!key()) return '';
    var A = aktive(), n = A.length;
    var alle = '<button type="button" class="oe-mbk-alle btn-clean" id="oe-mb-liste" title="Alle Marktberichte dieses Objekts: ansehen, PDF, Werte übernehmen, ausblenden">Alle Berichte (' + n + ')</button>';
    var deal = kapitalanlage() ? '<button type="button" class="oe-mbk-deal btn-clean" data-mbl-deal="1" title="Zur Liste der Marktberichte im Reiter Deal-Aktion">in Deal-Aktion →</button>' : '';
    if (Z.laedt && !Z.liste.length) return '<span class="oe-mbk-leer">Berichte werden gelesen …</span>';
    if (!n) return '<span class="oe-mbk-leer">' + (Z.liste.length ? 'Kein eingeblendeter Bericht' : 'Noch kein Bericht') + '</span>' + (Z.liste.length || Z.vor.length ? alle : '') + deal;
    var h = A[0], w = hauptwert(h), st = String(h.wert_stufe || '');
    var wert = w.haupt ? eur(w.haupt.wert) : (w.mpi ? eur(w.mpi.wert) : '–');
    var wArt = w.haupt ? 'Verkehrswert' : (w.mpi ? 'Marktpreisindikation' : 'kein Wert');
    return '<span class="oe-mbk-lbl">Letzter Bericht</span>'
      + '<span class="oe-mbk-dat" title="' + esc(uhr(h.created_at)) + ' Uhr">' + datum(h.created_at) + '</span>'
      + '<span class="oe-mbl-pille">Stufe ' + esc(st || '?') + '</span>'
      + '<span class="oe-mbk-wert" data-mbk-rid="' + (h.report_id | 0) + '" title="' + esc(wArt + (w.haupt ? ' (' + w.haupt.art + ')' : '')) + '">' + wert + '<small>' + wArt + '</small></span>'
      + knoepfe(h) + alle + deal;
  }

  /* ── Zeile im Fenster ────────────────────────────────────────────── */
  function zeileHtml(h, o) {
    var w = hauptwert(h), rid = h.report_id | 0, st = w.stufe;
    var drei = st === '3';
    var art = drei ? 'Wertermittlung' : (st === '2' ? 'Erweiterte Marktpreisindikation' : 'Marktpreisindikation');
    var neben = [];
    if (w.haupt && w.mpi) neben.push('Marktpreisindikation ' + eur(w.mpi.wert) + (w.mpi.ohneAbschlag ? ' (ohne Abschlag, älterer Bericht)' : ''));
    if (h.wertermittlungsstichtag) { try { var ws = JSON.parse(h.wertermittlungsstichtag); if (ws && ws.datum) neben.push('Stichtag ' + isoTag(ws.datum)); } catch (e) {} }
    var wert = w.haupt
      ? '<div class="oe-mbl-wert">' + eur(w.haupt.wert) + '<small>Verkehrswert · ' + esc(w.haupt.art) + '</small></div>'
      : (w.mpi ? '<div class="oe-mbl-wert">' + eur(w.mpi.wert) + '<small>Marktpreisindikation</small></div>' : '<div class="oe-mbl-wert"><small>kein Wert</small></div>');
    var akt;
    if (o.vorschlag) akt = '<button type="button" class="oe-btn btn-clean" data-mbl-zuordnen="' + rid + '">' + (Z.zuordnenFrage === rid ? 'wirklich zuordnen?' : 'diesem Objekt zuordnen') + '</button>';
    else if (o.ausgeblendet) akt = '<button type="button" class="oe-btn btn-clean" data-mbl-ein="' + rid + '">wieder einblenden</button>';
    else akt = knoepfe(h)
      + (drei ? '<button type="button" class="oe-btn btn-clean' + (o.neuster ? ' solid' : '') + '" data-mbl-uebernehmen="' + rid + '">Werte übernehmen</button>' : '')
      + '<button type="button" class="oe-btn btn-clean oe-mbl-aus" data-mbl-aus="' + rid + '" title="Aus der Liste nehmen. Der Bericht bleibt gespeichert und lässt sich wieder einblenden.">' + (Z.ausFrage === rid ? 'wirklich ausblenden?' : 'Ausblenden') + '</button>';
    var pillen = '<span class="oe-mbl-pille">Stufe ' + esc(st || '?') + '</span>'
      + (o.uebernommen ? '<span class="oe-mbl-pille neu">übernommen</span>' : '');
    return '<div class="oe-mbl-z" data-mbl-rid="' + rid + '">'
      + '<div class="oe-mbl-dat">' + datum(h.created_at) + '<small>' + uhr(h.created_at) + ' Uhr</small></div>'
      + '<div class="oe-mbl-art"><b>' + art + '</b>' + pillen + (neben.length ? '<small>' + esc(neben.join(' · ')) + '</small>' : '') + (o.vorschlag && h.address ? '<small>' + esc(h.address) + '</small>' : '') + '</div>'
      + wert + '<div class="oe-mbl-akt">' + akt + '</div></div>';
  }

  /* ── Fenster „Marktberichte dieses Objekts“ (v6690) ────────────────
     EINE Liste für alle Stellen: Kopfzeile im Reiter Objekt bzw. Haus (beide Modi), Absprung aus der Deal-Aktion,
     dpMbBerichteZeigen. Boarding-Rahmen (modal-boarding-skin.js), schließt nur über Schließen, × oder Esc. */
  function fensterListe() {
    var ov = $('dp-mbl-ov'); if (!ov) return;
    var A = aktive(), B = ausgeblendete(), S = stand();
    var neusterDrei = A.filter(function (x) { return String(x.wert_stufe) === '3'; })[0];
    var sub = ov.querySelector('.oabi-sub');
    if (sub) sub.textContent = Z.laedt && !Z.liste.length ? 'Berichte werden gelesen …'
      : (A.length ? A.length + (A.length === 1 ? ' Bericht' : ' Berichte') + ', neueste zuerst' : 'Kein eingeblendeter Bericht')
        + (B.length ? ', ' + B.length + ' ausgeblendet' : '') + '. Ansehen, als PDF laden, Werte übernehmen. Ausblenden löscht nichts.';
    var r = '';
    if (Z.zuletztAus && istAus(Z.zuletztAus)) {
      var hz = zeileVon(Z.zuletztAus);
      r += '<div class="oe-mbl-hinweis"><span>Bericht' + (hz ? ' vom ' + datum(hz.created_at) + ', ' + uhr(hz.created_at) + ' Uhr,' : '') + ' ausgeblendet. Er bleibt gespeichert.</span>'
        + '<button type="button" class="oe-btn btn-clean" data-mbl-ein="' + (Z.zuletztAus | 0) + '">Rückgängig</button></div>';
    }
    if (!A.length && !Z.laedt) r += '<div class="oe-mbl-leer">' + (B.length ? 'Alle Berichte sind ausgeblendet, siehe unten.' : 'Noch kein Marktbericht für dieses Objekt. Abgerufen wird in der Box „Marktbericht abrufen“.') + '</div>';
    r += '<div class="oe-mbl-teil-liste">' + A.map(function (x) { return zeileHtml(x, { neuster: x === neusterDrei, uebernommen: S.rid && Number(S.rid) === (x.report_id | 0) }); }).join('') + '</div>';
    if (Z.vor.length) {
      r += '<div class="oe-mbl-teil">Vorschläge · ' + Z.vor.length + (Z.vor.length === 1 ? ' älterer Bericht' : ' ältere Berichte') + ' ohne Objektbezug</div>'
        + '<p>An genau dieser Anschrift, erstellt in der früheren Marktbericht-Ansicht. Sie gehören keinem Objekt. Zugeordnet wird nur auf deinen Klick.</p>'
        + '<div>' + Z.vor.map(function (x) { return zeileHtml(x, { vorschlag: true }); }).join('') + '</div>';
    }
    if (B.length) {
      r += '<div class="oe-mbl-teil">Ausgeblendet · ' + B.length + '</div><p>Gespeichert, nur aus den Listen genommen.</p>'
        + '<div class="oe-mbl-ausgeblendet">' + B.map(function (x) { return zeileHtml(x, { ausgeblendet: true }); }).join('') + '</div>';
    }
    var body = ov.querySelector('.oabi-body'); if (body) body.innerHTML = r;
  }
  function fensterOeffnen() {
    stil();
    var alt = $('dp-mbl-ov'); if (alt) alt.parentNode.removeChild(alt);
    var ov = doc.createElement('div'); ov.className = 'oabi-ov dp-mbl-mode'; ov.id = 'dp-mbl-ov';
    ov.innerHTML = '<div class="oabi-modal" role="dialog" aria-modal="true" aria-label="Marktberichte dieses Objekts">'
      + '<div class="oabi-head"><span></span><h3>Marktberichte dieses Objekts</h3></div>'
      + '<div class="oabi-sub"></div><div class="oabi-body"></div>'
      /* der erste Knopf ohne .primary ist „Schließen“: das × des Boarding-Rahmens klickt genau ihn */
      + '<div class="oabi-foot"><button type="button" class="oabi-btn" data-mbl-zu="1">Schließen</button><span>Gespeichert bleibt jeder Bericht, auch ein ausgeblendeter.</span>'
      + (kapitalanlage() ? '<button type="button" class="oabi-btn" data-mbl-deal="1">Liste in der Deal-Aktion</button>' : '') + '</div></div>';
    doc.body.appendChild(ov);
    function escL(e) {
      if (e.key !== 'Escape' || $('dp-mbl-ov') !== ov) return;
      /* ein Fenster darüber (Übernahme, Profi-Vorschau, Rückfrage) schließt zuerst */
      if ($('dp-mbu-ov') || $('dp-profi-vorschau') || doc.querySelector('.dp-bst')) return;
      fensterZu();
    }
    ov._escL = escL;
    doc.addEventListener('keydown', escL);
    /* kein Klick daneben: am Hintergrund hängt kein Schließen, Klicks laufen über den Handler unten (data-mbl-*) */
    fensterListe();
    try { var f = ov.querySelector('[data-mbl-zu]'); if (f) f.focus({ preventScroll: true }); } catch (e) {}
    return ov;
  }
  function fensterZu() {
    var ov = $('dp-mbl-ov'); if (!ov) return;
    if (ov._escL) doc.removeEventListener('keydown', ov._escL);
    ov.parentNode.removeChild(ov);
    Z.zuletztAus = null; Z.ausFrage = null; Z.zuordnenFrage = null;
  }

  function zeichnen() {
    var h = streifenHost();
    stil();
    if (h) {
      h.innerHTML = streifenHtml();
      var t = h.parentNode; if (t && t.classList) t.classList.toggle('mbk-an', !!h.innerHTML);
    }
    /* v6640-Liste in der Box gibt es nicht mehr (v6690): ein alter Stand aus dem Cache verschwindet */
    var alt = $('oe-mb-berichte'); if (alt && alt.parentNode) alt.parentNode.removeChild(alt);
    fensterListe();
  }
  function laden() {
    var k = key();
    Z.lauf++; var lauf = Z.lauf;
    if (k !== Z.key) { Z.key = k; Z.liste = []; Z.vor = []; Z.zuordnenFrage = null; Z.ausFrage = null; Z.zuletztAus = null; }
    if (!k) { zeichnen(); return Promise.resolve(null); }
    Z.laedt = true; zeichnen();
    return Promise.all([
      api('/marktbericht/objects/history?ref=' + encodeURIComponent(k)),
      api('/marktbericht/objects/ohne-bezug?ref=' + encodeURIComponent(k))
    ]).then(function (r) {
      if (lauf !== Z.lauf || key() !== k) return null;
      Z.laedt = false;
      Z.liste = ((r[0] && r[0].history) || []).filter(function (x) { return x && x.report_id != null; })
        .sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at) || (b.report_id - a.report_id); });
      Z.vor = (r[1] && r[1].vorschlaege) || [];
      zeichnen();
      fragen();
      return Z.liste;
    });
  }

  /* ── Rückfrage zur Übernahme ─────────────────────────────────────── */
  var _gefragt = {};   /* in dieser Sitzung schon gefragt (key:rid), auch wenn das Speichern ausbleibt */
  function fragen(o) {
    o = o || {};
    var k = key(); if (!k) return;
    /* v6690: ein ausgeblendeter Bericht fragt nicht mehr */
    var h3 = aktive().filter(function (x) { return String(x.wert_stufe) === '3'; })[0];
    if (!h3) return;
    var rid = h3.report_id | 0, S = stand();
    if (!o.erzwingen) {
      if (Date.parse(h3.created_at) < AB) return;
      if (Number(S.rid) === rid || Number(S.gefragt) === rid || _gefragt[k + ':' + rid]) return;
      /* nichts über ein offenes Fenster legen (Auftrag, Import, Jahresabschluss): später erneut */
      if ([].slice.call(doc.querySelectorAll('.oabi-ov, #dp-mba')).some(function (x) { return x.id !== 'dp-mbu-ov' && x.getClientRects().length; })) { setTimeout(function () { if (key() === k) fragen(o); }, 2500); return; }
    }
    oeffnen(o.rid ? Z.liste.filter(function (x) { return (x.report_id | 0) === o.rid; })[0] || h3 : h3, !!o.erzwingen);
  }
  function oeffnen(h, vonHand) {
    var k = key(), rid = h.report_id | 0;
    _gefragt[k + ':' + rid] = true;
    return api('/marktbericht/reports/one?id=' + rid).then(function (r) {
      if (key() !== k) return;
      var payload = r && (r.data || r.payload);
      if (!payload || r._fehler) { if (vonHand && typeof global.toast === 'function') toast('Der Bericht ließ sich gerade nicht lesen.'); return; }
      var W = werteAus(payload, h, aktuelleWerte());
      if (!vonHand && !W.waehlbar) return;   /* nichts Neues: nicht fragen */
      fenster(h, W);
    });
  }
  function fenster(h, W) {
    stil();
    var alt = $('dp-mbu-ov'); if (alt) alt.parentNode.removeChild(alt);
    var rid = h.report_id | 0;
    var ov = doc.createElement('div'); ov.className = 'oabi-ov dp-mbu-mode'; ov.id = 'dp-mbu-ov';
    var stT = { leer: 'leer', gleich: 'gleich', anders: 'deine Angabe' };
    var zeilen = W.zeilen.map(function (z, i) {
      var waehlbar = z.status !== 'gleich';
      return '<tr class="' + z.status + '"><td>' + (waehlbar ? '<input type="checkbox" data-mbu-i="' + i + '"' + (z.an ? ' checked' : '') + ' aria-label="' + esc(z.label) + ' übernehmen">' : '') + '</td>'
        + '<td>' + esc(z.label) + '<span class="dp-mbu-st ' + z.status + '">' + stT[z.status] + '</span>' + (z.hinweis ? '<small>' + esc(z.hinweis) + '</small>' : '') + '</td>'
        + '<td class="z">' + (z.altText ? esc(z.altText) : '–') + '</td><td class="z neu">' + esc(z.neuText) + '</td></tr>';
    }).join('');
    var info = W.info.length ? '<div class="dp-mbu-info"><b>Zur Kenntnis, im Bericht gerechnet, ohne eigenes Feld</b>'
      + W.info.map(function (x) { return '<div><span>' + esc(x.label) + (x.alt ? ' <small style="display:inline;color:var(--muted,#7A7370)">(App: ' + esc(x.alt) + ')</small>' : '') + '</span><span class="z">' + esc(x.neu) + '</span></div>'; }).join('') + '</div>' : '';
    var w = hauptwert(h);
    ov.innerHTML = '<div class="oabi-modal" role="dialog" aria-modal="true" aria-label="Werte aus dem Marktbericht übernehmen">'
      + '<div class="oabi-head"><span></span><h3>Werte aus dem Marktbericht übernehmen</h3></div>'
      + '<div class="oabi-sub">Neuer Bericht Stufe 3 vom ' + datum(h.created_at) + ', ' + uhr(h.created_at) + ' Uhr' + (w.haupt ? ', Verkehrswert ' + eur(w.haupt.wert) + ' (' + w.haupt.art + ')' : '') + '. Was soll in die Felder des Objekts? Leere Felder sind vorgehakt, deine eigenen Angaben nicht.</div>'
      + '<div class="oabi-body">' + (W.zeilen.length ? '<table class="dp-mbu-t"><thead><tr><th></th><th>Wert</th><th>bisher</th><th>laut Bericht</th></tr></thead><tbody>' + zeilen + '</tbody></table>' : '<p>Der Bericht liefert keinen Wert, für den die App ein Feld hat.</p>') + info + '</div>'
      + '<div class="oabi-foot"><button type="button" class="oabi-btn" data-mbu="nein">Nicht jetzt</button><span>Gemerkt wird der Bericht, gefragt wird je Bericht einmal.</span>'
      + '<button type="button" class="oabi-btn primary" data-mbu="ja"' + (W.waehlbar ? '' : ' disabled') + '>Übernehmen</button></div></div>';
    doc.body.appendChild(ov);
    function zu(nein) {
      if (ov.parentNode) ov.parentNode.removeChild(ov);
      doc.removeEventListener('keydown', esc_);
      if (nein) { var S = stand(); S.gefragt = rid; S.gefragt_am = new Date().toISOString(); standSetzen(S); speichern(); }
    }
    function esc_(e) { if (e.key === 'Escape' && $('dp-mbu-ov') === ov) zu(true); }
    doc.addEventListener('keydown', esc_);
    /* Schließen nur über die Knöpfe, × (modal-boarding-skin klickt „Nicht jetzt“) und Esc - kein Klick daneben */
    ov.addEventListener('click', function (e) {
      var b = e.target.closest('[data-mbu]'); if (!b) return;
      if (b.getAttribute('data-mbu') === 'nein') { zu(true); return; }
      var gew = [].slice.call(ov.querySelectorAll('input[data-mbu-i]:checked')).map(function (c) { return W.zeilen[parseInt(c.getAttribute('data-mbu-i'), 10)]; });
      var n = anwenden(gew, h);
      var S = stand(); S.rid = rid; S.am = new Date().toISOString(); S.felder = gew.map(function (z) { return z.k; }); delete S.gefragt; delete S.gefragt_am;
      standSetzen(S);
      zu(false);
      speichern();
      zeichnen();
      if (typeof global.toast === 'function') toast(n ? '✓ ' + n + (n === 1 ? ' Wert' : ' Werte') + ' aus dem Marktbericht vom ' + datum(h.created_at) + ' übernommen' : 'Bericht vom ' + datum(h.created_at) + ' gemerkt, nichts geändert');
    });
    try { var f = ov.querySelector('[data-mbu="ja"]:not([disabled])') || ov.querySelector('[data-mbu="nein"]'); if (f) f.focus({ preventScroll: true }); } catch (e) {}
  }
  function setze(id, wert) {
    var e = $(id); if (!e) return false;
    e.value = wert;
    try { e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); } catch (x) {}
    return true;
  }
  function anwenden(gew, h) {
    var n = 0;
    gew.forEach(function (z) {
      var v = z.neu;
      if (z.k === 'svwert') {
        /* wie „als Verkehrswert übernehmen“ (objekt-reiter.js v2255/v2996): Herkunft und Vermerk sv zuerst */
        var w = hauptwert(Object.assign({}, h, { wert_stufe: '3' }));
        try {
          var st = $('_mb_state'), s = null; try { s = st && st.value ? JSON.parse(st.value) : null; } catch (x) { s = null; }
          if (st) { s = (s && typeof s === 'object') ? s : {}; s.sv = { wert: v, art: w.haupt ? w.haupt.art : 'Verkehrswert', amtlich: true, stufe: 3, datum: h.created_at || null }; st.value = JSON.stringify(s); st.dispatchEvent(new Event('input', { bubbles: true })); }
        } catch (x) {}
        setze('svw_herkunft', 'marktbericht');
        if (setze('svwert', String(Math.round(v)))) n++;
      }
      else if (z.k === 'brw_stichtag') { if (setze('brw_stichtag', String(v))) n++; }
      else if (z.k === 'brw') { if (setze('brw', de(v, v % 1 ? 2 : 0).replace(/\./g, ''))) n++; }
      else if (z.k === 'lzs_pct') { if (setze('lzs_pct', de(v, 2).replace(/,?0+$/, ''))) n++; }
      else if (z.k === 'sachwertfaktor') { if (setze('sachwertfaktor', de(v, 3).replace(/,?0+$/, ''))) n++; }
    });
    if (typeof global.calc === 'function') { try { global.calc(); } catch (e) {} }
    return n;
  }
  function speichern() { try { if (typeof global.saveObj === 'function') global.saveObj({ silent: true }); } catch (e) {} }

  /* ── Klicks ──────────────────────────────────────────────────────── */
  doc.addEventListener('click', function (e) {
    var t = e.target; if (!t || !t.closest) return;
    if (t.closest('[data-mbl-zu]')) { fensterZu(); return; }
    if (t.closest('[data-mbl-deal]')) { zurDealAktion(); return; }
    var an = t.closest('[data-mbl-ansehen]');
    if (an) {
      var ridA = parseInt(an.getAttribute('data-mbl-ansehen'), 10);
      if (global.DpProfi && typeof DpProfi.oeffnen === 'function') DpProfi.oeffnen(an.getAttribute('data-mbl-ref') || null, ridA);
      return;
    }
    var p = t.closest('[data-mbl-pdf]');
    if (p) {
      var rid = parseInt(p.getAttribute('data-mbl-pdf'), 10);
      /* Profi-Bericht über den PDF-Dienst, ohne Dienst die Vorschau (deal-action-boarding.js _mbProfiPdf, v5400d1) */
      if (global.DealActionBoarding && typeof DealActionBoarding.downloadReport === 'function') DealActionBoarding.downloadReport(rid);
      else if (global.DpProfi && typeof DpProfi.oeffnen === 'function') DpProfi.oeffnen(null, rid);
      return;
    }
    var u = t.closest('[data-mbl-uebernehmen]');
    if (u) { var h = zeileVon(parseInt(u.getAttribute('data-mbl-uebernehmen'), 10)); if (h) oeffnen(h, true); return; }
    var ab = t.closest('[data-mbl-aus]');
    if (ab) { ausblendenFragen(parseInt(ab.getAttribute('data-mbl-aus'), 10), ab); return; }
    var ein = t.closest('[data-mbl-ein]');
    if (ein) {
      var r4 = parseInt(ein.getAttribute('data-mbl-ein'), 10), h4 = zeileVon(r4);
      if (einblenden(r4) && typeof global.toast === 'function') toast('✓ Bericht' + (h4 ? ' vom ' + datum(h4.created_at) : '') + ' wieder eingeblendet');
      return;
    }
    var zo = t.closest('[data-mbl-zuordnen]');
    if (zo) {
      var r3 = parseInt(zo.getAttribute('data-mbl-zuordnen'), 10);
      if (Z.zuordnenFrage !== r3) { Z.zuordnenFrage = r3; zeichnen(); return; }   /* zweiter Klick bestätigt */
      Z.zuordnenFrage = null; zo.disabled = true;
      api('/marktbericht/objects/zuordnen', { method: 'POST', body: { ref: key(), report_id: r3 } }).then(function (r) {
        if (!r || r._fehler || !r.ok) { if (typeof global.toast === 'function') toast('Nicht zugeordnet: ' + ((r && (r.error || r._fehler)) || 'Fehler')); zeichnen(); return; }
        if (typeof global.toast === 'function') toast('✓ Bericht vom ' + datum((Z.vor.filter(function (x) { return (x.report_id | 0) === r3; })[0] || {}).created_at) + ' diesem Objekt zugeordnet');
        laden().then(function () { try { global.dispatchEvent(new CustomEvent('dp:mb-berichte-geaendert')); } catch (x) {} });
      });
    }
  });

  /* ── Auslöser ────────────────────────────────────────────────────── */
  var _t = null;
  function spaeter(ms) { clearTimeout(_t); _t = setTimeout(laden, ms || 400); }
  global.addEventListener('dp:object-ready', function () { fensterZu(); spaeter(600); });
  /* ein neuer Bericht ist fertig (dealpilot-mb.js): Liste neu, und nach dem Fortschrittsfenster die Rückfrage */
  global.addEventListener('dp:mb-ready', function () { spaeter(2200); });
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', function () { spaeter(1500); }); else spaeter(1500);

  /* „Alle Berichte“: das Fenster, in beiden Modi (Kapitalanlage und Selbst nutzen) */
  function zeigen() {
    if (!key()) { if (typeof global.toast === 'function') toast('Bitte zuerst ein Objekt öffnen.'); return; }
    fensterOeffnen();
    laden();
  }
  /* Kapitalanlage: Absprung zur Liste im Reiter Deal-Aktion (den es im Modus „Selbst nutzen“ nicht gibt) */
  function zurDealAktion() {
    fensterZu();
    if (!kapitalanlage()) { zeigen(); return; }
    try { if (doc.body.classList.contains('mb-standalone-active') && typeof global._mbLeiseSchliessen === 'function') global._mbLeiseSchliessen(); } catch (e) {}
    if (typeof global.setMainView === 'function') { try { global.setMainView('single'); } catch (e) {} }
    var host = $('dab-mb-host'), sec = host && host.closest ? host.closest('.sec') : $('s8');
    var tabs = doc.querySelectorAll('.tab');
    for (var i = 0; i < tabs.length; i++) if (sec && tabs[i].getAttribute('data-target-sec') === sec.id && typeof global.switchTab === 'function') { try { global.switchTab(i); } catch (x) {} break; }
    setTimeout(function () {
      var h = $('dab-mb-host');
      try { if (global._dabMbRefresh) global._dabMbRefresh(); } catch (x) {}
      /* Kopfleiste und Reiter stehen fest oben (gemessen 1280 px: rund 110 px), sonst läge die Leiste der Liste darunter */
      var ziel = h ? (h.closest('.card') || h) : null;
      if (ziel) { h.classList.add('mb-open'); ziel.style.scrollMarginTop = '130px'; try { ziel.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (x) { ziel.scrollIntoView(); } }
    }, 350);
  }

  global.DpMbBerichte = { VERSION: VERSION, AB: AB, laden: laden, zeigen: zeigen, zurDealAktion: zurDealAktion, schliessen: fensterZu,
    werteAus: werteAus, hauptwert: hauptwert,
    ausgeblendet: aus, istAusgeblendet: istAus, ausblenden: ausblenden, einblenden: einblenden, ausblendenFragen: ausblendenFragen,
    fragen: function () { fragen({ erzwingen: true }); }, stand: stand, _zustand: function () { return Z; }, _streifenHtml: streifenHtml, _zeileHtml: zeileHtml };
})(window);

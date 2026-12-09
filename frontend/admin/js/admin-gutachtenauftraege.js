/* ============================================================================
   admin-gutachtenauftraege.js — v3590, v7040, v7090 (Zahlungsstand)
   Admin › Gutachtenaufträge: RND-Gutachten, die Kunden in DealPilot über Junker
   Immobilien bei gutachten.org beauftragt haben (Marcel 16.11.2026).

   v7040 (rnd-gutachten-1, Marcel 08.12.2026): fertige Gutachten sind der Maßstab für den
   RND-Kern. Die Partner-API liefert das Ergebnis eines Gutachtens nicht, deshalb trägt der
   Admin hier die Eckdaten ein (RND, GND, Punkte, Stichtag, Baujahr, Verfahren, nur Zahlen).
   Kachel „Kern gegen Gutachten“: n, Mittel, Median der Abweichung (Kern − Gutachten).
   Der Kern wird nie automatisch geändert (Auswertung: tools/rnd-partner-abgleich.mjs).
   ========================================================================= */
(function () {
  'use strict';
  var BASE = '/api/v1/admin-gutachtenauftraege';
  var geladen = false;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function eur(x) { return Number(x || 0).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €'; }
  function zeit(d) { try { return new Date(d).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }); } catch (e) { return ''; } }
  function j(x) { return x == null || x === '' ? '–' : String(Math.round(Number(x) * 10) / 10).replace('.', ','); }
  function vz(x) { return x == null ? '–' : (x > 0 ? '+' : '') + j(x); }
  var BES = { keine: '–', aussen: 'Außen', innen_aussen: 'Innen + außen' };
  var MAIL = { gesendet: 'Mail gesendet', staging_unterdrueckt: 'Staging – keine Mail', testadresse_nicht_gesendet: 'Testadresse', fehler: 'Mail-Fehler' };
  var KSTAT = { draft: 'Entwurf', ordered: 'beauftragt', appraisalInProgress: 'in Bearbeitung', appraisalSent: 'Gutachten versandt', underRevision: 'in Überarbeitung',
    paused: 'pausiert', cancelled: 'storniert', closed: 'abgeschlossen', notSuitable: 'nicht geeignet', unavailable: 'unbekannt',
    paymentOutstanding: 'Zahlung offen', awaitingPayment: 'Zahlung offen' };
  /* v7090 · Zahlungsstand (services/gutachtenAuftrag.js zahlungMerken): offen, bezahlt mit Datum des ersten Abrufs nach dem Wechsel, auf Rechnung */
  function tag(d) { try { return new Date(d).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Berlin' }); } catch (e) { return ''; } }
  function zahlungHtml(a) {
    var z = a.zahlung || null, w = a.auswahl || {};
    var stand = z && z.stand ? z.stand : ((a.status === 'beauftragt' || a.status === 'bestellt') && w.zahlart !== 'vorkasse' ? 'auf_rechnung' : null);
    if (stand === 'offen') return '<span data-ga="zahlung" style="color:#B8625C;font-weight:600">Zahlung offen</span>' + (z.offen_seit ? '<span style="color:#888"> seit ' + esc(tag(z.offen_seit)) + '</span>' : '') + '<br>';
    if (stand === 'bezahlt') return '<span data-ga="zahlung" style="color:#3FA56C;font-weight:600">bezahlt</span>' + (z.bezahlt_am ? '<span style="color:#888"> am ' + esc(tag(z.bezahlt_am)) + ' (erster Abruf nach der Zahlung)</span>' : '') + '<br>';
    if (stand === 'auf_rechnung') return '<span data-ga="zahlung" style="color:#888">auf Rechnung</span><br>';
    return '';
  }
  function kopf() { return { 'X-Admin-Token': localStorage.getItem('dp_admin_token') || '', 'Content-Type': 'application/json' }; }
  async function api(pfad, opt) {
    var r = await fetch(BASE + pfad, Object.assign({ headers: kopf() }, opt || {}));
    var d = await r.json().catch(function () { return {}; });
    if (!r.ok) { var e = new Error((d && (d.error || d.message)) || ('HTTP ' + r.status)); e.felder = d && d.felder; throw e; }
    return d;
  }

  function kachelHtml(k) {
    function teil(titel, t, hinweis) {
      return '<div style="flex:1;min-width:240px;border:1px solid #e3dccb;border-radius:8px;padding:10px 12px;background:#FBF6E9">'
        + '<div style="font:700 10px monospace;letter-spacing:.08em;text-transform:uppercase;color:#7a7468">' + esc(titel) + '</div>'
        + '<div style="font-size:13px;margin-top:6px">n = <b>' + t.n + '</b> (echt ' + t.n_produktiv + ', Test ' + t.n_test + ')'
        + (t.offen ? ' · ' + t.offen + ' ohne Kernwert' : '') + '</div>'
        + '<div style="font-size:13px">Kern − ' + esc(hinweis) + ': Mittel <b>' + vz(t.mittel) + '</b> J · Median <b>' + vz(t.median) + '</b> J</div>'
        + (t.n_produktiv ? '<div style="font-size:12px;color:#7a7468">nur echte: Mittel ' + vz(t.mittel_produktiv) + ' J · Median ' + vz(t.median_produktiv) + ' J</div>' : '')
        + '</div>';
    }
    return '<div data-ga="kachel" style="display:flex;gap:10px;flex-wrap:wrap;margin:0 0 12px">'
      + teil('Kern gegen Gutachten (Maßstab)', k.gutachten, 'Gutachten')
      + teil('Kern gegen Ersteinschätzungen (Vergleich)', k.ersteinschaetzung, 'Ersteinschätzung')
      + '</div><p style="font-size:12px;color:#7a7468;margin:0 0 12px">Änderungsvorschläge für den Kern erst ab ' + k.schwelle_vorschlag
      + ' echten Gutachten je Gruppe (tools/rnd-partner-abgleich.mjs). Der Kern wird nie automatisch geändert.</p>';
  }

  function gutachtenZelle(a) {
    var g = a.gutachten, st = a.partner_stand;
    var stand = (st ? '<span style="color:#888">gutachten.org: ' + esc(KSTAT[st.customer_status] || st.customer_status || st.status || '–') + '</span><br>' : '') + zahlungHtml(a);
    var knopfStand = a.request_number ? '<button type="button" data-ga="stand" data-id="' + a.id + '" style="font-size:11px">Stand abrufen</button> ' : '';
    if (g && g.rnd_jahre != null) {
      return stand + '<b>' + j(g.rnd_jahre) + ' J</b>' + (g.gnd_jahre != null ? ' · GND ' + j(g.gnd_jahre) : '') + (g.mod_punkte != null ? ' · ' + j(g.mod_punkte) + ' P.' : '')
        + '<br><span style="color:#888">Kern ' + j(a.kern_rnd) + ' J' + (a.kern_rnd_eckdaten != null ? ' · mit Eckdaten ' + j(a.kern_rnd_eckdaten) + ' J' : '') + '</span><br>'
        + knopfStand + '<button type="button" data-ga="eintragen" data-id="' + a.id + '" style="font-size:11px">ändern</button>';
    }
    if (a.status !== 'beauftragt' && a.status !== 'bestellt') return stand || '–';
    return stand + knopfStand + '<button type="button" data-ga="eintragen" data-id="' + a.id + '" style="font-size:11px">Ergebnis eintragen</button>';
  }

  function formHtml(a) {
    var g = a.gutachten || {};
    function feld(name, label, wert, typ, extra) {
      return '<label style="display:flex;flex-direction:column;font-size:11px;color:#555;gap:2px">' + esc(label)
        + '<input name="' + name + '" type="' + (typ || 'text') + '" value="' + esc(wert == null ? '' : wert) + '" ' + (extra || '') + ' style="width:110px;padding:4px 6px;font-size:13px"></label>';
    }
    var vf = ['', 'punktraster', 'linear', 'technisch', 'sonstiges'];
    return '<tr data-ga="formzeile" data-id="' + a.id + '"><td colspan="11" style="padding:10px 8px;background:#FDFCFA;border-bottom:1px solid #eee">'
      + '<form data-ga="form" data-id="' + a.id + '" style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end">'
      + '<b style="font-size:12px;width:100%">Eckdaten des fertigen Gutachtens ' + esc(a.request_number || '') + ' (nur Zahlen, keine Namen)</b>'
      + feld('rnd_jahre', 'Restnutzungsdauer (J) *', g.rnd_jahre, 'text', 'inputmode="decimal" required')
      + feld('gnd_jahre', 'Gesamtnutzungsdauer (J)', g.gnd_jahre, 'text', 'inputmode="decimal"')
      + feld('mod_punkte', 'Modernisierungspunkte', g.mod_punkte, 'text', 'inputmode="decimal"')
      + feld('stichtag', 'Stichtag (TT.MM.JJJJ)', g.stichtag ? g.stichtag.split('-').reverse().join('.') : '', 'text')
      + feld('baujahr', 'Baujahr', g.baujahr, 'text', 'inputmode="numeric"')
      + '<label style="display:flex;flex-direction:column;font-size:11px;color:#555;gap:2px">Führendes Verfahren<select name="verfahren" style="padding:4px 6px;font-size:13px">'
      + vf.map(function (v) { return '<option value="' + v + '"' + ((g.verfahren || '') === v ? ' selected' : '') + '>' + (v || '–') + '</option>'; }).join('') + '</select></label>'
      + '<button type="submit">Speichern</button> <button type="button" data-ga="abbrechen">Abbrechen</button>'
      + '<span data-ga="meldung" style="font-size:12px;width:100%"></span></form></td></tr>';
  }

  var liste = [];
  async function laden() {
    var body = document.getElementById('ga-body'); if (!body) return;
    body.innerHTML = '<p style="color:#7a7468">wird geladen …</p>';
    try {
      var d = await api('');
      var k = null;
      try { k = await api('/abgleich'); } catch (e) { k = null; }
      var l = liste = d.auftraege || [];
      geladen = true;
      var kachel = k ? kachelHtml(k) : '';
      if (!l.length) { body.innerHTML = kachel + '<p style="color:#7a7468">Noch keine Gutachtenaufträge.</p>'; return; }
      var summe = l.filter(function (a) { return (a.status === 'beauftragt' || a.status === 'bestellt') && a.umgebung !== 'test'; }).reduce(function (s, a) { return s + Number(a.endpreis || 0); }, 0);
      body.innerHTML = kachel + '<p style="font-size:13px;margin:0 0 10px">' + l.length + ' Aufträge · bestellt/beauftragt (Produktivumgebung): ' + eur(summe) + '</p>'
        + '<div style="overflow:auto"><table style="width:100%;border-collapse:collapse;font-size:12.5px"><thead><tr>'
        + ['Zeit', 'Stand', 'Kunde', 'Objekt', 'Leistung', 'Rabatt', 'Endpreis', 'gutachten.org', 'Gutachten-RND', 'Mail', 'Konto'].map(function (h) { return '<th style="text-align:left;padding:6px 8px;border-bottom:1px solid #ddd;font:700 10px monospace;letter-spacing:.08em;text-transform:uppercase">' + h + '</th>'; }).join('')
        + '</tr></thead><tbody>' + l.map(function (a) {
          var k = a.kunde || {}, w = a.auswahl || {}, p = a.preis || {};
          return '<tr data-ga="zeile" data-id="' + a.id + '">' + [
            zeit(a.beauftragt_at || a.created_at),
            esc({ beauftragt: 'an gutachten.org abgesendet', bestellt: 'bestellt – bei gutachten.org absenden' }[a.status] || 'Entwurf') + (a.umgebung === 'test' ? ' · Test' : ''),
            esc([k.firma, [k.vorname, k.nachname].filter(Boolean).join(' ')].filter(Boolean).join(', ')) + '<br><span style="color:#888">' + esc(k.email || '') + (k.telefon ? ' · ' + esc(k.telefon) : '') + '<br>' + esc([k.strasse, k.hnr].filter(Boolean).join(' ') + ', ' + [k.plz, k.ort].filter(Boolean).join(' ')) + '</span>',
            esc(a.objekt_text || '–') + (p.flaeche ? '<br><span style="color:#888">' + esc(p.flaeche) + ' m² · ' + esc(p.stufe || '') + '</span>' : ''),
            esc(BES[w.besichtigung] || '–') + (w.express ? ' · Express' : '') + (w.zahlart === 'vorkasse' ? ' · Vorkasse direkt bei gutachten.org (keine eigene Rechnung)' : ''),   /* v6980 */
            p.rabatt ? esc(p.rabatt.text) + ' −' + eur(p.rabatt.betrag) : '–',
            '<b>' + eur(a.endpreis) + '</b>',
            esc(a.request_number || '–'),
            gutachtenZelle(a),
            esc(a.benachrichtigung ? (MAIL[a.benachrichtigung.status] || a.benachrichtigung.status) : '–'),
            esc(a.konto || '')
          ].map(function (c) { return '<td style="padding:6px 8px;border-bottom:1px solid #eee;vertical-align:top">' + c + '</td>'; }).join('') + '</tr>';
        }).join('') + '</tbody></table></div>';
    } catch (e) { body.innerHTML = '<p style="color:#B8625C">Konnte nicht geladen werden: ' + esc(e.message) + '</p>'; }
  }

  function aufKlick(ev) {
    var t = ev.target.closest && ev.target.closest('[data-ga]'); if (!t) return;
    var art = t.getAttribute('data-ga'), id = t.getAttribute('data-id');
    if (art === 'eintragen') {
      var alt = document.querySelector('tr[data-ga="formzeile"]'); if (alt) alt.remove();
      var a = liste.filter(function (x) { return String(x.id) === String(id); })[0]; if (!a) return;
      var zeile = document.querySelector('tr[data-ga="zeile"][data-id="' + id + '"]');
      if (zeile) zeile.insertAdjacentHTML('afterend', formHtml(a));
    } else if (art === 'abbrechen') {
      var fz = t.closest('tr[data-ga="formzeile"]'); if (fz) fz.remove();
    } else if (art === 'stand') {
      t.disabled = true; t.textContent = 'wird gelesen …';
      api('/' + id + '/partnerstand', { method: 'POST', body: '{}' }).then(laden).catch(function (e) { t.disabled = false; t.textContent = 'Fehler: ' + e.message; });
    }
  }
  function aufSenden(ev) {
    var f = ev.target; if (!f.matches || !f.matches('form[data-ga="form"]')) return;
    ev.preventDefault();
    var b = {}; ['rnd_jahre', 'gnd_jahre', 'mod_punkte', 'stichtag', 'baujahr', 'verfahren'].forEach(function (n) { b[n] = f.elements[n] ? f.elements[n].value : ''; });
    var m = f.querySelector('[data-ga="meldung"]');
    m.style.color = '#7a7468'; m.textContent = 'wird gespeichert, Kern wird gemessen …';
    api('/' + f.getAttribute('data-id') + '/gutachten', { method: 'POST', body: JSON.stringify(b) }).then(function () { laden(); })
      .catch(function (e) { m.style.color = '#B8625C'; m.textContent = e.message + (e.felder ? ': ' + e.felder.map(function (x) { return x.message; }).join(' ') : ''); });
  }
  function init() {
    var link = document.querySelector('.nav-link[data-view="gutachtenauftraege"]');
    if (link) link.addEventListener('click', function () { setTimeout(function () { if (!geladen) laden(); }, 30); });
    var body = document.getElementById('ga-body');
    if (body) { body.addEventListener('click', aufKlick); body.addEventListener('submit', aufSenden); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

/* ═══════════════════════════════════════════════════════════════════════
   mieterhoehung-schreiben.js · v6510 — Mieterhöhungsverlangen nach § 558a BGB als Brief (PDF)

   Marcel 07.12.2026: „ja“ zum eigenen Paket Mieterhöhungsschreiben, zuerst in der App, dann im Connector.

   RECHNET NICHTS NEU. Die Zahlen kommen aus den Kernen der App:
     · DpPotenzial.modell()            Wohnungen, Ist, Fläche, Kappungsgrenze der Landesverordnung (potenzial.js)
     · DpPotenzial.mietspiegelObjekt() Mietspiegel der Wohnung (Register oder Eingabe), Feld, Spanne, Stand
     · DpMietpotenzial.mietspiegelWert, zulaessig      Vergleichsmiete der gewählten Stufe, zulässige Miete (Kappung, Vergleichsmiete)
     · DpMietpotenzial.verlangen558    Fristen auf den Tag (§ 558 Abs. 1, § 558b), Kappung über die Liste der Mieterhöhungen (§ 558 Abs. 3)
   Hier wird nur zusammengestellt und gesetzt.

   Regeln (Auftrag 07.12.2026):
     · verlangt wird die gewählte Stufe des Mietspiegels, Vorgabe MITTELWERT. Der Oberwert braucht eine Begründung (Ausstattung,
       Lage, Zustand), das Schreiben lässt dafür eine Zeile frei.
     · nie über der zulässigen Miete, nie vor der Sperrfrist, nie über der Kappungsgrenze: dann kein Schreiben, sondern der Grund.
     · ohne Mietspiegel (DealPilot-Näherung, Schätzung, eigene Angabe) behauptet das Schreiben KEINE Mietspiegel-Begründung. Es
       lässt drei Vergleichswohnungen frei (§ 558a Abs. 2 Nr. 4 BGB), das Prüfblatt sagt, dass Belege nötig sind.
     · Vermieter aus Einstellungen › Profil. Mieter: Name nur aus den Daten des Nutzers (Einheit mv_mieter) bzw. aus dem Fenster,
       nie an eine KI, nie ins Repo.
     · Musterschreiben, keine Rechtsberatung, vor Versand prüfen: steht auf dem Prüfblatt (letzte Seite, nicht mitsenden).
     · Kundentext ohne Gedankenstrich und Semikolon.

   Wege:  DpMhSchreiben.dialog({ modell, idx, einheit })  Fenster aus der Mietleiter (potenzial.js leiterZeilen)
          DpMhSchreiben.dokument({ nr, stufe, zugang })   HTML für DpDokumente.dokument('mieterhoehung') und den PDF-Dienst (dok_mieterhoehung)
          DpMhSchreiben.daten(opt)                       nur die Zahlen und Texte (Prüfer)
   Ablage: Dokumentenablage des Objekts, Ordner „Mietverträge/Mieterhöhung“. Versand macht der Nutzer.
   ═══════════════════════════════════════════════════════════════════════ */
(function (global) {
  'use strict';
  if (global.DpMhSchreiben) return;
  var VERSION = 'v6510d';
  var ORDNER = 'Mietverträge/Mieterhöhung';
  var STUFEN = { mittel: 'Mittelwert', oben: 'oberer Spannenwert' };
  var MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

  function K() { return global.DpMietpotenzial; }
  function P() { return global.DpPotenzial; }
  function D() { return global.DpDokument; }
  function el(id) { return typeof document !== 'undefined' ? document.getElementById(id) : null; }
  function wert(id) { var e = el(id); return e ? String(e.value == null ? '' : e.value).trim() : ''; }
  function zahl(v) { return K() ? K().zahl(v) : (Number(v) || 0); }
  function r2(x) { return Math.round(x * 100) / 100; }
  function ab2(x) { return Math.floor(x * 100 + 1e-6) / 100; }
  function istIso(s) { return /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')); }
  function heuteIso() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function plusTage(iso, n) { var d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function deDatum(iso) { return istIso(iso) ? iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.' + iso.slice(0, 4) : ''; }
  function monatJahr(iso) { return istIso(iso) ? MON[+iso.slice(5, 7) - 1] + ' ' + iso.slice(0, 4) : ''; }
  function mmjj(ym) { return /^\d{4}-\d{2}/.test(ym || '') ? ym.slice(5, 7) + '/' + ym.slice(0, 4) : ''; }
  function eur(v) { return v == null || !isFinite(v) ? '' : Number(v).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €'; }
  function qm(v) { return v == null || !isFinite(v) ? '' : Number(v).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €/m²'; }
  function fl(v) { return v == null || !isFinite(v) ? '' : Number(v).toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' m²'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  /** Kundentext: kein Gedankenstrich, kein Semikolon (Regel Kundentext Punkt und Komma) */
  function sauber(t) { return String(t == null ? '' : t).replace(/\s*[–—]\s*/g, ', ').replace(/\s*;\s*/g, '. ').replace(/,\s*,/g, ',').replace(/\.\s*\./g, '.').trim(); }
  function satz(t) { t = sauber(t); return t && !/[.!?]$/.test(t) ? t + '.' : t; }

  /* ── Absender (v6510d): gehört das Objekt einem Halter (Feld halter, Einstellungen › Mandanten), schreibt der Halter mit Name und
     Anschrift aus den Mandanten, sonst bzw. ohne Anschrift dort das Profil (Einstellungen › Profil). Die Regel steht im Kern
     (DpMietpotenzial.briefAbsender), derselbe Kern prüft im Connector vorab. opt.absender: 'halter' | 'profil' | leer = Vorgabe. ── */
  var _mandFern = null;   /* Liste vom Server, falls die Mandanten im Fenster (PDF-Dienst) noch nicht geladen sind */
  function halterId() { var d = global._currentObjData || {}; return String(wert('halter') || d.halter || '').trim(); }
  function mandantenListe() {
    var l = []; try { l = global.DealPilotMandanten && DealPilotMandanten.getList ? (DealPilotMandanten.getList() || []) : []; } catch (e) { l = []; }
    var h = halterId();
    if (h && h !== 'privat' && !l.some(function (m) { return m && String(m.id) === h; }) && _mandFern) l = l.concat(_mandFern);
    return l;
  }
  function vermieter(wahl) {
    var s = {}; try { s = (typeof Settings !== 'undefined' && Settings.get) ? (Settings.get() || {}) : {}; } catch (e) { s = {}; }
    return K().briefAbsender({ profil: s, halter_id: halterId(), mandanten: mandantenListe(), wahl: wahl || '' });
  }

  /* ── Rohdaten der Einheit (MFH: Eintrag in _dpMfh.einheiten, Einzelobjekt: das Objekt) ── */
  function rohEinheit(m, w, opt) {
    if (opt && opt.einheit && typeof opt.einheit === 'object') return opt.einheit;
    if (m && m.art === 'mfh') {
      var L = (opt && opt.einheiten) || (global._dpMfh && global._dpMfh.einheiten) || [];
      return L[w.i] || {};
    }
    var d = global._currentObjData || {};
    return { mv_beginn: wert('mv_beginn') || d.mv_beginn || '', mv_mieter: d.mv_mieter || '', erhoehungen: Array.isArray(d._erhoehungen) ? d._erhoehungen : [],
      mv_letzte_erhoehung: wert('mv_letzte_erhoehung') || d.mv_letzte_erhoehung || '' };
  }
  function anschrift() {
    var d = global._currentObjData || {};
    var str = [wert('str') || d.str || '', wert('hnr') || d.hnr || ''].filter(Boolean).join(' ');
    var ort = [wert('plz') || d.plz || '', wert('ort') || d.ort || ''].filter(Boolean).join(' ');
    return { strasse: str, ort: ort, text: [str, ort].filter(Boolean).join(', ') };
  }
  /** letzte Änderung der Miete bis zum Zugang: im Kern (DpMietpotenzial.letzteAenderung), dieselbe Regel wie der Connector */
  function letzteAenderung(e, bis) { return K().letzteAenderung(e, bis); }
  /** Vergleichsmiete der gewählten Stufe. Mietspiegel nur, wenn das Objekt einen mit Werten hat. */
  function vergleich(m, w, stufe, heute) {
    var Pp = P(), Kk = K();
    var ms = null; try { ms = Pp.mietspiegelObjekt(w.wfl) || Pp.mietspiegelObjekt(); } catch (e) { ms = null; }
    var mw = ms ? Kk.mietspiegelWert(ms, stufe, heute) : null;
    if (mw && mw.qm > 0) {
      var W = ms.werte || {};
      return { art: 'mietspiegel', qm: mw.qm, mw: mw, ms: ms, feld: W.zelle || null, rechnung: W.rechnung || null, seite: W.seite || ms.seite || null,
        dokument: W.dokument || null, gemeinde: W.gemeinde || null };
    }
    var vg = m && m.vgl ? m.vgl : {};
    var qa = vg.quelle_art || '';
    var q = 0;
    if (qa === 'dealpilot_naeherung' && vg.naeherung) q = stufe === 'oben' && vg.naeherung.oben > 0 ? vg.naeherung.oben : vg.naeherung.qm;
    else q = zahl(w && w.soll && w.soll.vgl_qm) || zahl(vg.qm);
    return { art: qa === 'eigen' ? 'eigen' : (qa === 'dealpilot_naeherung' ? 'naeherung' : (qa === 'angebot_abschlag' ? 'schaetzung' : (qa ? 'sonstig' : 'fehlt'))), qm: q > 0 ? r2(q) : null,
      herkunft: vg.herkunft || null };
  }

  /**
   * Alles, was das Schreiben braucht. opt: { modell?, idx?, nr?, einheit?, stufe ('mittel'|'oben'), zugang 'JJJJ-MM-TT', mieter?, heute? }
   * → { ok, fehler[], hinweise[], … }
   */
  function daten(opt) {
    opt = opt || {};
    var Kk = K(), Pp = P();
    var r = { ok: false, fehler: [], hinweise: [], version: VERSION };
    if (!Kk || !Pp || typeof Pp.modell !== 'function') { r.fehler.push('Die Mietrechnung der App ist nicht geladen.'); return r; }
    var heute = istIso(opt.heute) ? opt.heute : heuteIso();
    var stufe = opt.stufe === 'oben' ? 'oben' : 'mittel';
    var zugang = istIso(opt.zugang) ? opt.zugang : plusTage(heute, 3);
    if (zugang < heute) zugang = heute;
    var m = opt.modell || Pp.modell();
    var ws = (m && m.wohnungen) || [];
    var w = null;
    if (opt.idx != null && ws[opt.idx]) w = ws[opt.idx];
    else if (opt.nr != null && opt.nr !== '') w = ws.filter(function (x) { return String(x.nr) === String(opt.nr); })[0] || null;
    else if (m && m.art !== 'mfh') w = ws[0] || null;
    if (!w) { r.fehler.push(m && m.art === 'mfh' ? 'Wohnung ' + (opt.nr || '') + ' gibt es in diesem Objekt nicht.' : 'Für dieses Objekt ist keine Wohnung erfasst.'); return r; }
    var e = rohEinheit(m, w, opt);
    var a = anschrift();
    var mfh = m.art === 'mfh';
    r.einheit = { nr: mfh ? String(w.nr || '') : '', lage: w.lage || e.lage || '', wfl: zahl(w.wfl) || null, zimmer: w.zimmer || null, mfh: mfh,
      titel: mfh ? 'Wohnung ' + (w.nr || '') + (w.lage || e.lage ? ', ' + (w.lage || e.lage) : '') : 'Wohnung' };
    r.objekt = { anschrift: a.text, strasse: a.strasse, ort: a.ort, baujahr: parseInt(wert('baujahr') || (global._currentObjData || {}).baujahr, 10) || null };
    r.stufe = stufe; r.stufe_text = STUFEN[stufe]; r.heute = heute; r.datum = heute;
    r.vermieter = vermieter(opt.absender);
    var mieter = String(opt.mieter != null ? opt.mieter : (e.mv_mieter || '')).replace(/\s+/g, ' ').trim().slice(0, 160);
    r.mieter = { name: mieter, hinterlegt: !!mieter };
    if (r.vermieter.hinweis) r.hinweise.push(r.vermieter.hinweis);
    if (!r.vermieter.vollstaendig) r.fehler.push('Absender fehlt: Name oder Firma und Anschrift unter Einstellungen › Profil eintragen.');
    if (w.art === 'gewerbe') { r.fehler.push('Gewerbe: § 558 BGB gilt nur für Wohnraum.'); return r; }
    var ist = w.status === 'leer' ? 0 : zahl(w.ist);
    if (!(ist > 0)) { r.fehler.push('Die Wohnung ist nicht vermietet oder ohne Miete erfasst. Eine Mieterhöhung gibt es nur im laufenden Mietvertrag.'); return r; }
    var art = String(w.mv_art || e.mv_art || '').toLowerCase();
    if (art === 'staffel' || art === 'index') { r.fehler.push((art === 'staffel' ? 'Staffelmiete' : 'Indexmiete') + ': eine Erhöhung bis zur Vergleichsmiete nach § 558 BGB ist ausgeschlossen (' + (art === 'staffel' ? '§ 557a Abs. 2' : '§ 557b Abs. 2') + ' BGB).'); return r; }
    var wfl = zahl(w.wfl);
    if (!(wfl > 0)) { r.fehler.push('Die Wohnfläche fehlt. Ohne sie lässt sich die Miete je m² nicht begründen.'); return r; }
    r.ist = { monat: r2(ist), qm: r2(ist / wfl) };

    var v = vergleich(m, w, stufe, heute);
    r.vergleich = v;
    if (!(v.qm > 0)) { r.fehler.push('Keine ortsübliche Vergleichsmiete ermittelt (Mietspiegel oder eigene Angabe im Reiter Miete).'); return r; }
    r.begruendung = v.art === 'mietspiegel' ? 'mietspiegel' : 'vergleichswohnungen';
    var kapp = m.kappung || {};
    var L = rohEinheit(m, w, opt).erhoehungen || [];
    var lz = letzteAenderung(e, zugang);
    r.letzte = lz;
    var z = Kk.zulaessig({ ist: ist, wfl: wfl, vgl_qm: v.qm, kappung_pct: kapp.pct, letzte: lz.datum, mv_art: art, heute: heute.slice(0, 7) });
    r.zulaessig = { monat: z.miete_monat, grund: z.grund, text: sauber(z.grund_text) };
    r.zulaessig_vgl_monat = r2(v.qm * wfl);   /* Vergleichsmiete der Stufe × Fläche, nur für den Satz zur Kappung */
    var liste = L.filter(function (x) { return x && istIso(x.datum) && x.datum <= heute; });
    var v1 = Kk.verlangen558({ zugang: zugang, letzte: lz.datum, mv_beginn: lz.beginn, liste: liste, ist: ist, auf: z.miete_monat, kappung_pct: kapp.pct });
    var auf = z.miete_monat;
    if (v1.kappung && v1.kappung.grenze_monat != null && auf > v1.kappung.grenze_monat) { auf = v1.kappung.grenze_monat; r.hinweise.push('Begrenzt durch frühere Erhöhungen in den drei Jahren vor dem Wirksamwerden (Kappungsgrenze § 558 Abs. 3 BGB).'); }
    auf = ab2(auf);
    var f = Kk.verlangen558({ zugang: zugang, letzte: lz.datum, mv_beginn: lz.beginn, liste: liste, ist: ist, auf: auf, kappung_pct: kapp.pct });
    r.fristen = f;
    f.fehler.forEach(function (t) { r.fehler.push(sauber(t)); });
    f.hinweise.forEach(function (t) { r.hinweise.push(sauber(t)); });
    if (!(auf >= ist + 1)) {
      r.fehler.push('Kein Spielraum: die Miete liegt schon an der Vergleichsmiete der gewählten Stufe (' + qm(v.qm) + ') bzw. an der Kappungsgrenze.' + (stufe === 'mittel' ? ' Mit dem oberen Spannenwert wäre es eine eigene Prüfung wert.' : ''));
    }
    r.neu = { monat: auf, qm: r2(auf / wfl), plus_monat: r2(auf - ist), plus_pct: r2((auf / ist - 1) * 100) };
    r.kappung = Object.assign({ text: sauber(kapp.text || '') }, f.kappung);
    if (v.art === 'mietspiegel') {
      var mw = v.mw;
      r.mietspiegel = { name: v.dokument || (v.gemeinde ? 'Mietspiegel ' + v.gemeinde : String(mw.herkunft || '').split(',')[0]), art: mw.art, qualifiziert: !!mw.qualifiziert, veraltet: !!mw.veraltet,
        stand: mw.stand || null, gueltig_bis: mw.gueltig_bis || null, url: mw.url || null, seite: v.seite || null, feld: v.feld || null,
        unten: mw.unten || null, mittel: mw.mittel || null, oben: mw.oben || null, genutzt: mw.genutzt, wahl_text: mw.wahl_text,
        hinweise: (mw.hinweise || []).map(sauber) };
      if (mw.genutzt !== stufe) r.hinweise.push('Gewählt ist der ' + STUFEN[stufe] + ', der Mietspiegel nennt für dieses Feld nur den ' + mw.wahl_text + '.');
      if (mw.veraltet) r.hinweise.push('Der Mietspiegel ist veraltet (Stand ' + mmjj(mw.stand) + '). Ein veralteter Mietspiegel darf nur verwendet werden, wenn kein aktueller vorhanden ist (§ 558a Abs. 4 Satz 2 BGB).');
      if (r.neu.qm > (mw.oben || Infinity) + 0.005) r.fehler.push('Die verlangte Miete liegt über der Spanne des Mietspiegels.');
    } else {
      r.mietspiegel = null;
      r.hinweise.push(v.art === 'naeherung' ? 'Die Vergleichsmiete ist eine DealPilot-Näherung, kein Mietspiegel. Sie ist kein Begründungsmittel nach § 558a BGB. Das Schreiben verlangt deshalb drei Vergleichswohnungen (§ 558a Abs. 2 Nr. 4 BGB) oder ein Gutachten eines öffentlich bestellten und vereidigten Sachverständigen (Nr. 3), die du einträgst bzw. beifügst.'
        : v.art === 'eigen' ? 'Die Vergleichsmiete ist eine eigene Angabe. Belege sie im Schreiben mit drei Vergleichswohnungen oder einem Gutachten (§ 558a Abs. 2 BGB).'
          : 'Für diese Wohnung liegt kein Mietspiegel mit Werten vor. Das Schreiben verlangt drei Vergleichswohnungen oder ein Gutachten (§ 558a Abs. 2 BGB).');
    }
    if (stufe === 'oben') r.hinweise.push('Oberer Spannenwert: er trägt nur, wenn Ausstattung, Lage oder Zustand der Wohnung über dem Durchschnitt des Feldes liegen. Die Begründung dafür trägst du im Schreiben ein (BGH VIII ZR 82/18).');
    if (lz.art === 'beginn') r.hinweise.push('Geprüft ab Mietbeginn ' + deDatum(lz.beginn) + '. Gab es seitdem eine Erhöhung, trage sie im Reiter Miete ein, sonst stimmen Sperrfrist und Kappung nicht.');
    if (!liste.length) r.hinweise.push('In der Liste der Mieterhöhungen steht keine frühere Erhöhung. Die Kappungsgrenze ist gegen die heutige Miete geprüft.');
    (z.hinweise || []).forEach(function (t) { r.hinweise.push(satz(t)); });
    r.ok = !r.fehler.length;
    r.dateiname = 'Mieterhöhungsverlangen ' + (mfh ? 'Wohnung ' + (w.nr || '') + ' ' : '') + heute + '.pdf';
    return r;
  }

  /* ── Wartet auf Kappungsdaten, Gemeinde, Mietspiegel-Register und -Werte (alles kommt asynchron, potenzial.js). Gemessen 07.12.2026 im
     PDF-Dienst (frisches Fenster, Objekt gerade geladen): ohne Warten rechnete der Brief ohne Mietspiegel und fand keinen Spielraum, die
     Rückfrage des Connectors (Backend, Mietspiegel-Route) dagegen 576,72 €. Höchstens 12 s, dann gilt, was da ist. ── */
  function bereit(opt) {
    var Pp = P(); if (!Pp) return Promise.resolve();
    var schritte = [];
    try { if (Pp.kappungLaden) schritte.push(Promise.resolve(Pp.kappungLaden()).catch(function () {})); } catch (e) {}
    try { if (Pp.agsHolen) schritte.push(Promise.resolve(Pp.agsHolen()).catch(function () {})); } catch (e) {}
    /* v6510d · Halter am Objekt, aber die Mandanten sind (frisches Fenster im PDF-Dienst) noch nicht da: einmal lesen */
    try {
      var h = halterId();
      if (h && h !== 'privat' && !mandantenListe().some(function (m) { return m && String(m.id) === h; }) && global.Auth && Auth.apiCall) {
        schritte.push(Promise.resolve(Auth.apiCall('/user-settings/mandanten', { method: 'GET' })).then(function (x) {
          var w = x && x.wert; if (typeof w === 'string') { try { w = JSON.parse(w); } catch (e) { w = null; } }
          _mandFern = w && Array.isArray(w.list) ? w.list : (Array.isArray(w) ? w : null);
        }).catch(function () {}));
      }
    } catch (e) {}
    return Promise.all(schritte).then(function () {
      try { if (Pp.msRegisterHolen) Pp.msRegisterHolen(); } catch (e) {}
      var bis = Date.now() + 12000;
      return new Promise(function (ok) {
        (function warte() {
          var reg = null; try { reg = Pp.msRegister ? Pp.msRegister() : null; } catch (e) { reg = null; }
          var d = null; try { d = daten(opt); } catch (e) { d = null; }
          var fertig = (d && d.vergleich && d.vergleich.art === 'mietspiegel') || (reg && !reg.werte_verfuegbar) || (!Pp.agsJetzt || !Pp.agsJetzt()) && Date.now() > bis - 9000;
          if (fertig || Date.now() > bis) return ok();
          setTimeout(warte, 250);
        })();
      });
    });
  }
  function mitWerten(opt) { return bereit(opt).then(function () { return daten(opt); }); }

  /* ── Das Schreiben (HTML im DealPilot-Dokumentdesign, Whitelabel über --gold) ───────────── */
  var CSS = [
    '@page:first{margin:13mm 0 17mm}',
    '.brief{padding-top:2mm}',
    '.brief .bk{display:flex;justify-content:space-between;align-items:flex-start;gap:8mm;margin-bottom:5mm}',
    '.brief .bk img{height:11mm;width:auto}.brief .bk strong{font:600 12pt "Space Grotesk",sans-serif}',
    '.brief .abs-z{font-size:7pt;color:var(--muted);border-bottom:.2mm solid var(--line);padding-bottom:1mm;margin-bottom:2.5mm}',
    '.brief .an{min-height:24mm;font-size:10pt;line-height:1.45}',
    '.brief .von{font-size:8.4pt;line-height:1.45;text-align:right;color:var(--muted)}.brief .von b{color:var(--ink)}',
    '.brief .dat{text-align:right;margin:0 0 5mm}',
    '.brief h3{margin:4mm 0 1.5mm;font-size:10.5pt}',
    '.brief h1{font:600 12.5pt/1.3 "Space Grotesk",sans-serif;margin:0 0 5mm;letter-spacing:-.005em}',
    '.brief h1 span{display:block;width:16mm;height:.8mm;background:var(--gold);margin-bottom:2.5mm}',
    '.brief p{font-size:9.4pt;line-height:1.5;margin-bottom:2mm}',
    '.brief table.mh{width:100%;border-collapse:collapse;margin:3mm 0 5mm;font-size:9.4pt}',
    '.brief table.mh td{padding:1.5mm 2mm;border-bottom:.2mm solid var(--line)}.brief table.mh td.r{text-align:right;white-space:nowrap}',
    '.brief table.mh tr.neu td{font-weight:600;border-top:.4mm solid var(--gold);background:var(--gold-l)}',
    '.brief table.vw{width:100%;border-collapse:collapse;margin:2mm 0 4mm;font-size:8.8pt}',
    '.brief table.vw th{text-align:left;font:600 7.4pt "JetBrains Mono",monospace;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);border-bottom:.3mm solid var(--ink);padding:1.4mm}',
    '.brief table.vw td{border-bottom:.2mm solid var(--line);height:9mm;padding:1.4mm}',
    '.brief .frei{border-bottom:.2mm dotted var(--muted);min-height:12mm;margin:1mm 0 4mm;color:var(--muted);font-size:8pt}',
    '.brief .gruss{margin-top:4mm}.brief .unt{margin-top:10mm;width:70mm;border-top:.2mm solid var(--ink);padding-top:1mm;font-size:8.6pt}',
    '.brief .sig{display:grid;grid-template-columns:1fr 1fr;gap:12mm;margin-top:20mm}.brief .sig div{border-top:.2mm solid var(--ink);padding-top:1mm;font-size:8.4pt}',
    '.pruef{border:.3mm solid var(--gold);border-radius:1.5mm;padding:4mm 5mm;margin-bottom:5mm;background:var(--gold-l)}',
    '.pruef b.t{display:block;font:600 8pt "JetBrains Mono",monospace;letter-spacing:.1em;text-transform:uppercase;color:var(--gold-d);margin-bottom:1.5mm}',
    '.pruef.rot{border-color:var(--rot);background:#fbf0ef}.pruef.rot b.t{color:var(--rot)}',
    '.brief ul li{font-size:8.6pt;margin-bottom:.8mm}.brief .rg{color:var(--muted);font-size:7.6pt;margin-top:4mm}'
  ].join('\n');

  function briefkopf(c, d) {
    var V = d.vermieter;
    var logo = c.logo && c.logo.b64 ? '<img src="' + c.logo.b64 + '" alt="">' : '';   /* ohne Logo steht der Name nur einmal (Absenderblock) */
    var von = '<b>' + esc(V.anzeigename) + '</b>' + (V.firma && V.name ? '<br>' + esc(V.name) : '') + '<br>' + esc(V.strasse) + '<br>' + esc(V.ortzeile)
      + (V.telefon ? '<br>' + esc(V.telefon) : '') + (V.email ? '<br>' + esc(V.email) : '');
    var absZ = [V.anzeigename, V.strasse, V.ortzeile].filter(Boolean).join(' · ');
    var an = (d.mieter.name ? esc(d.mieter.name) : '<span style="color:var(--muted)">Name der Mieterin bzw. des Mieters (alle Mieter laut Vertrag)</span>')
      + '<br>' + esc(d.objekt.strasse) + (d.einheit.lage ? '<br>' + esc(d.einheit.lage) : '') + '<br>' + esc(d.objekt.ort);
    return '<div class="bk"><div style="flex:1"><div class="abs-z">' + esc(absZ) + '</div><div class="an">' + an + '</div></div>'
      + '<div style="text-align:right">' + logo + '<div class="von"' + (logo ? ' style="margin-top:4mm"' : '') + '>' + von + '</div></div></div>'
      + '<div class="dat">' + esc(V.ort || '') + (V.ort ? ', ' : '') + esc(deDatum(d.datum)) + '</div>';
  }
  function fussZeile(d) {
    var V = d.vermieter;
    return '<div class="fuss"><span>' + esc([V.anzeigename, V.strasse, V.ortzeile].filter(Boolean).join(' · ')) + '</span><span>Mieterhöhungsverlangen · ' + esc(d.einheit.titel) + '</span></div>';
  }
  function begruendungHtml(d) {
    var M = d.mietspiegel;
    if (M) {
      var art = M.art === 'qualifiziert' ? 'qualifizierten Mietspiegel (§ 558d BGB)' : 'Mietspiegel (§ 558c BGB)';
      var einordnung = [d.objekt.baujahr ? 'Baujahr ' + d.objekt.baujahr : '', 'Wohnfläche ' + fl(d.einheit.wfl), M.feld ? 'Tabellenfeld ' + sauber(M.feld) : ''].filter(Boolean).join(', ');
      var spanne = (M.unten && M.oben) ? 'von ' + qm(M.unten) + ' bis ' + qm(M.oben) + (M.mittel ? ', Mittelwert ' + qm(M.mittel) : '') : (M.mittel ? 'einen Mittelwert von ' + qm(M.mittel) : '');
      var h = '<h3>Begründung</h3><p>Die verlangte Miete übersteigt die ortsübliche Vergleichsmiete nicht (§ 558 Abs. 1 BGB). Zur Begründung beziehe ich mich auf den '
        + esc(art) + ' „' + esc(sauber(M.name)) + '“' + (M.stand && String(M.name).indexOf(mmjj(M.stand)) < 0 ? ', Stand ' + esc(mmjj(M.stand)) : '') + (M.seite ? ', Seite ' + esc(M.seite) : '') + '.</p>'
        + '<p>Ihre Wohnung ist dort so eingeordnet: ' + esc(einordnung) + '. Für dieses Feld weist der Mietspiegel ' + esc(spanne) + ' aus. Die verlangte Miete von '
        + esc(qm(d.neu.qm)) + ' liegt innerhalb dieser Spanne' + (d.stufe === 'mittel' ? ' und nicht über dem Mittelwert.'
          : (M.oben && d.neu.qm >= M.oben - 0.005 ? ', am oberen Wert.' : ' zwischen Mittelwert und oberem Wert.')) + '</p>'
        + (d.neu.monat < d.zulaessig_vgl_monat - 0.005 ? '<p>Die Vergleichsmiete läge höher. Die Erhöhung ist durch die Kappungsgrenze begrenzt.</p>' : '');
      if (d.stufe === 'oben') h += '<p>Den oberen Wert rechtfertigen folgende Merkmale der Wohnung (Ausstattung, Lage, Zustand):</p><div class="frei">bitte vor Versand eintragen</div>';
      if (M.qualifiziert) h += '<p>Es handelt sich um einen qualifizierten Mietspiegel. Seine Angaben für Ihre Wohnung sind oben genannt (§ 558a Abs. 3 BGB).</p>';
      h += '<p>' + (M.url ? 'Der Mietspiegel ist öffentlich zugänglich unter ' + esc(M.url) + '.' : 'Der Mietspiegel ist bei der Gemeinde erhältlich. Auf Wunsch sende ich Ihnen eine Kopie.') + '</p>';
      return h;
    }
    return '<h3>Begründung</h3><p>Die verlangte Miete übersteigt die ortsübliche Vergleichsmiete nicht (§ 558 Abs. 1 BGB). Zur Begründung benenne ich drei vergleichbare Wohnungen (§ 558a Abs. 2 Nr. 4 BGB):</p>'
      + '<table class="vw"><thead><tr><th style="width:44%">Anschrift, Lage im Haus</th><th>Wohnfläche</th><th>Nettokaltmiete</th><th>je m²</th></tr></thead><tbody>'
      + '<tr><td></td><td></td><td></td><td></td></tr><tr><td></td><td></td><td></td><td></td></tr><tr><td></td><td></td><td></td><td></td></tr></tbody></table>';
  }
  function html(d, c) {
    var B = D();
    var N = d.neu, I = d.ist, F = d.fristen, Kp = d.kappung;
    var anrede = d.mieter.name ? 'Guten Tag ' + esc(d.mieter.name) + ',' : 'Sehr geehrte Damen und Herren,';
    var wo = d.einheit.mfh ? 'die Wohnung Nr. ' + esc(d.einheit.nr) + (d.einheit.lage ? ' (' + esc(d.einheit.lage) + ')' : '') : 'die Wohnung';
    var s1 = '<section class="seite brief">' + briefkopf(c, d)
      + '<h1><span></span>Mieterhöhungsverlangen nach § 558 BGB<br><small style="font:400 9.4pt Inter,sans-serif;color:var(--muted)">' + esc(d.einheit.titel) + ', ' + esc(d.objekt.anschrift) + '</small></h1>'
      + '<p>' + anrede + '</p>'
      + '<p>für ' + wo + ' in ' + esc(d.objekt.anschrift) + ' mit ' + esc(fl(d.einheit.wfl)) + ' Wohnfläche zahlen Sie derzeit eine Nettokaltmiete von ' + esc(eur(I.monat))
      + ' im Monat (' + esc(qm(I.qm)) + '). Ich bitte Sie, einer Erhöhung der Nettokaltmiete auf ' + esc(eur(N.monat)) + ' im Monat zuzustimmen. Die Vorauszahlungen auf die Betriebskosten bleiben unverändert.</p>'
      + '<table class="mh"><tbody><tr><td>Bisherige Nettokaltmiete</td><td class="r num">' + esc(eur(I.monat)) + '</td><td class="r num">' + esc(qm(I.qm)) + '</td></tr>'
      + '<tr class="neu"><td>Neue Nettokaltmiete ab ' + esc(deDatum(F.wirksam_ab)) + '</td><td class="r num">' + esc(eur(N.monat)) + '</td><td class="r num">' + esc(qm(N.qm)) + '</td></tr>'
      + '<tr><td>Erhöhung im Monat</td><td class="r num">' + esc(eur(N.plus_monat)) + '</td><td class="r num">' + esc(String(N.plus_pct).replace('.', ',')) + ' %</td></tr></tbody></table>'
      + begruendungHtml(d)
      + '<h3>Kappungsgrenze und Sperrfrist</h3><p>Die Nettokaltmiete betrug am ' + esc(deDatum(Kp.basis_datum)) + ' ' + esc(eur(Kp.basis)) + '. Mit dieser Erhöhung steigt sie innerhalb von drei Jahren um '
      + esc(String(Kp.plus_pct).replace('.', ',')) + ' %. Die Kappungsgrenze von ' + esc(Kp.pct) + ' % (§ 558 Abs. 3 BGB) ist eingehalten.'
      + (Kp.plus559 > 0 ? ' Erhöhungen nach §§ 559 bis 560 BGB (' + esc(eur(Kp.plus559)) + ') bleiben dabei außer Betracht.' : '') + '</p>'
      + '<p>' + (d.letzte.art === 'beginn' ? 'Das Mietverhältnis begann am ' : 'Die letzte Mieterhöhung wurde wirksam am ') + esc(deDatum(d.letzte.datum))
      + '. Zum ' + esc(deDatum(F.wirksam_ab)) + ' ist die Miete seit mindestens 15 Monaten unverändert (§ 558 Abs. 1 BGB).</p>'
      + '<h3>Zustimmung</h3><p>Bitte stimmen Sie der Erhöhung bis zum <b>' + esc(deDatum(F.zustimmung_bis)) + '</b> zu (§ 558b Abs. 2 BGB). Die erhöhte Miete schulden Sie ab dem <b>'
      + esc(deDatum(F.wirksam_ab)) + '</b> (§ 558b Abs. 1 BGB). Diese Daten gelten, wenn Ihnen dieses Schreiben im ' + esc(monatJahr(F.zugang)) + ' zugeht. Für Ihre Zustimmung genügt die beigefügte Erklärung, unterschrieben an mich zurück.</p>'
      + '<p>Stimmen Sie bis zum Ablauf der Frist nicht zu, kann ich innerhalb von drei weiteren Monaten auf Erteilung der Zustimmung klagen (§ 558b Abs. 2 BGB).</p>'
      + '<p class="gruss">Mit freundlichen Grüßen</p><div class="unt">' + esc(d.vermieter.name || d.vermieter.anzeigename) + (d.vermieter.firma && d.vermieter.name ? ', ' + esc(d.vermieter.firma) : '') + '</div>'
      + fussZeile(d) + '</section>';
    var s2 = '<section class="seite brief">' + briefkopf(c, d)
      + '<h1><span></span>Zustimmung zur Mieterhöhung</h1>'
      + '<p>Ich bzw. wir stimmen der Erhöhung der Nettokaltmiete für ' + wo + ' in ' + esc(d.objekt.anschrift) + ' von ' + esc(eur(I.monat)) + ' auf <b>' + esc(eur(N.monat))
      + '</b> im Monat ab dem <b>' + esc(deDatum(F.wirksam_ab)) + '</b> zu.</p>'
      + '<p>Mieterhöhungsverlangen vom ' + esc(deDatum(d.datum)) + '.</p>'
      + '<div class="sig"><div>Ort, Datum</div><div>Unterschrift Mieterin bzw. Mieter</div></div>'
      + '<div class="sig"><div></div><div>Unterschrift weitere Mieterin bzw. weiterer Mieter</div></div>'
      + '<p style="margin-top:14mm;color:var(--muted);font-size:8.4pt">Bitte zurück an: ' + esc([d.vermieter.anzeigename, d.vermieter.strasse, d.vermieter.ortzeile].filter(Boolean).join(', ')) + '</p>'
      + fussZeile(d) + '</section>';
    /* Prüfblatt: nur für den Vermieter, nicht mitsenden */
    var M = d.mietspiegel;
    var zeilen = [['Verlangt', eur(N.monat) + ' im Monat (' + qm(N.qm) + '), ' + d.stufe_text + ' der Vergleichsmiete'], ['Heute', eur(I.monat) + ' (' + qm(I.qm) + ')'],
      ['Zulässig nach Kern', eur(d.zulaessig.monat) + '. ' + d.zulaessig.text], ['Kappungsgrenze', Kp.pct + ' %, höchstens ' + eur(Kp.grenze_monat) + ' (Ausgangsmiete ' + eur(Kp.basis) + ' am ' + deDatum(Kp.basis_datum) + ')'],
      ['Zugang angenommen', deDatum(F.zugang) + ' (frühestens ' + deDatum(F.verlangbar_ab) + ')'], ['Zustimmung bis', deDatum(F.zustimmung_bis)], ['Wirksam ab', deDatum(F.wirksam_ab)],
      ['Klage spätestens bis', deDatum(F.klage_bis)],
      ['Begründung', M ? (M.art === 'qualifiziert' ? 'qualifizierter' : 'einfacher') + ' Mietspiegel, ' + sauber(M.name) + (M.stand ? ', Stand ' + mmjj(M.stand) : '') + (M.feld ? ', ' + sauber(M.feld) : '')
        : 'drei Vergleichswohnungen bzw. Gutachten (kein Mietspiegel mit Werten)']];
    var s3 = '<section class="seite brief">' + B.kopf(c, 'Prüfblatt')
      + '<div class="pruef rot"><b class="t">Nicht mitsenden</b>Musterschreiben aus DealPilot, keine Rechtsberatung. Vor dem Versand prüfen. Dieses Blatt gehört nicht zum Schreiben.</div>'
      + B.abschnitt('Mieterhöhungsverlangen', 'Prüfblatt ' + d.einheit.titel, d.objekt.anschrift)
      + B.liste(zeilen.map(function (z) { return [z[0], sauber(z[1]), { umbruch: 1 }]; }))
      + '<h3>Vor dem Versand</h3><ul>'
      + '<li>Absender ist, wer im Mietvertrag Vermieter ist (alle Vermieter). Empfänger sind alle Mieter laut Vertrag.</li>'
      + '<li>Textform (§ 126b BGB): die Erklärung nennt den Erklärenden und ist lesbar auf einem dauerhaften Datenträger. Brief oder PDF per E-Mail genügen, wenn der Zugang nachweisbar ist (Bote, Einwurf-Einschreiben).</li>'
      + '<li>Fristen und Wirksamkeit hängen am Tag des Zugangs. Geht das Schreiben erst im Folgemonat zu, verschieben sie sich um einen Monat. Dann das Schreiben neu erstellen.</li>'
      + (d.stufe === 'oben' ? '<li>Oberer Spannenwert: die Merkmale, die ihn tragen, im Schreiben eintragen.</li>' : '<li>Mittelwert gewählt: rechtlich meist durchsetzbar. Für den oberen Wert braucht es eine Begründung mit Ausstattung, Lage oder Zustand.</li>')
      + (M ? '' : '<li>Kein Mietspiegel mit Werten: drei Vergleichswohnungen mit Anschrift, Lage, Fläche und Miete eintragen oder ein Gutachten eines öffentlich bestellten und vereidigten Sachverständigen beifügen (§ 558a Abs. 2 Nr. 3 und 4 BGB). Gibt es am Ort einen qualifizierten Mietspiegel mit Angaben für die Wohnung, sind diese zusätzlich zu nennen (§ 558a Abs. 3 BGB).</li>')
      + '<li>Betriebskosten, Staffel oder Index: dieses Schreiben ändert nur die Nettokaltmiete nach § 558 BGB.</li>'
      + '<li>Nach dem Versand die Erhöhung im Reiter Miete eintragen (Liste der Mieterhöhungen), damit Sperrfrist und Kappung beim nächsten Mal stimmen.</li></ul>'
      + (d.hinweise.length ? '<h3>Hinweise aus der Rechnung</h3><ul>' + d.hinweise.map(function (t) { return '<li>' + esc(satz(t)) + '</li>'; }).join('') + '</ul>' : '')
      + (M && M.hinweise && M.hinweise.length ? '<h3>Zum Mietspiegel</h3><ul>' + M.hinweise.map(function (t) { return '<li>' + esc(satz(t)) + '</li>'; }).join('') + '</ul>' : '')
      + '<p class="rg">Rechtsgrundlagen: § 558 BGB (Vergleichsmiete, Sperrfrist, Kappungsgrenze), § 558a BGB (Textform, Begründung), § 558b BGB (Zustimmungsfrist, Wirksamkeit), § 126b BGB (Textform). Erstellt mit DealPilot am ' + esc(deDatum(d.heute)) + '.</p>'
      + B.fuss(c) + '</section>';
    /* Der Titel wird im PDF-Dienst zum Dateinamen. Er trägt Betrag und Termin, damit der Connector melden kann, was im Schreiben steht
       (nie den Mieternamen). */
    return B.dokument('Mieterhöhungsverlangen ' + d.einheit.titel + ' auf ' + eur(N.monat).replace(' €', '') + ' EUR ab ' + deDatum(F.wirksam_ab), [s1, s2, s3], { css: CSS });
  }

  /** HTML für DpDokumente.dokument('mieterhoehung', opt) und den PDF-Dienst (dok_mieterhoehung). Wirft mit .dpNutzer bei einem Grund. */
  function dokument(opt) {
    return mitWerten(opt).then(function (d) {
      if (!d.ok) { var e = new Error('Kein Mieterhöhungsschreiben: ' + d.fehler.join(' ')); e.dpNutzer = true; e.daten = d; throw e; }
      var B = D(), m = B.marke();
      return B.logo(m).then(function (l) {
        var c = { marke: m, logo: l, dokument: 'Mieterhöhungsverlangen', stand: B.datum(new Date()), zeile: d.einheit.titel };
        return html(d, c);
      });
    });
  }

  /* ── PDF über den PDF-Dienst, Ablage im Objekt, Download ─────────────── */
  function apiBasis() { try { if (global.Auth && typeof Auth.getApiBase === 'function') return Auth.getApiBase(); } catch (e) {} return '/api/v1'; }
  function token() { try { return localStorage.getItem('ji_token') || ''; } catch (e) { return ''; } }
  function herunterladen(blob, name) {
    var a = document.createElement('a'), u = URL.createObjectURL(blob);
    a.href = u; a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(u); a.remove(); }, 4000);
  }
  function alsPdf(htmlText, titel, fuss) {
    var t = token();
    return fetch(apiBasis() + '/rechenkerne/html-pdf', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, t ? { Authorization: 'Bearer ' + t } : {}),
      body: JSON.stringify({ html: htmlText.replace('</style>', '.fuss{display:none}</style>'), titel: titel, fuss: fuss }) })
      .then(function (r) { return r.ok && /pdf/.test(r.headers.get('content-type') || '') ? r.blob() : null; }).catch(function () { return null; });
  }
  function ablegen(blob, name, objektId, meta) {
    var t = token();
    if (!/^[0-9a-f-]{36}$/i.test(String(objektId || ''))) return Promise.resolve({ ok: false, grund: 'Objekt ist noch nicht gespeichert.' });
    var fd = new FormData();
    fd.append('datei', blob, name); fd.append('name', name); fd.append('objekt', objektId); fd.append('ordner', ORDNER); fd.append('quelle', 'mieterhoehung');
    fd.append('meta', JSON.stringify(Object.assign({ art: 'mieterhoehung' }, meta || {})));
    return fetch(apiBasis() + '/dateien', { method: 'POST', headers: t ? { Authorization: 'Bearer ' + t } : {}, body: fd })
      .then(function (r) { return r.json().then(function (j) { return r.ok ? { ok: true, datei: j } : { ok: false, grund: (j && j.error) || ('HTTP ' + r.status) }; }); })
      .catch(function () { return { ok: false, grund: 'Ablage nicht erreichbar.' }; });
  }
  /** Erstellt das PDF, legt es ab und lädt es herunter. → { ok, abgelegt, grund?, vorschau? } */
  function erstellen(opt) {
    return mitWerten(opt).then(function (d) {
      if (!d.ok) return { ok: false, daten: d, grund: d.fehler.join(' ') };
      var B = D(), m = B.marke();
      return B.logo(m).then(function (l) {
        var c = { marke: m, logo: l, dokument: 'Mieterhöhungsverlangen', stand: B.datum(new Date()), zeile: d.einheit.titel };
        var h = html(d, c);
        var fuss = [[d.vermieter.anzeigename, d.vermieter.strasse, d.vermieter.ortzeile].filter(Boolean).join(' · '), 'Mieterhöhungsverlangen · ' + d.einheit.titel];
        return alsPdf(h, 'Mieterhöhungsverlangen ' + d.einheit.titel, fuss).then(function (blob) {
          if (!blob) { try { B.vorschau(h, 'Mieterhöhungsverlangen ' + d.einheit.titel); } catch (e) {} return { ok: true, abgelegt: false, vorschau: true, daten: d, grund: 'PDF-Dienst nicht erreichbar, Vorschau mit Drucken geöffnet.' }; }
          herunterladen(blob, d.dateiname);
          return ablegen(blob, d.dateiname, global._currentObjKey, { einheit: d.einheit.nr || null, wirksam_ab: d.fristen.wirksam_ab, jahr: +d.heute.slice(0, 4) })
            .then(function (a) { return { ok: true, abgelegt: a.ok, grund: a.ok ? null : a.grund, datei: a.datei || null, daten: d }; });
        });
      });
    });
  }

  /* ── Fenster aus der Mietleiter ──────────────────────────────────────── */
  function stil() {
    if (el('dp-mhs-stil')) return;
    var s = document.createElement('style'); s.id = 'dp-mhs-stil';
    s.textContent = [
      '#dp-mhs{position:fixed;inset:0;z-index:100050;background:rgba(5,5,5,.62);display:flex;align-items:center;justify-content:center;padding:16px}',
      '#dp-mhs .box{background:#FDFCFA;color:#2A2727;border-radius:14px;max-width:560px;width:100%;max-height:92vh;overflow:auto;box-shadow:0 18px 60px rgba(0,0,0,.35);font:14px/1.45 Inter,sans-serif}',
      '#dp-mhs .kopf{display:flex;align-items:center;gap:10px;padding:16px 18px 10px;border-bottom:1px solid #EFE7D6}',
      '#dp-mhs .kopf h3{margin:0;font:600 17px "Space Grotesk",sans-serif;flex:1}#dp-mhs .kopf i{display:block;width:4px;height:22px;border-radius:2px;background:var(--wl-c9a84c, #C9A84C)}',
      '#dp-mhs .x{border:0;background:transparent;font-size:22px;cursor:pointer;color:#7A7370;line-height:1}',
      '#dp-mhs .inh{padding:14px 18px}#dp-mhs label{display:block;font:600 10.5px "JetBrains Mono",monospace;letter-spacing:.07em;text-transform:uppercase;color:#7A7370;margin:10px 0 4px}',
      '#dp-mhs input[type=text],#dp-mhs input[type=date]{width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid #E3DCCB;border-radius:8px;font:14px Inter,sans-serif;background:#fff}',
      '#dp-mhs .stufen{display:flex;gap:8px;flex-wrap:wrap}#dp-mhs .stufen label{display:flex;gap:6px;align-items:center;margin:0;font:500 13px Inter,sans-serif;letter-spacing:0;text-transform:none;color:#2A2727;border:1px solid #E3DCCB;border-radius:999px;padding:6px 12px;cursor:pointer;background:#fff}',
      '#dp-mhs .erg{margin-top:12px;border:1px solid #EFE7D6;border-radius:10px;padding:10px 12px;background:#fff}',
      '#dp-mhs .erg .z{display:flex;justify-content:space-between;gap:10px;padding:3px 0;font-size:13px}#dp-mhs .erg .z b{font:600 13px "JetBrains Mono",monospace}',
      '#dp-mhs .hw{font-size:12px;color:#7A7370;margin:8px 0 0}#dp-mhs .fe{font-size:13px;color:#B8625C;margin:8px 0 0}',
      '#dp-mhs .fuss{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;padding:12px 18px 16px;border-top:1px solid #EFE7D6}',
      '#dp-mhs .fuss button{border-radius:999px;padding:9px 16px;font:600 13px Inter,sans-serif;cursor:pointer;border:1px solid #D9CFB8;background:#fff;color:#2A2727}',
      '#dp-mhs .fuss button.p{background:var(--wl-c9a84c, #C9A84C);border-color:var(--wl-c9a84c, #C9A84C);color:#0a0a0a}#dp-mhs .fuss button:disabled{opacity:.5;cursor:default}',
      '#dp-mhs .klein{font-size:11.5px;color:#8A8272;margin-top:10px}',
      '#dp-mhs .abs{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;border:1px solid #E3DCCB;border-radius:8px;padding:8px 10px;background:#fff;font-size:13px}',
      '#dp-mhs .abs b{font-weight:600}#dp-mhs .abs i{font-style:normal;color:#7A7370;font-size:12px}#dp-mhs .abs .aq{display:block;font-weight:400;color:#7A7370;font-size:12px}',
      '#dp-mhs .abs .ab-k{border:1px solid #D9CFB8;background:#FDFCFA;border-radius:999px;padding:5px 11px;font:600 12px Inter,sans-serif;cursor:pointer;color:#2A2727;flex:0 0 auto}'
    ].join('');
    document.head.appendChild(s);
  }
  /** opt: { modell, idx, einheit, einheiten } */
  function dialog(opt) {
    opt = opt || {};
    stil();
    var alt = el('dp-mhs'); if (alt) alt.remove();
    var w = document.createElement('div'); w.id = 'dp-mhs';
    var d0 = daten(Object.assign({}, opt, { stufe: 'mittel' }));
    var zug0 = (d0.fristen && d0.fristen.zugang) || plusTage(heuteIso(), 3);
    w.innerHTML = '<div class="box" role="dialog" aria-modal="true" aria-labelledby="dp-mhs-t"><div class="kopf"><i></i><h3 id="dp-mhs-t">Mieterhöhungsschreiben</h3><button type="button" class="x" data-a="zu" aria-label="Schließen">×</button></div>'
      + '<div class="inh"><div style="font-size:13px;color:#7A7370">' + esc((d0.einheit && d0.einheit.titel) || '') + (d0.objekt ? ' · ' + esc(d0.objekt.anschrift) : '') + '</div>'
      + '<label>Verlangt wird</label><div class="stufen"><label><input type="radio" name="dp-mhs-st" value="mittel" checked> Mittelwert (Vorgabe)</label><label><input type="radio" name="dp-mhs-st" value="oben"> oberer Spannenwert</label></div>'
      + '<label>Absender</label><div id="dp-mhs-abs"></div>'
      + '<label for="dp-mhs-zug">Zugang beim Mieter voraussichtlich am</label><input type="date" id="dp-mhs-zug" value="' + esc(zug0) + '">'
      + '<label for="dp-mhs-mieter">Mieter (Name, alle laut Vertrag)</label><input type="text" id="dp-mhs-mieter" maxlength="160" autocomplete="off" placeholder="z. B. Erika Mustermann" value="' + esc((d0.mieter && d0.mieter.name) || '') + '">'
      + '<div class="erg" id="dp-mhs-erg"></div>'
      + '<p class="klein">Musterschreiben, keine Rechtsberatung, vor Versand prüfen. Das PDF landet in der Ablage des Objekts (Ordner ' + esc(ORDNER) + '). Den Versand machst du selbst.</p></div>'
      + '<div class="fuss"><button type="button" data-a="zu">Schließen</button><button type="button" data-a="vorschau">Vorschau</button><button type="button" class="p" data-a="pdf">PDF erstellen und ablegen</button></div></div>';
    document.body.appendChild(w);
    var absWahl = '';   /* v6510d · leer = Vorgabe (Halter, wenn mit Anschrift hinterlegt) */
    function wahl() { var r = w.querySelector('input[name="dp-mhs-st"]:checked'); return { stufe: r ? r.value : 'mittel', zugang: el('dp-mhs-zug').value, mieter: el('dp-mhs-mieter').value, absender: absWahl }; }
    function absZeichnen(V) {
      var b = el('dp-mhs-abs'); if (!b) return;
      var wer = esc(V.anzeigename || 'nicht hinterlegt') + (V.ortzeile ? '<span class="aq">' + esc([V.strasse, V.ortzeile].filter(Boolean).join(', ')) + '</span>' : '');
      var knopf = V.halter_moeglich ? (V.quelle === 'halter'
        ? '<button type="button" class="ab-k" data-a="abs-profil">Profil verwenden</button>'
        : '<button type="button" class="ab-k" data-a="abs-halter">' + esc(V.halter.name) + ' verwenden</button>') : '';
      b.innerHTML = '<div class="abs"><div><b data-absender="' + esc(V.quelle) + '">' + wer + '</b> <i>' + (V.quelle === 'halter' ? '(aus Objekt)' : '(aus Profil)') + '</i></div>' + knopf + '</div>'
        + (V.hinweis ? '<p class="hw" data-abs-hinweis="1">' + esc(V.hinweis) + '</p>' : '');
    }
    function zeichnen() {
      var d = daten(Object.assign({}, opt, wahl())), e = el('dp-mhs-erg');
      if (d.vermieter) absZeichnen(d.vermieter);
      var z = function (k, v) { return '<div class="z"><span>' + esc(k) + '</span><b>' + esc(v) + '</b></div>'; };
      e.innerHTML = (d.neu && d.ist ? z('Heute', eur(d.ist.monat) + ' · ' + qm(d.ist.qm)) + z('Verlangt', eur(d.neu.monat) + ' · ' + qm(d.neu.qm)) + z('Erhöhung', '+' + eur(d.neu.plus_monat) + ' im Monat') : '')
        + (d.fristen ? z('Zustimmung bis', deDatum(d.fristen.zustimmung_bis)) + z('Wirksam ab', deDatum(d.fristen.wirksam_ab)) : '')
        + (d.vergleich ? z('Begründung', d.mietspiegel ? 'Mietspiegel' + (d.mietspiegel.stand ? ', Stand ' + mmjj(d.mietspiegel.stand) : '') : 'drei Vergleichswohnungen (kein Mietspiegel)') : '')
        + d.fehler.map(function (t) { return '<p class="fe">' + esc(t) + '</p>'; }).join('')
        + d.hinweise.slice(0, 4).map(function (t) { return '<p class="hw">' + esc(satz(t)) + '</p>'; }).join('');
      w.querySelector('[data-a="pdf"]').disabled = !d.ok;
      w.querySelector('[data-a="vorschau"]').disabled = !d.ok;
    }
    zeichnen();
    w.addEventListener('change', zeichnen); w.addEventListener('input', function (ev) { if (ev.target && ev.target.id === 'dp-mhs-zug') zeichnen(); });
    var zu = function () { w.remove(); document.removeEventListener('keydown', taste); };
    var taste = function (ev) { if (ev.key === 'Escape') zu(); };
    document.addEventListener('keydown', taste);
    /* Modal schließt nur über Schließen, × oder Esc (Marcel 24.11.2026), nie per Klick daneben */
    w.addEventListener('click', function (ev) {
      var a = ev.target && ev.target.getAttribute && ev.target.getAttribute('data-a');
      if (a === 'zu') zu();
      if (a === 'abs-profil' || a === 'abs-halter') { absWahl = a === 'abs-profil' ? 'profil' : 'halter'; zeichnen(); }
      if (a === 'vorschau') { dokument(Object.assign({}, opt, wahl())).then(function (h) { D().vorschau(h, 'Mieterhöhungsverlangen'); }, function (x) { hinweis(x.message); }); }
      if (a === 'pdf') {
        var b = ev.target; b.disabled = true; b.textContent = 'Wird erstellt …';
        erstellen(Object.assign({}, opt, wahl())).then(function (r) {
          b.disabled = false; b.textContent = 'PDF erstellen und ablegen';
          if (!r.ok) return hinweis(r.grund);
          hinweis(r.abgelegt ? 'Mieterhöhungsschreiben erstellt und in der Ablage gespeichert (' + ORDNER + ').' : 'Mieterhöhungsschreiben erstellt. ' + (r.grund || ''));
          if (r.abgelegt) zu();
        }, function (x) { b.disabled = false; b.textContent = 'PDF erstellen und ablegen'; hinweis(String((x && x.message) || x)); });
      }
    });
  }
  function hinweis(t) { try { if (typeof global.toast === 'function') global.toast(t); else alert(t); } catch (e) {} }

  global.DpMhSchreiben = { VERSION: VERSION, ORDNER: ORDNER, STUFEN: STUFEN, daten: daten, mitWerten: mitWerten, dokument: dokument, html: html, erstellen: erstellen, dialog: dialog, _sauber: sauber };
})(typeof window !== 'undefined' ? window : globalThis);

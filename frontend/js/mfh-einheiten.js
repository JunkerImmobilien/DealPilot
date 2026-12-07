/* ════════════════════════════════════════════════════════════════════
   MFH-KONFIGURATOR — EINHEITEN, IST/SOLL, ZUSTAND JE EINHEIT
   ════════════════════════════════════════════════════════════════════
   Backlog v22 Punkt 6, design/Vorschlaege/mfh-ist-soll-konfigurator.md.

   v1448 Stufe 1: Einheitenliste, Summen ins Objekt (Flaeche, Einheiten,
                  Ist-Kaltmiete der vermieteten Einheiten).
   v1451 Stufe 2: Massnahme + Kosten je Einheit (Summe nur auf Haken in die
                  Sanierung), Kennzahlen Ist gegen Soll im Ergebnis.
   v1454 Stufe 3: VIER SCHRITTE und Bewertung je Einheit nach den Kriterien
                  des Restnutzungsdauergutachtens (Anlage 2 ImmoWertV).
                  Marcel 20.09.2026: „nach den Kriterien vom
                  Restnutzungsdauergutachten … ausser das, was man vom
                  Haupthaus erbt, also Dach oder Heizung".

   Schritt 1 Gebaeude   die vier gemeinsamen Gewerke (Dach, Aussenwand,
                        Leitungen, Heizung) und die Vorgabe fuer die vier
                        wohnungsbezogenen — sie gilt fuer JEDE Einheit,
                        bis eine Einheit widerspricht (Vererbung).
   Schritt 2 Einheiten  die Liste wie bisher.
   Schritt 3 Zustand    je Einheit Fenster, Baeder, Innenausbau, Grundriss;
                        Vorgabe ist „wie Gebaeude".
   Schritt 4 Ergebnis   Punkte und Restnutzungsdauer je Einheit, flaechen-
                        gewichtet aufs Gebaeude, Uebernahme ins Objekt.

   KEIN eigener Rechenkern: Punkte und RND kommen aus DealPilotRND
   (rnd-calc.js, calcAll) und der GND-Tabelle (rnd-gnd-table.js) — dieselben
   Zahlen wie im RND-Assistenten.
   ════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  /* v2824 · GEW dazu (Marcel 22.10.2026: „das soll man auch machen können“) - Gewerbe-/
     Industriegebaeude mit Gewerbeeinheiten je Nutzungsart, wie das Geschaeftshaus. */
  var ARTEN_MIT_EINHEITEN = { MFH: 1, ZFH: 1, GESCH: 1, BUERO: 1, HOTEL: 1, GEW: 1 };
  /* D3 · 30.11.2026 (Marcel: „wie bei MFH auch beide Einheiten angeben können, mit allem"): Doppelhaushälfte und
     Einfamilienhaus können Einheiten tragen (Einliegerwohnung, beide Hälften als ein Objekt). OPTIONAL heißt: der
     Knopf „Einheiten erfassen" erscheint, aber alles andere (Miteigentumsanteil, Zimmer als Summe, Rechnung je
     Wohnung) gilt erst, wenn wirklich Einheiten erfasst sind. Ein Haus ohne Einheiten bleibt genau, wie es war. */
  var ARTEN_EINHEITEN_OPTIONAL = { DHH: 1, EFH: 1 };
  function artErlaubt(art) { return !!(ARTEN_MIT_EINHEITEN[art] || ARTEN_EINHEITEN_OPTIONAL[art]); }
  function artAktiv(art) {
    if (ARTEN_MIT_EINHEITEN[art]) return true;
    if (!ARTEN_EINHEITEN_OPTIONAL[art]) return false;
    try { return !!((daten().einheiten || []).length); } catch (e) { return false; }
  }
  /* v2824 · Art einer NEUEN Einheit: im Gewerbe-/Industriegebaeude Gewerbe, sonst Wohnen. */
  function standardArt() { return ((el('objart') && el('objart').value) || '') === 'GEW' ? 'gewerbe' : 'wohnen'; }
  var ZUSTAND = [['', '–'], ['5', 'neuwertig'], ['4', 'modernisiert'], ['3', 'gepflegt'], ['2', 'renovierungsbed.'], ['1', 'sanierungsbed.']];
  /* Anlage 2 ImmoWertV, aufgeteilt nach dem, was am Gebaeude haengt, und dem,
     was in der einzelnen Wohnung steckt. Punkte je Gewerk aus DealPilotRND. */
  var GEB_IDS = ['dach', 'aussenwand', 'leitungen', 'heizung'];
  var WE_IDS = ['fenster', 'baeder', 'innenausbau', 'grundriss'];
  var STUFEN = [['0', 'nicht modernisiert'], ['h', 'teilweise erneuert'], ['v', 'erneuert / modern']];
  var SCHRITTE = ['Gebäude', 'Einheiten', 'Zustand je Einheit', 'Ergebnis'];

  function el(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function zahl(v) { if (v == null || String(v).trim() === '') return 0; var n = (typeof window.parseDe === 'function') ? window.parseDe(String(v)) : parseFloat(String(v).replace(/\./g, '').replace(',', '.')); return isFinite(n) ? n : 0; }
  function eur(n) { return Math.round(n).toLocaleString('de-DE') + ' €'; }
  function daten() { var d = window._dpMfh; if (!d || !Array.isArray(d.einheiten)) return { einheiten: [], gebaeude: {} }; if (!d.gebaeude) d.gebaeude = {}; return d; }

  /* ── Anlage-2-Punkte ─────────────────────────────────────────────── */
  function modListe() { return (window.DealPilotRND && window.DealPilotRND.MOD_ELEMENTS) || []; }
  function maxPunkte(id) { var e = modListe().filter(function (x) { return x.id === id; })[0]; return e ? e.max : 2; }
  function labelVon(id) { var e = modListe().filter(function (x) { return x.id === id; })[0]; return e ? e.label : id; }
  function punkteVon(id, stufe) { var m = maxPunkte(id); return stufe === 'v' ? m : (stufe === 'h' ? Math.ceil(m / 2) : 0); }
  /* Punkte einer Einheit = gemeinsame Gewerke (geerbt) + eigene Gewerke.
     Wo die Einheit nichts sagt, gilt die Vorgabe des Gebaeudes. */
  function punkteEinheit(e, geb) {
    var p = 0, geerbt = 0;
    GEB_IDS.forEach(function (id) { p += punkteVon(id, geb[id] || '0'); });
    WE_IDS.forEach(function (id) {
      var eigen = (e.mod && e.mod[id]) || '';
      if (!eigen) geerbt++;
      p += punkteVon(id, eigen || geb[id] || '0');
    });
    return { punkte: Math.min(20, p), geerbt: geerbt };
  }
  function gnd() {
    var d = daten();
    if (d.gnd) return zahl(d.gnd);
    var T = window.DealPilotRND_GND;
    var art = (el('objart') && el('objart').value) || 'MFH';
    /* v2824 · GEW -> Lager/Logistik (Anlage 1), derselbe Schluessel wie gewerbeGndSchluessel('gew') im Kern */
    var k = (art === 'GESCH' || art === 'BUERO') ? 'geschaeft' : (art === 'GEW' ? 'lager' : 'mfh');
    try { return (T && typeof T.getDefault === 'function' ? T.getDefault(k) : 80) || 80; } catch (x) { return 80; }
  }
  /* ══ v2095 · DIE EINHEITEN-RND LIEF IN DIE DEFAULTS ═══════════════════
   *
   * HIER STAND:
   *   calcAll({ baujahr: bj,
   *             stichtag: new Date().toISOString().slice(0,10),
   *             gnd: gnd(), modPoints: punkte })
   *
   * VIER Felder. `calcAll` liest ZEHN — gemessen am 10.10.2026:
   * `baujahr, stichtag, gnd, modPoints, gewerkeBewertung, gewerkeWeights,
   * gewerkeRestlebensdauer, schaeden, applySchadensAbschlag, kernsaniert`.
   * Die sechs ungenannten liefen still in die Vorgaben.
   *
   * ZWEI DAVON SIND TEUER:
   *
   * · `kernsaniert` fehlte. Der Kern sagt es in seinem eigenen Kommentar
   *   (`rnd-calc.js:896`): ohne diese Angabe gilt die Kappe **0,70 statt
   *   0,90** der GND. Bei GND 80 sind das 56 statt 72 Jahre — sechzehn
   *   Jahre Unterschied an jeder Einheit, und zwar lautlos.
   *
   * · `stichtag` war auf HEUTE festgenagelt. Das verstößt gegen Marcels
   *   fachliche Festlegung vom 10.10.2026: der Wertermittlungsstichtag
   *   ist der ausdrücklich gesetzte, nicht automatisch ein Datum, das
   *   das Programm sich selbst nimmt. `mapDealPilotObject` führt dafür
   *   eine Rangfolge (ausdrücklich gesetzt > wirtschaftlicher Übergang >
   *   Kaufdatum > heute) und schreibt mit, welcher Weg gegriffen hat.
   *
   * Statt diese Rangfolge hier ein ZWEITES Mal zu schreiben, wird sie
   * geholt: `mapDealPilotObject(collectData())` — derselbe Weg, den
   * `deal-action.js:1813` nimmt. Eine zweite Ableitung wäre genau der
   * Fehler, den `score-tiers.js` vier Kopien gekostet hat.
   *
   * Überschrieben wird nur, was an der EINHEIT anders ist: die Punkte
   * (mit Vererbung gerechnet) und die GND des Wizards.
   *
   * ── WAS DAMIT NICHT GELÖST IST, und das gehört gesagt ───────────────
   * `kernsaniert` erbt die Einheit vom GEBÄUDE. Eine einzelne
   * kernsanierte Wohnung in einem sonst unsanierten Haus lässt sich
   * heute nicht erfassen: `istKernsaniert()` sucht den Text
   * „kernsanier" in den Werten, die MFH-Stufen heißen aber `0/h/v`.
   * Auf den Einheitendaten wäre die Funktion also IMMER `false` — sie
   * dort aufzurufen hätte wie eine Prüfung ausgesehen und nie gegriffen.
   * Im Backlog unter N60.10 notiert.                                   */
  function rndBasis() {
    /* Einmal je Auswertung, nicht je Einheit: collectData() liest das
       ganze Formular. */
    try {
      if (typeof window.collectData === 'function'
          && window.DealPilotRND && window.DealPilotRND.mapDealPilotObject) {
        return window.DealPilotRND.mapDealPilotObject(window.collectData()) || null;
      }
    } catch (x) {}
    return null;
  }

  function rndFuer(punkte, basis) {
    var bj = zahl(el('baujahr') && el('baujahr').value);
    if (!bj || !window.DealPilotRND || !window.DealPilotRND.calcAll) return null;
    var eingabe = {};
    if (basis) {
      for (var k in basis) {
        if (Object.prototype.hasOwnProperty.call(basis, k)) eingabe[k] = basis[k];
      }
    }
    /* Ohne Basis bleibt nur der alte Notweg — aber er wird BENANNT,
       statt als vollwertige Rechnung durchzugehen. */
    if (!basis) {
      eingabe.stichtag = new Date().toISOString().slice(0, 10);
      eingabe.stichtag_herkunft = 'Notweg: collectData() nicht erreichbar, heutiges Datum';
    }
    eingabe.baujahr = bj;
    eingabe.gnd = gnd();
    eingabe.modPoints = punkte;
    eingabe.modPoints_herkunft = modQuelle() === 'felder' ? 'Punkte des Hauses aus den acht Feldern im Reiter Objekt'   /* v2540 */
      : 'Punkte des Hauses aus den Einheiten (flächengewichtet, Gebäudegewerke geerbt)';   /* v2483 */
    try {
      var r = window.DealPilotRND.calcAll(eingabe);
      var jahre = (r && r.methods && r.methods.punktraster)
        ? r.methods.punktraster.restnutzungsdauer
        : (r ? r.final_rnd : null);
      return { jahre: jahre,
               stichtag: eingabe.stichtag || null,
               stichtag_herkunft: eingabe.stichtag_herkunft || null,
               kernsaniert: eingabe.kernsaniert === true,
               gnd: eingabe.gnd };
    } catch (x) { return null; }
  }

  function summe(list) {
    var s = { anzahl: list.length, wohnen: 0, flaeche: 0, flaecheGew: 0, ist: 0, soll: 0, leer: 0, leerFl: 0, kosten: 0, hatSoll: false };
    list.forEach(function (e) {
      var fl = zahl(e.wfl);
      s.flaeche += fl;
      if (e.art === 'gewerbe') s.flaecheGew += fl; else s.wohnen++;
      if (e.status === 'leer') { s.leer++; s.leerFl += fl; } else s.ist += zahl(e.ist);
      s.soll += zahl(e.soll) || zahl(e.ist);
      if (zahl(e.soll) > 0) s.hatSoll = true;
      s.kosten += zahl(e.kosten);
    });
    /* v2966 · Massnahmen am ganzen Haus gehoeren in die Summe (und in „als Sanierung uebernehmen“) -
       im offenen Fenster der Arbeitsstand, sonst das Gespeicherte */
    s.kostenHaus = (el('mfh-modal') ? _hausM : (daten().haus_massnahmen || [])).reduce(function (a, m) { return a + zahl(m && m.k); }, 0);
    s.kosten += s.kostenHaus;
    /* ══ v2486 · DIE SOLL-MIETE AUS DERSELBEN QUELLE WIE DAS WOHNUNGSFENSTER ══
       Hier zaehlte nur die VON HAND eingetragene Soll-Miete (e.soll), sonst die
       Ist-Miete. Seit v2430 rechnet DealPilot die Soll-Miete selbst
       (Vergleichsmiete, Kappungsgrenze) - gemessen (Drehbuch Modul 26): die
       Summenzeile zeigte „Soll 2.265 €/Monat" gleich Ist, das Wohnungsfenster
       die gerechnete Mieterhoehung. Jetzt dieselbe Summe wie DpPotenzial
       (Soll ueber Ist, sonst Ist; Leerstand bleibt leer). Die eigene Angabe
       bleibt als sollEigen/hatSollEigen fuer die Felder me_soll/me_pct. */
    s.sollEigen = s.soll; s.hatSollEigen = s.hatSoll;
    try {
      var P = window.DpPotenzial && typeof window.DpPotenzial.modell === 'function' ? window.DpPotenzial.modell({ einheiten: list }) : null;
      if (P && P.art === 'mfh' && Array.isArray(P.wohnungen) && P.wohnungen.length) {
        /* v3750 · genau die Stufe Mieterhöhung (§ 558 plus vertragliche Erhöhung, ohne Umlage § 559 geplanter
           Maßnahmen, Leerstand bleibt leer) - dieselbe Zahl wie Zielbild-Karte, Pilot-Analyse und PDF. Bis hier
           stand die Umlage § 559 mit drin, und „Ist gegen Soll" wich von der Pilot-Analyse ab. */
        var _mh = P.stufen && P.stufen.mieterhoehung;
        s.soll = _mh ? _mh.miete_m : (P.stufen && P.stufen.bestand ? P.stufen.bestand.miete_m : s.ist);
        s.hatSoll = s.hatSollEigen || !!_mh;
        s.sollQuelle = 'DpPotenzial';
      }
    } catch (x) {}
    return s;
  }


  /* ── v1629 · Die Bruecke zum Objekt-Tab ────────────────────────────
     Siehe Kopf dieser Datei: dieselben acht Gewerke, zwei Skalen, und
     bis hierher kannten sich die beiden Seiten nicht. */
  var STUFE_ZU_OBJEKT = { '0': 'Keine/Nie', h: '10 - 20 Jahre', v: '< 5 Jahre' };

  /** Wie viele Punkte gibt ein Wert aus dem OBJEKT-TAB?
   *  Wortgleich zu rnd-wizard.js (Z. 890) - wer das hier aendert, muss
   *  es dort auch aendern, sonst rechnen zwei Stellen verschieden. */
  function punkteObjekt(id, wert) {
    var m = maxPunkte(id), z = String(wert || 'Keine/Nie');
    if (z.indexOf('< 5') >= 0 || z.indexOf('Kernsanierung') >= 0) return m;
    if (z.indexOf('5 - 10') >= 0 || z.indexOf('5-10') >= 0) return Math.round(m * 0.7);
    if (z.indexOf('10 - 20') >= 0 || z.indexOf('10-20') >= 0) return Math.round(m * 0.4);
    return 0;
  }

  /** Die Stufe des Modals, die denselben Punktwert traegt. */
  function objektZuStufe(id, wert) {
    var p = punkteObjekt(id, wert);
    if (p <= 0) return '0';
    return p >= maxPunkte(id) ? 'v' : 'h';
  }

  /** Was im Objekt-Tab steht, beim Oeffnen uebernehmen - sonst fragt das
   *  Modal noch einmal, was der Nutzer laengst gesagt hat. */
  var _objektVorher = {};
  /* v5260f3 · Marcel 30.11.2026 (T1, Musterpark 21): „Die Modernisierungen aus dem Exposé (4 Punkte) kamen nicht
     in den Schritt Gebäude, dort stand 0 von 20". Die Exposé-Ableitung liegt im versteckten Feld mod_ableitung
     (modernisierung-ui.js), die acht Felder mod_* bleiben dabei leer. Belegte Gewerke (Quelle Exposé-Text oder
     Bilder, nie „angenommen") belegen jetzt die Stufe vor: ab drei Vierteln der Höchstpunkte „erneuert“, über
     null „teilweise“. Bleibt die Stufe unverändert, geht sie beim Übernehmen NICHT als grobe Stufe in die Felder
     zurück, die Ableitung bleibt dort die Grundlage. */
  var _ausExpose = {};
  function exposeAbleitung() {
    try { var f = el('mod_ableitung'), r = f && f.value ? JSON.parse(f.value) : null; return r && r.gewerke ? r : null; } catch (x) { return null; }
  }
  function ausObjektVorbelegen() {
    _objektVorher = {};
    _ausExpose = {};
    var abl = exposeAbleitung();
    GEB_IDS.concat(WE_IDS).forEach(function (id) {
      var f = el('mod_' + id);
      var w = f ? String(f.value || '') : '';
      _objektVorher[id] = w;
      /* Nur vorbelegen, wo das Modal noch nichts weiss - eine im Modal
         getroffene Angabe ist die juengere und gilt. */
      if (w && !_geb[id]) _geb[id] = objektZuStufe(id, w);
      else if (!w && !_geb[id] && abl) {
        var g = abl.gewerke[id], p = g ? Number(g.punkte) : NaN;
        if (g && (g.quelle === 'text' || g.quelle === 'bild') && isFinite(p)) {
          _geb[id] = p >= maxPunkte(id) * 0.75 ? 'v' : (p > 0 ? 'h' : '0');
          _ausExpose[id] = _geb[id];
        }
      }
    });
  }

  /** Und zurueck: die vier Gebaeude-Gewerke in den Objekt-Tab, damit das
   *  RND-Gutachten die Herleitung hat und nicht nur die Summe.
   *  Angefasst wird nur, was sich in den PUNKTEN unterscheidet - sonst
   *  wuerde "5 - 10 Jahre" still zu "10 - 20 Jahre" vergroebert. */
  function inObjektZurueck() {
    var geaendert = [];
    GEB_IDS.forEach(function (id) {
      var stufe = _geb[id] || '';
      if (!stufe) return;
      if (_ausExpose[id] && _ausExpose[id] === stufe) return;   /* v5260f3 · unverändert aus dem Exposé: die Ableitung bleibt */
      var f = el('mod_' + id);
      if (!f) return;
      var alt = _objektVorher[id] || '';
      if (punkteObjekt(id, alt) === punkteVon(id, stufe)) return;   /* gleich viel wert */
      var neu = STUFE_ZU_OBJEKT[stufe];
      if (!neu) return;
      f.value = neu;
      try { f.dispatchEvent(new Event('change', { bubbles: true })); } catch (x) {}
      geaendert.push(labelVon(id).replace(/^(Modernisierung|Verbesserung) /, ''));
    });
    return geaendert;
  }

  /* ── Einstieg unter der Wohnflaeche ─────────────────────────────── */
  function knopf() {
    var art = (el('objart') && el('objart').value) || '';
    var wfl = el('wfl'); var f = wfl && wfl.closest ? wfl.closest('.f') : null;
    var k = el('mfh-einstieg');
    if (!f) return;
    if (!k) {
      k = document.createElement('div'); k.id = 'mfh-einstieg'; k.style.cssText = 'margin-top:6px';
      f.appendChild(k);
    }
    objektfelderNachArt(art);
    if (!artErlaubt(art)) { k.innerHTML = ''; k.style.display = 'none'; return; }   /* D3 */
    var d = daten(), n = d.einheiten.length;
    k.style.display = '';
    /* v3236 · Marcel 09.11.2026: „Dann haben wir einmal Einheiten bearbeiten und Einheiten
       erfassen, das können wir … zusammenlegen und den Button umbenennen." Bis hier standen
       ZWEI Knöpfe für denselben Dialog: dieser („▸ Einheiten erfassen (n erfasst)") und
       „Einheiten bearbeiten" im Erklärkasten (mfh-felder.js #mff-oeffnen). Es bleibt dieser
       eine, die Beschriftung folgt dem Bestand. In Einsteiger ausgeblendet (detailgrad.js). */
    k.innerHTML = '<button type="button" class="btn btn-outline btn-sm" id="mfh-oeffnen">'
      + (n ? 'Einheiten bearbeiten (' + n + ')' : 'Einheiten erfassen') + '</button>'
      + (n ? '<div class="cf-hint" style="margin-top:4px">Fläche, Einheiten und Ist-Kaltmiete aus ' + n + ' Einheiten übernommen.</div>' : '');
    el('mfh-oeffnen').onclick = function () { oeffnen(0); };
  }

  /* ══ v1738 · WAS BEI EINEM MEHRFAMILIENHAUS KEINEN SINN ERGIBT ══
     Marcel am 01.10.2026: „dass wir vielleicht auch Sachen einfach
     ausblenden bei Mehrfamilienhäusern, die dann keinen Sinn machen bei
     dem Tab Objekt" und „die Zimmer zusammenzählen und direkt eintragen …
     das könnte eine Automatik sein".

     ZWEI FELDER VERHALTEN SICH BEI EINHEITEN ANDERS:

     · Miteigentumsanteil — er beschreibt den Bruchteil, mit dem eine
       Eigentumswohnung am gemeinschaftlichen Eigentum hängt (§ 1 Abs. 2
       WEG). Wer das GANZE Haus kauft, hält 100 %, und 100 % einzutragen
       ist keine Angabe, sondern eine Pflichtübung. Das Feld wird
       ausgeblendet und auf 100 gesetzt, damit nachgelagerte Rechnungen
       (Bodenwertanteil) weiter aufgehen.

     · Zimmer — bei einer Wohnung ist das eine Eingabe, bei einem Haus mit
       zwölf Einheiten die SUMME aus zwölf Zeilen. Sie von Hand zu pflegen
       heißt, sie bei jeder Änderung zu vergessen.

     > Ein Feld, dessen Wert sich aus anderen Feldern ergibt, ist keine
     > Eingabe. Es als Eingabe stehen zu lassen lädt dazu ein, es falsch
     > zu füllen — und niemand merkt es, weil beides plausibel aussieht.

     Deshalb wird es schreibgeschützt, trägt den Hinweis, woher die Zahl
     kommt, und `uebernehmen()` schreibt sie mit. */
  function feldBox(id) {
    var e = el(id);
    return e ? (e.closest ? e.closest('.f') : null) : null;
  }
  function objektfelderNachArt(art) {
    art = art || ((el('objart') && el('objart').value) || '');
    var mitEinheiten = artAktiv(art);   /* D3 · optionale Arten erst mit erfassten Einheiten */
    /* D3 · den Miteigentumsanteil fasst nur die feste Liste an: eine Doppelhaushälfte kann geteiltes Eigentum
       nach WEG sein (MEA 50 %), der wird hier nie still auf 100 gesetzt. */
    var meaAnfassen = !!ARTEN_MIT_EINHEITEN[art];

    var meaBox = feldBox('mea'), mea = el('mea');
    if (meaBox && meaAnfassen) meaBox.style.display = mitEinheiten ? 'none' : '';
    /* D4 · nach einem Wechsel ZFH → DHH blieb die Box durch die Zeile oben versteckt: die eigene Sperre aufheben, die
       Sichtbarkeit je Objektart regelt objektart-felder.js */
    if (meaBox && !meaAnfassen && meaBox.style.display === 'none') meaBox.style.display = '';
    if (mea && meaAnfassen && mitEinheiten && String(mea.value).trim() !== '100') {
      mea.value = '100';
      try { mea.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {}
    }

    var zi = el('zimmer');
    if (zi) {
      zi.readOnly = mitEinheiten;
      zi.title = mitEinheiten ? 'Summe aus den erfassten Einheiten, im Einheiten-Dialog pflegen' : '';
      var box = feldBox('zimmer');
      if (box) {
        var h = box.querySelector('.dp-zimmer-auto');
        if (mitEinheiten && !h) {
          h = document.createElement('div');
          h.className = 'cf-hint dp-zimmer-auto';
          h.style.marginTop = '4px';
          h.textContent = 'Summe aus den erfassten Einheiten.';
          box.appendChild(h);
        } else if (!mitEinheiten && h) { h.remove(); }
      }
    }
  }

  /* ── Modal mit vier Schritten ───────────────────────────────────── */
  var _arbeit = [], _geb = {}, _schritt = 0, _weg = false, _auftK = null, _hausM = [];   /* v2966: _hausM Massnahmen am ganzen Haus (N80) */   /* v2430: _auftK Kosten der Aufteilung */

  function selHtml(attrs, wert, opts) {
    return '<select class="mfh-in mfh-sel" ' + attrs + '>'
      + opts.map(function (o) { return '<option value="' + o[0] + '"' + (String(wert || '') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>';
  }

  /* ══ v3252 · DAS FENSTER IM DEALPILOT-STIL, KÜRZER ZU LESEN ══════════
     Marcel am 09.11.2026: „mehr im DealPilot-Stil ausrichten und auch etwas
     kompakter, und man weiß nicht genau, worauf es hingeht — vielleicht eher
     ‚gemeinsam vom Haus geerbt' als Tabelle und dann zum Ausfüllen … mit
     Karten arbeiten, überschaubarer, weniger zu lesen, aber gleicher Inhalt."
     Jeder Reiter beginnt mit EINEM Satz; der bisherige Langtext steht
     unverändert hinter „Mehr". Der Inhalt sitzt in weißen Karten (Kopf in
     Mono-Versalien mit Goldlinie). Feld-IDs, data-Attribute und die Klassen,
     an denen Speichern, Potenzial und das Messe-Drehbuch hängen (#mfh-body,
     .mfh-tab, [data-det], .mfh-det, #mfh-weg, #mfh-geb-p, #mfh-haus-mass …),
     bleiben — Klassen sind nur ERGÄNZT. */
  function intro(kurz, mehr) {
    return '<div class="mfh-intro"><span class="mfh-intro-satz">' + kurz + '</span>'
      + (mehr ? '<button type="button" class="mfh-mehr-k" aria-expanded="false">Mehr</button><div class="mfh-mehr-text" hidden>' + mehr + '</div>' : '') + '</div>';
  }
  function blatt(titel, inhalt, zusatz, cls) {
    return '<section class="mfh-blatt' + (cls ? ' ' + cls : '') + '"><div class="mfh-blatt-k"><span>' + titel + '</span>' + (zusatz ? '<span class="mfh-blatt-z">' + zusatz + '</span>' : '') + '</div>' + inhalt + '</section>';
  }
  function stufeText(v) { var s = STUFEN.filter(function (x) { return x[0] === String(v || '0'); })[0]; return s ? s[1] : STUFEN[0][1]; }
  function gewerkKurz(id) { return labelVon(id).replace(/^(Modernisierung|Verbesserung) (der |des )?/, '').replace(/ \(.*/, '').replace(/ inkl\..*/, ''); }

  /* Schritt 1 — Gebaeude */
  function schritt1() {
    function zeile(id, fuerWohnung) {
      /* v3066 · Marcel 02.11.2026: „unter Gebäude steht teilweise zehnmal der gleiche Satz". Der Satz
         steht jetzt EINMAL in der Abschnittsüberschrift; die Zeile trägt nur noch ihr Gewerk. */
      void fuerWohnung;
      return '<tr><td class="mfh-gw" title="Anlage 2: maximal ' + maxPunkte(id) + ' von 20 Punkten">' + esc(labelVon(id)) + '</td>'
        + '<td class="mfh-gw-sel">' + selHtml('data-geb="' + id + '"', _geb[id], STUFEN) + '</td>'
        + '<td class="mfh-gw-max" title="Anlage 2: maximal ' + maxPunkte(id) + ' von 20 Punkten">max. ' + maxPunkte(id) + '</td></tr>';
    }
    var _vor = GEB_IDS.concat(WE_IDS).filter(function (id) { return _objektVorher[id]; }).length;
    var bj = (el('baujahr') && el('baujahr').value) || '—';
    /* v3252 · oben drei Zahlen statt eines Satzes; die Gewerke als zwei Karten:
       links, was JEDE Einheit erbt (eine Wohnung kann es nicht abweichend haben),
       rechts die Vorgabe, von der eine Wohnung in Schritt 3 abweichen darf. */
    return intro('Was für das ganze Haus gilt. Jede Einheit erbt es, abweichen kann eine Wohnung nur bei Fenstern, Bädern, Innenausbau und Grundriss (Schritt 3).',
        'Die Kriterien sind die der Anlage 2 ImmoWertV, dieselben wie im Restnutzungsdauer-Assistenten. Dach, Außenwand, Leitungen und Heizung kann eine einzelne Wohnung nicht abweichend haben. '
        + 'Aus den Punkten entstehen Modernisierungsgrad und Restnutzungsdauer des Hauses (Schritt 4).')
      + (_vor ? '<div class="mfh-notiz"><b>' + _vor + ' Angaben' + (_vor === 1 ? ' stammt' : ' stammen') + ' aus dem Tab Objekt</b> und sind unten schon gesetzt. Was du hier änderst, geht zurück dorthin.</div>' : '')
      + (function () {   /* v5260f3 · aus dem Exposé vorbelegt */
          var ids = GEB_IDS.concat(WE_IDS).filter(function (id) { return _ausExpose[id]; });
          return ids.length ? '<div class="mfh-notiz" id="mfh-aus-expose"><b>Aus dem Exposé vorbelegt:</b> ' + esc(ids.map(labelVon).join(', ')) + '. Bitte prüfen. Was du hier änderst, gilt.</div>' : '';
        })()
      + '<div class="mfh-fakten">'
        + '<div><span>Baujahr</span><b>' + esc(bj) + '</b></div>'
        + '<div><span>Gesamtnutzungsdauer</span><b>' + gnd() + ' Jahre</b></div>'
        + '<div><span>Gebäudepunkte</span><b><b id="mfh-geb-p">—</b> von 20</b></div>'
      + '</div>'
      + '<div class="mfh-raster2">'
      + blatt('Vom Haus, gilt für alle Einheiten', '<table class="mfh-gw-tab"><tbody>' + GEB_IDS.map(function (id) { return zeile(id, false); }).join('') + '</tbody></table>', 'geerbt', 'mfh-blatt-haus')
      + blatt('Vorgabe je Wohnung', '<table class="mfh-gw-tab"><tbody>' + WE_IDS.map(function (id) { return zeile(id, true); }).join('') + '</tbody></table>', 'in Schritt 3 je Einheit änderbar')
      + '</div>'
      /* v2966 · N80 (Marcel 26.10.2026): Massnahmen am GANZEN Haus fuer das Zielbild. Der Zustand oben
         ist heute, die Massnahme hier das Ziel. Kosten nach Wohnflaeche auf die Wohnungen, Punkte fuer jede
         Wohnung (je Gewerk hoechstens einmal, auch neben der Elektrik einer Wohnung). */
      + blatt('Zielbild am ganzen Haus',
          /* v2541 · Jahr, in dem das Zielbild erreicht ist - dasselbe Feld wie im Reiter Objekt (zb_fertig_jahr) */
          '<div class="mfh-feldzeile"><label for="mfh-zbjahr">Zielbild fertig (Jahr)</label>'
          + '<input class="mfh-in mfh-md mfh-in-gross" id="mfh-zbjahr" inputmode="numeric" maxlength="4" style="width:96px" value="' + esc((el('zb_fertig_jahr') && el('zb_fertig_jahr').value) || '') + '" placeholder="z. B. 2028">'
          + '<span class="mfh-leise">für Pilot-Analyse und PDF · leer = offen</span></div>'
          /* v3361 · Zielbild-Fassungen: abgelegt wird in der Karte im Reiter Miete (v3710; gespeicherter Stand, nicht der Arbeitsstand hier) */
          + (window.DpZielbildFassungen ? '<p class="mfh-leise" style="margin:2px 0 8px">Ein neues Zielbild legst du im Reiter Miete in der Karte <b>Mieterhöhung und Zielbild</b> an. Das bisherige bleibt dann als Fassung lesbar.</p>' : '')
          + '<div class="mfh-haus-mass">'
          + intro('Maßnahmen für das ganze Haus (Dach, Fassade, Fenster, Heizung, Leitungen) mit Kosten.',
              'Die Kosten werden nach Wohnfläche auf die Wohnungen verteilt, die Modernisierungspunkte gelten für jede Wohnung. Was eine einzelne Wohnung bekommt (z. B. ihr Bad), steht unter Einheiten › Details.')
          + '<div id="mfh-haus-mass"></div><div class="cf-hint" id="mfh-haus-sum" style="margin-top:6px"></div></div>',
          'kann, nicht muss');
  }

  /* Schritt 2 — Einheitenliste */
  function zeileHtml(e, i) {
    /* v1627 · Vier Breitenstufen statt acht Einzelwerten - und KEINE
       Gestaltung am Element. Rahmen, Polster, Schrift und Fokus kommen
       aus dem Stilblock, genau wie bei .set-modal-v2. */
    function stufe(w) { return w <= 46 ? 'xs' : (w <= 62 ? 'sm' : (w <= 90 ? 'md' : 'lg')); }
    function inp(k, w, ph, typ) {
      return '<input class="mfh-in mfh-' + stufe(w) + '" data-i="' + i + '" data-k="' + k
        + '" value="' + esc(e[k] || '') + '" placeholder="' + (ph || '')
        + '" inputmode="' + (typ || 'text') + '">';
    }
    function sel(k, opts) { return selHtml('data-i="' + i + '" data-k="' + k + '"', e[k], opts); }
    /* v2430 · Marcel 19.10.2026: „Anlegen geht schnell, planen passiert in der
       Wohnung." Die Liste fuehrt nur noch Nr, Lage, Flaeche, Zimmer, Ist-Miete
       und Status. Art, Zustand, Soll-Miete, Zielbild und Massnahmen stehen im
       Wohnungsfenster (\u2026). Die Daten bleiben dieselben Felder. */
    var _plan = (zahl(e.soll) > 0 || zahl(e.ziel_qm) > 0 || (Array.isArray(e.massnahmen) && e.massnahmen.length) || String(e.massnahme || '').trim());
    /* v3252 · Marcel 09.11.2026: „hinten ‚Details' und ‚Plan' — das fluchtet nicht zusammen mit
       ‚Duplizieren' und ‚Löschen'". Die vier Aktionen stehen jetzt in EINER bündigen Reihe gleicher
       Höhe (.mfh-akt-reihe): Details fester Breite (mit oder ohne „Plan"-Marke), dann Duplizieren
       und Löschen als gleich große Quadrate. data-det/-dup/-del und .mfh-det/.mit-plan bleiben.
       data-l trägt die Spaltenbeschriftung für die Kartenansicht am Handy. */
    var _abwE = abwVon(e);   /* v5260f3 */
    return '<tr' + (_abwE ? ' class="mfh-abw-zeile" title="Die neue Mieterliste weicht ab, siehe oben"' : '') + '>' +
      '<td data-l="Nr.">' + inp('nr', 44, String(i + 1)) + (e.art === 'gewerbe' ? '<div class="mfh-tag">Gewerbe</div>' : '') + '</td>' +
      '<td data-l="Lage">' + inp('lage', 86, 'EG links') + '</td>' +
      '<td data-l="m²">' + inp('wfl', 60, 'm²', 'decimal') + '</td>' +
      '<td data-l="Zi.">' + inp('zimmer', 44, '', 'decimal') + '</td>' +
      '<td data-l="Ist €/Mon">' + inp('ist', 72, '€/Mon', 'decimal') + '</td>' +
      '<td data-l="Status">' + sel('status', [['vermietet', 'vermietet'], ['leer', 'leer']]) + '</td>' +
      '<td class="mfh-akt-zelle"><div class="mfh-akt-reihe">' +
      '<button type="button" data-det="' + i + '" class="mfh-det mfh-akt' + (_plan ? ' mit-plan' : '') + '" title="Mietvertrag, Soll-Miete, Zielbild und Ertragswert dieser Wohnung' + (_plan ? ' — ein Plan (Soll-Miete, Zielbild oder Maßnahme) ist erfasst' : '') + '">Details' + (_plan ? '<span class="mfh-plan-marke">&nbsp;· Plan</span>' : '') + '</button>' +
      '<button type="button" data-dup="' + i + '" class="mfh-akt mfh-akt-q" title="Zeile duplizieren" aria-label="Zeile duplizieren">⧉</button>' +
      '<button type="button" data-del="' + i + '" class="mfh-akt mfh-akt-q mfh-akt-del" title="Zeile löschen" aria-label="Zeile löschen">✕</button></div></td>' +
      '</tr>';
  }
  /* ══ v2021 · DAS WOHNUNGSFENSTER ════════════════════════════════

     Marcel: „wenn wir auf die Wohnung klicken, dass da drin dann
     wieder ein Modal aufgeht, wo wir dann alle Angaben machen
     können … auch mit Bildern nochmal zusätzlich."

     Die Tabellenzeile bleibt der Ueberblick. Alles, was eine
     einzelne Wohnung ausmacht, steht hier - und wird im selben
     Einheiten-Objekt gespeichert, das es schon gibt. */

  /* Die Vertragsformen des deutschen Mietrechts, mit Fundstelle.
     Staffel und Index tragen ihre naechste Erhoehung SCHON im
     Vertrag - sie sind kein Potenzial, sondern ein Termin. Wer
     beides gleich behandelt, rechnet dieselbe Steigerung zweimal. */
  var MIETVERTRAG_ARTEN = [
    ['', '– keine Angabe –'],
    ['unbefristet', 'Unbefristet (Regelfall)'],
    ['staffel', 'Staffelmiete (\u00a7 557a BGB)'],
    ['index', 'Indexmiete (\u00a7 557b BGB)'],
    ['zeitmiete', 'Zeitmietvertrag, befristet (\u00a7 575 BGB)'],
    ['kuendigungsverzicht', 'Mit K\u00fcndigungsverzicht'],
    ['gewerbe', 'Gewerbemietvertrag'],
    ['moebliert_kurz', 'M\u00f6bliert / Kurzzeit (\u00a7 549 Abs. 2 BGB)'],
    ['werkswohnung', 'Werks-/Dienstwohnung (\u00a7 576 BGB)'],
    ['sozial', 'Preisgebunden / Sozialwohnung'],
    ['unter', 'Untermietvertrag']
  ];
  var WOHNUNG_FOTOS_MAX = 6;

  /* v2210 · Gewerbe im Ertragswert. Anlage 3 ImmoWertV setzt die
     Instandhaltung gewerblicher Flaechen als Anteil der Wohn-Instandhaltung
     je m2 Nutzflaeche an: Buero/Praxen/Geschaefte 100 %, SB-Maerkte 50 %,
     Lager/Logistik 30 %. Ohne Nutzungsart rechnet der Marktbericht keine
     Gewerbe-Instandhaltung (und sagt es). */
  var GEWERBE_NUTZUNG = [
    ['', '– Nutzung –'],
    ['buero_praxis_laden', 'Büro / Praxis / Laden'],
    ['sb_markt', 'SB-Markt'],
    ['lager_logistik', 'Lager / Logistik']
  ];

  function wSchliessen() { var a = el("mfh-we-ov"); if (a && a.parentNode) a.parentNode.removeChild(a); }

  /* v3160 · MIETVERTRAEGE MIT HISTORIE (Schnittstellen-Pruefung 03.11.2026: je Einheit nur der aktuelle Vertrag).
     Ein neuer Vertrag legt den bisherigen in e.mv_historie ab (neuester zuerst, hoechstens 20) statt ihn zu
     loeschen. Abgelegt werden Vertragsdaten und Miete zu diesem Zeitpunkt; die Ist-Miete bleibt an der Einheit. */
  var MV_FELDER = ['mv_art', 'mv_beginn', 'mv_mieter', 'mv_kaution', 'mv_letzte_erhoehung', 'mv_letzte_erhoehung_betrag', 'mv_naechste_anpassung',
    'mv_befristet_bis', 'mv_kuendigungsverzicht_bis', 'mv_abw_jahre', 'mv_erhoehung_art', 'mv_erhoehung_wert', 'mv_rhythmus_jahre', 'mv_stufen_offen',
    'mv_in_mietentwicklung', 'mv_notiz', 'nk_vorauszahlung', 'stellplatz_miete', 'mv_index_basis', 'mv_index_aktuell', 'mv_index_aktuell_monat'];   /* v6310 */
  function vertragAblegen(e, grund, ohneLeeren) {
    if (!e) return false;
    var alt = {}; var hat = false;
    MV_FELDER.forEach(function (k) { if (e[k] !== undefined && e[k] !== '' && e[k] !== null && e[k] !== false) { alt[k] = e[k]; if (/^mv_(art|beginn|mieter|kaution)$/.test(k)) hat = true; } });
    if (!hat) return false;
    alt.kaltmiete = e.ist != null && e.ist !== '' ? e.ist : null;
    alt.abgelegt_am = new Date().toISOString().slice(0, 10);
    alt.grund = grund || null;
    e.mv_historie = [alt].concat(Array.isArray(e.mv_historie) ? e.mv_historie : []).slice(0, 20);
    if (!ohneLeeren) MV_FELDER.forEach(function (k) { if (k in e) e[k] = (k === 'mv_in_mietentwicklung' ? false : ''); });
    return true;
  }
  function historieHtml(e) {
    var h = Array.isArray(e.mv_historie) ? e.mv_historie : [];
    var dat = function (v) { return /^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v.split('-').reverse().join('.') : (v || '–'); };
    return '<div class="mfh-we-hint" style="margin-top:8px"><button type="button" class="btn btn-outline btn-sm" id="mfh-we-ablegen" title="Den bisherigen Vertrag als früheren Vertrag ablegen und die Felder für den neuen leeren">Neuer Mietvertrag, bisherigen ablegen</button>'
      + (h.length ? '<div style="margin-top:8px"><b>Frühere Verträge (' + h.length + '):</b><br>' + h.map(function (v) {
          return esc((v.mv_mieter ? v.mv_mieter + ' · ' : '') + (v.mv_art || 'Vertrag') + ' ab ' + dat(v.mv_beginn) + (v.kaltmiete ? ' · ' + v.kaltmiete + ' €/Monat' : '') + ' · abgelegt ' + dat(v.abgelegt_am) + (v.grund ? ' (' + v.grund + ')' : ''));
        }).join('<br>') + '</div>' : '') + '</div>';
  }

  function wohnungOeffnen(i) {
    var e = _arbeit[i]; if (!e) return;
    wSchliessen();
    var P = window.DpPotenzial || null;
    /* v2430 · alte Felder massnahme/kosten werden zur Liste (migrationsfrei) */
    var _ml = P ? P.massnahmenVon(e).map(function (m) { var c = Object.assign({}, m); delete c.alt; return c; }) : [];
    e.massnahmen = _ml;
    function f(k, label, ph, typ, breit, extra) {
      return '<label class="mfh-we-f' + (breit ? ' mfh-we-breit' : '') + '"><span>' + esc(label) + '</span>'
        + '<input data-wk="' + k + '" value="' + esc(e[k] == null ? '' : e[k]) + '" placeholder="' + esc(ph || '')
        + '" inputmode="' + (typ || 'text') + '"' + (extra || '') + '></label>';
    }
    function s(k, label, opts) {
      return '<label class="mfh-we-f"><span>' + esc(label) + '</span>'
        + selHtml('data-wk="' + k + '"', e[k], opts) + '</label>';
    }
    function d(k, label, typ) {
      return '<label class="mfh-we-f"><span>' + esc(label) + '</span>'
        + '<input type="' + (typ || 'date') + '" data-wk="' + k + '" value="' + esc(e[k] || '') + '"></label>';
    }
    function blk(cls, titel, inhalt) { return '<section class="mfh-we-blk ' + cls + '"><div class="mfh-we-blk-t">' + titel + '</div>' + inhalt + '</section>'; }
    var titel = (e.lage || e.nr || (i + 1));
    var ov = document.createElement("div"); ov.id = "mfh-we-ov";
    ov.setAttribute('data-i', String(i));   /* v3950 · welche Einheit offen ist (js/vivi-felder.js sperrt verknuepfte Felder dieser Einheit) */
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(42,39,39,.60);z-index:99999;display:flex;align-items:center;justify-content:center;padding:14px';
    var _wort = e.art === 'gewerbe' ? 'Einheit' : 'Wohnung';   /* v2824 · eine Gewerbeeinheit ist keine Wohnung */
    ov.innerHTML = '<div class="mfh-we-karte" role="dialog" aria-modal="true" aria-label="' + _wort + ' ' + esc(String(titel)) + '">' +
      '<div class="mfh-we-kopf"><div><b>' + _wort + ' ' + esc(String(e.nr || (i + 1))) + (e.lage ? ' · ' + esc(e.lage) : '') + '</b>'
        + '<span class="mfh-we-unter" id="mfh-we-unter"></span></div>'
        + '<button type="button" id="mfh-we-zu" aria-label="Schließen">✕</button></div>' +
      '<div class="mfh-we-leib">' +
        /* v3265 · Kennzahlen der Wohnung als kleine Kacheln oben: Fläche · Ist · Mieterhöhung · Zielbild · Wert */
        '<div class="mfh-we-fakten" id="mfh-we-fakten"></div>' +
        blk('stamm', 'Stammdaten', '<div class="mfh-we-raster">' +
          f('nr', 'Nummer', String(i + 1)) +
          f('lage', 'Lage im Haus', 'EG links') +
          s('art', 'Art', [['wohnen', 'Wohnen'], ['gewerbe', 'Gewerbe']]) +
          f('wfl', 'Wohnfläche (m²)', '', 'decimal') +
          f('zimmer', 'Zimmer', '', 'decimal') +
          f('etage', 'Etage', 'z. B. 2. OG') +
          f('balkon_qm', 'Balkon/Terrasse (m²)', '', 'decimal') +
          f('keller', 'Keller / Abstellraum', 'z. B. Kellerabteil 4') +
          f('stellplatz', 'Stellplatz / Garage', 'z. B. TG-Platz 7') +
          s('zustand', 'Gesamtzustand', ZUSTAND) +
          (_weg ? f('mea_anteil', 'Miteigentumsanteil (z. B. 125 von 1000)', 'optional', 'decimal') : '') +
        '</div>' +
        /* v3193 · Marcel 05.11.2026: die Portfoliostrategie fand keine Ausstattungsmerkmale je Wohnung - „zum Aufklappen
           … dass wir das mit angeben können. Ansonsten können wir das irgendwie ableiten." Leer = in der Schnittstelle aus
           dem Gebäude abgeleitet (backend services/ausstattung.js) und so gekennzeichnet. */
        '<details class="mfh-we-ausst"' + ((e.aus_kueche || e.aus_bad || e.aus_boden) ? ' open' : '') + '><summary class="mfh-we-sum">Ausstattung der Wohnung</summary>' +   /* v3196 · Messkabine 390 px: Schalter war 16 px hoch - jetzt rund 38 px treffbar */
          '<div class="mfh-we-raster">' +
            s('aus_kueche', 'Küche', [['', '— (aus dem Gebäude ableiten)'], ['keine', 'keine Einbauküche'], ['ebk_einfach', 'Einbauküche einfach'], ['ebk_hochwertig', 'Einbauküche hochwertig']]) +
            s('aus_bad', 'Bad', [['', '— (aus dem Gebäude ableiten)'], ['einfach', 'einfach / älter'], ['standard', 'Standard'], ['modern', 'modernisiert / gehoben']]) +
            f('aus_bad_jahr', 'Bad modernisiert (Jahr)', 'z. B. 2018', 'numeric') +
            s('aus_boden', 'Bodenbelag', [['', '— (aus dem Gebäude ableiten)'], ['pvc_teppich', 'PVC / Teppich'], ['laminat', 'Laminat / Vinyl'], ['fliesen', 'Fliesen'], ['parkett', 'Parkett / Dielen']]) +
            s('aus_fbh', 'Fußbodenheizung', [['', '—'], ['ja', 'ja'], ['nein', 'nein']]) +
            s('aus_barrierearm', 'Barrierearm', [['', '—'], ['ja', 'ja'], ['nein', 'nein']]) +
          '</div></details>' +
        /* v2210 · erscheint nur, wenn die Einheit Gewerbe ist */
        '<div id="mfh-we-gew-box"><h4>Gewerbe</h4>' +
          '<p class="mfh-we-hint">Die Fläche gilt hier als <b>Nutzfläche</b>. Für den Ertragswert zählt die <b>marktübliche</b> Miete (§ 31 Abs. 2 ImmoWertV). ' +
          'Fehlt sie, setzt der Marktbericht die Ist-Miete an und kennzeichnet das Ergebnis als indikativ.</p>' +
          '<div class="mfh-we-raster">' +
            s('nutzung_gew', 'Nutzungsart', GEWERBE_NUTZUNG) +
            f('markt_qm', 'Marktübliche Miete (€/m² · Monat)', 'optional', 'decimal') +
          '</div></div>') +
        blk('ist', 'Mietvertrag · Ist',
          '<div class="mfh-we-raster">' +
            f('ist', 'Ist-Kaltmiete (€/Monat)', '', 'decimal') +
            s('status', 'Status', [['vermietet', 'vermietet'], ['leer', 'leer']]) +
            f('nk_vorauszahlung', 'NK-Vorauszahlung (€/Monat)', (window.DpNkVorauszahlung ? window.DpNkVorauszahlung.platzhalterEinheit(_arbeit, i) : ''), 'decimal') +   /* v3950 · leer gilt der Vorschlag aus den umlagefaehigen Kosten nach Wohnflaeche (js/nk-vorauszahlung.js) */
            f('stellplatz_miete', 'Stellplatzmiete (€/Monat)', '', 'decimal') +
            s('mv_art', 'Vertragsart', MIETVERTRAG_ARTEN) +
            d('mv_beginn', 'Mietbeginn') +
            d('mv_letzte_erhoehung', 'Letzte Erhöhung') +
            f('mv_letzte_erhoehung_betrag', 'Letzte Erhöhung um (€/Monat)', 'für die Kappungsgrenze', 'decimal') +
            d('mv_naechste_anpassung', 'Nächste Anpassung (Staffel/Index)') +
            f('mv_kaution', 'Kaution (€)', '', 'decimal') +
            d('mv_befristet_bis', 'Befristet bis') +
            d('mv_kuendigungsverzicht_bis', 'Kündigungsverzicht bis') +
            /* v2600 · E2 · Restlaufzeit einer Mietabweichung (Underrent: bis zur rechtlich moeglichen Anpassung) */
            f('mv_abw_jahre', 'Miete unter Markt, noch (Jahre)', 'nur bei Miete unter Markt', 'decimal') +
            f('mv_mieter', 'Mieter (Name, optional)', '') +
            f('mv_notiz', 'Notiz zum Vertrag', '', 'text', true) +
          '</div>' +
          historieHtml(e) +   /* v3160 */
          '<div id="mfh-we-erh-liste"></div>' +   /* v3362 · Mieterhöhungen als Liste (mieterhoehungen.js) */
          /* v2600 · E2/E3 · Hinweis zur Restlaufzeit und der waehlbare Leerstandsabzug (nur bei „leer") */
          '<p class="mfh-we-hint">Liegt die Ist-Miete außerhalb von ± 20 % um die marktübliche Miete, rechnet der Ertragswert mit der marktüblichen Miete; '
            + 'die Abweichung wird über die <b>Restlaufzeit</b> beziffert: bei Miete <i>über</i> dem Markt nur mit <b>Befristet bis</b> oder <b>Kündigungsverzicht bis</b>, '
            + 'bei Miete darunter auch mit „Miete unter Markt, noch". Ohne Angabe zeigt der Bericht Szenarien (3/5/10 Jahre).</p>' +
          '<div id="mfh-we-leer-box" style="display:none"><h4>Leerstand</h4>' +
            '<p class="mfh-we-hint">Standard: voll vermietet zur marktüblichen Miete. Wahlweise ziehen Mietausfall bis zur Vermietung und Herrichtung vom Ertragswert ab.</p>' +
            '<label class="mfh-we-haken"><input type="checkbox" data-wkb="leer_abzug"' + (e.leer_abzug ? ' checked' : '') + '>' +
              '<span>Mietausfall und Herrichtung <b>abziehen</b></span></label>' +
            '<div class="mfh-we-raster">' +
              f('leer_monate', 'Monate bis zur Vermietung', 'z. B. 4', 'decimal') +
              f('herrichtung_eur', 'Herrichtung (€)', 'z. B. 6.000', 'decimal') +
            '</div></div>' +
          '<p class="mfh-we-hint">Staffel- und Indexmiete tragen ihre nächste Erhöhung schon im Vertrag, sie sind ein <b>Termin</b>, kein Potenzial. ' +
            '<b>Kündigungsverzicht</b> heißt: <i>beide</i> Seiten verzichten bis zu diesem Datum auf die ordentliche Kündigung (bei Staffelmiete höchstens vier Jahre, § 557a Abs. 3 BGB).</p>' +
          /* v2023 - die Erhoehung wird konkret, nur bei Staffel und Index */
          '<div id="mfh-we-erh-box" style="display:none">' +
            '<h4>Geplante Erhöhungen</h4>' +
            '<div id="mfh-we-index-warn" class="mfh-we-warn" style="display:none">' +
              '<b>Indexmiete, die Höhe ist eine Annahme.</b> Der <i>Termin</i> steht im Vertrag, ' +
              'die Höhe ergibt sich erst aus dem Verbraucherpreisindex. Was du hier einträgst, ' +
              'rechnet DealPilot als <b>Annahme</b> fort und kennzeichnet sie auch in der Mietentwicklung.' +
            '</div>' +
            '<div id="mfh-we-index-tab"></div>' +   /* v3026 · mögliche Anpassung je Jahr aus dem VPI */
            '<div class="mfh-we-raster">' +
              s('mv_erhoehung_art', 'Erhöhung angeben als', [['', '–'], ['prozent', 'Prozent'], ['betrag', 'Euro je Monat']]) +
              f('mv_erhoehung_wert', 'Nächste Erhöhung (Höhe)', 'z. B. 3 oder 45', 'decimal') +
              f('mv_rhythmus_jahre', 'Rhythmus (alle … Jahre)', 'z. B. 2', 'decimal') +
              f('mv_stufen_offen', 'Noch offene Stufen', 'z. B. 3', 'decimal') +
            '</div>' +
            /* v6310 · Indexmiete: VPI der letzten Anpassung und aktueller VPI, wenn die amtliche Reihe fehlt (potenzial.js vpiMitEigenen) */
            '<div id="mfh-we-index-vpi" class="mfh-we-raster" style="display:none">' +
              f('mv_index_basis', 'VPI bei der letzten Anpassung (2020 = 100)', 'aus der amtlichen Reihe', 'decimal') +
              f('mv_index_aktuell', 'Aktueller VPI, falls nicht geladen', 'nur ohne amtliche Reihe', 'decimal') +
              f('mv_index_aktuell_monat', 'Monat des aktuellen VPI', 'MM/JJJJ') +
            '</div>' +
            '<label class="mfh-we-haken"><input type="checkbox" data-wkb="mv_in_mietentwicklung"' +
              (e.mv_in_mietentwicklung ? ' checked' : '') + '>' +
              '<span>Diese Staffel in die <b>Mietentwicklung</b> des Objekts einrechnen</span></label>' +
          '</div>') +
        /* v2430 · SOLL-MIETE (MIETER BLEIBT) — Marcel 19.10.2026: „normale
           Mieterhoehung", freiwillig. DealPilot rechnet vor (§ 558 bis zur
           Vergleichsmiete, Kappungsgrenze, 15 Monate; § 559 bei Massnahmen im
           bewohnten Zustand); eine eigene Angabe ueberschreibt. */
        /* v3066 · Marcel 02.11.2026: „Soll und Zielbild mit den Angaben … steht oben, darunter kommt dann
           erst die Eingabe … deutlich einfacher, optisch leichter nachvollziehbar, und was geht und wann zum
           Übernehmen." Oben die LEITER (heute → Mieterhöhung → Neuvermietung → nach Sanierung) mit je einem
           Knopf „übernehmen", der das Feld darunter setzt - derselbe Weg wie eine Eingabe von Hand. Die
           eigenen Angaben zur Mieterhöhung stehen zugeklappt darunter. */
        blk('soll', 'Miete, was geht und wann <span class="mfh-we-kann">kann, nicht muss</span>',
          '<div id="mfh-we-leiter" class="mfh-we-leiter"></div>' +
          '<details class="mfh-we-eigen"><summary>Eigene Angaben zur Mieterhöhung (Mieter bleibt)</summary>' +
          '<div class="mfh-we-raster">' +
            f('vgl_qm', 'Vergleichsmiete €/m² (Mietspiegel)', '', 'decimal') +
            f('soll', 'Soll-Miete (€/Monat, eigene Angabe)', '', 'decimal') +
            d('soll_ab', 'Wirksam ab (eigene Angabe)', 'month') +
          '</div><div class="mfh-we-ergebnis" id="mfh-we-soll"></div></details>') +
        /* v2430 · ZIELBILD — nach Umbau oder Neuvermietung. Massnahmen als
           Chips mit Kosten und Modernisierungspunkten (Anlage 2). */
        blk('ziel', 'Zielbild · Neuvermietung oder nach Sanierung <span class="mfh-we-kann">kann, nicht muss</span>',
          '<div id="mfh-we-mass"></div>' +
          '<div class="mfh-we-raster">' +
            f('ziel_qm', 'Zielmiete (€/m²)', 'z. B. 9,20', 'decimal') +
            f('ziel_wann', 'Wann', 'z. B. bei Mieterwechsel') +
            /* v3312 · über der Mietpreisbremse wird die Zielmiete auf Vergleichsmiete + 10 % begrenzt - außer mit Ausnahme */
            s('bremse_ausnahme', 'Ausnahme Mietpreisbremse', (P && P.BREMSE_AUSNAHME_FELD) || [['', 'keine']]) +
          '</div><div id="mfh-we-zielhin"></div><div class="mfh-we-ergebnis" id="mfh-we-ziel"></div>') +   /* v4290 · Meldung „gesetzt auf die Höchstmiete“ */
        /* v3265 · Marcel 09.11.2026: aufgeteilt → je Wohnung das Vergleichswertverfahren, der Ertragswert
           nur noch stützend. Oben (#mfh-we-vw) das führende Verfahren, darunter unverändert der Ertragswert
           (#mfh-we-ew - Drehbuch Modul 26 liest dort Kacheln und Zins). Ohne Aufteilung bleibt nur der
           Ertragswert, wie bisher. */
        blk('ew', (_weg ? 'Wert dieser Wohnung · Vergleichswert führend' : 'Ertragswert dieser Wohnung'),
          '<div id="mfh-we-vw"></div>'
            + '<div class="mfh-we-unterkopf" id="mfh-we-ew-kopf"' + (_weg ? '' : ' hidden') + '>Ertragswert <span id="mfh-we-ew-rolle">stützend</span></div>'
            + '<div class="mfh-we-schalter" role="group" aria-label="Bewertungsart">'
            + '<button type="button" data-ewart="etw">als Eigentumswohnung</button><button type="button" data-ewart="haus">Anteil am Haus</button></div>'
            + '<div id="mfh-we-ew"></div>') +
        blk('bild', 'Bilder <span class="mfh-we-kann mfh-we-kann-leise">höchstens ' + WOHNUNG_FOTOS_MAX + ', automatisch verkleinert</span>',
          '<div id="mfh-we-bilder" class="mfh-we-bilder"></div>' +
          '<input type="file" id="mfh-we-datei" accept="image/*" multiple style="display:none">' +
          '<div><button type="button" class="btn btn-outline btn-sm" id="mfh-we-bild-neu">Bilder hinzufügen</button></div>') +
      '</div>' +
      '<div class="mfh-we-fuss"><button type="button" class="btn" id="mfh-we-ok">Fertig</button></div>' +
    '</div>';
    document.body.appendChild(ov);
    function zu() { if (P) P.massnahmenSpiegeln(e); wSchliessen(); zeichnen(); }
    ov.addEventListener("click", function (ev) { if (ev.target === ov) zu(); });
    el("mfh-we-zu").onclick = zu;
    /* v3160 · bisherigen Vertrag ablegen, Fenster mit leeren Vertragsfeldern neu zeichnen */
    var _abl = el('mfh-we-ablegen');
    if (_abl) _abl.onclick = function () {
      if (_abl.getAttribute('data-sicher') !== '1') { _abl.setAttribute('data-sicher', '1'); _abl.textContent = 'Wirklich ablegen? Die Vertragsfelder werden geleert.'; return; }
      if (vertragAblegen(e, 'neuer Vertrag (von Hand)')) wohnungOeffnen(i);
    };
    el("mfh-we-ok").onclick = zu;
    ov.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') zu(); });

    /* ── Rechnungen der Blöcke (nichts davon ist ein Ertragswert) ── */
    var _ewArt = _weg ? 'etw' : 'haus';
    function opts() { return { einheiten: _arbeit, gebaeude: _geb, aufgeteilt: _weg, aufteilungskosten: _auftK, haus_massnahmen: _hausM }; }
    /* v3066 · DIE MIETLEITER. Rechnet nichts selbst: Soll und Termine aus sollFuer (über modell),
       Kappung und Mietpreisbremse aus potenzial.js mietrechtDaten. „übernehmen" setzt das Feld und löst
       change aus - der Weg einer Eingabe von Hand (data-wk-Bindung unten). */
    function feldSetzen(k, v) {
      var inp = ov.querySelector('[data-wk="' + k + '"]');
      if (!inp) { e[k] = v; return; }
      inp.value = v; try { inp.dispatchEvent(new Event('change', { bubbles: true })); } catch (x) { e[k] = v; }
    }
    function leiterZeichnen(m, w) {   /* v3067 · die Leiter kommt aus potenzial.js (eine für ETW und MFH) */
      var host = el('mfh-we-leiter'); if (!host || !P || !w || !P.leiterZeilen) return;
      var z = P.leiterZeilen(m, m.wohnungen.indexOf(w), {
        mv_beginn: e.mv_beginn, ziel_qm: e.ziel_qm, ziel_wann: e.ziel_wann,
        sollSetzen: function (miete, ab) { feldSetzen('soll', String(Math.round(miete))); if (ab) feldSetzen('soll_ab', ab); },
        zielSetzen: function (og) { feldSetzen('ziel_qm', og.toFixed(2).replace('.', ',')); if (!e.ziel_wann) feldSetzen('ziel_wann', 'bei Mieterwechsel'); },
        /* v6480 · Mieterhöhungsschreiben mit dem Arbeitsstand des Fensters (Einheit e mit Mieter, Vertragsbeginn, Erhöhungen) */
        schreiben: window.DpMhSchreiben ? function () { window.DpMhSchreiben.dialog({ modell: m, idx: m.wohnungen.indexOf(w), einheit: e }); } : null
      });
      host.innerHTML = P.leiterHtml(z);
      P.leiterBinden(host, z);
    }
    function aktualisieren() {
      var wfl = zahl(e.wfl), ist = e.status === 'leer' ? 0 : zahl(e.ist);
      var u = el('mfh-we-unter');
      if (u) u.textContent = (wfl ? Math.round(wfl) + ' m²' : '') + (zahl(e.zimmer) ? ' · ' + e.zimmer + ' Zimmer' : '') + ' · ' + (e.status === 'leer' ? 'leer' : 'vermietet')
        + (ist && wfl ? ' · Ist ' + (ist / wfl).toFixed(2).replace('.', ',') + ' €/m²' : '');
      if (!P) return;
      var m = P.modell(opts());
      var w = m.wohnungen.filter(function (x) { return x.i === i; })[0];
      var hS = el('mfh-we-soll');
      if (hS) {
        var so = w ? w.soll : null;
        if (!w || e.status === 'leer' || !(ist > 0)) hS.innerHTML = '<p class="mfh-we-hint">Leer stehend oder ohne Ist-Miete: keine Soll-Miete, die Wohnung geht direkt ins Zielbild.</p>';
        else hS.innerHTML = (so && so.miete != null
            ? '<div class="mfh-we-kv"><div><span>Soll-Miete</span><b class="c-soll">' + eur(so.miete) + '/Monat' + (wfl ? ' · ' + (so.miete / wfl).toFixed(2).replace('.', ',') + ' €/m²' : '') + '</b></div>'
              /* v3028 · getrennt: wann das Verlangen zugehen darf, wann die Miete geschuldet ist (DpPotenzial.mhTermine) */
              + (so.termine
                ? '<div><span>verlangbar ab</span><b>' + esc(so.termine.verlangbar_sofort ? 'sofort' : P.mmjj(so.termine.verlangbar_ab)) + '</b></div>'
                  + '<div><span>wirksam ab</span><b>' + esc(P.mmjj(so.termine.wirksam_ab)) + '</b> <small>(' + esc(so.termine.grund) + ')</small></div>'
                : '<div><span>wirksam ab</span><b>—</b></div>')
              + '<div><span>Herkunft</span><b>' + esc(so.herkunft || '') + (so.grenze ? ' · ' + esc(so.grenze) : '') + '</b></div></div>'
              + (so.kapp_angerechnet ? '<p class="mfh-we-hint">Kappungsgrenze auf ' + eur(so.kapp_basis) + '/Monat gerechnet, die Miete vor der letzten Erhöhung, die Erhöhung um ' + eur(so.kapp_angerechnet) + ' liegt in den drei Jahren und ist angerechnet (§ 558 Abs. 3 BGB).</p>' : '')
              + (so.umlage559 ? '<p class="mfh-we-hint">Darin Modernisierungsumlage § 559 BGB: ' + eur(so.umlage559.monat) + '/Monat (8 % von ' + eur(so.umlage559.kosten) + (so.umlage559.gedeckelt ? ', gedeckelt auf ' + so.umlage559.kappe_qm + ' €/m²' : '') + ').</p>' : '')
              /* v3244 · Staffel/Index/Gewerbe: die Soll-Miete ist die vertragliche Erhöhung, keine nach § 558 */
              + (so.vertrag ? '<p class="mfh-we-hint">Nach Vertrag (' + esc(P.sollVertrag({ soll: so, ist: ist }).norm) + '), keine Erhöhung nach § 558 BGB. Die Soll-Miete zählt als vertragliche Erhöhung, nicht als Mieterhöhung bis zur Vergleichsmiete.</p>' : '')
              + (so.hinweise && so.hinweise.length ? '<p class="mfh-we-hint" style="color:#B8625C">Hinweis: ' + esc(so.hinweise.join(', ')) + '.</p>' : '')
            : '<p class="mfh-we-hint">' + esc((so && so.grund) || 'Keine Soll-Miete.') + ' Eine Vergleichsmiete hier, der Mietspiegel oder die Marktmiete (beides im Tab Miete) lässt DealPilot vorrechnen.</p>')
          /* v3246 · woher die Vergleichsmiete stammt und was für sie gilt (Mietspiegel-Spanne, Vermutungswirkung, Schätzung) */
          + (so && so.vgl_qm > 0 ? '<p class="mfh-we-hint">Vergleichsmiete ' + esc(String(so.vgl_qm.toFixed(2)).replace('.', ',')) + ' €/m² — ' + esc(so.vgl_herkunft || '')
              + (so.vgl_hinweise && so.vgl_hinweise.length ? '<br><span style="color:#B8625C">' + esc(so.vgl_hinweise.join(' · ')) + '</span>' : '') + '</p>' : '')
          /* v3062 · statt eines langen Satzes die Mietrecht-Zeilen dieser Wohnung (Kappung,
             nächste Erhöhung, Mietpreisbremse, Zielmiete gegen die Bremse) - potenzial.js */
          + '<p class="mfh-we-hint">' + esc(m.kappung.text) + (so && so.ab_herkunft ? ' Termin: ' + esc(so.ab_herkunft) + '.' : '') + '</p>';
      }
      leiterZeichnen(m, w);   /* v3066 */
      var hZ = el('mfh-we-ziel');
      if (hZ && w) {
        var pkt = w.plus_ziel || 0;
        hZ.innerHTML = '<div class="mfh-we-kv">'
          + '<div><span>Zielmiete</span><b class="c-ziel">' + (w.ziel != null ? eur(w.ziel) + '/Monat' : '—') + '</b></div>'
          + '<div><span>Kosten gesamt</span><b>' + eur(w.kosten) + (w.kosten_haus ? '<small style="display:block;font-weight:400;color:#8A8272">davon Anteil Haus ' + eur(w.kosten_haus) + '</small>' : '') + '</b></div>'
          + '<div><span>Modernisierungspunkte</span><b>' + (pkt ? '+' + pkt : '0') + ' (Anlage 2)</b></div></div>'
          /* v3064 · FESH-Regel: Wohnungs- und Hausmaßnahmen zusammen (potenzial.js standardhebungHtml) */
          + (P.standardhebungHtml ? P.standardhebungHtml((w.massnahmen || []).concat((m.haus && m.haus.massnahmen) || [])) : '')
          + '<p class="mfh-we-hint">Dach, Fassade, Heizung und Leitungen gehören dem Haus: Maßnahmen dafür trägst du im Schritt Gebäude unter „Maßnahmen am ganzen Haus“ ein, ihr Kostenanteil und ihre Punkte sind hier schon enthalten. Die Zielmiete fließt nicht in die Mietentwicklung, nur in Pilot-Analyse und PDF.</p>';
      }
      ewZeichnen(m);
      faktenZeichnen(m, w);
    }
    /* v3265 · die Kennzahlen oben: nichts gerechnet, nur gelesen (modell und gespeichertes Ergebnis) */
    function faktenZeichnen(m, w) {
      var h = el('mfh-we-fakten'); if (!h) return;
      var wfl = zahl(e.wfl), ist = e.status === 'leer' ? 0 : zahl(e.ist);
      var qm = function (v) { return wfl > 0 && v > 0 ? (v / wfl).toFixed(2).replace('.', ',') + ' €/m²' : ''; };
      var kachel = function (t, v, z, cls) { return '<div class="' + (cls || '') + '"><span>' + t + '</span><b>' + v + '</b>' + (z ? '<small>' + z + '</small>' : '') + '</div>'; };
      var so = w && w.soll && w.soll.miete != null && w.soll.miete > ist ? w.soll.miete : null;
      var r = P.ergebnis(opts()), we = r ? P.wohnungErgebnis(r, m, i) : null;
      var fv = we && we.fuehrend ? we.fuehrend.bestand : null;
      var ewB = we && we[_weg ? 'als_etw' : 'anteil_am_haus'] ? we[_weg ? 'als_etw' : 'anteil_am_haus'].bestand : null;
      var wertK = fv && fv.wert != null
        ? kachel('Wert heute', eur(fv.wert), fv.verfahren === 'ertragswert_etw' ? 'Ertragswert ersatzweise' : (fv.verfahren === 'vergleichswert_amtlich' ? 'Vergleichswert amtlich' : 'Vergleichswert indikativ'), 'k-wert')
        : kachel(_weg ? 'Wert heute' : 'Ertragswert heute', ewB != null ? eur(ewB) : '—', ewB != null ? (_weg ? 'Ertragswert' : 'Anteil am Haus') : 'noch nicht gerechnet', 'k-wert');
      h.innerHTML = kachel('Fläche', wfl > 0 ? Math.round(wfl) + ' m²' : '—', zahl(e.zimmer) ? String(e.zimmer).replace('.', ',') + ' Zimmer' : '')
        + kachel('Ist-Miete', e.status === 'leer' ? 'leer' : (ist > 0 ? eur(ist) : '—'), e.status === 'leer' ? '' : qm(ist))
        + kachel('Mieterhöhung', so != null ? eur(so) : '—', so != null ? qm(so) : 'keine', 'k-soll')
        + kachel('Zielbild', w && w.ziel != null ? eur(w.ziel) : '—', w && w.ziel != null ? qm(w.ziel) : 'nicht geplant', 'k-ziel')
        + wertK;
    }
    /* v3265 · WERT JE WOHNUNG BEI AUFTEILUNG. Führend das Vergleichswertverfahren - amtlicher
       Vergleichsfaktor bzw. Immobilienrichtwert, sonst Angebotspreise für Wohnungen am Ort minus
       Abschlag (indikativ, Stufe-M-Logik). Gerechnet im Marktbericht-Dienst (PotenzialService,
       Aufteilerwert); hier nur gezeigt. Ohne Angebotsniveau: der Weg dorthin, Ertragswert ersatzweise. */
    function vwZeichnen(m, r, we) {
      var h = el('mfh-we-vw'), kopf = el('mfh-we-ew-kopf'), rolle = el('mfh-we-ew-rolle');
      if (!h) return;
      if (kopf) kopf.hidden = !_weg;
      if (!_weg) { h.innerHTML = ''; return; }
      var A = r && r.aufteilung;
      /* dieselbe Menge wie der Dienst: Wohnungen des Modells (Fläche oder Ist-Miete erfasst) ohne Fläche - eine leere Zeile zählt nicht */
      var ohneFl = (m && m.wohnungen ? m.wohnungen : []).filter(function (x) { return x.art !== 'gewerbe' && !(zahl(x.wfl) > 0); });
      if (ohneFl.length) {
        h.innerHTML = '<p class="mfh-we-hint mfh-we-hint-offen">Der Vergleichswert je Wohnung führt erst, wenn <b>alle Wohnungen eine Wohnfläche</b> haben, offen: '
          + esc(ohneFl.map(function (x) { return 'Nr. ' + (x.nr || '?'); }).join(', ')) + '. Bis dahin gilt der Ertragswert.</p>';
        if (rolle) rolle.textContent = 'bis dahin führend';
        return;
      }
      if (!r || !r.verfuegbar || !we) {
        h.innerHTML = '<p class="mfh-we-hint">Vergleichswert und Ertragswert dieser Wohnung kommen mit „Ertragswerte rechnen“ (Marktbericht-Dienst, kein Kontingent).</p>';
        if (rolle) rolle.textContent = 'stützend';
        return;
      }
      var fv = we.fuehrend ? we.fuehrend.bestand : null, fz = we.fuehrend ? we.fuehrend.zielbild : null;
      var vg = we.vergleich_etw ? we.vergleich_etw.bestand : null, mp = we.mpi_etw || null;
      var eurN = function (v) { return v != null && isFinite(v) ? eur(v) : '—'; };
      var ausschuss = function (s) { return String(s || '').replace(/^Der\s+/, ''); };
      var dat = function (s) { var d = s ? new Date(s) : null; return d && !isNaN(d) ? d.toLocaleDateString('de-DE') : ''; };
      var verf = fv && fv.verfahren;
      var html = '';
      if (verf === 'vergleichswert_amtlich' || verf === 'vergleichswert_angebote') {
        var amt = verf === 'vergleichswert_amtlich';
        html += '<div class="mfh-we-wert">'
          + '<div class="mfh-we-wert-haupt"><span>Vergleichswert · führend</span><b>' + eurN(fv.wert) + '</b>'
          + '<small>' + (amt ? (vg && vg.quelle === 'Immobilienrichtwert' ? 'Immobilienrichtwert' : 'amtlicher Vergleichsfaktor') : 'indikativ, aus Angebotspreisen abgeleitet') + '</small></div>'   /* v3322: IRW beim Namen */
          + '<div class="mfh-we-kv">'
          + (amt
              ? '<div><span>Vergleichsfaktor</span><b>' + (vg && vg.faktor_qm ? Math.round(vg.faktor_qm).toLocaleString('de-DE') + ' €/m²' : '—') + '</b></div>'
                + '<div><span>Herkunft</span><b>' + esc((vg && (vg.quelle || 'Vergleichsfaktor')) + (vg && vg.ausschuss ? ' · ' + ausschuss(vg.ausschuss) : '')) + (vg && vg.stufe ? ' · Stufe ' + esc(vg.stufe) : '') + '</b></div>'
              : '<div><span>Angebotsniveau Wohnungen</span><b>' + (mp && mp.median_qm ? Math.round(mp.median_qm).toLocaleString('de-DE') + ' €/m²' : '—') + '</b></div>'
                + '<div><span>× Wohnfläche</span><b>' + Math.round(zahl(e.wfl)) + ' m²</b></div>'
                + '<div><span>Abschlag auf Angebote</span><b>' + (mp && mp.abschlag_pct != null ? '− ' + String(mp.abschlag_pct).replace('.', ',') + ' %' : '—') + '</b></div>')
          + (fz && fz.wert != null ? '<div><span>Zielbild</span><b class="c-ziel">' + eurN(fz.wert) + '</b></div>' : '')
          + '</div></div>'
          + (amt ? '' : '<p class="mfh-we-hint">Angebotspreise für Eigentumswohnungen am Ort (Flächenklasse dieser Wohnung'
              + (mp && mp.stichprobe ? ', ' + mp.stichprobe + ' Angebote' : '') + ') × Wohnfläche mit den Objektfaktoren, abzüglich '
              + (mp && mp.abschlag_pct != null ? String(mp.abschlag_pct).replace('.', ',') + ' %' : 'des') + ' Abschlag auf Angebotspreise'
              + (mp && mp.quelle === 'abruf' && mp.abgerufen_am ? ' · Angebotsniveau aus dem Abruf „Marktpreise“ vom ' + esc(dat(mp.abgerufen_am)) : '')
              + '. Angebotspreise sind keine Kaufpreise (§ 25 Abs. 1 ImmoWertV): genauer geht es mit einem amtlichen Vergleichsfaktor des Gutachterausschusses.</p>');
        if (rolle) rolle.textContent = 'stützend';
      } else {
        html += '<p class="mfh-we-hint mfh-we-hint-offen"><b>Vergleichswert: kein Angebotsniveau für Wohnungen an diesem Ort</b>, die Marktpreise in der Pilot-Analyse unter „Abrufe“ abrufen (Marktbericht-Dienst, 1 × erweiterte Marktpreisindikation), danach „Ertragswerte rechnen“. '
          + (vg && !vg.wert && vg.offen && vg.offen.length ? 'Ein amtlicher Vergleichsfaktor liegt vor, für diese Wohnung fehlt: ' + esc(vg.offen.join(', ')) + '. ' : '')
          + 'Bis dahin steht der Ertragswert <b>ersatzweise</b>.</p>';
        if (rolle) rolle.textContent = 'ersatzweise';
      }
      h.innerHTML = html;
    }
    function ewZeichnen(m) {
      var h = el('mfh-we-ew'); if (!h || !P) return;
      ov.querySelectorAll('[data-ewart]').forEach(function (b) {
        b.setAttribute('aria-pressed', b.getAttribute('data-ewart') === _ewArt ? 'true' : 'false');
        if (b.getAttribute('data-ewart') === 'etw') { b.disabled = !_weg; b.title = _weg ? '' : 'Nur mit dem Haken „In Wohnungseigentum aufgeteilt“ unter den Einheiten (Schritt 2)'; }
      });
      if (!m.aktiv) { h.innerHTML = '<p class="mfh-we-hint">Erst eine Soll-Miete oder ein Zielbild eintragen, dann rechnet DealPilot den Ertragswert' + (_weg ? ' und den Vergleichswert' : '') + ' je Stufe.</p>'; var _v0 = el('mfh-we-vw'); if (_v0) _v0.innerHTML = ''; return; }
      var r = P.ergebnis(opts()), we = r ? P.wohnungErgebnis(r, m, i) : null;
      var feld = _ewArt === 'etw' ? 'als_etw' : 'anteil_am_haus';
      var werte = we && we[feld] ? we[feld] : null;
      var z = r && r.aufteilung && r.aufteilung.zins && r.aufteilung.zins.bestand;
      /* v2431 · eur(null) ergab hier „0 €" (Math.round(null)) - ein fehlender Wert sah aus wie ein Wert */
      var eurN = function (v) { return v != null && isFinite(v) ? eur(v) : '—'; };
      /* v2431 · ohne Stufe 3 kein Ertragswert: der Hinweis statt der Kacheln */
      if (P.gesperrt && P.gesperrt(r)) {
        h.innerHTML = '<p class="mfh-we-hint"><b>' + esc(P.GESPERRT_KURZ) + '</b> · ' + esc(P.GESPERRT_LANG)
          + ' Stufe 3 wählst du im Tab Objekt.</p>'
          + '<button type="button" class="btn btn-outline btn-sm" id="mfh-we-ew-los">Erneut prüfen</button>';
      } else
      h.innerHTML = (werte
          ? '<div class="mfh-we-ew3"><div><span>Bestand</span><b>' + eurN(werte.bestand) + '</b></div>'
            + '<div><span>Mieterhöhung</span><b class="c-soll">' + eurN(werte.mieterhoehung) + '</b></div>'
            + '<div><span>Zielbild</span><b class="c-ziel">' + eurN(werte.zielbild) + '</b></div></div>'
            + '<p class="mfh-we-hint">' + (_ewArt === 'etw'
                ? 'Zins ' + (z && z.pct != null ? String(z.pct).replace('.', ',') + ' % (Wohnungseigentum, Stufe ' + esc(z.stufe || '?') + (z.ausschuss ? ', ' + esc(String(z.ausschuss).replace(/^Der\s+/, '')) : '') + ')' : '—') + ' · Bodenwertanteil nach ' + esc(we.anteil_herkunft || 'Fläche')
                : (r && r.anteil_regel ? 'Anteil am Ertragswert des Hauses: ' + esc(r.anteil_regel) : 'Anteil am Ertragswert des Hauses nach dem Anteil am Rohertrag'))
              + ' · ' + esc(P.KENNZEICHNUNG) + '</p>'
            /* v3283 · die Mindermiete der Wohnung als boG (ImmoWertA 31 c), je Stufe mit Laufzeit und Zins */
            + (function () {
                var mm = we && we[_ewArt === 'etw' ? 'mietabweichung_etw' : 'mietabweichung'];
                if (!mm) return '';
                var t = [['bestand', 'Bestand'], ['mieterhoehung', 'Mieterhöhung']].filter(function (s) { return mm[s[0]] && mm[s[0]].satz; })
                  .map(function (s) { return '<b>' + s[1] + ':</b> ' + esc(mm[s[0]].satz); });
                return t.length ? '<p class="mfh-we-hint mfh-we-mietbog">' + t.join('<br>') + '</p>' : '';
              })()
          : '<p class="mfh-we-hint">' + (P.ergebnisVeraltet() ? 'Die Angaben haben sich geändert. ' : '') + 'Der Ertragswert kommt aus demselben Rechenkern wie der Marktbericht Stufe 3 (kein Kontingent).</p>')
        + '<button type="button" class="btn btn-outline btn-sm" id="mfh-we-ew-los">Ertragswerte rechnen</button>';
      /* v3265 · das führende Verfahren steht jetzt in einem eigenen Feld darüber (#mfh-we-vw, vwZeichnen) -
         bis hier wurde es VOR die Ertragswert-Kacheln in #mfh-we-ew eingeschoben, und der erste Hinweis dort
         war nicht mehr der mit dem Zins (Drehbuch Modul 26). Dabei fiel ein Regex ohne Backslash auf
         (/^Ders+/ statt /^Der\s+/: „Der Gutachterausschuss“ blieb stehen). */
      vwZeichnen(m, r, we);
      el('mfh-we-ew-los').onclick = function () {
        var b = el('mfh-we-ew-los'); b.disabled = true; b.textContent = 'wird gerechnet …';
        P.rechnen(Object.assign(opts(), { erzwingen: true })).then(function (res) {
          if (res && !res.verfuegbar && !res.ertragswert_gesperrt && typeof window.toast === 'function') window.toast('Ertragswert: ' + (res.grund || 'nicht verfügbar'));
          ewZeichnen(P.modell(opts()));
        });
      };
    }
    ov.querySelectorAll('[data-ewart]').forEach(function (b) {
      b.onclick = function () { if (b.disabled) return; _ewArt = b.getAttribute('data-ewart'); ewZeichnen(P.modell(opts())); };
    });
    if (P) P.massnahmenBinden(el('mfh-we-mass'), e.massnahmen, { e: e, geb: _geb, fuerEinheit: true, geaendert: function () { aktualisieren(); } });
    /* v4290 · Marcel 23.11.2026: Zielmiete über der Höchstmiete wird im Feld und in der Rechnung gesetzt, mit einer
       Meldung, die bleibt, bis sie weggeklickt (e.ziel_bremse.q) oder der Wert geändert wird. Nie Feld ungleich Rechnung. */
    function zielHinZeigen() {
      var h = el('mfh-we-zielhin'); if (!h || !P || !P.zielDeckelText) return;
      var t = ''; try { var mm = P.modell(opts()), ww = mm && mm.wohnungen ? mm.wohnungen.filter(function (x) { return x.i === i; })[0] : null; t = P.zielDeckelText(ww && ww.ziel_bremse, e.ziel_bremse); } catch (x) { t = ''; }
      h.innerHTML = t ? P.zielDeckelHtml(t, 'data-zd-weg="1"') : '';
      var b = h.querySelector('[data-zd-weg]');
      if (b) b.onclick = function () { if (e.ziel_bremse && typeof e.ziel_bremse === 'object') e.ziel_bremse.q = true; h.innerHTML = ''; };
    }
    try { zielHinZeigen(); } catch (x) {}
    /* Jede Eingabe landet sofort im Einheiten-Objekt - es wird als
       Ganzes gespeichert, also braucht es keine Feldliste. */
    ov.querySelectorAll("[data-wk]").forEach(function (inp) {
      var k = inp.getAttribute("data-wk");
      inp.addEventListener("input", function () { e[k] = inp.value; aktualisieren(); });
      inp.addEventListener("change", function () {
        e[k] = inp.value;
        /* v3312 · nach der Eingabe die Zielmiete auf die Mietpreisbremse umtragen (Hinweis in der Leiter) */
        if ((k === 'ziel_qm' || k === 'bremse_ausnahme' || k === 'vgl_qm') && P && P.zielBremseKappen) {
          try { var neu = P.zielBremseKappen(e, P.modell(opts()), i), zf = ov.querySelector('[data-wk="ziel_qm"]'); if (neu != null && zf) zf.value = neu; } catch (x) {}
          try { zielHinZeigen(); } catch (x) {}   /* v4290 */
        }
        aktualisieren();
      });
    });
    /* v3362 · Mieterhöhungsliste der Wohnung: die jüngste Erhöhung setzt „Letzte Erhöhung" und den Betrag
       (DpErhoehungen.ableiten) - dieselben Felder oben im Block, damit Leiter und Kappung sie sehen */
    try {
      if (window.DpErhoehungen) window.DpErhoehungen.einheitBinden(el('mfh-we-erh-liste'), e, function () {
        ['mv_letzte_erhoehung', 'mv_letzte_erhoehung_betrag'].forEach(function (k) {
          var f = ov.querySelector('[data-wk="' + k + '"]'); if (!f) return;
          f.value = e[k] == null ? '' : e[k];
          try { f.dispatchEvent(new Event('change', { bubbles: true })); } catch (x) {}
        });
      });
    } catch (x) { console.warn('[erhoehungen]', x); }
    /* v2023 - Haken schreiben true/false, nicht .value ("on"). */
    ov.querySelectorAll("[data-wkb]").forEach(function (box) {
      var k = box.getAttribute("data-wkb");
      box.addEventListener("change", function () { e[k] = box.checked; });
    });
    var vArt = ov.querySelector('[data-wk="mv_art"]');
    function erhoehungZeigen() {
      var box = el('mfh-we-erh-box'); if (!box) return;
      var a = vArt ? vArt.value : '';
      box.style.display = (a === 'staffel' || a === 'index') ? '' : 'none';
      var warn = el('mfh-we-index-warn');
      if (warn) warn.style.display = (a === 'index') ? '' : 'none';
      var vpiB = el('mfh-we-index-vpi'); if (vpiB) vpiB.style.display = (a === 'index') ? '' : 'none';   /* v6310 */
      /* v3026 · Indexmiete: Tabelle Jahr | Index | mögliche Miete | Erhöhung | wirksam ab (potenzial.js → js/indexmiete.js) */
      var it = el('mfh-we-index-tab');
      if (it) { try { it.innerHTML = (a === 'index' && window.DpPotenzial && DpPotenzial.indexmieteHtml) ? DpPotenzial.indexmieteHtml({ hat_index: true, art: 'einzel', wohnungen: [{ index: DpPotenzial.indexmieteFuer(e) }] }) : ''; } catch (x) { it.innerHTML = ''; } }
    }
    if (vArt) vArt.addEventListener("change", erhoehungZeigen);
    /* v5260f3 · auch von Hand: wer Staffel oder Index wählt und den Haken noch nie angefasst hat, bekommt ihn gesetzt */
    if (vArt) vArt.addEventListener("change", function () {
      if ((vArt.value === 'staffel' || vArt.value === 'index') && (e.mv_in_mietentwicklung == null || e.mv_in_mietentwicklung === '')) {
        e.mv_in_mietentwicklung = true;
        var hb = ov.querySelector('[data-wkb="mv_in_mietentwicklung"]'); if (hb) hb.checked = true;
      }
    });
    ov.addEventListener('change', function (ev) { var k = ev.target && ev.target.getAttribute && ev.target.getAttribute('data-wk'); if (k === 'mv_beginn' || k === 'mv_letzte_erhoehung' || k === 'ist' || k === 'status') erhoehungZeigen(); });   /* v3026 */
    erhoehungZeigen();
    /* v2600 · E3 · Leerstandsblock nur bei Status „leer" */
    var sSt = ov.querySelector('[data-wk="status"]');
    function leerZeigen() { var b = el('mfh-we-leer-box'); if (b) b.style.display = (sSt && sSt.value === 'leer') ? '' : 'none'; }
    if (sSt) sSt.addEventListener('change', leerZeigen);
    leerZeigen();
    var gArt = ov.querySelector('[data-wk="art"]');
    function gewerbeZeigen() { var b = el('mfh-we-gew-box'); if (b) b.style.display = (gArt && gArt.value === 'gewerbe') ? '' : 'none'; }
    if (gArt) gArt.addEventListener("change", gewerbeZeigen);
    gewerbeZeigen();
    /* Vorgaben sichtbar machen: was DealPilot ohne eigene Angabe ansetzt. */
    if (P) {
      var m0 = P.modell(opts());
      var vglIn = ov.querySelector('[data-wk="vgl_qm"]');
      if (vglIn && m0.vgl && m0.vgl.qm) vglIn.placeholder = String(m0.vgl.qm).replace('.', ',') + ' (' + m0.vgl.herkunft + ')';
      if (P.kappungLaden) P.kappungLaden().then(function () { return P.agsHolen ? P.agsHolen() : null; }).then(aktualisieren);
    }
    aktualisieren();
    bilderZeichnen(e);
    el("mfh-we-bild-neu").onclick = function () { el("mfh-we-datei").click(); };
    el("mfh-we-datei").onchange = function (ev) { bilderAufnehmen(e, ev.target.files); };
  }

  function bilderZeichnen(e) {
    var host = el("mfh-we-bilder"); if (!host) return;
    var b = Array.isArray(e.bilder) ? e.bilder : [];
    if (!b.length) { host.innerHTML = '<span class="mfh-we-hint">Noch keine Bilder.</span>'; return; }
    host.innerHTML = b.map(function (src, n) {
      return '<span class="mfh-we-bild"><img src="' + src + '" alt="">'
        + '<button type="button" data-bild-weg="' + n + '" title="Bild entfernen">\u2715</button></span>';
    }).join("");
    host.querySelectorAll("[data-bild-weg]").forEach(function (btn) {
      btn.onclick = function () {
        var n = parseInt(btn.getAttribute("data-bild-weg"), 10);
        e.bilder.splice(n, 1); bilderZeichnen(e);
      };
    });
  }

  /* Verkleinert ueber den VORHANDENEN Verkleinerer (ui.js:505) - keine
     zweite Umrechnung. Gemessen am Bestand traegt ein Objekt bis
     1,8 MB Fotos; je Wohnung unbegrenzt waere bei zwanzig Einheiten
     ein Objekt, das nicht mehr speichert. */
  function bilderAufnehmen(e, dateien) {
    if (!dateien || !dateien.length) return;
    if (!Array.isArray(e.bilder)) e.bilder = [];
    var frei = WOHNUNG_FOTOS_MAX - e.bilder.length;
    if (frei <= 0) { alert("Mehr als " + WOHNUNG_FOTOS_MAX + " Bilder je Wohnung gehen nicht."); return; }
    var liste = Array.prototype.slice.call(dateien, 0, frei);
    var offen = liste.length;
    liste.forEach(function (datei) {
      var r = new FileReader();
      r.onload = function () {
        var roh = r.result;
        function fertig(src) {
          if (src) e.bilder.push(src);
          if (--offen <= 0) bilderZeichnen(e);
        }
        if (typeof window._dpResizeDataUrl === "function") {
          window._dpResizeDataUrl(roh, 1200, 0.78).then(fertig, function () { fertig(roh); });
        } else { fertig(roh); }
      };
      r.onerror = function () { if (--offen <= 0) bilderZeichnen(e); };
      r.readAsDataURL(datei);
    });
  }

  function schritt2() {
    return intro('Eine Zeile je Einheit, nur das Nötigste. Alles Weitere steckt hinter <b>Details</b>.',
        '<b>Details</b> öffnet die Wohnung: Mietvertrag, Soll-Miete (Mieter bleibt), Zielbild mit Maßnahmen und den Ertragswert. Ähnliche Wohnungen mit ⧉ duplizieren. Übernommen werden Fläche, Einheitenzahl und Ist-Kaltmiete der vermieteten Einheiten.')
      + abwHtml()   /* v5260f3 · Abweichungen der neuen Mieterliste */
      /* v1628 · KEIN min-width - feste Aufteilung in Prozent. v2430: sieben Spalten. */
      + '<table class="mfh-tab mfh-liste"><colgroup>'
      + ['8%','24%','11%','8%','14%','13%','22%'].map(function (w) {
          return '<col style="width:' + w + '">'; }).join('')
      + '</colgroup><thead><tr style="text-align:left;color:#8A8272">'
      + '<th>Nr.</th><th>Lage</th><th>m²</th><th>Zi.</th><th title="Aktuelle Nettokaltmiete dieser Einheit, in Euro pro Monat">Ist-Miete<br><small style="font-weight:400;text-transform:none;letter-spacing:0;opacity:.7">&euro;/Monat</small></th><th>Status</th><th></th></tr></thead>'
      + '<tbody id="mfh-zeilen">' + _arbeit.map(zeileHtml).join('') + '</tbody></table>'
      + '<div style="margin-top:8px"><button type="button" id="mfh-neu" class="btn btn-outline btn-sm">+ Einheit</button></div>'
      /* v3016s · Marcel 28.10.2026: „unter den Wohneinheiten Checkbox für ‚In Wohneigentum aufgeteilt' und
         dann erst den Text anzeigen, wenn man es auswählt". Stand bis hier in Schritt 1, Text immer offen.
         v3252 · Marcel 09.11.2026: „beim Drüberfahren sagen, was passiert". Gemessen, was der Haken
         bewirkt: _dpMfh.aufgeteilt → potenzial.js body.aufteilung (PotenzialService: Summe der
         Wohnungen als ETW minus Aufteilungskosten minus Hauswert), im Wohnungsfenster der Schalter
         „als Eigentumswohnung" (sonst gesperrt), das Feld Kosten der Aufteilung (Vorbelegung
         AUFTEILUNG_JE_WE je Wohnung) und die Zeile „Rechtliche Einheit" in PDF, Bank-PDF und
         Dokumenten. Score, Cashflow und Miteigentumsanteil im Reiter Objekt bleiben unberührt. */
      + (function () {
          var tipp = WEG_TIPP;
          return blatt('Rechtliche Aufteilung',
            '<div class="mfh-weg-box"><label class="mfh-weg-zeile" title="' + esc(tipp) + '"><input type="checkbox" id="mfh-weg"' + (_weg ? ' checked' : '') + '>'
            + '<span><b>In Wohnungseigentum aufgeteilt</b> (Teilungserklärung nach WEG)'
            + '<span class="mfh-info" tabindex="0" role="img" aria-label="' + esc(tipp) + '" title="' + esc(tipp) + '">i</span>'
            + '<div id="mfh-weg-text" class="mfh-leise"' + (_weg ? '' : ' style="display:none"') + '>'
            + 'Dann ist jede Einheit einzeln verkäuflich, für Bank und Exit ein Unterschied. Score und Cashflow bleiben unberührt. Je Wohnung führt dann der Vergleichswert (Ertragswert stützend); Reiter Ergebnis, Pilot-Analyse und PDF zeigen die Summe nach Aufteilung.</div></span></label>'
            /* v2430 · Kosten der Aufteilung, eigene Angabe mit Vorbelegung */
            + '<div id="mfh-weg-kosten" class="mfh-feldzeile" style="margin:8px 0 0 21px;display:' + (_weg ? 'flex' : 'none') + '"><label for="mfh-auftk">Kosten der Aufteilung</label>'
            + '<input class="mfh-in mfh-md mfh-in-gross" id="mfh-auftk" inputmode="decimal" style="width:150px" value="' + esc(_auftK == null ? '' : String(_auftK)) + '" placeholder="' + (((window.DpPotenzial && window.DpPotenzial.AUFTEILUNG_JE_WE) || 1800) * Math.max(1, _arbeit.filter(function (x) { return x.art !== 'gewerbe'; }).length)).toLocaleString('de-DE') + ' (Vorbelegung)"> €'
            + '<span class="mfh-leise">Notar, Grundbuch, Teilungserklärung, Abgeschlossenheit · leer = Vorbelegung 1.800 € je Wohnung · schon aufgeteilt: 0</span></div></div>',
            'optional');
        })()
      /* v3130 · N115 · Zielmiete nach Sanierung je Wohnung - Vorschlag mit „übernehmen" (potenzial.js zielVorschlagHtml) */
      + '<div id="mfh-zv"></div>'
      + '<div id="mfh-jahre"></div>';   /* v3860 · Miete je Wohnung und Jahr */
  }
  var WEG_TIPP = 'Haken setzen, wenn für das Haus eine Teilungserklärung nach WEG besteht (oder du mit Aufteilung rechnen willst). '
    + 'Dann: 1) erscheint das Feld „Kosten der Aufteilung“ (leer = 1.800 € je Wohnung, schon aufgeteilt: 0); '
    + '2) führt im Wohnungsfenster je Wohnung das Vergleichswertverfahren, amtlicher Vergleichsfaktor, sonst Angebotspreise für Wohnungen am Ort minus Abschlag (indikativ), sobald alle Wohnungen eine Wohnfläche haben, der Ertragswert „als Eigentumswohnung“ steht stützend daneben; '
    + '3) zeigen Reiter Ergebnis, Pilot-Analyse und PDF die Summe nach Aufteilung mit ihrem führenden Verfahren, abzüglich der Aufteilungskosten; '
    + '4) nennen PDF und Bankunterlagen „in Wohnungseigentum aufgeteilt (WEG)“. '
    + 'Score und Cashflow bleiben unberührt.';
  /* v3130 · N115 · zeichnet den Vorschlag aus dem Arbeitsstand; „übernehmen" setzt ziel_qm (und, wenn leer,
     ziel_wann) der Wohnung im Arbeitsstand - gespeichert wird erst mit „Speichern"/„Übernehmen" wie jede Eingabe. */
  function zvZeichnen() {
    var h = el('mfh-zv'), P = window.DpPotenzial;
    if (!h) return;
    if (!P || !P.zielVorschlaege) { h.innerHTML = ''; return; }
    try { h.innerHTML = P.zielVorschlagHtml(P.zielVorschlaege({ einheiten: _arbeit, gebaeude: _geb, aufgeteilt: _weg, aufteilungskosten: _auftK, haus_massnahmen: _hausM })); }
    catch (x) { h.innerHTML = ''; try { console.warn('[v3130] Zielmiete-Vorschlag', x); } catch (y) {} }
  }
  /* ═══ v3860 · MIETE JE WOHNUNG UND JAHR (Marcel 19.11.2026) ═══════════════════════════════════════════
     „Beim Mehrfamilienhaus kommt das in die Mietentwicklung ins Fenster Einheiten, eine Jahresübersicht, mit Absprung
     aus Miete ... vorbelegt ... duplizieren ... die möglichen Mieterhöhungen gleich mit übernehmen ... wichtig, dass das
     mit dem Jahresabgleich der Pilot-Analyse funktioniert." EIN Speicher wie das Fenster Jahre: _jahre[J].einheiten[i].miete_m,
     die Jahressumme _jahre[J].nkm_j folgt den Wohnungen (DpJahresbuch.summeWohnungen, dieselbe Rechnung wie dort).
     Gearbeitet wird auf einer Kopie (_jArbeit), geschrieben erst mit „Übernehmen“ wie jede Eingabe im Fenster. */
  var _jArbeit = null, _jGeaendert = false;
  function jahreStart() {
    _jArbeit = JSON.parse(JSON.stringify((window._currentObjData && window._currentObjData._jahre) || {})); _jGeaendert = false;
  }
  function jahreListe() {
    var JB = window.DpJahresbuch, cy = new Date().getFullYear();
    if (!JB || !JB.verfuegbar || !JB.verfuegbar() || !JB.zeilen) return null;
    var y = JB.zeilen().map(function (z) { return z.jahr; }).filter(function (j) { return j < cy; });
    return y.slice(-6);
  }
  function jZahl(v) {
    var s = String(v == null ? '' : v).trim().replace(/\s|€/g, ''); if (!s) return null;
    s = s.replace(/\./g, '').replace(',', '.'); var n = Number(s); return isFinite(n) ? n : null;
  }
  function jWert(y, i) { var e = ((_jArbeit[String(y)] || {}).einheiten || {})[String(i)] || {}; return jZahl(e.miete_m); }
  function jSetzen(y, i, v) {
    var k = String(y), J = _jArbeit[k] = _jArbeit[k] || {}, E = J.einheiten = Object.assign({}, J.einheiten || {});
    var x = Object.assign({}, E[String(i)] || {}); if (v == null) delete x.miete_m; else x.miete_m = v;
    if (Object.keys(x).length) E[String(i)] = x; else delete E[String(i)];
    if (!Object.keys(E).length) delete J.einheiten;
    var sw = window.DpJahresbuch && window.DpJahresbuch.summeWohnungen ? window.DpJahresbuch.summeWohnungen(J.einheiten || null, _arbeit, +y) : null;
    if (sw) J.nkm_j = sw.summe; else delete J.nkm_j;
    J.geaendert_am = new Date().toISOString();
    if (!Object.keys(J).filter(function (q) { return q !== 'geaendert_am'; }).length) delete _jArbeit[k];
    _jGeaendert = true;
  }
  function jErhoehungen() {   /* mögliche Erhöhungen je Wohnung aus dem Kern (dieselbe Leiter wie im Wohnungsfenster) */
    var P = window.DpPotenzial, m = null; if (!P || !P.modell) return [];
    try { m = P.modell({ einheiten: _arbeit, gebaeude: _geb, ohneVorschlag: true }); } catch (x) { return []; }
    return ((m && m.wohnungen) || []).filter(function (w) {
      var so = w.soll || {};
      return w.art !== 'gewerbe' && w.ist > 0 && so.miete != null && so.miete >= w.ist + 1 && !/^eigene Angabe/.test(so.herkunft || '')
        && !(zahl(_arbeit[w.i] && _arbeit[w.i].soll) >= Math.round(so.miete));
    }).map(function (w) {
      var ab = String((w.soll.termine && w.soll.termine.wirksam_ab) || ''), mm = /^(\d{4})-(\d{2})/.exec(ab);
      return { i: w.i, nr: w.nr, ist: w.ist, miete: Math.round(w.soll.miete), ab: ab, abText: mm ? mm[2] + '/' + mm[1] : ab,
        u559: (w.soll.umlage559 && w.soll.umlage559.monat > 0) ? Math.round(w.soll.umlage559.monat) : 0 };
    });
  }
  /* v3860b · Marcel 19.11.2026: „oben drüber steht 2025 ... heute müsste in der Mitte stehen, und dann, was wir umsetzen
     wollen. Übernehmen sollte er dort eintragen und ich sehe direkt die Summe." Drei Teile: GEZAHLT (vergangene Jahre,
     eintragbar), HEUTE (Miete der Wohnung, nur Anzeige), GEPLANT (Soll-Miete der Wohnung mit „ab“, eintragbar, dasselbe
     Feld wie im Wohnungsfenster). „Übernehmen“ füllt GEPLANT, die Summe steht sofort darunter. Der Block bleibt offen. */
  var _jOffen = false, _jMeldung = '';
  function jMonat(ab) { var mm = /^(\d{4})-(\d{2})/.exec(String(ab || '')); return mm ? mm[2] + '/' + mm[1] : String(ab || ''); }
  /* v3860c · Marcel 19.11.2026 abends: „Zielmiete alle übernehmen, aber unten hat sich nichts verändert ... warum
     2025 und so ein Knopf? ... Wohnungen ohne Erhöhung: Feld nicht anbieten oder durchstreichen, auf Klick doch
     eintragbar ... klar abgrenzen zur Zielmiete, das ist die Neuvermietung." Drei Spalten, klar getrennt:
     HEUTE (Mietvertrag) | GEPLANT (Erhöhung im laufenden Vertrag, § 558/559) | ZIEL BEI NEUVERMIETUNG (aus der Karte
     Zielmiete je Wohnung, nur Anzeige). Vergangene Jahre nur noch als Zusatz für den Jahresabgleich, eingeklappt. */
  var _jVerg = false, _jFrei = {};
  function jSpielraum() {   /* je Wohnung: hat sie eine mögliche Erhöhung (Kern)? */
    var P = window.DpPotenzial, m = null, out = {}; if (!P || !P.modell) return out;
    try { m = P.modell({ einheiten: _arbeit, gebaeude: _geb, ohneVorschlag: true }); } catch (x) { return out; }
    ((m && m.wohnungen) || []).forEach(function (w) { var so = w.soll || {}; out[w.i] = w.ist > 0 && so.miete != null && so.miete >= w.ist + 1; });
    return out;
  }
  function jahreZeichnen() {
    var h = el('mfh-jahre'); if (!h || !_jArbeit) return;
    var Y = jahreListe() || [], cy = new Date().getFullYear(), eu = function (x) { return Math.round(x).toLocaleString('de-DE') + ' €'; };
    var zeigeY = _jVerg && Y.length ? Y : [];
    var erh = jErhoehungen(), spiel = jSpielraum(), sum = {}, sH = 0, sP = 0, sZ = 0;
    zeigeY.forEach(function (y) { sum[y] = 0; });
    var kopf = '<tr><th>Wohnung</th>' + zeigeY.map(function (y) { return '<th class="mfh-jahre-v">' + y + '<small>gezahlt</small></th>'; }).join('')
      + '<th class="mfh-jahre-h">heute<small>Mietvertrag ' + cy + '</small></th><th class="mfh-jahre-p">geplant<small>Erhöhung im laufenden Vertrag</small></th><th class="mfh-jahre-z">Ziel<small>bei Neuvermietung</small></th></tr>';
    var zeilen = _arbeit.map(function (e, i) {
      var ist = zahl(e.ist) || 0, soll = zahl(e.soll) || 0, leer = e.status === 'leer', wfl = zahl(e.wfl) || 0;
      var zq = zahl(e.ziel_qm) || 0, zielM = zq > 0 && wfl > 0 ? zq * wfl : 0;
      var heute = leer ? 0 : ist, plan = soll > 0 ? soll : heute;
      if (zielM > 0 && zielM < heute) zielM = heute;   /* v6210 · Zielmiete nie unter der heutigen Miete, auch die eigene */
      sH += heute * 12; sP += plan * 12; sZ += Math.max(plan, zielM) * 12;
      var tdY = zeigeY.map(function (y) {
        var v = jWert(y, i); sum[y] += (v != null ? v : heute) * 12;
        return '<td class="mfh-jahre-v"><input class="mfh-in" inputmode="decimal" data-jw-i="' + i + '" data-jw-y="' + y + '" value="' + (v != null ? esc(String(v).replace('.', ',')) : '') + '" placeholder="' + (ist ? Math.round(ist) : '') + '"></td>';
      }).join('');
      var offenP = soll > 0 || spiel[i] || _jFrei[i];
      var tdP = offenP
        ? '<input class="mfh-in" inputmode="decimal" data-jw-soll="' + i + '" value="' + (soll > 0 ? Math.round(soll) : '') + '" placeholder="wie heute"><input class="mfh-in mfh-jahre-ab" type="month" data-jw-ab="' + i + '" value="' + esc(String(e.soll_ab || '')) + '" title="wirksam ab">'
        : '<span class="mfh-jahre-kein">' + (leer ? 'leer' : 'keine Erhöhung möglich') + '</span> <button type="button" class="mfh-jahre-vj" data-jw-frei="' + i + '">trotzdem eintragen</button>';
      var tdZ = zielM > 0 ? '<b>' + eu(zielM) + '</b><small>' + esc(String(e.ziel_wann || 'bei Mieterwechsel')) + '</small>' : '<span class="mfh-jahre-kein">keine Zielmiete</span>';
      return '<tr><td><b>' + esc(e.nr || String(i + 1)) + '</b> <small>' + esc(e.lage || '') + '</small></td>' + tdY
        + '<td class="mfh-jahre-h">' + (leer ? 'leer' : (ist ? eu(ist) : '–')) + '</td><td class="mfh-jahre-p">' + tdP + '</td><td class="mfh-jahre-z">' + tdZ + '</td></tr>';
    }).join('');
    var fuss = '<tr class="mfh-jahre-sum"><td>Summe im Jahr</td>' + zeigeY.map(function (y) { return '<td class="mfh-jahre-v">' + eu(sum[y]) + '</td>'; }).join('')
      + '<td class="mfh-jahre-h">' + eu(sH) + '</td><td class="mfh-jahre-p">' + eu(sP) + (sP > sH ? ' <small class="mfh-jahre-plus">+' + eu(sP - sH) + '</small>' : '') + '</td>'
      + '<td class="mfh-jahre-z">' + eu(sZ) + (sZ > sP ? ' <small class="mfh-jahre-plus">+' + eu(sZ - sP) + '</small>' : '') + '</td></tr>';
    h.innerHTML = '<details class="mfh-jahre" id="mfh-jahre-det"' + (_jOffen ? ' open' : '') + '><summary>Miete je Wohnung: heute, geplant, Ziel</summary>'
      + '<p class="mfh-leise"><b>Heute</b> ist die Miete aus dem Mietvertrag. <b>Geplant</b> ist die nächste Erhöhung im laufenden Vertrag, mit dem Monat, ab dem sie gilt. Sie rechnet in der Mietentwicklung. <b>Ziel</b> ist die Zielmiete bei Neuvermietung aus der Karte Zielmiete je Wohnung oben. Sie zählt im Zielbild, nicht in der Mietentwicklung.</p>'
      + (_jMeldung ? '<div class="mfh-jahre-ok">' + esc(_jMeldung) + '</div>' : '')
      + '<div class="mfh-scroll"><table class="mfh-jahre-tab"><thead>' + kopf + '</thead><tbody>' + zeilen + fuss + '</tbody></table></div>'
      + (erh.length
        ? '<div class="mfh-jahre-erh"><b>Noch möglich im laufenden Vertrag</b><ul>' + erh.map(function (x) { return '<li>Wohnung ' + esc(x.nr || String(x.i + 1)) + ': von ' + eu(x.ist) + ' auf ' + eu(x.miete) + (x.u559 ? ', darin ' + eu(x.u559) + ' Modernisierungsumlage (§ 559 BGB)' : '') + (x.ab ? ', ab ' + esc(x.abText) : '') + '</li>'; }).join('') + '</ul>'
          + '<button type="button" class="dp-ml-k" data-jw-erh="1">' + (erh.length > 1 ? 'alle ' + erh.length + ' in geplant übernehmen ›' : 'in geplant übernehmen ›') + '</button></div>'
        : '')
      + (Y.length ? '<div style="margin-top:10px"><button type="button" class="mfh-jahre-vj" data-jw-verg="1">' + (_jVerg ? 'vergangene Jahre ausblenden' : 'Vergangene Jahre nachtragen (' + Y.join(', ') + '), nur für den Jahresabgleich der Pilot-Analyse') + '</button>'
        + (_jVerg ? '<span class="mfh-leise"> Trag dort nur ein, was wirklich anders gezahlt wurde, zum Beispiel bei Leerstand. Leer heißt: wie heute.</span>' : '') + '</div>' : '')
      + '</details>';
    _jMeldung = '';
    var det = el('mfh-jahre-det'); if (det) det.addEventListener('toggle', function () { _jOffen = det.open; });
    h.onchange = function (ev) {
      var t = ev.target; if (!t || !t.getAttribute) return;
      if (t.getAttribute('data-jw-soll') != null || t.getAttribute('data-jw-ab') != null) {
        var ei = _arbeit[+(t.getAttribute('data-jw-soll') != null ? t.getAttribute('data-jw-soll') : t.getAttribute('data-jw-ab'))]; if (!ei) return;
        if (t.getAttribute('data-jw-soll') != null) { var sv = jZahl(t.value); ei.soll = sv != null && sv > 0 ? String(Math.round(sv)) : ''; }
        else ei.soll_ab = String(t.value || '');
        zeichnenSumme(); zvZeichnen(); jahreZeichnen(); return;
      }
      if (t.getAttribute('data-jw-y') == null) return;
      var y = +t.getAttribute('data-jw-y'), i = +t.getAttribute('data-jw-i');
      if (window.DpJahresbuch && window.DpJahresbuch.aenderungErlaubt && !window.DpJahresbuch.aenderungErlaubt(y, 'miete')) { jahreZeichnen(); return; }   /* v4016 · Miete festgeschrieben */
      var v = jZahl(t.value); jSetzen(y, i, v != null && v >= 0 ? Math.round(v * 100) / 100 : null); jahreZeichnen();
    };
    h.onclick = function (ev) {
      var t = ev.target && ev.target.closest ? ev.target.closest('[data-jw-verg],[data-jw-frei],[data-jw-erh]') : null; if (!t) return;
      ev.preventDefault();
      if (t.hasAttribute('data-jw-verg')) { _jVerg = !_jVerg; jahreZeichnen(); return; }
      if (t.hasAttribute('data-jw-frei')) { _jFrei[+t.getAttribute('data-jw-frei')] = true; jahreZeichnen(); var f = h.querySelector('[data-jw-soll="' + t.getAttribute('data-jw-frei') + '"]'); if (f) f.focus(); return; }
      var L = jErhoehungen();
      L.forEach(function (x) { var e = _arbeit[x.i]; if (!e) return; e.soll = String(x.miete); if (x.ab && !String(e.soll_ab || '').trim()) e.soll_ab = x.ab; });
      _jOffen = true;
      _jMeldung = L.length + (L.length === 1 ? ' Erhöhung' : ' Erhöhungen') + ' in geplant eingetragen. Mit Übernehmen unten wird gespeichert.';
      zeichnenSumme(); zvZeichnen(); jahreZeichnen();
    };
  }

  function jahreSchreiben() {
    if (!_jGeaendert || !window._currentObjData) return false;
    window._currentObjData._jahre = _jArbeit; _jGeaendert = false;
    try { if (window.DpJahresbuch) window.DpJahresbuch.mountAll(); } catch (x) {}
    try { if (window.DpJahresabgleich) window.DpJahresabgleich.mountAll(); } catch (x) {}
    try { window.dispatchEvent(new CustomEvent('dp:jahre-geaendert')); } catch (x) {}
    return true;
  }
  function jahreOeffnen() {
    _jOffen = true;
    oeffnen(1);
    setTimeout(function () { var d = el('mfh-jahre-det'); if (d) { d.open = true; try { d.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (x) {} } }, 80);
  }

  function zvSetzen(i, qm) {
    var e = _arbeit[i]; if (!e || !(qm > 0)) return;
    e.ziel_qm = qm.toFixed(2).replace('.', ',');
    if (!String(e.ziel_wann || '').trim()) e.ziel_wann = 'bei Neuvermietung';
  }

  /* Schritt 3 — Zustand je Einheit (Vererbung) */
  function schritt3() {
    if (!_arbeit.length) return '<div class="cf-hint">Erst im Schritt „Einheiten" mindestens eine Wohnung anlegen.</div>';
    var kopf = '<tr style="text-align:left;color:#8A8272"><th style="min-width:140px">Einheit</th>'
      + WE_IDS.map(function (id) { return '<th>' + esc(labelVon(id).replace(/^Modernisierung /, '').replace(/ \(.*/, '').replace(/^Verbesserung /, '')) + '</th>'; }).join('') + '<th style="text-align:right">Punkte</th></tr>';
    var zeilen = _arbeit.map(function (e, i) {
      return '<tr><td style="padding:6px 8px 6px 0">' + esc((e.nr ? 'Nr. ' + e.nr : '#' + (i + 1)) + (e.lage ? ' · ' + e.lage : '')) + '</td>'
        + WE_IDS.map(function (id) {
            /* v3265 · die leere Wahl nennt, WAS sie erbt („wie Haus: teilweise erneuert"), grau und kursiv;
               eine eigene Angabe steht normal - so sieht man die Abweichungen ohne die Tabelle darüber */
            var v = (e.mod && e.mod[id]) || '';
            var opts = [['', 'wie Haus: ' + stufeText(_geb[id])]].concat(STUFEN);
            return '<td style="padding:4px 6px 4px 0">' + selHtml('data-mi="' + i + '" data-mk="' + id + '"', v, opts).replace('class="mfh-in mfh-sel"', 'class="mfh-in mfh-sel ' + (v ? 'mfh-eigen' : 'mfh-erbt') + '"') + '</td>';
          }).join('')
        + '<td style="padding:4px 0;text-align:right;font-weight:600" data-punkte="' + i + '">—</td></tr>';
    }).join('');
    /* v3265 · Marcel 09.11.2026: „im Zustand ‚vom Haus geerbt' könnte oben besser aussehen, einfacher
       dargestellt. Muss das da überhaupt hin oder ist das sonst schon ersichtlich?" Gemessen: die
       Tabelle (v3252) wiederholte nur die Auswahl aus dem Reiter Gebäude, acht Spalten, auf dem Handy
       quer zu scrollen. Entschieden: EINE Zeile („vom Haus: Dach teilweise · … · 8 Punkte") mit „Details"
       zum Aufklappen; je Einheit nennt die leere Wahl den geerbten Wert selbst. Nur gelesen. */
    var _gp = 0; GEB_IDS.concat(WE_IDS).forEach(function (id) { _gp += punkteVon(id, _geb[id] || '0'); });
    var _kurz = function (id) { var v = String(_geb[id] || '0'); return gewerkKurz(id) + ' ' + (v === 'v' ? 'erneuert' : (v === 'h' ? 'teilweise' : 'nicht mod.')); };
    var erbe = '<details class="mfh-erbe-kurz"><summary><span class="mfh-erbe-zeile"><b>Vom Haus:</b> '
      + esc(GEB_IDS.map(_kurz).join(' · ')) + ' <span class="mfh-leise">· Vorgabe je Wohnung: ' + esc(WE_IDS.map(_kurz).join(' · ')) + '</span>'
      + ' · <b>' + Math.min(20, _gp) + ' Punkte</b></span><span class="mfh-erbe-mehr">Details</span></summary>'
      + '<div class="mfh-scroll"><table class="mfh-erbe"><thead><tr>'
      + GEB_IDS.map(function (id) { return '<th>' + esc(gewerkKurz(id)) + '</th>'; }).join('')
      + WE_IDS.map(function (id) { return '<th class="mfh-erbe-v">' + esc(gewerkKurz(id)) + '</th>'; }).join('')
      + '</tr></thead><tbody><tr>'
      + GEB_IDS.map(function (id) { return '<td>' + esc(stufeText(_geb[id])) + '</td>'; }).join('')
      + WE_IDS.map(function (id) { return '<td class="mfh-erbe-v">' + esc(stufeText(_geb[id])) + '</td>'; }).join('')
      + '</tr></tbody></table></div><p class="mfh-leise" style="margin:6px 0 0">Ändern im Reiter <b>Gebäude</b>. Dach, Außenwand, Leitungen und Heizung gelten immer für alle Einheiten, die Vorgabe je Wohnung gilt, bis du sie unten änderst.</p></details>';
    return intro('Nur Wohnungen anfassen, die vom Haus abweichen, grau und kursiv steht, was vom Haus kommt.',
        'Dach, Außenwand, Leitungen und Heizung kommen immer vom Haus. Fenster, Bäder, Innenausbau und Grundriss stehen auf der Vorgabe des Hauses, bis du sie für eine Einheit änderst, die Punkte je Einheit rechnen sofort mit.')
      + erbe
      + blatt('Je Einheit ausfüllen', '<div class="mfh-scroll"><table class="mfh-tab mfh-tab-zustand" style="font-size:12.5px"><thead>' + kopf + '</thead><tbody>' + zeilen + '</tbody></table></div>', 'nur Abweichungen');
  }

  /* Schritt 4 — Ergebnis */
  /* v1458 · dieselbe Auswertung fuer das Modal (Arbeitsstand) und fuer den
     Bankbericht (gespeicherter Stand) — eine Rechnung, zwei Aufrufer. */
  function auswerten(list, geb) {
    var s = summe(list), gp = 0;
    GEB_IDS.concat(WE_IDS).forEach(function (id) { gp += punkteVon(id, geb[id] || '0'); });
    /* v2095: die Rangfolge fuer Stichtag/kernsaniert EINMAL holen, nicht
       je Einheit - collectData() liest das ganze Formular. */
    /* ══ v2483 · EINE RESTNUTZUNGSDAUER FUER DAS HAUS ══════════════════
       HIER STAND: je Einheit eine eigene RND (calcAll mit den Punkten der
       Einheit) und als „Gebaeude gesamt" der flaechengewichtete MITTELWERT
       dieser RNDs. Gemessen an Westerfeldstr. 140 (20.10.2026):

         Mieterliste / Konfigurator   35 J.  (7 Punkte aus den Einheiten)
         Wertpotenzial / Ertragswert  32 J.  (6 Punkte aus dem Feld mod_punkte)

       Zwei Punktzahlen fuer dasselbe Gebaeude: der Konfigurator fuehrt
       Fenster „teilweise erneuert" (1 P.), der Reiter Objekt „> 20 Jahre"
       (0 P.) - und die Fenster gehen als Wohnungs-Gewerk NICHT ins Objekt
       zurueck (inObjektZurueck nimmt nur die vier Gebaeude-Gewerke).

       Anlage 2 ImmoWertV bewertet das GEBAEUDE: eine Punktzahl, eine RND.
       Die Punkte des Hauses sind die flaechengewichteten Punkte der
       Einheiten (`hausPunkte`, ganze Punkte wie die Tabelle der Anlage 2);
       dieselbe Zahl geht ins Feld mod_punkte und damit in Marktbericht,
       Ertragswert, Wertpotenzial und Zinssatz-Abfrage. Die RND des Hauses
       kommt aus `hausRnd` - vom Marktbericht-Dienst (GND aus dem Modell des
       Liegenschaftszinssatzes), sonst aus demselben Anlage-2-Kern hier. Eine
       eigene RND je Einheit gibt es nicht mehr. */
    var zeilen = list.map(function (e) {
      var p = punkteEinheit(e, geb), fl = zahl(e.wfl);
      return { e: e, fl: fl, punkte: p.punkte, geerbt: p.geerbt };
    });
    var flSum = zeilen.reduce(function (a, z) { return a + z.fl; }, 0);
    var pGew = flSum > 0 ? zeilen.reduce(function (a, z) { return a + z.punkte * z.fl; }, 0) / flSum
      : (zeilen.length ? zeilen.reduce(function (a, z) { return a + z.punkte; }, 0) / zeilen.length : 0);
    var hp = Math.min(20, Math.round(pGew));
    /* v2540 · Quelle „acht Felder": die Punkte des Feldes mod_punkte (leer = geschaetzt) */
    if (modQuelle() === 'felder') {
      var _mpF = parseInt(el('mod_punkte') && el('mod_punkte').value, 10);
      hp = isFinite(_mpF) ? _mpF : null;
    }
    var hr = zeilen.length ? hausRnd(hp) : null;
    return { s: s, gebPunkte: Math.min(20, gp), zeilen: zeilen, punkteGew: pGew, hausPunkte: hp,
             rndGew: hr && hr.jahre > 0 ? hr.jahre : 0, rndInfo: hr };
  }

  /* v2483 · Die Punkte des Hauses aus dem GESPEICHERTEN Stand der Einheiten.
     null, wenn die Objektart keine Einheiten fuehrt oder keine erfasst sind -
     dann gilt das Feld mod_punkte (Reiter Objekt) wie bisher. */
  /* v2540 · Marcel 20.10.2026 (Rest aus v2483): „konfigurierbar machen". Je Objekt
     waehlbar, woher die Modernisierungspunkte beim MFH kommen: aus den Einheiten
     (Vorgabe, flaechengewichtet) oder aus den acht Feldern im Reiter Objekt.
     Merker: verstecktes Feld mod_quelle ('' = einheiten, 'felder'). */
  function modQuelle() {
    var f = el('mod_quelle');
    return (f && f.value === 'felder') ? 'felder' : 'einheiten';
  }
  function hatEinheiten() {
    var art = (el('objart') && el('objart').value) || '';
    return artErlaubt(art) && !!((daten().einheiten || []).length);   /* D3 */
  }
  function hausPunkte() {
    var art = (el('objart') && el('objart').value) || '';
    if (!artErlaubt(art)) return null;   /* D3 · ohne Einheiten folgt unten return null */
    if (modQuelle() === 'felder') return null;   /* v2540 · dann gilt das Feld mod_punkte */
    var d = daten(), list = d.einheiten || [];
    if (!list.length) return null;
    var geb = d.gebaeude || {}, fl = 0, sp = 0, sn = 0;
    list.forEach(function (e) { var p = punkteEinheit(e, geb).punkte, f = zahl(e.wfl); fl += f; sp += p * f; sn += p; });
    var g = fl > 0 ? sp / fl : sn / list.length;
    return { punkte: Math.min(20, Math.round(g)), gewichtet: Math.round(g * 10) / 10, einheiten: list.length,
             herkunft: 'Einheiten flächengewichtet (MFH-Konfigurator)' };
  }

  /* v2483 · Die RND des Hauses. Erst die Antwort des Marktbericht-Dienstes
     (objekt-reiter.js legt sie als window._dpHausRnd ab - GND aus dem Modell
     des Liegenschaftszinssatzes, derselbe Weg wie der Bericht), wenn sie zu
     DIESEN Punkten und diesem Baujahr gehoert; sonst derselbe Anlage-2-Kern
     im Browser (GND nach Anlage 1, Stichtag heute wie der Bericht). */
  function hausRnd(punkte) {
    var bj = zahl(el('baujahr') && el('baujahr').value);
    var D = window._dpHausRnd;
    if (D && D.rnd != null && Number(D.punkte) === Number(punkte) && Number(D.baujahr) === bj
        && (D.key || null) === ((typeof window._currentObjKey === 'string' && window._currentObjKey) || null)) {
      return { jahre: Number(D.rnd), gnd: D.gnd || null, quelle: 'marktbericht', gnd_quelle: D.gnd_quelle || null,
               stichtag: new Date().toISOString().slice(0, 10), stichtag_herkunft: 'heute (Verkehrswert-Stichtag)' };
    }
    var r = rndFuer(punkte, rndBasis());
    if (r) r.quelle = 'browser';
    return r;
  }
  function ergebnisDaten() { return auswerten(_arbeit, _geb); }
  /* Fuer Bankunterlagen und PDF: aus dem GESPEICHERTEN Stand. */
  function berichtDaten() {
    var d = daten(), list = d.einheiten || [];
    if (!list.length) return null;
    var r = auswerten(list, d.gebaeude || {});
    r.sollAbJahr = d.sollAbJahr || null;
    r.aufgeteilt = !!d.aufgeteilt;
    r.geerbteGewerke = GEB_IDS.concat(WE_IDS).map(function (id) { return { id: id, label: labelVon(id), stufe: (d.gebaeude || {})[id] || '0', punkte: punkteVon(id, (d.gebaeude || {})[id] || '0') }; });
    return r;
  }
    function schritt4() {
    if (!_arbeit.length) return '<div class="cf-hint">Noch keine Einheit erfasst.</div>';
    var d = ergebnisDaten();
    var rows = d.zeilen.map(function (z) {
      return '<tr><td style="padding:5px 8px 5px 0">' + esc((z.e.nr ? 'Nr. ' + z.e.nr : '') + (z.e.lage ? ' · ' + z.e.lage : '')) + '</td>'
        + '<td style="text-align:right;padding:5px 8px">' + (z.fl ? Math.round(z.fl) + ' m²' : '—') + '</td>'
        + '<td style="text-align:right;padding:5px 0 5px 8px">' + z.punkte + ' P.<span style="color:#8A8272;font-size:11px">' + (z.geerbt === WE_IDS.length ? ' · ganz geerbt' : (z.geerbt ? ' · ' + z.geerbt + ' geerbt' : ' · eigen')) + '</span></td>'
        + '</tr>';
    }).join('');
    /* v2483 · eine RND fuer das Haus (siehe auswerten) - die Spalte je Einheit ist weg */
    var opt = d.hausPunkte, r = Math.round(d.rndGew);
    /* v3252 · zwei Karten: je Einheit, dann das Haus mit dem, was ins Objekt geht */
    return intro('Punkte je Einheit und für das ganze Haus, mit <b>Übernehmen</b> gehen sie ins Objekt.',
        'Gerechnet mit dem Punktraster der Anlage 2 aus dem RND-Kern (DealPilotRND ' + ((window.DealPilotRND && window.DealPilotRND.VERSION) || '') + '). Die Zahl ist indikativ, den Nachweis fürs Finanzamt liefert ein Gutachten. '
        + 'Die Punkte des Hauses sind flächengewichtet aus den Einheiten, daraus folgt eine Restnutzungsdauer für das ganze Gebäude.')
      + blatt('Je Einheit', '<table class="mfh-erg-tab" style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr style="text-align:left;color:#8A8272;font-size:11px"><th>Einheit</th><th style="text-align:right">Fläche</th><th style="text-align:right">Anlage 2</th></tr></thead><tbody>' + rows + '</tbody></table>')
      + blatt('Haus gesamt', '<div class="mfh-erg-haus">'
      + '<b>Gebäude gesamt:</b> ' + d.punkteGew.toFixed(1).replace('.', ',') + ' Punkte flächengewichtet, angesetzt <b>' + opt + ' Punkte</b>'
      + (r > 0 ? ' · Restnutzungsdauer des Gebäudes <b>' + r + ' Jahre</b>' : '')
      + (d.s.hatSoll ? '<div style="margin-top:8px;display:flex;gap:8px;align-items:center;flex-wrap:wrap">Soll-Miete wirkt ab Jahr '
        + '<input class="mfh-in mfh-sm" id="mfh-soll-jahr" type="text" inputmode="numeric" value="' + esc(String(daten().sollAbJahr || '')) + '" placeholder="z. B. 2028">'
        /* v2410 - Kalenderjahr ODER Jahr der Mietentwicklung; ab 1900 gilt
           der Wert als Kalenderjahr (mietentwicklung.js, sollJahr()). Beide
           Bielefelder MFH trugen 2027/2028 - als Index gelesen griff die
           Soll-Miete nie. */
        + '<span style="font-size:12px;color:#6B6356">(Kalenderjahr wie 2028 oder Jahr der Mietentwicklung wie 3; leer = kein Sprung)</span></div>' : '')
      + '<div style="margin-top:8px;display:grid;gap:6px">'
      + '<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="mfh-uep" checked> Modernisierungsgrad ins Objekt übernehmen (<b>' + opt + ' Punkte</b>, gilt dann für Marktbericht, Ertragswert und Wertpotenzial)</label>'
      + (r > 0 ? '<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="mfh-uer"> Restnutzungsdauer <b>' + r + ' Jahre</b> in die AfA übernehmen (eigener Satz ' + (100 / r).toFixed(2).replace('.', ',') + ' %)</label>' : '')
      + '</div></div>'   /* Ende Haken-Raster und .mfh-erg-haus */
      /* ── v2095a · DIE ZAHL TRÄGT IHREN STICHTAG ──────────────────────
       * Die Restnutzungsdauer hängt am Stichtag: sieben Jahre Unterschied
       * ergeben rund 1,7 Jahre RND (am echten Kern gemessen). Bis v2095
       * war der Stichtag auf HEUTE festgenagelt und stand nirgends — die
       * Zahl sah damit aus, als gelte sie zeitlos.
       *
       * `rndInfo` reist seit v2095 an jeder Zeile mit. Hier wird sie
       * gezeigt, weil jede Zahl ihre Herkunft trägt. Alle Zeilen haben
       * denselben Stichtag (eine Basis je Auswertung), also steht er
       * einmal unter der Tabelle statt elfmal darin. */
      + (function () {
          var i = d.rndInfo;   /* v2483 · die RND des Hauses */
          if (!i || !i.stichtag) return '';
          return '<div class="cf-hint" style="margin-top:6px">Stichtag <b>'
            + esc(i.stichtag.split('-').reverse().join('.')) + '</b>'
            + (i.stichtag_herkunft ? ' — ' + esc(i.stichtag_herkunft) : '')
            + ' · GND ' + esc(String(i.gnd)) + ' Jahre'
            + (i.quelle === 'marktbericht' ? (i.gnd_quelle === 'register' ? ' aus dem Modell des Liegenschaftszinssatzes' : ' nach Anlage 1 ImmoWertV') + ' · gerechnet vom Marktbericht-Dienst wie Bericht und Wertpotenzial' : '')
            + (i.kernsaniert ? ' · Kernsanierung angesetzt' : '')
            + '</div>';
        })()
      , 'geht ins Objekt')   /* v3265 · hier stand ein '</div>' zu viel (die Karte schliesst blatt() selbst; gemessen mit der DOM-Attrappe: 6 auf, 7 zu) · v3252 · Ende der Karte „Haus gesamt"; der Satz zum RND-Kern steht unter „Mehr" */
      + aufteilungKarte();   /* v3265 */
  }
  /* v3265 · SUMME NACH AUFTEILUNG im Reiter Ergebnis, mit führendem Verfahren benannt. Nur gezeigt:
     gerechnet hat der Marktbericht-Dienst (PotenzialService, Aufteilerwert) - dieselbe Zahl wie in
     Pilot-Analyse und PDF. Nur mit dem Haken „In Wohnungseigentum aufgeteilt". */
  function aufteilungKarte() {
    if (!_weg) return '';
    var P = window.DpPotenzial;
    if (!P || typeof P.ergebnis !== 'function') return '';
    var o = { einheiten: _arbeit, gebaeude: _geb, aufgeteilt: _weg, aufteilungskosten: _auftK, haus_massnahmen: _hausM };
    var r = null; try { r = P.ergebnis(o); } catch (x) { r = null; }
    var A = r && r.verfuegbar ? r.aufteilung : null;
    var knopf = '<button type="button" class="btn btn-outline btn-sm" id="mfh-erg-rechnen">Werte rechnen</button>';
    if (!A || !A.je_stufe || !A.je_stufe.bestand) {
      return blatt('Wert nach Aufteilung', '<p class="mfh-leise" style="margin:0 0 8px">'
        + (P.ergebnisVeraltet && P.ergebnisVeraltet() ? 'Die Angaben haben sich geändert. ' : '')
        + 'Je Wohnung der Vergleichswert (führend) und der Ertragswert als Eigentumswohnung (stützend), summiert gegen das Haus als Ganzes, gerechnet vom Marktbericht-Dienst wie Bericht Stufe 3 (kein Kontingent). Braucht eine Soll-Miete oder ein Zielbild an mindestens einer Wohnung.</p>' + knopf, 'Bestand');
    }
    var T = A.aufteiler && A.aufteiler.bestand, S = A.je_stufe.bestand, H = r.haus && r.haus.bestand;
    var e0 = function (v) { return v != null && isFinite(v) ? eur(v) : '—'; };
    var zl = function (t, v, cls) { return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + t + '</td><td class="mfh-zahl">' + v + '</td></tr>'; };
    var pot = T || S;
    return blatt('Wert nach Aufteilung', '<table class="mfh-erg-tab mfh-auft-tab"><tbody>'
      + zl('Haus als Ganzes (Ertragswert)', e0(H && H.wert))
      + (T ? zl('Summe nach Aufteilung · <b>' + esc(T.bezeichnung || 'Vergleichswert') + '</b> <small>führend</small>', e0(T.summe) + (T.vollstaendig ? '' : '*')) : '')
      + zl('Summe der Ertragswerte als Eigentumswohnung <small>' + (T ? 'stützend' : 'führend') + '</small>', e0(S.summe) + (S.vollstaendig ? '' : '*'))
      + zl('− Kosten der Aufteilung', e0(-A.kosten_eur))
      + zl(T ? 'Aufteilerwert' : 'Summe nach Aufteilung', e0(T ? T.wert : S.summe - A.kosten_eur), 'mfh-summe-z')
      + zl('Aufteilungspotenzial', pot.potenzial < 0 ? 'kein Potenzial' : '+' + e0(pot.potenzial), 'mfh-summe-z')
      + '</tbody></table>'
      + (A.aufteiler_gesperrt ? '<p class="mfh-leise" style="margin:6px 0 0;color:#B8625C">' + esc(A.aufteiler_gesperrt.grund) + '</p>' : '')
      + ((T && !T.vollstaendig) || !S.vollstaendig ? '<p class="mfh-leise" style="margin:6px 0 0">* nicht für jede Wohnung ein Wert.</p>' : '')
      /* v3322 · Marcel 12.11.2026 „auch unter Einheiten": je Wohnung der führende Wert (derselbe Baustein wie Pilot-Analyse) */
      + (T && P.wertJeWohnungHtml ? (function () { try { return P.wertJeWohnungHtml(r, P.modell(o)); } catch (x) { return ''; } })() : '')
      + '<p class="mfh-leise" style="margin:6px 0 8px">Stufe Bestand. Mieterhöhung und Zielbild: Pilot-Analyse › Ankauf · Soll · Zielbild und PDF.</p>' + knopf, 'Bestand');
  }

  function koerper() { return [schritt1, schritt2, schritt3, schritt4][_schritt](); }
  function zeichnen() {
    var b = el('mfh-body'); if (!b) return;
    b.innerHTML = koerper();
    /* v3252 · Reiter als Mono-Versalien mit Goldstrich (Klassen statt Inline-Stil); data-s bleibt */
    el('mfh-schritte').innerHTML = SCHRITTE.map(function (t, i) {
      return '<button type="button" data-s="' + i + '" class="mfh-reiter' + (i === _schritt ? ' aktiv' : '') + '"' + (i === _schritt ? ' aria-current="step"' : '') + '><span class="mfh-reiter-n">' + (i + 1) + '</span>' + t + '</button>';
    }).join('');
    el('mfh-zurueck').style.visibility = _schritt === 0 ? 'hidden' : 'visible';
    el('mfh-weiter').textContent = _schritt === SCHRITTE.length - 1 ? 'Übernehmen' : 'Weiter ›';
    zeichnenSumme(); punkteZeigen(); hausBinden(); zvZeichnen();   /* v3130 */
    try { jahreZeichnen(); } catch (x) { try { console.warn('[v3860] Jahre je Wohnung', x); } catch (y) {} }
    var neu = el('mfh-neu'); if (neu) neu.onclick = function () { _arbeit.push({ nr: String(_arbeit.length + 1), art: standardArt(), status: 'vermietet' }); zeichnen(); };
    abwBinden();   /* v5260f3 */
  }
  /* v2966 · N80 · Chips und Kosten der Hausmassnahmen (dieselbe Bedienung wie je Wohnung) */
  function hausSumme() {
    var h = el('mfh-haus-sum'); if (!h) return;
    var k = _hausM.reduce(function (a, m) { return a + zahl(m.k); }, 0);
    h.textContent = _hausM.length ? 'Am Haus: ' + _hausM.length + ' Maßnahme' + (_hausM.length === 1 ? '' : 'n') + ' · ' + Math.round(k).toLocaleString('de-DE') + ' €, in den Kosten der Wohnungen nach Fläche enthalten.' : 'Keine Maßnahme am ganzen Haus.';
  }
  function hausBinden() {
    var host = el('mfh-haus-mass'), P = window.DpPotenzial;
    if (!host || !P || typeof P.massnahmenBinden !== 'function') return;
    P.massnahmenBinden(host, _hausM, { geb: _geb, fuerHaus: true, geaendert: function () { hausSumme(); zeichnenSumme(); } });
    hausSumme();
  }
  function punkteZeigen() {
    var g = el('mfh-geb-p');
    if (g) { var p = 0; GEB_IDS.concat(WE_IDS).forEach(function (id) { p += punkteVon(id, _geb[id] || '0'); }); g.textContent = Math.min(20, p); }
    _arbeit.forEach(function (e, i) { var t = document.querySelector('[data-punkte="' + i + '"]'); if (t) t.textContent = punkteEinheit(e, _geb).punkte + ' P.'; });
  }


  /* ═══ v1621 · DIE MARKE, EINMAL RICHTIG ══════════════════════════════
     Der Konfigurator trug 56 Inline-Stile und keine Klasse. Jetzt
     dieselbe Huelle wie das Einstellungs-Modal: Obsidian-Brandbar oben,
     goldener Rahmen, weisse Flaeche. Die Werte kommen aus den
     Whitelabel-Tokens, nicht aus festem Gold - ein Mandant faerbt das
     Modal damit mit um. */
  function stilEinhaengen() {
    if (document.getElementById('mfh-stil-v2')) return;
    var s = document.createElement('style');
    s.id = 'mfh-stil-v2';
    s.textContent = [
      /* ══ v2021b · DAS WOHNUNGSFENSTER ══════════════════════════
         Im selben Stilblock wie der Konfigurator - ein Fenster in
         einem zweiten Blatt faellt beim naechsten Umbau als erstes
         auseinander. Das Raster ohne feste Spaltenzahl: dieselbe
         Lehre wie v2005/v2006, ein 1fr mit fester Zahl waechst aus
         dem Fenster heraus statt umzubrechen. */
      '#mfh-we-ov .mfh-we-karte{background:#fff;border-radius:14px;max-width:860px;width:100%;',
      '  max-height:92vh;display:flex;flex-direction:column;overflow:hidden;color:#2A2727;',
      '  font-family:Inter,sans-serif;box-shadow:0 24px 70px rgba(0,0,0,.34);',
      '  border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 34%, transparent)}',
      '#mfh-we-ov .mfh-we-kopf{display:flex;align-items:center;justify-content:space-between;',
      '  padding:14px 18px;border-bottom:1px solid rgba(42,39,39,.10);font-size:15px}',
      '#mfh-we-ov .mfh-we-kopf button{border:0;background:transparent;font-size:18px;cursor:pointer;color:#8A8272}',
      '#mfh-we-ov .mfh-we-leib{padding:16px 18px;overflow:auto}',
      '#mfh-we-ov h4{font:600 12px/1.2 "Space Grotesk",sans-serif;letter-spacing:.09em;',
      '  text-transform:uppercase;color:var(--wl-9a7f33, #9a7f33);margin:20px 0 8px}',
      '#mfh-we-ov h4:first-child{margin-top:0}',
      '#mfh-we-ov .mfh-we-raster{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px 14px}',
      '#mfh-we-ov .mfh-we-f{display:flex;flex-direction:column;gap:4px;font-size:12.5px;min-width:0}',
      '#mfh-we-ov .mfh-we-f.mfh-we-breit{grid-column:1/-1}',
      '#mfh-we-ov .mfh-we-f span{color:#6B6356;font-size:11.5px}',
      '#mfh-we-ov .mfh-we-f input,#mfh-we-ov .mfh-we-f select{width:100%;box-sizing:border-box;',
      '  border:1px solid #E6E0D3;border-radius:8px;padding:7px 9px;font-size:13px;background:#fff;color:#2A2727}',
      '#mfh-we-ov .mfh-we-f input:focus,#mfh-we-ov .mfh-we-f select:focus{outline:0;',
      '  border-color:var(--wl-c9a84c, #C9A84C)}',
      '#mfh-we-ov .mfh-we-hint{font-size:11.5px;color:#8A8272;margin:0 0 8px;line-height:1.5}',
      /* v2025 - die Annahme-Warnung bei Indexmiete. Gold, nicht rot:
         es ist kein Fehler, nur eine Zahl mit anderer Herkunft. */
      '#mfh-we-ov .mfh-we-warn{font-size:12px;line-height:1.55;margin:0 0 10px;padding:9px 12px;',
      /* v2029 - war `rgba(201,168,76,.12)`. Der Gold-Audit zaehlt das
         zu Recht als hartes Gold: beim Mandanten bliebe dieses Feld
         DealPilot-golden, waehrend alles andere umfaerbt. */
      '  border-radius:9px;background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 12%, transparent);color:#8a6d1f;',
      '  border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 40%, transparent)}',
      '#mfh-we-ov .mfh-we-haken{display:flex;align-items:center;gap:8px;font-size:12.5px;margin:0 0 10px;cursor:pointer}',
      '#mfh-we-ov .mfh-we-bilder{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 10px}',
      '#mfh-we-ov .mfh-we-bild{position:relative;display:inline-block}',
      '#mfh-we-ov .mfh-we-bild img{width:96px;height:72px;object-fit:cover;border-radius:8px;border:1px solid #E6E0D3;display:block}',
      '#mfh-we-ov .mfh-we-bild button{position:absolute;top:-6px;right:-6px;width:20px;height:20px;',
      '  border-radius:50%;border:1px solid #E6E0D3;background:#fff;color:#B8625C;cursor:pointer;',
      '  font-size:11px;line-height:1;padding:0}',
      '#mfh-we-ov .mfh-we-fuss{padding:12px 18px;border-top:1px solid rgba(42,39,39,.10);text-align:right}',
      /* v2430 · Bloecke wie in der freigegebenen Vorlage: Mietvertrag, Soll (blau), Zielbild (gruen), Ertragswert (Gold) */
      '#mfh-we-ov .mfh-we-kopf .mfh-we-unter{display:block;font-size:12px;color:#8A8272;font-weight:400;margin-top:2px}',
      '#mfh-we-ov .mfh-we-blk{border:1px solid #EFE7D6;border-radius:12px;padding:12px 14px;margin:0 0 12px;display:grid;gap:10px}',
      '#mfh-we-ov details.mfh-we-eigen>summary{cursor:pointer;font-size:12.5px;color:#6B6356;padding:4px 0}',
      '#mfh-we-ov details.mfh-we-eigen[open]>summary{margin-bottom:8px}',
      '#mfh-we-ov .mfh-we-blk-t{display:flex;align-items:center;gap:8px;font:600 11.5px/1.2 "JetBrains Mono",monospace;letter-spacing:.1em;text-transform:uppercase;color:#6B6356}',
      '#mfh-we-ov .mfh-we-blk-t::before{content:"";width:8px;height:8px;border-radius:2px;background:#8A8272;flex:0 0 auto}',
      '#mfh-we-ov .mfh-we-blk.soll .mfh-we-blk-t{color:#3d6fa8}#mfh-we-ov .mfh-we-blk.soll .mfh-we-blk-t::before{background:#3d6fa8}',
      '#mfh-we-ov .mfh-we-blk.ziel .mfh-we-blk-t{color:#2f7d55}#mfh-we-ov .mfh-we-blk.ziel .mfh-we-blk-t::before{background:#2f7d55}',
      '#mfh-we-ov .mfh-we-blk.ew .mfh-we-blk-t{color:var(--wl-9a7f33, #9a7f33)}#mfh-we-ov .mfh-we-blk.ew .mfh-we-blk-t::before{background:var(--wl-c9a84c, #C9A84C)}',
      '#mfh-we-ov .mfh-we-blk.soll{border-color:color-mix(in srgb,#3d6fa8 22%,#EFE7D6)}#mfh-we-ov .mfh-we-blk.ziel{border-color:color-mix(in srgb,#2f7d55 22%,#EFE7D6)}',
      '#mfh-we-ov .mfh-we-kann{font:500 10.5px "JetBrains Mono",monospace;letter-spacing:0;text-transform:none;color:#2f7d55;border:1px solid #2f7d55;border-radius:999px;padding:1px 7px}',
      '#mfh-we-ov .mfh-we-kv{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px 14px}',
      '#mfh-we-ov .mfh-we-kv div{display:grid;gap:1px}#mfh-we-ov .mfh-we-kv span,#mfh-we-ov .mfh-we-ew3 span{font-size:11.5px;color:#8A8272}',
      '#mfh-we-ov .mfh-we-kv b{font:500 14px Inter,sans-serif;font-variant-numeric:tabular-nums}',
      '#mfh-we-ov .c-soll{color:#3d6fa8}#mfh-we-ov .c-ziel{color:#2f7d55}',
      '#mfh-we-ov .mfh-we-ew3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:0 0 8px}',
      '#mfh-we-ov .mfh-we-ew3 div{border:1px solid #EFE7D6;border-radius:8px;padding:8px 10px;display:grid;gap:1px}',
      '#mfh-we-ov .mfh-we-ew3 b{font:600 15px "Space Grotesk",sans-serif;font-variant-numeric:tabular-nums}',
      '@media(max-width:480px){#mfh-we-ov .mfh-we-ew3{grid-template-columns:minmax(0,1fr)}}',
      '#mfh-we-ov .mfh-we-schalter{display:inline-flex;border:1px solid #E6E0D3;border-radius:999px;overflow:hidden;width:fit-content}',
      '#mfh-we-ov .mfh-we-schalter button{font:500 12px "JetBrains Mono",monospace;background:#fff;color:#6B6356;border:0;padding:6px 12px;cursor:pointer}',
      '#mfh-we-ov .mfh-we-schalter button[aria-pressed="true"]{background:var(--wl-c9a84c, #C9A84C);color:#050505}',
      '#mfh-we-ov .mfh-we-schalter button:disabled{opacity:.45;cursor:not-allowed}',
      '#mfh-we-ov .mfh-we-ergebnis .mfh-we-hint:last-child{margin-bottom:0}',
      '#mfh-modal .mfh-det{border:1px solid var(--wl-c9a84c, #C9A84C);background:#fff;border-radius:6px;padding:5px 8px;cursor:pointer;color:var(--wl-9a7f33, #9a7f33);font:500 12px Inter,sans-serif}',
      '#mfh-modal .mfh-det.mit-plan{background:color-mix(in srgb,#2f7d55 8%,#fff);border-color:#2f7d55;color:#2f7d55}',
      '#mfh-modal .mfh-tag{font:500 10px "JetBrains Mono",monospace;color:#8A8272;margin-top:2px}',
      '@media(max-width:560px){#mfh-we-ov .mfh-we-raster{grid-template-columns:minmax(0,1fr)}}',
      '#mfh-modal .mfh-karte{background:#fff;border-radius:14px;max-width:1180px;width:100%;',
      '  max-height:92vh;display:flex;flex-direction:column;position:relative;',
      '  overflow:hidden;color:#2A2727;font-family:Inter,sans-serif;',
      '  border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 34%, transparent);',
      '  box-shadow:0 24px 60px rgba(7,7,7,.32)}',
      /* v1628 · Die selbstgebaute Brandbar (::before/::after) ist raus -
         der echte .dp-modal-topband steht jetzt im Markup. */
      '#mfh-modal .mfh-kopf{padding:10px 24px 4px}',
      '#mfh-modal .mfh-kopf h3{margin:2px 0 10px;font:600 20px/1.3 "Space Grotesk",sans-serif;color:#070707}',
      '#mfh-modal .mfh-body{overflow:auto;padding:12px 24px;flex:1 1 auto}',
      '#mfh-modal .mfh-fuss{padding:10px 24px;border-top:1px solid #EFEBE3;font-size:13px}',
      '#mfh-modal .mfh-knoepfe{padding:12px 24px 18px;display:flex;gap:8px;flex-wrap:wrap;',
      '  border-top:1px solid #EFEBE3;background:#FDFCFA}',
      /* Der Hauptknopf traegt Obsidian, die Nebenknoepfe den goldenen
         Rahmen - dieselbe Ordnung wie ueberall sonst. */
      '#mfh-modal .mfh-haupt{background:#070707;color:#fff;border:1px solid #070707}',
      '#mfh-modal .mfh-haupt:hover{background:#2A2727}',
      '#mfh-modal table th{font:600 11px/1.4 "JetBrains Mono",monospace;letter-spacing:.04em;',
      '  text-transform:uppercase;color:var(--wl-9a7f33, #9a7f33)}',
      /* ── Felder: dieselbe Handschrift wie .set-modal-v2 ────────────
         Rahmen, Radius, Fokus und der goldene Pfeil des BMF-Rechners.
         Nur das Polster ist kleiner (5/8 statt 9/12): diese Felder
         stehen in einer Tabellenzeile, nicht in einem Formular. */
      '#mfh-modal .mfh-in{background:#fff;color:var(--ch, #2A2727);',
      '  border:1px solid var(--border, #E6E0D3);border-radius:8px;',
      '  padding:5px 8px;font:13px/1.35 Inter,sans-serif;box-sizing:border-box;',
      '  transition:border-color .15s ease, box-shadow .15s ease}',
      '#mfh-modal .mfh-in:focus{outline:none;',
      '  border-color:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 60%, transparent);',
      '  box-shadow:0 0 0 3px color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 12%, transparent)}',
      '#mfh-modal .mfh-in::placeholder{color:rgba(42,39,39,.38)}',
      /* Vier Stufen statt acht Einzelbreiten - erst dadurch stehen die
         Spalten untereinander. */
      /* v1628 · Keine festen Breiten mehr. Das Feld fuellt SEINE ZELLE,
         und die Zelle bekommt ihren Anteil aus dem colgroup. So passt
         sich alles der Modalbreite an - vorher gab die Summe der
         Feldbreiten die Tabellenbreite vor, und die war groesser als
         das Modal. */
      '#mfh-modal .mfh-in{width:100%;min-width:0}',
      '#mfh-modal .mfh-xs,#mfh-modal .mfh-sm{text-align:right}',
      '#mfh-modal .mfh-jahre{margin:14px 0 4px;border:1px solid #EFE7D6;border-radius:10px;padding:10px 12px;background:#fff}',
      '#mfh-modal .mfh-jahre>summary{cursor:pointer;font:600 13px "Space Grotesk",sans-serif;color:#2A2727}',
      '#mfh-modal .mfh-jahre-tab{border-collapse:collapse;font-size:12.5px;font-variant-numeric:tabular-nums;min-width:100%}',
      '#mfh-modal .mfh-jahre-tab th{font:500 10.5px "JetBrains Mono",monospace;color:#7A7370;text-align:left;padding:4px 6px;vertical-align:bottom}',
      '#mfh-modal .mfh-jahre-tab td{padding:4px 6px;border-top:1px solid #F1ECE1;white-space:nowrap}',
      '#mfh-modal .mfh-jahre-tab input{width:84px;min-height:32px}',
      '#mfh-modal .mfh-jahre-vj{display:block;margin-top:3px;border:0;background:none;padding:0;font:400 10.5px Inter,sans-serif;color:#2f7d55;text-decoration:underline;cursor:pointer}',
      '#mfh-modal .mfh-jahre-sum td{font-weight:600}',
      '#mfh-modal .mfh-jahre-gr{font:600 10px "JetBrains Mono",monospace;letter-spacing:.08em;text-transform:uppercase;color:#7A7370;border-bottom:1px solid #EFE7D6}',
      '#mfh-modal .mfh-jahre-h{background:#FBF6E9}',
      '#mfh-modal .mfh-jahre-p{background:#EEF6F1}',
      '#mfh-modal .mfh-jahre-p input{width:76px;margin-right:4px}#mfh-modal .mfh-jahre-p input.mfh-jahre-ab{width:128px}',
      '#mfh-modal .mfh-jahre-plus{color:#2f7d55;font-weight:600}',
      '#mfh-modal .mfh-jahre-z{background:#F7F0DC}#mfh-modal .mfh-jahre-v{background:#F4F1EA}',
      '#mfh-modal .mfh-jahre-tab th small,#mfh-modal .mfh-jahre-tab td small{display:block;font:400 10.5px Inter,sans-serif;color:#7A7370;text-transform:none;letter-spacing:0}',
      '#mfh-modal .mfh-jahre-kein{color:#8A8272;text-decoration:line-through;font-size:12px}',
      '#mfh-modal .mfh-jahre-ok{margin:6px 0;padding:7px 10px;border-left:3px solid #3FA56C;background:#EEF6F1;border-radius:0 6px 6px 0;font-size:12.5px}',
      '#mfh-modal .mfh-jahre-erh{margin-top:10px;font-size:12.5px}#mfh-modal .mfh-jahre-erh ul{margin:4px 0 8px;padding-left:18px}',
      '#mfh-modal .mfh-tab{width:100%;table-layout:fixed;border-collapse:separate;',
      '  border-spacing:0;font-size:12px}',
      '#mfh-modal .mfh-tab th{line-height:1.25;vertical-align:bottom;padding-bottom:4px;',
      '  overflow:hidden}',
      '#mfh-modal .mfh-tab th small{display:block;font-weight:400;text-transform:none;',
      '  letter-spacing:0;opacity:.7}',
      /* Der goldene Pfeil des BMF-Rechners, statt des Systemdreiecks. */
      '#mfh-modal .mfh-sel{appearance:none;-webkit-appearance:none;-moz-appearance:none;',
      '  padding-right:26px;max-width:100%;',
      '  background-image:url("data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\' width=\'12\' height=\'12\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'%23C9A84C\' stroke-width=\'2.5\' stroke-linecap=\'round\' stroke-linejoin=\'round\'><polyline points=\'6 9 12 15 18 9\'/></svg>");',
      '  background-repeat:no-repeat;background-position:right 8px center}',
      '#mfh-modal td{padding:4px 6px 4px 0;vertical-align:middle}',
      '#mfh-modal table{border-collapse:separate;border-spacing:0}',
      /* Marcel am 26.09.2026: "auch die Checkboxen sind noch gross."
         15 px waren der App-Durchschnitt - in einer Tabellenzeile mit
         13-px-Schrift sind sie trotzdem der groesste Klotz. Hier 13. */
      '#mfh-modal input[type="checkbox"]{width:13px;height:13px;margin:0;',
      '  accent-color:var(--wl-c9a84c, #C9A84C)}',
      '@media(max-width:700px){#mfh-modal .mfh-kopf,#mfh-modal .mfh-body,',
      '  #mfh-modal .mfh-fuss,#mfh-modal .mfh-knoepfe{padding-left:14px;padding-right:14px}}',
      /* ══ v3252 · DEALPILOT-STIL WIE IM REITER OBJEKT ══════════════════
         Weiße Karten mit Kopf in Mono-Versalien 10 px über einer Goldlinie,
         Felder Radius 2 (38 px außerhalb der Tabellen, 32 px in der Zeile),
         Inter. Kompakter: Fenster 1000 statt 1180 px, engere Polster. Gold
         nur über var(--wl-…). */
      '#mfh-modal .mfh-karte{max-width:1000px;background:#FDFCFA}',
      '#mfh-modal .mfh-kopf{padding:8px 20px 0;border-bottom:1px solid #EFEBE3;background:#fff}',
      '#mfh-modal .mfh-body{padding:12px 20px 14px}',
      '#mfh-modal .mfh-fuss{padding:8px 20px;background:#fff}',
      '#mfh-modal .mfh-knoepfe{padding:10px 20px 14px}',
      '#mfh-modal #mfh-schritte{gap:2px !important;flex-wrap:nowrap !important;overflow-x:auto;scrollbar-width:none}',
      '#mfh-modal .mfh-reiter{flex:0 0 auto;border:0;background:none;cursor:pointer;display:inline-flex;align-items:center;gap:6px;',
      '  font:600 10.5px/1 "JetBrains Mono",monospace;letter-spacing:.1em;text-transform:uppercase;color:#8A8272;',
      '  padding:9px 10px 10px;border-bottom:2px solid transparent;white-space:nowrap}',
      '#mfh-modal .mfh-reiter:hover{color:#2A2727}',
      '#mfh-modal .mfh-reiter.aktiv{color:#050505;border-bottom-color:var(--wl-c9a84c, #C9A84C)}',
      '#mfh-modal .mfh-reiter-n{pointer-events:none;display:inline-grid;place-items:center;width:17px;height:17px;border-radius:2px;',
      '  border:1px solid #D8D2C6;font-size:9.5px;letter-spacing:0;color:inherit}',
      '#mfh-modal .mfh-reiter.aktiv .mfh-reiter-n{background:#050505;border-color:#050505;color:var(--wl-e8cc7a, #E8CC7A)}',
      /* Kurzsatz je Reiter, Langtext hinter „Mehr" */
      '#mfh-modal .mfh-intro{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 8px;font-size:12.5px;line-height:1.5;color:#6B6356;margin:0 0 10px}',
      '#mfh-modal .mfh-intro-satz{flex:0 1 auto;min-width:0}',
      '#mfh-modal .mfh-mehr-k{flex:0 0 auto;border:0 !important;background:none !important;box-shadow:none !important;padding:0 !important;margin:0;height:auto;min-height:0;cursor:pointer;',
      '  font:600 10px/1.5 "JetBrains Mono",monospace;letter-spacing:.1em;text-transform:uppercase;color:var(--wl-9a7f33, #9a7f33);white-space:nowrap}',
      '#mfh-modal .mfh-mehr-k::after{content:" ▾"}',
      '#mfh-modal .mfh-mehr-k[aria-expanded="true"]::after{content:" ▴"}',
      '#mfh-modal .mfh-mehr-text[hidden]{display:none}',
      '#mfh-modal .mfh-mehr-text{flex:1 1 100%;font-size:12px;color:#6B6356;padding:6px 10px;margin-top:4px;background:#fff;',
      '  border-left:2px solid var(--wl-c9a84c, #C9A84C)}',
      '#mfh-modal .mfh-notiz{font-size:12px;color:#6B6356;margin:-4px 0 10px}',
      /* v5260f3 · Abweichungen der neuen Mieterliste */
      '#mfh-modal .mfh-abw{background:#FBF6E9;border:1px solid var(--wl-c9a84c, #C9A84C);border-radius:4px;padding:8px 10px;margin:0 0 10px;font-size:12px;color:#2A2727}',
      '#mfh-modal .mfh-abw-kopf{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin-bottom:4px}',
      '#mfh-modal .mfh-abw-kopf .btn{margin-left:auto}',
      '#mfh-modal .mfh-abw-zeile-box{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;padding:5px 0;border-top:1px solid #E6E0D3}',
      '#mfh-modal .mfh-abw-we{font:600 10.5px/1.4 "JetBrains Mono",monospace;letter-spacing:.06em;text-transform:uppercase;color:var(--wl-9a7f33, #9a7f33);min-width:70px}',
      '#mfh-modal .mfh-abw-felder{flex:1 1 220px;min-width:0;overflow-wrap:anywhere}',
      '#mfh-modal .mfh-abw .btn{padding:4px 12px;font-size:12px;min-height:0;line-height:1.4}',
      '#mfh-modal .mfh-abw-zeile-box .btn{margin-left:auto}',
      '#mfh-modal tr.mfh-abw-zeile td{background:#FBF6E9}',
      '#mfh-modal tr.mfh-abw-zeile td:first-child{box-shadow:inset 3px 0 0 var(--wl-c9a84c, #C9A84C)}',
      '#mfh-modal .mfh-leise{font-size:11.5px;color:#8A8272}',
      /* Karten */
      '#mfh-modal .mfh-blatt{background:#fff;border:1px solid #E6E0D3;border-radius:4px;padding:10px 12px 12px;margin:0 0 10px;min-width:0}',
      '#mfh-modal .mfh-blatt-k{display:flex;align-items:baseline;justify-content:space-between;gap:8px;flex-wrap:wrap;',
      '  font:600 10px/1.3 "JetBrains Mono",monospace;letter-spacing:.12em;text-transform:uppercase;color:#2A2727;',
      '  padding-bottom:6px;margin-bottom:8px;border-bottom:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 55%, transparent)}',
      '#mfh-modal .mfh-blatt-z{font:500 10px/1.3 "JetBrains Mono",monospace;letter-spacing:.04em;text-transform:none;color:#8A8272}',
      '#mfh-modal .mfh-blatt-haus{background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 5%, #fff)}',
      '#mfh-modal .mfh-raster2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}',
      '#mfh-modal .mfh-raster2>.mfh-blatt{margin:0}',
      '#mfh-modal .mfh-raster2+.mfh-blatt{margin-top:10px}',
      /* Drei Zahlen oben in Schritt 1 */
      '#mfh-modal .mfh-fakten{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:0 0 10px}',
      '#mfh-modal .mfh-fakten>div{background:#fff;border:1px solid #E6E0D3;border-radius:4px;padding:7px 10px;display:grid;gap:2px;min-width:0}',
      '#mfh-modal .mfh-fakten span{font:600 9.5px/1.2 "JetBrains Mono",monospace;letter-spacing:.1em;text-transform:uppercase;color:#8A8272}',
      '#mfh-modal .mfh-fakten b{font:600 15px/1.2 "Space Grotesk",sans-serif;color:#050505;font-variant-numeric:tabular-nums}',
      '#mfh-modal .mfh-fakten b b{font:inherit}',
      /* Gewerke-Tabellen in Schritt 1 */
      '#mfh-modal .mfh-gw-tab{width:100%;border-collapse:collapse;font-size:12.5px}',
      '#mfh-modal .mfh-gw-tab td{padding:3px 6px 3px 0;border-bottom:1px solid #F3EFE7}',
      '#mfh-modal .mfh-gw-tab tr:last-child td{border-bottom:0}',
      '#mfh-modal .mfh-gw-tab .mfh-gw{color:#2A2727}',
      '#mfh-modal .mfh-gw-tab .mfh-gw-sel{width:46%}',
      '#mfh-modal .mfh-gw-tab .mfh-gw-max{width:44px;text-align:right;padding-right:0;font:500 10px "JetBrains Mono",monospace;color:#8A8272;white-space:nowrap}',
      /* Erbe-Tabelle in Schritt 3 (nur gelesen) */
      '#mfh-modal .mfh-scroll{overflow-x:auto;max-width:100%}',
      '#mfh-modal .mfh-erbe{width:100%;border-collapse:collapse;font-size:12px;min-width:560px}',
      '#mfh-modal .mfh-erbe th{font:600 9.5px/1.3 "JetBrains Mono",monospace;letter-spacing:.06em;text-align:left;padding:0 6px 4px 0}',
      '#mfh-modal .mfh-erbe td{padding:3px 6px 0 0;color:#2A2727}',
      '#mfh-modal .mfh-erbe .mfh-erbe-v{color:#8A8272}',
      '#mfh-modal .mfh-tab-zustand{min-width:620px}',
      /* Felder: Radius 2, 32 px in Tabellenzeilen, 38 px frei stehend */
      '#mfh-modal .mfh-in{border-radius:2px;height:38px;padding:4px 8px}',   /* v3358 · Messkabine C3: wie alle Felder 38 px */
      '@media (max-width:640px){#mfh-modal .mfh-in{height:44px;font-size:16px}}',
      '#mfh-modal .mfh-in.mfh-in-gross{height:38px}',
      '#mfh-modal .mfh-feldzeile{display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:12.5px;margin:0 0 8px}',
      '#mfh-modal .mfh-feldzeile>label{color:#2A2727}',
      '#mfh-modal .mfh-haus-mass{margin-top:6px;padding-top:8px;border-top:1px dashed #E6E0D3}',
      /* Einheitenliste: Aktionen in einer bündigen Reihe */
      '#mfh-modal .mfh-akt-reihe{display:flex;gap:4px;align-items:center;justify-content:flex-end}',
      '#mfh-modal .mfh-akt{height:32px;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;margin:0;',
      '  border:1px solid #E6E0D3;background:#fff;border-radius:2px;cursor:pointer;font:500 12px/1 Inter,sans-serif;color:#2A2727;padding:0 8px}',
      '#mfh-modal .mfh-akt:hover{border-color:var(--wl-c9a84c, #C9A84C)}',
      '#mfh-modal .mfh-akt.mfh-det{flex:1 1 auto;max-width:118px;min-width:0;border-color:var(--wl-c9a84c, #C9A84C);color:var(--wl-9a7f33, #9a7f33);white-space:nowrap;overflow:hidden}',
      '#mfh-modal .mfh-akt.mfh-det.mit-plan{border-color:#2f7d55;color:#2f7d55}',
      '#mfh-modal .mfh-plan-marke{pointer-events:none}',
      '#mfh-modal .mfh-akt-q{flex:0 0 32px;width:32px;padding:0;font-size:13px}',
      '#mfh-modal .mfh-akt-del{color:#B8625C}',
      '#mfh-modal .mfh-akt-del:hover{border-color:#B8625C}',
      /* WEG-Haken mit ⓘ */
      '#mfh-modal .mfh-weg-zeile{display:flex;gap:8px;align-items:flex-start;font-size:13px;cursor:pointer}',
      '#mfh-modal .mfh-weg-zeile input{margin-top:3px}',
      '#mfh-modal .mfh-info{display:inline-grid;place-items:center;width:15px;height:15px;margin-left:6px;vertical-align:1px;border-radius:50%;',
      '  border:1px solid var(--wl-c9a84c, #C9A84C);color:var(--wl-9a7f33, #9a7f33);font:600 9.5px/1 "JetBrains Mono",monospace;cursor:help}',
      '#mfh-modal .mfh-info:focus{outline:2px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 40%, transparent);outline-offset:1px}',
      '#mfh-modal .mfh-erg-haus{font-size:13px}',
      /* Handy: Karten untereinander, Einheitenliste als Karte je Zeile */
      '@media(max-width:700px){',
      '  #mfh-modal .mfh-raster2{grid-template-columns:minmax(0,1fr)}',
      '  #mfh-modal .mfh-kopf,#mfh-modal .mfh-body,#mfh-modal .mfh-fuss,#mfh-modal .mfh-knoepfe{padding-left:12px;padding-right:12px}',
      '  #mfh-modal .mfh-fakten b{font-size:13.5px}',
      '  #mfh-modal .mfh-reiter{padding:9px 5px 10px;letter-spacing:.03em;font-size:9.5px}',
      '  #mfh-modal .mfh-tab.mfh-liste,#mfh-modal .mfh-tab.mfh-liste tbody{display:block;width:100%}',
      '  #mfh-modal .mfh-tab.mfh-liste colgroup,#mfh-modal .mfh-tab.mfh-liste thead{display:none}',
      '  #mfh-modal .mfh-tab.mfh-liste tr{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) minmax(0,1fr) minmax(0,1.3fr);gap:4px 6px;',
      '    background:#fff;border:1px solid #E6E0D3;border-radius:4px;padding:8px;margin:0 0 8px}',
      '  #mfh-modal .mfh-tab.mfh-liste td{display:block;padding:0;min-width:0}',
      '  #mfh-modal .mfh-tab.mfh-liste td[data-l]::before{content:attr(data-l);display:block;font:600 9px/1.4 "JetBrains Mono",monospace;letter-spacing:.08em;text-transform:uppercase;color:#8A8272}',
      '  #mfh-modal .mfh-tab.mfh-liste td:nth-child(2){grid-column:2 / -1}',
      '  #mfh-modal .mfh-tab.mfh-liste td.mfh-akt-zelle{grid-column:1 / -1;padding-top:4px}',
      '  #mfh-modal .mfh-akt-reihe{justify-content:flex-start}',
      '  #mfh-modal .mfh-akt.mfh-det{max-width:none}',
      '}',
      /* ══ v3265 · WOHNUNGSFENSTER WIE DER REITER OBJEKT ═══════════════════
         Maßstab: Kopf-Tabelle in frontend/css/einheitlich.css (getComputedStyle im Reiter Objekt).
         Vorher → nachher (im Code gelesen, Browser-Abnahme offen):
           Feld        Radius 8 · Rahmen #E6E0D3 · Polster 7/9 · ca. 31 px hoch · kein Fokusring
                    →  Radius 2 · Rahmen #E6E1D6 · Polster 0 11 · 38 px (Handy 44 px, 16 px Schrift) · Ring Gold 16 %
           Beschrift.  Inter 11,5 px / 400 #6B6356   →  Inter 11 px / 500 rgba(42,39,39,.85) (Handy 10,5)
           Hinweis     Inter 11,5 px #8A8272 gerade  →  Inter 10,5 px kursiv rgba(42,39,39,.68)
           Blockkopf   Mono 11,5 px / 600, farbig, ohne Linie → Mono 10 px / 700 Versalien #6B645A über Goldlinie
           Block       Radius 12 · Rahmen #EFE7D6 / blau / grün, Grund weiß auf weiß
                    →  Radius 2 · 1 px Gold 22 %, weiße Karte auf Creme #FDFCFA
           Zwischenkopf h4  Space Grotesk 12 px Gold → Mono 10 px / 700 Versalien #6B645A
           Kennzahlen  Text untereinander (Inter 14 px) → Kacheln (Mono-Etikett 9,5 px, Wert 14 px)
         Gold nur über var(--wl-…); Statusfarben (blau/grün/rot) bleiben. */
      '#mfh-we-ov .mfh-we-leib{background:#FDFCFA}',
      '#mfh-we-ov .mfh-we-kopf>div>b{font:600 16px/1.3 "Space Grotesk",sans-serif;color:#050505}',
      '#mfh-we-ov .mfh-we-blk{background:#fff;border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 22%, transparent);border-radius:2px;padding:12px 16px 14px;gap:10px;min-width:0}',
      '#mfh-we-ov .mfh-we-blk.soll,#mfh-we-ov .mfh-we-blk.ziel{border-color:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 22%, transparent)}',
      '#mfh-we-ov .mfh-we-blk-t{font:700 10px/1.3 "JetBrains Mono",monospace;letter-spacing:1.2px;text-transform:uppercase;color:#6B645A;',
      '  padding-bottom:7px;border-bottom:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 55%, transparent);flex-wrap:wrap}',
      '#mfh-we-ov .mfh-we-blk-t::before{width:6px;height:6px}',
      '#mfh-we-ov .mfh-we-blk.soll .mfh-we-blk-t,#mfh-we-ov .mfh-we-blk.ziel .mfh-we-blk-t,#mfh-we-ov .mfh-we-blk.ew .mfh-we-blk-t{color:#6B645A}',
      '#mfh-we-ov .mfh-we-blk.stamm .mfh-we-blk-t::before,#mfh-we-ov .mfh-we-blk.ist .mfh-we-blk-t::before,#mfh-we-ov .mfh-we-blk.bild .mfh-we-blk-t::before{background:#B9B2A4}',
      '#mfh-we-ov .mfh-we-kann-leise{color:#8A8272;border-color:#D8D2C6}',
      '#mfh-we-ov h4{font:700 10px/1.3 "JetBrains Mono",monospace;letter-spacing:1.2px;text-transform:uppercase;color:#6B645A;margin:12px 0 6px}',
      '#mfh-we-ov .mfh-we-f{gap:5px;font-size:13px}',
      '#mfh-we-ov .mfh-we-f span{font:500 11px/1.3 Inter,sans-serif;color:rgba(42,39,39,.85)}',
      '#mfh-we-ov .mfh-we-f input,#mfh-we-ov .mfh-we-f select{height:38px;padding:0 11px;font:400 13px/1.2 Inter,sans-serif;color:#2A2727;',
      '  background:#fff;border:1px solid #E6E1D6;border-radius:2px;box-shadow:none}',
      '#mfh-we-ov .mfh-we-f input:focus,#mfh-we-ov .mfh-we-f select:focus{outline:0;border-color:var(--wl-c9a84c, #C9A84C);',
      '  box-shadow:0 0 0 2px color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 16%, transparent)}',
      '#mfh-we-ov .mfh-we-f input::placeholder{color:rgba(42,39,39,.40);font-style:normal}',
      '#mfh-we-ov .mfh-we-hint{font:italic 400 10.5px/1.5 Inter,sans-serif;color:rgba(42,39,39,.68)}',
      '#mfh-we-ov .mfh-we-hint b{font-style:normal;color:#2A2727}',
      '#mfh-we-ov .mfh-we-hint-offen{font-style:normal;color:#4a4436;background:#FDFCFA;border-left:2px solid var(--wl-c9a84c, #C9A84C);padding:7px 10px;font-size:11.5px}',
      '#mfh-we-ov .mfh-we-sum,#mfh-we-ov details.mfh-we-eigen>summary{cursor:pointer;font:700 10px/1.3 "JetBrains Mono",monospace;letter-spacing:1.2px;text-transform:uppercase;',
      '  color:var(--wl-9a7f33, #9a7f33);padding:12px 0;margin:2px 0}',
      /* Kennzahlen als Kacheln (die Struktur span/b bleibt - Drehbuch Modul 26 liest sie) */
      '#mfh-we-ov .mfh-we-kv{grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px}',
      '#mfh-we-ov .mfh-we-kv>div{background:#FDFCFA;border:1px solid #E6E1D6;border-radius:2px;padding:7px 10px;gap:3px;min-width:0}',
      '#mfh-we-ov .mfh-we-kv>div>span,#mfh-we-ov .mfh-we-ew3>div>span{font:600 9.5px/1.3 "JetBrains Mono",monospace;letter-spacing:.08em;text-transform:uppercase;color:#8A8272}',
      '#mfh-we-ov .mfh-we-kv>div>b{font:500 13.5px/1.35 Inter,sans-serif;overflow-wrap:anywhere}',
      '#mfh-we-ov .mfh-we-ew3>div{border-color:#E6E1D6;border-radius:2px;background:#FDFCFA}',
      '#mfh-we-ov .mfh-we-fakten{display:grid;grid-template-columns:repeat(auto-fit,minmax(118px,1fr));gap:8px;margin:0 0 12px}',
      '#mfh-we-ov .mfh-we-fakten:empty{display:none}',
      '#mfh-we-ov .mfh-we-fakten>div{background:#fff;border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 22%, transparent);border-radius:2px;padding:8px 10px;display:grid;gap:2px;min-width:0}',
      '#mfh-we-ov .mfh-we-fakten span{font:600 9.5px/1.2 "JetBrains Mono",monospace;letter-spacing:.1em;text-transform:uppercase;color:#8A8272}',
      '#mfh-we-ov .mfh-we-fakten b{font:600 15px/1.2 "Space Grotesk",sans-serif;color:#050505;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '#mfh-we-ov .mfh-we-fakten small{font:400 10.5px/1.3 Inter,sans-serif;color:#8A8272}',
      '#mfh-we-ov .mfh-we-fakten .k-soll b{color:#3d6fa8}#mfh-we-ov .mfh-we-fakten .k-ziel b{color:#2f7d55}',
      '#mfh-we-ov .mfh-we-fakten .k-wert{border-left:2px solid var(--wl-c9a84c, #C9A84C)}',
      /* Wert dieser Wohnung: führend oben, stützend darunter */
      '#mfh-we-ov .mfh-we-wert{display:grid;gap:8px}',
      '#mfh-we-ov .mfh-we-wert-haupt{display:grid;gap:2px;padding:10px 12px;border-radius:2px;',
      '  background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 6%, #fff);border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 40%, transparent)}',
      '#mfh-we-ov .mfh-we-wert-haupt span{font:700 10px/1.3 "JetBrains Mono",monospace;letter-spacing:1.2px;text-transform:uppercase;color:var(--wl-9a7f33, #9a7f33)}',
      '#mfh-we-ov .mfh-we-wert-haupt b{font:600 20px/1.2 "Space Grotesk",sans-serif;color:#050505;font-variant-numeric:tabular-nums}',
      '#mfh-we-ov .mfh-we-wert-haupt small{font:italic 400 10.5px/1.4 Inter,sans-serif;color:rgba(42,39,39,.68)}',
      '#mfh-we-ov .mfh-we-unterkopf{font:700 10px/1.3 "JetBrains Mono",monospace;letter-spacing:1.2px;text-transform:uppercase;color:#6B645A;',
      '  border-top:1px dashed #E6E1D6;padding-top:10px}',
      '#mfh-we-ov .mfh-we-unterkopf[hidden]{display:none}',
      '#mfh-we-ov .mfh-we-unterkopf span{color:#8A8272;font-weight:600}',
      '#mfh-we-ov .mfh-we-schalter button{min-height:32px}',
      '#mfh-we-ov .mfh-we-bilder:empty{display:none}',
      '@media(max-width:640px){',
      '  #mfh-we-ov{padding:6px !important}',
      '  #mfh-we-ov .mfh-we-leib{padding:12px}',
      '  #mfh-we-ov .mfh-we-blk{padding:10px 12px 12px}',
      '  #mfh-we-ov .mfh-we-f input,#mfh-we-ov .mfh-we-f select{font-size:16px;min-height:44px;padding:0 10px}',
      '  #mfh-we-ov .mfh-we-f span{font-size:10.5px}',
      '  #mfh-we-ov .mfh-we-fakten{grid-template-columns:repeat(2,minmax(0,1fr))}',
      '  #mfh-we-ov .mfh-we-fakten .k-wert{grid-column:1 / -1}',
      '  #mfh-we-ov .mfh-we-schalter button{min-height:44px}',
      '}',
      /* Reiter Zustand: eine Zeile statt der Erbe-Tabelle, geerbt grau/kursiv */
      '#mfh-modal .mfh-erbe-kurz{background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 5%, #fff);border:1px solid #E6E0D3;border-radius:4px;padding:0 12px;margin:0 0 10px}',
      '#mfh-modal .mfh-erbe-kurz>summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:38px;padding:6px 0;font-size:12.5px;color:#2A2727}',
      '#mfh-modal .mfh-erbe-kurz>summary::-webkit-details-marker{display:none}',
      '#mfh-modal .mfh-erbe-kurz[open]{padding-bottom:10px}',
      '#mfh-modal .mfh-erbe-zeile{min-width:0}',
      '#mfh-modal .mfh-erbe-mehr{flex:0 0 auto;font:600 10px/1.3 "JetBrains Mono",monospace;letter-spacing:.1em;text-transform:uppercase;color:var(--wl-9a7f33, #9a7f33)}',
      '#mfh-modal .mfh-erbe-mehr::after{content:" ▾"}#mfh-modal .mfh-erbe-kurz[open] .mfh-erbe-mehr::after{content:" ▴"}',
      '#mfh-modal select.mfh-erbt{color:#8A8272;font-style:italic}',
      '#mfh-modal select.mfh-eigen{color:#2A2727;font-style:normal;border-color:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 60%, transparent)}',
      '#mfh-modal select.mfh-erbt option,#mfh-modal select.mfh-eigen option{color:#2A2727;font-style:normal}',
      /* Reiter Ergebnis: Wert nach Aufteilung */
      '#mfh-modal .mfh-auft-tab{width:100%;border-collapse:collapse;font-size:13px;margin:0 0 4px}',
      '#mfh-modal .mfh-auft-tab td{padding:5px 0;border-bottom:1px solid #F3EFE7;vertical-align:baseline}',
      '#mfh-modal .mfh-auft-tab td small{font:600 9.5px "JetBrains Mono",monospace;letter-spacing:.08em;text-transform:uppercase;color:#8A8272;margin-left:4px}',
      '#mfh-modal .mfh-auft-tab .mfh-zahl{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums;padding-left:12px}',
      '#mfh-modal .mfh-auft-tab .mfh-summe-z td{font-weight:600;border-top:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 55%, transparent)}',
    ].join('');
    document.head.appendChild(s);
  }

  function oeffnen(schritt) {
    stilEinhaengen();
    schliessen();
    var d = daten();
    _arbeit = JSON.parse(JSON.stringify(d.einheiten || []));
    _geb = JSON.parse(JSON.stringify(d.gebaeude || {}));
    _abw = [];   /* v5260f3 */
    /* v3015 · ERST nach _geb vorbelegen. Gemessen am Webinar-Lauf 27.10.2026: das Vorbelegen lief vor
       dieser Zeile und wurde von ihr überschrieben - Schritt 1 sagte „8 Angaben stammen aus dem Tab
       Objekt und sind unten schon gesetzt“, zeigte aber 0 von 20 Punkten, und „Übernehmen“ schrieb
       Modernisierungspunkte 0 statt 8 ins Objekt (Restnutzungsdauer 12 statt 32 Jahre). */
    ausObjektVorbelegen();
    _weg = !!d.aufgeteilt;
    _auftK = (d.aufteilungskosten != null && String(d.aufteilungskosten).trim() !== '') ? d.aufteilungskosten : null;   /* v2430 */
    _hausM = JSON.parse(JSON.stringify(Array.isArray(d.haus_massnahmen) ? d.haus_massnahmen : []));   /* v2966 */
    jahreStart();   /* v3860 */
    _schritt = schritt || 0;
    if (!_arbeit.length) _arbeit.push({ nr: '1', art: standardArt(), status: 'vermietet' });
    var m = document.createElement('div'); m.id = 'mfh-modal';
    m.style.cssText = 'position:fixed;inset:0;background:rgba(42,39,39,.55);z-index:99998;display:flex;align-items:center;justify-content:center;padding:12px';
    m.innerHTML = '<div class="mfh-karte">' +
      /* v1628 · DER TOPBAND DES EINSTELLUNGS-MODALS, nicht ein
         nachgebauter. Am laufenden Modal ausgelesen: .dp-modal-topband
         mit .dp-mtb-brand und .dp-mtb-hero. Wer die Marke nachbaut,
         trifft sie nie ganz - und beim naechsten Umbau gar nicht mehr. */
      '<div class="dp-modal-topband">' +
        '<div class="dp-mtb-brand">' +
          '<span class="dp-mtb-logo">DealPilot</span>' +
          '<span class="dp-mtb-tag">MEHRFAMILIENHAUS</span>' +
          '<button type="button" class="dp-band-close" id="mfh-band-zu" aria-label="Schließen">✕</button>' +
        '</div>' +
        '<div class="dp-mtb-hero dp-mtb-hero-titled">' +
          '<div class="dp-mtb-h-title">Einheiten und Zustand erfassen</div>' +
          '<div class="dp-mtb-h-sub">Fläche, Miete und Zustand je Einheit, daraus Restnutzungsdauer und Soll-Miete.</div>' +
        '</div>' +
      '</div>' +
      '<div class="mfh-kopf">' +
      '<div id="mfh-schritte" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"></div></div>' +
      '<div class="mfh-body" id="mfh-body"></div>' +
      '<div class="mfh-fuss" id="mfh-summe"></div>' +
      '<label id="mfh-san-zeile" style="display:none;gap:8px;align-items:center;padding:0 24px 10px;font-size:13px"><input type="checkbox" id="mfh-san"> <span id="mfh-san-text"></span></label>' +
      '<div class="mfh-knoepfe">' +
      '<button type="button" id="mfh-zurueck" class="btn btn-outline btn-sm">‹ Zurück</button>' +
      '<button type="button" id="mfh-zu" class="btn btn-outline btn-sm" style="margin-left:auto">Abbrechen</button>' +
      '<button type="button" id="mfh-ok" class="btn btn-outline btn-sm">Speichern</button>' +
      '<button type="button" id="mfh-weiter" class="btn btn-sm mfh-haupt">Weiter ›</button></div></div>';
    document.body.appendChild(m);
    m.addEventListener('input', function (ev) { var t = ev.target; if (t.id === 'mfh-auftk') { _auftK = String(t.value || '').trim() === '' ? null : t.value; return; }
      /* v2541 · Spiegel auf das Feld im Reiter Objekt (gespeichert ueber storage.js) */
      if (t.id === 'mfh-zbjahr') { var _zj = el('zb_fertig_jahr'); if (_zj) { _zj.value = String(t.value || '').replace(/[^0-9]/g, '').slice(0, 4); try { _zj.dispatchEvent(new Event('change', { bubbles: true })); } catch (x) {} } return; } if (t.dataset && t.dataset.k) { _arbeit[+t.dataset.i][t.dataset.k] = t.value; zeichnenSumme(); punkteZeigen();
        if (/^(wfl|ist|nr|lage)$/.test(t.dataset.k)) zvZeichnen(); } });   /* v3130 · Vorschlag folgt Fläche und Ist */
    m.addEventListener('change', function (ev) {
      var t = ev.target;
      /* v3860 · eigene Zielmiete und Zeitpunkt direkt in der Karte Zielmiete je Wohnung */
      if (t.dataset && (t.dataset.zvEigen != null || t.dataset.zvWann != null)) {
        var _e = _arbeit[+(t.dataset.zvEigen != null ? t.dataset.zvEigen : t.dataset.zvWann)]; if (!_e) return;
        var _v = String(t.value || '').trim();
        if (t.dataset.zvEigen != null) _e.ziel_qm = _v; else _e.ziel_wann = _v;
        if (t.dataset.zvEigen != null && _v && !String(_e.ziel_wann || '').trim()) _e.ziel_wann = 'bei Neuvermietung';
        zvZeichnen(); try { jahreZeichnen(); } catch (x) {} return;
      }
      if (t.tagName !== 'SELECT') return;
      if (t.dataset.k) { _arbeit[+t.dataset.i][t.dataset.k] = t.value; zeichnenSumme();
        if (t.dataset.k === 'art') { zeichnen(); return; }   /* v2210: Nutzungsart erscheint/verschwindet */
        if (t.dataset.k === 'status') zvZeichnen(); }   /* v3130 */
      if (t.dataset.geb) { _geb[t.dataset.geb] = t.value; }
      if (t.dataset.mk) { var e = _arbeit[+t.dataset.mi]; e.mod = e.mod || {}; e.mod[t.dataset.mk] = t.value;
        t.classList.toggle('mfh-erbt', !t.value); t.classList.toggle('mfh-eigen', !!t.value); }   /* v3265 · geerbt grau, eigen normal */
      punkteZeigen();
    });
    m.addEventListener('click', function (ev) {
      var t = ev.target;
      if (t === m) schliessen();
      if (t.id === 'mfh-erg-rechnen' && window.DpPotenzial && typeof DpPotenzial.rechnen === 'function') {   /* v3265 */
        t.disabled = true; t.textContent = 'wird gerechnet …';
        DpPotenzial.rechnen({ einheiten: _arbeit, gebaeude: _geb, aufgeteilt: _weg, aufteilungskosten: _auftK, haus_massnahmen: _hausM, erzwingen: true })
          .then(function (res) { if (res && !res.verfuegbar && typeof window.toast === 'function') window.toast('Wert: ' + (res.grund || 'nicht verfügbar')); if (_schritt === 3) zeichnen(); },
                function () { if (_schritt === 3) zeichnen(); });
        return;
      }
      /* v3252 · das ⓘ sitzt im Label des WEG-Hakens: es erklärt, es schaltet nicht */
      if (t.classList && t.classList.contains('mfh-info')) { ev.preventDefault(); return; }
      /* v3252 · „Mehr" am Kurzsatz eines Reiters klappt den bisherigen Langtext auf */
      if (t.classList && t.classList.contains('mfh-mehr-k')) {
        var _mt = t.nextElementSibling, _auf = t.getAttribute('aria-expanded') !== 'true';
        t.setAttribute('aria-expanded', String(_auf)); t.textContent = _auf ? 'Weniger' : 'Mehr';
        if (_mt) _mt.hidden = !_auf;
        return;
      }
      if (t.id === 'mfh-weg') { _weg = t.checked; var _wt = el('mfh-weg-text'), _wk = el('mfh-weg-kosten'); if (_wt) _wt.style.display = _weg ? '' : 'none'; if (_wk) _wk.style.display = _weg ? 'flex' : 'none'; }
      if (t.dataset && t.dataset.s != null) { _schritt = +t.dataset.s; zeichnen(); }
      if (t.dataset && t.dataset.dup != null) { var i = +t.dataset.dup, c = JSON.parse(JSON.stringify(_arbeit[i])); c.nr = String(_arbeit.length + 1); c.lage = ''; c.bilder = null; c.mv_mieter = ''; /* v2021 */ _arbeit.splice(i + 1, 0, c); zeichnen(); }
      /* v2021 - der Weg ins Wohnungsfenster, im selben delegierten
         Behandler wie dup und del. */
      if (t.dataset && t.dataset.det != null) { wohnungOeffnen(+t.dataset.det); }
      /* v3130 · N115 · Vorschlag übernehmen - je Wohnung oder alle offenen */
      if (t.dataset && t.dataset.zv != null) { zvSetzen(+t.dataset.zv, Number(t.dataset.zvQm)); zeichnen(); }
      if (t.dataset && t.dataset.zvAlle) {
        var _P = window.DpPotenzial, _r = _P && _P.zielVorschlaege ? _P.zielVorschlaege({ einheiten: _arbeit, gebaeude: _geb, aufgeteilt: _weg, aufteilungskosten: _auftK, haus_massnahmen: _hausM }) : null;
        if (_r) _r.zeilen.forEach(function (z) { if (z.v && z.v.qm != null) zvSetzen(z.i, z.v.qm); });   /* v3860: auch ohne Marktbewertung (Westerfeldstr.: Knopf tat nichts) */
        zeichnen();
      }
      if (t.dataset && t.dataset.del != null) { _arbeit.splice(+t.dataset.del, 1); zeichnen(); }
    });
    el('mfh-zu').onclick = schliessen;
    if (el('mfh-band-zu')) el('mfh-band-zu').onclick = schliessen;
    el('mfh-ok').onclick = uebernehmen;
    el('mfh-zurueck').onclick = function () { if (_schritt > 0) { _schritt--; zeichnen(); } };
    el('mfh-weiter').onclick = function () { if (_schritt < SCHRITTE.length - 1) { _schritt++; zeichnen(); } else uebernehmen(); };
    zeichnen();
  }
  /* Beim Tippen nur die Summenzeile neu — die Tabelle bleibt stehen, damit
     der Cursor im Feld bleibt. */
  function zeichnenSumme() {
    var host = el('mfh-summe'); if (!host) return;
    var s = summe(_arbeit);
    host.innerHTML = s.anzahl
      ? '<b>' + s.anzahl + ' Einheiten</b> (' + s.wohnen + ' Wohnen' + (s.anzahl - s.wohnen ? ', ' + (s.anzahl - s.wohnen) + ' Gewerbe' : '') + ') · '
        + Math.round(s.flaeche).toLocaleString('de-DE') + ' m²' + (s.flaecheGew ? ' (davon Gewerbe ' + Math.round(s.flaecheGew) + ' m²)' : '') + ' · '
        + 'Ist ' + eur(s.ist) + '/Monat · Soll ' + eur(s.soll) + '/Monat'
        + (s.leer ? ' · <span style="color:#B8625C">Leerstand ' + s.leer + ' WE / ' + Math.round(s.leerFl) + ' m²</span>' : '')
        + (s.kosten ? ' · Maßnahmen ' + eur(s.kosten) : '')
      : 'Noch keine Einheit, „+ Einheit" legt die erste an.';
    sanZeile();
  }
  /* Massnahmenkosten -> Sanierung nur auf ausdruecklichen Haken.
     Ein vorhandener Sanierungsbetrag wird nie still ueberschrieben. */
  function sanZeile() {
    var z = el('mfh-san-zeile'); if (!z) return;
    var k = summe(_arbeit).kosten, alt = zahl(el('san') && el('san').value);
    z.style.display = k > 0 ? 'flex' : 'none';
    el('mfh-san-text').textContent = 'Maßnahmenkosten ' + eur(k) + ' als Sanierung übernehmen' + (alt > 0 && Math.round(alt) !== Math.round(k) ? ' (ersetzt ' + eur(alt) + ')' : '');
    if (!z._init) { z._init = true; el('mfh-san').checked = !(alt > 0) || Math.round(alt) === Math.round(k); }
  }
  function schliessen() { var m = el('mfh-modal'); if (m) m.remove(); }
  function setzen(id, wert) { var e = el(id); if (!e) return; e.value = String(Math.round(wert * 100) / 100).replace('.', ','); try { e.dispatchEvent(new Event('input', { bubbles: true })); } catch (x) {} }

  /* v3016 · Marcel 28.10.2026: Mieterliste/Exposé eines MFH „auslesen … und auch die
     'Einheiten erfassen' felder füllen … samt Mietvertrag und Höhe". Die gelesenen Zeilen
     gehen in das Fenster (Schritt Einheiten), NICHT still ins Objekt: übernommen wird erst
     mit „Übernehmen“. Vorhandene Einheiten werden über Nr. oder Lage ergänzt, nie geleert.
     liste: [{nr, lage, art, wfl, zimmer, ist, status, mv_art, mv_beginn, mv_kaution,
              nk_vorauszahlung, mv_letzte_erhoehung, mv_befristet_bis, stellplatz_miete}] */
  /* v5260f3 · Marcel 30.11.2026 (T1): „Eine neue Mieterliste im Bestand ändert die vorhandenen Ist-Mieten nicht und
     zeigt auch keinen Unterschied an". Bei einer bestehenden Zeile bleibt die eigene Angabe (v3016h), aber jede
     Abweichung wird jetzt gemerkt, im Schritt Einheiten markiert und je Einheit oder für alle zur Übernahme
     angeboten. Übernommen wird erst mit dem Knopf, nie still. */
  var ABW_FELDER = { ist: 'Ist-Miete', wfl: 'Fläche', zimmer: 'Zimmer', mv_art: 'Vertragsart', mv_beginn: 'Mietbeginn',
    mv_letzte_erhoehung: 'Letzte Erhöhung', mv_kaution: 'Kaution', nk_vorauszahlung: 'Nebenkosten', stellplatz_miete: 'Stellplatzmiete' };
  var ABW_ZAHL = { ist: '€', wfl: 'm²', zimmer: '', mv_kaution: '€', nk_vorauszahlung: '€', stellplatz_miete: '€' };
  var _abw = [];
  function abwVon(e) { for (var i = 0; i < _abw.length; i++) if (_abw[i].e === e && _abw[i].felder.length) return _abw[i]; return null; }
  function abwWert(k, v) {
    if (v == null || String(v).trim() === '') return '–';
    if (k in ABW_ZAHL) return zahl(v).toLocaleString('de-DE', { maximumFractionDigits: 2 }) + (ABW_ZAHL[k] ? ' ' + ABW_ZAHL[k] : '');
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(v))) return String(v).split('-').reverse().join('.');
    if (k === 'mv_art') { var a = MIETVERTRAG_ARTEN.filter(function (x) { return x[0] === v; })[0]; return a ? a[1].replace(/ \(.*\)$/, '') : String(v); }
    return String(v);
  }
  function abwGleich(k, a, b) {
    if (k in ABW_ZAHL) return Math.abs(zahl(a) - zahl(b)) < 0.005;
    return String(a == null ? '' : a).trim().toLowerCase() === String(b == null ? '' : b).trim().toLowerCase();
  }
  function abwHtml() {
    var offen = _abw.filter(function (x) { return _arbeit.indexOf(x.e) >= 0 && x.felder.length; });
    if (!offen.length) return '';
    return '<div class="mfh-abw" id="mfh-abw"><div class="mfh-abw-kopf"><b>Die neue Mieterliste weicht bei ' + offen.length + (offen.length === 1 ? ' Einheit' : ' Einheiten') + ' ab.</b> '
      + 'Deine Angaben bleiben, bis du übernimmst.'
      + '<button type="button" id="mfh-abw-alle" class="btn btn-outline btn-sm">Alle übernehmen</button></div>'
      + offen.map(function (x) {
          var i = _arbeit.indexOf(x.e);
          return '<div class="mfh-abw-zeile-box"><span class="mfh-abw-we">' + esc(x.e.nr ? 'WE ' + x.e.nr : 'Einheit ' + (i + 1)) + (x.e.lage ? ' · ' + esc(x.e.lage) : '') + '</span>'
            + '<span class="mfh-abw-felder">' + x.felder.map(function (f) { return esc(ABW_FELDER[f.k]) + ' ' + esc(abwWert(f.k, f.alt)) + ' → <b>' + esc(abwWert(f.k, f.neu)) + '</b>'; }).join(', ') + '</span>'
            + '<button type="button" class="btn btn-outline btn-sm" data-abw="' + i + '">Übernehmen</button></div>';
        }).join('') + '</div>';
  }
  function abwAnwenden(x) {
    x.felder.forEach(function (f) { x.e[f.k] = String(f.neu); });
    if (x.felder.some(function (f) { return f.k === 'mv_art'; })) staffelHaken(x.e, true);
    x.felder = [];
  }
  function abwBinden() {
    var host = el('mfh-abw'); if (!host) return;
    host.querySelectorAll('[data-abw]').forEach(function (b) {
      b.onclick = function () { var e = _arbeit[parseInt(b.getAttribute('data-abw'), 10)], x = e && abwVon(e); if (x) { abwAnwenden(x); zeichnen(); } };
    });
    var alle = el('mfh-abw-alle'); if (alle) alle.onclick = function () { _abw.forEach(function (x) { if (_arbeit.indexOf(x.e) >= 0) abwAnwenden(x); }); zeichnen(); };
  }
  /* v5260f3 · Marcel 30.11.2026: bei Staffel- und Indexmiete ist der Haken „in die Mietentwicklung einrechnen“
     beim Einlesen gesetzt. Eine eigene Entscheidung (Haken abgewählt = false) bleibt, außer bei einem neuen Vertrag. */
  function staffelHaken(e, neuerVertrag) {
    if (!e || (e.mv_art !== 'staffel' && e.mv_art !== 'index')) return;
    if (neuerVertrag || e.mv_in_mietentwicklung == null || e.mv_in_mietentwicklung === '') e.mv_in_mietentwicklung = true;
  }
  function vorbelegen(liste) {
    oeffnen(1);
    var leer = _arbeit.length === 1 && !zahl(_arbeit[0].wfl) && !zahl(_arbeit[0].ist) && !String(_arbeit[0].lage || '').trim();
    if (leer) _arbeit = [];
    _abw = [];
    var n = 0;
    (liste || []).forEach(function (w) {
      if (!w) return;
      var nr = String(w.nr || '').trim(), lage = String(w.lage || '').trim();
      /* v5710c · Funktionscheck 02.12.2026 (MFH 16 WE): gelesen 16 Wohnungen, gespeichert 14. WE 7 („1. OG Mitte") fiel in
         WE 6 mit derselben Lage, WE 11 (leer) in WE 10 - die Miete von WE 10 zählte danach als Leerstand. Trägt die Zeile
         eine Nummer, entscheidet NUR die Nummer; die Lage nur, wenn keine Nummer gelesen wurde. */
      var e = _arbeit.filter(function (x) { return nr ? String(x.nr || '') === nr : (lage && String(x.lage || '').toLowerCase() === lage.toLowerCase()); })[0];
      var neu = !e;
      if (!e) { e = { nr: nr || String(_arbeit.length + 1), art: standardArt(), status: 'vermietet' }; _arbeit.push(e); }
      var felder = [];
      Object.keys(w).forEach(function (k) {
        var v = w[k];
        if (v == null || v === '' || k === 'nr') return;
        if (typeof v === 'boolean') { if (neu || e[k] == null || e[k] === '') e[k] = v; return; }   /* v5260f3 · Haken bleiben Haken */
        /* v3016h · eine NEUE Zeile übernimmt alles Gelesene - gemessen: das Ladenlokal blieb „Wohnen“,
           weil die Vorgabe-Art schon gesetzt war. Bei einer bestehenden Zeile bleibt die eigene Angabe. */
        var hat = String(e[k] == null ? '' : e[k]).trim() !== '';
        if (!neu && hat && k !== 'status') {
          /* „unbefristet“ ist die Lesart, wenn eine Mieterliste keine Vertragsart nennt (gemessen Musterpark 21: WE 4 Staffel,
             WE 5 Index, die Liste ohne Spalte Vertragsart). Gegen eine eigene Staffel oder Index ist das keine Abweichung. */
          var _nurVorgabe = k === 'mv_art' && String(v) === 'unbefristet';
          if (ABW_FELDER[k] && !_nurVorgabe && !abwGleich(k, e[k], v)) felder.push({ k: k, alt: e[k], neu: String(v) });   /* v5260f3 */
          return;
        }
        e[k] = String(v);
      });
      if (felder.length) _abw.push({ e: e, felder: felder });
      staffelHaken(e, false);   /* v5260f3 */
      n++;
    });
    zeichnen();
    return n;
  }

  /* v4590 · Marcel 24.11.2026 (Lindenallee 14 aus dem Quick-Check): beim Speichern als Objekt gehen die gelesenen
     Einheiten nicht mehr verloren. Dieselbe Kette wie von Hand (vorbelegen → „Übernehmen“), nur ohne Klick.
     aufgeteilt: eine gelesene Teilungserklärung heißt, das Haus IST schon in Wohnungseigentum aufgeteilt; dann
     der Haken „In Wohnungseigentum aufgeteilt“ und Kosten der Aufteilung 0 (wie der Hinweis im Fenster sagt). */
  function automatisch(liste, o) {
    o = o || {};
    if (!Array.isArray(liste) || !liste.length) return 0;
    var n = vorbelegen(liste);
    if (!n) { schliessen(); return 0; }
    if (o.aufgeteilt) {
      _weg = true;
      if (_auftK == null) _auftK = '0';
      var wf = el('mfh-weg'); if (wf) wf.checked = true;
    }
    uebernehmen();
    schliessen();
    return n;
  }

  /* v3670 · Die Stellplatzmiete je Wohnung (Mietvertrag, Feld stellplatz_miete) rechnete nirgends mit -
     „Übernehmen" setzte nur nkm. Sie gehoert in die Zusatzeinnahmen, Teil Stellplatz (js/ze-aufteilung.js).
     Regel gegen Doppelzaehlung: der Stellplatzanteil wird auf die Summe der Wohnungen ANGEHOBEN, nie
     dazugezaehlt - stehen dieselben Plaetze schon dort (Mieterliste, Exposé), bleibt es bei einer Zahl.
     Ungeteilt gilt ein bisheriger Betrag als Stellplatz (Regelfall, wie im Marktbericht). */
  function stellplatzNachziehen(list) {
    var sum = (list || []).reduce(function (a, e) { return a + (e && e.status !== 'leer' ? (zahl(e.stellplatz_miete) || 0) : 0); }, 0);
    sum = Math.round(sum * 100) / 100;
    var Z = window.DpZeAufteilung;
    if (!(sum > 0) || !Z || !el('ze_stp_monat')) return '';
    var bisher = Z.aufgeteilt() ? (zahl(el('ze_stp_monat').value) || 0) : (zahl(el('ze') && el('ze').value) || 0);
    if (bisher >= sum - 0.005) return '';
    Z.setzen({ stp: sum });
    return 'Stellplatzmiete der Wohnungen ' + eur(sum) + ' in die Zusätzlichen Einnahmen';
  }
  /* v5710d · wie stellplatzNachziehen: die Küchenmiete der Wohnungen (Mietvertrag) hebt den Teil Küche der Zusätzlichen
     Einnahmen auf ihre Summe an, nie dazu (steht derselbe Zuschlag schon dort, bleibt es bei einer Zahl). */
  function kuecheNachziehen(list) {
    var sum = (list || []).reduce(function (a, e) { return a + (e && e.status !== 'leer' ? (zahl(e.kueche_miete) || 0) : 0); }, 0);
    sum = Math.round(sum * 100) / 100;
    var Z = window.DpZeAufteilung;
    if (!(sum > 0) || !Z || !el('ze_kueche_monat')) return '';
    var bisher = zahl(el('ze_kueche_monat').value) || 0;
    if (bisher >= sum - 0.005) return '';
    Z.setzen({ kueche: sum });
    return 'Küchenmiete der Wohnungen ' + eur(sum) + ' in die Zusätzlichen Einnahmen';
  }
  function uebernehmen() {
    if (window.DpPotenzial) _arbeit.forEach(function (e) { if (Array.isArray(e.massnahmen) || e.massnahme || e.kosten) window.DpPotenzial.massnahmenSpiegeln(e); });   /* v2430 */
    var list = _arbeit.filter(function (e) { return zahl(e.wfl) > 0 || zahl(e.ist) > 0 || String(e.lage || '').trim(); });
    var d = ergebnisDaten();
    var jahrFeld = el('mfh-soll-jahr');
    var sollAb = jahrFeld ? Math.round(zahl(jahrFeld.value)) : Math.round(zahl(daten().sollAbJahr));
    var wegFeld = el('mfh-weg');
    window._dpMfh = { einheiten: list, gebaeude: _geb, gnd: gnd(), aufgeteilt: wegFeld ? wegFeld.checked : _weg, sollAbJahr: sollAb > 0 ? sollAb : null, aufteilungskosten: _auftK, haus_massnahmen: _hausM.filter(function (m) { return m && m.id; }), stand: new Date().toISOString().slice(0, 10) };   /* v2430: aufteilungskosten · v2966: haus_massnahmen */
    var s = summe(list), meldung = list.length + ' Einheiten übernommen';
    if (list.length) {
      /* v3029-import · Die Summe ersetzt die Wohnfläche nur, wenn JEDE Einheit eine Fläche hat. Bis
         v3028 überschrieb eine Teilsumme (5 von 6 Einheiten mit m²) eine richtige Gesamtfläche. */
      var ohneFl = list.filter(function (e) { return !(zahl(e.wfl) > 0); }).length;
      if (s.flaeche > 0 && !ohneFl) setzen('wfl', s.flaeche);
      else if (s.flaeche > 0) meldung += ' · Wohnfläche NICHT übernommen: ' + ohneFl + ' von ' + list.length + ' Einheiten ohne m²';
      setzen('einheiten', s.wohnen);
      if (s.ist > 0) setzen('nkm', s.ist);
      try { var _stpT = stellplatzNachziehen(list); if (_stpT) meldung += ' · ' + _stpT; } catch (x) {}   /* v3670 */
      try { var _kueT = kuecheNachziehen(list); if (_kueT) meldung += ' · ' + _kueT; } catch (x) {}   /* v5710d */
      /* v3029-import · wie nach einer Eingabe von Hand: Mietausfall-Vorgabe in ein leeres Feld */
      try { if (s.ist > 0 && window.dpImportFolgen) window.dpImportFolgen(['nkm']); } catch (x) {}
      /* v3001b · Marcel 27.10.2026: „wenn man Einheiten anlegt, muss sich der Vermietungsstand
         automatisch anpassen“. Abgeleitet aus dem Status der Einheiten, nie geraten. */
      var vs = vermstandAus(s);
      var vsel = el('vermstand');
      if (vs && vsel && vsel.value !== vs) { vsel.value = vs; try { vsel.dispatchEvent(new Event('change', { bubbles: true })); } catch (x) {} meldung += ' · Vermietungsstand: ' + vs; }
      /* v1738 · die Zimmer wandern mit — bisher standen sie in jeder
         Einheitenzeile und mussten in den Objektdetails NOCH EINMAL von
         Hand gepflegt werden. Zwei Orte für dieselbe Zahl heisst: einer
         ist irgendwann falsch. Gezaehlt wird ueber alle Zeilen, auch
         Gewerbe — das Feld fragt nach dem Objekt, nicht nach den
         Wohnungen. */
      var zi = list.reduce(function (a, e) { return a + zahl(e.zimmer); }, 0);
      if (zi > 0) { setzen('zimmer', zi); meldung += ' · ' + zi + ' Zimmer'; }
      /* ═══ v1622 · DIE SOLL-MIETE GEHT IN DIE MIETENTWICKLUNG ═════════
         Marcels Vorgabe vom 26.09.2026: "bitte auch bei dem MFH-
         Konfigurator die Soll-Miete im Tab Miete unter Mietentwicklung
         eintragen."

         Sie wurde bisher BERECHNET (`s.soll`) und dann fallengelassen —
         der Konfigurator hat sie erhoben, gezeigt und niemandem
         weitergereicht. Wer sie nutzen wollte, musste sie abschreiben.

         EINHEITENWECHSEL, und genau daran waere es sonst gescheitert:
         der Konfigurator fuehrt die Soll-Miete je Einheit in EURO PRO
         MONAT, das Feld `me_soll` ("Soll-Mietspiegel") in EURO PRO
         QUADRATMETER. Uebertragen wird deshalb die Summe geteilt durch
         die Gesamtflaeche — nicht die Summe selbst. Eine Monatsmiete in
         ein Quadratmeterfeld zu schreiben waere ein Faktor in der
         Groessenordnung der Wohnflaeche.

         `s.soll` faellt je Einheit auf die Ist-Miete zurueck, wo keine
         Soll-Miete steht — die Summe ist also der erzielbare Gesamt-
         ertrag, nicht nur der veraenderte Teil. Leerstehende Einheiten
         zaehlen dort mit, bei `s.ist` nicht; genau das ist das
         Aufholpotenzial. */
      if (s.hatSollEigen && s.flaeche > 0 && s.sollEigen > 0) {   /* v2486: nur die eigene Angabe, wie bisher */
        setzen('me_soll', s.sollEigen / s.flaeche);
        meldung += ' · Soll-Mietspiegel ' +
          (Math.round(s.sollEigen / s.flaeche * 100) / 100).toFixed(2).replace('.', ',') + ' €/m²';
        /* Die angestrebte Entwicklung ergibt sich aus denselben zwei
           Zahlen. Sie NICHT mitzusetzen hiesse, den Nutzer dieselbe
           Rechnung von Hand machen zu lassen. */
        /* v2410 - NICHT, wenn ein Soll-Jahr steht: dann bringt der Sprung
           (mietentwicklung.js, sollSprung) dieselben Prozent schon einmal
           ein, und Detail rechnete Soll / Ist doppelt. */
        if (s.ist > 0 && s.sollEigen > s.ist && !(sollAb > 0)) {
          setzen('me_pct', (s.sollEigen - s.ist) / s.ist * 100);
          meldung += ' · Entwicklung ' +
            (Math.round((s.sollEigen - s.ist) / s.ist * 1000) / 10).toFixed(1).replace('.', ',') + ' %';
        }
      }
      if (s.kosten > 0 && el('mfh-san') && el('mfh-san').checked) { setzen('san', s.kosten); if (typeof window.syncSanTaxOnSanInput === 'function') try { window.syncSanTaxOnSanInput(); } catch (x) {} }
      /* Zustand und RND nur uebernehmen, wenn der Nutzer im Ergebnis
         zugestimmt hat — nie still. */
      /* v1629 · Die vier Gebaeude-Gewerke zurueck in den Objekt-Tab.
         Ohne sie steht im RND-Gutachten nur die Summe und keine
         Herleitung - und das faellt erst im fertigen Dokument auf. */
      var _zurueck = inObjektZurueck();
      if (_zurueck.length) meldung += ' · ' + _zurueck.join(', ') + ' ins Objekt übernommen';
      /* v2483 · die GENAUE Punktzahl des Hauses, nicht die naechste der fuenf
         festen Stufen (optionFuer machte aus 7 Punkten 8). Fehlt die Option,
         bekommt sie eine eigene - wie objekt-reiter.js modPunkteSchreiben. */
      if (el('mfh-uep') && el('mfh-uep').checked && el('mod_punkte') && modQuelle() !== 'felder' && d.hausPunkte != null) {   /* v2540 */
        var _mpSel = el('mod_punkte'), _mpV = String(d.hausPunkte);
        if (!Array.prototype.some.call(_mpSel.options || [], function (o) { return o.value === _mpV; })) {
          var _o = document.createElement('option'); _o.value = _mpV; _o.textContent = _mpV + ' Punkte (aus den Einheiten)'; _o.setAttribute('data-oe-auto', '1'); _mpSel.appendChild(_o);
        }
        _mpSel.value = _mpV;
        try { _mpSel.dispatchEvent(new Event('change', { bubbles: true })); } catch (x) {}
        meldung += ' · Modernisierungsgrad ' + _mpV + ' P.';
      }
      /* v2483 · die Zinssatz-Zeile (und mit ihr window._dpHausRnd) zu den neuen Punkten nachziehen */
      try { if (window.DealPilotObjektReiter && typeof DealPilotObjektReiter.automatik === 'function') setTimeout(DealPilotObjektReiter.automatik, 200); } catch (x) {}
      if (el('mfh-uer') && el('mfh-uer').checked && d.rndGew > 0) {
        var r = Math.round(d.rndGew), sel = el('afa_satz'), feld = el('afa_rnd_jahre');
        if (!feld && sel && window.DpAfaEigen) { sel.value = 'eigen'; try { sel.dispatchEvent(new Event('change', { bubbles: true })); } catch (x) {} feld = el('afa_rnd_jahre'); }
        if (feld) {
          var g = el('afa_eigen_grundlage'); if (g && !g.value) g.value = 'Einheitenbewertung MFH (Anlage 2, indikativ)';
          feld.value = String(r); try { feld.dispatchEvent(new Event('input', { bubbles: true })); } catch (x) {}
          meldung += ' · AfA aus RND ' + r + ' Jahre';
        }
      }
    }
    /* ═══ v2410 · DIE WOHNUNGEN RECHNEN AUCH ═════════════════════════
       Bis hier setzte das Uebernehmen `me_soll`/`me_pct` - Felder des
       Detail-Modus -, den Modus selbst aber nicht. Im Prognose-Modus
       (Auslieferungszustand) blieben beide wirkungslos, gemessen an
       Westerfeldstr. 140: me_modus „detail" mit leerer Anzahl
       Erhoehungen, also Faktor 1,0 auf alle Jahre.

       Das Ziel ist „Aus Wohnungen": es liest genau das, was hier gerade
       erhoben wurde (Ist, Staffel, Soll je Wohnung). Umgestellt wird
       nur, wenn der Modus etwas zu rechnen hat, und die Meldung sagt es. */
    var ME = window.MietEntwicklung;
    /* v2481 · auch die von DealPilot GERECHNETE Soll-Miete (Vergleichsmiete, Kappung) zaehlt -
       s.hatSoll kennt nur die eigene Angabe. Gemessen (Drehbuch Modul 26): sechs Wohnungen mit
       Vergleichsmiete, der Modus blieb auf Prognose. */
    var _hatSollP = false; try { _hatSollP = !!(window.DpPotenzial && window.DpPotenzial.modell({ einheiten: list, gebaeude: _geb }).hat_soll); } catch (x) {}
    if (list.length && ME && typeof ME.setMode === 'function' && typeof ME.einheitenNutzbar === 'function'
        && ME.einheitenNutzbar() && (s.hatSoll || _hatSollP || list.some(function (e) { return e.mv_in_mietentwicklung; }))) {
      if (ME.getMode() !== 'einheiten') meldung += ' · Mietentwicklung: aus Wohnungen';
      ME.setMode('einheiten');   /* ruft calc() selbst */
    } else if (typeof window.calc === 'function') window.calc();
    if (jahreSchreiben()) { meldung += ' · Miete je Jahr'; try { if (typeof window.DpSpeichernFolge === 'function') window.DpSpeichernFolge(); } catch (x) {} }   /* v3860 */
    schliessen(); knopf();
    try { if (window.DpPotenzial) window.DpPotenzial.objektKarte(); } catch (x) {}   /* v2430 */
    if (typeof window.toast === 'function') window.toast('✓ ' + meldung);
  }

  /* ── Kennzahlen Ist gegen Soll (Stufe 2) ─────────────────────────── */
  /* v3256 · Marcel 09.11.2026: „was hat das dort zu suchen?" - bis v3255 haengte sich
     die Karte hinter #r-sanfin, also in die Uebersicht des Reiters FINANZIERUNG (seit
     v1451). Sie vergleicht Kennzahlen (Kaltmiete, Bruttomietrendite, DSCR) - jetzt eine
     eigene Karte #mfh-istsoll im Reiter Bewertung unter „Alle Kennzahlen" (index.html).
     Kein Rueckfall auf den alten Ort: fehlt die Karte, wird nichts gezeichnet. */
  function istSoll() {
    var host = el('mfh-istsoll');
    if (!host) return;
    var d = daten(), s = summe(d.einheiten || []), K = (window.State && window.State.kpis) || {};
    if (!artAktiv((el('objart') && el('objart').value) || '') || !s.hatSoll || !(K.kp > 0)) { host.style.display = 'none'; return; }
    var ist_j = (K.nkm_j || 0), ze_j = zahl(el('ze') && el('ze').value) * 12, soll_j = s.soll * 12 + ze_j;
    var bmySoll = (window.DealKpis && typeof window.DealKpis.compute === 'function')
      ? window.DealKpis.compute({ kp: K.kp, nkm: s.soll, ze: ze_j / 12 }).bmy : null;   /* v2410 */
    var dscrSoll = null;
    if (window.Dscr && window.Dscr.compute) dscrSoll = window.Dscr.compute({ nkm_j: s.soll * 12, ze_j: ze_j, zins_j: K.zins_j, tilg_j: K.tilg_j, bsv_j: K.d1IsAussetzung ? (K.bspar_j || 0) : 0, bwk_cf: K.bwk_cf }).netto;   /* v3031 */
    function p(n) { return (n == null || !isFinite(n)) ? '—' : n.toFixed(2).replace('.', ',') + ' %'; }
    function f(n) { return (n == null || !isFinite(n)) ? '—' : n.toFixed(2).replace('.', ','); }
    function z(l, a, b) { return '<tr><td style="padding:4px 0;color:var(--muted,#6B6356)">' + l + '</td><td style="text-align:right;padding:4px 8px">' + a + '</td><td style="text-align:right;padding:4px 0;font-weight:600">' + b + '</td></tr>'; }
    host.style.display = '';
    /* v3256 · Kopf wie die Nachbarkarten im Reiter Bewertung (.ct ct-pro) */
    host.innerHTML = '<div class="ct ct-pro"><span class="ct-ico"><svg width="22" height="22"><use href="#i-gauge"/></svg></span>Ist gegen Soll · ' + d.einheiten.length + ' Einheiten</div>' +
      '<table style="width:100%;border-collapse:collapse;font-size:13px"><tr style="font-size:11px;color:var(--muted,#8A8272)"><td></td><td style="text-align:right;padding:0 8px">Ist (heute)</td><td style="text-align:right">Soll</td></tr>' +
      z('Kaltmiete p. a.', eur(ist_j), eur(soll_j)) +
      /* v2410 - beide Spalten auf DERSELBEN Basis. Hier stand Ist = K.bmy
         (auf Kaufpreis) gegen Soll = soll_j / K.gi (auf Gesamtinvestition):
         der Soll-Wert lag damit allein durch den Nenner niedriger, um den
         Anteil der Nebenkosten und Sanierung. Die Soll-Rendite kommt jetzt
         aus demselben Kern wie die Ist-Rendite (DealKpis.compute, bmy =
         (NKM + Zusatzeinnahmen) x 12 / Kaufpreis) - nicht nachgerechnet.
         Die Zusatzeinnahmen stehen in beiden Spalten (K.nkm_j enthaelt sie). */
      z('Bruttomietrendite', p(K.bmy) + '<div style="font-size:10.5px;color:var(--muted,#8A8272)">auf Kaufpreis</div>', p(bmySoll) + '<div style="font-size:10.5px;font-weight:400;color:var(--muted,#8A8272)">auf Kaufpreis</div>') +
      z('DSCR', f(K.dscr), f(dscrSoll)) +
      z('Leerstand', s.leer ? s.leer + ' WE' : '—', '—') +
      /* v3750 · die Zeile „Maßnahmen" ist raus: Maßnahmen und ihre Umlage gehören ins Zielbild, nicht in diese Spalte */
      '</table><div class="cf-hint" style="margin-top:4px">Soll = Mieterhöhung nach § 558 BGB und vertragliche Erhöhungen, die Mieter bleiben, Leerstand bleibt leer (dieselbe Stufe wie in der Pilot-Analyse). Gleiche Finanzierung und Kosten. Zielmiete und Maßnahmen stehen im Zielbild. '
      + (d.sollAbJahr > 0 ? 'Ab Jahr ' + d.sollAbJahr + ' rechnet die Mietentwicklung mit der Soll-Miete.' : 'Die Rechnung oben bleibt beim Ist, ein Jahr für den Sprung steht im Konfigurator, Schritt 4.') + '</div>';
  }
  function anhaengen() {
    if (typeof window.calc !== 'function') return false;
    if (window.calc._dpMfhHook) return true;
    var alt = window.calc;
    var neu = function () { var r = alt.apply(this, arguments); try { setTimeout(istSoll, 380); } catch (e) {} return r; };
    for (var k in alt) { if (Object.prototype.hasOwnProperty.call(alt, k)) neu[k] = alt[k]; }
    neu._dpMfhHook = true; window.calc = neu; return true;
  }
  var _n = 0;
  function haken() { if (!anhaengen() && ++_n < 12) setTimeout(haken, 400); }

  /* ══ v3001b · VERMIETUNGSSTAND: AUS DEN EINHEITEN, GEGEN DIE ANDEREN FELDER GEPRUEFT ══
     Marcel 27.10.2026: „das muss auch abgeprueft werden mit anderen Feldern, ob das da auch so ist“.
     Geprueft wird nur, was sich widersprechen KANN: Auswahl gegen Status der Einheiten, Status einer
     Einheit gegen ihre Ist-Miete, Ist-Miete im Reiter Miete gegen die Summe der Einheiten; ohne
     Einheiten die Auswahl gegen die Ist-Miete. Hinweis, keine Sperre - geaendert wird nur beim
     Uebernehmen der Einheiten. */
  function vermstandAus(s) {
    if (!s || !s.anzahl) return null;
    return s.leer === 0 ? 'Vollvermietet' : (s.leer >= s.anzahl ? 'Leer' : 'Teilweise leer');
  }
  function vermstandPruefen() {
    var sel = el('vermstand'); if (!sel) return [];
    var f = sel.closest ? sel.closest('.f') : null;
    var box = el('dp-verm-hinweis');
    if (!box && f) { box = document.createElement('div'); box.id = 'dp-verm-hinweis'; box.style.cssText = 'font-size:11.5px;line-height:1.4;color:#B8625C;margin-top:4px'; f.appendChild(box); }
    var h = [], v = sel.value, nkm = zahl(el('nkm') && el('nkm').value);
    var list = (artMitEinheiten() && window._dpMfh && Array.isArray(window._dpMfh.einheiten)) ? window._dpMfh.einheiten.filter(function (e) { return zahl(e.wfl) > 0 || zahl(e.ist) > 0 || String(e.lage || '').trim(); }) : [];
    if (list.length) {
      var s = summe(list), soll = vermstandAus(s);
      if (soll && v !== soll) h.push('Laut Einheiten ' + soll.toLowerCase() + ' (' + s.leer + ' von ' + s.anzahl + ' leer), die Auswahl sagt „' + v + '“.');
      list.forEach(function (e, i) {
        var n = String(e.nr || (i + 1)) + (e.lage ? ' (' + e.lage + ')' : '');
        if (e.status === 'leer' && zahl(e.ist) > 0) h.push('Einheit ' + n + ' steht auf leer, trägt aber eine Ist-Miete von ' + eur(zahl(e.ist)) + ' — sie zählt nicht mit.');
        else if (e.status !== 'leer' && !(zahl(e.ist) > 0)) h.push('Einheit ' + n + ' steht auf vermietet, aber ohne Ist-Miete.');
      });
      if (s.ist > 0 && nkm > 0 && Math.abs(nkm - s.ist) > 1) h.push('Ist-Miete im Reiter Miete ' + eur(nkm) + ' weicht von der Summe der vermieteten Einheiten ' + eur(s.ist) + ' ab.');
    } else {
      if (v === 'Vollvermietet' && !(nkm > 0)) h.push('Vollvermietet, aber im Reiter Miete steht keine Ist-Miete.');
      if (v === 'Leer' && nkm > 0) h.push('Leer, aber im Reiter Miete steht eine Ist-Miete von ' + eur(nkm) + '.');
    }
    if (box) { box.innerHTML = h.map(function (t) { return '⚠ ' + esc(t); }).join('<br>'); box.style.display = h.length ? '' : 'none'; }
    return h;
  }
  document.addEventListener('change', function (e) { if (e.target && (e.target.id === 'vermstand' || e.target.id === 'objart')) vermstandPruefen(); });
  document.addEventListener('input', function (e) { if (e.target && e.target.id === 'nkm') vermstandPruefen(); });
  window.addEventListener('dp:object-ready', function () { setTimeout(vermstandPruefen, 900); });

  function start() {
    haken();
    var a = el('objart'); if (a && !a._mfhBound) { a._mfhBound = true; a.addEventListener('change', knopf); }
    knopf();
  }
  window.addEventListener('dp:object-ready', function () { setTimeout(knopf, 250); setTimeout(istSoll, 700); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  /* v2027 - `artMitEinheiten` ist die AUSKUNFT zu ARTEN_MIT_EINHEITEN
     (Z. 32). Die Mietentwicklung braucht dieselbe Antwort, darf die
     Liste aber nicht kopieren: eine zweite Liste waere beim naechsten
     neuen Objekttyp veraltet - und sie wuerde lautlos falsch
     antworten, nicht fehlen. Ohne Argument liest sie das Feld selbst. */
  function artMitEinheiten(art) {
    if (art == null) art = (el('objart') && el('objart').value) || '';
    return artAktiv(art);   /* D3 · DHH/EFH zählen erst mit erfassten Einheiten als Haus mit Einheiten */
  }
  window.DpMfhEinheiten = { /* v2430: Punkte-Helfer fuer potenzial.js - keine zweite Tabelle */
    punkteVon: punkteVon, maxPunkte: maxPunkte, labelVon: labelVon, punkteObjekt: punkteObjekt, WE_IDS: WE_IDS, GEB_IDS: GEB_IDS,
    vermstandPruefen: vermstandPruefen /* v3001b */, vertragAblegen: vertragAblegen /* v3160 */, vorbelegen: vorbelegen /* v3016 */, automatisch: automatisch /* v4590 */,
    oeffnen: oeffnen, knopf: knopf,
    /* v3027 · eine Einheit gezielt öffnen (Absprung aus der Vertragsübersicht im Reiter Miete) */
    jahreOeffnen: jahreOeffnen,   /* v3860 */
    artErlaubt: artErlaubt /* D4 */, einheitOeffnen: function (i) { oeffnen(1); setTimeout(function () { wohnungOeffnen(i); }, 0); }, istSoll: istSoll, berichtDaten: berichtDaten, artMitEinheiten: artMitEinheiten, hausPunkte: hausPunkte /* v2483 */, modQuelle: modQuelle, hatEinheiten: hatEinheiten /* v2540 */, _summe: summe, stellplatzNachziehen: stellplatzNachziehen /* v3670 */, kuecheNachziehen: kuecheNachziehen /* v5740 */, _punkte: punkteEinheit, _ergebnis: ergebnisDaten,
    /* v2087: die elf Vertragsformen mitexportiert. Der Reiter Miete
       braucht dieselbe Liste fuer die Objektebene (Backlog N60.8-alt) -
       eine zweite Liste dort waere der Anfang der Abweichung. */
    vertragsarten: MIETVERTRAG_ARTEN,
    /* v2156: die Stufen-Tabelle mitexportiert. `_buildAIPayload()`
       uebersetzt die Rohcodes `0/h/v`, bevor sie in den Prompt gehen —
       bis v2155 kam dort „dach=v" an und das Modell musste raten. Eine
       zweite Tabelle in ui.js waere der Anfang der Abweichung, genau wie
       bei den Vertragsarten eine Zeile hoeher. */
    STUFE_ZU_OBJEKT: STUFE_ZU_OBJEKT };
})();

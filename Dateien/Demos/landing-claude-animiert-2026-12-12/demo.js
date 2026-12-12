/* Demo landing-claude-animiert (12.12.2026). Reines JS ohne Framework.
   Alle Texte stammen unverändert aus frontend/landing/claude-chatgpt.html. */
(function(){
'use strict';

var MQ = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches:false };
function ruhig(){ return MQ.matches || document.documentElement.classList.contains('ruhig'); }
if (MQ.matches) document.documentElement.classList.add('ruhig');

/* ---------- Themen (Wortlaut der Seite) ---------- */
var THEMEN = [
  { nr:'01', name:'Objekte und Portfolio', h:'Dein Bestand auf Zuruf',
    lead:'Alle Objekte, einzeln oder zusammen, mit Ansichten im DealPilot-Design.',
    li:['<b>Objektliste</b> mit Objektnummer, Status, Score und Kennzahlen als Karten',
        '<b>Steckbrief</b> eines Objekts mit Gesamtbewertung, Finanzierung, Miete und Marktberichten',
        '<b>Rangliste</b> („Welches Objekt hat den höchsten Cashflow?“) und <b>Vergleich</b> von zwei bis sechs Objekten',
        '<b>Portfolio</b> mit Vermögensbilanz, Projektion auf 1, 5 und 10 Jahre und allen Objekten einzeln',
        '<b>Objekt-Cockpit</b> eines Bestandsobjekts: Plan beim Ankauf gegen heute',
        'Gespeicherte <b>Portfolio-Analyse</b>, <b>Track Record</b> und <b>Bankübersicht</b> aller Darlehen',
        '<b>Felder über alle Objekte</b> lesen, etwa Baujahr, Heizung oder Zinsbindung',
        '<b>Offene Punkte</b> je Objekt mit Quelle und Fälligkeit, <b>doppelt angelegte Objekte</b> finden',
        'Objekt <b>anlegen</b>, Felder und Darlehen <b>ändern</b>, Status Ankauf, Bestand oder Verloren setzen, jeweils erst nach deinem Ja'],
    bild:'portfolio.webp', w:720, hh:1000,
    alt:'Ansicht Portfolio im Connector: Portfolio-Score, Kaufpreissumme, Restschuld, Cashflow, Projektion und Objekte im Bestand, Beispieldaten',
    cap:'Portfolio als Ansicht im Chat. Beispieldaten.', frage:'Wie steht mein Portfolio?' },
  { nr:'02', name:'Analyse und Quick-Check', h:'Lohnt sich das Objekt?',
    lead:'Vom ersten Exposé bis zum Score im Detail, ohne die App zu öffnen.',
    li:['<b>Quick-Check</b> Schritt für Schritt mit Score, Prüfsteinen, Zielkaufpreis und Urteil',
        'Quick-Check <b>als Objekt übernehmen</b> oder einem vorhandenen Objekt zuordnen',
        '<b>Deal-Check aus Eckdaten</b> und <b>erste Einschätzung</b> ohne Speichern und ohne Kosten',
        '<b>Score im Detail</b>: Deal Score und Investor Deal Score mit allen Kategorien, Gewichten und Begründungen',
        '<b>Kennzahlen</b> wie Cashflow, DSCR, LTV und Bruttomietrendite',
        '<b>Was wäre wenn</b>: anderer Preis, Zins oder Eigenkapital, vorher und nachher',
        '<b>Cashflow-Hebel</b> je Objekt und für den ganzen Bestand',
        'Gespeicherte <b>Pilot-Analyse</b> lesen, <b>Soll und Ist</b> seit dem Ankauf, Frage an den <b>Co-Piloten</b>',
        '<b>Fehlende Felder</b> mit Zweck und belegten Vorschlägen, etwa die Bruttogrundfläche aus der Wohnfläche',
        '<b>Akquise</b>: Exposé einlesen, Fall anlegen, Board von Treffer bis Entschieden',
        '<b>ImmoMetrica</b> mit eigenem Konto: Suchaufträge, neue Treffer, Wächter auf Zielpreis und Rendite, Angebot übernehmen'],
    bild:'quickcheck.webp', w:720, hh:1330,
    alt:'Ansicht Quick-Check im Connector: Ersteinschätzung mit Score, Prüfsteine, Teilscores, Zielkaufpreis und Cashflow im Jahr, Beispieldaten',
    cap:'Quick-Check mit Urteil und Zielkaufpreis. Beispieldaten.', frage:'Mach einen Quick-Check für das Exposé im Anhang.' },
  { nr:'03', name:'Marktbericht und Bewertung', h:'Was das Objekt wert ist',
    lead:'Bewertungen über dein Kontingent, nie ohne vorherige Preisansage.',
    li:['<b>Preisansage</b> aller drei Stufen, du wählst. Abgerufen wird erst nach deinem ausdrücklichen Ja',
        '<b>Marktbericht</b> Stufe 1 bis 3 bis zur Wertermittlung nach ImmoWertV abrufen',
        '<b>Marktpreisindikation zu einer Adresse</b>, auch ohne angelegtes Objekt',
        '<b>Vorhandene Berichte</b> als Ansicht im Aufbau des Profi-Berichts und als Liste, ohne Kosten',
        '<b>Marktmiete</b> an einem Ort mit Stand und Herkunft jeder Quelle',
        '<b>PDFs</b> wie in der App: Investment Case, Bankfassung, Kurzfassung, Kaufpreisaufteilung, Werbungskosten, Profi-Bericht, Track Record, Bankexport. Der Link gilt 15 Minuten',
        'Automatische Marktpreisindikation im Quick-Check <b>ein- oder ausschalten</b>'],
    bild:'marktbericht-seite-1.webp', w:1200, hh:1697,
    alt:'Erste Seite des Beispielberichts: Marktbericht mit Wertermittlung für ein Mehrfamilienhaus in Bielefeld, Verkehrswert 735.000 Euro',
    cap:'Beispielbericht Stufe 3, Mehrfamilienhaus in Bielefeld: Verkehrswert <b>735.000 €</b> aus dem Ertragswertverfahren, 12 Seiten. Werte für das Beispiel verändert. <a href="https://dealpilot.immo/claude-chatgpt.html#beispielberichte">Beispielbericht durchblättern ↑</a>',
    frage:'Was ist das Haus wert? Nenn mir zuerst den Preis.', art:'bericht' },
  { nr:'04', name:'Unterlagen', h:'Hochladen, auslesen, übernehmen',
    lead:'DealPilot liest deine Unterlagen. Übernommen wird, was du bestätigst.',
    li:['<b>Hochlade-Link</b> für bis zu 15 Dateien, gültig 30 Minuten, nur für dein Konto',
        '<b>Auslese prüfen</b>: jeder Wert mit Datei und Seite, unsichere Werte markiert',
        'Werte in ein neues oder vorhandenes Objekt <b>übernehmen</b>, die Originale landen in dessen Ablage',
        '<b>Exposé-Text</b> direkt aus dem Chat einlesen',
        '<b>Ausgewertete Unterlagen</b> lesen: Risiken, WEG-Beschlüsse, Baulasten, offene Fragen',
        '<b>Belege je Steuerjahr</b> mit Posten und Summen je Zeile der Anlage V',
        '<b>Ablage</b> durchsehen und eine Datei direkt in DealPilot öffnen'],
    bild:'unterlagen.webp', w:1090, hh:360,
    alt:'Hochlade-Seite von DealPilot für Unterlagen eines Objekts, bis 10 Dateien, Beispieldaten',
    cap:'Die Hochlade-Seite öffnet sich in DealPilot, nicht im Chat. Beispieldaten.',
    frage:'Lies mir das WEG-Protokoll und nenn die Risiken.', art:'browser' },
  { nr:'05', name:'Miete und Mieterhöhung', h:'Was die Miete hergibt',
    lead:'Mietleiter je Wohnung nach § 558 BGB, mit Terminen und Begründung.',
    li:['<b>Mieterliste</b> je Wohnung: Fläche, vermietet oder leer, Ist- und Soll-Miete',
        '<b>Mieterhöhung berechnen</b>: zulässige Miete mit Kappungsgrenze, Vergleichsmiete und Sperrfrist, Ziel bei Neuvermietung',
        'Mieterhöhung in die Liste des Objekts <b>eintragen</b>, nach deinem Ja',
        '<b>Mietspiegel</b> und ortsübliche Vergleichsmiete für eine Gemeinde oder ein Objekt',
        '<b>Miettabelle</b> nach Baujahr, Größe und Modernisierung',
        '<b>Mietpotenzial in einem Jahr</b> über alle Objekte mit Grund je Wohnung, dazu das Zielbild',
        '<b>Bewirtschaftungskosten</b> und Sanierung je Objekt lesen',
        'Mit verknüpfter Hausverwaltungssoftware ViVi: Einheiten, Mietverhältnisse, Vorgänge und Handwerkeraufträge'],
    bild:'miete.webp', w:720, hh:720,
    alt:'Ausschnitt Steckbrief im Connector: Kaltmiete im Jahr im Bestand und nach Mieterhöhung, Kennzahlen je Stufe, Beispieldaten',
    cap:'Miete im Bestand und nach Mieterhöhung. Beispieldaten.', frage:'Wo kann ich in einem Jahr die Miete erhöhen?' },
  { nr:'06', name:'Jahresabschluss', h:'Das Steuerjahr im Gespräch',
    lead:'Anlage V, Steuerwirkung und Ist gegen Plan, je Objekt oder für den ganzen Bestand.',
    li:['<b>Jahresabschluss</b> je Objekt und für das Portfolio, mit Einnahmen und Ausgaben bis zum Ergebnis',
        '<b>Jahresabgleich</b> Schritt für Schritt: Miete, Leerstand, Restschuld und Posten der Anlage V',
        'Schritte des Jahres <b>festschreiben</b>, nach deinem Ja',
        '<b>Steuer-Checkliste</b>: was für ein Jahr erledigt ist und was fehlt',
        '<b>Steuerwerte je Jahr</b> und <b>Steuerverlauf</b> über alle gespeicherten Jahre',
        'PDF <b>Werbungskosten mit Anlage V</b>',
        'Mit ViVi: Buchungen des Jahres und Darlehen mit Restschuld'],
    bild:'jahresabschluss.webp', w:720, hh:1090,
    alt:'Ansicht Jahresabschluss im Connector: Einnahmen, Werbungskosten, Ergebnis Anlage V, Steuerwirkung, Wasserfall und Ist gegen Plan, Beispieldaten',
    cap:'Jahresabschluss eines Bestandsobjekts. Beispieldaten.', frage:'Was fehlt mir noch für die Steuer 2025?' },
  { nr:'07', name:'Makler-Hub', marke:'nur Linie Makler', h:'Vorgänge, Interessenten, Unterschriften',
    lead:'Für Makler mit gebuchtem <a href="https://dealpilot.immo/loesungen.html#makler-hub">Makler-Hub</a> und freigeschalteter Linie Makler.',
    li:['<b>Vorgänge</b> als Liste mit Schritt und Status, ein <b>Vorgang</b> mit Aktionen, Dokumenten und Interessenten',
        '<b>Unterschriften</b>: Stand je Dokument und Unterzeichner, Unterschrift anfordern',
        'Vorgang anlegen, Interessenten erfassen und verschieben, Bewertung anstoßen, Notizen speichern',
        '<b>Mail-Entwurf</b> schreiben, gesendet wird erst nach deinem Ja',
        'Mit verknüpftem Hub: <b>Tagesplan</b> mit Terminen und Aufgaben und das <b>Postfach</b>',
        'Namen, E-Mail-Adressen und Telefonnummern erscheinen im Chat nur als Platzhalter'],
    bild:'makler.webp', w:720, hh:945,
    alt:'Ansicht Makler-Vorgang im Connector: Schritt, Eigentümer als Platzhalter, nächste Schritte und Dokumente mit Unterschrift-Stand, Beispieldaten',
    cap:'Ein Vorgang des Makler-Hubs. Personen als Platzhalter.', frage:null },
  { nr:'08', name:'Einrichtung', h:'Womit willst du starten?',
    lead:'Derselbe Einstieg wie in der App, als Wahlkarten im Chat.',
    li:['<b>Start</b>: DealPilot einrichten, neues Objekt oder Quick-Check',
        '<b>Geführte Einrichtung</b>: Wohnort für die Grunderwerbsteuer, Anlegerprofil, Bewertungsprofil, Vorgaben zur Finanzierung',
        '<b>Objekt geführt erfassen</b> wie die geführte Eingabe der App, mit Kennzahlen in der Vorschau',
        '<b>Integrationen</b> einrichten und ihren Stand sehen: Makler-Hub, ViVi, Telegram-Bot, API-Schlüssel, ImmoMetrica',
        'Fertige Abläufe, etwa „Objekt prüfen und anlegen“, „Steuerjahr vorbereiten“ oder „Portfolio-Überblick“',
        '<b>Hilfe</b> durchsuchen, dieselben Texte wie im Hilfe-Fenster der App'],
    bild:'einrichtung.webp', w:720, hh:545,
    alt:'Ansicht Start im Connector: Wahlkarten DealPilot einrichten, Neues Objekt, Quick-Check und Unterlagen hochladen',
    cap:'Der Einstieg als Wahlkarten. Beispieldaten.', frage:null }
];

/* ---------- Ablauf-Helfer: jede neue Runde bricht die alte ab ---------- */
var ABBRUCH = 'abbruch';
function Lauf(){ this.gen = 0; }
Lauf.prototype.neu = function(){
  var self = this, g = ++this.gen;
  return {
    ok: function(){ return g === self.gen; },
    warte: function(ms){
      return new Promise(function(res, rej){
        if (ruhig()) { g === self.gen ? res() : rej(ABBRUCH); return; }
        setTimeout(function(){ g === self.gen ? res() : rej(ABBRUCH); }, ms);
      });
    }
  };
};
Lauf.prototype.stopp = function(){ this.gen++; };
function leise(e){ if (e !== ABBRUCH) console.error(e); }

function tippe(r, el, text, ms){
  ms = ms || 45;
  if (ruhig()) { el.textContent = text; el.classList.remove('tippt'); return Promise.resolve(); }
  el.textContent = ''; el.classList.add('tippt');
  var i = 0;
  return new Promise(function(res, rej){
    (function schritt(){
      if (!r.ok()) { el.classList.remove('tippt'); rej(ABBRUCH); return; }
      i++; el.textContent = text.slice(0, i);
      if (i >= text.length) { el.classList.remove('tippt'); res(); return; }
      var c = text.charAt(i - 1);
      setTimeout(schritt, ms + Math.random() * ms * .7 + (c === ' ' ? ms * .6 : 0) + (/[.,?]/.test(c) ? ms * 3 : 0));
    })();
  });
}
function $(s, w){ return (w || document).querySelector(s); }
function $$(s, w){ return Array.prototype.slice.call((w || document).querySelectorAll(s)); }
function sichtbar(el, fn, schwelle){
  if (!('IntersectionObserver' in window)) { fn(true); return; }
  new IntersectionObserver(function(es){ es.forEach(function(e){ fn(e.isIntersecting); }); }, { threshold: schwelle || .35 }).observe(el);
}
function aktiveVariante(){ return document.body.getAttribute('data-var'); }

/* ---------- Ansicht mit Schwenk (echtes Bild) ---------- */
function ansichtSetzen(box, t, maxH){
  var img = box.querySelector('img');
  box.classList.remove('schwenk'); box.style.height = ''; box.style.removeProperty('--weg');
  img.style.animation = 'none';
  var breite = box.clientWidth || 300;
  var hBild = breite * t.hh / t.w;
  if (hBild > maxH + 30) {
    var weg = Math.round(maxH - hBild);
    box.style.height = maxH + 'px';
    box.style.setProperty('--weg', weg + 'px');
    box.style.setProperty('--dauer', Math.max(9, Math.round(-weg / 32)) + 's');
    box.classList.add('schwenk');
  }
  void img.offsetWidth; img.style.animation = '';
}

/* =========================================================
   KOPF: Fragen tippen sich ein, Ansicht blendet über
   ========================================================= */
var KOPF = [
  { frage:'Wie steht mein Portfolio?', t:0 },
  { frage:'Mach einen Quick-Check für das Exposé im Anhang.', t:1 },
  { frage:'Wo kann ich in einem Jahr die Miete erhöhen?', t:4 },
  { frage:'Was fehlt mir noch für die Steuer 2025?', t:5 }
];
var kopfLauf = new Lauf(), kopfSicht = false;
function kopfBauen(){
  var a = $('[data-kopf-ansicht]');
  KOPF.forEach(function(k, i){
    var t = THEMEN[k.t], d = document.createElement('div');
    d.className = 'ansicht'; d.setAttribute('data-k', i);
    d.innerHTML = '<img src="bilder/' + t.bild + '" width="' + t.w + '" height="' + t.hh + '" alt="' + t.alt + '">';
    a.appendChild(d);
  });
}
function kopfAbspielen(){
  var r = kopfLauf.neu(), chat = $('[data-kopf-chat]'), boxen = $$('[data-kopf-ansicht] .ansicht');
  chat.innerHTML = '';
  if (ruhig()) {
    KOPF.forEach(function(k){ var b = document.createElement('div'); b.className = 'blase'; b.innerHTML = '<span class="tx"></span>'; b.firstChild.textContent = '„' + k.frage + '“'; chat.appendChild(b); });
    boxen.forEach(function(b, i){ b.classList.toggle('an', i === 0); });
    return;
  }
  var i = 0;
  (function runde(){
    var k = KOPF[i % KOPF.length], idx = i % KOPF.length;
    $$('.blase', chat).forEach(function(b){ b.classList.add('alt'); });
    var alt = $$('.blase,.a-kopf', chat); if (alt.length > 4) { alt.slice(0, alt.length - 4).forEach(function(n){ n.remove(); }); }
    var b = document.createElement('div'); b.className = 'blase'; b.innerHTML = '<span class="tx"></span>'; chat.appendChild(b);
    tippe(r, b.firstChild, '„' + k.frage + '“', 42)
      .then(function(){ var w = document.createElement('div'); w.className = 'warte'; w.innerHTML = '<i></i><i></i><i></i>'; chat.appendChild(w); return r.warte(900).then(function(){ w.remove(); }); })
      .then(function(){
        var h = document.createElement('div'); h.className = 'a-kopf'; h.innerHTML = '<span class="dp-mini">DP</span>DealPilot · Ansicht rechts'; chat.appendChild(h);
        boxen.forEach(function(x, j){ x.classList.toggle('an', j === idx); });
        var box = boxen[idx]; ansichtSetzen(box, THEMEN[k.t], box.parentNode.clientHeight || 400);
        return r.warte(6200);
      })
      .then(function(){ i++; runde(); })
      .catch(leise);
  })();
}

/* =========================================================
   EINRICHTUNG (A und B teilen den Ablauf)
   ========================================================= */
var laeufe = { ea: new Lauf(), eb: new Lauf() };
function einrichtungZustand(sek, schritt){
  // schritt: 0 = nichts, 1..3 aktiv, 4 = alles fertig
  var a = sek.id === 'einrichtung-a';
  $$(a ? '.ea-s' : '.eb-k', sek).forEach(function(li){
    var s = +li.getAttribute('data-s');
    li.classList.toggle('an', s === schritt);
    li.classList.toggle('fertig', s < schritt);
  });
  var f = schritt <= 1 ? 0 : Math.min(1, (schritt - 1) / 2);
  if (a) {
    var ol = $('.ea-schritte', sek); ol.style.setProperty('--fort', f);
    $$('[data-fs]', sek).forEach(function(s){ s.classList.toggle('an', +s.getAttribute('data-fs') <= schritt); });
    $$('[data-fl]', sek).forEach(function(b){ b.style.setProperty('--f', schritt > +b.getAttribute('data-fl') ? 1 : 0); });
    $$('.szene', sek).forEach(function(z){ z.classList.toggle('an', +z.getAttribute('data-szene') === Math.min(3, Math.max(1, schritt))); });
    var titel = ['Einstellungen › Connectors', 'Einstellungen › Connectors', '🔒 app.dealpilot.immo', 'Chat · DealPilot verbunden', 'Chat · DealPilot verbunden'][schritt];
    $('[data-ftitel]', sek).textContent = titel;
  } else {
    $('[data-eb-linie]', sek).style.setProperty('--f', f);
  }
}
function einrichtungReset(sek){
  $$('[data-tipp-url]', sek).forEach(function(e){ e.textContent = ''; });
  $$('[data-url-feld]', sek).forEach(function(e){ e.classList.remove('fokus'); });
  $$('[data-tipp-frage]', sek).forEach(function(e){ e.textContent = ''; });
  $$('[data-haken]', sek).forEach(function(e){ e.classList.remove('an'); });
  $$('[data-ok],[data-antwort]', sek).forEach(function(e){ e.classList.remove('da'); });
  $$('.druck', sek).forEach(function(e){ e.classList.remove('druck'); });
}
function einrichtungEndzustand(sek){
  $$('[data-tipp-url]', sek).forEach(function(e){ e.textContent = 'https://app.dealpilot.immo/mcp'; });
  $$('[data-tipp-frage]', sek).forEach(function(e){ e.textContent = '„Zeig mir meine Objekte.“'; });
  $$('[data-haken]', sek).forEach(function(e){ e.classList.add('an'); });
  $$('[data-ok],[data-antwort]', sek).forEach(function(e){ e.classList.add('da'); });
  einrichtungZustand(sek, 4);
  $$('.ea-s,.eb-k', sek).forEach(function(li){ li.classList.add('fertig'); li.classList.remove('an'); });
}
function druecke(r, el){ el.classList.add('druck'); return r.warte(260).then(function(){ el.classList.remove('druck'); }); }
function einrichtungAbspielen(key){
  var sek = $('[data-ablauf="' + key + '"]'), r = laeufe[key].neu();
  if (ruhig()) { einrichtungEndzustand(sek); return; }
  einrichtungReset(sek); einrichtungZustand(sek, 1);
  var url = $('[data-tipp-url]', sek), feld = $('[data-url-feld]', sek);
  r.warte(700)
    .then(function(){ feld.classList.add('fokus'); return tippe(r, url, 'https://app.dealpilot.immo/mcp', 55); })
    .then(function(){ return r.warte(450); })
    .then(function(){ feld.classList.remove('fokus'); return druecke(r, $('[data-hinzu]', sek)); })
    .then(function(){ return r.warte(500); })
    .then(function(){ einrichtungZustand(sek, 2); return r.warte(1500); })
    .then(function(){ $('[data-haken]', sek).classList.add('an'); return r.warte(900); })
    .then(function(){ return druecke(r, $('[data-erlauben]', sek)); })
    .then(function(){ $('[data-ok]', sek).classList.add('da'); return r.warte(1300); })
    .then(function(){ einrichtungZustand(sek, 3); return r.warte(600); })
    .then(function(){ return tippe(r, $('[data-tipp-frage]', sek), '„Zeig mir meine Objekte.“', 60); })
    .then(function(){ return r.warte(700); })
    .then(function(){ $('[data-antwort]', sek).classList.add('da'); return r.warte(1400); })
    .then(function(){ if (key === 'eb') einrichtungZustand(sek, 4); else $$('.ea-s', sek).forEach(function(li){ li.classList.add('fertig'); }), $('.ea-schritte', sek).style.setProperty('--fort', 1); })
    .catch(leise);
}

/* =========================================================
   FUNKTIONEN A: Reiter + Bühne
   ========================================================= */
var faLauf = new Lauf(), faIdx = 0;
var PFEIL_L = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.4 5.4 14 4l-8 8 8 8 1.4-1.4L8.8 12z"/></svg>';
var PFEIL_R = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.6 5.4 10 4l8 8-8 8-1.4-1.4 6.6-6.6z"/></svg>';
function gnrHtml(t){ return t.nr + ' · ' + t.name + (t.marke ? ' <span class="marke">' + t.marke + '</span>' : ''); }
function ansichtHtml(t){
  var img = '<div class="ansicht"><img src="bilder/' + t.bild + '" width="' + t.w + '" height="' + t.hh + '" alt="' + t.alt + '"></div>';
  if (t.art === 'browser') return '<div class="mini-browser"><div class="mb-kopf">🔒 app.dealpilot.immo · Hochladen</div>' + img + '</div>';
  return img;
}
function frageHtml(t){
  return t.frage
    ? '<div class="blase"><span class="tx" data-frage></span></div><div class="a-kopf erscheint" data-akopf><span class="dp-mini">DP</span>DealPilot · ' + (t.art === 'browser' ? 'Link zur Hochlade-Seite' : 'Ansicht im Chat') + '</div>'
    : '<div class="ansicht-label">Ansicht im Chat</div><div class="ansicht-titel"><span data-frage></span></div><div class="a-kopf erscheint" data-akopf style="margin-top:8px"><span class="dp-mini">DP</span>DealPilot</div>';
}
function faBauen(){
  var w = $('[data-fa]');
  var tabs = THEMEN.map(function(t, i){
    return '<button type="button" class="fa-tab" role="tab" id="fa-tab-' + i + '" aria-controls="fa-buehne" aria-selected="false" tabindex="-1" data-i="' + i + '"><span class="nr">' + t.nr + '</span><span class="t">' + t.name + '</span></button>';
  }).join('');
  w.innerHTML = '<div class="fa-reiter" role="tablist" aria-label="Themen des Connectors">' + tabs + '</div>' +
    '<p class="wisch">← Wischen für das nächste Thema →</p>' +
    '<div class="fa-buehne" id="fa-buehne" role="tabpanel" aria-live="polite">' +
      '<div class="fa-text"></div>' +
      '<figure class="rahmen"><div class="r-kopf"><span class="punkt"></span>Chat · DealPilot verbunden</div><div class="r-leib"></div><figcaption></figcaption></figure>' +
    '</div>';
  $$('.fa-tab', w).forEach(function(b){ b.addEventListener('click', function(){ faZeige(+b.getAttribute('data-i'), true); }); });
  $('.fa-reiter', w).addEventListener('keydown', function(e){
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); faZeige((faIdx + (e.key === 'ArrowRight' ? 1 : 7)) % 8, true); $('#fa-tab-' + faIdx).focus(); }
  });
  wischen($('.fa-buehne', w), function(r){ faZeige((faIdx + (r ? 1 : 7)) % 8, true); });
}
function faZeige(i, durchNutzer){
  faIdx = i;
  var w = $('[data-fa]'), t = THEMEN[i], r = faLauf.neu();
  $$('.fa-tab', w).forEach(function(b, j){ b.setAttribute('aria-selected', j === i ? 'true' : 'false'); b.tabIndex = j === i ? 0 : -1; });
  var reiter = $('.fa-reiter', w), tab = $('#fa-tab-' + i);
  if (durchNutzer) reiter.scrollTo({ left: tab.offsetLeft - (reiter.clientWidth - tab.offsetWidth) / 2, behavior: ruhig() ? 'auto' : 'smooth' });
  $('#fa-buehne').setAttribute('aria-labelledby', 'fa-tab-' + i);
  var text = $('.fa-text', w);
  text.innerHTML = '<div class="gnr">' + gnrHtml(t) + '</div><h3>' + t.h + '</h3><p class="glead">' + t.lead + '</p>' +
    '<ul class="liste gestaffelt">' + t.li.map(function(x){ return '<li>' + x + '</li>'; }).join('') + '</ul>' +
    '<div class="fa-nav"><button type="button" data-z aria-label="Vorheriges Thema">' + PFEIL_L + '</button><span>' + t.nr + ' / 08</span><button type="button" data-v aria-label="Nächstes Thema">' + PFEIL_R + '</button></div>';
  text.classList.remove('wechsel'); void text.offsetWidth; if (!ruhig()) text.classList.add('wechsel');
  $('[data-z]', text).addEventListener('click', function(){ faZeige((faIdx + 7) % 8, true); });
  $('[data-v]', text).addEventListener('click', function(){ faZeige((faIdx + 1) % 8, true); });
  var leib = $('.r-leib', w);
  leib.innerHTML = frageHtml(t) + '<div class="r-ans-wrap weg">' + ansichtHtml(t) + '</div>';
  $('figcaption', w).innerHTML = t.cap;
  var maxH = window.innerWidth < 560 ? 360 : 470;
  buehneAbspielen(r, leib, t, maxH);
}
function buehneAbspielen(r, leib, t, maxH){
  var lis = $$('.liste.gestaffelt li', leib.closest('.fa-buehne,.fb-buehne'));
  var wrap = $('.r-ans-wrap', leib), box = $('.ansicht', leib), ak = $('[data-akopf]', leib);
  ansichtSetzen(box, t, maxH);
  if (ruhig()) {
    lis.forEach(function(li){ li.classList.add('rein'); });
    $('[data-frage]', leib).textContent = t.frage ? '„' + t.frage + '“' : t.h;
    wrap.classList.remove('weg'); ak.classList.add('da');
    return;
  }
  lis.forEach(function(li, j){ setTimeout(function(){ if (r.ok()) li.classList.add('rein'); }, 120 + j * 70); });
  tippe(r, $('[data-frage]', leib), t.frage ? '„' + t.frage + '“' : t.h, 30)
    .then(function(){ return r.warte(350); })
    .then(function(){ ak.classList.add('da'); return r.warte(250); })
    .then(function(){ wrap.classList.remove('weg'); ansichtSetzen(box, t, maxH); })
    .catch(leise);
}
function wischen(el, fn){
  var x0 = null, y0 = 0;
  el.addEventListener('touchstart', function(e){ x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  el.addEventListener('touchend', function(e){
    if (x0 === null) return;
    var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) fn(dx < 0);
  }, { passive: true });
}

/* =========================================================
   FUNKTIONEN B: Themenkarten + Handyrahmen
   ========================================================= */
var fbLauf = new Lauf(), fbIdx = -1, fbScrollSperre = 0;
function fbBauen(){
  var w = $('[data-fb]');
  var karten = THEMEN.map(function(t, i){
    return '<button type="button" class="fb-k" role="tab" id="fb-k-' + i + '" aria-controls="fb-buehne" aria-selected="false" tabindex="-1" data-i="' + i + '">' +
      '<span class="fb-bild"><img src="bilder/' + t.bild + '" width="' + t.w + '" height="' + t.hh + '" alt="" loading="lazy"></span>' +
      '<span class="fb-kt"><span class="nr">' + t.nr + '</span><b>' + t.name + '</b><span class="u">' + t.h + '</span></span></button>';
  }).join('');
  w.innerHTML = '<div class="fb-karten" role="tablist" aria-label="Themen des Connectors">' + karten + '</div>' +
    '<div class="fb-punkte" aria-hidden="true">' + THEMEN.map(function(){ return '<i></i>'; }).join('') + '</div>' +
    '<div class="fb-buehne" id="fb-buehne" role="tabpanel" aria-live="polite">' +
      '<div><div class="telefon"><div class="telefon-schirm"><div class="tel-kopf"><span class="punkt"></span>Chat · DealPilot verbunden</div><div class="tel-leib r-leib"></div></div></div><p class="telefon-cap"></p></div>' +
      '<div class="fb-text"></div>' +
    '</div>';
  var leiste = $('.fb-karten', w);
  $$('.fb-k', w).forEach(function(b){ b.addEventListener('click', function(){ fbZeige(+b.getAttribute('data-i'), true); }); });
  leiste.addEventListener('keydown', function(e){
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); fbZeige((fbIdx + (e.key === 'ArrowRight' ? 1 : 7)) % 8, true); $('#fb-k-' + fbIdx).focus(); }
  });
  // Am Handy: die Karte in der Mitte der Wischleiste ist das gewählte Thema
  var timer = null;
  leiste.addEventListener('scroll', function(){
    if (getComputedStyle(leiste).display !== 'flex' || Date.now() < fbScrollSperre) return;
    clearTimeout(timer);
    timer = setTimeout(function(){
      var mitte = leiste.scrollLeft + leiste.clientWidth / 2, best = 0, bestD = 1e9;
      $$('.fb-k', leiste).forEach(function(k, i){ var d = Math.abs(k.offsetLeft + k.offsetWidth / 2 - mitte); if (d < bestD) { bestD = d; best = i; } });
      if (best !== fbIdx) fbZeige(best, false);
    }, 140);
  }, { passive: true });
  wischen($('.telefon', w), function(r){ fbZeige((fbIdx + (r ? 1 : 7)) % 8, true); });
}
function fbZeige(i, durchNutzer){
  fbIdx = i;
  var w = $('[data-fb]'), t = THEMEN[i], r = fbLauf.neu(), leiste = $('.fb-karten', w);
  $$('.fb-k', w).forEach(function(b, j){ b.setAttribute('aria-selected', j === i ? 'true' : 'false'); b.tabIndex = j === i ? 0 : -1; });
  $$('.fb-punkte i', w).forEach(function(p, j){ p.classList.toggle('an', j === i); });
  if (durchNutzer && getComputedStyle(leiste).display === 'flex') {
    var k = $('#fb-k-' + i); fbScrollSperre = Date.now() + 700;
    leiste.scrollTo({ left: k.offsetLeft - (leiste.clientWidth - k.offsetWidth) / 2, behavior: ruhig() ? 'auto' : 'smooth' });
  }
  $('#fb-buehne').setAttribute('aria-labelledby', 'fb-k-' + i);
  var text = $('.fb-text', w);
  text.innerHTML = '<div class="gnr">' + gnrHtml(t) + '</div><h3>' + t.h + '</h3><p class="glead">' + t.lead + '</p>' +
    '<ul class="liste gestaffelt">' + t.li.map(function(x){ return '<li>' + x + '</li>'; }).join('') + '</ul>';
  text.classList.remove('wechsel'); void text.offsetWidth; if (!ruhig()) text.classList.add('wechsel');
  var leib = $('.tel-leib', w);
  leib.innerHTML = frageHtml(t) + '<div class="r-ans-wrap weg">' + ansichtHtml(t) + '</div>';
  $('.telefon-cap', w).innerHTML = t.cap;
  // verfügbare Höhe im Handy: Schirm minus Kopf, Blase und Abstände
  var schirm = $('.telefon-schirm', w), kopfH = $('.tel-kopf', w).offsetHeight;
  var maxH = Math.max(220, schirm.clientHeight - kopfH - (t.frage ? 118 : 104) - (t.art === 'browser' ? 30 : 0));
  buehneAbspielen(r, leib, t, maxH);
}

/* =========================================================
   Start, Sichtbarkeit, Varianten
   ========================================================= */
var gesehen = { ea: false, eb: false, fa: false, fb: false };
function starteSichtbare(){
  var v = aktiveVariante();
  if (v === 'a') {
    if (kopfSicht) kopfAbspielen();
    faZeige(faIdx, false);
  } else {
    fbZeige(fbIdx < 0 ? 0 : fbIdx, false);
  }
}
function init(){
  kopfBauen(); faBauen(); fbBauen();
  sichtbar($('[data-kopf]'), function(an){ kopfSicht = an; if (aktiveVariante() !== 'a') return; if (an) kopfAbspielen(); else kopfLauf.stopp(); }, .3);
  ['ea', 'eb'].forEach(function(key){
    var sek = $('[data-ablauf="' + key + '"]');
    einrichtungReset(sek); einrichtungZustand(sek, 0);
    if (ruhig()) einrichtungEndzustand(sek);
    sichtbar(sek, function(an){ if (an && !gesehen[key] && aktiveVariante() === key.charAt(1)) { gesehen[key] = true; einrichtungAbspielen(key); } }, .4);
  });
  $$('[data-nochmal]').forEach(function(b){ b.addEventListener('click', function(){ einrichtungAbspielen(b.getAttribute('data-nochmal')); }); });
  sichtbar($('[data-fa]'), function(an){ if (an && !gesehen.fa && aktiveVariante() === 'a') { gesehen.fa = true; faZeige(0, false); } }, .2);
  sichtbar($('[data-fb]'), function(an){ if (an && !gesehen.fb && aktiveVariante() === 'b') { gesehen.fb = true; fbZeige(0, false); } }, .2);
  if (ruhig()) { faZeige(0, false); }

  $$('[data-variante]').forEach(function(b){
    b.addEventListener('click', function(){
      var v = b.getAttribute('data-variante');
      document.body.setAttribute('data-var', v);
      $$('[data-variante]').forEach(function(x){ x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      kopfLauf.stopp(); laeufe.ea.stopp(); laeufe.eb.stopp();
      gesehen.ea = gesehen.eb = false;
      ['ea', 'eb'].forEach(function(key){ var s = $('[data-ablauf="' + key + '"]'); if (ruhig()) einrichtungEndzustand(s); else { einrichtungReset(s); einrichtungZustand(s, 0); } });
      if (v === 'b') { gesehen.fb = true; fbZeige(fbIdx < 0 ? 0 : fbIdx, false); } else { gesehen.fa = true; faZeige(faIdx, false); }
      // Abläufe im Bild sofort starten
      var key = v === 'a' ? 'ea' : 'eb', sek = $('[data-ablauf="' + key + '"]'), r = sek.getBoundingClientRect();
      if (r.top < innerHeight * .7 && r.bottom > innerHeight * .3) { gesehen[key] = true; einrichtungAbspielen(key); }
      if (v === 'a' && kopfSicht) kopfAbspielen();
    });
  });
  $('[data-ruhig]').addEventListener('click', function(){
    var an = !document.documentElement.classList.contains('ruhig');
    document.documentElement.classList.toggle('ruhig', an);
    this.setAttribute('aria-pressed', an ? 'true' : 'false');
    kopfLauf.stopp(); laeufe.ea.stopp(); laeufe.eb.stopp();
    ['ea', 'eb'].forEach(function(key){ var s = $('[data-ablauf="' + key + '"]'); if (an) einrichtungEndzustand(s); else einrichtungAbspielen(key); });
    starteSichtbare();
  });
  var rz = null;
  window.addEventListener('resize', function(){ clearTimeout(rz); rz = setTimeout(function(){ if (aktiveVariante() === 'a') faZeige(faIdx, false); else fbZeige(fbIdx < 0 ? 0 : fbIdx, false); }, 250); });
  // Hilfe für die Bildschirmfotos: ?var=b, ?thema=3, ?ruhig
  var q = new URLSearchParams(location.search);
  if (q.has('ruhig')) $('[data-ruhig]').click();
  if (q.get('var') === 'b') $('[data-variante="b"]').click();
  if (q.has('thema')) { var n = +q.get('thema'); if (aktiveVariante() === 'a') { gesehen.fa = true; faZeige(n, false); } else { gesehen.fb = true; fbZeige(n, false); } }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

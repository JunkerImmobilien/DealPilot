/* ═══════════════════════════════════════════════════════════════════════
   dp2-dealcheck.js · landing-kern-2 (11.11.2026), landing-kern-3 (Vorbelegung, Übergabe),
   landing-dealcheck-2 (12.11.2026, Wendekarte, Zins je Bindung, Lage & Markt)
   Der öffentliche Deal-Check auf der Startseite — ohne Anmeldung.

   Gerechnet wird NICHTS hier: DealKpis.compute() (deal-kpis.js, mit
   Dscr.compute() aus dscr-engine.js), DealScore.computeFromKpis()
   (dealscore.js) und ScoreTier.stufe() (score-tiers.js) kommen aus der App
   (index.html lädt sie mit denselben Bustern wie frontend/index.html,
   tools/buster-ebenen-pruefen.mjs wacht darüber).

   Die Abbildung der Eingaben folgt dem Quick-Check (js/quick-check.js,
   qcCalc): Darlehen = Kaufpreis + Nebenkosten − Eigenkapital, Score mit
   wp_kpi = 5 % des Kaufpreises und darlehen = d_total. Was hier fehlt, ersetzen
   die Vorgaben der App (config.js investmentProfileDefaults):
     ek_quote_default 10 %  · tilgung_default 1,5 %  · Nebenkosten 10 %
     bwk_anteil_default 16 % der Nettokaltmiete (nicht umlagefähig)
     + mietausfall_pct 1 %  → bwk_nul = 17 % der Jahresnettokaltmiete
   Ergebnis ist eine VORAB-Einstufung; der Text sagt das.

   landing-kern-3 · VORBELEGUNG 150.000 € / 880 € (Bestands-ETW, Faktor 14,2,
   Bruttorendite 7,0 %). Gemessen mit den echten Kernen in Node (11.11.2026):
     Zins 3,6 %: CF +93 €, DSCR 1,15, 69 · Solide
     Zins 4,1 %: CF +30 €, DSCR 1,04, 62 · Solide
     Zins 4,6 %: CF −32 €, DSCR 0,96, 53 · Solide
   ÜBERGABE IN DIE APP: der Knopf #dcLos trägt die fünf Zahlen als Fragment
   (#dc=1&kp=…&nkm=…&ek=…&zins=…&nk=…) — geht an keinen Server; die App
   (js/dealcheck-uebernahme.js) nimmt es an. Unverändert seit landing-kern-3.

   landing-dealcheck-2 · Marcel 12.11.2026: „cooler animieren … mit Wendekarte
   eingeben, man sieht nur so einen Score mit Progress-Bar … einfacher, kleiner …
   den indikativen Zins über die Jahre auswählen … und der sich das rauszieht …
   Schnellcheck mit Lage und Markt".
     · Eingaben nur noch Kaufpreis, Kaltmiete, Zinsbindung, optional PLZ.
       Eigenkapital (10 %) und Nebenkosten (10 %) stehen als Annahme auf der Rückseite.
     · ZINS JE BINDUNG aus /api/v1/market-rates/bauzins (öffentlich, dieselbe Quelle wie
       die Live-Marktzinsen der App: Bundesanleihe des Tages + Marktaufschlag aus der
       MFI-Zinsstatistik der Bundesbank + K). Gewählt wurde die Stufe „standard" (80 %
       Beleihung). landing-dealcheck-3 · Marcel 12.11.2026 „höheren": das Darlehen ist hier
       Kaufpreis + 10 % Nebenkosten − 10 % Eigenkapital = 100 % des Kaufpreises, also gilt die
       Stufe „voll" (stufen_ltv 100, Zuschlag +0,45 pp aus formel.zuschlaege, dieselbe Kurve wie
       die App). Gemessen 12.11.2026 mit den echten Kernen, 150.000 € / 880 € / 10 J:
         standard 4,16 %: CF +23 €, DSCR 1,03, 62 · Solide
         voll     4,61 %: CF −33 €, DSCR 0,96, 53 · Solide
       Die Übergabe in die App trägt denselben Zins (&zins=…).
       landing-dealcheck-4 · Marcel 12.11.2026 „ja auf 950 ändern": Vorbelegung Kaltmiete
       880 → 950 €, damit das Beispiel mit dem Vollfinanzierungszins nicht ins Minus kippt.
       Nachgerechnet mit den echten Kernen in Node (dieselben Zahlen wie oben reproduziert):
         950 € · standard 4,16 %: CF +81 €, DSCR 1,11, 67 · Solide
         950 € · voll     4,61 %: CF +25 €, DSCR 1,03, 62 · Solide  (Bruttorendite 7,6 %)
       Kommt kein Zins an, wird KEINER erfunden: dann erscheint ein Feld zum Selbsteintragen.
     · LAGE & MARKT aus /api/v1/market-stats/schnellcheck (v3324, nur eigene amtliche
       Tabellen, 0 € je Abruf — Begründung im Kopf von backend/src/routes/marketStats.js).
     · Keine Animation bei prefers-reduced-motion: Karte wechselt ohne Drehung, Zahlen stehen sofort.

   landing-dealcheck-14 · Marcel 19.11.2026: „zusätzliche Einnahmen, Tiefgarage 50 €, Küche 40 €, die müssen in den
   Score". Aufklappbar unter der Kaltmiete: Stellplatz (auch Garage), Küche, Sonstiges. Die Summe geht als ze in
   DealKpis.compute (Rendite, Cashflow, DSCR, damit in den Score), die 17 % Kosten bleiben auf der Kaltmiete (wie calc.js).
   Die Mietrechnung (Vergleichsmiete, Kappung, Neuvermietung 110/120 %) bleibt bei der Kaltmiete je m².
   Gemessen mit den echten Kernen in Node, 150.000 € / 850 € / 10 J voll 4,67 % (Stand 18.11.2026):
     ohne Zusatz: CF −66 €, DSCR 0,91, 47 · Schwach
     + 90 € (50 Tiefgarage + 40 Küche): CF +24 €, DSCR 1,03, 62 · Solide

   landing-faecher-1 · Marcel 20.11.2026: „Die Zinsbindung kommt wieder hinein … dazu ein Feld Tilgung“.
     · Die Bindungen 5/10/15/20 J standen schon im Markup, aber ohne Antwort von /market-rates/bauzins
       (Vorlagen ohne Netz, Ausfall) blendete der Fehlerzweig sie aus und zeigte nur „Zins selbst eintragen“.
       Jetzt rechnet der Rückfall den Zins je Bindung mit DERSELBEN Formel und demselben gespeicherten Stand wie
       die App (js/indicative-zins.js dpGetIndicativeZins(bindung, 'voll'): Bund + Aufschlag + K + Zuschlag(100 %),
       Spiegel von config.js marketRates.bauzins und bauzinsService). Nur wenn auch das fehlt: Feld zum Selbsteintragen.
     · Tilgung als Feld, Vorgabe 1,5 % (config.js investmentProfileDefaults.tilgung_default, Marcel 01.10.2026).
       Sie geht als d1t in DealKpis.compute (Kapitaldienst, Cashflow, DSCR, damit in den Score) und mit &tilg und
       &bind in die Übergabe an die App (js/dealcheck-uebernahme.js setzt d1t und d1_bindj).
     · Nach jedem Ergebnis: Ereignis 'dp:dealcheck-ergebnis' (für die Demo Einzel-Check, nur Staging).

   landing-faecher-2 · Marcel 20.11.2026:
     · ZWEI WEGE auf der Vorderseite: „Deal prüfen“ (kostenlos, ohne Anmeldung) und darunter, klar abgesetzt,
       „Kompletten Bericht für <Preis> holen“ mit einem Satz, was drin ist. Der zweite Weg öffnet den Einzel-Check
       über seine Einstiegsfunktion window.DpEinzelCheck.auf() (dieselbe wie der Knopf „Unterlagen hochladen und
       genauer prüfen“, einzelcheck-demo.js knopf()). Der Preis kommt aus DpEinzelCheck.preis, hier steht keiner.
       Ohne Einzel-Check (Produktion, Rechner-Seiten) bleibt der Weg verborgen: kein Angebot ohne Code dahinter.
     · MIETE kurz: eine Spanne je m² netto kalt und ein Satz, keine Herkunftsangabe darunter. Aus dem sichtbaren Text
       entfernt: „Regionaldatenbank, Zensus 2022“, „Mietspiegel der Gemeinde vorhanden“, „Landesverordnungen nach …“,
       „· Zensus“ an der Leerstand-Kachel, „aus Daten der Deutschen Bundesbank“ am Zins, der Satz zur DealPilot-Näherung
       mit „Mietspiegel, drei Vergleichswohnungen oder ein Gutachten“. Erlaubt bleibt „amtliche Daten“.
     · PAKETE nach dem ersten Ergebnis: die vier Paketkarten der Startseite (#pricing .tk) als Kopie unter der Karte,
       dieselben Preise aus derselben Quelle (dem Markup dort), keine Zahl hier. Ohne #pricing (Rechner-Seiten) nichts.
   ═══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var box = document.getElementById('dealcheck');
  if (!box) return;
  /* landing-seo-3 · die Karte steht HIER (vorher als Markup in index.html), damit Startseite und
     Rechner-Seiten dieselbe Komponente haben. @@KP@@/@@NKM@@ = Startwerte, @@KPI@@ = Kennzahlen je Fokus. */
  var KARTE = [
    "<form class=\"dk-seite dk-vorn\" id=\"dkVorn\" onsubmit=\"return false\" autocomplete=\"off\" aria-label=\"Deal-Check Eingaben\">",
    "  <div class=\"dk-kopf\"><span class=\"dk-marke\">Deal-Check</span><span class=\"dk-nr\">Boarding · Vorab</span></div>",
    "  <label class=\"dk-f\"><span>Kaufpreis</span><input id=\"dcKp\" inputmode=\"decimal\" value=\"@@KP@@\" aria-label=\"Kaufpreis in Euro\"><i>€</i></label>",
    "  <label class=\"dk-f\"><span>Kaltmiete im Monat</span><input id=\"dcNkm\" inputmode=\"decimal\" value=\"@@NKM@@\" aria-label=\"Nettokaltmiete im Monat in Euro\"><i>€</i></label>",
    /* landing-dealcheck-14 · Marcel 19.11.2026: zusätzliche Einnahmen (Stellplatz/Garage, Küche, Sonstiges), aufklappbar.
       Sie gehen als ze in DealKpis.compute (wie im Quick-Check: qc_nkm_stp/garage/kueche/sonst -> ze), die Mietrechnung
       (Vergleichsmiete, Kappung, Neuvermietung) bleibt bei der Kaltmiete der Wohnung. */
    "  <details class=\"dk-zusatz\" id=\"dkZusatz\"><summary><span>Zusätzliche Einnahmen <em>optional</em></span><b id=\"dkZeSumme\">Stellplatz, Küche</b></summary>",
    "    <div class=\"dk-drei\"><label class=\"dk-f\"><span>Stellplatz</span><input id=\"dcZeStp\" inputmode=\"decimal\" placeholder=\"0\" aria-label=\"Stellplatz oder Garage im Monat in Euro, optional\"><i>€</i></label>",
    "      <label class=\"dk-f\"><span>Küche</span><input id=\"dcZeKue\" inputmode=\"decimal\" placeholder=\"0\" aria-label=\"Küche im Monat in Euro, optional\"><i>€</i></label>",
    "      <label class=\"dk-f\"><span>Sonstiges</span><input id=\"dcZeSon\" inputmode=\"decimal\" placeholder=\"0\" aria-label=\"Sonstige Einnahmen im Monat in Euro, optional\"><i>€</i></label></div>",
    "    <small class=\"dk-zusatz-h\">Je Monat, Stellplatz auch Garage oder Tiefgarage. Zählt in Rendite, Cashflow und Score. Mieterhöhung und Vergleichsmiete rechnen nur mit der Kaltmiete der Wohnung.</small>",
    "  </details>",
    "  <fieldset class=\"dk-bind\"><legend>Zinsbindung</legend>",
    "    <div class=\"dk-chips\" id=\"dkChips\" role=\"radiogroup\" aria-label=\"Zinsbindung\">",
    "      <button type=\"button\" role=\"radio\" aria-checked=\"false\" data-b=\"5\"><b>5 J</b><small>–</small></button>",
    "      <button type=\"button\" role=\"radio\" aria-checked=\"true\" class=\"an\" data-b=\"10\"><b>10 J</b><small>–</small></button>",
    "      <button type=\"button\" role=\"radio\" aria-checked=\"false\" data-b=\"15\"><b>15 J</b><small>–</small></button>",
    "      <button type=\"button\" role=\"radio\" aria-checked=\"false\" data-b=\"20\"><b>20 J</b><small>–</small></button>",
    "    </div>",
    /* landing-reiter-2 · Marcel 30.11.2026 „bei beiden Bereichen gleich halten, Finanzierung, EK und so": Eigenkapital wie im
       Haus-Check. Leer = Vorgabe 80 % Finanzierung (Rest des Kaufpreises und die Nebenkosten), sonst die eigene Zahl. */
    "    <label class=\"dk-f dk-ek\"><span>Eigenkapital <em>leer = 80 % Finanzierung</em></span><input id=\"dcEk\" inputmode=\"decimal\" placeholder=\"automatisch\" aria-label=\"Eigenkapital in Euro, optional\"><i>€</i></label>",
    "    <label class=\"dk-f dk-zins-eigen\" id=\"dkZinsEigen\" hidden><span>Zins selbst eintragen</span><input id=\"dcZins\" inputmode=\"decimal\" placeholder=\"z. B. 4,1\" aria-label=\"Sollzins in Prozent\"><i>%</i></label>",
    "    <label class=\"dk-f dk-tilg\"><span>Tilgung im Jahr</span><input id=\"dcTilg\" inputmode=\"decimal\" value=\"1,5\" aria-label=\"Anfängliche Tilgung in Prozent im Jahr\"><i>%</i></label>",
    "    <small class=\"dk-stand\" id=\"dkStand\">Zins wird geladen …</small>",
    "  </fieldset>",
    /* landing-reiter-2 · Anschrift wie im Haus-Check: Straße und Hausnummer (nur im Browser, für den Bericht und die App),
       PLZ, Ort nur bei mehrdeutiger PLZ (Auswahl aus /market-stats/schnellcheck gemeinden_zur_plz, wie D10 im Haus-Check) */
    "  <label class=\"dk-f dk-str\"><span>Straße und Hausnummer <em>optional · genauer mit Adresse</em></span><input id=\"dcStr\" maxlength=\"80\" autocomplete=\"off\" placeholder=\"z. B. Musterstraße 1\" aria-label=\"Straße und Hausnummer, optional\"></label>",
    "  <label class=\"dk-f dk-plz\"><span>PLZ <em>optional · Lage &amp; Markt</em></span><input id=\"dcPlz\" inputmode=\"numeric\" maxlength=\"5\" value=\"@@PLZ@@\" placeholder=\"z. B. 12345\" aria-label=\"Postleitzahl, optional\"></label>",
    "  <label class=\"dk-f dk-ort\" id=\"dcOrtF\" hidden><span>Ort</span><select id=\"dcOrt\" aria-label=\"Ort zur Postleitzahl\"></select></label>",
    /* landing-dealcheck-hausgeld-1 · Marcel 02.12.2026: Objektart (für die Pauschale) und Wohnungen beim MFH */
    "  <div class=\"dk-zwei\" id=\"dkObj\"><label class=\"dk-f dk-art\" style=\"grid-column:1 / -1\"><span>Objektart <em>optional</em></span><select id=\"dcArt\" aria-label=\"Objektart, optional\"><option value=\"\">nicht angegeben</option><option value=\"ETW\">Eigentumswohnung</option><option value=\"MFH\">Mehrfamilienhaus</option><option value=\"EFH\">Ein- oder Zweifamilienhaus</option></select></label>",
    "    <label class=\"dk-f\"><span>Baujahr <em>optional</em></span><input id=\"dcBj\" inputmode=\"numeric\" maxlength=\"4\" placeholder=\"z. B. 1975\" aria-label=\"Baujahr, optional\"></label>",
    "    <label class=\"dk-f\"><span>Wohnfläche <em>optional</em></span><input id=\"dcWfl\" inputmode=\"decimal\" maxlength=\"5\" placeholder=\"z. B. 70\" aria-label=\"Wohnfläche in Quadratmetern, optional\"><i>m²</i></label>",
    "    <label class=\"dk-f dk-we\" id=\"dcWeF\" style=\"grid-column:1 / -1\" hidden><span>Wohnungen im Haus <em>für die Pauschale</em></span><input id=\"dcWe\" inputmode=\"numeric\" maxlength=\"3\" placeholder=\"z. B. 6\" aria-label=\"Anzahl Wohnungen im Haus\"></label>",
    "    <label class=\"dk-f dk-zst\" style=\"grid-column:1 / -1\"><span>Zustand <em>optional · Modernisierung</em></span><select id=\"dcZst\" aria-label=\"Zustand der Wohnung, optional\"><option value=\"\">nicht angegeben</option></select></label>",
    /* landing-dealcheck-hausgeld-1 · Marcel 02.12.2026: „das Hausgeld, nicht umlagefähig … aber auch … mit einer Pauschale“.
       Leer = Pauschale je Objektart aus bwk-profil.js (dieselbe Vorgabe wie „Standardwerte einsetzen“ im Objekt). */
    "    <label class=\"dk-f dk-hg\" style=\"grid-column:1 / -1\"><span id=\"dcHgL\">Hausgeld nicht umlagefähig <em>optional · im Monat</em></span><input id=\"dcHg\" inputmode=\"decimal\" placeholder=\"leer = Pauschale\" aria-label=\"Hausgeld nicht umlagefähig im Monat, optional\"><i>€</i><small id=\"dcHgH\" class=\"dk-hg-h\" style=\"grid-column:1 / -1;font:500 11px/1.35 Inter,system-ui,sans-serif;color:rgba(236,230,214,.5);text-transform:none;letter-spacing:0\" hidden></small></label></div>",
    /* v5640 · landing-dealcheck-zustand-1 (Marcel 02.12.2026): Zustand wie im Haus-Check, Stufen und Punkte aus
       DpEigennutzerKern.ZSTUFE (js/eigennutzer-kern.js), die Optionen setzt zstOptionen(). Leer = wie bisher. */
    "  <button type=\"submit\" class=\"btn-p dk-los\" id=\"dkDreh\">Deal prüfen <span aria-hidden=\"true\">↻</span></button>",
    /* landing-faecher-2 · zweiter Weg, sichtbar nur mit Einzel-Check (siehe Kopf) */
    "  <p class=\"dk-los-h\" id=\"dkLosH\">Kostenlos und ohne Anmeldung. Das Ergebnis steht sofort auf der Rückseite.</p>",
    "  <div class=\"dk-wege\" id=\"dkWege\" hidden><div class=\"dk-oder\" aria-hidden=\"true\"><span>oder</span></div>",
    "    <button type=\"button\" class=\"dk-bericht\" id=\"dkBericht\"><span class=\"dk-bericht-t\">Kompletten Bericht für <b id=\"dkPreis\"></b> holen <span aria-hidden=\"true\">→</span></span>",
    "      <small>Unterlagen hochladen, DealPilot liest sie aus. Du bekommst Bewertung und Marktbericht als PDF, einmalig und ohne Abo.</small></button></div>",
    "</form>",
    "<div class=\"dk-seite dk-hinten\" id=\"dcErg\" aria-live=\"polite\" aria-hidden=\"true\">",
    "  <div class=\"dk-kopf\"><span class=\"dk-marke\">Deal Score</span><button type=\"button\" class=\"dk-zur\" id=\"dkZur\">↺ Eingaben ändern</button></div>",
    "  <div class=\"dk-score\">",
    "    <div class=\"dk-ring\" id=\"dcRing\"><svg viewBox=\"0 0 120 120\" aria-hidden=\"true\"><circle class=\"dk-ring-bg\" cx=\"60\" cy=\"60\" r=\"52\"/><circle class=\"dk-ring-v\" id=\"dkRingV\" cx=\"60\" cy=\"60\" r=\"52\"/></svg>",
    "      <div class=\"dk-ring-z\"><b id=\"dcScore\">0</b><small>/ 100</small></div></div>",
    "    <div class=\"dk-stufe-box\"><div class=\"dk-stufe\" id=\"dcStufe\">–</div>",
    "      <div class=\"dk-skala\" aria-hidden=\"true\"><i id=\"dkBalken\"></i><s style=\"left:35%\"></s><s style=\"left:50%\"></s><s style=\"left:70%\"></s><s style=\"left:85%\"></s></div>",
    "      <div class=\"dk-skala-w\" aria-hidden=\"true\"><span>Kritisch</span><span>Solide</span><span>Sehr gut</span></div></div>",
    "  </div>",
    "  <div class=\"dk-kpi\">@@KPI@@</div>",
    "  <div class=\"dk-lage\" id=\"dkLage\" hidden><div class=\"dk-lage-k\"><span id=\"dkLageTitel\">Lage &amp; Markt</span><a id=\"dkLageMehr\" href=\"https://app.dealpilot.immo/?register=1\">mehr in der App →</a></div><div class=\"dk-lage-g\" id=\"dkLageG\"></div><small id=\"dkLageQ\"></small></div>",
    "  <a class=\"btn-p dk-weiter\" id=\"dcLos\" href=\"https://app.dealpilot.immo/?register=1\">In DealPilot weiterrechnen →</a>",
    "  <p class=\"dk-annahme\" id=\"dcAnnahme\"></p>",
    "</div>"
  ].join('\n');

  /* landing-seo-3 · PARAMETER am <section id="dealcheck"> (Marcel 15.11.2026: „ein Rechner, nicht vier“):
       data-dk-fokus  rendite | cashflow | faktor   welche Kennzahl auf der Rückseite vorn steht (ohne: Startseite)
       data-dk-kp     Startwert Kaufpreis, z. B. "200.000" (ohne: 150.000)
       data-dk-nkm    Startwert Kaltmiete im Monat (ohne: 950)
     Gerechnet wird für jeden Fokus dasselbe, nur die Anzeige der Kennzahlen wechselt. */
  var FOKUS = box.getAttribute('data-dk-fokus') || '';
  var KPI = {
    cf:   { id: 'dcCf',   label: 'Cashflow / Monat', kl: 'dk-cf', huelle: 'dcCfK' },
    bmy:  { id: 'dcBmy',  label: 'Bruttorendite' },
    nmy:  { id: 'dcNmy',  label: 'Nettorendite' },
    fak:  { id: 'dcFak',  label: 'Kaufpreisfaktor' },
    dscr: { id: 'dcDscr', label: 'DSCR' }
  };
  var REIHE = { rendite: ['bmy', 'nmy', 'cf'], faktor: ['fak', 'bmy', 'cf'], cashflow: ['cf', 'dscr', 'bmy'] }[FOKUS] || ['cf', 'bmy', 'dscr'];
  function kpiHtml() {
    return REIHE.map(function (k, i) {
      var d = KPI[k], kl = [d.kl, i === 0 && k !== 'cf' ? 'dk-haupt' : ''].filter(Boolean).join(' ');
      return '<div' + (d.huelle ? ' id="' + d.huelle + '"' : '') + (kl ? ' class="' + kl + '"' : '') + '><span>' + d.label + '</span><b id="' + d.id + '">–</b></div>';
    }).join('');
  }
  var kEl = document.getElementById('dkKarte');
  if (kEl && !document.getElementById('dkVorn')) {
    kEl.innerHTML = KARTE.replace('@@KP@@', box.getAttribute('data-dk-kp') || '150.000')
      .replace('@@NKM@@', box.getAttribute('data-dk-nkm') || '950')
      .replace('@@PLZ@@', box.classList.contains('dk-d3') ? (box.getAttribute('data-dk-plz') || '') : '')   /* landing-reiter-2b · keine echte PLZ als Wert (Memory platzhalter-nur-muster), nur per data-dk-plz */.replace('@@KPI@@', kpiHtml());
  }
  /* v5440q2d · Marcel 30.11.2026: „Standard 80 % Beleihung und 10 Jahre Laufzeit beim Deal-Check“. Bis hier: 10 %
     Eigenkapital, Darlehen = Kaufpreis (100 %), Zins der Stufe „voll“. Jetzt: Darlehen = 80 % des Kaufpreises, den Rest
     und die Nebenkosten traegt das Eigenkapital (bankueblich, wie die Beleihungsknoepfe im Quick-Check), Zins der Stufe
     „standard“ (80 % Beleihung) aus derselben Quelle wie die App, Zinsbindung 10 Jahre. */
  /* landing-dealcheck-hausgeld-1 · mietausfall_pct 1 = config.js investmentProfileDefaults.mietausfall_pct (steckt auch in den 17 %) */
  var VORGABE = { ltv_pct: 80, tilg: 1.5, nul_pct: 17, mietausfall_pct: 1, nk_pct: 10, bindung: '10' };
  var STUFE = 'standard';   /* v5440q2d · Beleihungsstufe aus /market-rates/bauzins (standard = 80 %), bis hier 'voll' */
  var zinsStand = null;     /* v5440q2d · Datum des Zinsstands fuer die Annahme im Ergebnis und im Bericht */
  var RING_U = 2 * Math.PI * 52;
  var $ = function (id) { return document.getElementById(id); };
  var karte = $('dkKarte'), vorn = $('dkVorn'), hinten = $('dcErg');
  var F = { kp: $('dcKp'), nkm: $('dcNkm'), zins: $('dcZins'), plz: $('dcPlz'), bj: $('dcBj'), wfl: $('dcWfl'),
            zeStp: $('dcZeStp'), zeKue: $('dcZeKue'), zeSon: $('dcZeSon'), tilg: $('dcTilg'),
            ek: $('dcEk'), str: $('dcStr'), ort: $('dcOrt'), zst: $('dcZst'),   /* landing-reiter-2; v5640 zst */
            art: $('dcArt'), we: $('dcWe'), hg: $('dcHg') };   /* landing-dealcheck-hausgeld-1 */
  /* v5640 · Zustand: EINE Tabelle (DpEigennutzerKern.ZSTUFE), nie eine Kopie. Ohne Kern bleibt das Feld bei „nicht angegeben“. */
  function zstStufen() { var K = window.DpEigennutzerKern; return K && K.ZSTUFE ? K.ZSTUFE : null; }
  function zstOptionen() {
    var s = F.zst, Z = zstStufen(); if (!s || !Z || s.getAttribute('data-gefuellt')) return;
    Object.keys(Z).forEach(function (k) { var o = document.createElement('option'); o.value = k; o.textContent = Z[k].text; s.appendChild(o); });
    s.setAttribute('data-gefuellt', '1');
  }
  function zstPunkte() { var Z = zstStufen(), v = F.zst && F.zst.value; return Z && v && Z[v] ? Z[v].punkte : null; }
  zstOptionen();
  /* landing-reiter-2 · PLZ ist auf der Startseite und der Haus-Check-Seite Pflicht (Karte mit .dk-d3), wie im Haus-Check.
     Die Rechner-Seiten (ohne .dk-d3) rechnen weiter ohne PLZ. */
  var PLZ_PFLICHT = box.classList.contains('dk-d3');
  var irAlle = null, stufenLtv = null;   /* landing-reiter-2 · alle Zinsstufen, damit eigenes Eigenkapital die Stufe wählt */
  var ruhig = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var zinsen = null;            /* { '5': 4.11, … } vom Endpunkt, sonst null */
  var standText = '';
  var bindung = VORGABE.bindung;
  var lauf = 0;                 /* Zähler gegen überholte Animationen/Abrufe */
  var letztes = null;           /* landing-faecher-1 · letztes Ergebnis, für die Demo Einzel-Check */
  /* einzelcheck-5 (Marcel 25.11.2026): Werte gehen nur an den Einzel-Check, wenn der Deal-Check wirklich gelaufen ist
     („Deal prüfen“ mit Ergebnis). Wer gleich „genauer mit Unterlagen“ wählt, bekommt die Startwerte der Karte nicht
     als „aus deinem Deal-Check“ untergeschoben, er trägt selbst ein oder die Unterlagen füllen. */
  var gelaufen = false;
  window.DpDealCheck = { letztes: function () { return gelaufen ? letztes : null; }, gelaufen: function () { return gelaufen; } };

  function zahl(el) {
    if (!el) return NaN;
    var s = String(el.value || '').trim().replace(/\s|€|%/g, '');
    if (!s) return NaN;
    /* „250.000" = Tausenderpunkt, „3,8" = Komma (memory: Punkt ist kein Tausender bei Prozent) */
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '');
    s = s.replace(',', '.');
    var n = parseFloat(s);
    return isFinite(n) ? n : NaN;
  }
  function dez(n, st) { return n.toLocaleString('de-DE', { minimumFractionDigits: st, maximumFractionDigits: st }); }
  function eur(n) { return Math.round(n).toLocaleString('de-DE') + ' €'; }
  function pct(n) { return dez(Math.round(n * 100) / 100, 2) + ' %'; }
  function setze(id, t) { var e = $(id); if (e) e.textContent = t; }
  function datum(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? m[3] + '.' + m[2] + '.' + m[1] : null; }

  /* ── Zins je Bindung ────────────────────────────────────────────────── */
  function zinsJetzt() {
    /* landing-reiter-2 · ein eingetragener Zins gilt vor dem indikativen (wie im Haus-Check „Zins %“) */
    var eig = zahl(F.zins);
    if (String(F.zins && F.zins.value || '').trim() && eig > 0 && eig < 20) return eig;
    if (zinsen && zinsen[bindung] != null) return zinsen[bindung];
    return NaN;
  }
  /* landing-reiter-2 · Eigenkapital: leer = Vorgabe (80 % Finanzierung, Rest und Nebenkosten), sonst die eigene Zahl */
  function ekJetzt(kp) {
    var nk = kp * VORGABE.nk_pct / 100;
    var ek = Math.max(0, Math.round(kp + nk - kp * VORGABE.ltv_pct / 100));
    var s = String(F.ek && F.ek.value || '').trim(), e = zahl(F.ek);
    return s && e >= 0 && e <= kp * 2 ? Math.round(e) : ek;
  }
  /* landing-reiter-2 · Zinsstufe aus der Beleihung, dieselbe Rechnung wie eigennutzer-kern.js rechneDemo (ltv0 = (Kaufpreis × 1,1 − EK) / Kaufpreis)
     und dieselben Grenzen (stufen_ltv des Zinsabrufs). Ohne eigenes EK ergibt das 80 %, also „standard“ wie bisher. */
  function stufeJetzt() {
    var kp = zahl(F.kp);
    if (!(kp > 0) || !stufenLtv) return STUFE;
    var ltv = Math.max(0, kp * 1.1 - ekJetzt(kp)) / kp * 100, st = stufenLtv;
    return ltv <= st.premium ? 'premium' : ltv <= st.standard ? 'standard' : ltv <= st.schwach ? 'schwach' : 'voll';
  }
  function zinsenNeu() {
    if (!irAlle) return;
    var s = stufeJetzt(), z = {}, n = 0;
    ['5', '10', '15', '20'].forEach(function (b) { var w = irAlle[b] && irAlle[b][s]; if (w != null && isFinite(w)) { z[b] = Math.round(w * 100) / 100; n++; } });
    if (n) { zinsen = z; chipsZeigen(); }
    if (stufenLtv && stufenLtv[s] && standText) setze('dkStand', standText.replace(/Zins für \d+ % Beleihung/, 'Zins für ' + stufenLtv[s] + ' % Beleihung'));
  }
  /* landing-faecher-1 · Tilgung: leer = Vorgabe der App (1,5 %), sonst 0 bis 10 % */
  function tilgJetzt() {
    if (!F.tilg || !String(F.tilg.value || '').trim()) return VORGABE.tilg;
    var t = zahl(F.tilg);
    return t >= 0 && t <= 10 ? t : NaN;
  }
  /* landing-faecher-1 · Rückfall ohne Tagesabruf: dieselbe Marktformel wie die App (js/indicative-zins.js) */
  function zinsRueckfall() {
    if (typeof window.dpGetIndicativeZins !== 'function') return false;
    var z = {}, n = 0;
    ['5', '10', '15', '20'].forEach(function (b) {
      var w = null; try { w = window.dpGetIndicativeZins(+b, STUFE); } catch (e) {}
      if (w != null && isFinite(w) && w > 0 && w < 20) { z[b] = Math.round(w * 100) / 100; n++; }
    });
    if (!n) return false;
    zinsen = z;
    if (zinsen[bindung] == null) bindung = Object.keys(zinsen)[0];
    $('dkChips').hidden = false; $('dkZinsEigen').hidden = true;
    standText = 'Zins für 80 % Beleihung, indikativ nach der Marktformel von DealPilot mit dem zuletzt gespeicherten Stand. Der Tageszins ist gerade nicht abrufbar.';   /* landing-faecher-2 · ohne Quellenname */
    setze('dkStand', standText);
    chipsZeigen();
    return true;
  }
  function chipsZeigen() {
    var bt = $('dkChips').querySelectorAll('button');
    for (var i = 0; i < bt.length; i++) {
      var b = bt[i].getAttribute('data-b'), an = b === bindung;
      bt[i].classList.toggle('an', an);
      bt[i].setAttribute('aria-checked', an ? 'true' : 'false');
      var z = zinsen && zinsen[b];
      bt[i].querySelector('small').textContent = z != null ? dez(z, 2) + ' %' : '–';
    }
  }
  $('dkChips').addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button');
    if (!b) return;
    bindung = b.getAttribute('data-b');
    chipsZeigen();
  });
  /* landing-reiter-2 · Eigenkapital und Kaufpreis bestimmen die Beleihung und damit die Zinsstufe */
  [F.ek, F.kp].forEach(function (el) { if (el) el.addEventListener('input', zinsenNeu); });

  fetch('/api/v1/market-rates/bauzins')
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) {
      var ir = d && d.indicativeRates;
      if (!ir) throw new Error('kein Zins');
      var z = {}, n = 0;
      ['5', '10', '15', '20'].forEach(function (b) {
        /* landing-dealcheck-3 · Stufe „voll" (100 % Beleihung, stufen_ltv des Endpunkts): bei 10 % Eigenkapital
           und 10 % Nebenkosten ist das Darlehen = Kaufpreis. Bis hier stand „standard" (80 %). */
        var s = ir[b], w = s && (s[STUFE] != null ? s[STUFE] : null);
        if (w != null && isFinite(w)) { z[b] = Math.round(w * 100) / 100; n++; }
      });
      if (!n) throw new Error('kein Zins');
      zinsen = z;
      irAlle = ir; stufenLtv = d.stufen_ltv || null;   /* landing-reiter-2 */
      if (zinsen[bindung] == null) bindung = Object.keys(zinsen)[0];
      var bd = d.formel && d.formel.bund_datum && (d.formel.bund_datum['10'] || d.formel.bund_datum[bindung]);
      var st = datum(bd) || datum(d.abgerufen);
      var ltvS = d.stufen_ltv && d.stufen_ltv[STUFE];
      zinsStand = st || null;
      standText = 'Zins für ' + (ltvS || 80) + ' % Beleihung, indikativ aus amtlichen Zinsdaten' + (st ? ' · Stand ' + st : '');   /* landing-faecher-2 · ohne Quellenname */
      setze('dkStand', standText);
      chipsZeigen();
    })
    .catch(function () {
      /* landing-faecher-1 · erst der Rückfall der App (gleiche Formel, gespeicherter Stand), dann erst selbst eintragen */
      if (zinsRueckfall()) return;
      /* Kein Zins erfunden: Bindungen ausblenden, Feld zum Selbsteintragen zeigen */
      zinsen = null;
      $('dkChips').hidden = true;
      $('dkZinsEigen').hidden = false;
      setze('dkStand', 'Der Tageszins ist gerade nicht abrufbar. Trag deinen Zins selbst ein.');
    });

  /* ── Zusätzliche Einnahmen (landing-dealcheck-14) ───────────────────── */
  function zeTeil(el) { var z = zahl(el); return z > 0 && z < 100000 ? z : 0; }
  function zeMonat() { return zeTeil(F.zeStp) + zeTeil(F.zeKue) + zeTeil(F.zeSon); }
  function zeZeigen() {
    var z = zeMonat();
    setze('dkZeSumme', z > 0 ? '+' + eur(z) + ' im Monat' : 'Stellplatz, Küche');
    $('dkZeSumme').classList.toggle('an', z > 0);
  }
  [F.zeStp, F.zeKue, F.zeSon].forEach(function (el) { if (el) el.addEventListener('input', zeZeigen); });

  /* ── Nicht umlagefähige Kosten (landing-dealcheck-hausgeld-1, Marcel 02.12.2026) ──────────────────────
     Wie im Objekt der App (calc.js: nul = hg_nul + eigen_r, Mietausfall getrennt mit 1 %):
       eigene Angabe   Hausgeld (Haus: Kosten) nicht umlagefähig × 12, bei der ETW plus eigene Rücklage
                       fürs Sondereigentum, plus 1 % Mietausfall
       Pauschale       mit Objektart und Wohnfläche (MFH Wohnungen, sonst aus der Fläche angenommen): DealPilotBwkProfil.nulVorgabe() → vorschlag()
                       (js/bwk-profil.js, dieselbe Vorgabe wie „Standardwerte einsetzen“ im Reiter
                       Bewirtschaftung), hg_nul + eigen_r, plus 1 % Mietausfall
       sonst           17 % der Kaltmiete wie bisher (16 % Bewirtschaftung + 1 % Mietausfall)
     Kein eigener Satz hier, nur die Tabelle aus bwk-profil.js. */
  var ART_NAME = { ETW: 'Eigentumswohnung', MFH: 'Mehrfamilienhaus', EFH: 'Ein- oder Zweifamilienhaus' };
  /* dealcheck-pauschale-1 · Marcel 03.12.2026: die Vorgabe richtet sich nach Objektart, Wohnfläche und Zahl der Wohnungen
     (fehlt sie beim MFH, aus der Fläche angenommen) und steht als WERT im Feld, nicht mehr nur als Platzhalter. Sie wird bei
     jedem Wechsel von Objektart, Fläche, Wohnungen oder Baujahr neu gesetzt, solange das Feld die Vorgabe trägt
     (data-dc-auto). Wer selbst tippt, nimmt die Markierung, danach gilt nur seine Zahl. Feld leeren = wieder Vorgabe.
     Gerechnet wird nur in DealPilotBwkProfil.nulVorgabe() (js/bwk-profil.js, Tabelle wie „Standardwerte einsetzen“). */
  function bwkVorschlag() {
    var BP = window.DealPilotBwkProfil, art = F.art && F.art.value || '';
    if (!BP || !BP.nulVorgabe || !ART_NAME[art]) return null;
    try { return BP.nulVorgabe({ objart: art, wfl: zahl(F.wfl), einheiten: zahl(F.we), baujahr: zahl(F.bj) }); } catch (e) { return null; }
  }
  function hgAuto() { return !!(F.hg && F.hg.getAttribute('data-dc-auto') === '1'); }
  function weText(vs) { return vs && vs.einheiten ? vs.einheiten + (vs.einheiten_abgeleitet ? ' Wohnungen aus der Fläche angenommen' : ' Wohnungen') : ''; }
  function nulJahr(nkm) {
    var art = F.art && F.art.value || '', hg = zahl(F.hg), vs = bwkVorschlag();
    var ausfall = nkm * 12 * VORGABE.mietausfall_pct / 100, mtl = function (j) { return eur(j / 12); };
    var wort = art && art !== 'ETW' ? 'Kosten' : 'Hausgeld';
    if (!hgAuto() && hg > 0 && hg < 100000) {
      var eig = vs && art === 'ETW' ? vs.eigen_r : 0;
      return { jahr: hg * 12 + eig + ausfall, quelle: 'eigen',
        text: eur(hg) + ' ' + wort + ' nicht umlagefähig im Monat (deine Angabe)' + (eig ? ', ' + mtl(eig) + ' eigene Rücklage' : '') + ' und ' + VORGABE.mietausfall_pct + ' % Mietausfall' };
    }
    if (vs) {
      var p = vs.jahr;
      return { jahr: p + ausfall, quelle: 'pauschale', monat: p / 12, einheiten: vs.einheiten, einheiten_abgeleitet: vs.einheiten_abgeleitet,
        text: 'Pauschale ' + ART_NAME[art] + ' ' + mtl(p) + ' im Monat nicht umlagefähig (' + (art === 'ETW' ? 'Hausgeld-Anteil und eigene Rücklage' : 'Verwaltung und Instandhaltung' + (vs.einheiten ? ', ' + weText(vs) : '')) + ') und ' + VORGABE.mietausfall_pct + ' % Mietausfall' };
    }
    var fehlt = !ART_NAME[art] ? 'ohne Objektart' : !(zahl(F.wfl) >= 15) ? 'ohne Wohnfläche' : 'ohne Pauschale';
    return { jahr: nkm * 12 * VORGABE.nul_pct / 100, quelle: 'quote', text: VORGABE.nul_pct + ' % der Kaltmiete nicht umlagefähig (' + fehlt + ')' };
  }
  /* Feld passend beschriften, Wohnungen nur beim MFH, Vorgabe ins Feld (nur wenn leer oder selbst gesetzt), Hinweis darunter */
  function hgZeigen() {
    var art = F.art && F.art.value || '', mfh = art === 'MFH', wf = $('dcWeF'), h = $('dcHgH');
    if (wf) wf.hidden = !mfh;
    var l = $('dcHgL');
    if (l) l.innerHTML = (art && art !== 'ETW' ? 'Verwaltung und Instandhaltung' : 'Hausgeld nicht umlagefähig') + ' <em>optional · im Monat</em>';
    var vs = bwkVorschlag();
    if (F.we) F.we.placeholder = vs && vs.einheiten_abgeleitet ? 'angenommen ' + vs.einheiten : 'z. B. 6';
    if (!F.hg) return;
    var eigen = !hgAuto() && String(F.hg.value || '').trim() !== '';
    if (!eigen) {
      if (vs) { F.hg.value = Math.round(vs.monat).toLocaleString('de-DE'); F.hg.setAttribute('data-dc-auto', '1'); }
      else { if (hgAuto()) F.hg.value = ''; F.hg.removeAttribute('data-dc-auto'); }
    }
    F.hg.placeholder = vs ? 'Vorgabe ' + eur(vs.monat) : 'leer = ' + VORGABE.nul_pct + ' % der Kaltmiete';
    if (!h) return;
    var t = '';
    if (eigen) t = 'Deine Angabe. Feld leeren, dann gilt wieder die Vorgabe.';
    else if (vs && art === 'ETW') t = 'Vorgabe für eine Eigentumswohnung mit ' + vs_qm() + ' m²: üblicher nicht umlagefähiger Teil des Hausgelds und eigene Rücklage, je m² gerechnet. Mit deinem Hausgeld wird es genauer.';
    else if (vs) t = 'Vorgabe nach Bewirtschaftungskosten-Richtwerten: Verwaltung ' + (art === 'MFH' ? 'je Wohnung' : 'je Haus') + ' und Instandhaltung je m², für ' + (art === 'MFH' ? 'ein Mehrfamilienhaus' : 'ein Ein- oder Zweifamilienhaus') + ' mit ' + vs_qm() + ' m²'
      + (vs.einheiten ? ' und ' + vs.einheiten + ' Wohnungen' + (vs.einheiten_abgeleitet ? ' (angenommen aus der Fläche, rund ' + vs.we_qm + ' m² je Wohnung, genauer mit der Zahl der Wohnungen)' : '') : '') + '.';
    else if (art) t = 'Mit der Wohnfläche setzt DealPilot eine Vorgabe je Objektart ein.';
    h.textContent = t; h.hidden = !t;
  }
  function vs_qm() { return Math.round(zahl(F.wfl)).toLocaleString('de-DE'); }
  /* Eigene Eingabe nimmt die Markierung (nur echte Tastatur/Maus, nicht die Vorbelegung der Einbettung) */
  if (F.hg) F.hg.addEventListener('input', function (ev) { if (ev.isTrusted) { F.hg.removeAttribute('data-dc-auto'); if (!String(F.hg.value || '').trim()) hgZeigen(); else { var h = $('dcHgH'); if (h) { h.textContent = 'Deine Angabe. Feld leeren, dann gilt wieder die Vorgabe.'; h.hidden = false; } } } });
  if (F.hg) F.hg.addEventListener('blur', function () { if (!String(F.hg.value || '').trim()) hgZeigen(); });
  [F.art, F.we, F.wfl, F.bj].forEach(function (el) { if (el) { el.addEventListener('input', hgZeigen); el.addEventListener('change', hgZeigen); } });
  setTimeout(hgZeigen, 0);
  /* bwk-profil.js kommt vom App-Server und kann nach der Karte fertig werden */
  (function warte(n) { if (window.DealPilotBwkProfil && window.DealPilotBwkProfil.nulVorgabe) { hgZeigen(); return; } if (n < 40) setTimeout(function () { warte(n + 1); }, 150); })(0);

  /* ── Rechnen (nur Kerne der App) ────────────────────────────────────── */
  function rechnen() {
    var kp = zahl(F.kp), nkm = zahl(F.nkm), zins = zinsJetzt(), ze = zeMonat(), tilg = tilgJetzt();
    if (!(kp > 0) || !(nkm > 0) || !isFinite(zins) || !isFinite(tilg) || !window.DealKpis || !window.DealScore || !window.ScoreTier) return null;
    var nkPct = VORGABE.nk_pct, nk = kp * nkPct / 100;
    var ek = ekJetzt(kp);   /* v5440q2d · Rest und Nebenkosten; landing-reiter-2 · oder das eingetragene Eigenkapital */
    var darlehen = Math.max(0, kp + nk - ek);
    var eigenEk = !!String(F.ek && F.ek.value || '').trim(), eigenZins = !!String(F.zins && F.zins.value || '').trim();
    var nul = nulJahr(nkm);   /* landing-dealcheck-hausgeld-1 */
    var k = DealKpis.compute({
      /* landing-dealcheck-14 · ze = zusätzliche Einnahmen. Die 17 % nicht umlagefähige Kosten stehen wie in der App
         (calc.js bwk_nul_pct x nkm, ohne ze) auf der Kaltmiete der Wohnung. */
      kp: kp, nk: nk, nkm: nkm, ze: ze, uf: 0,
      /* landing-dealcheck-hausgeld-1 · eigene Angabe, Pauschale je Objektart oder 17 % (nulJahr) */
      bwk_ul: 0, bwk_nul: nul.jahr,
      d1: darlehen, d1z: zins, d1t: tilg, ek: ek   /* landing-faecher-1 · Tilgung aus dem Feld */
    });
    var ds = DealScore.computeFromKpis({
      kp: kp, cf_m: k.cf_m, nmy: k.nmy, ltv: k.ltv, dscr: k.dscr,
      wp_kpi: kp * 0.05, mstg: 1.5,
      darlehen: (k.d_total != null && isFinite(k.d_total)) ? k.d_total : null
    });
    return { kp: kp, nkm: nkm, ze: ze, zins: zins, tilg: tilg, bindung: zinsen ? +bindung : null, ek: ek, nk: nk, nkPct: nkPct, darlehen: darlehen,
      ltvPct: eigenEk ? Math.round(darlehen / kp * 100) : VORGABE.ltv_pct, eigenEk: eigenEk, eigenZins: eigenZins,
      plz: /^\d{5}$/.test(String(F.plz.value || '')) ? String(F.plz.value) : null, ort: F.ort && F.ort.value ? F.ort.value : null,
      zinsStand: zinsen && !eigenZins ? zinsStand : null, k: k, score: ds.score, st: ScoreTier.stufe(ds.score), ds: ds, nul: nul };
  }

  function zeichne(r, anteil) {
    var s = Math.round(r.score * anteil), cf = r.k.cf_m * anteil;
    setze('dcScore', String(s));
    $('dkRingV').style.strokeDashoffset = String(RING_U * (1 - Math.max(0, Math.min(100, r.score * anteil)) / 100));
    $('dkBalken').style.width = Math.max(0, Math.min(100, r.score * anteil)) + '%';
    if ($('dcCf')) setze('dcCf', (cf >= 0 ? '+' : '−') + eur(Math.abs(cf)));
  }

  function zeigen(r) {
    var n = ++lauf;
    var ring = $('dcRing'), stufe = $('dcStufe');
    ring.setAttribute('data-farbe', r.st.farbe);
    stufe.setAttribute('data-farbe', r.st.farbe);
    setze('dcStufe', r.st.wort);
    setze('dcBmy', pct(r.k.bmy));
    setze('dcDscr', r.k.d_total > 0 ? dez(Math.round(r.k.dscr * 100) / 100, 2) : 'entfällt');
    if ($('dcCfK')) $('dcCfK').classList.toggle('neg', r.k.cf_m < 0);
    setze('dcNmy', pct(r.k.nmy));                       /* landing-seo-3 · Fokus Rendite */
    setze('dcFak', dez(Math.round(r.k.fak * 10) / 10, 1));   /* landing-seo-3 · Fokus Faktor */
    var los = $('dcLos');
    if (los) {
      /* landing-kern-3 · nur das Fragment ändern — umgebung.js schreibt den Host um */
      var basis = String(los.getAttribute('href') || '').split('#')[0];
      los.setAttribute('href', basis + '#dc=1&kp=' + Math.round(r.kp) + '&nkm=' + Math.round(r.nkm) + '&ek=' + Math.round(r.ek)
        + '&zins=' + (Math.round(r.zins * 100) / 100) + '&nk=' + (Math.round(r.nkPct * 100) / 100)
        /* landing-dealcheck-14 · zusätzliche Einnahmen im Monat. Die App (js/dealcheck-uebernahme.js) liest &ze noch nicht
           und setzt ze = 0, bis sie nachgezogen ist (offener Punkt). */
        + (r.ze > 0 ? '&ze=' + Math.round(r.ze) : '')
        /* landing-faecher-1 · Tilgung und Zinsbindung (js/dealcheck-uebernahme.js liest &tilg und &bind seit v3932) */
        + '&tilg=' + (Math.round(r.tilg * 100) / 100) + (r.bindung ? '&bind=' + r.bindung : '')
        /* landing-reiter-2 · PLZ und Ort (js/dealcheck-uebernahme.js liest &plz und &ort). Die Straße geht nicht mit. */
        + (r.plz ? '&plz=' + r.plz : '') + (r.ort ? '&ort=' + encodeURIComponent(r.ort) : '')
        /* landing-link-1 · Herkunft (z. B. junker), nur aus der Weißliste in dealcheck-link.js; die App ignoriert unbekannte Felder */
        + (function () { try { var q = sessionStorage.getItem('dp_quelle'); return /^[a-z]{2,20}$/.test(q || '') ? '&quelle=' + q : ''; } catch (e) { return ''; } })());
    }
    setze('dcAnnahme', (r.ze > 0 ? 'Mit ' + eur(r.ze) + ' zusätzlichen Einnahmen im Monat. ' : '') + 'Annahme: ' + r.ltvPct + ' % Finanzierung' + (r.bindung ? ', ' + r.bindung + ' Jahre Zinsbindung' : '') + ', ' + pct(r.zins) + ' Zins'
      + (r.bindung && !r.eigenZins ? ' (' + (r.zinsStand ? 'Stand ' + r.zinsStand : 'indikativ') + ')' : ' (deine Angabe)') + '. Darlehen ' + eur(r.darlehen) + ', '
      + eur(r.ek) + (r.eigenEk ? ' Eigenkapital (deine Angabe), Nebenkosten ' : ' Eigenkapital für den Rest des Kaufpreises und die Nebenkosten von ') + eur(r.nk) + ' (10 %), ' + pct(r.tilg) + ' Tilgung, ' + r.nul.text + '. Alles anpassbar in der App. Keine Finanzierungs- oder Steuerberatung.');
    letztes = r;
    try { document.dispatchEvent(new CustomEvent('dp:dealcheck-ergebnis', { detail: r })); } catch (e) {}
    if (ruhig) { zeichne(r, 1); return; }
    zeichne(r, 0);
    var t0 = null, dauer = 1300, warte = 380;
    function schritt(t) {
      if (n !== lauf) return;
      if (t0 == null) t0 = t + warte;
      var x = Math.max(0, Math.min(1, (t - t0) / dauer));
      zeichne(r, 1 - Math.pow(1 - x, 3));
      if (x < 1) requestAnimationFrame(schritt);
    }
    requestAnimationFrame(schritt);
  }

  /* ── Lage & Markt (optional, per PLZ) ───────────────────────────────── */
  function kachel(titel, wert, wort, ton) {
    var d = document.createElement('div');
    d.className = 'dk-lk';
    if (ton) d.setAttribute('data-ton', ton);
    var a = document.createElement('span'); a.textContent = titel;
    var b = document.createElement('b'); b.textContent = wert;
    d.appendChild(a); d.appendChild(b);
    if (wort) { var c = document.createElement('em'); c.textContent = wort; d.appendChild(c); }
    return d;
  }
  /* Die Landing-Domain leitet nur einzelne /api-Pfade weiter (Caddy: market-rates, public/stats, track) —
     der Schnellcheck geht deshalb an den App-Host, wie erstflug-popup.js und promo-erstflug.js:
     dealpilot.immo -> app.dealpilot.immo, staging.dealpilot.immo -> app.staging.dealpilot.immo (CORS erlaubt). */
  function appApi() {
    var h = location.hostname.replace(/^www\./i, '');
    if (h.indexOf('localhost') >= 0 || h.indexOf('127.0.0.1') === 0) return '/api/v1';
    return location.protocol + '//' + (h.indexOf('app.') === 0 ? h : 'app.' + h) + '/api/v1';
  }
  /* landing-reiter-2 · Ort-Auswahl bei mehrdeutiger PLZ, gleiche Bedienung wie im Haus-Check (egOrtF) */
  function ortZeigen(liste) {
    var f = $('dcOrtF'), s = F.ort; if (!f || !s) return;
    if (!liste || liste.length < 2) { if (!s.value) { f.hidden = true; } return; }
    if (s.options.length && s.getAttribute('data-plz') === String(F.plz.value)) { f.hidden = false; return; }
    s.innerHTML = '<option value="">Ort wählen</option>' + liste.map(function (n) { var t = String(n).replace(/[<>&"]/g, ''); return '<option value="' + t + '">' + t + '</option>'; }).join('');
    s.setAttribute('data-plz', String(F.plz.value)); f.hidden = false;
  }
  function lage(plz) {
    var feld = $('dkLage'), g = $('dkLageG'), n = lauf;
    if (!/^\d{5}$/.test(plz)) { feld.hidden = true; return; }
    feld.hidden = false;
    setze('dkLageTitel', 'Lage & Markt · PLZ ' + plz);
    setze('dkLageQ', '');
    g.innerHTML = '';
    for (var i = 0; i < 6; i++) { var l = document.createElement('div'); l.className = 'dk-lk laedt'; g.appendChild(l); }
    /* landing-dealcheck-6 · Baujahr/Wohnfläche optional für die Vergleichsmiete */
    var bj = parseInt(String(F.bj.value || '').replace(/\D/g, ''), 10), wfl = zahl(F.wfl);
    bj = bj >= 1800 && bj <= 2030 ? bj : null; wfl = wfl >= 15 && wfl <= 400 ? wfl : null;
    var ortW = F.ort && F.ort.value ? F.ort.value : '';   /* landing-reiter-2 · gewählter Ort bei mehrdeutiger PLZ */
    zstOptionen(); var mp = zstPunkte();   /* v5640 · Modernisierungspunkte nach Anlage 2 wie im Haus-Check */
    fetch(appApi() + '/market-stats/schnellcheck?plz=' + plz + (bj ? '&baujahr=' + bj : '') + (wfl ? '&wfl=' + Math.round(wfl) : '') + (mp != null ? '&mod_punkte=' + mp : '') + (ortW ? '&ort=' + encodeURIComponent(ortW) : ''))
      .then(function (r) { return r.ok ? r.json() : (r.status === 429 ? { _bremse: true } : null); })
      .then(function (d) {
        if (n !== lauf) return;
        g.innerHTML = '';
        if (!d || d._bremse) { setze('dkLageQ', d && d._bremse ? 'Gerade zu viele Abrufe. Bitte in ein paar Minuten noch einmal.' : 'Lage & Markt gerade nicht abrufbar.'); return; }
        if (d.gebiet) setze('dkLageTitel', 'Lage & Markt · ' + String(d.gebiet).split(',')[0]);
        /* landing-reiter-2 · mehrdeutige PLZ (wie D10 im Haus-Check): Ort zur Auswahl im Reiter Objekt, nach der Wahl neu */
        ortZeigen(d.gemeinde_eindeutig === false && Array.isArray(d.gemeinden_zur_plz) ? d.gemeinden_zur_plz : null);
        if (d.gemeinde_eindeutig === false && !ortW) { setze('dkLageQ', 'Die PLZ gehört zu mehreren Orten. Wähl unter „Eingaben ändern“ den Ort, dann rechnet Lage & Markt genau.'); return; }
        var k = [];
        if (d.makrolage) k.push(kachel('Makrolage', d.makrolage.wert + ' / 100', d.makrolage.wort, d.makrolage.ton));
        /* landing-dealcheck-5 · Marcel 12.11.2026 „es gibt nichts zu den Einwohnern": die Zahl selbst, mit Ebene
           (Gemeinde oder Kreis) und Entwicklung; ohne Zahl bleibt die Entwicklung allein wie bisher. */
        var bv = d.bevoelkerung, ew = d.einwohner;
        var trend = bv ? (bv.wert > 0 ? '+' : bv.wert < 0 ? '−' : '±') + dez(Math.abs(bv.wert), 1) + ' %/J' : null;
        if (ew && ew.wert > 0) k.push(kachel(ew.ebene === 'gemeinde' ? 'Einwohner' : 'Einwohner Kreis', Math.round(ew.wert).toLocaleString('de-DE'),
          (bv ? bv.wort + ' · ' + trend : (ew.fuenf_jahre_pct != null ? (ew.fuenf_jahre_pct > 0 ? '+' : '') + dez(ew.fuenf_jahre_pct, 1) + ' % in 5 J.' : 'Stand ' + ew.jahr)), bv ? bv.ton : null));
        else if (bv) k.push(kachel('Einwohner', trend, bv.wort, bv.ton));
        if (d.leerstand) k.push(kachel('Leerstand', dez(d.leerstand.wert, 1) + ' %', d.leerstand.wort, d.leerstand.ton));
        if (d.miete) {
          var art = d.mietspiegel && d.mietspiegel.art;
          /* landing-dealcheck-5 · Marcel 12.11.2026 „die Miete ist sehr gering": es ist der Durchschnitt ALLER laufenden
             Mietverträge (Zensus, fortgeschrieben) - alte Verträge ziehen ihn nach unten, Neuvermietung liegt meist darüber.
             Das steht jetzt an der Kachel; bis hierhin stand dort die Art des Mietspiegels, als wäre es dessen Wert. */
          /* landing-dealcheck-13 · Marcel 19.11.2026: „als Investor denken … Bestandsmieten maximal möglich, in der Karte
             angeben, was da ist, und den Schnitt darunter". Gross steht der obere Rand der Vergleichsmiete (bis dorthin
             darf im Bestand nach § 558 erhoeht werden), darunter der Durchschnitt aller laufenden Vertraege (Zensus). */
          var vgB = d.vergleichsmiete, obB = vgB && vgB.qm > 0 ? obenAus(vgB).wert : null;
          /* landing-dealcheck-13b · Marcel 19.11.2026 („ja nimm 1"): mit eigener Miete zeigt die Kachel, was im Bestand
             in 3 Jahren erreichbar ist (Rand oder Kappung, was zuerst greift) bzw. „ausgereizt"; sonst den Rand. */
          var nkmB = zahl(F.nkm), istB = wfl && nkmB > 0 ? nkmB / wfl : null, kpB = d.kappung && d.kappung.pct ? d.kappung.pct : 20;
          if (obB && istB) {
            var zB = Math.min(obB, istB * (1 + kpB / 100));
            if (zB <= istB + 0.005) k.push(kachel('Bestand in 3 Jahren', 'ausgereizt', 'deine ' + dez(istB, 2) + ' € · Rand ' + dez(obB, 2) + ' €', null));
            else k.push(kachel('Bestand in 3 Jahren', dez(zB, 2) + ' €/m²', '+' + dez(Math.round((zB - istB) * wfl), 0) + ' € im Monat · Ø Verträge ' + dez(d.miete.qm, 2) + ' €', null));
          }
          else if (obB) k.push(kachel('Bestandsmiete bis', (vgB.quelle === 'mietspiegel' && vgB.oben > 0 ? '' : 'ca. ') + dez(obB, 2) + ' €/m²', 'Ø laufende Verträge ' + dez(d.miete.qm, 2) + ' €', null));
          else k.push(kachel('Bestandsmiete Ø', dez(d.miete.qm, 2) + ' €/m²', 'alle laufenden Verträge', null));
        }
        /* landing-dealcheck-6 · Vergleichsmiete (Marcel 12.11.2026 „haben wir auch die Vergleichsmieten?"): Mietspiegel-Mittelwert
           der Gemeinde, wo wir die Werte führen dürfen, sonst DealPilot-Näherung (nie „Mietspiegel" genannt). */
        var vg = d.vergleichsmiete;
        /* landing-dealcheck-13 · Marcel 19.11.2026: „bei Vergleichsmieten nicht den Mittelwert, sondern den obersten Wert,
           darunter die Spanne". */
        if (vg && vg.qm > 0 && obenAus(vg).wert) k.push(kachel('Vergleichsmiete bis', (obenAus(vg).ca ? 'ca. ' : '') + dez(obenAus(vg).wert, 2) + ' €/m²',
          (vg.quelle === 'mietspiegel' ? (vg.unten && vg.oben ? 'Spanne ' + dez(vg.unten, 2) + ' bis ' + dez(vg.oben, 2) + ' · Mittel ' + dez(vg.qm, 2) : 'Mittel ' + dez(vg.qm, 2)) : 'Mittel ' + dez(vg.qm, 2) + ' · Näherung ±' + dez(vg.abweichung_pct || 7.5, 1).replace(',0', '') + ' %' + (vg.kalibrierung_text ? ', ' + String(vg.kalibrierung_text).replace(/[<>&]/g, '') : ''))
          + (vg.objekt && vg.objekt.norm ? ' · Bj. ' + vg.objekt.baujahr + ', ' + vg.objekt.wfl + ' m²' : '')
          /* D6 · F-D · 30.11.2026 · der Schnellcheck kennt keine Objektart: ab 150 m² sagen, dass als EINE Wohnung gerechnet wurde */
          + (wfl && wfl > 150 ? ' · gerechnet als eine Wohnung mit ' + dez(wfl, 0) + ' m²' : ''), null));
        /* Kappungsgrenze und Mietpreisbremse in EINER Kachel (landing-dealcheck-5 hatte zwei) */
        var mb = d.mietpreisbremse, kp = d.kappung;
        if ((kp && kp.pct) || (mb && mb.gilt != null)) {
          var bis = mb && mb.bis && /^\d{4}-\d{2}/.test(mb.bis) ? ' bis ' + mb.bis.slice(5, 7) + '/' + mb.bis.slice(0, 4) : '';
          k.push(kachel('Mietrecht', kp && kp.pct ? 'Kappung ' + kp.pct + ' %' : '–',
            mb && mb.gilt === true ? 'Mietpreisbremse' + bis : mb && mb.gilt === false ? 'keine Mietpreisbremse' : 'Bremse: bitte prüfen', null));
        }
        if (!k.length) { setze('dkLageQ', 'Für diese PLZ liegen uns noch keine amtlichen Lagedaten vor. In der App gibt es den vollen Marktbericht.'); return; }
        k.forEach(function (x, i) { x.style.animationDelay = (i * 90) + 'ms'; g.appendChild(x); });
        var satz = mieteSatz(vg, kp, mb, wfl);
        if (satz) { var p = document.createElement('p'); p.className = 'dk-miete-satz'; p.innerHTML = satz; g.appendChild(p); }
        var mo = d.miete && d.miete.monat && /^\d{4}-\d{2}$/.test(d.miete.monat) ? d.miete.monat.slice(5) + '/' + d.miete.monat.slice(0, 4) : null;
        /* landing-faecher-2 · Marcel 20.11.2026: keine Quelle, kein Mietspiegel, kein Anbieter, nur „amtliche Daten“ */
        setze('dkLageQ', 'Amtliche Daten' + (mo ? ', Miete fortgeschrieben auf ' + mo : '') + (d.einwohner && d.einwohner.ebene === 'kreis' ? '. Einwohner auf Kreisebene' : '') + '.');
      })
      .catch(function () { if (n === lauf) { g.innerHTML = ''; setze('dkLageQ', 'Lage & Markt gerade nicht abrufbar.'); } });
  }

  /* landing-dealcheck-8 · HÖCHSTMIETE, rechtlich gegengeprüft (Recherche 12.11.2026, Marcel: „keine Falschaussage"):
       Maßstab ist die Vergleichsmiete DER WOHNUNG (Einzelvergleichsmiete) - der Oberwert der Spanne nur, wenn
       Ausstattung, Lage, Zustand ihn tragen (BGH VIII ZR 82/18, VIII ZR 346/10). Deshalb zwei Zahlen: Mittel und Rand.
       Bestand  § 558: bis zur Vergleichsmiete; Kappung 20/15 % innerhalb von 3 Jahren insgesamt; 15 Monate Sperrfrist.
       Bremse § 556d: höchstens 110 % der Vergleichsmiete der Wohnung; Ausnahmen § 556e/f; Verordnungen längstens bis 31.12.2029.
       Ohne Bremse: keine mietrechtliche Obergrenze; über 120 % der üblichen Miete droht Mietpreisüberhöhung (§ 5 WiStG,
       nur bei Ausnutzung eines knappen Angebots), Mietwucher (§ 291 StGB) erst bei auffälligem Missverhältnis.
       „Mietwucher" nie für § 5 WiStG. Alles als Orientierung, keine Rechtsberatung.
     Ohne Spanne (DealPilot-Näherung): oberer Rand typisch × 1,186 = Median Oberwert/Mittelwert über 3.051 Felder aus
     70 freien Mietspiegeln (gemessen 12.11.2026), mit „ca.". */
  /* landing-dealcheck-10 · Marcel 13.11.2026: EIN Faktor mit der App (lib/mietanker.js NAEHERUNG_OBEN 1,14,
     477 Rasterpunkte). Die 1,186 oben stammt aus einer anderen Zählung (3.051 Felder) und lag höher. */
  /* v5640 · landing-dealcheck-zustand-1: der Faktor 1,14 hat EINE Quelle (lib/mietanker.js NAEHERUNG_OBEN). Die Route liefert
     den fertigen Oberwert der Wohnung (vergleichsmiete.oben_wohnung, bei der Näherung mit „ca.“). Ohne ihn kein „bis“. */
  function obenAus(vg) {
    if (vg && vg.quelle === 'mietspiegel' && vg.oben > 0) return { wert: vg.oben, ca: false };
    if (vg && vg.oben_wohnung > 0) return { wert: vg.oben_wohnung, ca: vg.oben_ca !== false };
    return { wert: null, ca: true };
  }
  var OHNE_BREMSE = 1.20;   /* landing-dealcheck-13d · Marcel 19.11.2026: doch 120 % */
  /* landing-dealcheck-8b · Marcel 12.11.2026: „bitte ohne ; oder – nur mit Punkt und Komma … Mietwucher anders
     ausdrücken". Kurze Sätze, kein Gedankenstrich, kein Semikolon, das Wort Mietwucher fällt weg. */
  /* landing-faecher-2 · Marcel 20.11.2026: „kurz und bündig, eine Zahl bzw. Spanne, ein kurzer Satz, darunter keine
     Angabe, woher die Daten kommen“. Die Rechnung bleibt die von landing-dealcheck-8 bis -13 (Mittel und oberer Rand
     der Vergleichsmiete, Kappung kpct in 3 Jahren, OBEN_TYPISCH ohne Spanne mit „ca.“), nur der Text ist kurz.
     Die lange Fassung mit Mietpreisbremse und Paragrafen steht bis landing-faecher-1c in git. */
  function mieteSatz(vg, kp, mb, wfl) {
    if (!vg || !(vg.qm > 0)) return null;
    var nkm = zahl(F.nkm), mitW = wfl && nkm > 0, kpct = kp && kp.pct ? kp.pct : 20;
    var ob = obenAus(vg); if (!ob.wert) return null;   /* v5640 · Oberwert aus der Route */
    var oben = ob.wert, ca = ob.ca ? 'ca. ' : '';
    var t = '<span class="dk-miete-k">Was an Miete möglich ist, je m² netto kalt</span>'
      + '<b class="dk-miete-z">' + (Math.abs(oben - vg.qm) < 0.005 ? dez(vg.qm, 2) + ' €' : ca + dez(vg.qm, 2) + ' bis ' + dez(oben, 2) + ' €') + '</b>';   /* quercheck-1 · Mietspiegel mit Einzelwert (M8): oben = Mittel, nicht „9,29 bis 9,29 €“ */
    var satz;
    if (mitW) {
      var ist = nkm / wfl, ziel = Math.min(oben, ist * (1 + kpct / 100));
      satz = ziel > ist + 0.05
        ? 'Deine ' + dez(ist, 2) + ' € lassen sich in 3 Jahren auf bis ' + ca + dez(ziel, 2) + ' € anheben, wenn Ausstattung, Lage und Zustand das tragen.'
        : 'Deine ' + dez(ist, 2) + ' € liegen schon am oberen Rand, im Bestand ist kaum mehr drin.';
    } else {
      satz = 'Der obere Wert gilt, wenn Ausstattung, Lage und Zustand ihn tragen.';
    }
    return t + '<span class="dk-miete-s">' + satz + ' Orientierung, keine Rechtsberatung.</span>';
  }

  /* ── Drehen ─────────────────────────────────────────────────────────── */
  /* landing-dealcheck-9 · Karte so hoch wie die sichtbare Seite (wächst mit den nachgeladenen Kacheln mit) */
  function hoehe() { var s = karte.classList.contains('gedreht') ? hinten : vorn; if (s && s.offsetHeight) karte.style.height = s.offsetHeight + 'px'; }
  if ('ResizeObserver' in window) { var ro = new ResizeObserver(hoehe); ro.observe(vorn); ro.observe(hinten); }
  window.addEventListener('resize', hoehe);
  function seite(hintenAn) {
    karte.classList.toggle('gedreht', hintenAn);
    hoehe();
    hinten.setAttribute('aria-hidden', hintenAn ? 'false' : 'true');
    vorn.setAttribute('aria-hidden', hintenAn ? 'true' : 'false');
    if ('inert' in hinten) { hinten.inert = !hintenAn; vorn.inert = hintenAn; }
  }
  /* landing-reiter-2 · PLZ Pflicht (Karte mit .dk-d3), wie im Haus-Check: Feld markieren und anspringen */
  function plzFehlt() {
    if (!PLZ_PFLICHT || /^\d{5}$/.test(String(F.plz.value || ''))) return false;
    var pf = F.plz.closest('.dk-f');
    if (pf) { pf.classList.add('dk-fehlt'); setTimeout(function () { pf.classList.remove('dk-fehlt'); }, 2400); }
    F.plz.focus();
    return true;
  }
  function pruefen() {
    if (plzFehlt()) return;
    var r = rechnen();
    if (!r) {
      var leer = !(zahl(F.kp) > 0) ? F.kp : !(zahl(F.nkm) > 0) ? F.nkm : (!zinsen && !isFinite(zinsJetzt()) ? F.zins : (!isFinite(tilgJetzt()) ? F.tilg : null));
      if (leer) leer.focus();
      return;
    }
    gelaufen = true;   /* einzelcheck-5 · erst jetzt dürfen die Werte weiter */
    seite(true);
    zeigen(r);
    lage(String(F.plz.value || '').replace(/\D/g, '').slice(0, 5));
    /* Fokus nur bei Tastaturbedienung mitnehmen — nach einem Klick stand sonst ein Rahmen um „Eingaben ändern" */
    if (perTaste) setTimeout(function () { var z = $('dkZur'); if (z && hinten.getAttribute('aria-hidden') === 'false') z.focus({ preventScroll: true }); }, ruhig ? 0 : 500);
  }
  var perTaste = false;
  document.addEventListener('keydown', function () { perTaste = true; }, true);
  document.addEventListener('pointerdown', function () { perTaste = false; }, true);
  vorn.addEventListener('submit', function (e) { e.preventDefault(); pruefen(); });
  $('dkZur').addEventListener('click', function () {
    lauf++;
    seite(false);
    if (perTaste) setTimeout(function () { F.kp.focus({ preventScroll: true }); }, ruhig ? 0 : 500);
  });
  F.plz.addEventListener('input', function () {
    F.plz.value = String(F.plz.value).replace(/\D/g, '').slice(0, 5);
    /* landing-reiter-2 · neue PLZ: die Ortswahl der alten gilt nicht mehr */
    if (F.ort && F.ort.getAttribute('data-plz') !== F.plz.value) { F.ort.innerHTML = ''; F.ort.removeAttribute('data-plz'); if ($('dcOrtF')) $('dcOrtF').hidden = true; }
  });
  F.bj.addEventListener('input', function () { F.bj.value = String(F.bj.value).replace(/\D/g, '').slice(0, 4); });
  seite(false);

  /* ── landing-faecher-2 · zweiter Weg: Bericht kaufen über den Einzel-Check ── */
  function wegZeigen() {
    var ec = window.DpEinzelCheck, w = $('dkWege');
    if (!w || !ec || typeof ec.auf !== 'function' || !(ec.preis > 0)) return;
    setze('dkPreis', dez(ec.preis, 2) + ' €');
    w.hidden = false;
    setze('dkLosH', 'Kostenlos und ohne Anmeldung.');
    /* Der Ablauf auf einen Blick, in der Textspalte neben der Karte (nur Startseite und Rechner-Seiten mit .dk-text) */
    var tx = box.querySelector('.dk-text');
    if (tx && !tx.querySelector('.dk-ablauf')) {
      var ol = document.createElement('ol'); ol.className = 'dk-ablauf';
      /* gleichzug-1201 · auf haus-check.html ist der Bericht der Haus-Check (eigener Preis aus /public/hauscheck/preis), nicht der Einzel-Check für 3,99 € */
      var hausSeite = /haus-check/.test(location.pathname);
      /* einzelcheck-2 (Marcel 24.11.2026): die beiden Wege sind direkt anklickbar und waehlen die Stufe */
      ol.innerHTML = '<li class="dk-wahl" data-weg="frei" role="button" tabindex="0"><b>Kostenlos prüfen.</b> Zahlen eintragen, Deal prüfen, das Ergebnis steht sofort da.</li>'
        + (hausSeite
          ? '<li class="dk-wahl" data-weg="hausbericht" role="button" tabindex="0"><b>Oder mit Bericht.</b> Im Reiter Bericht den Haus-Check für <span data-hc-preis>9,99 €</span> kaufen und den fertigen Bericht als PDF holen.</li>'
          : '<li class="dk-wahl" data-weg="bericht" role="button" tabindex="0"><b>Oder genauer mit Unterlagen.</b> Exposé und Co. hochladen und den kompletten Bericht für ' + dez(ec.preis, 2) + ' € holen, mit Bewertung und Marktbericht als PDF.</li>');
      tx.appendChild(ol);
      if (hausSeite) {
        var h = location.hostname, hapi = (/^app./.test(h) || h === 'localhost' ? location.origin : (/staging/.test(h) ? 'https://app.staging.dealpilot.immo' : 'https://app.dealpilot.immo')) + '/api/v1/public/hauscheck/preis';
        fetch(hapi).then(function (r) { return r.ok ? r.json() : null; }).then(function (pr) {
          var hb = ol.querySelector('[data-weg="hausbericht"]'); if (!hb) return;
          if (pr && pr.amount_cents) { var sp = hb.querySelector('[data-hc-preis]'); if (sp) sp.textContent = dez(pr.amount_cents / 100, 2) + ' €'; }
          else hb.parentNode.removeChild(hb);   /* Verkauf aus: kein Kaufweg anbieten */
        }).catch(function () {});
      }
      var wahl = function (li) {
        if (!li) return;
        [].forEach.call(ol.querySelectorAll('.dk-wahl'), function (x) { x.classList.toggle('an', x === li); });
        if (li.getAttribute('data-weg') === 'bericht') { if ($('dkBericht')) $('dkBericht').click(); return; }
        if (li.getAttribute('data-weg') === 'hausbericht') { var tb = [].filter.call(document.querySelectorAll('.rt-tab'), function (b) { return /Bericht/.test(b.textContent); })[0]; if (tb) { tb.click(); try { tb.scrollIntoView({ behavior: ruhig ? 'auto' : 'smooth', block: 'center' }); } catch (e) {} } return; }
        try { box.scrollIntoView({ behavior: ruhig ? 'auto' : 'smooth', block: 'center' }); } catch (e) {}
        setTimeout(function () { try { F.kp.focus({ preventScroll: true }); } catch (e) {} }, ruhig ? 0 : 450);
      };
      ol.addEventListener('click', function (e) { wahl(e.target.closest('.dk-wahl')); });
      ol.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { var li = e.target.closest('.dk-wahl'); if (li) { e.preventDefault(); wahl(li); } } });
    }
    hoehe();
  }
  if ($('dkBericht')) $('dkBericht').addEventListener('click', function () {
    var ec = window.DpEinzelCheck; if (!ec || typeof ec.auf !== 'function') return;
    /* die Eingaben gelten auch für den Einzel-Check (er liest Zins und Tilgung aus DpDealCheck.letztes()) */
    if (gelaufen) { var r = rechnen(); if (r) letztes = r; }   /* einzelcheck-5 · ohne Deal-Check-Lauf keine Übernahme */
    ec.auf();
  });
  wegZeigen();
  document.addEventListener('dp:einzelcheck-bereit', wegZeigen);

  /* ── landing-faecher-2 · Pakete nach dem ersten Ergebnis, Kopie der Karten aus #pricing ── */
  var paketeDa = false;
  function pakete() {
    if (paketeDa) return;
    var quelle = document.querySelector('#pricing #boxEinzel .tkg') || document.querySelector('#pricing .tkg');
    var ziel = box.querySelector('.wrap');
    if (!quelle || !ziel) return;
    paketeDa = true;
    /* landing-handy-1 · Marcel 22.11.2026 (IMG_2053): die Karten standen doppelt, direkt darueber in #pricing.
       Statt der Kopie ein kurzer Absprung zu den Paketen. */
    var d = document.createElement('div'); d.className = 'dk-pakete dk-pakete-kurz'; d.id = 'dkPakete';
    d.innerHTML = '<div class="dk-pakete-k"><span class="dk-pakete-eye">Weiter in DealPilot</span>'
      + '<p>Mit einem Paket legst du das Objekt an und rechnest Steuer, Finanzierung und Wert im Detail. Vier Pakete, ab 0 €.</p>'
      + '<p class="dk-pakete-l"><a href="#pricing">Pakete ansehen ↑</a> · <a href="preise.html">Alle Leistungen →</a></p></div>';
    ziel.appendChild(d);
  }
  document.addEventListener('dp:dealcheck-ergebnis', pakete);

  /* Einmal kurz anwackeln, wenn die Karte ins Bild kommt — zeigt, dass sie sich dreht */
  if (!ruhig && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.disconnect();
        setTimeout(function () { if (!karte.classList.contains('gedreht')) { karte.classList.add('wink'); setTimeout(function () { karte.classList.remove('wink'); }, 1300); } }, 500);
      });
    }, { threshold: 0.6 });
    io.observe(karte);
  }
})();

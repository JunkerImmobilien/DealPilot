/* ═══════════════════════════════════════════════════════════════════════
   tools/pilot-tabelle.mjs — pilot-eins-1 · Zuordnungen und Prüffragen des EINEN Piloten

   Marcel 06.12.2026: „Dann können wir die Pilot-Hilfe und den Pilot, den man mit F1 ruft, kombinieren … das gesamte
   Hilfe-Modal rausnehmen und das Wissen ausschließlich darüber anzeigen, mit Absprung zum Prozess-Atlas und so.“

   Die TEXTE der Wissensbasis stehen NICHT hier, sie kommen unverändert aus ihren Quellen (help.js HELP_TOPICS,
   claude-pilot-wissen.js, tooltip-content.js). Hier steht nur, was der Pilot zusätzlich braucht:
     RUBRIK_ZUSATZ   je Hilfe-Thema: Ablauf im Prozess-Atlas (pid), Videos der Videothek (id), Ziel in der App
     FELD_GRUPPEN    Gruppen der Feld-Erklärungen (Präfix der Tooltip-ID)
     AKTIONEN        Schnellzugriffe (aus pilot-tower.js übernommen)
     TESTFRAGEN      30 typische Fragen mit erwartetem Eintrag (Hilfe, Claude, Felder, Aktionen)
   Eigene Texte hier: ohne „–“ und ohne „;“ (tools/pilot-pruefen.mjs).
   ═══════════════════════════════════════════════════════════════════════ */

/* app: wohin „In der App öffnen“ springt. tab = Reiter-Abschnitt (wie sprung.js REITER), aktion = sbActionsAction */
export const RUBRIK_ZUSATZ = {
  ablaeufe: { atlas: 'reise', videos: ['ueberblick-2-objekt-bis-investment-pdf', 'ueberblick-3-komplettbeispiel-mehrfamilienhaus'] },
  reiter: { atlas: 'boarding', videos: ['modul-03-datenaufnahme-vier-wege'], app: { tab: 's0', t: 'Reiter Objekt öffnen' } },
  quickcheck: { atlas: 'quickcheck', videos: ['ueberblick-1-quick-boarding', 'modul-36-deal-check'], app: { aktion: 'quickcheck', t: 'Quick-Check starten' } },
  kennzahlen: { atlas: 'scores', videos: ['modul-12-bewertung-und-kpis', 'modul-34-ek-rendite-und-hebel'], app: { tab: 's6', t: 'Reiter Bewertung öffnen' } },
  finanzierung: { atlas: 'deal', videos: ['modul-08-finanzierung', 'modul-38-kfw-foerderung'], app: { tab: 's3', t: 'Reiter Finanzierung öffnen' } },
  steuer_tief: { atlas: 'steuer', videos: ['modul-10a-steuer-afa-restnutzungsdauer', 'modul-15-steuer-im-bestand', 'modul-23-die-15-prozent-grenze'], app: { tab: 's3-tax', t: 'Reiter Steuer öffnen' } },
  ki: { atlas: 'scores', videos: ['modul-11-pilot-analyse'], app: { tab: 's5', t: 'Reiter Pilot-Analyse öffnen' } },
  marktbericht: { atlas: 'marktbericht', videos: ['modul-39-marktbericht'], app: { aktion: 'marktbericht', t: 'Marktbericht abrufen' } },
  marktbewertung_felder: { atlas: 'marktbericht', videos: ['modul-30-marktbewertung-im-reiter-objekt'], app: { tab: 's0', t: 'Reiter Objekt öffnen' } },
  bestand: { atlas: 'deal', videos: ['modul-14-ankauf-in-den-bestand', 'modul-31-objekt-cockpit'] },
  zielbild: { atlas: 'zielbild', videos: ['modul-26-mieterhoehung-und-zielbild'] },
  cockpit: { videos: ['modul-21-portfolio-cockpit-und-pilot'], app: { aktion: 'cockpit', t: 'Portfolio-Cockpit öffnen' } },
  charts: {},
  pdf: { videos: ['modul-19-das-bank-pdf', 'modul-20-bankexport-portfolio'], app: { aktion: 'bankexport', t: 'Bankexport öffnen' } },
  import: { atlas: 'dokumente', videos: ['modul-28-unterlagen-einlesen', 'modul-33-belege-und-dokumentenablage'] },
  einstellungen: { app: { aktion: 'settings', t: 'Einstellungen öffnen' } },
  claude: { atlas: 'claude' },
  faq: {},
  glossar: {}
};

/* Feld-Erklärungen (tooltip-content.js) als eigene Rubrik, gruppiert nach dem Präfix der ID */
export const FELD_GRUPPEN = {
  tab1: 'Objekt', tab2: 'Investition', tab3: 'Miete', pa: 'Soll und Ist', tab4: 'Steuer', tab5: 'Finanzierung',
  rnd: 'Modernisierung und Restnutzungsdauer', tab6: 'Bewirtschaftung', tab7: 'Pilot-Analyse', tab8: 'Kennzahlen und Scores',
  profil: 'Investment-Profil'
};

/* Schnellzugriffe, aus pilot-tower.js AKTIONEN übernommen (dieselben Ziele) */
export const AKTIONEN = [
  { id: 'a-quickcheck', t: 'Quick-Check starten', b: 'Ein Objekt in einer Minute einordnen: Adresse, Preis, Miete, Ampel, Score und Verhandlungs-Empfehlung.', ziel: { aktion: 'quickcheck' }, w: 'schnell pruefen inserat bewerten' },
  { id: 'a-neu', t: 'Neues Objekt anlegen', b: 'Startet die Datenaufnahme für ein neues Objekt.', ziel: { aktion: 'new' }, w: 'anlegen hinzufuegen objekt neu' },
  { id: 'a-marktbericht', t: 'Marktbericht abrufen', b: 'Marktpreisindikation (Stufe 1 und 2) oder Wertermittlung nach ImmoWertV (Stufe 3) für das geöffnete Objekt.', ziel: { aktion: 'marktbericht' }, w: 'marktwert verkehrswert bewertung gutachten' },
  { id: 'a-cockpit', t: 'Portfolio-Cockpit öffnen', b: 'Alle Objekte zusammen: Cashflow, Vermögen, Kennzahlen.', ziel: { aktion: 'cockpit' }, w: 'portfolio uebersicht bestand alle' },
  { id: 'a-bankexport', t: 'Bankexport', b: 'Die Unterlagen für die Finanzierungsanfrage zusammenstellen.', ziel: { aktion: 'bankexport' }, w: 'bank finanzierung pdf kredit' },
  { id: 'a-einstellungen', t: 'Einstellungen', b: 'Investment-Profil, Standardwerte, Bewirtschaftung je Objektart, Score-Gewichte, Darstellung.', ziel: { aktion: 'settings' }, w: 'profil standardwerte einstellen' },
  { id: 'a-atlas', t: 'Prozess-Atlas öffnen', b: 'Alle Abläufe als Netzplan, vom Quick-Check bis zum Steuerjahr.', ziel: { atlas: '' }, w: 'ablauf prozess netzplan schritt atlas' },
  { id: 'a-tour', t: 'App-Tour starten', b: 'Schritt für Schritt durch alle Reiter.', ziel: { fn: 'helpStartTour' }, w: 'tour einfuehrung rundgang' },
  { id: 'a-handbuch', t: 'Handbuch öffnen', b: 'Zwölf Abläufe Schritt für Schritt und jedes Feld mit Bild, Beispiel, Herkunft und Wirkung, auch als PDF.', ziel: { url: 'handbuch.html' }, w: 'handbuch anleitung schritt fuer schritt' },
  { id: 'a-videothek', t: 'Videothek öffnen', b: 'Alle Lernvideos mit Kapiteln.', ziel: { video: '' }, w: 'video videos lernen anschauen' }
];

/* 30 typische Fragen. erwartet = Eintrags-IDs (h-<thema>-<abschnitt>, c-<claude-id>, f-<tooltip-id>, a-<aktion>),
   von denen eine als ERSTER Treffer kommen muss. Zahlen hinter h-… sind der Abschnitt im Thema, ab 0. */
export const TESTFRAGEN = [
  { q: 'Was ist DealPilot?', erwartet: ['h-ablaeufe-0'] },
  { q: 'Wie rufe ich den Piloten?', erwartet: ['h-faq-0'] },
  { q: 'Was ist der DSCR?', erwartet: ['@DSCR'] },
  { q: 'Was bedeutet LTV?', erwartet: ['@LTV'] },
  { q: 'Wie lege ich einen Steuerzeitraum an?', erwartet: ['@Steuerzeitraum'] },
  { q: 'Was ist die 15-Prozent-Grenze?', erwartet: ['@15'] },
  { q: 'Wie funktioniert der Quick-Check?', erwartet: ['@Quick-Check'] },
  { q: 'Was zeigt das Portfolio-Cockpit?', erwartet: ['@Cockpit'] },
  { q: 'Wie exportiere ich ein PDF?', erwartet: ['@PDF'] },
  { q: 'Was ist das Zielbild?', erwartet: ['@Zielbild'] },
  { q: 'Wie lese ich Unterlagen ein?', erwartet: ['@Unterlagen', '@Import', '@Belege'] },
  { q: 'Wo sehe ich mein Kontingent?', erwartet: ['@Kontingent'] },
  { q: 'Was ist der Liegenschaftszins?', erwartet: ['@Liegenschaftszins'] },
  { q: 'Was ist die Restnutzungsdauer?', erwartet: ['@Restnutzungsdauer'] },
  { q: 'Grenzsteuersatz', erwartet: ['f-tab4.grenzsteuersatz', '@Grenzsteuersatz'] },
  { q: 'Maklerprovision', erwartet: ['@Maklerprovision'] },
  { q: 'Was ist die Cashflow-Rendite?', erwartet: ['@Cashflow-Rendite'] },
  { q: 'Prozess-Atlas', erwartet: ['a-atlas', 'h-ablaeufe-6'] },
  { q: 'App-Tour starten', erwartet: ['a-tour'] },
  { q: 'Wie verbinde ich Claude?', erwartet: ['h-claude-1', 'c-verbinden_wie'] },
  { q: 'Kann Claude meine Objekte sehen?', erwartet: ['c-objekte'] },
  { q: 'Kostet Claude etwas?', erwartet: ['c-kosten', 'h-claude-5'] },
  { q: 'Kann Claude Objekte löschen?', erwartet: ['c-loeschen'] },
  { q: 'Sieht Claude meine Mieter?', erwartet: ['c-mieter'] },
  { q: 'Kann ich Claude ein Exposé hochladen?', erwartet: ['c-expose'] },
  { q: 'Wie trenne ich die Verbindung zu Claude?', erwartet: ['h-claude-6', 'c-trennen'] },
  { q: 'Was ist der DealScore?', erwartet: ['@DealScore', '@DealPilot Score'] },
  { q: 'Erbbaurecht', erwartet: ['@Erbbaurecht'] },
  { q: 'Was ist das Hausgeld?', erwartet: ['@Hausgeld'] },
  { q: 'Wo stelle ich die Score-Gewichte ein?', erwartet: ['@Gewicht'] }
];
/* fremde Fragen: dürfen nichts finden (dann bietet der Pilot Co-Pilot und Support-Ticket an) */
export const TESTFRAGEN_LEER = ['Wie wird das Wetter morgen?', 'Kannst du mir ein Rezept für Pfannkuchen geben?'];

'use strict';
/* v6590 · gewerke-tipps-1 · Beschreibung der Gebäudestandards — EINE Quelle
   ─────────────────────────────────────────────────────────────────────────
   Marcel 08.12.2026: „wenn man die Tipps anhat und mit der Maus über Gewerke und
   Ausstattung über Standardstufen fährt, eine Beschreibung bekommt, was die
   unterschiedlichen Stufen sind.“

   Wortlaut: ImmoWertV 2021, Anlage 4, Abschnitt III Nr. 1 (Beschreibung der
   Gebäudestandards für freistehende Ein- und Zweifamilienhäuser, Doppelhäuser
   und Reihenhäuser) — inhaltsgleich mit SW-RL 2012 Anlage 2. Abgeglichen am
   08.12.2026 gegen den Verordnungstext (buzer.de, Anlage 4 ImmoWertV), Zeile für
   Zeile; Zeilenumbruch-Trennstriche der Vorlage zusammengezogen. Vor dem Abgleich
   stand der Text an KEINER Stelle im Code (grep „Faserzementplatten“, „Holzfachwerk“).

   Die Schlüssel der Gewerke sind die des Rechenkerns (nhk2010.js gewerke_gewicht,
   anlage2.js WAEGUNGSANTEILE_EFH), die Felder die des Formulars (ausst_*).
   Für Mehrfamilienhäuser beschreibt Anlage 4 Abschnitt III Nr. 2 nur die Stufen
   3 bis 5 und ohne Wägungsanteile — seit v6720 stehen sie unten als g.mfh (Index 0 = Stufe 3).
   Prüfer: tools/gewerke-tipps-pruefen.mjs */
(function (wurzel) {
  var G = [
    { key: 'aussenwaende', feld: 'ausst_aussenwaende', name: 'Außenwände', anteil: 23, stufen: [
      'Holzfachwerk, Ziegelmauerwerk; Fugenglattstrich, Putz, Verkleidung mit Faserzementplatten, Bitumen-Schindeln oder einfachen Kunststoffplatten; kein oder deutlich nicht zeitgemäßer Wärmeschutz (vor ca. 1980)',
      'ein-/zweischaliges Mauerwerk, z. B. Gitterziegel oder Hohlblocksteine; verputzt und gestrichen oder Holzverkleidung; nicht zeitgemäßer Wärmeschutz (vor ca. 1995)',
      'ein-/zweischaliges Mauerwerk, z. B. aus Leichtziegeln, Kalksandsteinen, Gasbetonsteinen; Edelputz; Wärmedämmverbundsystem oder Wärmedämmputz (nach ca. 1995)',
      'Verblendmauerwerk, zweischalig, hinterlüftet, Vorhangfassade (z. B. Naturschiefer); Wärmedämmung (nach ca. 2005)',
      'aufwendig gestaltete Fassaden mit konstruktiver Gliederung (Säulenstellungen, Erker etc.), Sichtbeton-Fertigteile, Natursteinfassade, Elemente aus Kupfer-/Eloxalblech, mehrgeschossige Glasfassaden; Dämmung im Passivhausstandard'] },
    { key: 'dach', feld: 'ausst_dach', name: 'Dach', anteil: 15, stufen: [
      'Dachpappe, Faserzementplatten/Wellplatten; keine bis geringe Dachdämmung',
      'einfache Betondachsteine oder Tondachziegel, Bitumenschindeln; nicht zeitgemäße Dachdämmung (vor ca. 1995)',
      'Faserzement-Schindeln, beschichtete Betondachsteine und Tondachziegel, Folienabdichtung; Rinnen und Fallrohre aus Zinkblech; Dachdämmung (nach ca. 1995)',
      'glasierte Tondachziegel, Flachdachausbildung tlw. als Dachterrassen; Konstruktion in Brettschichtholz, schweres Massivflachdach; besondere Dachformen, z. B. Mansarden-, Walmdach; Aufsparrendämmung, überdurchschnittliche Dämmung (nach ca. 2005)',
      'hochwertige Eindeckung z. B. aus Schiefer oder Kupfer, Dachbegrünung, befahrbares Flachdach; aufwendig gegliederte Dachlandschaft, sichtbare Bogendachkonstruktionen; Rinnen und Fallrohre aus Kupfer; Dämmung im Passivhausstandard'] },
    { key: 'fenster_tueren', feld: 'ausst_fenster', name: 'Fenster und Außentüren', anteil: 11, stufen: [
      'Einfachverglasung; einfache Holztüren',
      'Zweifachverglasung (vor ca. 1995); Haustür mit nicht zeitgemäßem Wärmeschutz (vor ca. 1995)',
      'Zweifachverglasung (nach ca. 1995), Rollläden (manuell); Haustür mit zeitgemäßem Wärmeschutz (nach ca. 1995)',
      'Dreifachverglasung, Sonnenschutzglas, aufwendigere Rahmen, Rollläden (elektr.); höherwertige Türanlage z. B. mit Seitenteil, besonderer Einbruchschutz',
      'große, feststehende Fensterflächen, Spezialverglasung (Schall- und Sonnenschutz); Außentüren in hochwertigen Materialien'] },
    { key: 'innenwaende', feld: 'ausst_innenwaende', name: 'Innenwände und -türen', anteil: 11, stufen: [
      'Fachwerkwände, einfache Putze/Lehmputze, einfache Kalkanstriche; Füllungstüren, gestrichen, mit einfachen Beschlägen ohne Dichtungen',
      'massive tragende Innenwände, nicht tragende Wände in Leichtbauweise (z. B. Holzständerwände mit Gipskarton), Gipsdielen; leichte Türen, Stahlzargen',
      'nicht tragende Innenwände in massiver Ausführung bzw. mit Dämmmaterial gefüllte Ständerkonstruktionen; schwere Türen, Holzzargen',
      'Sichtmauerwerk, Wandvertäfelungen (Holzpaneele); Massivholztüren, Schiebetürelemente, Glastüren, strukturierte Türblätter',
      'gestaltete Wandabläufe (z. B. Pfeilervorlagen, abgesetzte oder geschwungene Wandpartien); Vertäfelungen (Edelholz, Metall), Akustikputz, Brandschutzverkleidung; raumhohe aufwendige Türelemente'] },
    { key: 'decken_treppen', feld: 'ausst_decken', name: 'Deckenkonstruktion und Treppen', anteil: 11, stufen: [
      'Holzbalkendecken ohne Füllung, Spalierputz; Weichholztreppen in einfacher Art und Ausführung; kein Trittschallschutz',
      'Holzbalkendecken mit Füllung, Kappendecken; Stahl- oder Hartholztreppen in einfacher Art und Ausführung',
      'Beton- und Holzbalkendecken mit Tritt- und Luftschallschutz (z. B. schwimmender Estrich); geradläufige Treppen aus Stahlbeton oder Stahl, Harfentreppe, Trittschallschutz',
      'Decken mit größerer Spannweite, Deckenverkleidung (Holzpaneele/Kassetten); gewendelte Treppen aus Stahlbeton oder Stahl, Hartholztreppenanlage in besserer Art und Ausführung',
      'Decken mit großen Spannweiten, gegliedert, Deckenvertäfelungen (Edelholz, Metall); breite Stahlbeton-, Metall- oder Hartholztreppenanlage mit hochwertigem Geländer'] },
    { key: 'fussboeden', feld: 'ausst_fussboeden', name: 'Fußböden', anteil: 5, stufen: [
      'ohne Belag',
      'Linoleum-, Teppich-, Laminat- und PVC-Böden einfacher Art und Ausführung',
      'Linoleum-, Teppich-, Laminat- und PVC-Böden besserer Art und Ausführung, Fliesen, Kunststeinplatten',
      'Natursteinplatten, Fertigparkett, hochwertige Fliesen, Terrazzobelag, hochwertige Massivholzböden auf gedämmter Unterkonstruktion',
      'hochwertiges Parkett, hochwertige Natursteinplatten, hochwertige Edelholzböden auf gedämmter Unterkonstruktion'] },
    { key: 'sanitaer', feld: 'ausst_sanitaer', name: 'Sanitäreinrichtungen', anteil: 9, stufen: [
      'einfaches Bad mit Stand-WC; Installation auf Putz; Ölfarbenanstrich, einfache PVC-Bodenbeläge',
      '1 Bad mit WC, Dusche oder Badewanne; einfache Wand- und Bodenfliesen, teilweise gefliest',
      '1 Bad mit WC, Dusche und Badewanne, Gäste-WC; Wand- und Bodenfliesen, raumhoch gefliest',
      '1 bis 2 Bäder mit tlw. zwei Waschbecken, tlw. Bidet/Urinal, Gäste-WC, bodengleiche Dusche; Wand- und Bodenfliesen; jeweils in gehobener Qualität',
      'mehrere großzügige, hochwertige Bäder, Gäste-WC; hochwertige Wand- und Bodenplatten (oberflächenstrukturiert, Einzel- und Flächendekors)'] },
    { key: 'heizung', feld: 'ausst_heizung', name: 'Heizung', anteil: 9, stufen: [
      'Einzelöfen, Schwerkraftheizung',
      'Fern- oder Zentralheizung, einfache Warmluftheizung, einzelne Gasaußenwandthermen, Nachtstromspeicher-, Fußbodenheizung (vor ca. 1995)',
      'elektronisch gesteuerte Fern- oder Zentralheizung, Niedertemperatur- oder Brennwertkessel',
      'Fußbodenheizung, Solarkollektoren für Warmwassererzeugung, zusätzlicher Kaminanschluss',
      'Solarkollektoren für Warmwassererzeugung und Heizung, Blockheizkraftwerk, Wärmepumpe, Hybrid-Systeme; aufwendige zusätzliche Kaminanlage'] },
    { key: 'sonstige_technik', feld: 'ausst_technik', name: 'Sonstige technische Ausstattung', anteil: 6, stufen: [
      'sehr wenige Steckdosen, Schalter und Sicherungen, kein Fehlerstromschutzschalter (FI-Schalter), Leitungen teilweise auf Putz',
      'wenige Steckdosen, Schalter und Sicherungen',
      'zeitgemäße Anzahl an Steckdosen und Lichtauslässen, Zählerschrank (ab ca. 1985) mit Unterverteilung und Kippsicherungen',
      'zahlreiche Steckdosen und Lichtauslässe, hochwertige Abdeckungen, dezentrale Lüftung mit Wärmetauscher, mehrere LAN- und Fernsehanschlüsse',
      'Video- und zentrale Alarmanlage, zentrale Lüftung mit Wärmetauscher, Klimaanlage, Bussystem'] }
  ];
  /* gewerke-praxis-1 (v6720) · Marcel 08.12.2026 (Frage 4): eigene Texte für Mehrfamilienhäuser.
     Wortlaut Anlage 4 ImmoWertV Abschnitt III Nr. 2 („Mehrfamilienhäuser, Wohnhäuser mit Mischnutzung“,
     = SW-RL 2012 Anlage 2 Tabelle 2), abgeglichen am 08.12.2026 gegen gesetze-im-internet.de. Nur Stufe 3
     bis 5 (NHK 2010 Gebäudeart 4.1 bis 4.3 führt nur diese Kennwerte), ohne Wägungsanteile. Index 0 = Stufe 3.
     Gewerk Decken heißt dort „Deckenkonstruktion“ (ohne Treppen). */
  var MFH = {
    aussenwaende: [
      'ein-/zweischaliges Mauerwerk, z. B. aus Leichtziegeln, Kalksandsteinen, Gasbetonsteinen; Edelputz; Wärmedämmverbundsystem oder Wärmedämmputz (nach ca. 1995)',
      'Verblendmauerwerk, zweischalig, hinterlüftet, Vorhangfassade (z. B. Naturschiefer); Wärmedämmung (nach ca. 2005)',
      'aufwendig gestaltete Fassaden mit konstruktiver Gliederung (Säulenstellungen, Erker etc.), Sichtbeton-Fertigteile, Natursteinfassade, Elemente aus Kupfer-/Eloxalblech, mehrgeschossige Glasfassaden; hochwertigste Dämmung'],
    dach: [
      'Faserzement-Schindeln, beschichtete Betondachsteine und Tondachziegel, Folienabdichtung; Dachdämmung (nach ca. 1995)',
      'glasierte Tondachziegel; Flachdachausbildung tlw. als Dachterrasse; Konstruktion in Brettschichtholz, schweres Massivflachdach; besondere Dachform, z. B. Mansarden-, Walmdach; Aufsparrendämmung, überdurchschnittliche Dämmung (nach ca. 2005)',
      'hochwertige Eindeckung z. B. aus Schiefer oder Kupfer, Dachbegrünung, befahrbares Flachdach; stark überdurchschnittliche Dämmung'],
    fenster_tueren: [
      'Zweifachverglasung (nach ca. 1995), Rollläden (manuell); Haustür mit zeitgemäßem Wärmeschutz (nach ca. 1995)',
      'Dreifachverglasung, Sonnenschutzglas, aufwendigere Rahmen, Rollläden (elektr.); höherwertige Türanlagen z. B. mit Seitenteil, besonderer Einbruchschutz',
      'große, feststehende Fensterflächen, Spezialverglasung (Schall- und Sonnenschutz); Außentüren in hochwertigen Materialien'],
    innenwaende: [
      'nicht tragende Innenwände in massiver Ausführung bzw. mit Dämmmaterial gefüllte Ständerkonstruktionen; schwere Türen',
      'Sichtmauerwerk; Massivholztüren, Schiebetürelemente, Glastüren, strukturierte Türblätter',
      'gestaltete Wandabläufe (z. B. Pfeilervorlagen, abgesetzte oder geschwungene Wandpartien); Brandschutzverkleidung; raumhohe aufwendige Türelemente'],
    decken_treppen: [
      'Betondecken mit Tritt- und Luftschallschutz (z. B. schwimmender Estrich); einfacher Putz',
      'zusätzlich Deckenverkleidung',
      'Deckenvertäfelungen (Edelholz, Metall)'],
    fussboeden: [
      'Linoleum-, Teppich-, Laminat- und PVC-Böden besserer Art und Ausführung, Fliesen, Kunststeinplatten',
      'Natursteinplatten, Fertigparkett, hochwertige Fliesen, Terrazzobelag, hochwertige Massivholzböden auf gedämmter Unterkonstruktion',
      'hochwertiges Parkett, hochwertige Natursteinplatten, hochwertige Edelholzböden auf gedämmter Unterkonstruktion'],
    sanitaer: [
      '1 Bad mit WC je Wohneinheit; Dusche und Badewanne; Wand- und Bodenfliesen, raumhoch gefliest',
      '1 bis 2 Bäder je Wohneinheit mit tlw. zwei Waschbecken, tlw. Bidet/Urinal, Gäste-WC, bodengleiche Dusche; Wand- und Bodenfliesen jeweils in gehobener Qualität',
      '2 und mehr Bäder je Wohneinheit; hochwertige Wand- und Bodenplatten (oberflächenstrukturiert, Einzel- und Flächendekors)'],
    heizung: [
      'elektronisch gesteuerte Fern- oder Zentralheizung, Niedertemperatur- oder Brennwertkessel',
      'Fußbodenheizung, Solarkollektoren für Warmwassererzeugung',
      'Solarkollektoren für Warmwassererzeugung und Heizung, Blockheizkraftwerk, Wärmepumpe, Hybrid-Systeme'],
    sonstige_technik: [
      'zeitgemäße Anzahl an Steckdosen und Lichtauslässen; Zählerschrank (ab ca. 1985) mit Unterverteilung und Kippsicherungen',
      'zahlreiche Steckdosen und Lichtauslässe, hochwertige Abdeckungen, dezentrale Lüftung mit Wärmetauscher, mehrere LAN- und Fernsehanschlüsse, Personenaufzugsanlagen',
      'Video- und zentrale Alarmanlage, zentrale Lüftung mit Wärmetauscher, Klimaanlage; Bussystem; aufwendige Personenaufzugsanlagen']
  };
  G.forEach(function (g) { g.mfh = MFH[g.key] || null; });
  var D = {
    VERSION: 'v6720',
    quelle: 'Anlage 4 ImmoWertV, Abschnitt III Nr. 1 (= SW-RL 2012 Anlage 2): Beschreibung der Gebäudestandards für freistehende Ein- und Zweifamilienhäuser, Doppelhäuser und Reihenhäuser',
    quelleMfh: 'Anlage 4 ImmoWertV, Abschnitt III Nr. 2 (= SW-RL 2012 Anlage 2 Tabelle 2): Beschreibung der Gebäudestandards für Mehrfamilienhäuser, Wohnhäuser mit Mischnutzung',
    /* Warum nur 3 bis 5: ImmoWertA zu Anlage 4, IV.(III).3 = SW-RL 2012 Nr. 4.1.1.2 Abs. 2 */
    hinweisMfh: 'Für Mehrfamilienhäuser kennen die NHK 2010 nur die Stufen 3 bis 5 und keine Wägungsanteile. Nicht mehr zeitgemäße Merkmale werden nicht über Stufe 1 oder 2, sondern über einen sachverständigen Abschlag berücksichtigt (ImmoWertA zu Anlage 4, IV.(III).3).',
    stufenNamen: ['Stufe 1', 'Stufe 2', 'Stufe 3', 'Stufe 4', 'Stufe 5'],
    gewerke: G,
    /* Gewerk zu einem Formularfeld (ausst_*) oder Schlüssel */
    gewerk: function (feldOderKey) {
      for (var i = 0; i < G.length; i++) if (G[i].feld === feldOderKey || G[i].key === feldOderKey) return G[i];
      return null;
    }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = D;
  if (wurzel) wurzel.DpGebaeudestandard = D;
})(typeof window !== 'undefined' ? window : null);

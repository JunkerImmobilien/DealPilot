# Feld-Erklärungen: Abdeckung je Reiter (2026-12-08, feld-erklaerungen-1 v6730)

Marcel 08.12.2026: „es müssen auch Erklärungen her für die anderen Felder, wenn man mit der Maus drüberfährt. Zum Beispiel Erbbauzins und die Felder daneben und darunter.“

**Gemessen** mit `node tools/feld-erklaerungen-pruefen.mjs --tabelle=<datei>` an `frontend/index.html` (Baum aus `tools/lib-html-baum.mjs`, nicht der Browser). Gezählt wird jedes `input`, `select` und `textarea` mit `id` (ohne hidden, Knöpfe, Datei) in den Reitern `s0`, `s1`, `s2`, `s3-tax`, `s3`, `s4`, `s5`, `s6`. Der Reiter Deal-Aktion (`s8`) baut `deal-action.js` erst im Browser, er ist hier nicht enthalten.

**vorher** heißt: die Hover-Hilfe (`js/feld-hilfe.js`) zeigte für genau dieses Feld eine Erklärung, nämlich `tip` (gepflegter Tooltip im Feldkasten, tooltip-content.js), `als-tip` (langer Text unter dem Feld, feld-tipps.js), `gewerk` (Standardstufe, gewerke-tipps.js), `title`, `label-title` oder `hint` (Hinweiszeile mit Text, nicht im Label). Nur Beschriftung, Platzhalter („Beispiel: 1.800“) oder „Pflicht für Stufe 3“ zählen nicht. Teilen sich mehrere Felder einen Feldkasten, zeigte feld-hilfe bisher für alle den Text des ersten Feldes, deshalb zählt der Kasten-Text nur beim ersten Feld. Felder außerhalb eines Feldkastens (Kacheln, Prognose-Zeilen, Haken) hatten bisher gar keine Hover-Hilfe.

**nachher** = zusätzlich die Datendatei `frontend/js/data/feld-erklaerungen.js` (eigener Text oder Verweis auf einen vorhandenen Tooltip).

Zusammen: **349 Felder, vorher 130 mit Erklärung (37 %), nachher 325 (93 %).**

| Reiter | Felder | mit Erklärung vorher | nachher |
|---|---:|---:|---:|
| Objekt (`s0`) | 116 | 48 | 116 |
| Kaufpreis & Investition (`s1`) | 43 | 9 | 43 |
| Miete (`s2`) | 52 | 29 | 52 |
| Steuer-Details (`s3-tax`) | 36 | 9 | 36 |
| Finanzierung (`s3`) | 59 | 27 | 59 |
| Bewirtschaftungskosten (`s4`) | 19 | 8 | 19 |
| Pilot-Analyse (`s5`) | 24 | 0 | 0 |
| **zusammen** | **349** | **130** | **325** |

### Objekt (`s0`)

| Feld (id) | Art | Zeile | Beschriftung | vorher | nachher |
|---|---|---:|---|---|---|
| `str` | input:text | 1159 | Straße | nein | ja (neu) |
| `hnr` | input:text | 1160 | Hausnummer | nein | ja (neu) |
| `plz` | input:text | 1161 | PLZ | nein | ja (neu) |
| `ort` | input:text | 1162 | Ort | nein | ja (neu) |
| `objart` | select | 1165 | Objektart | nein | ja (neu) |
| `nutzungsart` | select | 1167 | Nutzungsart | nein | ja (neu) |
| `vermstand` | select | 1168 | Vermietungsstand | ja (tip) | ja |
| `wfl` | input:text | 1171 | Wohnfläche (m²) | ja (tip) | ja |
| `zimmer` | input:text | 1172 | Zimmer | nein | ja (neu) |
| `baujahr` | input:text | 1174 | Baujahr | ja (tip) | ja |
| `etage` | input:text | 1175 | Etage | nein | ja (neu) |
| `etagen_ges` | input:text | 1176 | Anzahl Etagen | nein | ja (neu) |
| `vollgeschosse` | input:text | 1179 | Anzahl Etagen | ja (label-title) | ja |
| `einheiten` | input:text | 1185 | Wohneinheiten im Gebäude | nein | ja (neu) |
| `wohnungen_geb` | input:text | 1187 | Wohnungen im Gebäude | nein | ja (neu) |
| `gsfl` | input:text | 1188 | Grundstücksfläche (m²) | ja (tip) | ja |
| `mea` | input:text | 1189 | Miteigentumsanteil (%) | ja (tip) | ja |
| `ds2_zustand` | select | 1194 | Zustand der Wohnung | ja (tip) | ja |
| `standardstufe` | select | 1205 | Standardstufe (NHK 2010) | ja (tip, label-title) | ja |
| `ds2_energie` | select | 1214 | Energieklasse | ja (tip) | ja |
| `kuerzel` | input:text | 1223 | Kürzel | ja (tip) | ja |
| `exitstr` | select | 1224 | Exitstrategie | ja (tip) | ja |
| `thesis` | textarea | 1225 | Investitionsthese | ja (tip) | ja |
| `risiken` | textarea | 1226 | Bekannte Risiken | ja (tip) | ja |
| `kaufdat` | input:date | 1233 | Kaufdatum | nein | ja (neu) |
| `wirtschaftlicher_uebergang` | input:date | 1234 | Wirtschaftlicher Übergang | ja (label-title) | ja |
| `brw` | input:text | 1253 | Bodenrichtwert (€/m²) | ja (tip) | ja |
| `brw_stichtag` | input:text | 1275 | Stichtag Bodenrichtwert | nein | ja (neu) |
| `ausst` | select | 1284 | Ausstattung (Altfeld, ersetzt durch die Standardstufe) | nein | ja (neu) |
| `eq_walls` | select | 1370 | Außenwände · Art | nein | ja (neu) |
| `mod_aussenwand` | select | 1370 | Außenwände · Art | nein | ja (neu) |
| `ausst_aussenwaende` | select | 1370 | Außenwände · Art | ja (gewerk) | ja |
| `eq_roof` | select | 1371 | Dach · Art | nein | ja (neu) |
| `mod_dach` | select | 1371 | Dach · Art | nein | ja (neu) |
| `ausst_dach` | select | 1371 | Dach · Art | ja (gewerk) | ja |
| `eq_windows` | select | 1372 | Fenster / Außentüren · Art | nein | ja (neu) |
| `mod_fenster` | select | 1372 | Fenster / Außentüren · Art | nein | ja (neu) |
| `ausst_fenster` | select | 1372 | Fenster / Außentüren · Art | ja (gewerk) | ja |
| `eq_heating` | select | 1373 | Heizung · Art | nein | ja (neu) |
| `mod_heizung` | select | 1373 | Heizung · Art | nein | ja (neu) |
| `ausst_heizung` | select | 1373 | Heizung · Art | ja (gewerk) | ja |
| `eq_bath` | select | 1374 | Bad / Sanitär · Art | nein | ja (neu) |
| `mod_baeder` | select | 1374 | Bad / Sanitär · Art | nein | ja (neu) |
| `ausst_sanitaer` | select | 1374 | Bad / Sanitär · Art | ja (gewerk) | ja |
| `eq_floor` | select | 1375 | Fußböden · Art | nein | ja (neu) |
| `ausst_fussboeden` | select | 1375 | Fußböden · Art | ja (gewerk) | ja |
| `mod_innenausbau` | select | 1376 | Innenwände · modernisiert | nein | ja (neu) |
| `ausst_innenwaende` | select | 1376 | Innenwände · modernisiert | ja (gewerk) | ja |
| `ausst_decken` | select | 1377 | Decken / Treppen · Standardstufe | ja (gewerk) | ja |
| `mod_leitungen` | select | 1378 | Technik / Leitungen · modernisiert | nein | ja (neu) |
| `ausst_technik` | select | 1378 | Technik / Leitungen · modernisiert | ja (gewerk) | ja |
| `mod_grundriss` | select | 1379 | Grundriss (Anlage 2) · modernisiert | nein | ja (neu) |
| `eq_elevator` | select | 1385 | Aufzug | ja (tip) | ja |
| `eq_guest_wc` | select | 1386 | Gäste-WC | ja (tip) | ja |
| `eq_store_room` | select | 1387 | Keller / Abstellraum | ja (tip) | ja |
| `bad_anz` | input:text | 1388 | Badezimmer | nein | ja (neu) |
| `balkon_flae` | input:text | 1389 | Balkon / Terrasse (m&sup2;) | nein | ja (neu) |
| `garagen` | input:text | 1390 | Garagenpltze | ja (tip) | ja |
| `stellpl_aussen` | input:text | 1391 | Auenstellpltze | nein | ja (neu) |
| `modernis` | input:text | 1392 | Modernisierungsjahr | nein | ja (neu) |
| `baustatus` | select | 1393 | Baustatus | nein | ja (neu) |
| `gemarkung` | input:text | 1401 | Gemarkung | nein | ja (neu) |
| `flur` | input:text | 1402 | Flur | nein | ja (neu) |
| `flurstueck` | input:text | 1403 | Flurstück | nein | ja (neu) |
| `hinterland_qm` | input:text | 1409 | Zusätzliche Fläche / Hinterland (m²) | nein | ja (neu) |
| `hinterland_eur_qm` | input:text | 1410 | Wertansatz Hinterland (€/m²) | nein | ja (neu) |
| `hinterland_rentierlich` | select | 1411 | Zusatzfläche ist rentierlich | nein | ja (neu) |
| `erbpacht` | input:checkbox | 1417 |  | ja (tip, hint) | ja |
| `erbbauzins` | input:text | 1425 | Erbbauzins (€ pro Jahr) | nein | ja (neu) |
| `erb_restlz` | input:text | 1426 | Restlaufzeit (Jahre) | nein | ja (neu) |
| `erb_zs_ang` | input:text | 1427 | Angemessener Erbbauzinssatz (%) | nein | ja (neu) |
| `erb_entsch` | input:text | 1428 | Entschädigung bei Zeitablauf (%) | nein | ja (neu) |
| `erb_wert_ist_erb` | input:checkbox | 1429 | Marktwert/Verkehrswert ist bereits der Erbbaurechtswert (dann nicht no | nein | ja (neu) |
| `lageklasse` | select | 1461 | Lageklasse Ziel | ja (tip) | ja |
| `makrolage` | select | 1462 | Makrolage | nein | ja (neu) |
| `mikrolage` | select | 1463 | Mikrolage | nein | ja (neu) |
| `ds2_bevoelkerung` | select | 1466 | Bevölkerungsentwicklung | nein | ja (neu) |
| `ds2_nachfrage` | select | 1477 | Nachfrage Vermarktungsdauer | nein | ja (neu) |
| `ds2_wertsteigerung` | select | 1488 | Wertsteigerungs-Potenzial | ja (tip) | ja |
| `ds2_entwicklung` | select | 1499 | Entwicklungsmöglichkeiten | nein | ja (neu) |
| `svwert` | input:text | 1516 | Marktwert / Verkehrswert (Herkunft daneben wählen) | ja (tip, label-title) | ja |
| `svw_herkunft` | select | 1517 | Herkunft | ja (title, label-title) | ja |
| `bankval` | input:text | 1528 | Bankbewertung | ja (tip) | ja |
| `wert_soll` | input:text | 1529 | Wert nach Sanierung (optional · stabilisiert) | ja (label-title) | ja |
| `notizen` | textarea | 1548 | Zusätzliche Notizen | ja (tip) | ja |
| `bgf` | input:text | 1579 | Bruttogrundfläche (m²) | ja (label-title) | ja |
| `grundriss` | select | 1581 | Grundrissart | nein | ja (neu) |
| `mod_punkte` | select | 1588 | Modernisierungsgrad (Anlage 2) | ja (tip, label-title) | ja |
| `sachwertfaktor` | input:text | 1597 | Sachwertfaktor | ja (label-title) | ja |
| `uk_flaeche` | input:text | 1598 | Umrechnungskoeffizient Grundstücksgröße | ja (label-title) | ja |
| `wgfz_objekt` | input:text | 1600 | WGFZ des Objekts | ja (label-title) | ja |
| `vgf_wohnlage_wahl` | select | 1602 | Wohnlage | ja (label-title) | ja |
| `vgf_ausstattung_wahl` | select | 1603 | Ausstattungsklasse (Gutachterausschuss) | ja (label-title) | ja |
| `gemarkung_eigen` | input:text | 1605 | Gemarkung | ja (label-title) | ja |
| `stellplatz_miete_monat` | input:text | 1606 | Stellplatzmiete (€/Monat) | ja (label-title) | ja |
| `sonstige_jahr` | input:text | 1607 | Sonstige Einnahmen (€/Jahr) | nein | ja (neu) |
| `nhk_haus` | select | 1631 | Hausform | nein | ja (neu) |
| `nhk_geschosse` | select | 1637 | Geschosse und Unterkellerung | ja (tip) | ja |
| `nhk_dach` | select | 1644 | Dachausbildung | nein | ja (neu) |
| `garagen_bgf_qm` | input:text | 1659 | Garage / Carport · Bruttogrundfläche (m²) | nein | ja (neu) |
| `garagen_stufe` | select | 1660 | Garage · Standardstufe | nein | ja (neu) |
| `garagen_baujahr` | input:text | 1667 | Garage · Baujahr | nein | ja (neu) |
| `aussenanlagen_pct` | input:text | 1668 | Außenanlagen (% des Gebäudesachwerts) | nein | ja (neu) |
| `aussenanlagen` | input:text | 1669 | Außenanlagen (€) | nein | ja (neu) |
| `btl_an` | input:checkbox | 1676 |  (kein Feldkasten) | nein | ja (neu) |
| `bes_bauteile` | input:text | 1680 | Besondere Bauteile (€) | nein | ja (neu) |
| `btl_gauben` | input:text | 1681 | Dachgauben (€) | nein | ja (neu) |
| `btl_balkone` | input:text | 1682 | Balkone (€) | nein | ja (neu) |
| `btl_vordach` | input:text | 1683 | Vordächer / Eingangsvorbau (€) | nein | ja (neu) |
| `btl_terrassen` | input:text | 1684 | Terrassen (€) | nein | ja (neu) |
| `btl_sonstige` | input:text | 1685 | Weitere Bauteile (€) | nein | ja (neu) |
| `lzs_pct` | input:text | 1693 | Liegenschaftszinssatz (%) | ja (label-title) | ja |
| `brw_manuell` | input:text | 1694 | Bodenrichtwert manuell (€/m²) | nein | ja (neu) |
| `brw_anpassung_pct` | input:text | 1695 | Bodenwert-Anpassung (%) | nein | ja (neu) |
| `brw_anpassung_grund` | input:text | 1696 | Begründung der Anpassung | nein | ja (neu) |
| `wertermittlungsstichtag` | input:date | 1699 | Wertermittlungsstichtag (Vorgabe: wirtschaftlicher Übergang) | ja (label-title) | ja |

### Kaufpreis & Investition (`s1`)

| Feld (id) | Art | Zeile | Beschriftung | vorher | nachher |
|---|---|---:|---|---|---|
| `kp` | input:text | 1718 | Kaufpreis | ja (tip) | ja |
| `makler_p` | input:text | 1724 | Makler (%) | ja (tip) | ja |
| `makler_e` | input:text | 1725 | Makler (€) | nein | ja (neu) |
| `notar_p` | input:text | 1726 | Notar (%) | ja (tip) | ja |
| `notar_e` | input:text | 1727 | Notar (€) | nein | ja (neu) |
| `gba_p` | input:text | 1728 | Grundbuchamt (%) · Vorbelegung 0,5 % | ja (tip) | ja |
| `gba_e` | input:text | 1729 | Grundbuchamt (€) | nein | ja (neu) |
| `gest_p` | input:text | 1731 | Grunderwerbsteuer (%) | ja (tip) | ja |
| `gest_e` | input:text | 1732 | Grunderwerbsteuer (€) | nein | ja (neu) |
| `ji_p` | input:text | 1733 | Sonstige (%) · Bausachverständiger, Anfahrt, Gutachten | ja (tip, title) | ja |
| `ji_e` | input:text | 1734 | Sonstige (€) | nein | ja (neu) |
| `sanbedarf_toggle` | input:checkbox | 1763 |  (kein Feldkasten) | nein | ja (neu) |
| `fesh_f` | input:checkbox | 1770 |  (kein Feldkasten) | nein | ja (neu) |
| `fesh_f_cost` | input:text | 1770 | (Platzhalter) 0 (kein Feldkasten) | nein | ja (neu) |
| `fesh_e` | input:checkbox | 1771 |  (kein Feldkasten) | nein | ja (neu) |
| `fesh_e_cost` | input:text | 1771 | (Platzhalter) 0 (kein Feldkasten) | nein | ja (neu) |
| `fesh_s` | input:checkbox | 1772 |  (kein Feldkasten) | nein | ja (neu) |
| `fesh_s_cost` | input:text | 1772 | (Platzhalter) 0 (kein Feldkasten) | nein | ja (neu) |
| `fesh_h` | input:checkbox | 1773 |  (kein Feldkasten) | nein | ja (neu) |
| `fesh_h_cost` | input:text | 1773 | (Platzhalter) 0 (kein Feldkasten) | nein | ja (neu) |
| `fesh_d` | input:checkbox | 1774 |  (kein Feldkasten) | nein | ja (neu) |
| `fesh_d_cost` | input:text | 1774 | (Platzhalter) 0 (kein Feldkasten) | nein | ja (neu) |
| `fesh_b` | input:checkbox | 1775 |  (kein Feldkasten) | nein | ja (neu) |
| `fesh_b_cost` | input:text | 1775 | (Platzhalter) 0 (kein Feldkasten) | nein | ja (neu) |
| `fesh_k` | input:checkbox | 1776 |  (kein Feldkasten) | nein | ja (neu) |
| `fesh_k_cost` | input:text | 1776 | (Platzhalter) 0 (kein Feldkasten) | nein | ja (neu) |
| `fesh_o` | input:checkbox | 1777 |  (kein Feldkasten) | nein | ja (neu) |
| `fesh_o_cost` | input:text | 1777 | (Platzhalter) 0 (kein Feldkasten) | nein | ja (neu) |
| `san` | input:text | 1795 | Sanierungskosten | ja (tip, als-tip, hint) | ja |
| `san_ausgefuehrt` | input:date | 1802 | Sanierung ausgeführt am — optional | ja (als-tip, hint) | ja |
| `san_ust` | select | 1810 | Angegebener Betrag — für die 15 %-Grenze | nein | ja (neu) |
| `san_tax_active` | input:checkbox | 1820 | Sanierungskosten | nein | ja (neu) |
| `san_tax_years` | select | 1825 | Sanierungskosten | nein | ja (neu) |
| `inv_detail_toggle` | input:checkbox | 1903 |  (kein Feldkasten) | nein | ja (neu) |
| `moebl` | input:text | 1910 | Inventarkosten | ja (hint) | ja |
| `inv_tax_active` | input:checkbox | 1916 |  (kein Feldkasten) | nein | ja (neu) |
| `inv_tax_years` | select | 1921 |  (kein Feldkasten) | nein | ja (neu) |
| `inv_kueche` | input:text | 1937 | Küche | nein | ja (neu) |
| `inv_moebel` | input:text | 1941 | Möbel | nein | ja (neu) |
| `inv_geraete` | input:text | 1945 | Geräte | nein | ja (neu) |
| `inv_pv` | input:text | 1951 | PV-Anlage | nein | ja (neu) |
| `inv_stellplatz` | input:text | 1955 | Stellplatz | nein | ja (neu) |
| `inv_sonst` | input:text | 1959 | Sonstiges | nein | ja (neu) |

### Miete (`s2`)

| Feld (id) | Art | Zeile | Beschriftung | vorher | nachher |
|---|---|---:|---|---|---|
| `nkm` | input:text | 2023 | Nettokaltmiete / Monat | ja (tip) | ja |
| `ze` | input:text | 2024 | Zusätzliche Einnahmen / Monat | ja (tip, hint) | ja |
| `ze_stp_monat` | input:text | 2028 | Stellplatz / Garage | nein | ja (neu) |
| `ze_kueche_monat` | input:text | 2029 | Küche / Möblierung | nein | ja (neu) |
| `ze_werb_monat` | input:text | 2031 | Werbefläche | nein | ja (neu) |
| `ze_funk_monat` | input:text | 2032 | Antenne / Mobilfunk | nein | ja (neu) |
| `ze_sonst_monat` | input:text | 2033 | Sonstiges | nein | ja (neu) |
| `umlagef` | input:text | 2038 | Umlagefähige Kosten / Monat | ja (tip) | ja |
| `ds2_marktmiete` | input:text | 2056 | Marktmiete (€/m²) | ja (tip, hint) | ja |
| `ds2_mietausfall` | select | 2061 | Mietausfall-Risiko | ja (tip) | ja |
| `mv_art` | select | 2102 | Vertragsart | ja (tip) | ja |
| `mv_beginn` | input:date | 2104 | Mietverhältnis seit | ja (label-title) | ja |
| `mv_letzte_erhoehung` | input:date | 2106 | Letzte Erhöhung | ja (label-title) | ja |
| `mv_letzte_erhoehung_betrag` | input:text | 2109 | Letzte Erhöhung um | ja (label-title) | ja |
| `mv_naechste_anpassung` | input:date | 2115 | Nächste Staffel ab | nein | ja (neu) |
| `mv_erhoehung_wert` | input:text | 2117 | Erhöhung je Staffel | nein | ja (neu) |
| `mv_erhoehung_art` | select | 2119 | Erhöhung angegeben als | nein | ja (neu) |
| `mv_rhythmus_jahre` | input:text | 2121 | Abstand der Staffeln (Jahre) | nein | ja (neu) |
| `mv_stufen_offen` | input:text | 2123 | Offene Staffeln (freiwillig) | nein | ja (neu) |
| `mv_index_basis` | input:text | 2128 | VPI bei der letzten Anpassung (2020 = 100) | ja (label-title) | ja |
| `mv_index_aktuell` | input:text | 2130 | Aktueller VPI, falls nicht geladen | ja (label-title) | ja |
| `mv_index_aktuell_monat` | input:text | 2132 | Monat des aktuellen VPI | nein | ja (neu) |
| `mv_befristet_bis` | input:date | 2137 | Befristet bis | ja (tip) | ja |
| `mv_kuendigungsverzicht_bis` | input:date | 2139 | Kündigungsverzicht bis | ja (tip) | ja |
| `mv_abw_jahre` | input:text | 2141 | Miete unter Markt, noch (Jahre) | ja (tip) | ja |
| `nk_vorauszahlung` | input:text | 2148 | Nebenkosten-Vorauszahlung / Monat | ja (label-title) | ja |
| `me_inc_ze` | input:checkbox | 2170 |  (kein Feldkasten) | nein | ja (neu) |
| `mietstg` | input:text | 2186 |  (kein Feldkasten) | nein | ja (neu) |
| `me_soll` | input:text | 2195 | Soll-Mietspiegel (€/m²) | ja (hint) | ja |
| `me_anz` | input:text | 2199 | Anzahl Erhöhungen | nein | ja (neu) |
| `me_int` | input:text | 2202 | Intervall | nein | ja (neu) |
| `me_pct` | input:text | 2205 | Angestrebte Entwicklung | ja (hint) | ja |
| `wertstg` | input:text | 2221 |  (kein Feldkasten) | nein | ja (neu) |
| `kostenstg` | input:text | 2222 |  (kein Feldkasten) | nein | ja (neu) |
| `leerstand` | input:text | 2223 |  (kein Feldkasten) | nein | ja (neu) |
| `btj` | input:text | 2226 |  (kein Feldkasten) | nein | ja (neu) |
| `exit_bmy` | input:text | 2227 |  (kein Feldkasten) | nein | ja (neu) |
| `zb_aktiv` | input:checkbox | 2249 |  (kein Feldkasten) | nein | ja (neu) |
| `zb_fertig_jahr` | input:text | 2254 | Zielbild fertig (Jahr) | ja (label-title) | ja |
| `zb_markt_qm` | input:text | 2256 | Marktübliche Miete nach Modernisierung (€/m²) | ja (label-title) | ja |
| `ms_art` | select | 2264 | Art des Mietspiegels | ja (label-title) | ja |
| `ms_unten` | input:text | 2265 | Spanne unten (€/m²) | ja (label-title) | ja |
| `ms_mittel` | input:text | 2266 | Mittelwert (€/m²) | ja (label-title) | ja |
| `ms_oben` | input:text | 2267 | Spanne oben (€/m²) | ja (label-title) | ja |
| `ms_stand` | input:month | 2268 | Stand | ja (label-title) | ja |
| `ms_wahl` | select | 2269 | Gerechnet mit | ja (label-title) | ja |
| `ms_url` | input:url | 2270 | Link zum Mietspiegel (optional) | nein | ja (neu) |
| `zb_vgl_qm` | input:text | 2278 | Vergleichsmiete, belegt (€/m²) | ja (label-title) | ja |
| `zb_soll_qm` | input:text | 2279 | Soll-Miete (Mieter bleibt, €/m²) | ja (label-title) | ja |
| `zb_soll_ab` | input:month | 2280 | Soll wirksam ab | ja (label-title) | ja |
| `zb_ziel_qm` | input:text | 2281 | Zielmiete (€/m²) | ja (label-title) | ja |
| `zb_ziel_wann` | input:text | 2282 | Zielbild ab wann | nein | ja (neu) |

### Steuer-Details (`s3-tax`)

| Feld (id) | Art | Zeile | Beschriftung | vorher | nachher |
|---|---|---:|---|---|---|
| `zve` | input:text | 2394 | Zu versteuerndes Einkommen (zvE) vor Immobilie / Jahr | ja (tip) | ja |
| `grenz` | input:text | 2395 | Persönl. Grenzsteuersatz (%) | ja (tip) | ja |
| `st_splitting` | select | 2397 | Veranlagung | nein | ja (neu) |
| `st_kist` | select | 2398 | Kirchensteuer | nein | ja (neu) |
| `grenz_auto` | input:checkbox | 2406 | Grenzsteuersatz automatisch aus zvE berechnen | nein | ja (neu) |
| `halter` | select | 2433 | Halter / Mandant · wer hält das Objekt | nein | ja (neu) |
| `grundsteuerwert` | input:text | 2433 | Halter / Mandant · wer hält das Objekt | ja (hint) | ja |
| `mand_ueberf_cb` | input:checkbox | 2433 | Halter / Mandant · wer hält das Objekt | nein | ja (neu) |
| `verkehrswert_ueberf` | input:text | 2433 | Halter / Mandant · wer hält das Objekt | nein | ja (neu) |
| `ueberf_preis` | input:text | 2433 | Halter / Mandant · wer hält das Objekt | ja (hint) | ja |
| `halter_seit` | input:date | 2433 | Halter / Mandant · wer hält das Objekt | nein | ja (neu) |
| `gesellschafterdarlehen` | input:text | 2433 | Halter / Mandant · wer hält das Objekt | nein | ja (neu) |
| `ueberf_restschuld` | input:text | 2433 | Halter / Mandant · wer hält das Objekt | ja (hint) | ja |
| `ueberf_rest_zins` | input:text | 2433 | Halter / Mandant · wer hält das Objekt | nein | ja (neu) |
| `ueberf_ende` | input:date | 2433 | Halter / Mandant · wer hält das Objekt | nein | ja (neu) |
| `eig_struktur` | select | 2437 | Eigentümer | nein | ja (neu) |
| `eig_erwerb` | select | 2438 | Erwerb | nein | ja (neu) |
| `eig_anteil_ich` | input:text | 2439 | Eigener Anteil (%) | nein | ja (neu) |
| `eig_anteil_ehegatte` | input:text | 2440 | Anteil Ehegatte (%) | nein | ja (neu) |
| `eig_anteil_dritte` | input:text | 2441 | Anteil Dritte (%) | nein | ja (neu) |
| `eig_erwerb_datum` | input:date | 2442 | Anteil erworben am (falls abweichend) | nein | ja (neu) |
| `afa_satz` | select | 2479 | AfA-Satz | ja (tip) | ja |
| `geb_ant` | input:text | 2500 | Gebäudeanteil am KP (%) | ja (tip) | ja |
| `kpa_kosten` | input:text | 2513 | Kosten der Kaufpreisaufteilung / AfA-Ermittlung | nein | ja (neu) |
| `kpa_kosten_art` | select | 2514 | Kosten der Kaufpreisaufteilung / AfA-Ermittlung | nein | ja (neu) |
| `afa_sonder7b_aktiv` | input:checkbox | 2554 | § 7b Sonder-AfA aktivieren | nein | ja (neu) |
| `afa_sonder7b_eh40` | input:checkbox | 2562 | Effizienzhaus 40 NH (QNG-Siegel) | nein | ja (neu) |
| `afa_sonder7b_baukosten` | input:checkbox | 2568 | Baukosten ≤ 5.200 €/m² Wohnfläche | nein | ja (neu) |
| `afa_sonder7b_vermietung` | input:checkbox | 2574 | 10 Jahre Vermietung verbindlich | nein | ja (neu) |
| `afa_sonder7b_neubau` | input:checkbox | 2580 | Neubau mit Bauantrag/Kaufvertrag 01.01.2023 bis 30.09.2029 | nein | ja (neu) |
| `afa_sonder7b_bk_abw` | input:checkbox | 2601 |  (kein Feldkasten) | nein | ja (neu) |
| `av7h_art` | select | 2615 | Art | nein | ja (neu) |
| `av7h_basis` | input:text | 2616 | Begünstigte Herstellungskosten laut Bescheinigung | nein | ja (neu) |
| `av7h_jahr` | input:text | 2617 | Jahr der Herstellung (Abschluss der Maßnahme) | nein | ja (neu) |
| `fa-pdf-year` | select | 2662 |  (kein Feldkasten) | ja (title) | ja |
| `fa-pdf-anlagev` | input:checkbox | 2663 |  (kein Feldkasten) | ja (label-title) | ja |

### Finanzierung (`s3`)

| Feld (id) | Art | Zeile | Beschriftung | vorher | nachher |
|---|---|---:|---|---|---|
| `d1_type` | select | 3028 | Art des Darlehens | nein | ja (neu) |
| `d1_auszahl` | input:text | 3033 | Auszahlungsdatum | nein | ja (neu) |
| `d1_verwendung` | select | 3034 | Verwendung | nein | ja (neu) |
| `ek` | input:text | 3038 | Eigenkapital | ja (tip) | ja |
| `ek_ist_nk` | input:checkbox | 3041 | Eigenkapital entspricht den Kaufnebenkosten | ja (label-title) | ja |
| `d1` | input:text | 3051 | Anfängl. Darlehenssumme | nein | ja (neu) |
| `d1z` | input:text | 3052 | Zinssatz nominal | ja (tip, label-title) | ja |
| `d1t` | input:text | 3053 | Tilgung | ja (tip) | ja |
| `d1_bindj` | input:text | 3054 | Zinsbindung | nein | ja (neu) |
| `d1_tf_mon` | input:text | 3055 | Tilgungsfrei | ja (label-title) | ja |
| `d1_kurs` | input:text | 3056 | Auszahlungskurs | ja (label-title) | ja |
| `d1_bz_frei` | input:text | 3057 | Bereitstellungsfrei | ja (label-title) | ja |
| `d1_bz_satz` | input:text | 3058 | Bereitstellungszins | ja (label-title) | ja |
| `d1_anschl_enable` | input:checkbox | 3078 | Eigene Anschlussfinanzierung für Darlehen I | nein | ja (neu) |
| `anschl_z` | input:text | 3082 | Anschlusszins | ja (label-title) | ja |
| `anschl_t` | input:text | 3083 | Anschlusstilgung | ja (label-title) | ja |
| `anschl_bj` | input:text | 3084 | Bindung Anschluss | ja (label-title) | ja |
| `bank_inst` | input:text | 3108 | Institution | nein | ja (neu) |
| `d1_vertrag` | input:text | 3109 | Vertragsnummer | nein | ja (neu) |
| `d1_vertragsdatum` | input:text | 3110 | Vertragsdatum | nein | ja (neu) |
| `d1_st_pct` | input:text | 3111 | Sondertilgungsrecht | ja (label-title) | ja |
| `d1_bank_rs` | input:text | 3114 | Stand laut Bank (Bestand) | ja (label-title) | ja |
| `d1_bank_am` | input:text | 3115 | Stand laut Bank (Bestand) | nein | ja (neu) |
| `d1_bank_rate` | input:text | 3116 | Stand laut Bank (Bestand) | nein | ja (neu) |
| `d1_bind_bis` | input:text | 3117 | Stand laut Bank (Bestand) | nein | ja (neu) |
| `bspar_inst` | input:text | 3147 | Bausparkasse | nein | ja (neu) |
| `bspar_vertrag` | input:text | 3148 | Vertragsnummer | nein | ja (neu) |
| `bspar_vertragsdatum` | input:text | 3149 | Vertragsdatum | nein | ja (neu) |
| `bspar_sum` | input:text | 3152 | Bausparsumme | nein | ja (neu) |
| `bspar_rate` | input:text | 3153 | Sparrate / Monat | nein | ja (neu) |
| `bspar_quote_min` | input:text | 3156 | Mindestsparquote für Zuteilung (%) | ja (hint) | ja |
| `bspar_zins` | input:text | 3157 | Guthaben-Zinssatz (%) | nein | ja (neu) |
| `bspar_dar_z` | input:text | 3171 | Zinssatz Bauspardarlehen (%) | ja (hint) | ja |
| `bspar_dar_t` | input:text | 3172 | Tilgung Bauspardarlehen (%) | ja (hint) | ja |
| `d2_enable` | input:checkbox | 3199 |  (kein Feldkasten) | nein | ja (neu) |
| `d2_type` | select | 3220 | Art des Darlehens | nein | ja (neu) |
| `d2_auszahl` | input:text | 3226 | Auszahlungsdatum | nein | ja (neu) |
| `d2_verwendung` | select | 3227 | Verwendung | nein | ja (neu) |
| `d2` | input:text | 3230 | Darlehenssumme | nein | ja (neu) |
| `d2z` | input:text | 3231 | Zinssatz nominal | nein | ja (neu) |
| `d2t` | input:text | 3232 | Tilgung | ja (hint) | ja |
| `d2_bindj` | input:text | 3235 | Zinsbindung | nein | ja (neu) |
| `d2_tf_mon` | input:text | 3236 | Tilgungsfrei | ja (label-title) | ja |
| `d2_tz_pct` | input:text | 3237 | Tilgungszuschuss | ja (label-title) | ja |
| `d2_kurs` | input:text | 3239 | Auszahlungskurs | ja (label-title) | ja |
| `d2_bz_frei` | input:text | 3240 | Bereitstellungsfrei | ja (label-title) | ja |
| `d2_bz_satz` | input:text | 3241 | Bereitstellungszins | ja (label-title) | ja |
| `d2_anschl_enable` | input:checkbox | 3253 | Eigene Anschlussfinanzierung für Darlehen II | nein | ja (neu) |
| `d2_az` | input:text | 3257 | Anschlusszins | ja (label-title) | ja |
| `d2_at` | input:text | 3258 | Anschlusstilgung | ja (label-title) | ja |
| `d2_inst` | input:text | 3271 | Institution | nein | ja (neu) |
| `d2_vertrag` | input:text | 3272 | Vertragsnummer | nein | ja (neu) |
| `d2_vertragsdatum` | input:text | 3273 | Vertragsdatum | nein | ja (neu) |
| `d2_st_pct` | input:text | 3274 | Sondertilgungsrecht | ja (label-title) | ja |
| `d2_bank_rs` | input:text | 3277 | Stand laut Bank (Bestand) | ja (label-title) | ja |
| `d2_bank_am` | input:text | 3278 | Stand laut Bank (Bestand) | nein | ja (neu) |
| `d2_bank_rate` | input:text | 3279 | Stand laut Bank (Bestand) | nein | ja (neu) |
| `d2_bind_bis` | input:text | 3280 | Stand laut Bank (Bestand) | nein | ja (neu) |
| `d2_bspar` | input:text | 3283 | Bausparvertrag | ja (label-title) | ja |

### Bewirtschaftungskosten (`s4`)

| Feld (id) | Art | Zeile | Beschriftung | vorher | nachher |
|---|---|---:|---|---|---|
| `bwk_ul_pct` | input:text | 3411 | Umlagefähig (% der NKM) | ja (hint) | ja |
| `bwk_nul_pct` | input:text | 3415 | Nicht umlagefähig (% der NKM) | ja (hint) | ja |
| `bwk_kp_pct` | input:text | 3453 | BWK gesamt (% vom Kaufpreis) | ja (hint) | ja |
| `hg_ul` | input:text | 3495 | Hausgeld (umlagefähig) / Jahr | ja (tip) | ja |
| `grundsteuer` | input:text | 3496 | Grundsteuer / Jahr | nein | ja (neu) |
| `ul_sonst` | input:text | 3497 | Sonstiges umlagefähig / Jahr | ja (tip) | ja |
| `hg_nul` | input:text | 3504 | Hausgeld (nicht umlagefähig) | ja (tip) | ja |
| `weg_r` | input:text | 3505 | WEG-Rücklage / Jahr ℹ Info | nein | ja (neu) |
| `eigen_r` | input:text | 3510 | Eigene Instandhaltungsrücklage | ja (tip) | ja |
| `mietausfall` | input:text | 3514 | Kalkulat. Mietausfall / Jahr | nein | ja (neu) |
| `nul_sonst` | input:text | 3516 | Sonderverwaltung / Jahr | ja (tip) | ja |
| `kp1` | input:text | 3537 | Kostenposition I (€) | nein | ja (neu) |
| `kp1l` | input:text | 3538 | Bezeichnung | nein | ja (neu) |
| `kp2` | input:text | 3539 | Kostenposition II (€) | nein | ja (neu) |
| `kp2l` | input:text | 3540 | Bezeichnung | nein | ja (neu) |
| `kp3` | input:text | 3541 | Kostenposition III (€) | nein | ja (neu) |
| `kp3l` | input:text | 3542 | Bezeichnung | nein | ja (neu) |
| `kp4` | input:text | 3543 | Kostenposition IV (€) | nein | ja (neu) |
| `kp4l` | input:text | 3544 | Bezeichnung | nein | ja (neu) |

### Pilot-Analyse (`s5`)

| Feld (id) | Art | Zeile | Beschriftung | vorher | nachher |
|---|---|---:|---|---|---|
| `ai-in-pdf` | input:checkbox | 3585 |  (kein Feldkasten) | nein | nein |
| `ai-pdf-sec-kap-ekrendite` | input:checkbox | 3608 |  (kein Feldkasten) | nein | nein |
| `ai-pdf-sec-kap-steuer` | input:checkbox | 3609 |  (kein Feldkasten) | nein | nein |
| `ai-pdf-sec-kap-finanzierung` | input:checkbox | 3610 |  (kein Feldkasten) | nein | nein |
| `ai-pdf-sec-kap-cashflow` | input:checkbox | 3611 |  (kein Feldkasten) | nein | nein |
| `ai-pdf-sec-kap-projektion` | input:checkbox | 3612 |  (kein Feldkasten) | nein | nein |
| `ai-pdf-sec-kap-wertdetail` | input:checkbox | 3613 |  (kein Feldkasten) | nein | nein |
| `ai-pdf-sec-gesamt` | input:checkbox | 3621 |  (kein Feldkasten) | nein | nein |
| `ai-pdf-sec-staerken` | input:checkbox | 3622 |  (kein Feldkasten) | nein | nein |
| `ai-pdf-sec-risiken` | input:checkbox | 3623 |  (kein Feldkasten) | nein | nein |
| `ai-pdf-sec-risikoanalyse` | input:checkbox | 3624 |  (kein Feldkasten) | nein | nein |
| `ai-pdf-sec-investorfit` | input:checkbox | 3625 |  (kein Feldkasten) | nein | nein |
| `ai-pdf-sec-empfehlung` | input:checkbox | 3626 |  (kein Feldkasten) | nein | nein |
| `ai-pdf-sec-lage` | input:checkbox | 3627 |  (kein Feldkasten) | nein | nein |
| `ai-pdf-sec-fotos` | input:checkbox | 3628 |  (kein Feldkasten) | nein | nein |
| `ai-pdf-sec-steuer` | input:checkbox | 3629 |  (kein Feldkasten) | nein | nein |
| `ai-pdf-sec-steuerverlauf` | input:checkbox | 3630 |  (kein Feldkasten) | nein | nein |
| `ai-pdf-sec-insight` | input:checkbox | 3631 |  (kein Feldkasten) | nein | nein |
| `ai-pdf-sec-bank` | input:checkbox | 3632 |  (kein Feldkasten) | nein | nein |
| `ai-pdf-sec-verhandlung` | input:checkbox | 3636 |  (kein Feldkasten) | nein | nein |
| `ai-pdf-sec-offerte` | input:checkbox | 3637 |  (kein Feldkasten) | nein | nein |
| `ai-pdf-sec-bestandsstrategie` | input:checkbox | 3641 |  (kein Feldkasten) | nein | nein |
| `ai-pdf-sec-exit` | input:checkbox | 3642 |  (kein Feldkasten) | nein | nein |
| `ai-pdf-sec-ankaufheute` | input:checkbox | 3643 |  (kein Feldkasten) | nein | nein |


/* W39-pdf-gold: jsPDF kennt kein CSS — dort stehen nackte RGB-Tripel
   (doc.setTextColor(201,168,76)). Der Tokenisierer und der Waechter sehen die
   nicht. pdf.js gibt seit W1 seine Palette nach aussen und _dpPdfSetAccent()
   mutiert C.GOLD IN PLACE. Diese Funktion liest sie zur BAU-Zeit des PDFs.
   Ohne Whitelabel liefert sie [201,168,76] — also exakt wie bisher. */
/* v3016p · EINE Stelle für „ist der Score belastbar?“ - dieselbe Zählung (24 KPIs) und
   Schwelle (70 %) wie Kopfleiste (calc.js) und Reiter (dealscore2-ui.js). */
if (!window.dpScoreVollstaendigkeit) {
  window.dpScoreVollstaendigkeit = function () {
    if (!window.DealScore2 || typeof window.DealScore2.getKpiCompleteness !== 'function' || typeof window._buildDeal2FromState !== 'function') return null;
    var c = window.DealScore2.getKpiCompleteness(window._buildDeal2FromState());
    if (!c || !isFinite(c.percent)) return null;
    return { filled: c.filled, total: c.total, percent: c.percent, belastbar: c.percent >= 70 };
  };
}
if (!window._pdfGold) {
  window._pdfGold = function () {
    try {
      var c = window._dpPdfColors;
      if (c && c.GOLD && c.GOLD.length === 3) return [c.GOLD[0], c.GOLD[1], c.GOLD[2]];
    } catch (e) {}
    return [201, 168, 76];
  };
}
/* W35-wl-token: Gold zeigt auf die Whitelabel-Ebene. */
/* V289-storage-marker */
'use strict';
/* ═══════════════════════════════════════════════════
   JUNKER IMMOBILIEN – storage.js V9
   Hybrid Storage: Backend API or localStorage
═══════════════════════════════════════════════════ */

/* v1136-WMTAB-1 · Die Wertermittlungsangaben aus dem Marktbericht.
 *
 * Die Namen sind die SPEICHERSCHLUESSEL aus _mbBuildObjData()
 * (marktbericht-app/app.js), nicht die Formular-Ids des Berichts —
 * hinterland_qm, nicht hinterlandFlaeche. Der Block im Objekt-Reiter traegt
 * genau diese Ids, damit collectData() und loadData() sie ohne Sonderweg
 * mitnehmen.
 *
 * Vier davon (baustatus, bgf, standardstufe, brw_stichtag) standen seit
 * WOBJ32-1 im HTML und in KEINER Zeile JavaScript: nie gespeichert, nie
 * geladen, nur getippt. Gemessen mit grep ueber frontend/ — ausserhalb von
 * index.html kein einziger Treffer.
 *
 * Eigene Liste, weil sie an ZWEI Stellen gebraucht wird: in FIELDS und in
 * der Leerliste von loadData(). Ohne das Leeren waere der Eintrag in FIELDS
 * gefaehrlich statt nuetzlich — loadData() setzt nur, was das neue Objekt
 * fuehrt, und traegt sonst den Wert des vorigen weiter. Bis v1135 war das
 * harmlos, weil die Felder gar nicht gespeichert wurden; ab jetzt wuerden
 * die 828 m2 Hinterland von Objekt A beim Speichern an Objekt B kleben. */
var WM_FIELDS = [
  'baustatus','bgf','standardstufe','grundriss','mod_punkte','mod_quelle',   /* v2540: mod_quelle */
  'mod_ableitung','ds2_zustand_quelle',   /* v3660: Ableitung aus Exposé/Bildern, Herkunft des Zustands */
  'sachwertfaktor','uk_flaeche','wgfz_objekt','stellplatz_miete_monat','sonstige_jahr',   /* v2282: uk_flaeche, v2361: wgfz_objekt */
  'vgf_wohnlage','vgf_ausstattung',   /* v3008: Klassen des Gutachterausschusses (Vergleichsfaktor) */
  'gemarkung_eigen',   /* gemarkung-1: Gemarkung laut Grundbuch, Rueckfall fuer den Vergleichsfaktor je Gemarkung */
  'flurstueck_herkunft','flurstuecke_kataster',   /* flurstueck-1: Herkunft des Vorschlags und die Flurstuecke des Katasterabrufs */
  'vollgeschosse',     /* vollgeschosse-feld: Haus, Zeile unter „Anzahl Etagen“ (Geschosszahl laut Modell des Ausschusses) */
  'nhk_haus','nhk_geschosse','nhk_dach',
  'hinterland_qm','hinterland_eur_qm','hinterland_rentierlich','hinterland_art','hinterland_herkunft',
  'garagen_bgf_qm','garagen_stufe','garagen_baujahr' /* v3043 */,'aussenanlagen_pct','aussenanlagen',
  'ausst_aussenwaende','ausst_dach','ausst_fenster','ausst_innenwaende',
  'ausst_decken','ausst_fussboeden','ausst_sanitaer','ausst_heizung','ausst_technik','ausst_anteile' /* v6590 */,
  'bes_bauteile','btl_gauben','btl_balkone','btl_vordach','btl_terrassen','btl_sonstige',
  'lzs_pct','brw_manuell','brw_anpassung_pct','brw_anpassung_grund','brw_stichtag',
  'wertermittlungsstichtag'   /* v3010 · leer = heute */
];

var FIELDS = [
  'plz','ort','str','hnr','objart','wfl','baujahr','wert_soll','kaufdat','wirtschaftlicher_uebergang','kuerzel','ausst',
  'thesis','risiken','notizen','bankval','svwert','svw_herkunft' /* v2996 */,'bankval_migriert' /* v3003a */,'makrolage','mikrolage',
  /* v1958 - Die Lageklasse A/B/C. Ohne diesen Eintrag faellt sie beim
     Speichern LAUTLOS weg - genau der Fall, den diese Datei weiter oben
     schon mehrfach protokolliert. Sie steht neben makrolage/mikrolage,
     weil sie dieselbe Karte teilt, ist aber etwas anderes: Makro- und
     Mikrolage sind Einschaetzungen des STANDORTS, die Lageklasse ist
     eine STRATEGIE-Entscheidung des Investors. */
  'lageklasse',
  'vermstand','nutzungsart','exitstr','kp','makler_p','notar_p','gba_p','gest_p','ji_p',
  // V291.1-storage-cleanup: kp_kueche deprecated — Eingabe komplett über inv_* Felder
  // (Migration bei Load: alte kp_kueche-Werte werden in inv_kueche kopiert)
  'san','moebl','inv_kueche','inv_moebel','inv_geraete','inv_pv','inv_stellplatz','inv_sonst', /* V291-inventar-fields-applied */
  'brw','mea','gsfl','mietstg','wertstg','kostenstg','leerstand',
  'btj','exit_bmy','nkm','ze','ze_stp_monat','ze_kueche_monat','ze_sonst_monat','ze_werb_monat','ze_funk_monat' /* v3670: Aufteilung von ze, v3800: + Werbeflaeche, Antenne */,'av7h_art','av7h_basis','av7h_jahr' /* v3800b: §§ 7h, 7i */,'umlagef','afa_satz','afa_eigen','afa_eigen_grundlage','afa_rnd_jahre','geb_ant','zve','grenz',
  'ek','d1','d1z','d1t','d1_bindj','anschl_z','anschl_t','anschl_bj',
  'hg_ul','grundsteuer','grundsteuerwert' /* v3268: § 9 Nr. 1 S. 1 GewStG */,'ul_sonst','hg_nul','weg_r','weg_su' /* v3092 N100: Sonderumlagen, JSON */,'hg_pos' /* v3860: Positionen des Wirtschaftsplans, JSON */,'san_plan' /* v3214 N137: weitere Sanierungen, JSON */,'eigen_r',
  'mietausfall','mietausfall_alt' /* v3238: alter eigener Mietausfall (Euro), wenn Leerstand Vorrang bekam */,'nul_sonst','kp1','kp1l','kp2','kp2l','kp3','kp3l','kp4','kp4l',
  'bank_inst',   /* v3059: ai_strat/ai_verk/ai_risk/ai_markt raus - kein Eingabefeld mehr, die Werte stehen im Investmentprofil */
  'd2','d2z','d2t','d2_bindj','d2_inst','d2_type','bwk_ul_pct','bwk_nul_pct','bwk_kp_pct',
  // V63.49: D1-Typ + Bausparvertrag
  'd1_type', 'd1_auszahl', 'd1_vertrag',
  'd2_auszahl', 'd2_az', 'd2_at',  /* V354-fields: D2 Auszahlung + eigene Anschlussfinanzierung */
  'darlehen_weitere',  /* v3215 · W-17: weitere Darlehen (Darlehen III …), JSON - js/darlehen-weitere.js */
  /* ── v1828 · DREI FELDER, DIE JEDES SPEICHERN VERWARFEN ────────────────
   *
   * GEMESSEN am 04.10.2026: `d2_vertrag`, `d2_bspar` und `ek_inkl_nk`
   * stehen seit jeher im HTML, wurden aber NIE in diese Liste
   * eingetragen. `collectData()` sammelt ausschliesslich, was hier steht
   * — alles andere faellt beim Speichern lautlos weg.
   *
   * Besonders bitter bei den beiden ersten: `storage.js` und `calc.js`
   * LESEN sie an vier Stellen (Bankexport, Rechnung). Sie waren also
   * fest eingeplant und immer leer.
   *
   *   > Ein Feld, das gelesen und nie geschrieben wird, sieht im Code
   *   > aus wie eine Funktion. Es ist eine Leitung ohne Zufluss.
   *
   * `ek_inkl_nk` wiegt am schwersten: der Haken steuert, ob der LTV auf
   * den Kaufpreis oder auf Kaufpreis plus Nebenkosten gerechnet wird
   * (calc.js). Wer ihn setzte, sah den richtigen Wert — bis zum naechsten
   * Laden. Dieselbe Art Fehler wie `san_tax_active` in v1815.
   *
   * Die Fremdfelder-Rettung weiter unten half hier NICHT: sie bewahrt nur
   * Schluessel, die im gespeicherten Datensatz schon stehen. Da nie etwas
   * diese drei schrieb, konnten sie dort nie stehen. */
  /* v3213 · W-16: 'ek_inkl_nk' wieder raus - der Haken ist entfernt (rechnete den LTV
   * gegen die Gesamtinvestition, also lockerer). Ein gespeicherter Wert bleibt ueber die
   * Fremdfelder-Rettung am Objekt stehen und wird von niemandem mehr gelesen. */
  'd2_vertrag', 'd2_bspar',
  /* ── v1828 · DREI WEITERE HAKEN, DIE KEIN NEULADEN UEBERLEBEN ──────────
   *
   * In v1815 habe ich `san_tax_active` repariert — und nicht gefragt, ob
   * er Geschwister hat. Er hatte drei.
   *
   * GEMESSEN am 04.10.2026 an der Staging-Datenbank, der einzige Beweis
   * der zaehlt: von 22 Objekten fuehrt `san_tax_active` 21 und
   * `d1_vertrag` 22 — und `afa_sonder7b_*`, `fesh_*`, `inv_tax_*` fuehrt
   * NULL. Nicht eines. Sie wurden nie gespeichert.
   *
   *   > Einen Fehler beheben heisst nicht, ihn gefunden zu haben. Die
   *   > Frage danach ist immer: wo steht derselbe Fehler noch?
   *
   * Alle drei sind STEUERRELEVANT, genau wie v1815:
   *
   *   afa_sonder7b_*   § 7b Sonder-AfA — fuenf Voraussetzungen, die der
   *                    Nutzer bestaetigt (Neubau, Vermietung, EH40,
   *                    Baukostenobergrenze). Er hakt sie an, die
   *                    Abschreibung springt, und nach dem naechsten Laden
   *                    ist alles weg.
   *   fesh_*           energetische Sanierungsmassnahmen nach § 35c,
   *                    acht Stueck mit je einem Haken und einem Betrag —
   *                    sechzehn Felder, alle fluechtig.
   *   inv_tax_*        Abschreibung des Inventars, Haken und Jahre.
   *
   * `grenz_auto` kommt dazu: der Haken steht ab Werk AN und zieht den
   * Grenzsteuersatz automatisch. Wer ihn abwaehlt und von Hand rechnet,
   * hat ihn nach dem Laden wieder an — und die Automatik ueberschreibt
   * seinen Wert. Deshalb nimmt das Leeren jetzt `defaultChecked`. */
  'afa_sonder7b_aktiv', 'afa_sonder7b_neubau', 'afa_sonder7b_vermietung',
  'afa_sonder7b_eh40', 'afa_sonder7b_baukosten', 'afa_sonder7b_bk_abw' /* v3687 */,
  'fesh_b', 'fesh_b_cost', 'fesh_d', 'fesh_d_cost', 'fesh_e', 'fesh_e_cost',
  'fesh_f', 'fesh_f_cost', 'fesh_h', 'fesh_h_cost', 'fesh_k', 'fesh_k_cost',
  'fesh_o', 'fesh_o_cost', 'fesh_s', 'fesh_s_cost',
  'inv_tax_active', 'inv_tax_years', 'grenz_auto',
  /* v1828 · Das Vertragsdatum. Es gab nur das Auszahlungsdatum, und das
     ist ein anderer Tag: unterschrieben wird frueher als ausgezahlt. */
  'd1_vertragsdatum', 'd2_vertragsdatum', 'bspar_vertragsdatum',
  /* v1834 � Gemarkung, Flur und Flurstueck. Sie beschreiben den Boden,
     dessen Wert eine Zeile hoeher steht, und sind zugleich das, was jedes
     Amt bei einer Unterlagenanfrage zuerst wissen will. */
  'gemarkung', 'flur', 'flurstueck',
  /* `bspar_zuteil` steht hier seit V63.49 und hat KEIN Element im HTML —
     das Zuteilungsdatum wird gerechnet und in `bspar_zuteil_auto`
     angezeigt. Der Eintrag bleibt stehen, weil er bei Altobjekten einen
     gespeicherten Wert tragen kann; er sammelt nichts ein. */
  'bspar_inst', 'bspar_vertrag', 'bspar_sum', 'bspar_rate', 'bspar_zuteil', 'bspar_zins',
  'bspar_quote_min', 'bspar_dar_z', 'bspar_dar_t',
  // V23: Mietentwicklung Detail-Modus
  'mietspiegel','me_modus','me_soll','me_anz','me_int','me_pct',
  /* v2430 · Mieterhoehung und Zielbild am Objekt (ETW/EFH/ZFH; beim MFH je Wohnung in _mfh) */
  'zb_soll_qm','zb_soll_ab','zb_vgl_qm','zb_ziel_qm','zb_ziel_wann','zb_massnahmen','zb_fertig_jahr',   /* v2541 */
  'zb_markt_qm', 'san_ausgefuehrt',   /* v2988 · marktuebliche Miete nach Modernisierung; Sanierung ausgefuehrt am */
  'zb_aktiv',   /* v3710 · Haken „Zielbild festlegen" (Karte jetzt im Reiter Miete); beim Laden setzt potenzial.js ihn auch, wenn schon etwas erfasst ist */
  'zb_ziel_bremse', 'zb_bremse_ausnahme',   /* v3312 - Zielmiete auf die Mietpreisbremse begrenzt (Merker ein|auf) und Ausnahme 556e/556f - Felder legt potenzial.js an */
  'ms_art', 'ms_unten', 'ms_mittel', 'ms_oben', 'ms_stand', 'ms_url', 'ms_wahl', 'ms_lage', 'ms_ausst', 'ms_merk' /* v3880 */,   /* v3246 · Mietspiegel am Objekt (potenzial.js objektVgl) */
  /* v2087 · Mietvertrag auf OBJEKTEBENE (Backlog N60.8-alt).
     Dieselben Namen wie in `_mfh.einheiten[]` - derselbe Begriff soll
     nicht zweimal anders heissen. Ohne diesen Eintrag waeren die drei
     Felder im Formular sichtbar und wuerden NICHT gespeichert: diese
     Liste ist die Einsammelstelle, und was hier fehlt, verschwindet
     beim Speichern lautlos. */
  'mv_art','mv_beginn','mv_letzte_erhoehung','mv_letzte_erhoehung_betrag',   /* v2545 */
  'mv_befristet_bis','mv_kuendigungsverzicht_bis','mv_abw_jahre',   /* v2660 · E2 · Restlaufzeit der Mietabweichung am Einzelobjekt */
  'mv_naechste_anpassung','mv_erhoehung_wert','mv_erhoehung_art','mv_rhythmus_jahre','mv_stufen_offen',   /* v6310 · Staffel am Einzelobjekt (dieselben Namen wie je Wohnung) */
  'mv_index_basis','mv_index_aktuell','mv_index_aktuell_monat',   /* v6310 · Indexmiete: VPI der letzten Anpassung, aktueller VPI ohne amtliche Reihe */
  '_besichtigung',   /* v5020 · Checkliste der Besichtigung (js/besichtigung.js): Haken und Notizen, JSON */
  '_nutzung',        /* v5120ii6 · Demo Eigennutzer ('eigen'). v5150qq6: Modus ausgebaut, Feld bleibt nur, damit gespeicherte Werte beim Speichern nicht still verloren gehen */
  '_haus_score',     /* v5270f4 · Haus-Score selbst genutzter Objekte (eigennutzer-app.js schreibt ihn), Karte und Sortierung nach Score */
  'nk_vorauszahlung',   /* v3950 · Nebenkosten-Vorauszahlung des Mieters je Monat (§ 556 Abs. 2 BGB), Stammdatum fuer ViVi, kein Kern liest es. Beim MFH je Wohnung in _mfh */
  '_vivi',              /* v3950 · ViVi-Verknuepfung (js/vivi-felder.js): eigene Werte und Anzeige-Spiegel, JSON im versteckten Feld */
  '_mb_uebernahme',     /* v6640 · übernommener bzw. gefragter Stufe-3-Bericht (js/mb-berichtsliste.js), JSON {rid, am, felder, gefragt} */
  '_mb_ausgeblendet',   /* v6690 · ausgeblendete Marktberichte (js/mb-berichtsliste.js), JSON {report_id: Zeitpunkt}; gelöscht wird nichts */
  // V36: DealScore 2.0 Zusatzangaben
  'ds2_zustand','ds2_energie','ds2_mietausfall','ds2_marktmiete',
  'ds2_bevoelkerung','ds2_nachfrage','ds2_marktfaktor',
  'ds2_wertsteigerung','ds2_entwicklung',
  // V37: Qualität & Zustand Sterne-Bewertung
  'rate_kueche','rate_bad','rate_boden','rate_fenster',
  'qual_kueche','qual_bad','qual_boden','qual_fenster','zimmer','bad_anz','etage','etagen_ges','modernis',
  /* v1608 · Modernisierungsgrad nach Anlage 2 ImmoWertV */
  'mod_dach', 'mod_fenster', 'mod_leitungen', 'mod_heizung', 'mod_aussenwand', 'mod_baeder', 'mod_innenausbau', 'mod_grundriss','garagen','stellpl_aussen','balkon_flae','_avm_state','_mb_state','_lage_herkunft','_dok_auswertung', '_dok_eingang' /* v3120 */,'_ablage_ordner' /* v5660 */,'ea_gueltig_bis','ea_bj_waermeerzeuger','ea_energietraeger' /* v6420 Energieausweis */,'einheiten','wohnungen_geb' /* v3945 */,'kpa_kosten','kpa_kosten_art' /* v3510/v3511 */,   /* v2515: _lage_herkunft */
  /* V292.6.5-fields-checkboxes: Werbungskosten-Übernahme Checkboxen + Select-Felder */
  'san_tax_active','san_tax_years','moebl_tax_active','moebl_tax_years',
  'san_ust',   /* v1261: brutto/netto fuer die 15%-Grenze */
  'erwerbsart','anbietertyp','_immometrica_id','_immometrica_online_since','_immometrica_portals',
  /* v727-ausst: Ausstattungsdetails fuer AVM-Bewertung (Sprengnetter-Enums als Wert) */
  'eq_heating','eq_windows','eq_floor','eq_bath','eq_guest_wc','eq_store_room','eq_walls','eq_roof','eq_elevator',
  /* mand-fields v803: Mandanten/Halter + Überführung */
  'paket_id','paket_name','paket_nr','paket_anzahl','paket_kp_gesamt','paket_share_deal','paket_beteiligung' /* v3202, v3204 */,'eig_struktur','eig_erwerb','eig_anteil_ich','eig_anteil_ehegatte','eig_anteil_dritte','eig_erwerb_datum','d1_verwendung','d2_verwendung' /* v3197 */,'d1_tf_mon' /* v3980 */,'d1_kurs','d1_bz_frei','d1_bz_satz','d1_st_pct','d2_kurs','d2_bz_frei','d2_bz_satz','d2_st_pct' /* v3992 · F6 */,'d2_tf_mon','d2_tz_pct','nk_gn_modus' /* v5250f2 */,'d1_bank_rs','d1_bank_am','d1_bank_rate','d1_bind_bis','d2_bank_rs','d2_bank_am','d2_bank_rate','d2_bind_bis' /* v5440h5 Stand laut Bank */,'halter','halter_seit','obj_herkunft','verkehrswert_ueberf','ueberf_preis','gesellschafterdarlehen',
  /* v813-3d: uebernommene Restschuld bei Ueberfuehrung */
  'ueberf_restschuld','ueberf_rest_zins',
  /* v816: Privat-Cut Enddatum + Wizard-Verknuepfung */
  'ueberf_ende','_ueberf_link','ueberf_daten',   /* v2984 */
  /* ═══ v1311 · Die Herkunft überlebt das Speichern ═══════════════════
     Marcels Vorgabe vom 11.09.2026: „wäre es super, wenn all das was wir
     ausgearbeitet haben auch nach dem Speichern im Tab Pilot-Analyse zur
     Verfügung steht und der Co-Pilot dieses Wissen dann mitnimmt."

     Die Werte selbst standen schon im Objekt — sie kommen aus dem
     Formular. Was fehlte, war die HERKUNFT: dass 90 €/m² amtlich aus
     BORIS sind, dass die Makrolage aus der Marktpreisindikation stammt,
     dass die Bankbewertung eine Näherung ist.

     Der Sprechlauf kennt das je Feld (`_rf.quelle`), gab es aber nur an
     die Übernahme-Tabelle weiter — mit dem Schließen war es weg. Für die
     Pilot-Analyse ist es der Unterschied zwischen „der Bodenrichtwert
     liegt bei 90 €" und „der Bodenrichtwert ist amtlich belegt".

     Ein Feld, JSON darin. Kein zweiter Speicherweg, keine zweite Tabelle:
     `FIELDS` wird ohnehin gespeichert, geladen und synchronisiert. */
  '_dp_herkunft',
  /* v3073 · Detailgrad JE OBJEKT (js/detailgrad.js): 1 Einsteiger · 2 Fortgeschritten · 3 Experte.
     Fehlt das Feld (Bestandsobjekt), gilt Experte. */
  'dp_stufe',
  /* v1312 · Erbbaurecht: die Vertragsangaben. Die Checkbox selbst laeuft
     ueber _erbpacht (Checkboxen gehen nicht ueber FIELDS). */
  'erbbauzins','erb_restlz','erb_zs_ang','erb_entsch',
  'erbbauzins_bestehen_bleibt' /* v7100 · BelWertV § 21, ja / nein / leer */
].concat(WM_FIELDS);  /* v1136-WMTAB-1 · siehe oben */
var _currentObjKey = null;  // Local mode key OR API object id

/* v946-objready
 * ──────────────────────────────────────────────────────────────────────────
 * DER VERTRAG. Bis v945 gab es keinen: Module, die _currentObjKey brauchen,
 * lasen ihn einfach irgendwann — und wenn er noch nicht stand, deuteten sie
 * das still als "kein Objekt" und werteten nie neu aus.
 *   deal-action-boarding.js:794  -> "Kein Objekt aktiv." fuer immer
 *   mandanten.js:715             -> setInterval alle 250ms, 16 Versuche, dann Aufgabe
 * Sechster Bug derselben Familie (W3/W4/W7/W37/W39). Muster wie dp:plan-ready
 * (W17, subscription.js:154): wer den Schluessel braucht, HOERT darauf.
 *
 *   window.addEventListener('dp:object-ready', function (e) { e.detail.key; });
 *   // schon da? -> window._currentObjKey ist gesetzt
 *
 * Timer und Retry-Schleifen gewinnt man nie zuverlaessig.
 */
function _dpFireObjectReady(k) {
  try {
    window.dispatchEvent(new CustomEvent('dp:object-ready', { detail: { key: k || null } }));
  } catch (e) {}
}
var _newObjSaveInflight = false;  /* v828-inflight-guard: laeuft gerade ein POST fuer ein NEUES Objekt? */
/* ═══ v3942 · GELOESCHT HEISST: NIE WIEDER SPEICHERN ═══════════════════════
   GEMESSEN Staging 21.11.2026 (Testobjekt mit Foto, offen, saveObj laeuft, delSaved):
   saveObj hatte die Kontextpruefung (v1268) schon hinter sich und wartete auf das
   Verkleinern der Fotos/des Thumbnails. In der Zeit kam das DELETE zurueck, delSaved
   setzte _currentObjKey = null - und saveObj nahm danach den Zweig `if (_currentObjKey)`
   NICHT mehr: POST /objects mit den Daten von VOR dem Loeschen. Ein neues Objekt war
   angelegt und wurde sogar das offene (danach PUT aus modernisierung-ui ausBildern).
   Das Drehbuch hat genau das am 20.11. als „Nachloeschung“ abgefangen.
   Jetzt: jeder Loeschweg traegt den Schluessel VOR dem DELETE hier ein; saveObj bricht
   fuer einen eingetragenen Schluessel ab, und es prueft den Kontext ein zweites Mal
   direkt vor PUT/POST, nach dem letzten await. */
var _dpGeloescht = {};
function _dpLoeschenBeginnt(k) { if (k) _dpGeloescht[String(k)] = Date.now(); }
function _dpLoeschenGescheitert(k) { if (k) delete _dpGeloescht[String(k)]; }
function _dpIstGeloescht(k) { return !!(k && _dpGeloescht[String(k)]); }
/* Nach erfolgreichem DELETE: war es das offene Objekt, Kontext und Formular leeren. */
function _dpLoeschenAbschliessen(k) {
  if (k && _currentObjKey === k) {
    _currentObjKey = null; _dpFireObjectReady(null);
    try { _resetUiAfterDelete(); } catch (e) { try { console.warn('[storage v3942] Leeren nach dem Loeschen:', e.message); } catch (x) {} }
  }
}
window.DpObjektLoeschen = { beginnt: _dpLoeschenBeginnt, gescheitert: _dpLoeschenGescheitert, istGeloescht: _dpIstGeloescht, abschliessen: _dpLoeschenAbschliessen };
var _objCache = {};        // Cache of full object data when in API mode

function collectData() {
  var d = {};
  /* ── v1815 · EINE CHECKBOX HAT KEIN .value, DAS ETWAS BEDEUTET ─────────
   *
   * GEMESSEN am 03.10.2026 ueber alle 18 Objekte auf Staging: genau EIN
   * Feld wich zwischen Datensatz und Formular ab, und zwar bei JEDEM
   * Objekt — `san_tax_active` stand als "on" im Datensatz und war im
   * Formular nicht angehakt.
   *
   * Ursache: hier stand `d[id] = e.value`. Bei einer Checkbox ist `.value`
   * immer "on", egal ob sie angehakt ist. Gespeichert wurde also in jedem
   * Fall "on" — eine Angabe ohne Aussage. Und `loadData` setzte spiegel-
   * bildlich `e.value = d[id]`, also wieder das Attribut statt des Hakens.
   *
   *   > Zwei Schreibweisen, die zueinander passen, koennen gemeinsam
   *   > falsch sein. Dass Lesen und Schreiben sich einig sind, beweist
   *   > nichts — nur dass niemand nachgesehen hat.
   *
   * Betroffen sind die zwei Werbungskosten-Haken (san_tax_active,
   * moebl_tax_active). Der Nutzer hakte "Sanierung als Werbungskosten
   * ansetzen" an, die Steuerrechnung folgte sofort — und nach dem
   * naechsten Laden war der Haken weg. Das ist STEUERRELEVANT. */
  FIELDS.forEach(function(id) {
    var e = document.getElementById(id);
    if (!e) return;
    d[id] = (e.type === 'checkbox') ? !!e.checked : e.value;
  });
  // V187-h2: KI-Lage-Cache aus currentDeal mit speichern (falls vorhanden)
  try {
    if (typeof window.currentDeal === 'object' && window.currentDeal && window.currentDeal.ai_lage_cache) {
      d.ai_lage_cache = window.currentDeal.ai_lage_cache;
    }
  } catch(e){}
  // V191: BRW-KI-Result pro Objekt speichern (Confidence/Begründung/Quelle/URL)
  try {
    if (typeof window.currentDeal === 'object' && window.currentDeal && window.currentDeal.brw_ki_result) {
      d.brw_ki_result = window.currentDeal.brw_ki_result;
    }
  } catch(e){}
  // Checkboxes
  var d2enable = document.getElementById('d2_enable');
  if (d2enable) d['_d2_enabled'] = d2enable.checked;
  // V354b-d2anschl-persist: eigene D2-Anschlussfinanzierung-Checkbox mitspeichern
  var d2anschl = document.getElementById('d2_anschl_enable');
  if (d2anschl) d['_d2_anschl_enable'] = d2anschl.checked;
  // V357-d1anschl-persist: eigene D1-Anschlussfinanzierung-Checkbox mitspeichern
  var d1anschl = document.getElementById('d1_anschl_enable');
  if (d1anschl) d['_d1_anschl_enable'] = d1anschl.checked;
  // V23: Mietentwicklungs-Toggle (NKM vs NKM+zE)
  var meIncZe = document.getElementById('me_inc_ze');
  if (meIncZe) d['_me_inc_ze'] = meIncZe.checked;
  /* v1312: Erbbaurecht-Schalter. Die Zahlen dazu laufen ueber FIELDS. */
  var erbCb = document.getElementById('erbpacht');
  if (erbCb) d['_erbpacht'] = erbCb.checked;
  var erbW = document.getElementById('erb_wert_ist_erb');
  if (erbW) d['_erb_wert_ist_erb'] = erbW.checked;
  /* v1433: Eigenkapital = Kaufnebenkosten */
  var ekNk = document.getElementById('ek_ist_nk');
  if (ekNk) d['_ek_ist_nk'] = ekNk.checked;
  /* v3018a · Bausteine im PDF je Objekt (Marcel 28.10.2026: „ja, sollen gemerkt werden").
     Gespeichert wird nur, was AUS ist, und nur wenn etwas aus ist: ein Altobjekt ohne
     das Feld liest sich als „alle an" und bekommt beim Laden kein neues Feld - der
     Datensatz bleibt gleich, nichts loest ein Speichern aus. */
  try {
    var _pbAus = _dpPdfBausteineAus();
    /* v3018b · hatte das Objekt das Feld schon, geht auch „alle an“ als [] mit - sonst behielt der
       Server die alte Abwahl (gemessen Teststr. 6: alle wieder an, gespeichert, DB unverändert) */
    if (_pbAus.length || window._dpPbHatFeld) d._pdf_bausteine_aus = _pbAus;
  } catch (e) {}
  /* v1448: Einheitenliste des Mehrfamilienhauses (mfh-einheiten.js) */
  if (window._dpMfh && window._dpMfh.einheiten && window._dpMfh.einheiten.length) d._mfh = window._dpMfh;
  /* v2068: das Ergebnis des RND-Wizards (deal-action.js). Gleiches
     Muster wie `_mfh` - es haengt an einem Fenster-Merker, nicht an
     einem Formularfeld, und war deshalb nach dem Schliessen des
     Fensters weg. `afa_rnd_jahre` bleibt unberuehrt: das ist die
     EINGABE des Nutzers, dies hier der VORSCHLAG des Wizards. */
  if (window._dpRnd && window._dpRnd.rnd_jahre) d._rnd = window._dpRnd;
  /* v2430: das letzte Potenzial-Ergebnis (Ertragswert je Stufe) samt Pruefwert -
     fuer PDF, Pilot-Analyse und Portfolio-Pilot ohne neuen Abruf. */
  if (window._dpPotenzial && window._dpPotenzial.ergebnis) d._potenzial = window._dpPotenzial;
  /* v3158 · Marcel 03.11.2026: „die Werte, die wir abgerufen haben, pro Objekt auch abspeichern … Kappungsgrenzen,
     Mietpreisbremse … dass das mit rübergeht für jedes Objekt". _marktdaten = { zensus, kappung, mietpreisbremse,
     marktmiete } je mit Stand; gesetzt von potenzial.js und mb-abgleich.js über dpMarktdatenMerken(). */
  try { if (window._dpMarktdaten && window._dpMarktdaten.fuer && window._dpMarktdaten.fuer === window._currentObjKey) d._marktdaten = window._dpMarktdaten; } catch (e) {}
  /* v3159 · Protokoll Portfolio-Strategie 03.11.2026 (P2): einheiten[].soll_berechnet - die Soll-Miete je Einheit
     nach § 558 (Kappung, Vergleichsmiete, Termine verlangbar/wirksam, Sperrfrist) und die Umlage § 559, wie die App
     sie zeigt. Dieselbe Zusammenstellung wie im Reiter (DpPotenzial.modell -> Kern sollFuer), keine zweite Rechnung. */
  try {
    if (window.DpPotenzial && typeof window.DpPotenzial.modell === 'function') {
      var _pm = window.DpPotenzial.modell(), _ws = (_pm && _pm.wohnungen) || [];
      if (_ws.length) d._soll_einheiten = { stand: new Date().toISOString().slice(0, 10), einheiten: _ws.map(function (w) {
        var so = w.soll || {}, te = so.termine || {}, u = so.umlage559 || null;
        var um = u && u.monat > 0 ? u.monat : 0;
        return { nr: w.nr || null, lage: w.lage || null, art: w.art || null, wfl: w.wfl || null, status: w.status || null,
          ist_monat: w.ist != null ? w.ist : null,
          soll_monat: so.miete != null ? so.miete : null,
          /* v3244 · § 558 nur, wo § 558 gilt (Kern teil558): bei Staffel/Index/Gewerbe = Ist; die vertragliche
             Erhöhung steht getrennt in soll_vertrag_monat (Prüfer-Befund 09.11.2026, Gohliser Str. 42, Parkstr. 9) */
          soll558_monat: so.miete != null ? (window.DpPotenzial.soll558 ? window.DpPotenzial.soll558(w) : Math.max(w.ist || 0, so.miete - um)) : null,
          soll_vertrag_monat: so.vertrag && so.vertrag_monat > 0 ? so.vertrag_monat : null,
          vertrag_text: so.vertrag ? (so.vertrag_text || so.grund || null) : null,
          vgl_qm: so.vgl_qm || null, vgl_herkunft: so.vgl_herkunft || null,
          /* v3246 · Art der Quelle ('eigen' | 'mietspiegel_qualifiziert' | 'mietspiegel_einfach' | 'mietpreisuebersicht' |
             'angebot_abschlag'), ihre Hinweise, der Mietspiegel mit Spanne und Wahl; eigene Soll über der Kappungsgrenze */
          vgl_quelle_art: so.vgl_quelle_art || null, vgl_hinweise: so.vgl_hinweise || [],
          ms: so.ms ? { art: so.ms.art, unten: so.ms.unten, mittel: so.ms.mittel, oben: so.ms.oben, wahl: so.ms.wahl, genutzt: so.ms.genutzt,
            stand: so.ms.stand, gueltig_bis: so.ms.gueltig_bis, veraltet: !!so.ms.veraltet, url: so.ms.url, quelle: so.ms.quelle } : null,
          eigen_soll_monat: so.eigen_soll || null, ueber_kappung_monat: so.ueber_kappung || null, ueber_vergleichsmiete_monat: so.ueber_vergleichsmiete || null,   /* v3249 */
          umlage559: u, grenze: so.grenze || null, herkunft: so.herkunft || null,
          verlangbar_ab: so.verlangbar_ab || te.verlangbar_ab || null, wirksam_ab: so.ab || te.wirksam_ab || null,
          termine_text: so.ab_text || te.text || null, sperre: te.sperre || null, hinweise: so.hinweise || [],
          vertrag: so.vertrag || null, mv_art: w.mv_art || null, letzte: w.letzte || null, letzte_betrag: w.letzte_betrag || null,
          ziel_monat: w.ziel != null ? w.ziel : null, ziel_qm: w.ziel_qm || null, ziel_wann: w.ziel_wann || null,
          /* v3161 · Protokoll P2: Massnahmen mit aufgeloestem Gewerk (Katalog potenzial.js) */
          massnahmen: (Array.isArray(w.massnahmen) ? w.massnahmen : []).map(function (x) {
            var kk = (x && x.id && window.DpPotenzial.katalog) ? window.DpPotenzial.katalog(x.id) : null;
            return { id: x.id || null, t: x.t || null, k: x.k != null ? x.k : null, bewohnt: !!x.bewohnt, erh: x.erh != null ? x.erh : null,
              gewerk: kk ? kk.gewerk : null, gewerk_text: kk ? kk.t : null };
          }) };
      }) };
    }
  } catch (e) {}
  /* v2214 · DIE JAHRESWERTE DER ANLAGE V (tax.js _taxYearlyOverrides).
     Gemessen 14.10.2026: sie lebten NUR im Fenster. Kein Ladeweg stellte sie
     wieder her, beim Objektwechsel wanderten sie ins naechste Objekt, und nach
     einem Neuladen waren sie weg - das naechste Speichern ueberschrieb dann
     die Zeitreihe auf dem Server (Gohliser 2029: 40.000 EUR Erhaltungsaufwand
     -> 0,00). Jetzt reisen sie im Objekt mit, gleiches Muster wie `_mfh`. */
  try {
    var _tyo = window._taxYearlyOverrides;
    if (_tyo && typeof _tyo === 'object') {
      var _tyoSauber = {};
      Object.keys(_tyo).forEach(function (yk) {
        var e = _tyo[yk]; if (!e || typeof e !== 'object') return;
        var felder = Object.keys(e).filter(function (f) { return typeof e[f] === 'number' && isFinite(e[f]); });
        if (felder.length) { _tyoSauber[yk] = {}; felder.forEach(function (f) { _tyoSauber[yk][f] = e[f]; }); }
      });
      /* v3154h · IMMER schreiben, auch leer. Gemessen: wurde der letzte Jahreswert entfernt (Zurücknehmen im
         Verlauf, ebenso von Hand im Reiter Steuer), fehlte das Feld beim Speichern - und der alte Stand blieb
         auf dem Server stehen; nach dem Neuladen waren die Werte wieder da. */
      d._tax_overrides = _tyoSauber;
    }
  } catch (e) {}
  /* v2030: der eingefrorene Ankauf-Stand (ankauf.js). Gleiches Muster
     wie `_mfh` - der Zustand haengt an einem Fenster-Merker, nicht an
     einem zweiten Ladeweg. `daten` wird mitgeschrieben, aber NIE hier
     erzeugt: das macht `DealPilotAnkauf.festschreiben()`. */
  /* v2164 · Marcel am 13.10.2026: „Objekte, die im Bestand sind, koennen nur
     gewonnen sein." Der Stand ist AKTIV nur bei gewonnen. Geht ein Objekt
     zurueck auf offen/verloren, RUHT er (`_ankauf_ruhend`) - geloescht wird
     nichts, und beim erneuten Gewinnen ist er wieder da (storage.js Laden). */
  if (window._dpAnkauf && window._dpAnkauf.daten) {
    var _ankWon = (document.getElementById('_deal_won_state') || {}).value === 'true';
    if (_ankWon) d._ankauf = window._dpAnkauf; else d._ankauf_ruhend = window._dpAnkauf;
  } else if (window._dpAnkaufRuhend && window._dpAnkaufRuhend.daten) {
    /* v2239: ein RUHENDER Stand (Objekt geladen als offen/verloren) reist
       mit. Vorher setzte das Laden `_dpAnkauf` auf null, und das naechste
       Speichern schrieb weder `_ankauf` noch `_ankauf_ruhend` - der Stand
       war geloescht, entgegen dem Kommentar oben. */
    d._ankauf_ruhend = window._dpAnkaufRuhend;
  }
  // V63.99: Küche-im-Kaufpreis-Checkbox
  /* V291.1-storage-cleanup: kueche_im_kp-Checkbox entfernt — kein Save mehr nötig */
  // BWK mode
  d['_bwk_mode'] = window._bwkMode || 'detail';
  d['_bwk_pct_mode'] = window._bwkPctMode || 'nkm';
  // V23: Objekt-Sequenznummer (Schema "JJJJ-NNN") — bleibt persistent über alle Edits
  // V63.25: Marker setzen ob ein echter Investor Deal Score 2.0 berechnet wurde.
  // Das brauchen wir damit die Sidebar-Karte das Investor-Sternchen NUR zeigt
  // wenn (a) Plan investor/pro ist UND (b) der User die DS2-Pflichtfelder ausgefüllt hat.
  // v403-ds2-gate: DS2 gilt als "berechnet", wenn die KPI-Vollständigkeit dieselbe
  // Schwelle erreicht wie der Header (renderDealScore2): getKpiCompleteness >= MIN (Default 70%).
  // Vorher: starre "3 von 5 ds2_-Felder" -> wich vom Header ab (Header 76 / Kachel 52).
  d._ds2_computed = _dpDs2Available();
  // Plan-Feature-Check: hat der User überhaupt Zugriff auf DS2?
  if (window.DealPilotConfig && DealPilotConfig.pricing && typeof DealPilotConfig.pricing.hasFeature === 'function') {
    d._has_ds2_feature = DealPilotConfig.pricing.hasFeature('deal_score_v2');
  } else {
    d._has_ds2_feature = false;
  }
  // V63.26: Beide Scores beim Save persistieren — verhindert dass Karten und
  // Tab Kennzahlen unterschiedliche Zahlen zeigen weil Karte mit Listen-Endpoint-Werten
  // (bmy/dscr) eine vereinfachte computeFromKpis macht und Tab Kennzahlen mit allen
  // State.kpis. Beide Scores werden beim Speichern kalkuliert und im data-Blob abgelegt.
  try {
    if (typeof DealScore !== 'undefined' && typeof DealScore.compute === 'function') {
      var _dpRes = DealScore.compute();
      if (_dpRes && _dpRes.score) d._dealpilot_score = Math.round(_dpRes.score);
      if (_dpRes && _dpRes.categories) d._dp_categories = _dpRes.categories;
    }
  } catch(e) {}
  try {
    /* v5670 · Marktbericht des Objekts noch nicht geladen: den Investor Deal Score NICHT neu stempeln, sondern den
       gespeicherten behalten (wert-zielbild.js bereit()). Sobald der Bericht da ist, speichert _dpScoreNachBericht nach. */
    var _wzB = window.DpWertZielbild && typeof DpWertZielbild.bereit === 'function' ? DpWertZielbild.bereit() : true;
    if (!_wzB) {
      var _alt = window._currentObjData || {};
      if (_alt._ds2_score != null) d._ds2_score = _alt._ds2_score;
      if (_alt._ds2_categories) d._ds2_categories = _alt._ds2_categories;
      try { _dpScoreNachBericht(); } catch (e) {}
    } else if (window.DealScore2 && typeof window._buildDeal2FromState === 'function' && d._ds2_computed) {
      var _ds2Deal = window._buildDeal2FromState();
      var _ds2Res = window.DealScore2.compute(_ds2Deal);
      if (_ds2Res && _ds2Res.score) d._ds2_score = Math.round(_ds2Res.score);
      if (_ds2Res && _ds2Res.categories) d._ds2_categories = _ds2Res.categories;
    }
  } catch(e) {}
  /* v3016p · Marcel 28.10.2026: „der Investor Deal Score darf kein Ergebnis zeigen, wenn nicht
     genug Werte zur Verfügung stehen.“ Kopfleiste und Reiter sperrten schon unter 70 % der
     24 KPIs (calc.js V63, dealscore2-ui.js) - gespeichert und auf der Objektkarte gezeigt wurde
     der Score trotzdem (gemessen: Lindenallee 14 mit 10/24 KPIs). Unter der Schwelle wird
     KEIN Score gespeichert; die Vollständigkeit steht dabei, damit jeder Leser sie sieht. */
  try {
    var _vq = window.dpScoreVollstaendigkeit ? window.dpScoreVollstaendigkeit() : null;
    if (_vq) {
      d._kpi_vollstaendig = _vq.percent;
      if (!_vq.belastbar) { d._ds2_score = null; d._dealpilot_score = null; }
    }
  } catch (e) {}

  if (window._currentObjSeq) d['_obj_seq'] = window._currentObjSeq;
  // V104: Deal-Won-Status aus Hidden-Input im Tab Deal-Aktion lesen
  //       (oder aus dem aktuell geladenen Objekt übernehmen wenn Tab nicht gerendert)
  var wonEl = document.getElementById('_deal_won_state');
  if (wonEl) {
    d._deal_won = (wonEl.value === 'true');
    // V248-03: Lost-Flag analog
    var lostEl = document.getElementById('_deal_lost_state');
    if (lostEl) d._deal_lost = (lostEl.value === 'true');
    var wonAtEl = document.getElementById('_deal_won_at_state');
    if (wonAtEl && wonAtEl.value) d._deal_won_at = wonAtEl.value;
  } else if (window._currentObjData && typeof window._currentObjData._deal_won !== 'undefined') {
    // Tab nicht gerendert → Wert aus dem zuletzt geladenen Objekt übernehmen (kein Verlust)
    d._deal_won = !!window._currentObjData._deal_won;
    if (window._currentObjData._deal_won_at) d._deal_won_at = window._currentObjData._deal_won_at;
  }
  // Summary fields for backend indexing
  /* v3313 · ohne Adresse traegt das Kuerzel den Namen (Deal-Check vom TT.MM., dealcheck-uebernahme.js) */
  d._name = [g('str'), g('hnr'), g('ort')].filter(Boolean).join(' ') || String(g('kuerzel') || '').trim() || 'Unbenannt';
  d._at = new Date().toISOString();
  d._v = '9.0';
  // Snapshot key KPIs for backend indexing
  /* v1814 · NUR MIT PASSENDER HERKUNFT. `State.kpis._fuer` traegt den
     Objektschluessel, fuer den gerechnet wurde (calc.js). Stimmt er nicht
     mit dem geladenen Objekt ueberein, wird NICHT gestempelt — dann
     stehen keine Kennzahlen am Datensatz, und das ist richtiger als die
     eines anderen Hauses.

       > Eine Luecke sieht man. Eine falsche Zahl nicht. */
  var _kpiPasst = (typeof State !== 'undefined' && State.kpis)
    && (State.kpis._fuer === undefined
        || String(State.kpis._fuer || '') === String(window._currentObjKey || ''));
  if (!_kpiPasst && typeof State !== 'undefined' && State.kpis) {
    console.warn('[storage v1814] Kennzahlen NICHT gestempelt: gerechnet fuer '
      + State.kpis._fuer + ', geladen ist ' + window._currentObjKey);
    /* Was schon am Objekt steht, bleibt — es ist aelter, aber es gehoert
       diesem Objekt. Ueberschrieben wird nur mit einer passenden Rechnung. */
    ['_kpis_bmy','_kpis_cf_ns','_kpis_cf_vs','_kpis_dscr','_kpis_dscr_art' /* v3031 */,'_kpis_ltv','_kpis_bwk_y','_kpis_miete_j','_kpis_nmy',
     /* v1898: die zwei neuen Bewirtschaftungs-Kennzahlen gehoeren in DIESE
        Rettungsliste. Sie steht hier, weil collectData() ein frisches {} aus
        der FIELDS-Whitelist baut und das Backend `data` als VOLLEN Ersatz
        setzt — ein Feld, das hier fehlt, ist nach dem naechsten Speichern
        eines FREMDEN Objekts weg. */
     '_kpis_bwk_nul_y','_kpis_bwk_nul_st_y',
     /* v3161 */ '_kpis_rs_bindung','_kpis_anschl_rate','_kpis_bindung_ende','_kpis_bsv_luecke',
     /* v3198 */ '_kpis_afa_geb_basis','_kpis_afa_satz','_kpis_afa_methode',
     /* v3314 */ '_kpis_steuerjahr','_steuer_vorlaeufig']
      .forEach(function (f) {
        if (window._currentObjData && window._currentObjData[f] != null) d[f] = window._currentObjData[f];
      });
  }
  if (_kpiPasst) {
    d._kpis_bmy = State.kpis.bmy;
    /* v3314 · N157 (2) · SPEICHERN OHNE STEUERGRUNDLAGEN SCHREIBT KEINE ZU GUTE ZAHL.
       Gemessen 11.11.2026: ohne Steuerzeitraeume und Snapshots der uebrigen Objekte wurde
       Westerfeldstr. mit 10.185,16 statt 6.007,91 (bzw. 7.727) gespeichert. saveObj wartet
       zuerst auf die Grundlagen; kommt es trotzdem zum Speichern (Laden gescheitert), bleibt
       der vorhandene Wert stehen. Ohne vorhandenen Wert wird die Zahl als vorlaeufig markiert. */
    var _stVorl = !!State.kpis.steuer_vorlaeufig;
    var _altO = window._currentObjData || {};
    if (_stVorl && _altO._kpis_cf_ns != null && !_altO._steuer_vorlaeufig) {
      d._kpis_cf_ns = _altO._kpis_cf_ns;
      if (_altO._kpis_steuerjahr != null) d._kpis_steuerjahr = _altO._kpis_steuerjahr;
      try { console.warn('[storage v3314] Steuergrundlagen nicht geladen - _kpis_cf_ns bleibt ' + _altO._kpis_cf_ns + ' (vorlaeufig gerechnet: ' + State.kpis.cf_ns + ')'); } catch (e) {}
    } else {
      d._kpis_cf_ns = State.kpis.cf_ns;
      if (_stVorl) d._steuer_vorlaeufig = { seit: new Date().toISOString(), grund: (window.DpSteuerGrundlagen && DpSteuerGrundlagen.grund) ? DpSteuerGrundlagen.grund() : 'nicht geladen' };
      if (State.kpis.steuerjahr) d._kpis_steuerjahr = State.kpis.steuerjahr;   /* v3314: Jahr der Steuer in _kpis_cf_ns */
    }
    d._kpis_cf_vs = State.kpis.cf_op;  /* v487-cfvs: CF vor Steuer (Jahr) fuers Cockpit */
    d._kpis_dscr = State.kpis.dscr;
    d._kpis_dscr_art = 'netto';         /* v3031: DSCR ist netto (Reinertrag / Kapitaldienst) */
    d._kpis_ltv = State.kpis.ltv;       // V110: LTV mitspeichern für Sidebar-Toggle DSCR↔LTV
    d._wert_anker = (State.wert_anker && State.wert_anker.wert > 0) ? { wert: State.wert_anker.wert, art: State.wert_anker.art || null, datum: State.wert_anker.datum || null } : null;   /* v4420 · maßgebender Objektwert für den Score im Backend (objektRechnung.js) */
    /* v3161 · Protokoll Portfolio-Strategie 03.11.2026 (P3): Restschuld am Ende der Zinsbindung, Anschlussrate,
       Bindungsende und Bauspar-Luecke - aus derselben Rechnung wie der Reiter Finanzierung (calc.js). */
    if (isFinite(State.rs)) d._kpis_rs_bindung = Math.round(State.rs);
    if (isFinite(State.rs1)) d._kpis_rs1_bindung = Math.round(State.rs1);   /* v3980 · nur Darlehen I (Bankexport, F20) */
    if (isFinite(State.anschlRate)) d._kpis_anschl_rate = Math.round(State.anschlRate * 100) / 100;
    if (State.bindungsEnde) d._kpis_bindung_ende = State.bindungsEnde;
    /* v3198 · AfA-Grundlage (Gebaeude) aus calc.js - daraus rechnet der Export den Buchwert */
    if (State._afaStempel && isFinite(State._afaStempel.geb)) {
      d._kpis_afa_geb_basis = Math.round(State._afaStempel.geb);
      d._kpis_afa_satz = State._afaStempel.satz;
      d._kpis_afa_methode = State._afaStempel.methode || 'linear';
    }
    try { var _lc = State.bsvLifecycle; if (_lc && isFinite(_lc.luecke)) d._kpis_bsv_luecke = Math.round(_lc.luecke); } catch (e) {}
    /* v2931 · Jahresmiete und Nettomietrendite: ankauf.js (KENNZAHLEN), die
       Kartenrueckseite (doppelkarte.js) und der Portfolio-Export lesen beide
       Felder, geschrieben hat sie niemand - gemessen 23.10.2026, im Ankauf-
       Vergleich fehlten die zwei Zeilen still. */
    if (State.kpis.nkm_j != null && isFinite(State.kpis.nkm_j)) d._kpis_miete_j = State.kpis.nkm_j;
    if (State.kpis.nmy != null && isFinite(State.kpis.nmy)) d._kpis_nmy = State.kpis.nmy;
    d._kpis_bwk_y = (State.kpis && State.kpis.bwk != null) ? Math.abs(State.kpis.bwk) : 0; /*v899b-bwk: volle BWK Gesamt/Jahr (State.kpis.bwk) statt Y1-anteilig*/
    /* ── v1898 · DIE BEWIRTSCHAFTUNG, DIE DAS COCKPIT BRAUCHT ──────────────
     *
     * `_kpis_bwk_y` ist die GESAMT-Bewirtschaftung (umlagefaehig PLUS nicht
     * umlagefaehig). Fuer eine Projektion, die sie von der Miete abzieht, ist
     * das die falsche Zahl: den umlagefaehigen Teil zahlt der Mieter.
     * Gemessen am 06.10.2026 auf Staging: dashboard.js:758 las zwei
     * Feldnamen, die es NIRGENDS gibt (`bwk_j`, `bewirtschaftung_j` — 0 von
     * 20 Objekten), und fiel immer auf `mieteJ * 0.2` zurueck. Das Cockpit
     * zeigte 57.845 EUR Bewirtschaftung, wo der Objekt-Reiter 16 % rechnet.
     *
     * Deshalb zwei neue Zahlen, nicht eine:
     *   `_kpis_bwk_nul_y`    — nicht umlagefaehig, MIT Mietausfallwagnis.
     *                          Das ist der CASHFLOW-Abzug (calc.js `bwk_cf`).
     *   `_kpis_bwk_nul_st_y` — dieselbe Zahl OHNE Wagnis. Das ist der
     *                          STEUER-Abzug (calc.js `nul_st`).
     * Genau diese Trennung macht calc.js seit v1898 im Objekt-Reiter; eine
     * einzige Zahl im Cockpit wuerde sie dort wieder einreissen.
     *
     * `Number(null)` ist 0 und bestaende `isFinite` — darum wird auf
     * ABWESENHEIT geprueft. Eine Bewirtschaftung von 0 ist eine Angabe,
     * `undefined` ist keine, und nur im zweiten Fall darf das Cockpit
     * schaetzen. */
    if (State.kpis && State.kpis.bwk_nul != null && isFinite(State.kpis.bwk_nul)) {
      d._kpis_bwk_nul_y = Math.abs(State.kpis.bwk_nul);
    }
    if (State.kpis && State.kpis.bwk_nul_st != null && isFinite(State.kpis.bwk_nul_st)) {
      d._kpis_bwk_nul_st_y = Math.abs(State.kpis.bwk_nul_st);
    }
  }
  // V276.6-snapshot-in-save: steuer_snapshot mitspeichern damit Backend wk-aggregate ihn sieht
  try {
    if (window._currentObjData && window._currentObjData.steuer_snapshot) {
      d.steuer_snapshot = window._currentObjData.steuer_snapshot;
    }
  } catch(_) {}
  /* v1134-FREMD-1 · Fremdfelder erhalten statt einzeln nachruesten.
   *
   * Gemessen, nicht vermutet: collectData() baut ein FRISCHES {} aus der
   * FIELDS-Whitelist, saveObj schickt body:{data:data}, und das Backend
   * setzt data = $9 als VOLLEN ERSATZ (objectService.update). Jeder
   * Schluessel, den die Whitelist nicht kennt, ist nach dem naechsten
   * Speichern im Hauptprogramm weg.
   *
   * Genau deshalb stehen hier drueber drei handgepflegte Rettungen —
   * ai_lage_cache (V187-h2), brw_ki_result (V191), steuer_snapshot
   * (V276.6). Drei Mal dasselbe Pflaster fuer je einen Schluessel.
   *
   * Betroffen sind vor allem die 38 Wertermittlungsfelder, die
   * _mbBuildObjData() im Marktbericht einsammelt (v1072/v1074/v1121):
   * Hinterland, NHK, die neun Gewerke, die fuenf Bauteile, Standardstufe.
   * Der Rueckweg wurde dort drei Mal repariert — und das Hauptprogramm
   * hat sie beim naechsten Speichern trotzdem wieder geloescht.
   *
   * Regel statt Liste: was am geladenen Objekt steht und die Whitelist
   * nicht erzeugt, bleibt stehen. Ein leeres Feld erzeugt d[id] = '' und
   * ist damit 'in d' — geleerte Felder werden also NICHT wiederbelebt.
   * window._currentObjData wird bei jedem loadData() gesetzt und von
   * newObj() auf {} zurueckgesetzt, kann also nichts vom Vorgaenger
   * mitschleppen. */
  try {
    var _alt = window._currentObjData;
    if (_alt && typeof _alt === 'object') {
      Object.keys(_alt).forEach(function (k) {
        if (!(k in d)) d[k] = _alt[k];
      });
    }
  } catch(_) {}
  return d;
}

function loadData(d) {
  // V104: Globale Referenz auf den aktuell geladenen Objekt-Datenblob —
  //       wird von collectData() und renderTab() für den Won-Status genutzt
  window._currentObjData = d || {};
  // V63.33 KRITISCHER FIX: Aufaddier-Felder die in calc.js zur GI/BWK summiert werden
  // MÜSSEN beim Objektwechsel zurückgesetzt werden — sonst behalten sie den Wert
  // vom vorherigen Objekt und verfälschen NMR/Cashflow.
  // Beispiel: Objekt A hat san=12000, Objekt B hat keinen san-Wert → ohne diesen Reset
  // bleibt san=12000 im DOM → GI von B = kp_B + nk_B + 12000 (falsch).
  var resetFields = [
    /* v2168: die gespeicherte Marktbericht- und AVM-Karte. Fehlten sie im
       geladenen Objekt, blieb die des VORIGEN stehen und wanderte beim
       naechsten Speichern mit. Gemessen am 13.10.2026: sieben Objekte auf
       Staging trugen dieselbe Karte (199.000 € fuer 95 m²) - am MFH
       Gohliser Str. 42 (1,68 Mio.) stand „234 €/m² · -88,2 %". */
    '_mb_state', '_avm_state',
    /* v2515: Herkunft der Lage-Felder (KI/Messung/eigen) - sonst erbt
       Objekt B die Kennzeichnung von A, und ein eigener Wert hiesse KI. */
    '_lage_herkunft',
    /* v3016: die Auswertung der Unterlagen gehoert zu GENAU einem Objekt */
    '_dok_auswertung', '_dok_eingang' /* v3120 */, '_ablage_ordner' /* v5660 */,
    /* v6420: Gültigkeit, Wärmeerzeuger und Energieträger des eingelesenen Energieausweises gehören zu GENAU einem Objekt */
    'ea_gueltig_bis', 'ea_bj_waermeerzeuger', 'ea_energietraeger',
    /* v3003a: die Wertangabe. svw_herkunft gibt es erst seit v2996 - aeltere Objekte
       tragen den Schluessel nicht und erbten die Herkunft des vorigen Objekts. */
    'svwert', 'bankval', 'svw_herkunft', 'bankval_migriert',
    /* v1958: ohne diesen Eintrag traegt Objekt B die Lageklasse von
       Objekt A weiter - und an ihr haengt eine Rechnung. */
    'lageklasse',
    'san', 'moebl',                              // GI-Aufschläge (calc.js Z.433)
    'umlagef', 'ze',                              // Mieten-Aufschläge (calc.js Z.509)
    'ze_stp_monat', 'ze_kueche_monat', 'ze_sonst_monat',   // v3670: Aufteilung von ze - sonst erbt Objekt B die Teile von A
    'ze_werb_monat', 'ze_funk_monat',              // v3800: Werbeflaeche, Antenne/Mobilfunk (Teile von ze)
    'av7h_art', 'av7h_basis', 'av7h_jahr',         // v3800b: erhoehte Absetzungen §§ 7h, 7i (sonst erbt Objekt B die Bescheinigung von A)
    'grundsteuer', 'ul_sonst',                    // BWK ul (calc.js Z.545)
    'eigen_r', 'mietausfall', 'mietausfall_alt' /* v3238 */, 'nul_sonst',        // BWK nul (calc.js Z.546)
    'weg_r',                                      // WEG-Rücklage (Info)
    'weg_su',                                     // v3092 N100: Sonderumlagen der WEG (sonst erbt Objekt B die Umlage von A)
    'hg_pos',                                     // v3860: Positionen des Wirtschaftsplans (sonst erbt Objekt B die Liste von A)
    'san_plan',                                   // v3214 N137: weitere Sanierungen (sonst erbt Objekt B die Liste von A)
    'darlehen_weitere',                           // v3215 W-17: weitere Darlehen (sonst erbt Objekt B die Darlehen von A)
    'd1_bank_rs', 'd1_bank_am', 'd1_bank_rate', 'd1_bind_bis', 'd2_bank_rs', 'd2_bank_am', 'd2_bank_rate', 'd2_bind_bis',   // v5440h5: Stand laut Bank (sonst erbt Objekt B den Stand von A)
    'd1_tf_mon', 'd1_kurs', 'd1_bz_frei', 'd1_bz_satz', 'd1_st_pct', 'd2_kurs', 'd2_bz_frei', 'd2_bz_satz', 'd2_st_pct', 'd2_tf_mon', 'd2_tz_pct', 'nk_gn_modus',   // v5250f2: tilgungsfrei und KfW-Zuschuss Darlehen II, Modus Notar/Grundbuch · v3992 · F6: tilgungsfrei (v3980 fehlte hier), Disagio, Bereitstellungszinsen, Sondertilgungsrecht
    /* v5840 · Testreihe B in der App 03.12.2026: ein per API angelegtes MFH in Leipzig ohne Bodenrichtwert erbte beim
       Laden die 1.200 €/m² des zuvor geöffneten Frankfurter Objekts und speicherte sie. Grundstück, Bodenrichtwert, MEA,
       Grundsteuerwert und Inventar haben im HTML keinen Vorgabewert (nur placeholder), ein Leeren ist also sicher. */
    'brw', 'gsfl', 'mea', 'grundsteuerwert',
    'inv_kueche', 'inv_moebel', 'inv_geraete', 'inv_pv', 'inv_stellplatz', 'inv_sonst',
    'kp1', 'kp2', 'kp3', 'kp4',                   // Sonderkosten (calc.js Z.545)
    'kp1l', 'kp2l', 'kp3l', 'kp4l',               // Sonderkosten Labels
    /* ── v1237 · Die Ueberfuehrungsfelder, dieselbe Falle zum dritten Mal ──
       V63.33 hat sie fuer die Aufaddier-Felder behoben, v1136-WMTAB-1 fuer
       die Wertermittlung — fuer die Ueberfuehrung nicht.

       Gemessen am 04.09.2026: `2026-1004` war in der Datenbank sauber
       (kein ueberf_ende, kein Link), im Formular stand trotzdem
       `ueberf_ende = 2026-01-01` — der Wert des zuvor geladenen Objekts.
       Die Vorpruefung aus v1234 hat die Ueberfuehrung daraufhin
       verweigert: „bereits ueberfuehrt und zum 01.01.2026 eingefroren."
       Ohne diese Sperre waere der falsche Stichtag mitgespeichert worden.

       `halter` steht bewusst NICHT hier: das ist ein <select> mit
       'privat' als sinnvollem Standard, den renderHalterOptions() setzt.
       Ein leerer Wert waere dort schlechter als der Standard. */
    'halter_seit', 'obj_herkunft',
    'verkehrswert_ueberf', 'ueberf_preis', 'gesellschafterdarlehen',
    'ueberf_restschuld', 'ueberf_rest_zins',
    'ueberf_ende', '_ueberf_link', 'ueberf_daten',
    /* v2430: sonst erbt Objekt B Soll-Miete, Zielbild und Massnahmen von A */
    'zb_soll_qm', 'zb_soll_ab', 'zb_vgl_qm', 'zb_ziel_qm', 'zb_ziel_wann', 'zb_massnahmen', 'zb_fertig_jahr',
    'zb_markt_qm', 'san_ausgefuehrt',   /* v2988: sonst erbt Objekt B das Ausfuehrungsdatum von A */
    'zb_ziel_bremse', 'zb_bremse_ausnahme',   /* v3312: sonst erbt Objekt B Begrenzung und Ausnahme von A */
    'ms_art', 'ms_unten', 'ms_mittel', 'ms_oben', 'ms_stand', 'ms_url', 'ms_wahl', 'ms_lage', 'ms_ausst', 'ms_merk' /* v3880 */,   /* v3246: sonst erbt Objekt B den Mietspiegel von A */
    /* v2660: der Mietvertrag am Objekt - fehlte er im geladenen Objekt, erbte B Vertragsart,
       Daten, Befristung und Kuendigungsverzicht von A und schrieb sie beim Speichern mit */
    'mv_art', 'mv_beginn', 'mv_letzte_erhoehung', 'mv_letzte_erhoehung_betrag',
    'mv_befristet_bis', 'mv_kuendigungsverzicht_bis', 'mv_abw_jahre',
    'mv_naechste_anpassung', 'mv_erhoehung_wert', 'mv_erhoehung_art', 'mv_rhythmus_jahre', 'mv_stufen_offen', 'mv_index_basis', 'mv_index_aktuell', 'mv_index_aktuell_monat',   /* v6310 */
    '_besichtigung',   /* v5020: sonst erbt Objekt B die Haken und Notizen der Besichtigung von A */
    /* v6610 flurstueck-1: gemessen headless 08.12.2026 - Objekt B (Leipzig, ohne Flurangaben) zeigte das Flurstueck
       von Objekt A und haette es beim Speichern mitgeschrieben. Dieselbe Falle wie v1237/v2430. */
    'gemarkung', 'flur', 'flurstueck',
    '_nutzung',        /* v5120ii6: sonst erbt Objekt B die Nutzung von A */
    '_haus_score',     /* v5270f4: sonst erbt Objekt B den Haus-Score von A */
    'nk_vorauszahlung', '_vivi',   /* v3950: sonst erbt Objekt B die Vorauszahlung und die ViVi-Verknuepfung von A */
    '_mb_uebernahme',   /* v6640: sonst gilt der übernommene Bericht von A an Objekt B als übernommen, und B wird nie gefragt */
    '_mb_ausgeblendet', /* v6690: sonst blendet Objekt B die Berichte aus, die an A ausgeblendet wurden */
    /* v3073: sonst erbt ein Bestandsobjekt ohne Detailgrad den des vorigen Objekts (leer = Experte) */
    'dp_stufe'
  ].concat(WM_FIELDS);  /* v1136-WMTAB-1: dieselbe Falle, siehe Kommentar an WM_FIELDS */
  resetFields.forEach(function(id) {
    var e = document.getElementById(id);
    if (e) e.value = '';
  });
  /* v5890 · Testreihe B Rest 03.12.2026: die Statuszeile unter dem Bodenrichtwert (#brw-ai-status) ist kein
     Feld und blieb beim Objektwechsel stehen. Gemessen: Dresden abgerufen („600 €/m², Zone 61213170"), dann
     ein Leipziger MFH ohne Bodenrichtwert geladen, die Zeile und die Kachel im Reiter Objekt (objekt-reiter.js
     brwZeile liest sie als Herkunft) nannten weiter die Dresdner Zone. Die Herkunft gehoert dem Abruf. */
  (function () { var s = document.getElementById('brw-ai-status'); if (s) { s.textContent = ''; s.className = 'brw-ai-status'; } })();
  FIELDS.forEach(function(id) {
    var e = document.getElementById(id);
    if (!e || d[id] === undefined) return;
    if (e.type === 'checkbox') {
      /* v1815 · Den HAKEN setzen, nicht das Attribut.
       *
       * ALTBESTAND: bis v1814 wurde "on" gespeichert, OHNE Ruecksicht auf
       * den Haken — bei allen 18 Objekten auf Staging steht es. Diese "on"
       * bedeuten NICHTS. Sie jetzt als "angehakt" zu lesen, wuerde bei
       * jedem Altobjekt eine steuerliche Annahme aktivieren, die niemand
       * getroffen hat.
       *
       *   > Eine Angabe ohne Aussage darf nicht nachtraeglich zur
       *   > Zustimmung werden. Lieber die Luecke als eine erfundene
       *   > Entscheidung — bei Steuern erst recht.
       *
       * Darum gilt nur echtes true/false. Ab jetzt wird die Wahrheit
       * geschrieben, und ab dann traegt sie. */
      e.checked = (d[id] === true || d[id] === 'true');
      return;
    }
    e.value = d[id];
  });
  // V187-h2: KI-Lage-Cache aus data ins currentDeal-Object übernehmen
  try {
    if (typeof window.currentDeal !== 'object' || !window.currentDeal) window.currentDeal = {};
    if (d.ai_lage_cache && typeof d.ai_lage_cache === 'object') {
      window.currentDeal.ai_lage_cache = d.ai_lage_cache;
    } else {
      delete window.currentDeal.ai_lage_cache;
    }
  } catch(e){}
  // V191: BRW-KI-Result pro Objekt wiederherstellen (oder clearen wenn neues Objekt ohne)
  try {
    if (d.brw_ki_result && typeof d.brw_ki_result === 'object' && d.brw_ki_result.value) {
      window.currentDeal.brw_ki_result = d.brw_ki_result;
      /* v3030: alte KI-Schätzungen werden nicht mehr angezeigt (Daten bleiben erhalten) */
      if (window.DealPilotBrw && typeof window.DealPilotBrw.clearResult === 'function') {
        window.DealPilotBrw.clearResult();
      }
    } else {
      // Kein Result gespeichert → Card clearen (sonst zeigt sich altes Objekt)
      delete window.currentDeal.brw_ki_result;
      if (window.DealPilotBrw && typeof window.DealPilotBrw.clearResult === 'function') {
        window.DealPilotBrw.clearResult();
      }
    }
  } catch(e){ console.warn('[brw] load failed:', e); }
  if (d._d2_enabled !== undefined) {
    var cb = document.getElementById('d2_enable');
    if (cb) { cb.checked = d._d2_enabled; if (typeof toggleD2 === 'function') toggleD2(); }
  }
  // V354b-d2anschl-persist: D2-Anschluss-Checkbox + Feld-Sichtbarkeit wiederherstellen
  if (d._d2_anschl_enable !== undefined) {
    var cbAn = document.getElementById('d2_anschl_enable');
    if (cbAn) {
      cbAn.checked = d._d2_anschl_enable;
      var anFields = document.getElementById('d2_anschl_fields');
      if (anFields) anFields.style.display = cbAn.checked ? '' : 'none';
    }
  }
  // V357-d1anschl-persist: D1-Anschluss-Checkbox + Feld-Sichtbarkeit wiederherstellen
  if (d._d1_anschl_enable !== undefined) {
    var cbAn1 = document.getElementById('d1_anschl_enable');
    if (cbAn1) {
      cbAn1.checked = d._d1_anschl_enable;
      var anFields1 = document.getElementById('d1_anschl_fields');
      if (anFields1) anFields1.style.display = cbAn1.checked ? '' : 'none';
    }
  }
  /* v1433: Eigenkapital = Kaufnebenkosten. Alte Objekte kennen den Schalter
     nicht - dann AUS, sonst erbte ein geladenes Objekt den Haken des vorigen. */
  var ekNkL = document.getElementById('ek_ist_nk');
  if (ekNkL) ekNkL.checked = !!d._ek_ist_nk;
  /* v3018a · Bausteine im PDF: fehlt das Feld, sind alle an (sonst erbte das Objekt die Haken des vorigen) */
  _dpPdfBausteineSetzen(d._pdf_bausteine_aus);
  window._dpPbHatFeld = Array.isArray(d._pdf_bausteine_aus);   /* v3018b */
  /* v1448: Einheitenliste - fehlt sie, ist sie leer (sonst erbte das Objekt die des vorigen) */
  window._dpMfh = (d._mfh && Array.isArray(d._mfh.einheiten)) ? d._mfh : null;
  /* v5290f5 · künftige Erhöhung stand als „Letzte Erhöhung“ (Altbestand), mieterhoehungen.js */
  try { if (window._dpMfh && window.DpErhoehungen && window.DpErhoehungen.kuenftigeLetzteBereinigen) window._dpMfh.einheiten.forEach(function (e) { window.DpErhoehungen.kuenftigeLetzteBereinigen(e); }); } catch (eK) {}
  /* v5370f6 · fällige Staffelstufen werden Ist (§ 557a BGB), nicht in der Ankauf-Ansicht */
  try { var _aaS = window.DealPilotAnkaufAnsicht; if (window._dpMfh && window.DpErhoehungen && window.DpErhoehungen.staffelFaelligUebernehmen && !(_aaS && _aaS.aktiv && _aaS.aktiv())) {
    /* deutsch lesen: das Feld nkm steht als „5.389“ im Objekt (Punkt = Tausender, FALLEN punkt-ist-kein-tausender) */
    var _zS = function (v) { var s = String(v == null ? '' : v).trim(); var n = typeof window.parseDe === 'function' ? window.parseDe(s) : parseFloat(s.replace(/\./g, '').replace(',', '.')); return isFinite(n) ? n : 0; }, _dS = 0;
    window._dpMfh.einheiten.forEach(function (e) { var vor = _zS(e.ist); if (window.DpErhoehungen.staffelFaelligUebernehmen(e)) _dS += _zS(e.ist) - vor; });
    /* die Kaltmiete des Objekts ist die Summe der Wohnungen (mfh-einheiten.js uebernehmen): sie steigt mit */
    /* d wird mitgeändert: ein zweiter loadData mit demselben Objekt (dessen Wohnungen schon 810 tragen) setzt sonst das Feld aus d.nkm zurück */
    var _nkS = document.getElementById('nkm'); if (_dS > 0 && _nkS && _zS(_nkS.value) > 0) { _nkS.value = (Math.round((_zS(_nkS.value) + _dS) * 100) / 100).toLocaleString('de-DE', { maximumFractionDigits: 2 }); try { d.nkm = _nkS.value; } catch (eD) {} }
  } } catch (eS) {}
  /* v2068: RND-Ergebnis. Fehlt es, ist es NULL - sonst erbte das
     geladene Objekt die Restnutzungsdauer des vorigen, und zwar eine,
     die zu seinen Bauteilen gar nicht passt. */
  window._dpRnd = (d._rnd && d._rnd.rnd_jahre) ? d._rnd : null;
  /* v2430: Potenzial-Ergebnis. Fehlt es, ist es NULL (versteckte-felder-erben). */
  window._dpPotenzial = (d._potenzial && d._potenzial.ergebnis) ? d._potenzial : null;
  window._dpMarktdaten = (d._marktdaten && typeof d._marktdaten === 'object') ? d._marktdaten : null;   /* v3158 */
  try { if (window._dpMarktdaten) window._dpMarktdaten.fuer = window._currentObjKey || window._dpMarktdaten.fuer || null; } catch (e) {}
  /* v2214: Jahreswerte der Anlage V. Fehlen sie, sind sie LEER - sonst erbte
     das geladene Objekt die Eingaben des vorigen (gemessen). */
  try {
    window._taxYearlyOverrides = (d._tax_overrides && typeof d._tax_overrides === 'object')
      ? JSON.parse(JSON.stringify(d._tax_overrides)) : {};
  } catch (e) { window._taxYearlyOverrides = {}; }
  /* v2030: Ankauf-Stand. Fehlt er, ist er NULL - sonst erbte das
     geladene Objekt den Stand des vorigen, und zwar einen, der auf
     eine fremde Adresse zeigt. */
  window._dpAnkauf = (d._ankauf && d._ankauf.daten) ? d._ankauf
    : ((d._deal_won && d._ankauf_ruhend && d._ankauf_ruhend.daten) ? d._ankauf_ruhend : null);   /* v2164 */
  /* v2239: nicht gewonnen -> der ruhende Stand bleibt als eigener Merker
     erhalten (collectData reicht ihn durch, ankauf.js holt ihn beim
     erneuten Gewinnen zurueck statt neu einzufrieren). */
  window._dpAnkaufRuhend = (!window._dpAnkauf && d._ankauf_ruhend && d._ankauf_ruhend.daten) ? d._ankauf_ruhend : null;
  // V23: Mietentwicklungs-Toggle wiederherstellen
  if (d._me_inc_ze !== undefined) {
    var meCb = document.getElementById('me_inc_ze');
    if (meCb) meCb.checked = !!d._me_inc_ze;
  }
  /* v1312: Erbbaurecht-Schalter zurueckholen. sync() klappt den Koerper
     auf und rechnet den Abschlag neu - ohne change-Ereignis passiert das
     sonst nicht, und der Block bliebe trotz gesetzter Checkbox zu. */
  /* v3284: auch OHNE Schluessel setzen - sonst erbt ein per API/Import angelegtes
     Objekt den Schalter des vorher geladenen (N148, gemessen: LTV 82,85 statt 73,08). */
  {
    var erbCbL = document.getElementById('erbpacht');
    if (erbCbL) erbCbL.checked = !!d._erbpacht;
  }
  if (d._erb_wert_ist_erb !== undefined) {
    var erbWL = document.getElementById('erb_wert_ist_erb');
    if (erbWL) erbWL.checked = !!d._erb_wert_ist_erb;
  }
  try { if (window.DealPilotErbbau) window.DealPilotErbbau.sync(); } catch (e) {}
  // V63.99: Küche-im-Kaufpreis-Toggle wiederherstellen + Wrap-Sichtbarkeit
/* V291.1-storage-cleanup: kueche_im_kp-Checkbox-Restore entfernt.
     Stattdessen: One-Way-Migration aus kp_kueche → inv_kueche bei Bestandsobjekten. */
  if (d.kp_kueche && parseFloat(String(d.kp_kueche).replace(',','.')) > 0) {
    var invKuEl = document.getElementById('inv_kueche');
    var invKuVal = invKuEl ? parseFloat(String(invKuEl.value).replace(',','.')) : 0;
    // Migration nur wenn inv_kueche leer (keine Doppel-Migration)
    if (!isNaN(invKuVal) && invKuVal <= 0) {
      if (invKuEl) {
        invKuEl.value = String(d.kp_kueche);
        console.log('[storage.js V291.1] Migration: kp_kueche=' + d.kp_kueche + ' → inv_kueche');
        // Sync-Trigger damit moebl auch befüllt wird
        if (typeof window._syncInventarToMoebl === 'function') {
          setTimeout(window._syncInventarToMoebl, 10);
        }
      }
    }
  }
  // V23: Objekt-Sequenznummer wiederherstellen (oder neu vergeben falls fehlt)
  window._currentObjSeq = d._obj_seq || null;

  if (d._bwk_mode && typeof switchBwkMode === 'function') switchBwkMode(d._bwk_mode);
  if (d._bwk_pct_mode && typeof switchBwkPctMode === 'function') switchBwkPctMode(d._bwk_pct_mode);

  window._aiText = d._ai || '';
  /* v4490d · gemessen Musterhof 8 (Staging, 24.11.2026): im Datensatz lag die Pilot-Analyse von Westerfeldstr. 146
     (_fuer.objekt_id des anderen Objekts), das Cockpit zeigte „Diese Analyse gehört zu einem anderen Objekt“. Eine fremde
     Analyse gilt beim Laden als nicht vorhanden, beim nächsten Speichern fällt sie aus dem Datensatz (_dpAiFremd). */
  if (window._dpAiFremd && window._dpAiFremd(window._aiText)) window._aiText = '';
  // V63.57: D1-Typ-Sichtbarkeit nach Load syncen — sonst bleibt Bauspar-Card
  // versteckt obwohl Tilgungsaussetzung aktiv ist
  /* v3284: der gemerkte Tilgungssatz gehoert zum VORIGEN Objekt. Ohne das setzte
     onD1TypeChange beim Wechsel von Tilgungsaussetzung zu Annuitaet d1t auf dessen
     Wert und das Auto-Speichern schrieb ihn fest (N148: d1t 2 -> 0, Score 23 -> 54). */
  try { var _d1tL = document.getElementById('d1t'); if (_d1tL) delete _d1tL.dataset.savedValue; } catch(_) {}
  if (typeof window.onD1TypeChange === 'function') {
    try { window.onD1TypeChange(); } catch(_) {}
  }
  // V23: Mietentwicklungs-Modus aus dem geladenen Wert übernehmen + UI synchen
  if (window.MietEntwicklung && typeof MietEntwicklung.refresh === 'function') {
    /* v2026 - HIER STAND `(d.me_modus === 'detail') ? 'detail' : 'prog'`.

       Seit v2024 gibt es DREI Modi. `me_modus` steht in der Feldliste
       (Z. 150) und wird gespeichert - aber diese Zeile kannte den
       dritten nicht und warf ihn beim Laden stumm auf `prog`.

       Wer „Aus Wohnungen" waehlte, speicherte und neu lud, bekam die
       geometrische Progression zu sehen. Ohne Meldung, ohne Luecke -
       nur eine andere Zahl.

       Die Absicherung braucht es hier NICHT: `getMode()` prueft selbst
       bei jedem Lesen, ob eine Wohnung mit Haken da ist, und faellt
       sonst auf `prog`. Hier zu pruefen waere zu frueh - die Einheiten
       sind beim Laden noch nicht gesetzt. */
    var mMode = (d.me_modus === 'detail' || d.me_modus === 'einheiten' || d.me_modus === 'prog_fest') ? d.me_modus : 'prog';   /* v5626 prog_fest */
    MietEntwicklung.setMode(mMode);  // ruft intern auch calc()
  }
  /* v1814 · UND IMMER SOFORT RECHNEN.
     Hier stand `else if` — und MietEntwicklung ist immer da, also war
     dieser Zweig unerreichbar. `setMode` ruft `calc()`, und das ist um
     300 ms verzoegert; der Stempel unten lief vorher und trug deshalb die
     Kennzahlen des VORGAENGERS. Gemessen an drei Objektpaaren mit
     byte-identischem Cashflow bei verschiedenen Mieten.

       > Ein else-Zweig hinter einer Bedingung, die immer zutrifft, ist
       > toter Code, der aussieht wie eine Absicherung. */
  /* v1851 · N4: die Standardstufe (Anlage 4, 1-5) ist die eine
     Ausstattungsskala; `ausst` (Einfach/Normal/Gehoben/Luxus) faellt aus
     der Oberflaeche, bleibt aber als Altfeld gespeichert. Ein Altobjekt,
     bei dem jemand `ausst` ausdruecklich gesetzt hat, bekommt die Stufe
     hier vorgeschlagen - NUR dann: „Normal" ist die Vorauswahl des alten
     Selects und sagt nichts (index.html:1105). Gespeichert wird erst,
     wenn der Nutzer speichert. */
  try {
    var _ssEl = document.getElementById('standardstufe'), _auEl = document.getElementById('ausst');
    if (_ssEl && _auEl && !_ssEl.value) {
      var _au = String(_auEl.value || '').toLowerCase();
      var _map = { einfach: '2', gehoben: '4', luxus: '5' };
      if (_map[_au]) _ssEl.value = _map[_au];
    }
  } catch (e) {}
  if (typeof calcNow === 'function') calcNow();
  else if (typeof calc === 'function') calc();
  if (typeof updHeader === 'function') updHeader();
  // V37: Sterne-Bewertung re-rendern nach Load
  if (window.StarRating && typeof StarRating.refresh === 'function') {
    try { StarRating.refresh(); } catch(e) {}
  }
  // V43-Bugfix: ds2-Felder triggern programmatic kein onchange → DealScore manuell neu rendern
  if (typeof renderDealScore2 === 'function') {
    try { renderDealScore2(); } catch(e) { console.warn('renderDealScore2 nach loadData:', e.message); }
  }
  // V351-load-cache-refresh: Score-/KPI-Cache aus dem frisch berechneten State auffrischen,
  // damit die Sidebar (gecacht) = geladene Bewertung (live) ist — ohne manuelles Speichern.
  try {
    var _o351 = window._currentObjData;
    /* v1814 · auch hier die Herkunft pruefen — dieser Block war die
       Stelle, die den Cashflow des Vorgaengers aufgestempelt hat. */
    var _passt351 = (typeof State !== 'undefined' && State.kpis)
      && (State.kpis._fuer === undefined
          || String(State.kpis._fuer || '') === String(window._currentObjKey || ''));
    if (_o351 && _passt351) {
      _o351._kpis_bmy  = State.kpis.bmy;
      if (!State.kpis.steuer_vorlaeufig || _o351._kpis_cf_ns == null || _o351._steuer_vorlaeufig) _o351._kpis_cf_ns = State.kpis.cf_ns;   /* v3314 · N157 */
      _o351._kpis_cf_vs = State.kpis.cf_op;  /* v487-cfvs */
      _o351._kpis_dscr = State.kpis.dscr;
      _o351._kpis_dscr_art = 'netto';   /* v3031 */
      _o351._kpis_ltv  = State.kpis.ltv;
      _o351._wert_anker = (State.wert_anker && State.wert_anker.wert > 0) ? { wert: State.wert_anker.wert, art: State.wert_anker.art || null, datum: State.wert_anker.datum || null } : null;   /* v4420 · maßgebender Objektwert für den Score im Backend (objektRechnung.js) */
      if (State.kpis.nkm_j != null && isFinite(State.kpis.nkm_j)) _o351._kpis_miete_j = State.kpis.nkm_j;   /* v2931 */
      if (State.kpis.nmy != null && isFinite(State.kpis.nmy)) _o351._kpis_nmy = State.kpis.nmy;
      if (typeof DealScore !== 'undefined' && typeof DealScore.compute === 'function') {
        var _dp351 = DealScore.compute();
        if (_dp351 && _dp351.score) _o351._dealpilot_score = Math.round(_dp351.score);
        if (_dp351 && _dp351.categories) _o351._dp_categories = _dp351.categories;
      }
      _o351._ds2_computed = (typeof window._dpDs2Available === 'function') ? window._dpDs2Available() : _o351._ds2_computed;  /* v403-ds2-gate */
      /* v5670 · wie beim Speichern: ohne geladenen Marktbericht keinen Zwischenstand in den Karten-Cache stempeln */
      var _wz351 = window.DpWertZielbild && typeof DpWertZielbild.bereit === 'function' ? DpWertZielbild.bereit() : true;
      if (!_wz351) { try { _dpScoreNachBericht(); } catch (e) {} }
      else if (window.DealScore2 && typeof window._buildDeal2FromState === 'function' && _o351._ds2_computed) {
        var _ds351 = window.DealScore2.compute(window._buildDeal2FromState());
        if (_ds351 && _ds351.score) _o351._ds2_score = Math.round(_ds351.score);
        if (_ds351 && _ds351.categories) _o351._ds2_categories = _ds351.categories;
      }
    }
    // Leiser renderSaved(): aktive Karte rechnet live neu (storage.js Z.1011+)
    if (typeof renderSaved === 'function') renderSaved();
  } catch(_e351) { console.warn('[V351] load-cache-refresh:', _e351.message); }
  /* v4540 · Gewonnen/Verloren VOR dem Zeichnen der Analyse aus dem geladenen Objekt setzen. Bis hier trugen die
     versteckten Felder noch den Stand des VORIGEN Objekts (gesetzt wird unten, V104). _dpPaIstBestand() fragt
     DpObjektCockpit.aktiv(), und das las #_deal_won_state: gemessen 24.11.2026 auf Staging bekam Hauptstr. 51
     (Ankauf) nach Westerfeldstr. 140 (gewonnen) die Bestand-Reiter mit Jahresabgleich. Unten wird derselbe Wert
     noch einmal gesetzt, das bleibt unverändert. */
  try {
    var _wonV = document.getElementById('_deal_won_state'); if (_wonV) _wonV.value = (d && d._deal_won) ? 'true' : 'false';
    var _lostV = document.getElementById('_deal_lost_state'); if (_lostV) _lostV.value = (d && (d._deal_lost === true || d._deal_lost === 'true')) ? 'true' : 'false';
  } catch (_eWonV) {}
  if (window._aiText) {
    // V25: Wenn _aiText valides JSON ist (Server-KI), beide Blöcke rehydrieren
    var parsedAI = null;
    try { parsedAI = JSON.parse(window._aiText); } catch (e) { /* ist Klartext aus Client-KI */ }
    if (parsedAI && typeof parsedAI === 'object' && (parsedAI.empfehlung || parsedAI.gesamtbewertung || parsedAI.staerken)) {
      window._aiAnalysis = parsedAI;
      if (typeof _renderAIServerAnalysis === 'function') {
        var aiContent = document.getElementById('ai-content');
        if (aiContent) aiContent.innerHTML = _renderAIServerAnalysis(parsedAI);
      }
      /* v4042 · keine zweite Pilot-Analyse mehr in #ai-mini-body: die Karte ist seit v743 versteckt, die Kopie trug alle
         dp-pa-IDs doppelt (gemessen 23.11.2026: 21 von 23), getElementById traf je nach Reihenfolge die unsichtbare. */
    } else if (typeof renderAIResponse === 'function') {
      var aiContent2 = document.getElementById('ai-content');
      if (aiContent2) aiContent2.innerHTML = renderAIResponse(window._aiText);
    }
  } else {
    // V108 BUG-FIX: Wenn das geladene Objekt KEINE KI-Analyse hat → Container leeren!
    // Vorher blieb die KI-Analyse vom vorherigen Objekt sichtbar weil der Container
    // nur gefüllt wurde wenn _aiText einen Wert hatte.
    window._aiAnalysis = null;
    var aiContentEmpty = document.getElementById('ai-content');
    if (aiContentEmpty) {
      /* v5650 · Marcel 02.12.2026 (Musterweg 7, Herford): „noch kein Marktbericht / noch keine Pilot-Analyse … passt so gar nicht“.
         Vorher: grauer Satz mittig und darunter ein Kasten, dessen Knopf ohne Stil blieb (dp-pa5-knopf kommt erst mit der Analyse).
         Jetzt eine Karte im App-Stil: kurze Zeile, ein Knopf. Der Marktbericht-Hinweis hängt als zweite Karte darunter. */
      aiContentEmpty.innerHTML = _dpPaLeerHtml();   /* v5670 · eine kompakte Leiste statt zwei Karten (Marcel 02.12.2026, Musterweg 7) */
      setTimeout(function () { try { if (window.DpWertZielbild && DpWertZielbild.laden) DpWertZielbild.laden().then(function () { try { window.DpPilotV4 && DpPilotV4.mbHinweis && DpPilotV4.mbHinweis(); } catch (e) {} }, function () {}); } catch (e) {} }, 400);   /* erst wenn _currentObjKey auf dem neuen Objekt steht */
      /* v4220 · Befund Musterhof 8: im Bestand gab es den Jahresabgleich (und damit den Jahresabschluss-Assistenten) erst
         nach einem KI-Lauf. Er braucht keine KI: ohne Analyse steht er hier allein, sobald ein Ankauf-Stand da ist. */
      try {
        var _JA0 = window.DpJahresabgleich;
        if (_JA0 && _JA0.verfuegbar && _JA0.verfuegbar() && _JA0.mountAll) {
          aiContentEmpty.innerHTML += '<div class="dp-pa-wrap" style="margin-top:8px;grid-template-columns:1fr"><div class="dp-pa-card"><h3 style="margin:0 0 10px;font:600 16px \'Space Grotesk\',sans-serif">Jahresabgleich</h3><div data-dp-ja-host="1"></div></div></div>';   /* v4350 · allein ohne Seitenleiste: eine Spalte (vorher in der 204-px-Spalte des Rasters, Musterweg 7) */
          setTimeout(function () { try { _JA0.mountAll(); } catch (e) {} }, 0);
        }
      } catch (_eJa) {}
      /* v5020 · die Besichtigungs-Checkliste braucht keine KI: im Ankauf steht sie auch ohne Analyse (js/besichtigung.js) */
      try {
        if (window.DpBesichtigung && !(d && (d._deal_won === true || d._deal_won === 'true'))) {
          aiContentEmpty.innerHTML += '<div class="dp-pa-wrap dp-bs-ohne" data-dp-pa-modus="detail" style="display:block;margin-top:8px"></div>';
          /* erst nach dem Befüllen der Felder zeichnen (Baujahr, Unterlagen) */
          setTimeout(function () { try { var h = document.querySelector('#ai-content .dp-bs-ohne'); if (h) h.innerHTML = window.DpBesichtigung.html(); } catch (e) {} }, 400);
        }
      } catch (_eBs) {}
    }
    // Auch Mini-AI-Block leeren falls vorhanden
    var miniAi = document.getElementById('ai-mini-content');
    if (miniAi) miniAi.innerHTML = '';
  }
  // V104: Won-Status-UI im Tab Deal-Aktion (falls schon gerendert) synchronisieren
  try {
    var wonEl = document.getElementById('_deal_won_state');
    if (wonEl) {
      wonEl.value = (d && d._deal_won) ? 'true' : 'false';
      /* v3046 · FEHLER: der VERLOREN-Status wurde hier nicht aus dem geladenen Objekt gesetzt.
         Das versteckte Feld behielt den Wert des vorher geöffneten Objekts, und das nächste
         Speichern (Z. 417) schrieb ihn ins neue Objekt. Gemessen am 29.10.2026 auf Staging:
         14 Demo-Objekte standen nach einer Abruf-Schleife auf „Verloren“. */
      var _lostLd = document.getElementById('_deal_lost_state');
      if (_lostLd) _lostLd.value = (d && (d._deal_lost === true || d._deal_lost === 'true')) ? 'true' : 'false';
      var atEl = document.getElementById('_deal_won_at_state');
      if (atEl) atEl.value = (d && d._deal_won_at) ? d._deal_won_at : '';
      if (window.DealPilotDealAction && typeof DealPilotDealAction.refreshWonUI === 'function') {
        DealPilotDealAction.refreshWonUI();
      }
      // V323-trigger-initsync: 3-Tile-Highlight nach Objekt-Load syncen
      if (window.DealPilotDealAction && typeof DealPilotDealAction.initStatusSync === 'function') {
        try { DealPilotDealAction.initStatusSync(); } catch(e) {}
      }
      /* v816d-loaddata-hook: Mandanten-Sync nach Objekt-Load (Haken + Kennung + read-only). */
      if (window.DealPilotMandanten && typeof DealPilotMandanten.syncAfterLoad === 'function') {
        try { DealPilotMandanten.syncAfterLoad(); } catch(e) {}
      }
    }
  } catch(e) {}
}

// ══════════════════════════════════════════════════
// SAVE / NEW
// ══════════════════════════════════════════════════
/* v3158 · abgerufene Marktdaten am Objekt merken (gespeichert mit dem nächsten Speichern). teil = { zensus: {...} } u. a.;
   jeder Teil bekommt seinen Stand. Gehört der Speicher zu einem anderen Objekt, wird er ersetzt. */
window.dpMarktdatenMerken = function (teil) {
  try {
    var key = window._currentObjKey || null;
    if (!key || !teil || typeof teil !== 'object') return;
    var m = window._dpMarktdaten;
    if (!m || m.fuer !== key) m = { fuer: key };
    var heute = new Date().toISOString().slice(0, 10);
    Object.keys(teil).forEach(function (k) {
      var v = teil[k];
      if (v == null) return;
      m[k] = Object.assign({}, (typeof v === 'object' ? v : { wert: v }), { stand: heute });
    });
    m.stand = heute;
    window._dpMarktdaten = m;
  } catch (e) {}
};

/* v3275 · Marcel 10.11.2026: „nein ich war das nicht" - um 06:11 UTC überschrieb ein ALTER Tab
   Westerfeldstr. 140 und Ravensberger Weg 38 auf Staging mit seinem Stand (weitere Darlehen,
   Mietspiegel-Felder und Grundsteuerwert weg, Detailgrad 3 -> 1). Der Server kennt seit jeher
   expectedVersion (objectService.update, 409 „Version conflict"), der Client schickte sie nie.
   Jetzt: Version beim Laden und nach jedem eigenen Schreiben merken (auth.js), beim PUT mitschicken,
   bei 409 nicht überschreiben, sondern ein Band mit „Neu laden" zeigen. */
function _dpKonfliktZeigen(k) {
  try {
    if (document.getElementById('dp-konflikt-band')) return;
    var b = document.createElement('div'); b.id = 'dp-konflikt-band'; b.setAttribute('role', 'alert');
    b.style.cssText = 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:100000;max-width:min(560px,calc(100vw - 32px));background:#FBF6E9;color:#2A2727;border:1px solid #B8625C;border-left:4px solid #B8625C;border-radius:8px;padding:10px 14px;box-shadow:0 8px 24px rgba(0,0,0,.18);font:400 13px/1.45 Inter,system-ui,sans-serif;display:flex;gap:12px;align-items:center;flex-wrap:wrap';
    b.innerHTML = '<span style="flex:1 1 260px"><b>Nicht gespeichert.</b> Dieses Objekt wurde inzwischen in einem anderen Fenster oder auf einem anderen Gerät geändert. Damit nichts überschrieben wird, lade den aktuellen Stand neu.</span>'
      + '<button type="button" class="btn-clean" style="border:1px solid #2A2727;background:#2A2727;color:#FDFCFA;border-radius:6px;padding:6px 12px;font:600 12px Inter,sans-serif;cursor:pointer">Neu laden</button>';
    b.querySelector('button').addEventListener('click', function () {
      try { if (window._dpObjKonflikt) delete window._dpObjKonflikt[k]; } catch (e) {}
      try { localStorage.setItem('dp_konflikt_oeffnen', k); } catch (e) {}
      location.reload();
    });
    document.body.appendChild(b);
  } catch (e) {}
}

/* v3491 · Kundenstand (Kopie eines Kundenobjekts beim Partner) ist schreibgeschuetzt: der Server antwortet
   409 kundenstand_schreibgeschuetzt. partner-kunden.js setzt _dppkKundenstand erst NACH dem Laden; das
   Sofort-Speichern beim Laden lief vorher durch und zeigte „Fehler beim Speichern“ (gemessen 16.11.2026).
   Deshalb hier am Datenblob selbst pruefen - gilt fuer jeden Weg, der saveObj ruft. */
function _dpIstKundenstand() {
  try { var d = window._currentObjData; return !!(window._dppkKundenstand || (d && d._kundenstand)); } catch (e) { return false; }
}
window._dpIstKundenstand = _dpIstKundenstand;

/* v5670 · Score erst nach dem Marktbericht festschreiben (Ursache des Springens 67/69, Westerfeldstr. 146).
   Einmal je Objekt: wartet auf DpWertZielbild.laden(), rechnet den Investor Deal Score mit Bericht und
   speichert still nach, wenn er vom gespeicherten Wert abweicht. Kein Speichern, wenn das Objekt inzwischen
   gewechselt wurde. */
var _dpScoreNachKey = null;
function _dpScoreNachBericht() {
  var k = window._currentObjKey;
  if (!k || _dpScoreNachKey === k || !window.DpWertZielbild || typeof DpWertZielbild.laden !== 'function') return;
  _dpScoreNachKey = k;
  DpWertZielbild.laden().then(function () {
    setTimeout(function () {
      try {
        if (window._currentObjKey !== k) { _dpScoreNachKey = null; return; }
        if (typeof window.calc === 'function') window.calc();
        var alt = window._currentObjData || {};
        if (!(window.DealScore2 && typeof window._buildDeal2FromState === 'function')) return;
        var r = window.DealScore2.compute(window._buildDeal2FromState());
        var neu = r && r.score ? Math.round(r.score) : null;
        if (neu != null && neu !== alt._ds2_score && typeof saveObj === 'function') saveObj({ silent: true });
      } catch (e) {}
      _dpScoreNachKey = null;
    }, 300);
  }, function () { _dpScoreNachKey = null; });
}
try { window._dpScoreNachBericht = _dpScoreNachBericht; } catch (e) {}

async function saveObj(opts) {
  opts = opts || {};
  if (_dpIstKundenstand()) return null;   /* v3491 · Kundenstand: still nichts speichern */
  var _dpSaveStart = Date.now();   /* v5770 · für dpMarkClean: Eingaben nach diesem Zeitpunkt bleiben ungesichert */
  /* v1268-kontext: Mit welchem Objekt hat dieser Save angefangen? Zwischen
     hier und collectData() liegt mindestens ein await (_checkObjIdConflict
     holt die Objektliste vom Server). In dieser Luecke kann newObj den
     Kontext wegziehen - dann schreibt der Save leere Felder in ein NEUES
     Objekt. Gemessen am 09.09.2026 (2026-1025). */
  var _ctxKey = _currentObjKey;
  if (_dpIstGeloescht(_ctxKey)) { try { console.warn('[storage v3942] saveObj: Objekt wird/wurde geloescht -> nicht gespeichert'); } catch (e) {} return; }
  /* v968-qc-takeover: waehrend QC-Uebernehmen (_handleSave) nur der EINE finale Save (_qcFinal) durch.
     Alle Auto-Save-/Sofort-Anlage-/Wrapper-saveObj werden stillgelegt -> genau eine Anlage, kein Doppel. */
  if (window._qcTakeover && !(opts && opts._qcFinal)) { return; }
  var silent = !!opts.silent || !!window._autoSaveActive;
  /* v3314 · N157 (2a) · ERST DIE STEUERGRUNDLAGEN, DANN SPEICHERN.
     Laden Steuerzeitraeume oder Snapshots der uebrigen Objekte noch, wartet der Speicherlauf
     auf das Ereignis dp:steuer-grundlagen (wk-aggregator.js), rechnet neu und speichert dann -
     einmal, auch wenn in der Wartezeit mehrere Speicherwuensche kommen. Scheitert das Laden,
     speichert er trotzdem; collectData() laesst dann _kpis_cf_ns stehen (2b). */
  try {
    if (!opts._steuerGewartet && window.DpSteuerGrundlagen && typeof DpSteuerGrundlagen.status === 'function') {
      var _sgStatus = DpSteuerGrundlagen.status();
      if (_sgStatus === 'laedt') {
        if (window._dpSteuerSpeichernWartet) return window._dpSteuerSpeichernWartet;
        try { console.info('[storage v3314] Speichern wartet auf Steuerzeitraeume/Snapshots (' + (DpSteuerGrundlagen.grund ? DpSteuerGrundlagen.grund() : '') + ')'); } catch (e) {}
        var _optsW = {}; Object.keys(opts).forEach(function (k) { _optsW[k] = opts[k]; });
        _optsW.silent = silent; _optsW._steuerGewartet = true;
        window._dpSteuerSpeichernWartet = DpSteuerGrundlagen.warten().then(function (st) {
          window._dpSteuerSpeichernWartet = null;
          if (String(window._currentObjKey || '') !== String(_ctxKey || '')) {
            try { console.warn('[storage v3314] Objekt waehrend des Wartens gewechselt - Speichern entfaellt'); } catch (e) {}
            return;
          }
          try { if (typeof calcNow === 'function') calcNow(); } catch (e) {}
          return saveObj(_optsW);
        });
        return window._dpSteuerSpeichernWartet;
      }
      /* Grundlagen inzwischen da, die letzte Rechnung aber noch vorlaeufig: erst neu rechnen */
      if (_sgStatus === 'bereit' && typeof State !== 'undefined' && State.kpis && State.kpis.steuer_vorlaeufig && typeof calcNow === 'function') calcNow();
    }
  } catch (_eSg) { try { console.warn('[storage v3314] Steuer-Warten:', _eSg.message); } catch (e) {} }
  /* v828-inflight-guard: Doppel-Anlage verhindern. Wenn bereits ein POST fuer ein NEUES
     Objekt laeuft (_currentObjKey noch null), keinen zweiten POST starten. */
  if (_newObjSaveInflight && !_currentObjKey) {
    try { console.warn('[storage] saveObj: Neu-Anlage läuft bereits -> zweiter Aufruf übersprungen (v828)'); } catch(e){}
    return;
  }
  /* v893v-race: Lock SOFORT (synchron, vor allen awaits) setzen -> parallele Auto-Saves
     koennen nicht mehr durchschluepfen und ein zweites/drittes Objekt anlegen. */
  if (!_currentObjKey) _newObjSaveInflight = true;
  // Paywall: Track calculation usage
  if (!silent && typeof Paywall !== 'undefined' && Paywall.gate) {  /* v379-autosave */
    if (!Paywall.gate('calculations')) { _newObjSaveInflight = false; return; }  // v893v-race: Lock loesen
  }
  // V63.82: Objekt-Limit-Check (Plan.atLimit) — vor dem Save
  // Wir zählen die existierenden Objekte; wenn Plan-Limit erreicht UND es ist ein NEUES Objekt → Paywall
  if (!silent && typeof Plan !== 'undefined' && !_currentObjKey) {  /* v379-autosave */
    try {
      var existingCount = 0;
      if (Auth.isApiMode() && typeof window._serverObjList !== 'undefined') {
        existingCount = (window._serverObjList || []).length;
      } else {
        var allLocal = JSON.parse(localStorage.getItem('dp_objects') || '[]');
        existingCount = allLocal.length;
      }
      if (Plan.atLimit('objects', existingCount)) {
        if (typeof toast === 'function') toast('Objekt-Limit (' + Plan.limit('objects') + ') erreicht — Plan upgraden.');
        if (typeof openPricingModal === 'function') setTimeout(openPricingModal, 800);
        _newObjSaveInflight = false; /* v893v-race */
        return;
      }
    } catch (e) { /* defensiv: bei Fehler einfach durchlassen */ }
  }

  // V36: Bei Save die Objekt-ID validieren und ggf. committen
  if (!window._currentObjSeq && typeof ObjNumbering !== 'undefined') {
    window._currentObjSeq = ObjNumbering.next();
  } else if (window._currentObjSeq && typeof ObjNumbering !== 'undefined') {
    // Konfliktcheck: gibt's die ID schon bei einem ANDEREN Objekt?
    var conflict = await _checkObjIdConflict(window._currentObjSeq);
    if (conflict) {
      toast('⚠ Objekt-ID "' + window._currentObjSeq + '" existiert bereits — bitte ändern.');
      _newObjSaveInflight = false; /* v893v-race */
      return;
    }
    // V36: Counter mitziehen wenn manuell höher gesetzt
    if (typeof ObjNumbering.registerExisting === 'function') {
      ObjNumbering.registerExisting(window._currentObjSeq);
    }
    // Falls noch Preview, jetzt committen (= Counter inkrementieren wenn passt)
    if (window._objSeqIsPreview) {
      var p = ObjNumbering.parse(window._currentObjSeq);
      if (p) {
        // commit über bumpCounter (registerExisting macht das schon)
        ObjNumbering.registerExisting(window._currentObjSeq);
      }
      window._objSeqIsPreview = false;
    }
  }
  /* v1268-kontext: Kontext gewechselt? Dann gehoert dieser Save zu einem
     Objekt, das nicht mehr offen ist - und das Formular zeigt laengst etwas
     anderes. Still abbrechen ist richtig: weiterschreiben hiesse, fremde
     (meist leere) Daten unter einer neuen Nummer anzulegen. */
  if (_currentObjKey !== _ctxKey) {
    try { console.warn('[storage] saveObj: Objektwechsel während des Speicherns -> abgebrochen (v1268)'); } catch (e) {}
    _newObjSaveInflight = false;
    /* v3198 · kein Wechsel, sondern die EIGENE Anlage: dieser Save begann ohne Kennung, und ein paralleler POST
       aus diesem Fenster hat das Objekt inzwischen angelegt - mit dem Formularstand von DAMALS (beim Import
       Lindenallee 14 gemessen: leer). Der Save wird nachgeholt, sonst fehlen die Werte bis zur nächsten Eingabe. */
    if (_ctxKey === null && _currentObjKey && _currentObjKey === window._dpEigeneAnlageKey) {
      var _nachKey = _currentObjKey;
      setTimeout(function () { if (_currentObjKey === _nachKey) { try { saveObj({ silent: true }); } catch (e) {} } }, 400);
    }
    return;
  }
  /* v2219 · DIE SPERRE MUSS NACH DEM AWAIT NOCH GELTEN. GEMESSEN 14.10.2026 an
     der Parkstraße (2026-1056): die Ansicht „Soll · Ankauf-Stand" lädt den
     eingefrorenen Datensatz ins Formular; ankauf-ansicht.js prüft die Sperre
     aber nur beim AUFRUF von saveObj. Ein Save, der kurz vorher begann (und
     der „erst sichern"-Save des Umschalters selbst), wartete oben auf
     _checkObjIdConflict - und las danach hier das Formular mit dem ANKAUF.
     Ergebnis: Ist überschrieben (NKM 3.195 -> 2.321, DSCR 1,23 -> 0,90).
     Nur der ausdrücklich vor dem Umschalten angestoßene Save darf durch. */
  if (!(opts && opts._vorAnkauf) && window.DealPilotAnkaufAnsicht && typeof DealPilotAnkaufAnsicht.aktiv === 'function' && DealPilotAnkaufAnsicht.aktiv()) {
    try { console.warn('[storage] saveObj: Ankauf-Ansicht wurde während des Speicherns aktiv -> abgebrochen (v2219)'); } catch (e) {}
    _newObjSaveInflight = false;
    return;
  }
  if (typeof updHeader === 'function') updHeader();

  var data = collectData();
  /* v2989 · Jahresstand im Bestand (jahresstaende.js): der Kennzahlen-Stand des
     laufenden Jahres reist mit DIESEM Speichern - nie beim Laden. Die Pruefungen
     (Ankauf-Stand, keine Soll-Ansicht, Kennzahlen dieses Objekts) stehen dort. */
  try { if (window.DpJahresstaende && typeof DpJahresstaende.beimSpeichern === 'function') DpJahresstaende.beimSpeichern(data, opts); } catch (e) {}
  var aiText = window._aiText || null;
  /* v4490d · nie die Analyse eines anderen Objekts mitschreiben (Musterhof 8 trug die von Westerfeldstr. 146) */
  if (aiText && window._dpAiFremd(aiText)) { aiText = null; window._aiText = ''; }
  if (data && typeof data === 'object' && data._ai && window._dpAiFremd(data._ai)) data._ai = '';
  /* v2193 · N62.17 - URSACHE gefunden: collectData() traegt `_ai` aus
     _currentObjData mit, also den Text vom LADEN des Objekts. Nach einer
     neuen Analyse ging der neue Text in die Spalte ai_analysis, der alte
     in data._ai (gemessen: _aiText geaendert, collectData()._ai unveraendert).
     Ab hier bekommen beide denselben Text. */
  if (aiText && data && typeof data === 'object') {
    data._ai = aiText;
    try { if (window._currentObjData) window._currentObjData._ai = aiText; } catch (e) {}
  }
  var photos = (typeof imgs !== 'undefined') ? imgs.map(function(i){ return i.src; }) : [];
  /* v3217 · W-20: „vorher“/„nachher“ und Datum je Foto - in derselben Reihenfolge wie photos,
     weil beide hier aus demselben imgs entstehen. Liegt in data (jsonb), die Fotos in der
     eigenen Spalte; ohne Angabe faellt der Schluessel weg. */
  try {
    if (data && typeof data === 'object' && typeof imgs !== 'undefined') {
      var _fm = imgs.map(function (i) { return { rolle: (i && (i.rolle === 'vorher' || i.rolle === 'nachher')) ? i.rolle : '', datum: (i && /^\d{4}-\d{2}$/.test(i.datum || '')) ? i.datum : '' }; });
      if (_fm.some(function (m) { return m.rolle || m.datum; })) data._foto_meta = _fm; else delete data._foto_meta;
    }
  } catch (e) {}
  /* v734-resize-on-save: grosse (Alt-)Fotos vor dem Upload verkleinern. v725 resized nur beim
     Upload; Altfotos liegen unkomprimiert (gemessen 3MB) und liessen den PUT timeouten.
     Schwelle 800KB base64 (~580KB Bild); resize auf 1600px/0.82 wie v725 ui.js. */
  try {
    if (photos && photos.length && typeof window._dpResizeDataUrl === 'function') {
      for (var _pi = 0; _pi < photos.length; _pi++) {
        var _src = photos[_pi];
        if (typeof _src === 'string' && _src.length > 800000 && _src.indexOf('data:image') === 0) {
          try { photos[_pi] = await window._dpResizeDataUrl(_src, 1600, 0.82); } catch (e) { /* Original behalten */ }
        }
      }
    }
  } catch (e) { /* defensiv: ohne Resize weiter */ }
  /* v725-thumb: kleines Titelbild-Thumbnail (240px) fuer Portfolio-Liste -> data._thumb.
     Haelt die Listen-Query schlank (kein Vollbild mehr). Bei Fehler: kein _thumb (Icon-Fallback). */
  try {
    if (photos && photos[0] && typeof window._dpResizeDataUrl === 'function') {
      data._thumb = await window._dpResizeDataUrl(photos[0], 240, 0.7);
    } else if (data && '_thumb' in data) {
      delete data._thumb;
    }
  } catch (e) { /* defensiv: ohne _thumb weiter */ }

  /* v3942 · zweite Kontextpruefung NACH dem letzten await (Fotos, Thumbnail): wurde das Objekt in der
     Zwischenzeit geloescht oder gewechselt, gehoeren `data` und `photos` zu einem Stand, der nicht mehr
     offen ist. Weiter hiesse: POST statt PUT, ein geloeschtes Objekt kaeme als neues zurueck. */
  if (_currentObjKey !== _ctxKey || _dpIstGeloescht(_ctxKey)) {
    try { console.warn('[storage v3942] saveObj: Objekt waehrend des Speicherns geloescht/gewechselt -> abgebrochen'); } catch (e) {}
    if (_ctxKey === null) {
      _newObjSaveInflight = false;   /* nur die eigene Sperre loesen (oben gesetzt, wenn ohne Kennung begonnen) */
      /* wie v3198 oben: die eigene, parallel angelegte Anlage bekommt den Stand nachgeholt */
      if (_currentObjKey && _currentObjKey === window._dpEigeneAnlageKey) {
        var _nachKey2 = _currentObjKey;
        setTimeout(function () { if (_currentObjKey === _nachKey2) { try { saveObj({ silent: true }); } catch (e) {} } }, 400);
      }
    }
    return;
  }

  if (Auth.isApiMode()) {
    try {
      var saved;
      if (_currentObjKey) {
        /* v3275 · Versionsschutz: ein Tab, der einen Konflikt hatte, schreibt dieses Objekt nicht
           mehr, bis es neu geladen ist - sonst überschreibt sein alter Stand den neueren. */
        if (window._dpObjKonflikt && window._dpObjKonflikt[_currentObjKey]) { _dpKonfliktZeigen(_currentObjKey); return; }
        var _ev = window._dpObjVer && window._dpObjVer[_currentObjKey];
        var _putBody = { data: data, aiAnalysis: aiText, photos: photos };
        if (typeof _ev === 'number' && _ev > 0) _putBody.expectedVersion = _ev;
        // Update existing
        try {
          saved = await Auth.apiCall('/objects/' + _currentObjKey, {
            method: 'PUT',
            body: _putBody
          });
        } catch (_pe) {
          if (_pe && _pe.status === 409 && /version/i.test(String(_pe.message || ''))) {
            (window._dpObjKonflikt = window._dpObjKonflikt || {})[_currentObjKey] = true;
            _dpKonfliktZeigen(_currentObjKey);
            return;
          }
          throw _pe;
        }
      } else {
        _newObjSaveInflight = true;  /* v828-inflight-guard: Neu-Anlage-POST startet */
        try {
          saved = await Auth.apiCall('/objects', {
            method: 'POST',
            body: { data: data, aiAnalysis: aiText, photos: photos }
          });
          _currentObjKey = saved.id; window._dpEigeneAnlageKey = saved.id;
          try { if (saved && typeof saved.version === 'number') (window._dpObjVer = window._dpObjVer || {})[saved.id] = saved.version; } catch (e) {}   /* v3275 */ _dpFireObjectReady(saved.id); /* v946 · v3198 */
        } finally {
          _newObjSaveInflight = false;  /* v828-inflight-guard: POST fertig (ok oder Fehler) */
        }
      }

      /* v3198 · die Objektnummer gilt, die der Server vergeben hat (Anlage: v529 zieht bei Kollision eine neue;
         Update: bei Kollision bleibt die alte). Bis hier behielt der Client seine - und jedes weitere Speichern
         scheiterte an der doppelten Nummer mit 409, ohne dass es jemand sah. */
      try {
        if (saved && saved.seq_no && saved.seq_no !== window._currentObjSeq) {
          var _seqAlt = window._currentObjSeq;
          window._currentObjSeq = saved.seq_no; window._objSeqIsPreview = false;
          if (typeof ObjNumbering !== 'undefined' && ObjNumbering.registerExisting) ObjNumbering.registerExisting(saved.seq_no);
          if (typeof updHeader === 'function') updHeader();
          if (_seqAlt && !silent && typeof toast === 'function') toast('Objektnummer ' + _seqAlt + ' war schon vergeben – das Objekt heißt ' + saved.seq_no + '.');
        }
      } catch (e) {}

      // Persist tax timeline with full detail (Migration 006)
      if (State.taxTimeline && _currentObjKey && typeof _computeYearTotal === 'function') {
        try {
          var fullTimeline = State.taxTimeline.map(function(t, idx) {
            var totals = _computeYearTotal(t.year, idx);
            var v = totals.values;
            return {
              year: t.year,
              /* v2892: base_income ist das zvE, mit dem das Jahr GERECHNET wurde
                 (Steuerzeitraum des Jahres, sonst letzter frueherer, sonst Feld) -
                 bis hier stand das Feld zvE; gemessen an Westerfeldstr. 140: Mappe
                 90.000, gerechnet mit 68.000 aus dem Zeitraum 2026. */
              base_income: (totals && totals.zveOhneBestand > 0) ? totals.zveOhneBestand : (parseDe((document.getElementById('zve') || {}).value) || (typeof window._dpZveErsatz === 'function' ? window._dpZveErsatz() : 65891)),   /* v2239 */
              /* v2892: Grenzsatz der ganzen Last auf die Basis des Jahres (zvE + Saldo
                 frueherer Objekte), mit der Veranlagung dieses Jahres */
              marginal_tax_rate: (typeof Tax !== 'undefined' && Tax.grenzsatzGesamt && totals && totals.zve >= 0) ? Math.round(Tax.grenzsatzGesamt(totals.zve, t.year) * 10000) / 10000 : (parseDe((document.getElementById('grenz') || {}).value) / 100 || null),
              einnahmen_vv: t.einnahmen,
              schuldzinsen: v.schuldzinsen || 0,
              bewirtschaftung: (v.nk_n_umlf || 0) + (v.betr_sonst || 0),
              afa: v.afa || 0,
              immo_result: t.immoResult,
              tax_before: null,
              tax_after: null,
              tax_delta: t.taxDelta,
              refund: t.refund,
              // Detailed fields
              kontofuehrung: v.kontofuehrung || 0,
              bereitstellung: v.bereitstellung || 0,
              notar_grundschuld: v.notar_grundschuld || 0,
              vermittlung: v.vermittlung || 0,
              finanz_sonst: v.finanz_sonst || 0,
              nk_umlf: v.nk_umlf || 0,
              nk_n_umlf: v.nk_n_umlf || 0,
              betr_sonst: v.betr_sonst || 0,
              hausverwaltung: v.hausverwaltung || 0,
              steuerber: v.steuerber || 0,
              porto: v.porto || 0,
              verw_sonst: v.verw_sonst || 0,
              fahrtkosten: v.fahrtkosten || 0,
              verpflegung: v.verpflegung || 0,
              hotel: v.hotel || 0,
              inserat: v.inserat || 0,
              gericht: v.gericht || 0,
              telefon: v.telefon || 0,
              sonst_kosten: v.sonst_kosten || 0,
              sonst_bewegl_wg: v.sonst_bewegl_wg || 0,
              anschaffungsnah: v.anschaffungsnah || 0,
              erhaltungsaufwand: v.erhaltungsaufwand || 0,
              einnahmen_km: v.einnahmen_km || 0,
              einnahmen_nk: v.einnahmen_nk || 0,
              /* v1258 · Die Aufteilung von `afa` mitschicken. tax.js:1064
                 fuehrt sie seit v1225 als `_afaLinear` und `_afaSonder7b` —
                 sie kam bisher nur nie ueber die Leitung.
                 KEIN `|| 0`: fehlt der Wert, muss null ankommen. Eine 0
                 hiesse „kein Paragraf 7b", und das ist etwas anderes als
                 „nicht erhoben". */
              afa_linear: (v._afaLinear != null ? v._afaLinear : null),
              afa_sonder_7b: (v._afaSonder7b != null ? v._afaSonder7b : null),
              /* v3800 · weitere Angaben der Anlage V und die Auskuenfte zur Zeilenzuordnung (js/anlage-v-kern.js),
                 damit die Steuer-Mappe aus dem GESPEICHERTEN Satz dieselben Zeilen druckt. Ohne Angaben null. */
              anlage_v: (function () {
                if (!window.AnlageVKern) return null;
                var o = AnlageVKern.auszug(v);
                if (totals.erhV && Math.abs((v.erhaltungsaufwand || 0) - ((totals.auto || {}).erhaltungsaufwand || 0)) < 0.005) o._erhV = totals.erhV;   /* von Hand geaendert: Aufteilung unbekannt */
                if (totals.erhG) o._erhG = totals.erhG;
                if (totals.zeUngeteilt) o._zeUngeteilt = totals.zeUngeteilt;
                /* v3800b · Einzelangaben, AfA-Art, Kaufjahr, §§ 7h/7i, verbilligte Vermietung */
                if (totals.einheiten && totals.einheiten.length) o._einheiten = totals.einheiten.slice(0, 60);
                if (totals.afaArt) o._afa = totals.afaArt;
                if (totals.kaufjahr) o._kj = totals.kaufjahr;
                if (totals.av7h) o._av7h = totals.av7h;
                if (totals.verbilligt && totals.verbilligt.grund) o._vb = String(totals.verbilligt.grund).slice(0, 600);
                /* v3900 · Stempel: nach welchem Vordruck die Zeilen gelten ({jahr, kennung, stand} oder {jahr, fehlt: true})
                   und die Zeile je Feld mit Betrag. Seitdem geht anlage_v immer mit, auch ohne av_*-Angaben. */
                if (AnlageVKern.stempel) { var _st = AnlageVKern.stempel(t.year, v); o._formular = _st._formular; if (_st._zeilen) o._zeilen = _st._zeilen; }
                return Object.keys(o).length ? o : null;
              })()
            };
          });

          await Auth.apiCall('/tax-records/object/' + _currentObjKey + '/timeline', {
            method: 'PUT', body: { timeline: fullTimeline }
          });

          // Persist bemerkungen
          if (window._taxYearlyBemerkungen) {
            var bem = [];
            Object.keys(window._taxYearlyBemerkungen).forEach(function(yKey) {
              var year = parseInt(yKey.replace('y', ''));
              var fields = window._taxYearlyBemerkungen[yKey];
              Object.keys(fields).forEach(function(field) {
                if (fields[field] && fields[field].trim()) {
                  bem.push({ year: year, field: field, bemerkung: fields[field] });
                }
              });
            });
            if (bem.length > 0) {
              await Auth.apiCall('/tax-records/object/' + _currentObjKey + '/bemerkungen', {
                method: 'PUT', body: { bemerkungen: bem }
              });
            }
          }
        } catch (e) { console.warn('Tax persistence skipped:', e.message); }
      }

      if (!silent) toast('✓ Gespeichert: ' + (saved.name || 'Objekt'));
      // V62.2: Auto-saved Indikator im Header zeigen
      _showAutoSavedIndicator();
      /* v5770 · Funktionscheck 02.12.2026 (TEIL2 Nr. 21): saveObj zeigte „Gespeichert · gerade eben“, aber das
         Dirty-Kennzeichen des V47-Trackers setzte nur performSave() zurück. Jeder andere Weg (Reiterwechsel über
         dpTabSwitchSave ausgenommen: Statuswechsel, Ablage, Dokumentweiche, Pilot-Analyse) liess es stehen, und
         beforeunload fragte „Seite verlassen?“. Jetzt meldet jeder erfolgreiche Save den Startzeitpunkt. */
      try { if (typeof window.dpMarkClean === 'function') window.dpMarkClean(_dpSaveStart); } catch (e) {}
      // V98: Cache invalidieren damit nächster renderSaved() frische Daten holt
      invalidateRenderCache();
      await renderSaved({forceFresh: true, _immediate: true}); if(typeof updateSidebarPortfolio==='function') updateSidebarPortfolio();
    } catch (err) {
      if (err && /kundenstand_schreibgeschuetzt/.test(String(err.message || '') + ' ' + String(err.data && (err.data.error || err.data.message) || ''))) return null;   /* v3491 · nie als Fehler zeigen */
      toast('⚠ Fehler beim Speichern: ' + err.message);
    }
  } else {
    var d = collectData();
    d._ai = aiText || '';
    d._photos = photos;
    if (data && data._foto_meta) d._foto_meta = data._foto_meta; else delete d._foto_meta;   /* v3217 · W-20 */
    var keyPrefix = (typeof Auth !== 'undefined' && Auth.isLoggedIn()) ? Auth.getStorageKey('obj_') : 'ji_';
    var key = _currentObjKey || (keyPrefix + Date.now());
    localStorage.setItem(key, JSON.stringify(d));
    _currentObjKey = key; _dpFireObjectReady(key); /* v946 */
    if (!silent) if (!silent) toast('✓ Gespeichert: ' + d._name);
    renderSaved(); if(typeof updateSidebarPortfolio==='function') updateSidebarPortfolio();
  }
}

// V63.47: Form-Reset ohne confirm — wird vom Excel-Import benutzt wenn
// gerade ein Objekt geladen ist (sonst würde der Import dessen Felder
// überschreiben statt ein neues Objekt anzulegen).
/* v5670 · Marcel 02.12.2026 (Musterweg 7, Herford): „noch keine Pilot-Analyse … können wir oben kombinieren …
   das geht viel zu weit runter … noch kein Marktbericht … besser zusammenfassen“.
   EINE Leiste statt Kopf-Knopf + zwei Karten: links der Stand (Pilot-Analyse, Marktbericht), rechts die Knöpfe.
   Der Kopf-Knopf #ai-btn und der PDF-Schalter sind im Leerzustand per CSS ausgeblendet (style.css v5670) -
   ohne Analyse gibt es nichts, was ins PDF könnte. Den Marktbericht-Teil füllt pilot-analyse-v4.js mbHinweis()
   (data-dp-pa-mbfehlt, data-kompakt), sobald feststeht, dass kein Bericht vorliegt. */
function _dpPaLeerHtml() {
  return '<div class="dp-pa-leer" style="margin:2px 0 14px;padding:10px 14px;border:1px solid var(--gx-linie,#E6DFCF);border-left:3px solid var(--wl-c9a84c,#C9A84C);border-radius:10px;background:var(--gx-flaeche,#F8F6F1);color:var(--gx-text,#2A2727);display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;justify-content:space-between;font-size:13px;line-height:1.45">' +
    '<span><b>Noch keine Pilot-Analyse</b><span data-dp-pa-mbfehlt="1" data-kompakt="text" data-vorschau="grafiken_neu" style="display:none"></span></span>' +
    '<span style="display:flex;flex-wrap:wrap;gap:8px">' +
      '<button type="button" class="btn btn-gold btn-sm" onclick="try{runAI()}catch(e){}">Pilot-Analyse starten</button>' +
      '<span data-dp-pa-mbfehlt="1" data-kompakt="knopf" data-vorschau="grafiken_neu" style="display:none"></span>' +
    '</span></div>';
}
try { window._dpPaLeerHtml = _dpPaLeerHtml; } catch (e) {}


/* v3018a · Bausteine im PDF (index.html #ai-pdf-sections, Haken ai-pdf-sec-<schluessel>).
   Ein Schluessel, zu dem diese Fassung keinen Haken hat (ein Baustein, der entfallen ist
   oder spaeter kommt), wird still mitgefuehrt und beim Speichern wieder geschrieben -
   ignoriert, aber nicht verloren. */
var _dpPdfBausteineFremd = [];
function _dpPdfBausteineHaken() {
  return [].slice.call(document.querySelectorAll('#ai-pdf-sections input[type="checkbox"][id^="ai-pdf-sec-"]'));
}
function _dpPdfBausteineAus() {
  var aus = _dpPdfBausteineFremd.slice();
  _dpPdfBausteineHaken().forEach(function (cb) { if (!cb.checked) aus.push(cb.id.slice(11)); });
  return aus;
}
function _dpPdfBausteineSetzen(liste) {
  var aus = Array.isArray(liste) ? liste.map(String) : [];
  var bekannt = {};
  _dpPdfBausteineHaken().forEach(function (cb) {
    var k = cb.id.slice(11);
    bekannt[k] = true;
    cb.checked = aus.indexOf(k) < 0;
  });
  _dpPdfBausteineFremd = aus.filter(function (k) { return !bekannt[k]; });
}
window._dpPdfBausteineSetzen = _dpPdfBausteineSetzen;

function _clearFormForNewObject() {
  _dpPdfBausteineSetzen(null);   /* v3018a · neues Objekt: alle Bausteine an */
  FIELDS.forEach(function(id) {
    var e = document.getElementById(id);
    if (!e) return;
    /* v1815 · Eine Checkbox wird nicht durch e.value='' leer. Beide
       Leer-Wege (neues Objekt, Formular zuruecksetzen) liessen den Haken
       des vorigen Objekts stehen. */
    /* v1828 � Der STANDARD aus dem Markup, nicht blind false.
       `grenz_auto` steht im HTML auf `checked` - die Automatik fuer den
       Grenzsteuersatz ist ab Werk an. Ein Leeren auf false haette jedem
       neuen Objekt die Automatik abgeschaltet, ohne dass es jemand sieht.

         > Eine Leerlogik, die "leer = false" annimmt, bricht jeden
         > Haken, dessen Standard an ist. `defaultChecked` ist genau der
         > Wert, den das Markup setzt - und damit der einzig richtige. */
    if (e.type === 'checkbox') { e.checked = e.defaultChecked; return; }
    e.value = '';
  });
  var qcIds = ['qc_kp','qc_nkm','qc_nkm_grund','qc_nkm_stp','qc_nkm_garage','qc_nkm_sonst',
               'qc_ek','qc_knk','qc_knk_eur','qc_san','qc_zins','qc_tilg','qc_d1','qc_d1z','qc_d1t',
               'qc_str','qc_hnr','qc_plz','qc_ort','qc_wfl','qc_baujahr'];
  qcIds.forEach(function(id) {
    var el = document.getElementById(id);
    if (el) el.value = '';
  });
  ['qc-score-val','qc-score-label','qc-score-interpretation',
   'dealscore-box','ds2-box','hdr-cf-mon','hdr-bmy','hdr-dscr'].forEach(function(id) {
    var el = document.getElementById(id);
    if (el) {
      if (el.tagName === 'INPUT') el.value = '';
      else el.textContent = '—';
    }
  });
  if (window.State && State.kpis) State.kpis = {};
  if (typeof imgs !== 'undefined') { imgs = []; if (typeof renderImgs === 'function') renderImgs(); }
  window._aiText = '';
  window._aiAnalysis = null;
  _currentObjKey = null; _dpFireObjectReady(null); /* v946 */
  /* v728-status-reset: neues Objekt IMMER Status offen. _currentObjData darf NICHT vom
     Vorgaenger erben (storage.js Fallback Z.126 liest sonst alten _deal_won/_deal_lost). */
  window._currentObjData = {};
  window._taxYearlyOverrides = {};   /* v2214: Jahreswerte gehoeren zum Objekt */
  window._taxYearlyBemerkungen = {};
  var _dwS = document.getElementById('_deal_won_state'); if (_dwS) _dwS.value = 'false';
  var _dlS = document.getElementById('_deal_lost_state'); if (_dlS) _dlS.value = 'false';
  var _dwA = document.getElementById('_deal_won_at_state'); if (_dwA) _dwA.value = '';
  /* v3983 · F21 Gesamt-Flow 22.11.2026: die versteckten Felder waren zurückgesetzt, die Deal-Aktion aber nicht neu gezeichnet -
     nach „Als Objekt speichern“ im Quick-Check stand dort „Gewonnen · im Bestand“ des vorher offenen Objekts. */
  try { if (window.DealPilotDealAction && typeof DealPilotDealAction.initStatusSync === 'function') DealPilotDealAction.initStatusSync(); } catch (_eDs) {}
  /* v2164: der Ankauf-Stand gehoert zum OBJEKT. Ohne diese Zeile erbte ein
     neues Objekt den Stand des vorher geoeffneten (gemessen: 2026-1090
     "Unbenannt", offen, trug den Stand der Bismarckstr. 27). */
  window._dpAnkauf = null; window._dpAnkaufAuto = false; window._dpAnkaufRuhend = null;
  /* v2430: Einheiten, RND-Vorschlag und Potenzial-Ergebnis gehoeren ebenfalls dem Objekt (versteckte-felder-erben). */
  window._dpMfh = null; window._dpRnd = null; window._dpPotenzial = null; window._dpMarktdaten = null;   /* v3158 */
  if (window.DealPilotWorkflow && typeof DealPilotWorkflow.renderProgressBar === 'function') {
    setTimeout(DealPilotWorkflow.renderProgressBar, 50);
  }
  if (typeof dpResetAllOutputs === 'function') {
    setTimeout(dpResetAllOutputs, 50);
  }
}
window._clearFormForNewObject = _clearFormForNewObject;

function newObj() {
  /* v379-autosave: confirm entfernt (Auto-Save aktiv) */
  /* ═══ v1268 · Erst sichern, DANN leeren ════════════════════════════════
     Marcels Befund vom 09.09.2026: ein Klick auf "Objekt anlegen" legt ZWEI
     Objekte an (Bild design/mockups/objekt.png, 2026-002 und 2026-1009,
     beide leer, beide um 05:10:39 - 28 ms auseinander).

     GEMESSEN auf Staging am 09.09.2026, Objekt 2026-001 geladen, ein Klick:
     der POST kam aus performSave, also aus dem dpTabSwitchSave() dieser
     Zeile - und er legte ein NEUES, LEERES Objekt an (2026-1025).

     Der Ablauf: dpTabSwitchSave() startet saveObj fuer das GELADENE Objekt.
     saveObj laeuft bis zu seinem ersten await (_checkObjIdConflict, ein
     GET /objects) und gibt die Kontrolle ab. newObj laeuft synchron weiter,
     setzt _currentObjKey = null und leert alle Felder. Wenn saveObj vom
     await zurueckkommt, liest es beides NEU: kein Key mehr -> POST statt
     PUT, leeres Formular -> leeres Objekt. Der Sicherungs-Save sichert also
     nicht das alte Objekt, sondern erzeugt eine Karteileiche. Kommt kurz
     darauf noch die leere Karte aus newobj-fixes.js durch, sind es zwei.

     Jetzt: laeuft wirklich ein Save fuer ein GELADENES Objekt, wird er
     abgewartet - erst danach wird geleert. Ohne geladenes Objekt (der
     Normalfall) bleibt alles synchron wie bisher.
     Der zweite Riegel sitzt in saveObj selbst (Kontextwechsel-Abbruch). */
  var _p = null;
  try { if (window.dpTabSwitchSave) { _p = window.dpTabSwitchSave(); } } catch (e) {} /* v782-always-save */
  if (_p && typeof _p.then === 'function' && window._currentObjKey) {
    var _weiter = function () { try { _newObjLeeren(); } catch (e) {} };
    /* v3198 · das Promise zurückgeben: wer danach Felder füllt (Quick-Check, Überführung), muss den Reset
       abwarten - sonst füllt er das noch geladene Objekt, und der verspätete Reset leert alles wieder. */
    return _p.then(_weiter, _weiter);
  }
  _newObjLeeren();
}

/* v1268: der bisherige Rumpf von newObj - alles ab dem Leeren der Felder.
   Eigene Funktion, damit er auch NACH einem abgewarteten Save laufen kann. */
function _newObjLeeren() {
  _dpPdfBausteineSetzen(null);   /* v3018a · neues Objekt: alle Bausteine an */
  FIELDS.forEach(function(id) {
    var e = document.getElementById(id);
    if (!e) return;
    /* v1815 · Eine Checkbox wird nicht durch e.value='' leer. Beide
       Leer-Wege (neues Objekt, Formular zuruecksetzen) liessen den Haken
       des vorigen Objekts stehen. */
    /* v1828 � Der STANDARD aus dem Markup, nicht blind false.
       `grenz_auto` steht im HTML auf `checked` - die Automatik fuer den
       Grenzsteuersatz ist ab Werk an. Ein Leeren auf false haette jedem
       neuen Objekt die Automatik abgeschaltet, ohne dass es jemand sieht.

         > Eine Leerlogik, die "leer = false" annimmt, bricht jeden
         > Haken, dessen Standard an ist. `defaultChecked` ist genau der
         > Wert, den das Markup setzt - und damit der einzig richtige. */
    if (e.type === 'checkbox') { e.checked = e.defaultChecked; return; }
    e.value = '';
  });
  /* v2257 · Dasselbe fuer Felder, deren Markup einen RICHTWERT traegt.
     Gemessen am 15.10.2026 (Videoreihe Modul 06): nach „Neues Objekt"
     standen die acht Sanierungs-Richtwerte (Fenster 8.000 € … Baeder
     10.000 €) leer - ein Haken bei „Baeder" ergab 0 €, und „In
     Sanierungskosten uebernehmen" meldete „erst Bereiche auswaehlen".
     Ebenso die Staffel im Detail-Modus der Mietentwicklung (3 x alle
     3 Jahre, 18 %) und drei Auswahllisten ohne Auswahl (brutto/netto,
     Verteilung Sanierung, Verteilung Inventar). Gefuellt wird nur, was
     setDefaults() nicht ohnehin setzt. */
  ['fesh_f_cost', 'fesh_e_cost', 'fesh_s_cost', 'fesh_h_cost', 'fesh_d_cost', 'fesh_b_cost', 'fesh_k_cost', 'fesh_o_cost',
   'me_anz', 'me_int', 'me_pct'].forEach(function (id) {
    var e = document.getElementById(id);
    if (e && e.defaultValue) e.value = e.defaultValue;
  });
  ['san_ust', 'san_tax_years', 'inv_tax_years'].forEach(function (id) {
    var e = document.getElementById(id);
    if (!e || e.tagName !== 'SELECT' || !e.options.length) return;
    var std = [].filter.call(e.options, function (o) { return o.defaultSelected; })[0] || e.options[0];
    e.value = std.value;
  });
  // V63.22: Auch QC-Felder explizit leeren (waren nicht in FIELDS)
  // Sonst behalten qc_kp / qc_nkm_grund / qc_nkm_stp / qc_nkm_garage / qc_nkm_sonst /
  // qc_ek / qc_knk / qc_zins / qc_tilg ihre Werte → Score "merkt" sich altes Objekt
  var qcIds = ['qc_kp','qc_nkm','qc_nkm_grund','qc_nkm_stp','qc_nkm_garage','qc_nkm_sonst',
               'qc_ek','qc_knk','qc_knk_eur','qc_san','qc_zins','qc_tilg','qc_d1','qc_d1z','qc_d1t',
               'qc_str','qc_hnr','qc_plz','qc_ort','qc_wfl','qc_baujahr'];
  qcIds.forEach(function(id) {
    var el = document.getElementById(id);
    if (el) el.value = '';
  });
  // V63.22: Score-Anzeige im QC + Tab Kennzahlen + Kaufempfehlung explizit zurücksetzen
  // (sonst bleibt der vorherige Donut/Score sichtbar bis der nächste Render kommt)
  ['qc-score-val','qc-score-label','qc-score-interpretation',
   'dealscore-box','ds2-box','hdr-cf-mon','hdr-bmy','hdr-dscr'].forEach(function(id) {
    var el = document.getElementById(id);
    if (el) {
      if (el.tagName === 'INPUT') el.value = '';
      else el.textContent = '—';
    }
  });
  // State.kpis nullen damit nächster compute() "Keine Daten" zurückgibt
  if (window.State && State.kpis) {
    State.kpis = {};
  }
  if (typeof imgs !== 'undefined') { imgs = []; renderImgs(); }
  window._aiText = '';
  window._aiAnalysis = null;
  _currentObjKey = null; _dpFireObjectReady(null); /* v946 */
  /* v771-status-reset: newObj ruft _clearFormForNewObject NICHT -> Status hier auf offen */
  window._currentObjData = {};
  window._taxYearlyOverrides = {};   /* v2214: Jahreswerte gehoeren zum Objekt */
  window._taxYearlyBemerkungen = {};
  var _dwS = document.getElementById('_deal_won_state'); if (_dwS) _dwS.value = 'false';
  var _dlS = document.getElementById('_deal_lost_state'); if (_dlS) _dlS.value = 'false';
  var _dwA = document.getElementById('_deal_won_at_state'); if (_dwA) _dwA.value = '';
  /* v3983 · F21 Gesamt-Flow 22.11.2026: die versteckten Felder waren zurückgesetzt, die Deal-Aktion aber nicht neu gezeichnet -
     nach „Als Objekt speichern“ im Quick-Check stand dort „Gewonnen · im Bestand“ des vorher offenen Objekts. */
  try { if (window.DealPilotDealAction && typeof DealPilotDealAction.initStatusSync === 'function') DealPilotDealAction.initStatusSync(); } catch (_eDs) {}
  /* v2164: der Ankauf-Stand gehoert zum OBJEKT. Ohne diese Zeile erbte ein
     neues Objekt den Stand des vorher geoeffneten (gemessen: 2026-1090
     "Unbenannt", offen, trug den Stand der Bismarckstr. 27). */
  window._dpAnkauf = null; window._dpAnkaufAuto = false; window._dpAnkaufRuhend = null;
  /* v2430: Einheiten, RND-Vorschlag und Potenzial-Ergebnis gehoeren ebenfalls dem Objekt (versteckte-felder-erben). */
  window._dpMfh = null; window._dpRnd = null; window._dpPotenzial = null; window._dpMarktdaten = null;   /* v3158 */
  // V58: Workflow-Bar zurücksetzen + Outputs nullen
  if (window.DealPilotWorkflow && typeof DealPilotWorkflow.renderProgressBar === 'function') {
    setTimeout(DealPilotWorkflow.renderProgressBar, 50);
  }
  if (typeof dpResetAllOutputs === 'function') {
    setTimeout(dpResetAllOutputs, 50);
  }
  // V36: Sofort eine vorläufige ID anzeigen (peek statt commit) — User sieht
  // direkt eine Nummer und kann sie auch sofort manuell ändern.
  if (typeof ObjNumbering !== 'undefined' && typeof ObjNumbering.peekNextLocal === 'function') {
    window._currentObjSeq = ObjNumbering.peekNextLocal();
    window._objSeqIsPreview = true;     // Flag: noch nicht in Counter committed
  } else {
    window._currentObjSeq = null;
    window._objSeqIsPreview = false;
  }
  var aiContent = document.getElementById('ai-content');
  if (aiContent) {
    /* v5650 · dieselbe Leer-Karte wie beim Laden eines Objekts ohne Analyse */
    aiContent.innerHTML = _dpPaLeerHtml();
  }
  // V25: Mini-AI-Block in Tab Kennzahlen zurücksetzen
  var miniBody = document.getElementById('ai-mini-body');
  if (miniBody) {
    miniBody.innerHTML = '<div class="ai-mini-empty">Klicke <strong>„Analyse starten"</strong>, um eine professionelle Investment-Bewertung deines Deals zu erhalten — inkl. Stärken, Risiken, Szenarien und Empfehlung.</div>';
  }
  var miniBtn = document.getElementById('ai-mini-run');
  if (miniBtn) miniBtn.textContent = 'Analyse starten';
  setDefaults();
  // V49: Statt Werte einfügen → leere Felder mit Placeholder als Beispiel
  if (typeof loadExamplePlaceholders === 'function') {
    loadExamplePlaceholders();
  } else {
    loadExample();
  }
  calcNow();
  updHeader();
  // V63.8: QC-Host als "noch nicht gerendert" markieren damit der QC für das neue Objekt neu rendert
  var qcHost = document.getElementById('qc-tab-host');
  if (qcHost) qcHost.dataset.rendered = '0';
  // V63.24 NEU: Wenn der User in der "Alle Objekte"-Übersicht war, raus da
  // — sonst bleibt er in der Übersicht und sieht das neu angelegte Einzelobjekt nicht.
  if (typeof setMainView === 'function') {
    setMainView('single');
  }
  // V63.76: Investmentprofil-Defaults anwenden (vor Quick-Check, damit beim
  // Tippen schon Tilgung/Zinsbindung/EK-Quote/Bundesland/Steuern befüllt sind).
  if (window.DealPilotInvestmentProfile && typeof window.DealPilotInvestmentProfile.applyToNewObject === 'function') {
    try { window.DealPilotInvestmentProfile.applyToNewObject(); } catch (e) {}
  }
  // V63.77 FIX: "Neues Objekt" landet im Tab "Objekt" (Index 0) mit voller Tab-Bar.
  // Falls der User vorher im Quick-Check-Standalone-Mode war, diesen sauber verlassen.
  if (typeof exitQuickCheckMode === 'function') exitQuickCheckMode();
  if (typeof switchTab === 'function') switchTab(0);
  renderSaved();
  toast('Neues Objekt angelegt — ID: ' + (window._currentObjSeq || '–'));
  // V63.32: Workflow-Bar Position robust setzen.
  // 1) Sofort manuell auf 108px (= 64 sticky-top der Tabs + 44 Höhe) damit nie ein "Sprung" passiert
  // 2) Dann via _updateWfTop() präzise messen wenn DOM-Reflow fertig ist
  document.documentElement.style.setProperty('--wf-top', '102px');
  if (typeof window._updateWfTop === 'function') {
    setTimeout(window._updateWfTop, 50);
    setTimeout(window._updateWfTop, 200);
    setTimeout(window._updateWfTop, 600);
  }
  // V65.2: Sichtbarkeit der Workflow-Bar gemäß User-Setting respektieren — sonst wird
  // sie nach Tab-Wechsel/newObj() unbeabsichtigt wieder eingeblendet.
  if (typeof window.applyWorkflowBarVisibility === 'function') {
    setTimeout(window.applyWorkflowBarVisibility, 100);
  }
  /* v1268: "das Leeren ist durch". newobj-fixes.js haengt daran die leere
     Karte - beim abgewarteten Save kaeme sein setTimeout(60) sonst zu frueh,
     saehe den noch gesetzten _currentObjKey und legte gar keine Karte an. */
  try { window.dispatchEvent(new Event('dp:newobj-ready')); } catch (e) {}
}
window._newObjLeeren = _newObjLeeren;

// ══════════════════════════════════════════════════
// LIST / RENDER SIDEBAR
// ══════════════════════════════════════════════════
// V98: Performance-Optimierung
//   1) Kein "Lade..."-Flash mehr — vorherige Cards bleiben sichtbar während neue Daten geholt werden
//   2) In-Memory-Cache (TTL 60s) für die Objekt-Liste — Tab-Wechsel triggern keinen API-Call mehr
//   3) Debounce: mehrere renderSaved()-Aufrufe innerhalb von 80ms werden zu einem einzigen zusammengefasst
//   4) Wenn die DOM-Liste schon korrekte Cards zeigt und der Cache frisch ist → nur live-Daten der aktiven Karte updaten
var _renderCache = { items: null, ts: 0, ttl: 60 * 1000 };
/* v4010 · Marcel 23.11.2026: das Portfolio-Cockpit erst zeigen, wenn mindestens ein Objekt gewonnen
   (im Bestand) ist, die leere Ansicht verwirrt. Gezaehlt aus DERSELBEN Listenabfrage wie die Karten,
   vor dem Mandanten- und Kundenfilter, ohne Objekte, die fuer den Kunden weitergefuehrt werden
   (kunde_ziel 'kunde', wie dashboard.js wonList). Gesperrt per Klasse, nie per Inline-Stil (v1935d), mit
   #sidebar-Anker: aside.sidebar .sb-act-item{display:flex!important} (0,2,1) schlaegt jede schwaechere
   Sperre (v3495). #sb-actions-accordion: ab 1025 px steht das Register in der .dpl-schiene (v3962a). */
(function _dpCockpitSperreStil() {
  try {
    if (document.getElementById('dp-cockpit-sperre')) return;
    var st = document.createElement('style'); st.id = 'dp-cockpit-sperre';
    var sel = ".sb-act-item[onclick=\"sbActionsAction('cockpit')\"]:not(.dp-frei)";
    st.textContent = sel + ',html body #sidebar ' + sel + ',html body #sb-actions-accordion ' + sel + '{display:none !important}';
    (document.head || document.documentElement).appendChild(st);
  } catch (e) {}
})();
function _dpBestandMelden(items) {
  var n = 0;
  try { (items || []).forEach(function (o) { if (o && o.deal_won && o.kunde_ziel !== 'kunde') n++; }); } catch (e) {}
  var hat = n > 0, vorher = window._dpHatBestand;
  window._dpHatBestand = hat;
  try { document.querySelectorAll(".sb-act-item[onclick=\"sbActionsAction('cockpit')\"]").forEach(function (b) { b.classList.toggle('dp-frei', hat); }); } catch (e) {}
  if (vorher !== hat) { try { window.dispatchEvent(new CustomEvent('dp:bestand', { detail: { anzahl: n, hat: hat } })); } catch (e) {} }
  /* v5020 · Leerzustände (js/leerzustand.js): Menüeinträge ohne Objekt bzw. ohne Bestand aus */
  try { if (window.DpLeerzustand) window.DpLeerzustand.melden((items || []).length, hat); } catch (e) {}
}
/* v5020 · Marcel 25.11.2026 („Sachen, die keinen Sinn machen, ausblenden oder vereinfachen“): statt des grauen Satzes
   ein Weg zum ersten Objekt. Quick Boarding und Neues Objekt wie im Menü. */
function _sbLeer() {
  return '<div class="sb-empty sb-leer"><b>Noch kein Objekt</b><p>Leg dein erstes Objekt an. Danach stehen hier deine Objekte im Ankauf und im Bestand.</p>'
    + '<button type="button" class="haupt" onclick="if(window.newObj)newObj()">Erstes Objekt anlegen</button>'
    + '<button type="button" onclick="if(window.sbActionsAction)sbActionsAction(&quot;quickcheck&quot;)">Quick Boarding</button></div>';
}
/* v729-allobj-cache: Cache fuer getAllObjectsData (verhindert N+1-Flut -> 429). TTL 8s + inflight-dedup. */
var _allObjCache = { data: null, ts: 0, ttl: 8000, inflight: null };
var _renderTimer = null;
var _renderInflight = null;

function invalidateRenderCache() {
  _renderCache.items = null;
  _renderCache.ts = 0;
  /* v729-allobj-cache */ _allObjCache.data = null; _allObjCache.ts = 0; _allObjCache.inflight = null;
}
window.invalidateRenderCache = invalidateRenderCache;
/* v5380p2 · Vorschau-Stand geladen (karten_loeschen, eigennutzer): Liste einmal neu zeichnen, damit Karte und Menue zur Freigabe passen */
try { window.addEventListener('dp:vorschau', function () { try { if (typeof renderSaved === 'function') renderSaved({ _immediate: true }); } catch (e) {} }); } catch (e) {}

async function renderSaved(opts) {
  /* v2031a - HIER, nicht auf oberster Ebene. `_renderRichCard` ist in
     DIESER Funktion deklariert (Z. 1333); ein Export davor lief gegen
     ein undefiniertes Symbol. Funktionsdeklarationen werden im Bereich
     hochgezogen, deshalb steht die Zeile sicher ganz oben.

     `node --check` hat das NICHT gesehen - die Syntax war in Ordnung.
     Gefangen hat es erst `tools/frontend-konstanten.mjs`, also ein
     echter Lauf: "FEHLGESCHLAGEN: _renderRichCard is not defined". */
  window._renderRichCard = _renderRichCard;
  // V314b-rendersaved-token-check: Vor Login KEIN /objects-Fetch.
  // Stille Rueckkehr — Sidebar bleibt im natuerlichen Zustand.
  if (!window.Auth || typeof window.Auth.isLoggedIn !== 'function' || !window.Auth.isLoggedIn()) {
    return;
  }
  // Debounce: wenn schon ein Aufruf in 80ms ansteht, brechen ab und merken
  opts = opts || {};
  if (_renderTimer && !opts._immediate) {
    clearTimeout(_renderTimer);
  }
  if (!opts._immediate) {
    return new Promise(function(resolve) {
      _renderTimer = setTimeout(function() {
        _renderTimer = null;
        renderSaved({_immediate: true}).then(resolve);
      }, 80);
    });
  }

  var list = document.getElementById('sb-list');
  if (!list) return;

  // V98: Helper-Functions für die neuen reichen Cards
  function _esc(s) { return ('' + (s == null ? '' : s)).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
  function _fmtEUR(n) {
    if (n == null || isNaN(n)) return '—';
    return Math.round(parseFloat(n)).toLocaleString('de-DE') + ' €';
  }
  function _fmtCF(n) {
    if (n == null || isNaN(n)) return null;
    var v = parseFloat(n);
    var sign = v >= 0 ? '+' : '';
    return sign + Math.round(v).toLocaleString('de-DE') + ' €';
  }
  function _fmtPct(n) {
    if (n == null || isNaN(n)) return null;
    var v = parseFloat(n);
    if (Math.abs(v) <= 1) v = v * 100; // ratio → prozent
    return v.toFixed(2).replace('.', ',') + ' %';
  }
  function _dscrClass(d) {
    if (d == null || isNaN(d)) return 'neutral';
    var v = parseFloat(d);
    /* v2240 · Schwellen aus den Einstellungen (DealPilotSchwellen), Einstufung im Kern */
    if (window.Dscr && Dscr.classify) {
      return Dscr.classify(v, window.DealPilotSchwellen ? DealPilotSchwellen.get() : null);
    }
    if (v >= 1.2) return 'good';
    if (v >= 1.0) return 'warn';
    return 'bad';
  }
  function _cfClass(cf) {
    if (cf == null || isNaN(cf)) return 'neutral';
    return parseFloat(cf) >= 0 ? 'good' : 'bad';
  }
  function _shortAddr(name) {
    // "Dresdenstr. 116 Herford" → { street: 'Dresdenstr. 116', city: 'Herford' }
    if (!name) return { street: 'Unbenannt', city: '' };
    // V27: "(Kopie)" und ähnliche Suffixe rausfiltern (auch falls noch in alten Daten drin)
    name = name.replace(/\s*\(Kopie\)/gi, '').trim();
    var parts = name.split(/\s+/);
    if (parts.length <= 2) return { street: name, city: '' };
    /* v2952 · Ort aus mehreren Woertern: hinter der Hausnummer trennen, nicht
       vor dem letzten Wort ("Parkstr. 9 Bad Oeynhausen" zeigte "Parkstr. 9 Bad, Oeynhausen") */
    for (var i = parts.length - 2; i >= 1; i--) {
      if (/^\d+[a-z]?([-\/]\d+[a-z]?)?$/i.test(parts[i])) {
        return { street: parts.slice(0, i + 1).join(' '), city: parts.slice(i + 1).join(' ') };
      }
    }
    var city = parts.pop();
    return { street: parts.join(' '), city: city };
  }

  /**
   * V26: Mockup-konforme Mini-Card mit Foto-Header + Inline-Charts.
   * V63.4: Investor-Ribbon wenn ds2Score vorhanden (analog zur Header-Score-Karte)
   * opts: { key, seq, name, kp, cf_ns, dscr, bmy, photoSrc, hasAi, isActive, date, ds2Score }
   */
  /* v844-card-kaufdat: Kaufdatum robust nach de-DE formatieren.
     Akzeptiert 'YYYY-MM-DD', 'DD.MM.YYYY', ISO-Strings. Faellt auf Rohwert zurueck. */
  /* ── v1234 · Der Halter auf der Karte ist eine ID, kein Name ──────────────
     Gemessen am 04.09.2026 auf Staging: die Karten zeigten `mmtlt8yq2fq`.
     Das ist die Mandanten-ID aus `dp_mandanten` — fuer den Nutzer kryptisch,
     und ausgerechnet nach einer Ueberfuehrung, wo er sehen will, DASS das
     Objekt jetzt der Gesellschaft gehoert. Bei `privat` fiel es nie auf, weil
     die ID zufaellig lesbar ist.

     Aufgeloest wird ueber DealPilotMandanten.get() — die eine Stelle, die die
     Liste fuehrt. ACHTUNG: get() liefert als Rueckfall den ERSTEN Mandanten,
     nicht null. Deshalb wird die ID gegengeprueft. Passt sie nicht (Modul
     nicht geladen, Mandant geloescht), bleibt die Zeile LEER — eine
     kryptische Kennung ist schlechter als gar keine Angabe. */
  function _halterName(id) {
    var h = (id == null) ? '' : String(id).trim();
    if (!h) return '';
    try {
      if (window.DealPilotMandanten && typeof DealPilotMandanten.get === 'function') {
        var m = DealPilotMandanten.get(h);
        if (m && m.id === h && m.name) return m.name;
      }
    } catch (e) {}
    return (h === 'privat') ? 'Privat' : '';
  }
  function _fmtKaufdat(v) {
    if (!v) return '';
    try {
      var str = String(v).trim();
      if (/^\d{2}\.\d{2}\.\d{4}$/.test(str)) return str;            // schon de-DE
      var m = str.match(/^(\d{4})-(\d{2})-(\d{2})/);                  // YYYY-MM-DD[...] 
      if (m) return m[3] + '.' + m[2] + '.' + m[1];
      var d = new Date(str);
      if (!isNaN(d.getTime())) return d.toLocaleDateString('de-DE');
      return str;
    } catch (e) { return String(v); }
  }
  function _renderRichCard(opts) {
    /* v2031 - die Zutaten je Objekt merken. Die Doppelkarte baut ihre
       Rueckseite daraus: dasselbe Objekt, dieselbe Adresse, dasselbe
       Bild - nur die Zahlen vom Ankauf.

       Das steht HIER und nicht an den zwei Aufrufstellen: so kann
       keine vergessen werden, und eine dritte bekaeme es umsonst. */
    try {
      /* v2031b - NICHT merken, wenn die Doppelkarte selbst gebaut hat.
         Sonst ueberschreibt ihr eigener Aufruf den Merker mit den
         Ankauf-Zutaten, und die Vorderseite wird danach aus ihnen
         gebaut - die Karte liess sich nicht mehr zurueckdrehen.
         Gemessen: nach einer Drehung trug _dkOpts[key].ankaufBand ein
         Datum. Ein Merker, der von seinem eigenen Leser beschrieben
         wird, ist keiner. */
      if (opts && opts.key && !opts._dkAbgeleitet) {
        if (!window._dkOpts) window._dkOpts = {};
        window._dkOpts[opts.key] = opts;
      }
    } catch (e) {}
    var addr = _shortAddr(opts.name);
    var seqHtml = opts.seq
      ? '<span class="sbc-seq' + (opts.isDuplicateSeq ? ' sbc-seq-dup' : '') + '"' +
        (opts.isDuplicateSeq ? ' title="⚠ Diese ID kommt mehrfach vor — bitte ändern (Klick auf Karte → Header → ID anklicken)"' : '') +
        '>' + _esc(opts.seq) + (opts.isDuplicateSeq ? ' ⚠' : '') + '</span>'
      : '';
    // V74: Roboter-Emoji durch professionellen Sparkle-SVG (passend zum Goldakzent) ersetzt
    var aiHtml = opts.hasAi ? '<span class="sbc-ai-badge" title="KI-Analyse vorhanden"><svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M12 0l2.5 7.5L22 10l-7.5 2.5L12 20l-2.5-7.5L2 10l7.5-2.5z" fill-opacity=".9"/><circle cx="19" cy="3" r="1.5"/><circle cx="3" cy="19" r="1.2"/></svg></span>' : '';
    // V63.25: Investor-Ribbon NUR wenn opts.showInvestor === true
    // (= Plan investor/pro UND DS2-Pflichtfelder ausgefüllt). Vorher wurde das
    // Sternchen schon angezeigt sobald ds2Score != null war (also auch im Starter
    // bei der Heuristik) — das war falsch.
    var investorRibbon = opts.showInvestor ?
      '<div class="sbc-investor-ribbon" title="Investor Deal Score berechnet">' +
        '<svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>' +
        '<span>Investor</span>' +
      '</div>' : '';
    // V104: Won-Badge — grünes Häkchen + "Zuschlag" wenn dealWon=true
    var wonRibbon = opts.dealWon ?
      '<div class="sbc-won-ribbon" title="Zuschlag erhalten — landet im Track Record + Bankexport">' +
        '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>' +
        '<span>Won</span>' +
      '</div>' : '';
    // V321-lost-ribbon: rotes X + "Lose" wenn dealLost=true (analog Won, oben links)
    var lostRibbon = opts.dealLost ?
      '<div class="sbc-lost-ribbon" title="Deal als verloren markiert">' +
        '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>' +
        '<span>LOST</span>' + /* V322-lost-text */
      '</div>' : '';
    // V63.25: Hinweis "DS2 ergänzen" wenn der Plan das Feature hat aber dieses
    // Objekt es noch nicht berechnet hat (= Upgrade-Pfad sichtbar).
    var ds2HintBadge = opts.canDs2 && !opts.showInvestor ?
      '<div class="sbc-ds2-hint" title="DS2 = Investor Deal Score 2.0 — die Bewertung aus 24 Kennzahlen. Dein Plan kann ihn: fülle die fehlenden Felder aus, dann wird er für dieses Objekt gerechnet.">⚡ DS2</div>' : '';

    // V30: Mit Foto → reines Bild (kein Icon-Overlay).
    //      Ohne Foto → Haus-Icon als Platzhalter.
    var thumb = opts.photoSrc
      ? '<div class="sbc-thumb sbc-thumb-photo" style="background-image:url(\'' + _esc(opts.photoSrc) + '\')"></div>'
      : '<div class="sbc-thumb sbc-thumb-empty">' +
          '<div class="sbc-thumb-icon">' + _houseIcon() + '</div>' +
        '</div>';

    // ── DSCR/LTV Mini-Card mit Slider + Marker ──
    // V110: Klick toggelt zwischen DSCR und LTV (Marcels Wunsch)
    var dscrVal = (opts.dscr != null && !isNaN(opts.dscr)) ? parseFloat(opts.dscr) : null;
    var ltvVal  = (opts.ltv  != null && !isNaN(opts.ltv))  ? parseFloat(opts.ltv)  : null;
    // LTV kommt als 0..1 oder 0..100 — normalisieren
    if (ltvVal != null && Math.abs(ltvVal) <= 1) ltvVal = ltvVal * 100;
    var dscrCard = '';
    if (dscrVal != null) {
      var dscrCls = _dscrClass(opts.dscr);
      // DSCR-Marker: 0 → 0%, 1.0 → 33%, 1.5 → 66%, 2+ → 100%
      var dscrMarkerPct = Math.min(100, Math.max(0, (Math.min(dscrVal, 2.0) / 2.0) * 100));
      // v2240 · LTV-Klasse nach den Einstellungen: gruen bis max_ltv (Vorgabe 90), gelb bis 100, darueber rot
      var _swL = window.DealPilotSchwellen ? DealPilotSchwellen.get() : { ltvGruen: 90, ltvRot: 100 };
      var ltvCls = (ltvVal == null) ? 'neutral'
                 : ltvVal <= _swL.ltvGruen ? 'good'
                 : ltvVal <= _swL.ltvRot ? 'warn'
                 : 'bad';
      // LTV-Marker: 0 → 0%, 100 → 100%, > 100 → 100% (gekappt)
      var ltvMarkerPct = ltvVal == null ? 0 : Math.min(100, Math.max(0, ltvVal));
      var dscrAlertIcon = dscrCls === 'bad' ? '<span class="sbcm-alert">⚠</span>' : '';
      var ltvAlertIcon  = ltvCls  === 'bad' ? '<span class="sbcm-alert">⚠</span>' : '';
      // Toggle nur wenn LTV vorhanden ist — sonst nur DSCR-Anzeige ohne Click
      var hasToggle = (ltvVal != null);
      var toggleAttrs = hasToggle
        ? ' sbcm-toggleable" data-mode="dscr"' +
          ' data-dscr-val="' + dscrVal.toFixed(2).replace('.', ',') + '"' +
          ' data-dscr-fill="' + dscrMarkerPct.toFixed(1) + '"' +
          ' data-dscr-cls="' + dscrCls + '"' +
          ' data-ltv-val="' + ltvVal.toFixed(1).replace('.', ',') + ' %"' +
          ' data-ltv-fill="' + ltvMarkerPct.toFixed(1) + '"' +
          ' data-ltv-cls="' + ltvCls + '"' +
          ' onclick="event.stopPropagation();_toggleSbcDscr(this)"' +
          ' title="Klick: zwischen DSCR und LTV wechseln'
        : '" title="Debt Service Coverage Ratio';
      var initialLabel = 'DSCR';
      var initialVal   = dscrVal.toFixed(2).replace('.', ',');
      var initialFill  = dscrMarkerPct;
      var initialAlert = dscrAlertIcon;
      dscrCard =
        '<div class="sbcm sbcm-' + dscrCls + toggleAttrs + '">' +
          '<div class="sbcm-head"><span class="sbcm-label" data-dscr-label>' + initialLabel + '</span>' +
            (hasToggle ? '<span class="sbcm-toggle-ico">⇅</span>' : '<span class="sbcm-info">ⓘ</span>') +
          '</div>' +
          '<div class="sbcm-val-row"><span class="sbcm-val" data-dscr-out>' + initialVal + '</span>' +
            '<span data-dscr-alert>' + initialAlert + '</span>' +
          '</div>' +
          '<div class="sbcm-track">' +
            '<div class="sbcm-track-fill" data-dscr-fillel style="width:' + initialFill + '%"></div>' +
            '<div class="sbcm-track-marker" data-dscr-markerel style="left:' + initialFill + '%"></div>' +
          '</div>' +
          '<div class="sbcm-scale" data-dscr-scale><span>0</span><span>1</span><span>1,5</span><span>2+</span></div>' +
        '</div>';
    }

    // ── CF Mini-Card mit Sparkline ──
    // V63.10 KRITISCHER FIX: cf_ns ist JÄHRLICH gespeichert (State.kpis.cf_ns aus calc.js).
    // Default-Anzeige ist Jahr (nicht durch ×12 verfälscht). Klick toggelt zwischen Jahr und Monat.
    var cfVal = (opts.cf_ns != null && !isNaN(opts.cf_ns)) ? parseFloat(opts.cf_ns) : null;
    var cfCard = '';
    if (cfVal != null) {
      var cfCls = _cfClass(opts.cf_ns);
      // V63.10: cfVal IST der Jahres-Wert. Monat = cfVal / 12.
      var cfYearVal  = cfVal;
      var cfMonthVal = cfVal / 12;
      var cfYearTxt  = (cfYearVal >= 0 ? '+' : '') + Math.round(cfYearVal).toLocaleString('de-DE') + ' €';
      var cfMonthTxt = (cfMonthVal >= 0 ? '+' : '') + Math.round(cfMonthVal).toLocaleString('de-DE') + ' €';
      var trend = (opts._cfTrend && opts._cfTrend.length >= 4) ? opts._cfTrend : _synthTrend(cfVal);
      cfCard =
        '<div class="sbcm sbcm-' + cfCls + ' sbcm-toggleable" data-mode="year" data-month-val="' + _esc(cfMonthTxt) + '" data-year-val="' + _esc(cfYearTxt) + '" onclick="event.stopPropagation();_toggleSbcCf(this)" title="Klick: zwischen Jahr und Monat wechseln">' +
          '<div class="sbcm-head"><span class="sbcm-label" data-cf-label>CF/J</span><span class="sbcm-toggle-ico">⇅</span></div>' +
          '<div class="sbcm-val" data-cf-val>' + cfYearTxt + '</div>' +
          '<svg class="sbcm-spark" viewBox="0 0 100 30" preserveAspectRatio="none">' +
            _sparklinePath(trend) +
          '</svg>' +
        '</div>';
    }

    // ── BMR/NMR Mini-Card mit Bar ──
    // V63.7: Klick toggelt zwischen BMR (Brutto) und NMR (Netto)
    var bmrVal = (opts.bmy != null && !isNaN(opts.bmy)) ? parseFloat(opts.bmy) : null;
    var bmrCard = '';
    if (bmrVal != null) {
      var bmrPct = Math.abs(bmrVal) <= 1 ? bmrVal * 100 : bmrVal;
      // NMR ≈ BMR × 0.7-0.8 (nach Bewirtschaftungskosten). Heuristik wenn nicht direkt vorhanden:
      var nmrPct = (opts.nmr != null && !isNaN(opts.nmr))
        ? (Math.abs(opts.nmr) <= 1 ? opts.nmr * 100 : opts.nmr)
        : (bmrPct * 0.75);    // Heuristik: 25% Bewirtschaftungs-Anteil
      var bmrFillPct = Math.min(100, Math.max(0, (bmrPct / 10) * 100));
      var nmrFillPct = Math.min(100, Math.max(0, (nmrPct / 10) * 100));
      bmrCard =
        '<div class="sbcm sbcm-info sbcm-toggleable" data-mode="bmr" ' +
             'data-bmr-val="' + bmrPct.toFixed(2).replace('.', ',') + ' %" data-bmr-fill="' + bmrFillPct + '" ' +
             'data-nmr-val="' + nmrPct.toFixed(2).replace('.', ',') + ' %" data-nmr-fill="' + nmrFillPct + '" ' +
             'onclick="event.stopPropagation();_toggleSbcBmr(this)" title="Klick: zwischen BMR (Brutto) und NMR (Netto) wechseln">' +
          '<div class="sbcm-head"><span class="sbcm-label" data-bmr-label>BMR</span><span class="sbcm-toggle-ico">⇅</span></div>' +
          '<div class="sbcm-val" data-bmr-out>' + bmrPct.toFixed(2).replace('.', ',') + ' %</div>' +
          '<div class="sbcm-bar"><div class="sbcm-bar-fill" data-bmr-fillel style="width:' + bmrFillPct + '%"></div></div>' +
          '<div class="sbcm-scale"><span>0%</span><span>5%</span><span>10%</span></div>' +
        '</div>';
    }

    var miniCards = (dscrCard || cfCard || bmrCard)
      ? '<div class="sbc-mini-grid">' + dscrCard + cfCard + bmrCard + '</div>'
      : '';

    // V76: Adresse als EIGENE Zeile zwischen ObjektID-Header und Kaufpreis (Marcels Wunsch),
    // weiße Schrift. Vorher quetschte sich die Straße in Line 1 mit Badges → wurde abgeschnitten.
    var streetCity = addr.street + (addr.city ? (addr.street ? ', ' : '') + addr.city : '');

    // V80: Score-Block ist KEIN Kind von kp-row mehr — sitzt als position:absolute
    // Overlay rechts oben auf der Card. Damit kann der Body (Adresse + Kaufpreis)
    // sich frei nach oben/unten erstrecken und der Score überlappt nur im Notfall.
    var scoreOverlay = (opts.ds2Score != null)
      ? '<div class="sbc-score-overlay' + (opts.eigen ? ' sbc-haus' : '') + '">' +   /* v5270f4 · selbst genutzt: Haus-Score statt Investor-Score */
          '<div class="sbc-mini-score ' + opts.ds2ScoreCls + '" title="' + (opts.eigen ? 'Haus-Score' : 'DealScore 2.0') + ': ' + opts.ds2Score + '/100">' +
            '<svg viewBox="0 0 32 32" width="28" height="28"><circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" stroke-width="2.5" stroke-opacity="0.18"/>' +
            '<circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" stroke-width="2.5" stroke-dasharray="' + (opts.ds2Score / 100 * 81.7).toFixed(1) + ' 81.7" stroke-linecap="round" transform="rotate(-90 16 16)"/></svg>' +
            '<span class="sbc-mini-score-num">' + opts.ds2Score + '</span>' +
          '</div>' +
          '<span class="sbc-score-label ' + opts.ds2ScoreCls + '">' + _scoreLabel(opts.ds2Score) + '</span>' +
        '</div>'
      : '';

    /* v2031 - das Goldband der Rueckseite. Ohne es saehe der Ankauf
       aus wie der laufende Stand mit anderen Zahlen - und wer die
       Karte nur halb im Blick hat, liest den Ankaufspreis als
       heutigen. Ein Band, das sagt was man sieht, ist hier keine
       Zierde. */
    var ankaufBand = '';
    return '<div class="sb-card' + (opts.eigen ? ' sb-card-eigen' : '') /* v5200e2 · selbst genutzt: Vermieterkacheln blendet eigennutzer-app.js aus */ + (opts.ankaufBand ? ' sb-card-ankauf' : '') + (opts.isActive ? ' active' : '') + (opts.showInvestor ? ' has-investor-ribbon' : '') + (opts.dealWon ? ' deal-won' : '') + (opts.dealLost ? ' deal-lost' : '') /* V248-03 */ + '" data-key="' + _esc(opts.key) + '"' + (opts.dateUpdated ? ' data-updated="' + _esc(opts.dateUpdated) + '"' : '') /* v844-card-kaufdat: updated_at fuers Filtern */ + ' data-tip="' + _esc((opts.seq ? opts.seq + ' · ' : '') + (opts.name || '')) + '">' +
      ankaufBand +
      investorRibbon +
      wonRibbon +
      lostRibbon + /* V322-lost-ribbon-html */
      scoreOverlay +
      '<div class="sbc-top">' +
        thumb +
        '<div class="sbc-top-body">' +
          '<div class="sbc-top-line1">' +
            seqHtml +
            /* v2036 - HIER STAND DER DREH-KNOPF. Marcel: „vielleicht
               machen wir oben dann einen Umschalter ... dann bleiben die
               Karten wie sie sind."

               Drei Anlaeufe hat der Knopf auf der Karte gekostet: absolut
               gesetzt lag er ueber einer Kennzahl (v2031), im Fluss
               ordnete ihn jede Fassung anders ein (v2032), und das
               Goldband frass in der schmalen Fassung die ganze Zeile
               (v2035). Grund ist immer derselbe: die Karte hat VIER
               Darstellungsachsen, und jede Zugabe muss in allen
               Kombinationen passen.

               Ein Schalter AUSSERHALB der Karte muss das nicht. Die
               Karte bleibt, wie sie gebaut ist; gewechselt werden nur
               die Zahlen darin (doppelkarte.js). */
            aiHtml +
            ds2HintBadge +
            (opts.date ? '<span class="sbc-date">' + _esc(opts.date) + '</span>' : '') +
            '<span class="sbc-arrow">›</span>' +
          '</div>' +
          (streetCity ? '<div class="sbc-address" title="' + _esc(opts.name) + '">' + _esc(streetCity) + '</div>' : '') +
          /* v845-halter-nameonly: nur Name, kein 'Halter:'-Praefix, ganz klein */
          (opts.halter ? '<div class="sbc-halter" style="color:rgba(168,162,153,0.85);font-size:8.5px;font-weight:500;line-height:1.2;margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + _esc(opts.halter) + '</div>' : '') + /* v850-halter-inline */
          '<div class="sbc-kp-row">' +
            '<div class="sbc-kp">' + _fmtEUR(opts.kp) + '</div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      miniCards +
      /* v5380p2 · K1 ist Vorschau-Funktion karten_loeschen: ohne Freigabe die bisherige Knopfleiste (Prod-Stand vor v5200k1) */
      (!(window.DpVorschau && DpVorschau.istFrei && DpVorschau.istFrei('karten_loeschen') === true) ?
      '<div class="sbc-actions">' +
        '<button class="sbc-btn" onclick="event.stopPropagation();dupSaved(\'' + _esc(opts.key) + '\')" title="Duplizieren">⎘</button>' +
        '<button class="sbc-btn sbc-del" onclick="event.stopPropagation();delSaved(\'' + _esc(opts.key) + '\')" title="Löschen">×</button>' +
      '</div>' :
      /* v5200k1 · gut sichtbare Symbole, Löschen mit Rückfrage an der Karte (js/karten-loeschen.js) statt confirm() */
      '<div class="sbc-actions sbc-k1" data-key="' + _esc(opts.key) + '">' +
        '<button type="button" class="sbc-btn sbc-akt sbc-dup" onclick="event.stopPropagation();dupSaved(\'' + _esc(opts.key) + '\')" title="Duplizieren" aria-label="Duplizieren">' +
          '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/></svg></button>' +
        '<button type="button" class="sbc-btn sbc-akt sbc-del" onclick="event.stopPropagation();if(window.DpKartenLoeschen){DpKartenLoeschen.frage(this,\'' + _esc(opts.key) + '\')}else{delSaved(\'' + _esc(opts.key) + '\')}" title="Löschen" aria-label="Löschen">' +
          '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 7h15"/><path d="M9.5 7V5a1.5 1.5 0 0 1 1.5-1.5h2A1.5 1.5 0 0 1 14.5 5v2"/><path d="M6.5 7l.8 11.2A2 2 0 0 0 9.3 20h5.4a2 2 0 0 0 2-1.8L17.5 7"/><path d="M10.3 11v5M13.7 11v5"/></svg></button>' +
      '</div>') +
    '</div>';
  }

  // SVG-Helper
  function _houseIcon() {
    return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12L12 4l9 8"/><path d="M5 11v9h14v-9"/><path d="M10 20v-5h4v5"/></svg>';
  }
  function _synthTrend(currentValue) {
    // Synthetische, leicht ansteigende Trendkurve falls keine Historie vorliegt
    var v = currentValue || 0;
    var sign = v >= 0 ? 1 : -1;
    var amp = Math.max(50, Math.abs(v) * 0.4);
    var pts = [];
    for (var i = 0; i < 12; i++) {
      // leichter Anstieg + bisschen rauschen
      var p = v - amp + (i / 11) * amp * 1.5 + (Math.sin(i * 1.3) * amp * 0.15) * sign;
      pts.push(p);
    }
    pts.push(v);
    return pts;
  }
  function _sparklinePath(values) {
    if (!values || values.length < 2) return '';
    var min = Math.min.apply(null, values);
    var max = Math.max.apply(null, values);
    var range = max - min || 1;
    var stepX = 100 / (values.length - 1);
    var pts = values.map(function(v, i) {
      var x = i * stepX;
      var y = 28 - ((v - min) / range) * 24 - 2;
      return [x, y];
    });
    var d = 'M' + pts.map(function(p){ return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' L');
    var polyD = d + ' L' + pts[pts.length-1][0].toFixed(1) + ',30 L0,30 Z';
    return '<path d="' + polyD + '" fill="currentColor" opacity="0.18"/>' +
           '<path d="' + d + '" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>';
  }

  if (Auth.isApiMode()) {
    try {
      // V98: NUR "Lade..." zeigen wenn die Liste wirklich leer ist (erstes Render).
      //      Sonst bleiben die alten Cards sichtbar bis neue Daten kommen — kein Flash mehr.
      var listIsEmpty = !list.children.length || list.querySelector('.sb-empty');
      if (listIsEmpty && !_renderCache.items) {
        list.innerHTML = '<div class="sb-empty">Lade...</div>';
      }

      // V98: Cache nutzen wenn frisch (< 60s) und wir nicht explicit force-fresh wollen
      var now = Date.now();
      var useCache = _renderCache.items && (now - _renderCache.ts) < _renderCache.ttl && !opts.forceFresh;

      var items;
      if (useCache) {
        items = _renderCache.items;
      } else if (_renderInflight) {
        // V98: In-Flight-Dedup — wenn schon ein Fetch läuft, warten wir auf den (statt zweimal zu fetchen)
        var inflightResp = await _renderInflight;
        items = inflightResp.items || [];
      } else {
        // V30: Cache-Buster — verhindert dass Browser nach saveObj() ein gestale-tes thumbnail zeigt
        _renderInflight = Auth.apiCall('/objects?limit=100&_t=' + Date.now());
        try {
          var resp = await _renderInflight;
          items = resp.items || [];
          _renderCache.items = items;
          _renderCache.ts = now;
        } finally {
          _renderInflight = null;
        }
      }

      _dpBestandMelden(items);   /* v4010 */
      if (!items.length) {
        list.innerHTML = _sbLeer();   /* v5020 */
        return;
      }
      // V63.27: Sortierung — aktives Objekt zuerst, dann nach Sort-Modus
      var sortMode = _sbSortModus();
      // V98: items klonen damit Sort den Cache nicht mutiert
      items = items.slice();
      items.sort(_sbVergleich(sortMode));
      /* v1982: die Paare fuer die Gruppenkoepfe, aus DEMSELBEN Array wie die
         Karten - sonst zeigt ein Kopf auf eine Karte, die woanders steht. */
      _sbLagePaare = items.map(function(o) {
        return { key: o.id, klasse: sortMode === 'kunde' ? _sbKundeVon(o) : sortMode === 'nutzung' ? _sbNutzungVon(o) : _sbLageVon(o) };   /* v3640 · Gruppenkopf je Kunde, v5270f4 je Nutzung */
      });

      // V63.25: Duplikat-Detection — Set aller seq_no und markieren welche doppelt vorkommen
      var _seqCounts = {};
      items.forEach(function(o) {
        var s = o.seq_no || '';
        if (s) _seqCounts[s] = (_seqCounts[s] || 0) + 1;
      });
      var _dupSeqs = {};
      Object.keys(_seqCounts).forEach(function(s) {
        if (_seqCounts[s] > 1) _dupSeqs[s] = true;
      });

      /* v815-sb-filter: Mandanten-Switch rendern + Liste nach aktivem Mandanten filtern */
      try { if (window.DealPilotMandanten) { if (DealPilotMandanten.renderSidebarChips) DealPilotMandanten.renderSidebarChips(); if (DealPilotMandanten.filterByHalter) items = DealPilotMandanten.filterByHalter(items); } } catch (_e) {}
      if (!items.length) { list.innerHTML = _addNewBtn() + '<div class="sb-empty">Keine Objekte f\u00fcr diesen<br>Mandanten.</div>'; return; }
      /* v3640 · Filter nach Kunde (Partner, uebernommene Kundenobjekte). Steht der gewaehlte Kunde in der Liste nicht
         mehr, faellt der Filter weg statt eine leere Liste zu zeigen. */
      var _kf = _sbKundeFilter(), _kfBand = '';
      if (_kf) {
        var _kfItems = items.filter(function (o) { return o.kunde_client_id === _kf; });
        if (_kfItems.length) { items = _kfItems; _kfBand = _sbKundeFilterBand(_sbKundeVon(_kfItems[0]), _kfItems.length); }
        else _sbKundeFilterSetzen(null, true);
      }
      /* v5270f4 · Filter nach Nutzung (Marcel 30.11.2026: Sortierung fuer selbst genutzte Immobilien fehlt noch).
         Ergibt der Filter nichts mehr, faellt er weg statt eine leere Liste zu zeigen. */
      var _nf = _sbNutzungFilter();
      if (_nf) {
        var _nfItems = items.filter(function (o) { return _sbNutzungVon(o) === _nf; });
        if (_nfItems.length) { _kfBand += _sbNutzungFilterBand(_nf, _nfItems.length); items = _nfItems; }
        else _sbNutzungFilterSetzen(null, true);
      }
      list.innerHTML = _addNewBtn() + _kfBand + items.map(function(o) {
        // V63.26: KONSISTENTER Score-Pfad
        // Plan-Gate für Investor-Sternchen
        var hasDs2Feature = false;
        if (window.DealPilotConfig && DealPilotConfig.pricing && typeof DealPilotConfig.pricing.hasFeature === 'function') {
          hasDs2Feature = DealPilotConfig.pricing.hasFeature('deal_score_v2');
        }
        var showInvestor = !!(hasDs2Feature && (o.ds2_computed || o.ds2_score_persist != null));  /* v403-ds2-gate */

        // Score-Auswahl:
        //   - Plan kann DS2 + DS2 wirklich berechnet → DS2-Score (aus DB)
        //   - sonst → DealPilot Score (aus DB)
        var ds2Score = null, ds2Cls = '';
        var liveCf = null, liveDscr = null, liveBmy = null, liveKp = null;

        if (showInvestor && o.ds2_score_persist != null) {
          ds2Score = o.ds2_score_persist;
        } else if (o.dealpilot_score != null) {
          ds2Score = o.dealpilot_score;
        }

        // Aktive Karte: live aus DOM für Sofort-Update beim Tippen
        if (o.id === _currentObjKey) {
          try {
            var _useDs2 = showInvestor;
            /* v5670b · solange der Marktbericht des Objekts lädt, zeigt die aktive Karte den gespeicherten Score statt eines
               Zwischenstands ohne Marktmiete (gemessen Westerfeldstr. 146: 69 für einige Sekunden, gespeichert 67) */
            var _wzK = !window.DpWertZielbild || typeof DpWertZielbild.bereit !== 'function' || DpWertZielbild.bereit();
            if (_useDs2 && !_wzK) { /* gespeicherter Wert bleibt (ds2Score oben) */ }
            else if (_useDs2 && window.DealScore2 && typeof window._buildDeal2FromState === 'function') {
              var liveDeal = window._buildDeal2FromState();
              var liveResult = window.DealScore2.compute(liveDeal);
              if (liveResult && liveResult.score) ds2Score = Math.round(liveResult.score);
            } else if (typeof DealScore !== 'undefined' && typeof DealScore.compute === 'function') {
              var liveDp = DealScore.compute();
              if (liveDp && liveDp.score) ds2Score = Math.round(liveDp.score);
            }
            /* v3016p · unter 70 % der KPIs kein Score auf der Karte */
            try { var _vqK = window.dpScoreVollstaendigkeit ? window.dpScoreVollstaendigkeit() : null; if (_vqK && !_vqK.belastbar) ds2Score = null; } catch (eV) {}
            function _v(id) { var e = document.getElementById(id); return e ? e.value : ''; }
            function _n(id) { return (typeof parseDe === 'function') ? parseDe(_v(id)) : (parseFloat(_v(id)) || 0); }
            liveKp = _n('kp');
            var cfMonEl = document.getElementById('hdr-cf-mon');
            var dscrEl  = document.getElementById('hdr-dscr');
            var bmyEl   = document.getElementById('hdr-bmy');
            if (cfMonEl) liveCf  = parseDe((cfMonEl.textContent || '').replace(/[^\d.,-]/g, ''));
            if (dscrEl)  liveDscr = parseDe((dscrEl.textContent || '').replace(/[^\d.,-]/g, ''));
            if (bmyEl)   liveBmy  = parseDe((bmyEl.textContent || '').replace(/[^\d.,-]/g, ''));
            /* v2852 · die Kopfzeilen hdr-cf-mon/hdr-dscr/hdr-bmy gibt es nicht
               mehr - die aktive Karte zeigte deshalb die gespeicherten Werte
               (2026-001: CF/J +4.167 €, Reiter +4.547 €). Die Kennzahlen kommen
               jetzt aus State.kpis, wenn sie zu DIESEM Objekt gehoeren (_fuer).
               cf_ns ist JAHRES-Cashflow, wie die Spalte der Liste. */
            var _Kc = (window.State && State.kpis && State.kpis._fuer === o.id) ? State.kpis : null;
            if (_Kc) {
              if (isFinite(_Kc.cf_ns)) liveCf = _Kc.cf_ns;
              if (isFinite(_Kc.dscr)) liveDscr = _Kc.dscr;
              if (isFinite(_Kc.bmy)) liveBmy = _Kc.bmy;
              if (isFinite(_Kc.kp) && _Kc.kp > 0) liveKp = _Kc.kp;
              if (isFinite(_Kc.ltv)) o = Object.assign({}, o, { ltv: _Kc.ltv });
            }
          } catch(e) {}
        }

        // Letzter Fallback: Heuristik aus bmy für Alt-Objekte (vor V63.26) ohne persistierten Score
        if (ds2Score == null && o.bmy != null && !isNaN(o.bmy)) {
          if (typeof DealScore !== 'undefined' && typeof DealScore.computeFromKpis === 'function') {
            try {
              var bmrPct = Math.abs(o.bmy) <= 1 ? o.bmy * 100 : o.bmy;
              var nmrPct = (o.nmy != null) ? (Math.abs(o.nmy) <= 1 ? o.nmy * 100 : o.nmy) : bmrPct * 0.7;
              var cfMon  = (o.cf_ns != null) ? o.cf_ns / 12 : 0;
              var ltvPct = (o.ltv != null)   ? (Math.abs(o.ltv) <= 1 ? o.ltv * 100 : o.ltv) : 80;
              var dscrV  = (o.dscr != null)  ? o.dscr : 1.2;
              var kpVal  = o.kaufpreis || 1;
              var resCard = DealScore.computeFromKpis({
                kp: kpVal,
                cf_m: cfMon,
                nmy: nmrPct,
                ltv: ltvPct,
                dscr: dscrV,
                wp_kpi: kpVal * 0.05,
                mstg: 1.5
              });
              if (resCard && resCard.score) ds2Score = Math.round(resCard.score);
            } catch(e) {}
          }
        }
        /* v5270f4 · selbst genutzt: die Karte zeigt den Haus-Score (ohne gespeicherten Haus-Score keinen Ring) */
        if (o.nutzung === 'eigen' && _sbEigFrei()) {   /* v5380p2 */ var _hsL = (o.id === _currentObjKey && window.DpEigApp && DpEigApp.hausScore) ? DpEigApp.hausScore() : null; ds2Score = _hsL != null ? _hsL : _sbHausScore(o); }
        if (ds2Score != null) {
          ds2Cls = ds2Score >= 85 ? 'sbc-score-green-strong' :
                   ds2Score >= 70 ? 'sbc-score-green' :
                   ds2Score >= 50 ? 'sbc-score-gold' : 'sbc-score-red';
        }
        return _renderRichCard({
          /* v2031: die Ankauf-Spalten aus der Listenabfrage (v2030) */
          ankaufKurz: o.ankauf_kurz || null,
          ankaufStichtag: o.ankauf_stichtag || null,
          key: o.id,
          seq: o.seq_no || '',
          isDuplicateSeq: !!(o.seq_no && _dupSeqs[o.seq_no]),       // V63.25
          name: o.name || 'Unbenannt',
          kp: liveKp != null ? liveKp : o.kaufpreis,
          cf_ns: liveCf != null ? liveCf : o.cf_ns,
          dscr: liveDscr != null ? liveDscr : o.dscr,
          bmy: liveBmy != null ? liveBmy : o.bmy,
          ltv:  o.ltv,                          // V110: LTV für Toggle DSCR↔LTV
          ds2Score: ds2Score,
          ds2ScoreCls: ds2Cls,
          eigen: o.nutzung === 'eigen' && _sbEigFrei(),       // v5200e2: Spalte nutzung aus der Listenabfrage
          showInvestor: showInvestor,         // V63.25 NEU
          canDs2: hasDs2Feature,              // V63.25: Plan kann DS2
          dealWon: !!o.deal_won,              // V104: Won-Flag aus DB
          dealLost: !!o.deal_lost,            // V320-deallost-from-summary: Lost-Flag aus Backend-Summary (vorher .data._deal_lost, aber data ist in list-API nicht da)

          photoSrc: o.thumbnail || null,
          hasAi: o.has_ai,
          isActive: (o.id === _currentObjKey),
          /* v844-card-kaufdat: Karte zeigt Kaufdatum; updated_at nur noch als Filter-Attribut */
          date: o.kaufdat ? _fmtKaufdat(o.kaufdat) : '',
          dateUpdated: o.updated_at ? new Date(o.updated_at).toLocaleDateString('de-DE') : '',
          halter: [_halterName(o.halter), o.paket_name ? 'Paket ' + o.paket_name + (o.paket_nr ? ' · ' + o.paket_nr + '/' + (o.paket_anzahl || '?') : '') : '',
                   /* v3640 · dezenter Kundenhinweis auf der Karte, in der Halterzeile (alle Kartenvarianten stylen sie schon) */
                   /* v3830 D · fuer den Kunden weitergefuehrt: steuerlich des Kunden, zaehlt nicht zur eigenen Steuer und zum Portfolio */
                   o.kunde_client_id ? (o.kunde_ziel === 'kunde' ? 'Kundenobjekt von ' : 'Kunde ') + _sbKundeVon(o) : ''].filter(Boolean).join(' · ') || null   /* v3202 */
        });
      }).join('');   /* v1512: der Knopf steht jetzt OBEN */
      try { var _nfx = list.querySelector('[data-sb-nutzung-aus]'); if (_nfx) _nfx.onclick = function (e) { e.stopPropagation(); _sbNutzungFilterSetzen(null); }; } catch (eN) {}   /* v5270f4 */
      try { var _kfx = list.querySelector('[data-sb-kunde-aus]'); if (_kfx) _kfx.onclick = function (e) { e.stopPropagation(); _sbKundeFilterSetzen(null); }; } catch (_e) {}
      _sbLageKoepfeEinsetzen(list);   /* v1982 */
      list.querySelectorAll('.sb-card').forEach(function(el) {
        el.addEventListener('click', function() {
          // V102: Burger-Menü auf Mobile sofort schließen wenn ein Objekt angeklickt wird
          if (typeof window.closeMobileSidebarOnAction === 'function') {
            window.closeMobileSidebarOnAction();
          }
          loadSaved(this.getAttribute('data-key'));
        });
      });
    } catch (err) {
      list.innerHTML = _addNewBtn() + '<div class="sb-empty">⚠ Fehler: ' + err.message + '</div>';
    }
  } else {
    // localStorage mode
    var prefix = (Auth.isLoggedIn()) ? Auth.getStorageKey('obj_') : 'ji_';
    var keys = Object.keys(localStorage)
      .filter(function(k) {
        if (Auth.isLoggedIn()) return k.startsWith(prefix);
        return k.startsWith('ji_') && !k.startsWith('ji_u_') &&
               !['ji_ak','ji_ak_oai','ji_provider','ji_sb_collapsed','ji_users','ji_session','ji_token'].includes(k);
      });
      /* ══ v1982 · DER LOKALE PFAD SORTIERTE NUR NACH SCHLUESSELNAMEN ══

         GEMESSEN: hier stand `.sort().reverse()` auf den
         localStorage-Schluesseln. Der ID-Knopf aus V63.27 hatte in
         diesem Pfad also noch NIE eine Wirkung - er sah aus wie ein
         Schalter und war keiner. Aufgefallen beim Bau des Menues: ein
         Modus mehr macht einen toten Schalter nicht sichtbarer.

         Jetzt laeuft derselbe Vergleich wie im Server-Pfad. Dafuer muss
         einmal geparst werden - bei einem lokalen Bestand ohne Konto ist
         das eine Handvoll Objekte. */
      var _lokal = keys.map(function (k) {
        var d = {};
        try { d = JSON.parse(localStorage.getItem(k) || '{}'); } catch (e) {}
        return { id: k, seq_no: d.seq_no || d._seq || k, updated_at: d._at || 0,
                 kaufdat: d.kaufdat || (d.data && d.data.kaufdat) || null,
                 lageklasse: d.lageklasse || (d.data && d.data.lageklasse) || null,
                 nutzung: d._nutzung || null, haus_score: d._haus_score != null ? d._haus_score : null };   /* v5270f4 */
      });
      _lokal.sort(_sbVergleich(_sbSortModus()));
      _sbLagePaare = _lokal.map(function (o) {
        return { key: o.id, klasse: _sbSortModus() === 'nutzung' ? _sbNutzungVon(o) : _sbLageVon(o) };   /* v5270f4 */
      });
      keys = _lokal.map(function (o) { return o.id; });

    if (!keys.length) {
      list.innerHTML = _sbLeer();   /* v5020 */
      return;
    }
    list.innerHTML = _addNewBtn() + keys.map(function(k) {
      var d = {};
      try { d = JSON.parse(localStorage.getItem(k) || '{}'); } catch(e) {}
      var photoSrc = null;
      if (Array.isArray(d._photos) && d._photos.length) photoSrc = d._photos[0];
      else if (d._photo) photoSrc = d._photo;
      // V40: DS2-Score berechnen (vollständige Daten lokal verfügbar)
      var ds2Score = null, ds2Cls = '';
      if (window.DealScore2 && typeof window._buildDeal2FromStateForObject === 'function') {
        try {
          var deal = window._buildDeal2FromStateForObject(d);
          var result = window.DealScore2.compute(deal);
          ds2Score = Math.round(result.score || 0);
          ds2Cls = ds2Score >= 85 ? 'sbc-score-green-strong' :
                   ds2Score >= 70 ? 'sbc-score-green' :
                   ds2Score >= 50 ? 'sbc-score-gold' : 'sbc-score-red';
        } catch(e) {}
      }
      // V63.25: Investor-Sternchen Plan-Gate auch im LocalStorage-Pfad
      var hasDs2FeatureLs = false;
      if (window.DealPilotConfig && DealPilotConfig.pricing && typeof DealPilotConfig.pricing.hasFeature === 'function') {
        hasDs2FeatureLs = DealPilotConfig.pricing.hasFeature('deal_score_v2');
      }
      var showInvestorLs = !!(hasDs2FeatureLs && d._ds2_computed);
      return _renderRichCard({
        /* v2031: im lokalen Pfad liegt der Stand im Datensatz selbst */
        ankaufKurz: (d._ankauf && d._ankauf.kurz) ? d._ankauf.kurz : null,
        ankaufStichtag: (d._ankauf && d._ankauf.stichtag) ? d._ankauf.stichtag : null,
        key: k,
        seq: d._obj_seq || '',
        name: d._name || 'Unbenannt',
        kp: d.kp ? parseFloat(d.kp) : null,
        cf_ns: d._kpis_cf_ns,
        dscr: (window.Dscr && Dscr.ausGespeichert ? Dscr.ausGespeichert(d) : d._kpis_dscr),   /* v3031 */
        bmy: d._kpis_bmy,
        ltv: d._kpis_ltv,                     // V110: LTV für Toggle DSCR↔LTV
        ds2Score: (d._nutzung === 'eigen' && _sbEigFrei()) ? _sbHausScore({ haus_score: d._haus_score }) : ds2Score,   /* v5270f4 */
        ds2ScoreCls: (d._nutzung === 'eigen' && _sbEigFrei()) ? _sbScoreKlasse(_sbHausScore({ haus_score: d._haus_score })) : ds2Cls,
        eigen: d._nutzung === 'eigen' && _sbEigFrei(),        // v5200e2
        showInvestor: showInvestorLs,         // V63.25 NEU
        canDs2: hasDs2FeatureLs,              // V63.25: Plan kann DS2
        photoSrc: photoSrc,
        hasAi: !!(d._ai),
        isActive: (k === _currentObjKey),
        /* v844-card-kaufdat: lokaler Pfad - Kaufdatum aus d.kaufdat/d.data, updated_at als Filter */
        date: (d.kaufdat || (d.data && d.data.kaufdat)) ? _fmtKaufdat(d.kaufdat || d.data.kaufdat) : '',
        dateUpdated: d._at ? new Date(d._at).toLocaleDateString('de-DE') : '',
        halter: _halterName(d.halter || (d.data && d.data.halter))
      });
    }).join('');   /* v1512: der Knopf steht jetzt OBEN */
    _sbLageKoepfeEinsetzen(list);   /* v1982 */
    list.querySelectorAll('.sb-card').forEach(function(el) {
      el.addEventListener('click', function() {
        // V102: Burger-Menü auf Mobile sofort schließen
        if (typeof window.closeMobileSidebarOnAction === 'function') {
          window.closeMobileSidebarOnAction();
        }
        loadSaved(this.getAttribute('data-key'));
      });
    });
  }
}

/* v1512 · Marcel 22.09.2026: "wenn wir runterscrollen bei den Häusern, haben
   wir Neues Objekt hinzufügen. Vielleicht machen wir das ganz nach oben, und
   dann fängt's an mit den Bestandsimmobilien. Dann können wir nämlich ganz
   oben die Schaltfläche Objekt anlegen wegmachen."
   Gemessen: der Knopf stand bei y=1721, also erst nach allen Karten - man
   musste durch das ganze Portfolio scrollen, um ein neues Objekt anzulegen.
   Jetzt steht er vor der Liste, und die obere Schaltfläche ist weg. */
function _addNewBtn() {
  return '<button class="sb-add-new" onclick="newObj()">+ Neues Objekt hinzufügen</button>';
}

// ══════════════════════════════════════════════════
// LOAD / DUPLICATE / DELETE
// ══════════════════════════════════════════════════
/* v4490d · gehört eine gespeicherte Pilot-Analyse (Text mit _fuer.objekt_id) zu einem anderen Objekt als dem offenen? */
window._dpAiFremd = function (t) {
  try {
    if (!t || !window._currentObjKey) return false;
    var a = typeof t === 'string' ? JSON.parse(t) : t;
    var id = a && a._fuer ? a._fuer.objekt_id : null;
    return !!(id && String(id) !== String(window._currentObjKey));
  } catch (e) { return false; }
};
async function loadSaved(k) {
  /* v736-save-before-switch: aktuelles Objekt sichern bevor gewechselt/neu */
  /* v2852 · den Save ABWARTEN, bevor gewechselt wird. Ohne await lief saveObj()
     in sein erstes await (_checkObjIdConflict), loadSaved setzte derweil
     _currentObjKey auf das neue Objekt - und saveObj brach am Kontext-Waechter
     (v1268, `_currentObjKey !== _ctxKey`) ab. Das verlassene Objekt wurde also
     nie gesichert: gemessen 22.10.2026, beim Wechsel 2026-001 -> 2026-004 ging
     kein PUT fuer 2026-001 raus. Folge: Liste und Karten behielten Werte vom
     19.10. (Score 85 gespeichert, live 77). Hoechstens 8 s warten, dann laden. */
  try {
    if (window.dpTabSwitchSave) {
      var _swSave = window.dpTabSwitchSave();
      if (_swSave && typeof _swSave.then === 'function') {
        await Promise.race([_swSave, new Promise(function (r) { setTimeout(r, 8000); })]);
      }
    }
  } catch (e) {} /* v782-always-save */
  if (Auth.isApiMode()) {
    try {
      var obj = await Auth.apiCall('/objects/' + k);
      var d = obj.data || {};
      d._ai = obj.ai_analysis || '';
      /* v3275 · Versionsschutz: der geladene Stand ist die Basis fürs nächste Speichern */
      try {
        if (typeof obj.version === 'number') (window._dpObjVer = window._dpObjVer || {})[k] = obj.version;
        if (window._dpObjKonflikt) delete window._dpObjKonflikt[k];
        var _kb = document.getElementById('dp-konflikt-band'); if (_kb) _kb.remove();
      } catch (e) {}
      // Restore photos
      if (typeof imgs !== 'undefined' && obj.photos) {
        imgs = (obj.photos || []).map(function(src, i){ var _m = (Array.isArray(d._foto_meta) && d._foto_meta[i]) || {}; return { src: src, name: 'photo_' + i + '.jpg', rolle: _m.rolle || '', datum: _m.datum || '' }; /* v3217 · W-20 */ });
        if (typeof renderImgs === 'function') renderImgs();
      }
      /* v1814 · DER SCHLUESSEL ZUERST. Hier stand er NACH loadData —
          damit rechnete calc() noch unter dem Schluessel des Vorgaengers,
          und der Stempel konnte seine Herkunft nicht pruefen. */
      _currentObjKey = k;
      loadData(d);
      _dpFireObjectReady(k); /* v946 */

      // Load bemerkungen for this object (Migration 006)
      try {
        window._taxYearlyBemerkungen = {};
        var bemResp = await Auth.apiCall('/tax-records/object/' + k + '/bemerkungen');
        (bemResp.items || []).forEach(function(item) {
          var yKey = 'y' + item.year;
          if (!window._taxYearlyBemerkungen[yKey]) window._taxYearlyBemerkungen[yKey] = {};
          window._taxYearlyBemerkungen[yKey][item.field] = item.bemerkung || '';
        });
      } catch(e) { /* endpoint not yet ready */ }

      // V63.8: QC-Host als nicht-gerendert markieren — beim nächsten QC-Besuch wird neu gerendert
      var __qcH = document.getElementById('qc-tab-host'); if (__qcH) __qcH.dataset.rendered = '0';
      // V63.48: Erst auf Einzelobjekt-View wechseln (falls in "Alle Objekte" View)
      if (typeof setMainView === 'function') setMainView('single');
      // V63.77 FIX: Falls User im Quick-Check-Standalone war → diesen sauber verlassen, dann zu Tab Objekt
      if (typeof exitQuickCheckMode === 'function') exitQuickCheckMode();
      /* v4540 · Bestand: Objekt-Cockpit, Ankauf: Objekt */ if (window.DpObjektCockpit && typeof window.DpObjektCockpit.startReiter === 'function') window.DpObjektCockpit.startReiter(); else if (typeof switchTab === 'function') switchTab(0);
      // V63.48: Workflow-Bar nach Daten-Load aktualisieren (Felder sind jetzt befüllt)
      if (window.DealPilotWorkflow && typeof DealPilotWorkflow.renderProgressBar === 'function') {
        setTimeout(DealPilotWorkflow.renderProgressBar, 100);
      }
      renderSaved();
      /* v2852 · die aktive Karte zeigt die LIVE-Kennzahlen (State.kpis, siehe
         _renderRichCard-Aufruf). Der erste renderSaved laeuft vor der Rechnung;
         nach dem Rechnen einmal nachzeichnen, damit Karte und Reiter gleich sind. */
      setTimeout(function () {
        try { if (_currentObjKey === k && window.State && State.kpis && State.kpis._fuer === k) renderSaved({ _immediate: true }); } catch (e) {}
      }, 1500);
      toast('✓ Geladen: ' + (obj.name || 'Objekt'));
    } catch (err) {
      toast('⚠ Fehler beim Laden: ' + err.message);
    }
  } else {
    var d = {};
    try { d = JSON.parse(localStorage.getItem(k) || '{}'); } catch(e) {}
    if (typeof imgs !== 'undefined' && d._photos) {
      imgs = d._photos.map(function(src, i){ var _m = (Array.isArray(d._foto_meta) && d._foto_meta[i]) || {}; return { src: src, name: 'photo_' + i + '.jpg', rolle: _m.rolle || '', datum: _m.datum || '' }; /* v3217 · W-20 */ });
      if (typeof renderImgs === 'function') renderImgs();
    }
    _currentObjKey = k;                 /* v1814 · Schluessel zuerst */
    loadData(d);
    _dpFireObjectReady(k); /* v946 */
    // V63.8: QC-Host als nicht-gerendert markieren — beim nächsten QC-Besuch wird neu gerendert
      var __qcH = document.getElementById('qc-tab-host'); if (__qcH) __qcH.dataset.rendered = '0';
      // V63.48: Erst auf Einzelobjekt-View wechseln, dann auf Tab Objekt + WF-Update
      if (typeof setMainView === 'function') setMainView('single');
      // V63.77 FIX: Falls User im Quick-Check-Standalone war → diesen sauber verlassen, dann zu Tab Objekt
      if (typeof exitQuickCheckMode === 'function') exitQuickCheckMode();
      /* v4540 · Bestand: Objekt-Cockpit, Ankauf: Objekt */ if (window.DpObjektCockpit && typeof window.DpObjektCockpit.startReiter === 'function') window.DpObjektCockpit.startReiter(); else if (typeof switchTab === 'function') switchTab(0);
      if (window.DealPilotWorkflow && typeof DealPilotWorkflow.renderProgressBar === 'function') {
        setTimeout(DealPilotWorkflow.renderProgressBar, 100);
      }
    renderSaved();
    toast('✓ Geladen: ' + (d._name || 'Objekt'));
  }
}

async function dupSaved(k) {
  if (Auth.isApiMode()) {
    try {
      var obj = await Auth.apiCall('/objects/' + k);
      var newData = obj.data || {};
      // V27: Kein "(Kopie)"-Suffix mehr — Marcel will saubere Anzeige.
      // Falls der User unterschiedliche Namen will, kann er sie nach dem Speichern selbst anpassen.
      newData._name = newData._name || obj.name || 'Unbenannt';
      // V325-dup-clear-seq: alte Objektnummer + _won/_lost-Flags raus, sonst
      // versucht das Backend mit alter seq_no zu inserten (409 'Resource already exists').
      delete newData._obj_seq;
      delete newData._deal_won;
      delete newData._deal_won_at;
      delete newData._deal_lost;
      await Auth.apiCall('/objects', {
        method: 'POST',
        body: { data: newData, aiAnalysis: obj.ai_analysis, photos: obj.photos || [] }
      });
      invalidateRenderCache();  // V98
      renderSaved({forceFresh: true, _immediate: true});
      toast('✓ Dupliziert');
    } catch (err) { toast('⚠ Fehler: ' + err.message); }
  } else {
    var d = {};
    try { d = JSON.parse(localStorage.getItem(k) || '{}'); } catch(e) {}
    // V27: Kein "(Kopie)" mehr
    d._at = new Date().toISOString();
    localStorage.setItem('ji_' + Date.now(), JSON.stringify(d));
    invalidateRenderCache();  // V98
    renderSaved();
    toast('✓ Dupliziert');
  }
}

async function delSaved(k, opt) {   /* v5200k1 · opt.bestaetigt: an der Karte bestätigt, kein confirm() */
  var _ok = !!(opt && opt.bestaetigt);
  var name = '';
  if (Auth.isApiMode()) {
    if (!_ok && !confirm('Objekt wirklich löschen?')) return;
    _dpLoeschenBeginnt(k);   /* v3942 · VOR dem DELETE: ab hier speichert nichts mehr unter diesem Schluessel */
    try {
      await Auth.apiCall('/objects/' + k, { method: 'DELETE' });
      // V63.27: Wenn das aktuell geladene Objekt gelöscht wurde → Eingabemaske + Header leeren
      _dpLoeschenAbschliessen(k);   /* v946 · v3942 */
      invalidateRenderCache();  // V98
      renderSaved({forceFresh: true, _immediate: true});
      if (!_ok) toast('Gelöscht');
    } catch (err) { _dpLoeschenGescheitert(k); toast('⚠ Fehler: ' + err.message); }
  } else {
    var d = {};
    try { d = JSON.parse(localStorage.getItem(k) || '{}'); } catch(e) {}
    name = d._name || 'Objekt';
    if (!_ok && !confirm('"' + name + '" wirklich löschen?')) return;
    localStorage.removeItem(k);
    if (_currentObjKey === k) {
      _currentObjKey = null; _dpFireObjectReady(null); /* v946 */
      _resetUiAfterDelete();
    }
    invalidateRenderCache();  // V98
    renderSaved();
    if(typeof updateSidebarPortfolio==='function')setTimeout(updateSidebarPortfolio,300);
    if (!_ok) toast('Gelöscht');
  }
}

// V63.27: UI-Reset nach Löschen des aktiven Objekts
function _resetUiAfterDelete() {
  try { if (window.ObjectActions && typeof window.ObjectActions.clearAvm === "function") window.ObjectActions.clearAvm(); } catch (e) {}
  // Alle Hauptfelder leeren
  if (typeof FIELDS !== 'undefined' && Array.isArray(FIELDS)) {
    FIELDS.forEach(function(id) {
      var e = document.getElementById(id);
      if (e) e.value = '';
    });
  }
  // QC-Felder
  var qcIds = ['qc_kp','qc_nkm','qc_nkm_grund','qc_nkm_stp','qc_nkm_garage','qc_nkm_kueche','qc_nkm_sonst',
               'qc_ek','qc_knk','qc_knk_eur','qc_san','qc_zins','qc_zinsen','qc_tilg','qc_d1','qc_d1z','qc_d1t',
               'qc_str','qc_hnr','qc_plz','qc_ort','qc_wfl','qc_baujahr','qc_bj','qc_adresse',
               'qc_zimmer','qc_stellplatz','qc_objektart','qc_energieklasse','qc_hg','qc_hg_split','qc_nul','qc_ul'];
  qcIds.forEach(function(id) {
    var el = document.getElementById(id);
    if (el) el.value = '';
  });
  // Score-Anzeigen leeren
  ['qc-score-value','qc-score-tag','dealscore-box','ds2-box','hdr-cf-mon','hdr-bmy','hdr-dscr','hdr-obj','hdr-obj-num'].forEach(function(id) {
    var el = document.getElementById(id);
    if (el) {
      if (el.tagName === 'INPUT') el.value = '';
      else el.textContent = '—';
    }
  });
  // Bilder leeren
  if (typeof imgs !== 'undefined') { imgs = []; if (typeof renderImgs === 'function') renderImgs(); }
  window._aiText = '';
  window._aiAnalysis = null;
  window._currentObjSeq = null;
  // State zurücksetzen
  if (window.State && State.kpis) State.kpis = {};
  // QC-Host als nicht-gerendert markieren
  var qcHost = document.getElementById('qc-tab-host');
  if (qcHost) qcHost.dataset.rendered = '0';
  // Header neu rendern (zeigt "Neues Objekt")
  if (typeof updHeader === 'function') updHeader();
  if (typeof calc === 'function') calc();
}

// ══════════════════════════════════════════════════
// EXPORT / IMPORT
// ══════════════════════════════════════════════════
/* v2045 - EINE Beschaffung fuer beide Sicherungswege.

   Marcel: „pass die DealPilot-Sicherung an." Beide Wege - alle und
   einzeln - holen dasselbe Paket vom Server: Objekte PLUS Lexikon,
   Score-Stufen, Einheiten-Hinweise, Projektwissen und die eigene
   Ergaenzung. Die Datei bleibt `.dpkt` und ist damit beides:
   wiederherstellbar und lesbar.

   `objektId` filtert auf ein Objekt - das Lexikon bleibt dabei
   vollstaendig. Es kostet 60 KB und macht die Datei erst brauchbar;
   eine Einzeldatei ohne Lexikon waere wieder nur eine Liste aus
   Kuerzeln. */
async function _dpSicherungsPaket(objektId) {
  var mitFotos = _v893rExpPhotos();
  var paket = await Auth.apiCall('/objects/portfolio-export' + (mitFotos ? '?fotos=1' : ''));
  if (!paket || !Array.isArray(paket.objekte)) throw new Error('Der Export kam leer zurück');
  /* v2048b - der Stand wird geprueft, BEVOR eine Datei entsteht.

     Marcel: "vorher soll der Stand geprueft werden und wenn veraltet
     gefragt werden, ob erst aktualisiert werden soll vor dem Export."

     Hier und nicht in den zwei Aufrufern: beide Sicherungswege - alle
     und einzeln - laufen durch diese Funktion. Eine Pruefung je
     Aufrufer waere eine Liste, die beim naechsten Weg unvollstaendig
     ist. */
  if (window.DealPilotPortfolioExport
      && typeof DealPilotPortfolioExport.standPruefenUndFragen === 'function') {
    if (!DealPilotPortfolioExport.standPruefenUndFragen(paket)) {
      throw new Error('abgebrochen');
    }
  }
  if (objektId) {
    paket.objekte = paket.objekte.filter(function (o) { return o.id === objektId; });
    paket.anzahl_objekte = paket.objekte.length;
    paket.auswahl = 'einzelnes Objekt';
    /* v2351 · EIN OBJEKT NIMMT NUR SEIN EIGENES MIT. Gefunden beim Dreh von
       Modul 17 (16.10.2026): die Einzelsicherung trug das Wissen des ganzen
       Kontos - die eigene Ergaenzung (Firmenangaben), die Portfolio-Analyse
       ueber ALLE Objekte, das Lageprofil und die Datenraum-Liste. Wer einem
       Kaeufer oder Partner ein Objekt schickt, gab das mit. Marcel: „mach so
       wie du meinst und es richtig ist". Das allgemeine DealPilot-Wissen
       (wissen.projekt), Lexikon und Score-Stufen bleiben - sie machen die
       Datei lesbar und sind nicht kontobezogen. Die Sicherung ALLER Objekte
       traegt das Konto-Wissen weiter vollstaendig. */
    if (paket.wissen && typeof paket.wissen === 'object') {
      ['eigenes', 'portfolio_analyse', 'lage_profil', 'datenraum'].forEach(function (k) { delete paket.wissen[k]; });
      paket.wissen.hinweis_einzelobjekt = 'Einzelobjekt-Sicherung: kontoweite Angaben (eigene Ergänzung, '
        + 'Portfolio-Analyse, Lageprofil, Datenraum) sind bewusst nicht enthalten.';
    }
  }
  try { await _dpAblageEinbetten(paket); } catch (e) { console.warn('[v5800] Ablage:', e.message); }
  return paket;
}

/* ═══ v5800 · DIE ABLAGE GEHT MIT (Marcel 03.12.2026: „Sicherungsdatei … da musst du auch nochmal gucken") ═══
   Gemessen im Funktionscheck 02.12.: die .dpkt trug die Ablage nur als Liste (Name, Ordner, Download-Verweis).
   Nach einem Import hatte das neue Objekt keine Belege, und auf einem anderen Konto zeigte der Verweis ins Leere.
   Jetzt traegt jedes Objekt `ablage`: Ordner, Name, Art, Meta (Steuerjahr, Herkunft) und den INHALT als base64,
   vom Server entschluesselt geholt (GET /dateien/:id). Die Sicherung bleibt JSON - alte .dpkt lesen sich weiter,
   und mit „Mit Passwort verschluesseln" liegen auch die Dateien verschluesselt in der Datei. Grenze 50 MB je
   Sicherung: was darueber liegt, steht als Eintrag mit `nicht_enthalten` drin und wird beim Export gemeldet. */
var DP_SICHERUNG_ABLAGE_MAX = 50 * 1024 * 1024;
function _dpB64Gross(buf) {
  var u = new Uint8Array(buf), s = '', STUECK = 0x8000;
  for (var i = 0; i < u.length; i += STUECK) s += String.fromCharCode.apply(null, u.subarray(i, i + STUECK));
  return btoa(s);
}
async function _dpAblageEinbetten(paket) {
  var erg = { dateien: 0, bytes: 0, fehlen: 0, stand: 'v5800' };
  if (!paket || !Array.isArray(paket.objekte) || !window.Auth || typeof Auth.apiCall !== 'function') return erg;
  var basis = (typeof window.getApiBase === 'function') ? window.getApiBase() : '/api/v1';
  var tok = ''; try { tok = localStorage.getItem('ji_token') || ''; } catch (e) {}
  for (var i = 0; i < paket.objekte.length; i++) {
    var o = paket.objekte[i]; if (!o || !o.id) continue;
    var l = null; try { l = await Auth.apiCall('/dateien?objekt=' + encodeURIComponent(o.id)); } catch (e) { l = null; }
    var liste = (l && Array.isArray(l.dateien)) ? l.dateien : [];
    if (!liste.length) continue;
    o.ablage = [];
    for (var k = 0; k < liste.length; k++) {
      var d = liste[k];
      var e = { ordner: d.ordner || '', name: d.name || 'Datei', mime: d.mime || 'application/octet-stream', groesse: Number(d.groesse) || 0,
        quelle: d.quelle || '', meta: d.meta || {}, sha256: d.sha256 || null };
      if (erg.bytes + e.groesse > DP_SICHERUNG_ABLAGE_MAX) { e.nicht_enthalten = 'Sicherung über 50 MB, Datei nur als Eintrag'; erg.fehlen++; o.ablage.push(e); continue; }
      try {
        var r = await fetch(basis + '/dateien/' + d.id, { headers: { Authorization: 'Bearer ' + tok } });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        var buf = await r.arrayBuffer();
        e.inhalt_b64 = _dpB64Gross(buf); e.groesse = buf.byteLength;
        erg.bytes += buf.byteLength; erg.dateien++;
      } catch (x) { e.nicht_enthalten = 'nicht lesbar (' + x.message + ')'; erg.fehlen++; }
      o.ablage.push(e);
    }
  }
  paket.ablage_mit = erg;
  return erg;
}
function _dpAblageMeldung(paket) {
  var a = paket && paket.ablage_mit; if (!a || !(a.dateien || a.fehlen)) return '';
  return ', Ablage: ' + a.dateien + (a.dateien === 1 ? ' Datei' : ' Dateien') + ' (' + (Math.round(a.bytes / 104857.6) / 10).toLocaleString('de-DE') + ' MB)'
    + (a.fehlen ? ', ' + a.fehlen + ' nur als Eintrag (über 50 MB oder nicht lesbar)' : '');
}
/* beim Import: die mitgesicherten Dateien in die Ablage des NEUEN Objekts legen */
async function _dpAblageZurueck(objektId, ablage) {
  var erg = { ok: 0, doppelt: 0, fehler: 0, ohneInhalt: 0 };
  if (!objektId || !Array.isArray(ablage) || !ablage.length || !window.DpAblage || typeof DpAblage.ablegen !== 'function') return erg;
  for (var i = 0; i < ablage.length; i++) {
    var e = ablage[i];
    if (!e || !e.inhalt_b64) { erg.ohneInhalt++; continue; }
    try {
      var bytes = Uint8Array.from(atob(e.inhalt_b64), function (c) { return c.charCodeAt(0); });
      var file = new File([bytes], e.name || 'Datei', { type: e.mime || 'application/octet-stream' });
      var r = await DpAblage.ablegen(file, { objekt: objektId, ordner: e.ordner || 'Sonstiges', quelle: 'sicherung', meta: e.meta || {}, name: e.name });
      if (r && r.fehler) erg.fehler++; else if (r && r.doppelt) erg.doppelt++; else erg.ok++;
    } catch (x) { erg.fehler++; }
  }
  return erg;
}

/* v2045 - die Tabelle faellt zusaetzlich ab, aber NUR
   unverschluesselt: eine verschluesselte Sicherung neben einer
   offenen Tabelle waere ein Schloss an einer offenen Tuer. */
function _dpSicherungCsv(paket) {
  if (window._exportEncrypt) return;
  if (!window.DealPilotPortfolioExport) return;
  try {
    var csv = DealPilotPortfolioExport._csvAus(paket);
    var b = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(b);
    a.download = 'DealPilot_Portfolio_' + new Date().toISOString().replace(/[:T.]/g, '-').slice(0, 17) + '.csv';
    a.click();
  } catch (e) { console.warn('[v2045] CSV:', e.message); }
}

function _v893rExpPhotos(){ return true; } /* v893r-expphotos · v4030: Fotos immer mit (Marcel 23.11.2026), Schalter entfernt */
/* v893t-crypto: AES-GCM Passwort-Verschluesselung (Web-Crypto) */
async function _dpDeriveKey(password, salt) {
  var km = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt, iterations: 200000, hash: 'SHA-256' }, km, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
function _dpB64(buf) { return btoa(String.fromCharCode.apply(null, new Uint8Array(buf))); }
function _dpUnb64(str) { return Uint8Array.from(atob(str), function (c) { return c.charCodeAt(0); }); }
async function _dpEncryptJson(plainText, password) {
  var salt = crypto.getRandomValues(new Uint8Array(16));
  var iv = crypto.getRandomValues(new Uint8Array(12));
  var key = await _dpDeriveKey(password, salt);
  var ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, new TextEncoder().encode(plainText));
  return JSON.stringify({ dp_enc: 1, v: 1, kdf: 'PBKDF2', hash: 'SHA-256', iter: 200000, salt: _dpB64(salt), iv: _dpB64(iv), ct: _dpB64(ct) }, null, 2);
}
async function _dpDecryptJson(env, password) {
  var key = await _dpDeriveKey(password, _dpUnb64(env.salt));
  var pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: _dpUnb64(env.iv) }, key, _dpUnb64(env.ct));
  return new TextDecoder().decode(pt);
}
async function exportAllJSON() {
  if (typeof Plan !== 'undefined' && Plan.can && !Plan.can('json_backup')) { /* v496-gate */
    if (typeof toast === 'function') toast('Objekt-Sicherung (Import/Export) ist im Pro-Plan enthalten.');
    else alert('Objekt-Sicherung (Import/Export) ist im Pro-Plan enthalten.');
    return;
  }
  /* v2045 - das volle Paket statt einer blossen Objektliste.
     Der alte Weg holte je Objekt einen Abruf und legte `data`,
     `ai_analysis` und `photos` nebeneinander - ohne jede Angabe,
     was die 280 Kuerzel darin bedeuten. */
  var paket;
  try { paket = await _dpSicherungsPaket(null); }
  catch (err) { toast('\u26a0 Export-Fehler: ' + err.message); return; }
  var all = paket;
  var _anzahl = paket.objekte.length;
  var _out = JSON.stringify(all, null, 2); /* v893t-crypto, v2045: `all` ist das Paket */
  if (window._exportEncrypt) {
    var _pw = window.prompt('Passwort für die Verschlüsselung vergeben — unbedingt merken! Ohne Passwort ist das Backup nicht wiederherstellbar.');
    if (!_pw) { toast('Export abgebrochen (kein Passwort)'); return; }
    try { _out = await _dpEncryptJson(_out, _pw); } catch (e) { toast('⚠ Verschlüsselung fehlgeschlagen: ' + e.message); return; }
  }
  var blob = new Blob([_out], { type: 'application/json' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'DealPilot_Objekte_' + new Date().toISOString().replace(/[:T.]/g, '-').slice(0, 17) + '.dpkt';  // V251-05
  a.click();
  toast('✓ ' + _anzahl + ' Objekte gesichert - mit Feld-Lexikon und Wissen' + _dpAblageMeldung(paket));   /* v5800 */
  _dpSicherungCsv(paket);
}

// V63.44: Direkter Alias für die neue Sidebar-Aktion
window.exportAllObjectsJson = exportAllJSON;

// ══════════════════════════════════════════════════
// V118: Pro-Objekt-Export für JSON und Excel
// ══════════════════════════════════════════════════

/**
 * V118: Exportiert ein EINZELNES Objekt als JSON.
 * Die Datei enthält denselben Datensatz wie die "alle Objekte"-Sicherung,
 * nur als Array mit einem Element. Damit lässt sie sich später wieder importieren.
 */
async function exportSingleObjectJson(objId) {
  if (typeof Plan !== 'undefined' && Plan.can && !Plan.can('json_backup')) { /* v495-export-gate */
    if (typeof toast === 'function') toast('Objekt-Sicherung ist im Pro-Plan enthalten.');
    else alert('Objekt-Sicherung ist im Pro-Plan enthalten.');
    return;
  }
  if (!objId) { toast('⚠ Kein Objekt ausgewählt'); return; }
  /* v2045 - dasselbe Paket wie bei „alle", nur auf ein Objekt
     gefiltert. Das Lexikon bleibt dabei vollstaendig: eine
     Einzeldatei ohne Lexikon waere wieder nur eine Liste aus
     Kuerzeln. */
  var paket = null;
  try { paket = await _dpSicherungsPaket(objId); }
  catch (e) { toast('\u26a0 Objekt konnte nicht geladen werden: ' + e.message); return; }
  if (!paket.objekte.length) { toast('\u26a0 Objekt nicht gefunden'); return; }
  var single = paket.objekte[0];

  // Dateiname aus Adresse / Kürzel
  var d = single.daten || single.data || {};   /* v2045: das Paket nennt es `daten` */
  var nameSlug = (d.kuerzel || d.str || single.name || 'objekt')
    .toString()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .substring(0, 40);
  var _out = JSON.stringify(paket, null, 2); /* v2045: das ganze Paket, nicht nur das Objekt */
  if (window._exportEncrypt) {
    var _pw = window.prompt('Passwort für die Verschlüsselung vergeben — unbedingt merken! Ohne Passwort ist die Datei nicht wiederherstellbar.');
    if (!_pw) { toast('Export abgebrochen (kein Passwort)'); return; }
    try { _out = await _dpEncryptJson(_out, _pw); } catch (e) { toast('⚠ Verschlüsselung fehlgeschlagen: ' + e.message); return; }
  }
  var blob = new Blob([_out], { type: 'application/json' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'DealPilot_Objekte_' + nameSlug + '_' + new Date().toISOString().replace(/[:T.]/g, '-').slice(0, 17) + '.dpkt';  // V251-05
  a.click();
  toast('✓ Objekt "' + (single.name || nameSlug) + '" als .dpkt-Datei gesichert' + _dpAblageMeldung(paket)); /* v893u-term, v5800 */
}
window.exportSingleObjectJson = exportSingleObjectJson;

/**
 * V118: Helper — baut eine flache Daten-Zeile für die Excel-Tabelle aus einem Objekt.
 * Nutzt die gespeicherten _kpis_*-Felder (kommen aus collectData), damit kein
 * frischer calc()-Lauf nötig ist.
 */
function _buildXlsxRowForObject(o) {
  var d = o.data || {};
  var name = o.name || d.str || d.kuerzel || 'Unbenannt';
  var bmr = d._kpis_bmy != null ? d._kpis_bmy : '';
  var dscr = d._kpis_dscr != null ? (window.Dscr && Dscr.ausGespeichert ? Dscr.ausGespeichert(d) : d._kpis_dscr) : '';   /* v3031 */
  var ltv = d._kpis_ltv != null ? d._kpis_ltv : '';
  var cfns = d._kpis_cf_ns != null ? d._kpis_cf_ns : '';
  var ds1 = d._dealpilot_score != null ? d._dealpilot_score : '';
  var ds2 = d._ds2_score != null ? d._ds2_score : '';
  /* v2044 - die Felder aus dieser Woche. Sie standen bisher in der
     App und in keiner Tabelle - genau der Fall, den N60.13
     beschreibt: ein Feld ist erst fertig, wenn es auch exportiert
     werden kann. */
  var _ank = (d._ankauf && d._ankauf.stichtag) ? d._ankauf.stichtag : '';
  /* v2070 - der Marktbericht haengt NEBEN den Daten (eigene Datenbank). */
  var _mb = o.marktbericht || null;
  var _mbV = (_mb && _mb.verlauf && _mb.verlauf.length) ? _mb.verlauf : null;
  var _mbDelta = '';
  if (_mbV && _mbV.length > 1) {
    /* Aus EINEM Bericht laesst sich keine Entwicklung ablesen. */
    var _a = Number(_mbV[0].marktwert_eur) || 0;
    var _b = Number(_mbV[_mbV.length - 1].marktwert_eur) || 0;
    if (_a) _mbDelta = Math.round((_b - _a) / _a * 1000) / 10;
  }
  var _status = (d._deal_won === true || d._deal_won === 'true') ? 'gewonnen'
    : ((d._deal_lost === true || d._deal_lost === 'true') ? 'verloren' : 'offen');
  var _me = d.me_modus === 'einheiten' ? 'Aus Wohnungen'
    : (d.me_modus === 'detail' ? 'Stufenplan' : 'Gleichmaessige Steigerung');
  /* Einheiten als ZAHLEN, nicht als Liste: verschachtelte Vertraege
     in einer Zelle sind keine Tabelle. Wer sie einzeln braucht,
     nimmt den JSON-Export - der traegt `_mfh` vollstaendig. */
  var _eh = (d._mfh && Array.isArray(d._mfh.einheiten)) ? d._mfh.einheiten : [];
  var _ehPlan = _eh.filter(function (e) { return e && e.mv_in_mietentwicklung; }).length;
  var _ehIndex = _eh.filter(function (e) { return e && e.mv_art === 'index'; }).length;
  var _analyseStand = '';
  try {
    var _a = o.ai_analysis ? JSON.parse(o.ai_analysis) : null;
    if (_a && _a._fuer && _a._fuer.stand) _analyseStand = String(_a._fuer.stand).slice(0, 10);
  } catch (e) {}
  return {
    Name: name,
    Kuerzel: d.kuerzel || '',
    Strasse: (d.str || '') + ' ' + (d.hnr || ''),
    PLZ: d.plz || '',
    Ort: d.ort || '',
    Objektart: d.objart || '',
    Baujahr: d.baujahr || '',
    Wohnflaeche_qm: d.wfl || '',
    Kaufpreis: d.kp || '',
    NKM_Monat: d.nkm || '',
    Eigenkapital: d.ek || '',
    Darlehen: d.d1 || '',
    Zins_pct: d.d1z || '',
    Tilgung_pct: d.d1t || '',
    Bindung_J: d.d1_bindj || '',
    Bank: d.bank_inst || '',
    /* v5770 · Funktionscheck 02.12.2026: bei zwei Darlehen (Tilgungsaussetzung 250.000 € + Annuität 900.000 €) stand nur
       Darlehen I in der Tabelle, 900.000 € Fremdkapital fehlten. Darlehen II nur, wenn es eingeschaltet ist (_d2_enabled),
       dazu die Art beider Darlehen und der Bausparvertrag, der die Tilgungsaussetzung trägt. */
    Darlehen_Art: d.d1_type || '',
    Darlehen_2: _d2An(d) ? (d.d2 || '') : '',
    Darlehen_2_Art: _d2An(d) ? (d.d2_type || '') : '',
    Zins_2_pct: _d2An(d) ? (d.d2z || '') : '',
    Tilgung_2_pct: _d2An(d) ? (d.d2t || '') : '',
    Bindung_2_J: _d2An(d) ? (d.d2_bindj || '') : '',
    Bank_2: _d2An(d) ? (d.d2_inst || '') : '',
    Bausparvertrag_Summe: d.d1_type === 'tilgungsaussetzung' ? (d.bspar_sum || '') : '',
    Bausparvertrag_Rate_Monat: d.d1_type === 'tilgungsaussetzung' ? (d.bspar_rate || '') : '',
    BMR_pct: bmr,
    DSCR: dscr,
    LTV_pct: ltv,
    'CF_n_St_J': cfns,
    DealScore: ds1,
    InvestorScore: ds2,
    Verkehrswert: d.svwert || '',
    Bankbewertung: d.bankval || '',
    Sanierungsbedarf: d.san || '',
    /* v2044 - ab hier die Felder aus N60.13 */
    Lageklasse: d.lageklasse || '',
    Status: _status,
    Lastenwechsel: d.wirtschaftlicher_uebergang || '',
    Ankauf_Stand: _ank,
    Mietentwicklung: _me,
    Einheiten_erfasst: _eh.length || '',
    Einheiten_im_Mietplan: _eh.length ? _ehPlan : '',
    Einheiten_Indexmiete: _eh.length ? _ehIndex : '',
    Analyse_Stand: _analyseStand,
    /* ═══ v2070 · VIER SPALTEN AUS DEM MARKTBERICHT ═════════════════════
       Marcel: „ob wir dann auch alle Marktberichtdaten auch mit
       uebergeben koennen. Also dass wir wirklich was Vollumfaengliches
       haben."

       Der Marktbericht liegt in einer EIGENEN Datenbank und steht
       deshalb nicht in `o.data`, sondern als `o.marktbericht` daneben -
       angehaengt von den Aufrufern aus dem Export-Paket (v2069). Fehlt
       er, bleiben die Spalten leer; eine 0 waere eine Aussage, die
       niemand gemessen hat.

       Den vollen Verlauf traegt die JSON-Sicherung. Hier stehen die
       vier, die in eine Tabelle gehoeren: heutiger Wert, Zahl der
       Berichte, Beginn der Reihe und was daraus wurde. */
    Marktwert: (_mb && _mb.stand && _mb.stand.marktwert_eur) || '',
    Marktberichte: _mbV ? _mbV.length : ((_mb && _mb.stand && _mb.stand.berichte) || ''),
    Erster_Bericht: _mbV ? String(_mbV[0].datum).slice(0, 10) : '',
    Wertentwicklung_Pct: _mbDelta,

    /* ── v2086 · DIE RESTNUTZUNGSDAUER UND DAS MIETVERHAELTNIS ────────
       Backlog N60.13: "ALLE neuen Felder muessen durch".

       RND: `_rnd` wird seit v2068 am Objekt festgehalten (der Wizard
       schreibt es, `storage.js:285` nimmt es mit). In der Tabelle
       stehen die Zahl und das Verfahren - nicht die sechs
       Einzelverfahren, die gehoeren in die JSON-Sicherung.

       NICHT zu verwechseln mit `afa_rnd_jahre` im Reiter Steuer: dort
       steht, was der Nutzer ANGESETZT hat. Weichen beide ab, ist das
       ein Befund und kein Fehler - deshalb stehen beide Spalten da und
       nicht eine zusammengerechnete.

       Vertragsart: es gibt KEIN Objektfeld dafuer - die Mietvertraege
       haengen heute nur an den MFH-Einheiten (`_mfh.einheiten[].mv_art`,
       Backlog N60.8-alt). Fuer ein MFH wird deshalb die haeufigste Art
       genannt, mit der Zahl dahinter; fuer alle anderen Objektarten
       bleibt die Spalte LEER statt eine Art zu erfinden, die nirgends
       eingegeben wurde. */
    RND_Jahre: (d._rnd && d._rnd.rnd_jahre != null) ? d._rnd.rnd_jahre : '',
    RND_Verfahren: (d._rnd && d._rnd.verfahren) || '',
    RND_Stand: (d._rnd && d._rnd.stand) || '',
    AfA_RND_angesetzt: d.afa_rnd_jahre || '',
    Vertragsart: _mietvertragsArt(d),
    Ankauf_Stichtag: (d._ankauf && d._ankauf.stichtag)
      || o.ankauf_stichtag || o.ankaufStichtag || '',
    Anlage: o.created_at ? o.created_at.slice(0, 10) : ''
  };
}

/* v5770 · ist Darlehen II eingeschaltet? (_d2_enabled aus collectData, d2_enable als Formularfeld älterer Stände) */
function _d2An(d) {
  var v = d && (d._d2_enabled != null ? d._d2_enabled : d.d2_enable);
  return v === true || v === 'true' || v === 1 || v === '1' || v === 'on';
}

/* ── v2086 · Die Vertragsart eines Objekts, soweit es eine gibt ────────
   Nur MFH-Einheiten fuehren `mv_art`. Genannt wird die haeufigste mit
   ihrer Zahl ("Index 4 von 6"), weil eine einzelne Art bei sechs
   Wohnungen nichts aussagt. Fuehrt keine Einheit eine Art, bleibt es
   leer - eine leere Zelle ist ehrlicher als "unbekannt", das wie eine
   erfasste Angabe aussieht. */
function _mietvertragsArt(d) {
  try {
    var e = d && d._mfh && d._mfh.einheiten;
    if (!Array.isArray(e) || !e.length) return '';
    var zaehl = {}, mit = 0;
    e.forEach(function (x) {
      var a = x && x.mv_art ? String(x.mv_art).trim() : '';
      if (!a) return;
      mit++;
      zaehl[a] = (zaehl[a] || 0) + 1;
    });
    if (!mit) return '';
    var beste = '', n = 0;
    Object.keys(zaehl).forEach(function (k) { if (zaehl[k] > n) { n = zaehl[k]; beste = k; } });
    return beste + ' (' + n + ' von ' + e.length + ')';
  } catch (x) { return ''; }
}

/**
 * V118: Exportiert ein EINZELNES Objekt als Excel (.xlsx) mit allen Kennzahlen.
 */
async function exportSingleObjectExcel(objId) {
  if (typeof Plan !== 'undefined' && Plan.can && !Plan.can('export_csv')) { /* v495-export-gate */
    if (typeof toast === 'function') toast('Rohdatenexport (CSV/XLSX) ist im Pro-Plan enthalten.');
    else alert('Rohdatenexport (CSV/XLSX) ist im Pro-Plan enthalten.');
    return;
  }
  if (typeof Paywall !== 'undefined' && !Paywall.gate('exports')) return;
  if (typeof XLSX === 'undefined') { toast('⚠ Excel-Bibliothek (SheetJS) nicht geladen'); return; }
  if (!objId) { toast('⚠ Kein Objekt ausgewählt'); return; }

  var single = null;
  try {
    if (Auth.isApiMode()) {
      var full = await Auth.apiCall('/objects/' + objId);
      single = {
        data: full.data, ai_analysis: full.ai_analysis,
        photos: (_v893rExpPhotos() ? full.photos : []), name: full.name, created_at: full.created_at, id: full.id
      };
    } else {
      var raw = localStorage.getItem(objId);
      if (raw) single = JSON.parse(raw);
    }
  } catch (e) {
    toast('⚠ Objekt konnte nicht geladen werden: ' + e.message);
    return;
  }
  if (!single) { toast('⚠ Objekt nicht gefunden'); return; }

  /* v2070 - derselbe Zusatz wie beim Gesamtexport: der Marktbericht
     liegt in einer eigenen Datenbank und kommt ueber den Export-Endpunkt. */
  try {
    var _p1 = await Auth.apiCall('/objects/portfolio-export');
    if (_p1 && Array.isArray(_p1.objekte)) {
      var _tr = _p1.objekte.filter(function (x) { return x && x.id === single.id; })[0];
      if (_tr && _tr.marktbericht) single.marktbericht = _tr.marktbericht;
    }
  } catch (e) { try { console.warn('[Export] Marktbericht nicht geladen:', e.message); } catch (x) {} }

  var row = _buildXlsxRowForObject(single);
  var ws = XLSX.utils.json_to_sheet([row]);
  var wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Objekt');
  var d = single.data || {};
  var nameSlug = (d.kuerzel || d.str || single.name || 'objekt')
    .toString().replace(/[^a-zA-Z0-9_-]/g, '_').substring(0, 40);
  XLSX.writeFile(wb, 'DealPilot_' + nameSlug + '_' + new Date().toISOString().slice(0, 10) + '.xlsx');
  toast('✓ Objekt "' + (single.name || nameSlug) + '" als Excel exportiert');
}
window.exportSingleObjectExcel = exportSingleObjectExcel;

/**
 * V118: Exportiert ALLE Objekte als ein Excel-Sheet (eine Zeile pro Objekt).
 *   Zuvor war nur CSV verfügbar — Marcels Wunsch: echtes Excel.
 */
async function exportAllObjectsExcel() {
  if (typeof Plan !== 'undefined' && Plan.can && !Plan.can('export_csv')) { /* v495-export-gate */
    if (typeof toast === 'function') toast('Rohdatenexport (CSV/XLSX) ist im Pro-Plan enthalten.');
    else alert('Rohdatenexport (CSV/XLSX) ist im Pro-Plan enthalten.');
    return;
  }
  if (typeof Paywall !== 'undefined' && !Paywall.gate('exports')) return;
  if (typeof XLSX === 'undefined') { toast('⚠ Excel-Bibliothek (SheetJS) nicht geladen'); return; }

  var all = [];
  try {
    if (Auth.isApiMode()) {
      var resp = await Auth.apiCall('/objects?limit=500');
      for (var i = 0; i < (resp.items || []).length; i++) {
        var full = await Auth.apiCall('/objects/' + resp.items[i].id);
        all.push({
          data: full.data, ai_analysis: full.ai_analysis,
          photos: (_v893rExpPhotos() ? full.photos : []), name: full.name, created_at: full.created_at, id: full.id
        });
      }
    } else {
      var prefix = Auth.isLoggedIn() ? Auth.getStorageKey('obj_') : 'ji_';
      var keys = Object.keys(localStorage).filter(function(k) {
        if (Auth.isLoggedIn()) return k.startsWith(prefix);
        return k.startsWith('ji_') && !k.startsWith('ji_u_') &&
               !['ji_ak','ji_ak_oai','ji_provider','ji_sb_collapsed','ji_users','ji_session','ji_token'].includes(k);
      });
      all = keys.map(function(k) { try { return JSON.parse(localStorage.getItem(k) || '{}'); } catch(e) { return {}; } });
    }
  } catch (e) { toast('⚠ Export-Fehler: ' + e.message); return; }

  if (!all.length) { toast('⚠ Keine Objekte zum Exportieren gefunden'); return; }

  /* ═══ v2070 · DEN MARKTBERICHT DAZUHOLEN ════════════════════════════
     Diese Liste kommt aus `/objects` bzw. aus dem Browserspeicher - dort
     steht der Marktbericht nicht, er liegt in einer eigenen Datenbank.
     Ein Aufruf des Export-Endpunkts reicht, um ihn je Objekt anzuhaengen.

     Faellt er aus, laeuft der Export trotzdem: die vier Spalten bleiben
     dann leer. Eine Excel-Datei gar nicht zu schreiben, weil ein
     Nachbardienst schweigt, waere die schlechtere Antwort. */
  try {
    var _p = await Auth.apiCall('/objects/portfolio-export');
    if (_p && Array.isArray(_p.objekte)) {
      var _nach = {};
      _p.objekte.forEach(function (x) { if (x && x.marktbericht) _nach[x.id] = x.marktbericht; });
      all.forEach(function (o) { if (o && _nach[o.id]) o.marktbericht = _nach[o.id]; });
    }
  } catch (e) { try { console.warn('[Export] Marktberichte nicht geladen:', e.message); } catch (x) {} }

  var rows = all.map(_buildXlsxRowForObject);
  var ws = XLSX.utils.json_to_sheet(rows);
  var wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Objekte');
  XLSX.writeFile(wb, 'DealPilot_Alle_Objekte_' + new Date().toISOString().slice(0, 10) + '.xlsx');
  toast('✓ ' + all.length + ' Objekte als Excel exportiert');
}
window.exportAllObjectsExcel = exportAllObjectsExcel;

// V63.44: Trigger-Helfer — erzeugt versteckten File-Input und klickt ihn,
// damit der User direkt aus der Sidebar Excel/JSON importieren kann
window.triggerImportExcel = function() {
  if (typeof Plan !== 'undefined' && Plan.can && !Plan.can('excel_import')) { /* v496-gate */
    if (typeof toast === 'function') toast('Excel-Import ist ab dem Starter-Plan verf\u00fcgbar.');
    else alert('Excel-Import ist ab dem Starter-Plan verf\u00fcgbar.');
    return;
  }
  var input = document.createElement('input');
  input.type = 'file';
  input.accept = '.xlsx,.xlsm,.xlsb';
  input.style.display = 'none';
  input.onchange = function() {
    if (typeof window.importImmoKalkExcel === 'function' && input.files.length) {
      window.importImmoKalkExcel(input);
    }
  };
  document.body.appendChild(input);
  input.click();
  setTimeout(function() { document.body.removeChild(input); }, 60000);
};

window.triggerImportJson = function() {
  if (typeof Plan !== 'undefined' && Plan.can && !Plan.can('json_backup')) { /* v496-gate */
    if (typeof toast === 'function') toast('Objekt-Sicherung (Import/Export) ist im Pro-Plan enthalten.');
    else alert('Objekt-Sicherung (Import/Export) ist im Pro-Plan enthalten.');
    return;
  }
  var input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json,.dpkt';   /* v2191: die Sicherung heisst .dpkt (Inhalt JSON) - nur .json liess sie im Dialog nicht auswaehlen */
  input.style.display = 'none';
  input.onchange = function() {
    if (typeof importJSON === 'function' && input.files.length) {
      importJSON(input);
    }
  };
  document.body.appendChild(input);
  input.click();
  setTimeout(function() { document.body.removeChild(input); }, 60000);
};

async function importJSON(inp) {
  var f = inp.files[0]; if (!f) return;
  var r = new FileReader();
  r.onload = async function(e) {
    try {
      var data = JSON.parse(e.target.result);
      if (data && data.dp_enc) { /* v893t-crypto: verschluesseltes Backup */
        var _pw = window.prompt('Dieses Backup ist verschlüsselt. Bitte Passwort eingeben:');
        if (!_pw) { toast('Import abgebrochen'); inp.value = ''; return; }
        try { var _dec = await _dpDecryptJson(data, _pw); data = JSON.parse(_dec); }
        catch (err) { toast('⚠ Falsches Passwort oder beschädigte Datei'); inp.value = ''; return; }
      }
      /* v2045 - das neue Sicherungsformat erkennen.

         `Array.isArray(data) ? data : [data]` haette das umhuellte
         Paket als EIN Objekt importiert - DealPilot haette ein
         Objekt namens „lexikon" angelegt.

         Alte Dateien (reines Array) laufen unveraendert durch. Das
         ist keine Hoeflichkeit, sondern Pflicht: es gibt
         Sicherungen da draussen. */
      var arr;
      if (data && data.dealpilot_export === 'portfolio' && Array.isArray(data.objekte)) {
        arr = data.objekte.map(function (o) {
          return { data: o.daten || o.data || {},
                   ai_analysis: o.analyse ? JSON.stringify(o.analyse) : null,
                   photos: o.fotos || [],
                   name: o.name || null,
                   ablage: Array.isArray(o.ablage) ? o.ablage : null };   /* v5800 */
        });
      } else {
        arr = Array.isArray(data) ? data : [data];
      }
      var _abl = { ok: 0, doppelt: 0, fehler: 0, ohneInhalt: 0 };   /* v5800 */
      if (Auth.isApiMode()) {
        for (var i = 0; i < arr.length; i++) {
          var item = arr[i];
          var _neu = await Auth.apiCall('/objects', {
            method: 'POST',
            body: {
              data: item.data || item,
              aiAnalysis: item.ai_analysis || item._ai || null,
              photos: item.photos || item._photos || []
            }
          });
          /* v5800 · die mitgesicherten Dateien in die Ablage des neuen Objekts */
          if (item.ablage && _neu && _neu.id) {
            var _r = await _dpAblageZurueck(_neu.id, item.ablage);
            Object.keys(_abl).forEach(function (k) { _abl[k] += _r[k] || 0; });
          }
        }
      } else {
        arr.forEach(function(d) {
          localStorage.setItem('ji_' + Date.now() + '_' + Math.random().toString(36).slice(2), JSON.stringify(d));
        });
      }
      /* v382-import-refresh */
      if (typeof invalidateRenderCache === 'function') invalidateRenderCache();
      await renderSaved({forceFresh: true, _immediate: true});
      if (typeof updateSidebarPortfolio === 'function') updateSidebarPortfolio();
      toast('✓ ' + arr.length + ' Objekte importiert'
        + ((_abl.ok || _abl.doppelt || _abl.fehler || _abl.ohneInhalt) ? ', Ablage: ' + (_abl.ok + _abl.doppelt) + ' Dateien abgelegt'
          + (_abl.fehler ? ', ' + _abl.fehler + ' nicht (Speicher oder Plan)' : '') + (_abl.ohneInhalt ? ', ' + _abl.ohneInhalt + ' waren nur als Eintrag gesichert' : '') : ''));   /* v5800 */
    } catch(err) {
      toast('⚠ Importfehler: ' + err.message);
    }
  };
  r.readAsText(f);
  inp.value = '';
}

function exportCSV() {
  if (typeof Paywall !== 'undefined' && !Paywall.gate('exports')) return;

  if (!State.cfRows || !State.cfRows.length) {
    toast('⚠ Bitte zuerst Daten eingeben');
    return;
  }
  var h = ['Jahr','NKM/Mon','Warmmiete/Mon','BWK/Jahr','Zinsen/Jahr','Tilgung/Jahr',
    'CF operativ','CF n.Steuern','Restschuld','Immo-Wert','EK im Objekt','LTV%'];
  var rows = State.cfRows.map(function(r) {
    return [r.cal, r.nkm_m.toFixed(2), r.wm_m.toFixed(2),
      (-r.bwk_y).toFixed(0), (-r.zy).toFixed(0), (-r.ty).toFixed(0),
      r.cfop_y.toFixed(0), r.cfns_y.toFixed(0),
      r.rs.toFixed(0), r.wert_y.toFixed(0), r.eq_y.toFixed(0),
      r.ltv_y.toFixed(1)];
  });
  var csv = [h].concat(rows).map(function(r) { return r.join(';'); }).join('\n');
  var blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'Junker_Cashflow_' + new Date().toISOString().slice(0, 10) + '.csv';
  a.click();
  toast('✓ CSV exportiert');
}


// ═══════════════════════════════════════════════════
// PORTFOLIO SUMMARY (alle gespeicherten Objekte aggregiert)
// ═══════════════════════════════════════════════════
/* v729-allobj-cache: Cache-Wrapper. Buendelt parallele/schnelle Aufrufe (renderSaved feuert oft)
   zu EINEM API-Durchlauf. opts.forceFresh umgeht den Cache (nach Save). */
async function getAllObjectsData(opts) {
  opts = opts || {};
  var now = Date.now();
  if (!opts.forceFresh && _allObjCache.data && (now - _allObjCache.ts) < _allObjCache.ttl) {
    return _allObjCache.data;
  }
  if (!opts.forceFresh && _allObjCache.inflight) {
    return _allObjCache.inflight;
  }
  var _p = (async function () {
    try {
      var _res = await _getAllObjectsDataRaw();
      _allObjCache.data = _res;
      _allObjCache.ts = Date.now();
      return _res;
    } finally {
      _allObjCache.inflight = null;
    }
  })();
  _allObjCache.inflight = _p;
  return _p;
}
async function _getAllObjectsDataRaw() {
  var objects = [];

  // V315-getall-token-check: Vor Login KEIN /objects-Fetch.
  // Faellt direkt zum localStorage-Pfad durch (else-Zweig unten).
  if (Auth.isApiMode() && typeof Auth.isLoggedIn === 'function' && Auth.isLoggedIn()) {
    try {
      var resp = await Auth.apiCall('/objects?limit=500');
      // For each summary, fetch full data
      var items = (resp && resp.items) || []; /* v724-resp-guard */
      for (var i = 0; i < items.length; i++) {
        try {
          var full = await Auth.apiCall('/objects/' + items[i].id);
          var dataObj = full.data || {};
          // V41 BUGFIX: Backend liefert photos als top-level, nicht in data._photos
          // → in dataObj einbetten damit Track Record + Sidebar drauf zugreifen können
          if (Array.isArray(full.photos) && full.photos.length) {
            dataObj._photos = full.photos;
          }
          objects.push({
            id: full.id,
            name: full.name || items[i].name,
            data: dataObj,
            kpis: extractKpisFromData(dataObj)
          });
        } catch(e) {}
      }
    } catch(e) {
      console.warn('Portfolio API error:', e.message);
    }
  } else {
    var prefix = Auth.isLoggedIn() ? Auth.getStorageKey('obj_') : 'ji_';
    var keys = Object.keys(localStorage).filter(function(k) {
      if (Auth.isLoggedIn()) return k.startsWith(prefix);
      return k.startsWith('ji_') && !k.startsWith('ji_u_') &&
             !['ji_ak','ji_ak_oai','ji_provider','ji_sb_collapsed','ji_users','ji_session','ji_token'].includes(k);
    });
    keys.forEach(function(k) {
      try {
        var d = JSON.parse(localStorage.getItem(k) || '{}');
        objects.push({
          id: k,
          name: d._name || 'Objekt',
          data: d,
          kpis: extractKpisFromData(d)
        });
      } catch(e) {}
    });
  }

  return objects;
}

/* v3976 · Gesamtflow 22.11.2026: Zins und Tilgung stehen gespeichert oft mit Komma („3,85“, so wie getippt).
   parseFloat("3,85") ist 3 - der Bankexport zeigte 3,00 % statt 3,85/3,95/3,75 % und rechnete Rate und Restschuld
   damit. Nur das Darlehen mit Punkt (aus dem Darlehensvertrag-Import) stimmte. */
function _dpPz(v) { return (typeof parseDe === 'function') ? (parseDe(v) || 0) : (parseFloat(String(v == null ? '' : v).replace(',', '.')) || 0); }

// Calculates basic KPIs from a stored object's data
function extractKpisFromData(d) {
  var kp = parseFloat(d.kp) || 0;
  var nkm_m = parseFloat(d.nkm) || 0;
  var d1 = parseFloat(d.d1) || 0;
  var d1z = (_dpPz(d.d1z) || 0) / 100;
  var d1t = (_dpPz(d.d1t) || 0) / 100;
  var d2 = parseFloat(d.d2) || 0;
  var d2z = (_dpPz(d.d2z) || 0) / 100;

  var nkm_j = nkm_m * 12;
  var bmy = kp > 0 ? (nkm_j / kp * 100) : 0;
  var d1_rate_m = d1 > 0 ? (d1 * (d1z + d1t)) / 12 : 0;
  var d2_zm = d2 > 0 ? (d2 * d2z / 12) : 0;
  var d2_tm = (d._d2_enabled && d.d2_type !== 'tilgungsaussetzung') ? ((d2 * (d2z + (_dpPz(d.d2t) || 0) / 100)) / 12 - d2_zm) : 0;
  var d2_rate_m = d2_zm + d2_tm;
  /* v3215 · W-17: weitere Darlehen ab Kauf (Kern DpDarlehenWeitere) */
  var _dw = window.DpDarlehenWeitere ? DpDarlehenWeitere.ausObjekt(d) : { betrag: 0, rate_m: 0 };
  var rate_total_m = d1_rate_m + d2_rate_m + _dw.rate_m;
  var kd_year = rate_total_m * 12;

  // Use stored summary fields if available (from latest save)
  var stored_bmy = d._kpis_bmy != null ? parseFloat(d._kpis_bmy) : bmy;
  var stored_cf_ns = d._kpis_cf_ns != null ? parseFloat(d._kpis_cf_ns) : 0;
  var stored_dscr = d._kpis_dscr != null ? parseFloat((window.Dscr && Dscr.ausGespeichert ? Dscr.ausGespeichert(d) : d._kpis_dscr)) : 0;   /* v3031 */

  return {
    kp: kp,
    nkm_m: nkm_m,
    d_total: d1 + d2 + _dw.betrag,   /* v3215 */
    bmy: stored_bmy,
    cf_ns_yearly: stored_cf_ns,
    cf_ns_monthly: stored_cf_ns / 12,
    dscr: stored_dscr,
    rate_total_m: rate_total_m
  };
}

// v733-sidebar-list-only: schlanke KPI-Liste fuer Sidebar - NUR /objects-Liste, KEINE Vollbild-Calls.
// War die Wurzel der 3MB-Call-Flut: v725 machte die Liste schlank -> getAllObjectsData
// musste Vollbilder einzeln nachladen. updateSidebarPortfolio brauchte die nie - nur KPIs.
async function _getSidebarKpis() {
  if (!(Auth.isApiMode() && typeof Auth.isLoggedIn === 'function' && Auth.isLoggedIn())) {
    return await getAllObjectsData(); // Nicht-API-Modus: alter localStorage-Pfad
  }
  try {
    var resp = await Auth.apiCall('/objects?limit=500');
    var items = (resp && resp.items) || [];
    return items.map(function (it) {
      var kp = parseFloat(it.kaufpreis) || 0;
      var bmy = parseFloat(it.bmy) || 0;
      var cf_ns = parseFloat(it.cf_ns) || 0;   // Backend: cf_ns = jaehrlich
      var dscr = parseFloat(it.dscr) || 0;
      var ltv = parseFloat(it.ltv) || 0;
      // Miete + Darlehen aus den Spalten ableiten (verifiziert):
      var nkm_m = (bmy > 0 && kp > 0) ? (bmy * kp / 100 / 12) : 0;  // bmy = Jahresmiete/KP*100
      var d_total = (ltv > 0 && kp > 0) ? (ltv * kp / 100) : 0;     // ltv = Darlehen/KP*100
      return {
        id: it.id, name: it.name,
        kpis: {
          kp: kp, nkm_m: nkm_m, d_total: d_total, bmy: bmy,
          cf_ns_yearly: cf_ns, cf_ns_monthly: cf_ns / 12,
          dscr: dscr, rate_total_m: 0
        }
      };
    });
  } catch (e) { return []; }
}
// Update sidebar Portfolio panel
async function updateSidebarPortfolio() {
  var objects = await _getSidebarKpis();
  var portfolioDiv = document.getElementById('sb-portfolio');
  if (!portfolioDiv) return;

  if (objects.length < 2) {
    portfolioDiv.style.display = 'none';
    return;
  }

  portfolioDiv.style.display = '';

  var totals = {
    count: objects.length,
    invest: 0, miete_m: 0, cf_m: 0,
    bmr_sum: 0, dscr_sum: 0, dscr_n: 0,
    rest_total: 0
  };

  objects.forEach(function(o) {
    totals.invest += o.kpis.kp;
    totals.miete_m += o.kpis.nkm_m;
    totals.cf_m += o.kpis.cf_ns_monthly;
    totals.bmr_sum += o.kpis.bmy;
    if (o.kpis.dscr > 0) {
      totals.dscr_sum += o.kpis.dscr;
      totals.dscr_n++;
    }
    totals.rest_total += o.kpis.d_total;
  });

  var avgBmr = totals.bmr_sum / objects.length;
  var avgDscr = totals.dscr_n > 0 ? (totals.dscr_sum / totals.dscr_n) : 0;

  document.getElementById('port-count').textContent = totals.count;
  document.getElementById('port-invest').textContent = fE(totals.invest, 0);
  document.getElementById('port-miete').textContent = fE(totals.miete_m, 0);
  var cfEl = document.getElementById('port-cf');
  cfEl.textContent = (totals.cf_m >= 0 ? '+' : '') + fE(totals.cf_m, 0);
  cfEl.classList.toggle('positive', totals.cf_m >= 0);
  cfEl.classList.toggle('negative', totals.cf_m < 0);
  document.getElementById('port-bmr').textContent = avgBmr.toFixed(2).replace('.', ',') + ' %';
  document.getElementById('port-dscr').textContent = avgDscr > 0 ? avgDscr.toFixed(2).replace('.', ',') : '—';
  document.getElementById('port-rest').textContent = fE(totals.rest_total, 0);

  // Cache for detail view
  window._portfolioCache = { objects: objects, totals: totals, avgBmr: avgBmr, avgDscr: avgDscr };
}

// Show full Portfolio detail modal
async function showPortfolioDetail() {
  // Use cache or refresh
  if (!window._portfolioCache) await updateSidebarPortfolio();
  var cache = window._portfolioCache;
  if (!cache) {
    toast('Bitte mindestens 2 Objekte speichern');
    return;
  }

  var existing = document.getElementById('portfolio-modal');
  if (existing) existing.remove();

  var t = cache.totals;
  var modal = document.createElement('div');
  modal.id = 'portfolio-modal';
  modal.className = 'portfolio-detail-overlay';
  modal.innerHTML =
    '<div class="portfolio-modal">' +
      '<button class="pricing-close" onclick="document.getElementById(\'portfolio-modal\').remove()">×</button>' +
      '<h2>Portfolio-Übersicht</h2>' +
      '<div class="portfolio-summary-grid">' +
        '<div class="port-kpi"><div class="port-kpi-label">Anzahl Objekte</div><div class="port-kpi-val">' + t.count + '</div></div>' +
        '<div class="port-kpi"><div class="port-kpi-label">Gesamt-Investment</div><div class="port-kpi-val">' + fE(t.invest, 0) + '</div></div>' +
        '<div class="port-kpi"><div class="port-kpi-label">Mieteinnahmen / Mon.</div><div class="port-kpi-val">' + fE(t.miete_m, 0) + '</div></div>' +
        '<div class="port-kpi"><div class="port-kpi-label">Cashflow / Mon. (n.St.)</div><div class="port-kpi-val ' + (t.cf_m >= 0 ? 'green' : 'red') + '">' + (t.cf_m >= 0 ? '+' : '') + fE(t.cf_m, 0) + '</div></div>' +
        '<div class="port-kpi"><div class="port-kpi-label">Ø Bruttomietrendite</div><div class="port-kpi-val">' + cache.avgBmr.toFixed(2).replace('.', ',') + ' %</div></div>' +
        '<div class="port-kpi"><div class="port-kpi-label">Ø DSCR</div><div class="port-kpi-val">' + (cache.avgDscr > 0 ? cache.avgDscr.toFixed(2).replace('.', ',') : '—') + '</div></div>' +
        '<div class="port-kpi"><div class="port-kpi-label">Gesamt-Darlehen</div><div class="port-kpi-val">' + fE(t.rest_total, 0) + '</div></div>' +
        '<div class="port-kpi"><div class="port-kpi-label">Cashflow / Jahr</div><div class="port-kpi-val ' + (t.cf_m >= 0 ? 'green' : 'red') + '">' + (t.cf_m >= 0 ? '+' : '') + fE(t.cf_m * 12, 0) + '</div></div>' +
      '</div>' +
      '<table class="portfolio-objs-table">' +
        '<thead><tr><th>Objekt</th><th class="num">Kaufpreis</th><th class="num">Miete/Mon.</th><th class="num">CF n.St./Mon.</th><th class="num">BMR</th><th class="num">DSCR</th><th class="num">Darlehen</th></tr></thead>' +
        '<tbody>' +
          cache.objects.map(function(o) {
            return '<tr>' +
              '<td>' + o.name + '</td>' +
              '<td class="num">' + fE(o.kpis.kp, 0) + '</td>' +
              '<td class="num">' + fE(o.kpis.nkm_m, 0) + '</td>' +
              '<td class="num">' + (o.kpis.cf_ns_monthly >= 0 ? '+' : '') + fE(o.kpis.cf_ns_monthly, 0) + '</td>' +
              '<td class="num">' + o.kpis.bmy.toFixed(2).replace('.', ',') + '%</td>' +
              '<td class="num">' + (o.kpis.dscr > 0 ? o.kpis.dscr.toFixed(2).replace('.', ',') : '—') + '</td>' +
              '<td class="num">' + fE(o.kpis.d_total, 0) + '</td>' +
            '</tr>';
          }).join('') +
        '</tbody>' +
      '</table>' +
    '</div>';
  document.body.appendChild(modal);
}

/* v2046 - EINE Tabelle, nicht zwei.

   Hier standen SIEBEN Spalten aus `window._portfolioCache`: Name,
   Kaufpreis, Miete, Cashflow, BMR, DSCR, Darlehen. Keine Lageklasse,
   kein Status, kein Ankauf-Stand, keine Einheiten - und keine
   Einheitenangabe am Spaltenkopf.

   Statt sie um neun Spalten zu erweitern, baut sie jetzt dieselbe
   Tabelle wie der Portfolio-Export. Zwei Tabellen ueber dieselbe
   Sache laufen auseinander - nicht vielleicht, sondern beim naechsten
   Feld, das nur eine von beiden bekommt. Dann stehen zwei Dateien
   nebeneinander, beide plausibel, und niemand weiss, welche recht
   hat.

   Knopf und Dateiname bleiben. */
async function exportPortfolioCSV() {
  if (!window.DealPilotPortfolioExport) {
    if (typeof toast === 'function') toast('\u26a0 Export-Modul nicht geladen');
    return;
  }
  var paket;
  try {
    paket = await Auth.apiCall('/objects/portfolio-export');
  } catch (e) {
    if (typeof toast === 'function') toast('\u26a0 Export-Fehler: ' + (e.message || e));
    return;
  }
  if (!paket || !Array.isArray(paket.objekte) || !paket.objekte.length) {
    if (typeof toast === 'function') toast('\u26a0 Keine Objekte zum Exportieren');
    return;
  }
  var csv = DealPilotPortfolioExport._csvAus(paket);
  var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'Junker_Portfolio_' + new Date().toISOString().slice(0, 10) + '.csv';
  a.click();
  if (typeof toast === 'function') toast('\u2713 ' + paket.objekte.length + ' Objekte als Tabelle exportiert');
}

// ═══════════════════════════════════════════════════
// GLOBAL BANKEXPORT VIEW (alle Objekte aggregiert)
// ═══════════════════════════════════════════════════
/* ===== v898-modal-theme: Boarding-Modal-Shell + Theme-Config (reseller-ready) ===== */
var DP_ICO = {
  bank:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"/><path d="M4 21V10M9 21V10M15 21V10M20 21V10"/><path d="M12 3 21 8H3z"/></svg>',
  award:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4h8v3a4 4 0 0 1-8 0z"/><path d="M8 5H5v1a3 3 0 0 0 3 3M16 5h3v1a3 3 0 0 1-3 3"/><path d="M12 11v4M9 20h6M10 20l.6-3h2.8l.6 3"/></svg>',
  csv:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16v16H4z"/><path d="M4 9h16M9 9v11M4 14h16"/></svg>',
  xlsx:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="1"/><path d="M8 8l8 8M16 8l-8 8"/></svg>',
  pdf:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 15h6"/></svg>',
  dl:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m0 0 4-4m-4 4-4-4M5 21h14"/></svg>',
  x:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>'
};
function DP_BAR(ctx, modalId){
  return '<div class="dpm-bar"><span class="dpm-logo">Deal<b>Pilot</b></span>'
    + '<div class="dpm-bar-right"><span class="dpm-ctx">'+ctx+'</span>'
    + '<button class="dpm-x" onclick="var m=document.getElementById(\''+modalId+'\');if(m)m.remove()">'+DP_ICO.x+'</button></div></div>';
}
function DP_HERO(kick, title, desc, iconSvg){
  return '<div class="dpm-hero">'
    + (iconSvg ? '<div class="dpm-hero-badge">'+iconSvg+'</div>' : '')
    + '<div class="dpm-kick">'+kick+'</div><h2 class="dpm-h">'+title+'</h2>'
    + (desc ? '<p class="dpm-desc">'+desc+'</p>' : '') + '</div>';
}
function _dpApplyThemeVars(){
  try{
    var b=(window.DealPilotConfig && DealPilotConfig.branding && DealPilotConfig.branding.get) ? DealPilotConfig.branding.get() : null;
    var th=b && b.theme;
    var r=document.documentElement.style;
    /* W38-theme-vs-wl: GEMESSEN am 16.07. — --wl-c9a84c war #b33d29, --dp-accent
       trotzdem #C9A84C. Grund: die Zeilen unten setzen --dp-accent als INLINE-
       Style auf documentElement, und ein Inline-Style sticht jede :root-Regel
       aus. Die Tokenisierung aus W35 steht in einer :root-Regel — sie konnte
       nie gewinnen. th.accent ist ausserdem der THEME-Akzent (Hell/Dunkel), der
       vom Reseller nichts weiss.
       Fix: bei aktivem Whitelabel den Inline-Style WEGNEHMEN statt eine weitere
       Farbe zu setzen. Dann greift :root{--dp-accent:var(--wl-c9a84c,#C9A84C)}.
       --dp-obsidian bleibt am Theme: das ist die dunkle Leiste, kein Gold. */
    var _wl='';
    try{ _wl=(getComputedStyle(document.documentElement).getPropertyValue('--wl-c9a84c')||'').trim(); }catch(e){}
    if(/^#[0-9a-f]{6}$/i.test(_wl)){
      r.removeProperty('--dp-accent');
      r.removeProperty('--dp-accent-hi');
      r.removeProperty('--dp-accent-lo');
      if(th && th.obsidian) r.setProperty('--dp-obsidian',th.obsidian);
      return;
    }
    if(!th) return;
    if(th.accent) r.setProperty('--dp-accent',th.accent);
    if(th.accentHi) r.setProperty('--dp-accent-hi',th.accentHi);
    if(th.accentLo) r.setProperty('--dp-accent-lo',th.accentLo);
    if(th.obsidian) r.setProperty('--dp-obsidian',th.obsidian);
  }catch(e){}
}
function _dpModalCss(){
  if(document.getElementById('dp-modal-theme')){ _dpApplyThemeVars(); return; }
  var st=document.createElement('style'); st.id='dp-modal-theme';
  st.textContent=[
    ':root{--dp-obsidian:#070707;--dp-accent:var(--wl-c9a84c, #C9A84C);--dp-accent-hi:var(--wl-e8cc7a, #E8CC7A);--dp-accent-lo:var(--wl-b8932f, #b8932f);',
      '--dp-hero:linear-gradient(150deg,var(--dp-accent-hi),var(--dp-accent) 45%,var(--dp-accent-lo));',
      '--dp-runway:linear-gradient(110deg,var(--dp-accent-hi),var(--dp-accent) 55%,var(--dp-accent-lo));',
      '--dp-surface:#fff;--dp-surface-2:#FAF6EC;--dp-line:#E6DFCE;--dp-ink:#1c1a14;--dp-ink-soft:#8a8473;',
      '--dp-hero-ink:#1a1407;--dp-hero-ink-soft:#3a2e08;--dp-hero-kick:#5a4a14;}',
    '.dpm-shell{padding:0 !important;overflow:hidden !important;background:var(--dp-surface) !important}',
    '.dpm-bar{background:var(--dp-obsidian);display:flex;align-items:center;justify-content:space-between;padding:14px 22px}',
    '.dpm-logo{font-family:\'Space Grotesk\',sans-serif;font-weight:700;font-size:18px;color:#FDFCFA}.dpm-logo b{color:var(--dp-accent)}',
    '.dpm-bar-right{display:flex;align-items:center;gap:15px}',
    '.dpm-ctx{font-family:\'JetBrains Mono\',monospace;font-size:10px;letter-spacing:2.5px;text-transform:uppercase;color:var(--dp-accent)}',
    /* v1116-x: war ein 30-px-Ring mit rgba(255,255,255,.14) und #cfcfce —
       nicht falsch, aber die sechste von sechs Bauarten. Fassung B,
       gewaehlt am 08.08.2026. Die Trefferflaeche kommt ab jetzt aus der
       eigenen Regel und nicht mehr nur aus der 768er-Media-Query (v652). */
    '.dpm-x{width:32px;height:32px;border-radius:9px;background:#17130d;border:1.5px solid var(--wl-e8cc7a, rgba(232,204,122,.8));color:var(--wl-e8cc7a, #E8CC7A);box-shadow:0 2px 8px rgba(0,0,0,.45);cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;position:relative;flex:0 0 auto;transition:background .16s,border-color .16s,color .16s,transform .16s}.dpm-x svg{width:15px;height:15px;pointer-events:none}',
    '.dpm-x::after{content:"";position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:max(100%,44px);height:max(100%,44px);background:transparent}',
    '.dpm-x:hover{background:var(--wl-c9a84c, #C9A84C);border-color:var(--wl-e8cc7a, #E8CC7A);color:#1a1508}',
    '.dpm-x:active{transform:scale(.94)}',
    '.dpm-hero{background:var(--dp-hero);padding:22px 26px 24px;position:relative}',
    '.dpm-hero-badge{position:absolute;right:22px;top:20px;width:44px;height:44px;border-radius:12px;background:rgba(26,20,7,.12);border:1px solid rgba(26,20,7,.18);display:flex;align-items:center;justify-content:center;color:var(--dp-hero-ink)}.dpm-hero-badge svg{width:23px;height:23px}',
    '.dpm-kick{font-family:\'JetBrains Mono\',monospace;font-size:10.5px;letter-spacing:3px;text-transform:uppercase;color:var(--dp-hero-kick);font-weight:700;margin-bottom:7px}',
    '.dpm-h{font-family:\'Space Grotesk\',sans-serif;font-weight:700;font-size:26px;line-height:1.05;color:var(--dp-hero-ink);margin:0}',
    '.dpm-desc{font-size:13px;line-height:1.5;color:var(--dp-hero-ink-soft);margin:9px 0 0;max-width:78ch}',
    '.dpm-body{padding:20px 26px 26px}',
    '.dpm-shell .bank-summary-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:14px 0}',
    '.dpm-shell .bank-sum-card{background:#fff;border:1px solid var(--dp-line);border-radius:11px;padding:14px 15px;position:relative;overflow:hidden}',
    '.dpm-shell .bank-sum-card::before{content:"";position:absolute;left:0;top:0;bottom:0;width:3px;background:var(--dp-runway)}',
    '.dpm-shell .bank-sum-label{font-family:\'JetBrains Mono\',monospace;font-size:9.5px;letter-spacing:1.3px;text-transform:uppercase;color:var(--dp-ink-soft);margin-bottom:7px}',
    '.dpm-shell .bank-sum-val{font-family:\'Space Grotesk\',sans-serif;font-weight:700;font-size:21px;color:var(--dp-accent-lo)}',
    '.dpm-btn{display:inline-flex;align-items:center;gap:8px;border-radius:8px;/* v3410: Ecken wie .btn in den Reitern (8 px), vorher Pille 999 px */ padding:10px 17px;font-weight:600;font-size:13px;cursor:pointer;border:1px solid var(--dp-line);background:#fff;color:var(--dp-ink)}.dpm-btn svg{width:15px;height:15px}.dpm-btn:hover{border-color:var(--dp-accent)}',
    '.dpm-btn.primary{background:var(--dp-runway);color:#1a1508;border-color:transparent}',
    '.dpm-shell .bank-table-full thead th{background:var(--dp-obsidian);color:var(--dp-accent-hi);font-family:\'JetBrains Mono\',monospace;font-size:9px;letter-spacing:.5px;text-transform:uppercase}',
    '.dpm-shell .trackrec-summary{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:14px 0}',
    '.dpm-shell .trackrec-sum-tile{background:#fff;border:1px solid var(--dp-line);border-radius:11px;padding:14px 15px;position:relative;overflow:hidden}',
    '.dpm-shell .trackrec-sum-tile::before{content:"";position:absolute;left:0;top:0;bottom:0;width:3px;background:var(--dp-runway)}',
    '.dpm-shell .trackrec-sum-l{font-family:\'JetBrains Mono\',monospace;font-size:9.5px;letter-spacing:1.3px;text-transform:uppercase;color:var(--dp-ink-soft);margin-bottom:7px}',
    '.dpm-shell .trackrec-sum-v{font-family:\'Space Grotesk\',sans-serif;font-weight:700;font-size:21px;color:var(--dp-accent-lo)}',
    /*v898-p3*/ '.dpm-shell .trackrec-card-img-empty svg{stroke:#3a3a3a}',
    /*v898-p4*/ '.dpm-shell .trackrec-card-pdf{display:inline-flex !important;align-items:center;justify-content:center;gap:6px}',
    '.dpm-shell .trackrec-card-pdf svg{width:14px !important;height:14px !important;flex:none}',
    '@media(max-width:720px){.dpm-shell .bank-summary-grid{grid-template-columns:repeat(2,1fr)}}'
  ].join('');
  document.head.appendChild(st);
  _dpApplyThemeVars();
}

async function showBankexportView() {
  /* ── v1178 · Das Leck, das seit dem Plan-Prüflauf im Backlog stand ──────
     Die Sperre prüfte nur auf 'starter'. **Free rutschte durch** — mit
     Wasserzeichen, aber durch. Die Funktionsübersicht sagt für Free und
     Starter beide „–"; die Matrix hatte also immer recht, der Code nicht.
     Track-Record bleibt unverändert: dort sagt die Matrix für Free
     ausdrücklich „Wasserzeichen", und der Code tut genau das. */
  if (typeof Plan !== 'undefined') {
    var k = Plan.key();
    if (k === 'starter' || k === 'free') {
      if (typeof toast === 'function') toast('🔒 Bankexport ist im Investor-Plan enthalten');
      if (typeof openPricingModal === 'function') setTimeout(openPricingModal, 600);
      return;
    }
  }
  var existing = document.getElementById('bankexport-modal');
  if (existing) existing.remove();

  var allObjects = await getAllObjectsData();
  if (!allObjects.length) {
    if (typeof toast === 'function') toast('Bitte zuerst mindestens ein Objekt speichern');
    return;
  }

  // V105: Standard wie Track Record — nur Won-Deals zeigen.
  // Wenn keine Won existieren, fallen wir auf "alle" zurück damit der User nicht ratlos vor leerer Liste sitzt.
  var wonObjects = allObjects.filter(function(o) {
    return o && o.data && o.data._deal_won === true;
  });
  var includeAll = !wonObjects.length;
  if (typeof window._bankexportIncludeAll !== 'undefined') {
    includeAll = window._bankexportIncludeAll;
  } else {
    window._bankexportIncludeAll = includeAll;
  }
  var objects = includeAll ? allObjects : wonObjects;

  // Build rows nach AuswertungBank-Excel-Struktur:
  // Pro Objekt 1-4 Zeilen (Annuitätendarlehen 1, 2, Tilgungsaussetzungsdarlehen, Bauspar)
  var allRows = _buildBankExportRows(objects);

  // V105: Pro-Zeile-Auswahl. window._bankexportExcluded ist Set von rowKeys (objectId|rowType)
  //       die der User EXPLIZIT abgewählt hat. Default = alle aktiv.
  if (!window._bankexportExcluded) window._bankexportExcluded = {};
  function _rowKey(r) { return (r.objectId || '') + '|' + (r.rowType || ''); }
  function _isExcluded(r) { return !!window._bankexportExcluded[_rowKey(r)]; }
  var rows = allRows.filter(function(r) { return !_isExcluded(r); });

  // Calculate totals over selected rows
  var t = { count: objects.length, kp: 0, marktw: 0, darl: 0, rest: 0, kapdienst: 0 };
  // Eindeutige Objekte zählen (mehrere Zeilen pro Objekt → trotzdem 1x KP)
  var seenObjects = {};
  rows.forEach(function(r) {
    if (!seenObjects[r.objectId]) {
      seenObjects[r.objectId] = true;
      var obj = objects.find(function(o) { return o.id === r.objectId; });
      if (obj) {
        var d = obj.data;
        t.kp += parseFloat(d.kp) || 0;
        t.marktw += (window.DpWertangabe ? window.DpWertangabe.marktwert(d, d.kp) : (parseFloat(d.svwert) || parseFloat(d.bankval) || parseFloat(d.kp) || 0));   /* v3003a · eine Wertangabe (wertangabe.js), dieselbe Regel wie calc.js */
      }
    }
    t.darl += r.darl_summe || 0;
    t.kapdienst += r.kapitaldienst || 0;
    t.rest += r.akt_restschuld || 0;
  });
  t.count = Object.keys(seenObjects).length;

  // V105: Filter-Bar mit Won-Toggle + Erklärung
  var filterBar =
    '<div class="bank-filter-bar" style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin:8px 0 14px;padding:12px 14px;background:var(--surface,#F8F6F1);border:1px solid var(--line,#E5DFD0);border-radius:8px">' +
      '<label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:13px">' +
        '<input type="checkbox" id="bank-include-all" ' + (includeAll ? 'checked' : '') + ' onchange="_bankexportToggleAll(this.checked)">' +
        '<span><strong>Alle Objekte anzeigen</strong> — sonst nur gewonnene Deals (mit Zuschlag)</span>' + /*v898-p4*/
      '</label>' +
      '<span style="margin-left:auto;font-size:12px;color:var(--muted,#7A7370)">' +
        wonObjects.length + ' Won · ' + allObjects.length + ' Total · <strong>' + objects.length + ' Objekte · ' + rows.length + ' Zeilen</strong>' +
      '</span>' +
    '</div>';

  var modal = document.createElement('div');
  modal.id = 'bankexport-modal';
  modal.className = 'global-view-overlay';
  _dpModalCss();
  modal.innerHTML =
    '<div class="global-view-modal dpm-shell" style="max-width:1500px">' +
      DP_BAR('Finanzierung · Export','bankexport-modal') +
      DP_HERO('Finanzierung · Export','Bankexport · alle Objekte','Alle Darlehen deiner Objekte im Format AuswertungBank — als CSV, Excel oder PDF für Bankgespräch und Finanzierungsanfrage. Einzelne Darlehen per Häkchen abwählbar.', DP_ICO.bank) +
      '<div class="dpm-body">' +
      filterBar +
      '<div class="bank-summary-grid">' +
        '<div class="bank-sum-card"><div class="bank-sum-label">Objekte mit Darlehen</div><div class="bank-sum-val">' + t.count + ' <span style="font-size:14px;color:var(--dp-ink-soft)">/ ' + objects.length + '</span></div></div>' +
        '<div class="bank-sum-card"><div class="bank-sum-label">Anzahl Darlehen</div><div class="bank-sum-val">' + rows.length + '</div></div>' +
        '<div class="bank-sum-card"><div class="bank-sum-label">Summe Kaufpreis</div><div class="bank-sum-val">' + fE(t.kp, 0) + '</div></div>' +
        '<div class="bank-sum-card"><div class="bank-sum-label">Summe Restschuld</div><div class="bank-sum-val">' + fE(t.rest, 0) + '</div></div>' +
      '</div>' +
      '<div class="global-view-actions">' +
        '<button class="dpm-btn" onclick="exportGlobalBankCSV()">'+DP_ICO.csv+'CSV exportieren</button>' +
        '<button class="dpm-btn" onclick="exportGlobalBankXLSX()">'+DP_ICO.xlsx+'Excel exportieren</button>' +
        '<button class="dpm-btn primary" onclick="exportGlobalBankPDF()">'+DP_ICO.pdf+'PDF erstellen</button>' +
      '</div>' +
      '<p class="hint" style="font-size:11.5px;margin:6px 0 4px;color:var(--muted)">Tipp: Häkchen in der ersten Spalte um einzelne Darlehen aus dem Export zu nehmen.</p>' +
      '<div style="overflow-x:auto;font-size:10.5px">' +
        '<table class="bank-table bank-table-full">' +
          '<thead><tr>' +
            '<th style="width:32px"></th>' +    // V105: Checkbox-Spalte
            '<th>Nr</th>' +
            '<th>PLZ</th>' +
            '<th>Ort</th>' +
            '<th>Straße</th>' +
            '<th>Hn.</th>' +
            '<th>Bezeichn.</th>' +
            '<th class="num">Größe [qm]</th>' +
            '<th class="num">Nettokaltmiete</th>' +
            '<th class="num">€/qm</th>' +
            '<th class="num">Nebenkosten (BWK)/Mon</th>' +
            '<th>Bank</th>' +
            '<th>Art</th>' +
            '<th>Finanzierungsdatum</th>' +
            '<th class="num">Monate</th>' +
            '<th>Vertragsnr.</th>' +
            '<th class="num">Darlehenssumme</th>' +
            '<th class="num">Zins</th>' +
            '<th class="num">Tilgung</th>' +
            '<th class="num">Kapitaldienst</th>' +
            '<th class="num">Zinsbindung</th>' +
            '<th class="num">Akt. Restschuld</th>' +
            '<th>Laufzeit / Zuteilung</th>' +
            '<th class="num">Restschuld Ende</th>' +
            '<th>Jahr Volltilgung</th>' +
          '</tr></thead>' +
          '<tbody>' +
            allRows.map(function(r) {
              var excluded = _isExcluded(r);
              var rowKey = _rowKey(r);
              return '<tr' + (excluded ? ' style="opacity:0.4;text-decoration:line-through"' : '') + '>' +
                '<td class="center"><input type="checkbox" ' + (excluded ? '' : 'checked') + ' onchange="_bankexportToggleRow(\'' + rowKey + '\', this.checked)" title="Diese Zeile in den Export aufnehmen"></td>' +
                '<td class="center">' + r.nr + '</td>' +
                '<td>' + r.plz + '</td>' +
                '<td>' + r.ort + '</td>' +
                '<td>' + r.strasse + '</td>' +
                '<td class="center">' + r.hnr + '</td>' +
                '<td>' + r.bez + '</td>' +
                '<td class="num">' + r.qm + '</td>' +
                '<td class="num">' + (r.nkm ? r.nkm.toFixed(2).replace('.', ',') + ' €' : '–') + '</td>' +
                '<td class="num">' + (r.eur_qm ? r.eur_qm.toFixed(2).replace('.', ',') + ' €' : '–') + '</td>' +
                '<td class="num">' + (r.nebenkosten ? r.nebenkosten.toFixed(2).replace('.', ',') + ' €' : '–') + '</td>' +
                '<td>' + r.bank + '</td>' +
                '<td>' + r.art + '</td>' +
                '<td>' + r.fin_datum + '</td>' +
                '<td class="num">' + (r.monate || '–') + '</td>' +
                '<td>' + r.vertragsnr + '</td>' +
                '<td class="num">' + (r.darl_summe ? fE(r.darl_summe, 0) : '–') + '</td>' +
                '<td class="num">' + (r.zins ? (r.zins * 100).toFixed(2).replace('.', ',') + ' %' : '–') + '</td>' +
                '<td class="num">' + (r.tilgung ? (r.tilgung * 100).toFixed(2).replace('.', ',') + ' %' : '–') + '</td>' +
                '<td class="num">' + (r.kapitaldienst ? fE(r.kapitaldienst, 0) : '–') + '</td>' +
                '<td class="num">' + (r.zinsbindung || '–') + ' J' + '</td>' +
                '<td class="num">' + (r.akt_restschuld ? fE(r.akt_restschuld, 0) : '–') + '</td>' +
                '<td>' + r.laufzeit + '</td>' +
                '<td class="num">' + (r.restschuld_ende ? fE(r.restschuld_ende, 0) : '–') + '</td>' +
                '<td>' + r.volltilgung + '</td>' +
              '</tr>';
            }).join('') +
          '</tbody>' +
        '</table>' +
      '</div>' +
      '<div id="bx-belw" style="margin-top:22px"></div>' +   /* v2630 · Beleihungswert-Check */
      '</div>' +

    '</div>';
  document.body.appendChild(modal);
  // v2575: Spaltenname an jede Zelle - unter 640 px wird jede Zeile eine Karte
  // (die Tabelle ist 1.882 px breit, seitlich wischen war am Handy kaum lesbar).
  var _bxTab = modal.querySelector('.bank-table-full');
  if (_bxTab) {
    var _bxKopf = Array.prototype.map.call(_bxTab.querySelectorAll('thead th'), function(th) { return th.textContent; });
    _bxTab.querySelectorAll('tbody tr').forEach(function(tr) {
      Array.prototype.forEach.call(tr.children, function(td, i) { if (_bxKopf[i]) td.setAttribute('data-label', _bxKopf[i]); });
    });
  }
  // V105: Nur die nicht-excludeten Zeilen zur Export-Funktion durchreichen
  window._bankexportData = { objects: objects, rows: rows, totals: t };
  try { _bxBelwLaden(modal, objects, rows); } catch (e) { console.warn('[v2630] Beleihungswert-Check:', e && e.message); }
}

/* ══ v2630 · INDIKATIVER BELEIHUNGSWERT-CHECK (BelWertV) ════════════════
   Marcel 21.10.2026 (E8): im Bank-Export, klar getrennt vom Verkehrswert,
   nie als Gutachten nach § 5 BelWertV. Gerechnet im Marktbericht-Dienst
   (lib/beleihungswert.js) aus dem GESPEICHERTEN Bericht je Objekt - kein
   neuer Abruf, keine Kosten. Die Marktparameter (Mindestzins der BaFin,
   Rendite der Bundesanleihe) stehen in config.js und gehen mit; der Kern
   liest keine Einstellungen. Darlehen je Objekt = Summe der aktuellen
   Restschuld der ausgewaehlten Zeilen (sonst Darlehenssumme). */
var _bxBelwLauf = 0;
function _bxEsc(x) { return String(x == null ? '' : x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function _bxEur(x) { return (x == null || !isFinite(x)) ? '–' : Math.round(x).toLocaleString('de-DE') + ' €'; }
function _bxPct(x, d) { var k = d == null ? 1 : d; return (x == null || !isFinite(x)) ? '–' : Number(x).toLocaleString('de-DE', { minimumFractionDigits: k, maximumFractionDigits: k }) + ' %'; }
async function _bxBelwLaden(modal, objects, rows) {
  var box = modal && modal.querySelector('#bx-belw'); if (!box) return;
  if (((window.DealPilotConfig && DealPilotConfig.beleihungswert) || {}).imPdf === false) { box.innerHTML = ''; return; }   /* belw-aus-2 · Marcel 11.12.2026: BelWertV raus, bis der Kern nachgeprüft ist */
  var lauf = ++_bxBelwLauf;
  var refs = objects.map(function (o) { return o && o.id; }).filter(function (x) { return x && /^[A-Za-z0-9_.:-]{1,80}$/.test(String(x)); });
  if (!refs.length || !window.Auth || typeof Auth.apiCall !== 'function' || !(Auth.isApiMode && Auth.isApiMode())) { box.innerHTML = ''; return; }
  var darl = {};
  rows.forEach(function (r) {
    var v = (r.akt_restschuld > 0 ? r.akt_restschuld : (r.darl_summe || 0));
    if (r.objectId && v > 0) darl[r.objectId] = (darl[r.objectId] || 0) + v;
  });
  var cfg = (window.DealPilotConfig && DealPilotConfig.beleihungswert) || {};
  box.innerHTML = '<div style="font-size:12px;color:var(--muted)">Beleihungswert-Check wird aus den gespeicherten Marktberichten gerechnet …</div>';
  var j = null;
  try { j = await Auth.apiCall('/marktbericht/beleihungswert', { method: 'POST', body: { refs: refs, darlehen: darl, parameter: { mindestzins: cfg.mindestzins || null, rendite_30j: cfg.rendite_30j || null } } }); }
  catch (e) { j = null; }
  if (lauf !== _bxBelwLauf || !document.body.contains(box)) return;
  var je = (j && j.objekte) || null;
  if (!je) { box.innerHTML = '<div style="font-size:12px;color:var(--muted)">Beleihungswert-Check gerade nicht erreichbar.</div>'; return; }
  if (window._bankexportData) window._bankexportData.belw = { objekte: je, parameter: cfg };
  box.innerHTML = _bxBelwHtml(objects, je, cfg);
}
function _bxName(o) { return (o && o.name) || (o && o.data && ((o.data.str || '') + ' ' + (o.data.hnr || '')).trim()) || 'Objekt'; }
function _bxBelwHtml(objects, je, cfg) {
  var mit = [], ohne = [], erkl = null;
  objects.forEach(function (o) {
    var r = je[o.id]; if (!r) return;
    if (r.verfuegbar) { mit.push({ o: o, r: r, name: _bxName(o) }); erkl = erkl || r.erklaerungen; } else ohne.push(_bxName(o));
  });
  var mz = cfg.mindestzins || {}, rd = cfg.rendite_30j || {};
  var zeile = function (l, v, t) {
    return '<div style="display:flex;justify-content:space-between;gap:12px;padding:4px 0;border-bottom:1px solid var(--border);font-size:12px">'
      + '<span style="color:var(--muted)"' + (t ? ' title="' + _bxEsc(t) + '"' : '') + '>' + l + '</span>'
      + '<span style="text-align:right;font-variant-numeric:tabular-nums">' + v + '</span></div>';
  };
  var karten = mit.map(function (m) {
    var r = m.r, e = r.ertragswert || null, sw = r.sachwert, k = r.kontrolle, a = r.auslauf, x = r.erklaerungen || {};
    var vwArt = r.verkehrswert_verfahren === 'sachwert' ? 'Sachwert' : (r.verkehrswert_verfahren === 'vergleichswert' ? 'Vergleichswert' : 'Ertragswert');
    var h = '<div class="bx-belw-karte" style="border:1px solid var(--border);border-radius:10px;padding:12px 14px;background:var(--surface2,#FAF9F4);min-width:0">';
    h += '<div style="font-weight:700;font-size:13px;margin-bottom:2px;overflow-wrap:anywhere">' + _bxEsc(m.name) + '</div>';
    h += '<div style="font-size:11px;color:var(--muted);margin-bottom:8px">aus dem Marktbericht vom ' + (r.bericht && r.bericht.created_at ? new Date(r.bericht.created_at).toLocaleDateString('de-DE') : '–') + '</div>';
    h += '<div style="font-size:11px;color:var(--muted);text-transform:uppercase;letter-spacing:.04em;font-weight:600">Beleihungswert · indikativ</div>';
    h += '<div style="font-size:20px;font-weight:700;font-variant-numeric:tabular-nums">' + _bxEur(r.beleihungswert) + '</div>';
    if (r.verkehrswert) h += '<div style="font-size:11.5px;color:var(--muted);margin-bottom:8px">' + _bxPct(r.verhaeltnis_zum_verkehrswert_pct, 0) + ' des Verkehrswerts (' + vwArt + ' ' + _bxEur(r.verkehrswert) + ')</div>';
    if (e) {
      h += zeile('Nachhaltiger Rohertrag', _bxEur(e.rohertrag) + (e.rohertrag_bericht && e.rohertrag_bericht !== e.rohertrag ? ' <span style="color:var(--muted)">(Bericht ' + _bxEur(e.rohertrag_bericht) + ')</span>' : ''), x.nachhaltige_miete);
      h += zeile('Bewirtschaftungskosten', _bxEur(e.bwk.summe) + ' · ' + _bxPct(e.bwk.quote_pct), x.bewirtschaftungskosten);
      h += zeile('Kapitalisierungszins', _bxPct(e.zins_wohnen_pct) + (e.zins_gewerbe_pct ? ' / Gewerbe ' + _bxPct(e.zins_gewerbe_pct) : '')
        + (e.lzs_bericht_pct != null ? ' <span style="color:var(--muted)">(Bericht ' + _bxPct(e.lzs_bericht_pct) + ')</span>' : ''), x.kapitalisierungszins);
      h += zeile('Restnutzungsdauer', String(e.rnd_jahre).replace('.', ',') + ' Jahre');
      h += zeile('Ertragswert (Bank)', _bxEur(e.wert));
      if (r.zins_text) h += '<div style="font-size:11px;color:var(--muted);line-height:1.45;margin:4px 0 2px">' + _bxEsc(r.zins_text) + '</div>';   /* v6850 */
    }
    if (sw) h += zeile('Sachwert (Bank, −10 %)', _bxEur(sw.wert) + (k && k.art === 'sachwert' ? ' · ' + (k.abweichung_pct > 0 ? '+' : '') + _bxPct(k.abweichung_pct) : ''), x.sicherheitsabschlag);
    if (a) h += zeile('Beleihungsauslauf', '<b style="color:' + (a.ueber_60 ? '#B8625C' : '#3FA56C') + '">' + _bxPct(a.auslauf_pct) + '</b> <span style="color:var(--muted)">(60 % = ' + _bxEur(a.grenze_60_eur) + ')</span>', x.beleihungsauslauf);
    var hw = (r.hinweise || []).slice();
    if (a) hw.push(a.text);
    if (r.kleindarlehen) hw.push(r.kleindarlehen.text);
    if (hw.length) h += '<ul style="margin:8px 0 0;padding-left:16px;font-size:11.5px;line-height:1.45;color:var(--muted)">' + hw.map(function (t) { return '<li>' + _bxEsc(t) + '</li>'; }).join('') + '</ul>';
    return h + '</div>';
  }).join('');
  var out = '<h3 style="margin:0 0 4px;font-size:15px">Beleihungswert-Check <span style="font-weight:500;color:var(--muted)">· indikativ</span></h3>'
    + '<p style="margin:0 0 10px;font-size:12px;line-height:1.5;color:var(--muted);max-width:900px">Was eine Bank nach der Beleihungswertermittlungsverordnung (BelWertV) ungefähr ansetzen würde, gerechnet aus deinem letzten Marktbericht. '
    + '<b>Kein Beleihungswertgutachten nach § 5 BelWertV</b>, keine Festsetzung durch die Bank und kein Verkehrswert. Die Bank rechnet vorsichtiger: nur die dauerhaft erzielbare Miete, mindestens 15 % Bewirtschaftungskosten, ein gesetzlicher Mindestzins und 10 % Sicherheitsabschlag auf die Baukosten.</p>';
  if (karten) out += '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:12px">' + karten + '</div>';
  if (ohne.length) out += '<p style="margin:10px 0 0;font-size:12px;color:var(--muted)">Ohne Check (' + ohne.length + '): ' + ohne.map(_bxEsc).join(', ') + '. Dafür braucht es einen Marktbericht mit Ertrags- oder Sachwert (Stufe 3) im Reiter Objekt.</p>';
  out += '<p style="margin:10px 0 0;font-size:11px;color:var(--muted)">Mindestkapitalisierungszins '
    + (mz.wohnen_pct != null ? _bxPct(mz.wohnen_pct) + ' Wohnen / ' + _bxPct(mz.gewerbe_pct) + ' Gewerbe, von der BaFin bekanntgegeben' + (mz.gueltig_ab ? ', gültig seit ' + _bxEsc(mz.gueltig_ab) : '') : 'nicht hinterlegt, gerechnet mit der Untergrenze 3,5 %')
    + (rd.pct != null ? ' · Rendite 30-jähriger Bundesanleihen ' + _bxPct(rd.pct, 2) + ' (' + _bxEsc(rd.datum || '') + ', Deutsche Bundesbank)' : '') + '.</p>';
  if (erkl) out += '<details style="margin-top:8px;font-size:12px"><summary style="cursor:pointer;font-weight:600">Begriffe erklärt</summary><dl style="margin:8px 0 0;line-height:1.5">'
    + [['Beleihungswert', erkl.beleihungswert], ['Nachhaltige Miete', erkl.nachhaltige_miete], ['Bewirtschaftungskosten', erkl.bewirtschaftungskosten], ['Kapitalisierungszins', erkl.kapitalisierungszins], ['Sicherheitsabschlag', erkl.sicherheitsabschlag], ['Beleihungsauslauf', erkl.beleihungsauslauf], ['Kleindarlehen', erkl.kleindarlehen]]
      .map(function (p) { return '<dt style="font-weight:600">' + p[0] + '</dt><dd style="margin:0 0 6px;color:var(--muted)">' + _bxEsc(p[1]) + '</dd>'; }).join('') + '</dl></details>';
  return out;
}
/* v2630 · dieselbe Rechnung als eigene Seite im Bank-PDF (jsPDF: nur Latin-1-Zeichen) */
function _bxBelwPdf(doc, data) {
  var je = data && data.belw && data.belw.objekte; if (!je) return;
  var mit = data.objects.filter(function (o) { return je[o.id] && je[o.id].verfuegbar; });
  if (!mit.length) return;
  var L = function (t) { return String(t == null ? '' : t).replace(/[−–]/g, '-').replace(/[^\x00-\xFF€]/g, ''); };
  var eur = function (x) { return (x == null || !isFinite(x)) ? '-' : Math.round(x).toLocaleString('de-DE') + ' €'; };
  var pc = function (x, d) { return (x == null || !isFinite(x)) ? '-' : Number(x).toLocaleString('de-DE', { minimumFractionDigits: d == null ? 1 : d, maximumFractionDigits: d == null ? 1 : d }) + ' %'; };
  doc.addPage();
  var W = doc.internal.pageSize.getWidth(), TW = W - 24;
  doc.setFillColor(42, 39, 39); doc.rect(0, 0, W, 22, 'F');
  doc.setTextColor.apply(doc, window._pdfGold()); doc.setFont('helvetica', 'bold'); doc.setFontSize(14);
  doc.text('Beleihungswert-Check - indikativ (BelWertV)', 12, 14);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(60, 60, 60);
  var intro = doc.splitTextToSize(L('Was eine Bank nach der Beleihungswertermittlungsverordnung ungefähr ansetzen würde, gerechnet aus dem letzten Marktbericht je Objekt. Kein Beleihungswertgutachten nach § 5 BelWertV, keine Festsetzung durch die Bank und kein Verkehrswert. Nachhaltige Miete mit der Vertragsmiete als Obergrenze (§ 10), Bewirtschaftungskosten mindestens 15 % (§ 11), Mindestkapitalisierungszins (§ 12 Abs. 4), 10 % Sicherheitsabschlag auf die Herstellungskosten (§ 16), Ertragswert als Obergrenze (§ 4).'), TW);
  doc.text(intro, 12, 29);
  var body = mit.map(function (o) {
    var r = je[o.id], e = r.ertragswert || {}, a = r.auslauf;
    return [L(_bxName(o)), eur(r.verkehrswert), eur(e.rohertrag), e.bwk ? eur(e.bwk.summe) + ' (' + pc(e.bwk.quote_pct) + ')' : '-',
      (e.zins_wohnen_pct != null ? pc(e.zins_wohnen_pct) : '-') + (e.lzs_bericht_pct != null ? ' (LZS ' + pc(e.lzs_bericht_pct) + ')' : ''),
      e.rnd_jahre != null ? String(e.rnd_jahre).replace('.', ',') + ' J' : '-', eur(e.wert), r.sachwert ? eur(r.sachwert.wert) : '-',
      eur(r.beleihungswert), pc(r.verhaeltnis_zum_verkehrswert_pct, 0), a ? pc(a.auslauf_pct) : '-'];
  });
  doc.autoTable({
    startY: 29 + intro.length * 3.4 + 2,
    head: [['Objekt', 'Verkehrswert', 'Rohertrag nachh.', 'BWK', 'Kap.-Zins', 'RND', 'Ertragswert Bank', 'Sachwert Bank', 'Beleihungswert', 'zum VW', 'Auslauf']],
    body: body, theme: 'striped',
    headStyles: { fillColor: [42, 39, 39], textColor: window._pdfGold(), fontSize: 8, fontStyle: 'bold' },
    bodyStyles: { fontSize: 7.8, cellPadding: 1.6 }, alternateRowStyles: { fillColor: [248, 246, 240] },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 6: { halign: 'right' }, 7: { halign: 'right' }, 8: { halign: 'right', fontStyle: 'bold' }, 9: { halign: 'right' }, 10: { halign: 'right' } },
    margin: { left: 12, right: 12 }
  });
  var y = (doc.lastAutoTable && doc.lastAutoTable.finalY || 60) + 6;
  var ph = doc.internal.pageSize.getHeight();
  doc.setFontSize(7.5); doc.setTextColor(70, 70, 70);
  mit.forEach(function (o) {
    var r = je[o.id], hw = (r.hinweise || []).slice();
    if (r.auslauf) hw.push(r.auslauf.text);
    if (r.kleindarlehen) hw.push(r.kleindarlehen.text);
    if (!hw.length) return;
    var t = doc.splitTextToSize(L(_bxName(o) + ': ' + hw.join(' ')), TW);
    if (y + t.length * 3.2 > ph - 14) { doc.addPage(); y = 16; }
    doc.text(t, 12, y); y += t.length * 3.2 + 2;
  });
  var mz = (data.belw.parameter || {}).mindestzins || {}, rd = (data.belw.parameter || {}).rendite_30j || {};
  var q = doc.splitTextToSize(L('Mindestkapitalisierungszins ' + (mz.wohnen_pct != null ? pc(mz.wohnen_pct) + ' Wohnen / ' + pc(mz.gewerbe_pct) + ' Gewerbe (BaFin, gültig seit ' + (mz.gueltig_ab || '-') + ')' : 'nicht hinterlegt: Untergrenze 3,5 %')
    + (rd.pct != null ? '; Rendite 30-jähriger Bundesanleihen ' + pc(rd.pct, 2) + ' am ' + (rd.datum || '-') + ' (Deutsche Bundesbank)' : '') + '. Beleihungsauslauf = aktuelle Restschuld / Beleihungswert; 60-%-Grenze nach § 14 PfandBG.'), TW);
  if (y + q.length * 3.2 > ph - 10) { doc.addPage(); y = 16; }
  doc.setTextColor(120, 120, 120); doc.text(q, 12, y);
}

// V105: Toggle-Helpers für Bankexport-Filter
window._bankexportToggleAll = function(checked) {
  window._bankexportIncludeAll = !!checked;
  // Excluded-Map zurücksetzen damit nicht alte Selektionen aus anderem Filter-Modus übrig bleiben
  window._bankexportExcluded = {};
  showBankexportView();
};
window._bankexportToggleRow = function(rowKey, checked) {
  if (!window._bankexportExcluded) window._bankexportExcluded = {};
  if (checked) {
    delete window._bankexportExcluded[rowKey];
  } else {
    window._bankexportExcluded[rowKey] = true;
  }
  showBankexportView();
};

function exportGlobalBankCSV() {
  if (typeof Paywall !== 'undefined' && !Paywall.gate('exports')) return;

  if (!window._bankexportData) return;
  var data = window._bankexportData;
  var rows = [['Objekt', 'Kaufdatum', 'Kaufpreis_EUR', 'Marktwert_EUR', 'Bank', 'Vertrag', 'Darlehen_EUR', 'Zins_pct', 'Restschuld_EUR', 'Bindung_Jahre', 'CF_nSt_p.a._EUR', 'LTV_pct']];
  data.objects.forEach(function(o) {
    var d = o.data;
    var kp = parseFloat(d.kp) || 0;
    var marktw = (window.DpWertangabe ? window.DpWertangabe.marktwert(d, d.kp) : (parseFloat(d.svwert) || parseFloat(d.bankval) || parseFloat(d.kp) || kp));   /* v3003a */
    var darl = parseFloat(d.d1) || 0;
    var ltv = marktw > 0 ? (darl / marktw * 100) : 0;
    rows.push([
      o.name || 'Objekt',
      d.kaufdat || '',
      kp.toFixed(0),
      marktw.toFixed(0),
      d.bank_inst || '',
      d.d1_vertrag || '',
      darl.toFixed(0),
      (_dpPz(d.d1z) || 0).toFixed(2),
      darl.toFixed(0),
      d.d1_bindj || '',
      (o.kpis.cf_ns_yearly || 0).toFixed(0),
      ltv.toFixed(2)
    ]);
  });
  var csv = rows.map(function(r) { return r.map(function(x) { return '"' + (''+x).replace(/"/g, '""') + '"'; }).join(';'); }).join('\n');
  var blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'Junker_Bankexport_alle_' + new Date().toISOString().slice(0, 10) + '.csv';
  a.click();
  toast('✓ CSV exportiert');
}

async function exportGlobalBankPDF() {
  if (typeof Paywall !== 'undefined' && !Paywall.gate('exports')) return;

  if (typeof window.jspdf === 'undefined') { toast('PDF-Bibliothek lädt noch...'); return; }
  if (!window._bankexportData) return;
  var data = window._bankexportData;
  var jsPDF = window.jspdf.jsPDF;
  var doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

  // Header
  doc.setFillColor(42, 39, 39);
  doc.rect(0, 0, 297, 22, 'F');
  doc.setTextColor.apply(doc, window._pdfGold());
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  var _bxB = (typeof _getBranding === 'function') ? _getBranding() : { company: 'DealPilot' }; /*v898-p3*/
  doc.text(((_bxB.company || 'DealPilot').toUpperCase()) + ' · Bankexport · Portfolio-Übersicht', 12, 14);
  doc.setFontSize(8);
  doc.setTextColor(180, 180, 180);
  doc.text('Erstellt: ' + new Date().toLocaleDateString('de-DE'), 250, 14);

  // Summary boxes
  var t = data.totals;
  var sy = 28;
  var sumBoxes = [
    ['Anzahl Objekte', '' + t.count],
    ['Summe Kaufpreis', t.kp.toLocaleString('de-DE') + ' €'],
    ['Summe Marktwert', t.marktw.toLocaleString('de-DE') + ' €'],
    ['Summe Restschuld', t.rest.toLocaleString('de-DE') + ' €']
  ];
  sumBoxes.forEach(function(b, i) {
    var x = 12 + i * 70;
    doc.setFillColor(245, 241, 230);
    doc.roundedRect(x, sy, 65, 16, 2, 2, 'F');
    doc.setDrawColor.apply(doc, window._pdfGold());
    doc.setLineWidth(0.4);
    doc.line(x, sy, x, sy + 16);
    doc.setTextColor(122, 115, 112);
    doc.setFontSize(7);
    doc.text(b[0].toUpperCase(), x + 3, sy + 5);
    doc.setTextColor(42, 39, 39);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(b[1], x + 3, sy + 13);
    doc.setFont('helvetica', 'normal');
  });

  // Table
  var rows = data.objects.map(function(o) {
    var d = o.data;
    var kp = parseFloat(d.kp) || 0;
    var marktw = (window.DpWertangabe ? window.DpWertangabe.marktwert(d, d.kp) : (parseFloat(d.svwert) || parseFloat(d.bankval) || parseFloat(d.kp) || kp));   /* v3003a */
    var darl = parseFloat(d.d1) || 0;
    var ltv = marktw > 0 ? (darl / marktw * 100) : 0;
    return [
      o.name || 'Objekt',
      d.kaufdat ? new Date(d.kaufdat).toLocaleDateString('de-DE') : '–',
      kp.toLocaleString('de-DE'),
      marktw.toLocaleString('de-DE'),
      d.bank_inst || '–',
      d.d1_vertrag || '–',
      darl.toLocaleString('de-DE'),
      (_dpPz(d.d1z) || 0).toFixed(2),
      (d.d1_bindj || '–') + ' J',
      (o.kpis.cf_ns_yearly >= 0 ? '+' : '') + Math.round(o.kpis.cf_ns_yearly).toLocaleString('de-DE'),
      ltv.toFixed(1)
    ];
  });

  doc.autoTable({
    startY: 50,
    head: [['Objekt / Adresse', 'Kaufdatum', 'Kaufpreis €', 'Marktwert €', 'Bank', 'Vertrag', 'Darlehen €', 'Zins %', 'Bindung', 'CF n.St. €/J', 'LTV %']],
    body: rows,
    theme: 'striped',
    headStyles: { fillColor: [42, 39, 39], textColor: window._pdfGold(), fontSize: 8.5, fontStyle: 'bold' },
    bodyStyles: { fontSize: 8, cellPadding: 1.8 },
    alternateRowStyles: { fillColor: [248, 246, 240] },
    columnStyles: {
      2: { halign: 'right' }, 3: { halign: 'right' }, 6: { halign: 'right' },
      7: { halign: 'right' }, 9: { halign: 'right' }, 10: { halign: 'right' }
    },
    margin: { left: 12, right: 12 }
  });

  // Footer
  var pageHeight = doc.internal.pageSize.getHeight();
  doc.setFontSize(7);
  doc.setTextColor(150, 150, 150);
  doc.text((typeof _getUserContact === 'function' ? _formatContact(_getUserContact()) : 'Junker Immobilien · Hermannstr. 9 · 32609 Hüllhorst · www.junker-immobilien.io'), 12, pageHeight - 6);

  if (typeof _applyWatermarkIfFree === 'function') { try { var _np=doc.internal.getNumberOfPages(); for(var _p=1;_p<=_np;_p++){ doc.setPage(_p); _applyWatermarkIfFree(doc, 297); } } catch(e){} } /*v898-p4*/
  var _bxCo = ((typeof _getBranding === 'function') ? (_getBranding().company || 'DealPilot') : 'DealPilot').replace(/[^a-zA-Z0-9]/g, '_');
  doc.save(_bxCo + '_Bankexport_Portfolio_' + new Date().toISOString().slice(0, 10) + '.pdf');
  toast('✓ PDF erstellt');
}

// ═══════════════════════════════════════════════════
// TRACK RECORD VIEW
// ═══════════════════════════════════════════════════
async function showTrackRecordView() {
  var existing = document.getElementById('trackrecord-modal');
  if (existing) existing.remove();

  var allObjects = await getAllObjectsData();
  if (!allObjects.length) {
    if (typeof toast === 'function') toast('Bitte zuerst mindestens ein Objekt speichern');
    return;
  }

  // V104: Standardmäßig nur Won-Deals (= Zuschlag bekommen). Wenn keine Won-Deals
  // existieren, fallen wir auf "alle anzeigen" zurück damit der User nicht eine leere
  // Liste sieht. Außerdem speichert window._trackRecordIncludeAll den Toggle-State.
  var wonObjects = allObjects.filter(function(o) {
    return o && o.data && o.data._deal_won === true;
  });
  var includeAll = !wonObjects.length;  // Fallback wenn keine Won → alle zeigen
  if (typeof window._trackRecordIncludeAll !== 'undefined') {
    includeAll = window._trackRecordIncludeAll;
  } else {
    window._trackRecordIncludeAll = includeAll;
  }
  var objects = includeAll ? allObjects : wonObjects;

  // Portfolio-Aggregation (auf gefilterter Liste)
  var portfolio = { count: objects.length, kpSum: 0, miete: 0, cf: 0, scoreSum: 0, scoreCount: 0 };
  objects.forEach(function(o) {
    var d = o.data || {};
    portfolio.kpSum += parseFloat((d.kp || '0').replace(',', '.')) || 0;
    portfolio.miete += parseFloat((d.nkm || '0').replace(',', '.')) || 0;
  });

  // V104: Filter-Bar mit Toggle (Won-only / Alle) und Hinweis
  var filterBar =
    '<div class="trackrec-filter-bar" style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin:8px 0 14px;padding:12px 14px;background:var(--surface,#F8F6F1);border:1px solid var(--line,#E5DFD0);border-radius:8px">' +
      '<label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:13px">' +
        '<input type="checkbox" id="trackrec-include-all" ' + (includeAll ? 'checked' : '') + ' onchange="_trackRecordToggleAll(this.checked)">' +
        '<span><strong>Alle Objekte anzeigen</strong> — sonst nur gewonnene Deals (mit Zuschlag)</span>' + /*v898-p4*/
      '</label>' +
      '<span style="margin-left:auto;font-size:12px;color:var(--muted,#7A7370)">' +
        wonObjects.length + ' Won · ' + allObjects.length + ' Total · <strong>' + objects.length + ' angezeigt</strong>' +
      '</span>' +
    '</div>';

  var modal = document.createElement('div');
  modal.id = 'trackrecord-modal';
  modal.className = 'global-view-overlay';
  _dpModalCss();
  modal.innerHTML =
    '<div class="global-view-modal dpm-shell">' +
      DP_BAR('Portfolio · Track Record','trackrecord-modal') +
      DP_HERO('Portfolio · Nachweis','Track Record','Alle Objekte deines Portfolios mit Score, Investment und Rendite — einzeln als PDF oder gesammelt als Nachweis für Bank, Partner und Netzwerk.', DP_ICO.award) +
      '<div class="dpm-body">' +
      filterBar +
      '<div class="trackrec-summary">' +
        '<div class="trackrec-sum-tile"><div class="trackrec-sum-l">Objekte</div><div class="trackrec-sum-v">' + objects.length + '</div></div>' +
        '<div class="trackrec-sum-tile"><div class="trackrec-sum-l">Gesamt-Investment</div><div class="trackrec-sum-v">' + fE(portfolio.kpSum, 0) + '</div></div>' +
        '<div class="trackrec-sum-tile"><div class="trackrec-sum-l">Mieteinnahmen / Mon</div><div class="trackrec-sum-v">' + fE(portfolio.miete, 0) + '</div></div>' +
      '</div>' +
      '<p class="hint" style="margin:14px 0 8px">Klick auf eine Karte: Einzel-PDF — oder unten Sammel-PDF.</p>' +
      '<div class="global-view-actions" style="margin-bottom:14px">' +
        '<button class="dpm-btn primary" onclick="exportTrackRecordAll()">'+DP_ICO.dl+'Sammel-PDF (alle angezeigten Objekte)</button>' +
      '</div>' +
      '<div class="trackrec-cards-grid">' +
        (objects.length === 0
          ? '<div style="padding:40px;text-align:center;color:var(--muted)">Keine Objekte mit Zuschlag-Status. Markiere im Tab <strong>Deal-Aktion</strong> die Objekte für die du den Zuschlag bekommen hast — oder hake oben "Alle Objekte zeigen" an.</div>'
          : objects.map(function(o, i) { return _renderTrackRecordCard(o, i); }).join('')
        ) +
      '</div>' +
      '</div>' +
    '</div>';
  document.body.appendChild(modal);
  window._trackRecordData = objects;
}

// V104: Toggle für "Alle vs nur Won" — re-rendert die Track-Record-View
window._trackRecordToggleAll = function(checked) {
  window._trackRecordIncludeAll = !!checked;
  showTrackRecordView();
};

/**
 * V40: Eine Track-Record-Karte rendert mit Thumbnail, Adresse, KPIs und Mini-Score.
 */
function _renderTrackRecordCard(o, idx) {
  var d = o.data || {};
  var name = o.name || 'Objekt';
  var addr = [(d.str || '') + ' ' + (d.hnr || ''), d.plz, d.ort].map(function(x){return (x||'').trim();}).filter(Boolean).join(', ');
  var kp = parseFloat((d.kp || '0').replace(',', '.')) || 0;
  var nkm = parseFloat((d.nkm || '0').replace(',', '.')) || 0;
  var bmr = (kp > 0 && nkm > 0) ? (nkm * 12 / kp * 100) : 0;
  var thumbSrc = (d._photos && d._photos[0]) ? d._photos[0] : null;
  var photoCount = (d._photos && d._photos.length) || 0;

  // Mini-DealScore-2.0 berechnen
  var score = null;
  if (window.DealScore2 && typeof window._buildDeal2FromStateForObject === 'function') {
    try {
      var deal = window._buildDeal2FromStateForObject(d);
      var result = window.DealScore2.compute(deal);
      score = Math.round(result.score || 0);
    } catch(e) {}
  }
  // Fallback wenn Helper nicht da: einfache Heuristik aus Objekt-Daten
  if (score === null && bmr > 0) {
    score = bmr >= 6 ? 75 : bmr >= 4 ? 55 : 35;
  }

  var scoreCls = score == null ? '' :
    score >= 85 ? 'tr-score-green-strong' :
    score >= 70 ? 'tr-score-green' :
    score >= 50 ? 'tr-score-gold' : 'tr-score-red';

  var thumbHtml = thumbSrc
    ? '<div class="trackrec-card-img" style="background-image:url(\'' + _escAttrTr(thumbSrc) + '\')"></div>'
    : '<div class="trackrec-card-img trackrec-card-img-empty"><span><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9a2 2 0 0 1 2-2h1l1.5-2h9L18 7h1a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3.2"/></svg></span><small>Kein Foto</small></div>';

  return '<div class="trackrec-card-v40" onclick="exportTrackRecordOne(' + idx + ')" role="button" tabindex="0">' +
    thumbHtml +
    '<div class="trackrec-card-body">' +
      '<div class="trackrec-card-head">' +
        '<div class="trackrec-card-name">' + _escHtmlTr(name) + '</div>' +
        (score != null ? '<div class="trackrec-card-score ' + scoreCls + '" title="DealScore 2.0: ' + score + '/100">' +
          '<svg viewBox="0 0 36 36" width="36" height="36"><circle cx="18" cy="18" r="15" fill="none" stroke="currentColor" stroke-width="3" stroke-opacity="0.18"/>' +
          '<circle cx="18" cy="18" r="15" fill="none" stroke="currentColor" stroke-width="3" stroke-dasharray="' + (score / 100 * 94.2).toFixed(1) + ' 94.2" stroke-linecap="round" transform="rotate(-90 18 18)"/></svg>' +
          '<span class="trackrec-card-score-num">' + score + '</span>' +
        '</div>' : '') +
      '</div>' +
      '<div class="trackrec-card-addr">' + _escHtmlTr(addr || '–') + '</div>' +
      '<div class="trackrec-card-kpis">' +
        '<div class="trackrec-card-kpi"><div class="trackrec-card-kpi-l">Kaufpreis</div><div class="trackrec-card-kpi-v">' + fE(kp, 0) + '</div></div>' +
        '<div class="trackrec-card-kpi"><div class="trackrec-card-kpi-l">Bruttorendite</div><div class="trackrec-card-kpi-v">' + (bmr > 0 ? bmr.toFixed(2).replace('.', ',') + ' %' : '—') + '</div></div>' +
        '<div class="trackrec-card-kpi"><div class="trackrec-card-kpi-l">Fotos</div><div class="trackrec-card-kpi-v">' + photoCount + '</div></div>' +
      '</div>' +
      _trFotoStreifen(o) +
      '<button class="btn btn-outline btn-sm trackrec-card-pdf" onclick="event.stopPropagation();exportTrackRecordOne(' + idx + ')">'+DP_ICO.pdf+' Einzel-PDF</button>' +
    '</div>' +
  '</div>';
}

/* v3217 · W-20: welche Fotos in den Track Record kommen - Haken je Bild.
   Ohne eigene Wahl alle Fotos. Die Wahl gilt je Objekt-ID, im Browser gemerkt
   (dp_tr_fotowahl), und geht als opt.fotos an das Dokument (dok-weiche.js) bzw.
   an die klassische Fassung (track-record.js _trFotosFuer). */
function _trFotoWahlLaden() {
  if (window._trFotoWahl) return window._trFotoWahl;
  try { window._trFotoWahl = JSON.parse(localStorage.getItem('dp_tr_fotowahl') || '{}') || {}; } catch (e) { window._trFotoWahl = {}; }
  return window._trFotoWahl;
}
function _trFotoStreifen(o) {
  var d = (o && o.data) || {}, f = Array.isArray(d._photos) ? d._photos : [];
  if (!f.length || !o.id) return '';
  var w = _trFotoWahlLaden()[o.id], meta = Array.isArray(d._foto_meta) ? d._foto_meta : [];
  if (!document.getElementById('dp-tr-foto-stil')) {
    var st = document.createElement('style'); st.id = 'dp-tr-foto-stil';
    st.textContent = '.tr-fotos{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 10px}.tr-fotos .l{width:100%;font:600 9.5px/1.2 "JetBrains Mono",monospace;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}'
      + '.tr-foto{position:relative;width:54px;height:42px;border-radius:5px;overflow:hidden;border:1px solid var(--border);cursor:pointer;display:block}'
      + '.tr-foto img{width:100%;height:100%;object-fit:cover;display:block}.tr-foto input{position:absolute;top:2px;left:2px;margin:0}'
      + '.tr-foto.aus img{opacity:.35}.tr-foto i{position:absolute;bottom:0;left:0;right:0;font:600 8.5px/1.4 "JetBrains Mono",monospace;font-style:normal;text-transform:uppercase;text-align:center;background:rgba(0,0,0,.6);color:#fff}';
    document.head.appendChild(st);
  }
  return '<div class="tr-fotos" onclick="event.stopPropagation()"><span class="l">Fotos im PDF</span>' + f.map(function (src, i) {
    var an = !Array.isArray(w) || w.indexOf(i) >= 0, m = meta[i] || {};
    var r = m.rolle === 'vorher' ? 'Vorher' : m.rolle === 'nachher' ? 'Nachher' : '';
    return '<label class="tr-foto' + (an ? '' : ' aus') + '" title="Foto ' + (i + 1) + (r ? ' · ' + r : '') + ' im PDF"><img src="' + _escAttrTr(src) + '" alt="">'
      + '<input type="checkbox"' + (an ? ' checked' : '') + ' onchange="_trFotoWahlSetzen(\'' + _escAttrTr(o.id) + '\',' + i + ',' + f.length + ',this)">' + (r ? '<i>' + r + '</i>' : '') + '</label>';
  }).join('') + '</div>';
}
function _trFotoWahlSetzen(id, i, n, el) {
  var W = _trFotoWahlLaden();
  var w = Array.isArray(W[id]) ? W[id].slice() : Array.apply(null, Array(n)).map(function (_, k) { return k; });
  var p = w.indexOf(i);
  if (el.checked && p < 0) w.push(i);
  if (!el.checked && p >= 0) w.splice(p, 1);
  w.sort(function (a, b) { return a - b; });
  W[id] = w;
  try { localStorage.setItem('dp_tr_fotowahl', JSON.stringify(W)); } catch (e) {}
  var lab = el.closest && el.closest('.tr-foto'); if (lab) lab.classList.toggle('aus', !el.checked);
}
window._trFotoWahlSetzen = _trFotoWahlSetzen;

/**
 * V40: Helper, baut DealScore2-Deal-Objekt aus einem gespeicherten Objekt-Datensatz.
 * Wird von Track Record und Sidebar-Karten verwendet.
 */
window._buildDeal2FromStateForObject = function(d) {
  function n(k) { return parseFloat((d[k] || '0').toString().replace(',', '.')) || 0; }
  function s(k) { return (d[k] || '').toString(); }

  var kp = n('kp');
  var nkm = n('nkm');
  var nkmJahr = nkm * 12;
  var marktfaktor = (kp > 0 && nkmJahr > 0) ? (kp / nkmJahr) : null;

  var mlMap = {
    'sehr_gut': 'sehr_gut', 'gut': 'gut',
    'durchschnittlich': 'mittel', 'schwach': 'einfach', 'sehr_schwach': 'problematisch'
  };

  return {
    kaufpreis: kp,
    nettokaltmiete: nkm,
    wohnflaeche: n('wfl'),
    gesamtinvestition: kp * 1.105,    // Schätzung mit 10.5% NK
    eigenkapital: n('ek'),
    zinssatz: n('d1z'),
    tilgung: n('d1t'),
    bewirtschaftungskosten: n('verwaltung'),
    instandhaltung: n('inst'),
    zustand: s('ds2_zustand') || null,
    energieklasse: s('ds2_energie') || null,
    makrolage: mlMap[s('makrolage')] || null,
    mikrolage: mlMap[s('mikrolage')] || null,
    bevoelkerung: s('ds2_bevoelkerung') || null,
    nachfrage: s('ds2_nachfrage') || null,
    marktmiete: n('ds2_marktmiete') || null,
    mietausfall: s('ds2_mietausfall') || null,
    marktfaktor: marktfaktor,
    wertsteigerung: s('ds2_wertsteigerung') || null,
    entwicklung: s('ds2_entwicklung') || null
  };
};

function _escHtmlTr(s) { return ('' + (s == null ? '' : s)).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
function _escAttrTr(s) { return _escHtmlTr(s).replace(/"/g, '&quot;'); }

async function exportTrackRecordOne(idx) {
  if (!window._trackRecordData) return;
  var obj = window._trackRecordData[idx];
  if (!obj) return;
  if (typeof exportTrackRecordPDF === 'function') {
    await exportTrackRecordPDF([obj]);
  } else {
    toast('Track-Record-PDF-Generator wird geladen...');
  }
}

async function exportTrackRecordAll() {
  if (!window._trackRecordData) return;
  if (typeof exportTrackRecordPDF === 'function') {
    await exportTrackRecordPDF(window._trackRecordData);
  } else {
    toast('Track-Record-PDF-Generator wird geladen...');
  }
}

// ═══════════════════════════════════════════════════
// AUSWERTUNGBANK: Build rows for the full Excel-style export
// 25 columns matching AuswertungBank-worksheet
// ═══════════════════════════════════════════════════
/* v899-bankexport: monatsgenaue Restschuld HEUTE fuer Annuitaetendarlehen (jeden Monat Zins/Tilgung) */
function _restschuldMonatsgenau(darl, zinsDec, tilgDec, monate, tfMon) {
  if (!(darl > 0) || !(monate > 0)) return darl || 0;
  var zm = zinsDec / 12;
  var ann_m = darl * (zinsDec + tilgDec) / 12;
  var rest = darl;
  for (var i = 0; i < monate; i++) {
    var zins_i = rest * zm;
    var tilg_i = (tfMon > 0 && i < tfMon) ? 0 : ann_m - zins_i;   /* v3980 · tilgungsfreie Monate */
    rest -= tilg_i;
    if (rest <= 0) return 0;
  }
  return rest;
}

function _buildBankExportRows(objects) {
  var datum = new Date().toLocaleDateString('de-DE');
  var rows = [];
  var rowNr = 0;

  objects.forEach(function(o) {
    var d = o.data || {};
    var commonFields = {
      datum: datum,
      plz: d.plz || '–',
      ort: d.ort || '–',
      strasse: d.str || '–',
      hnr: d.hnr || '–',
      bez: d.objart || 'ETW',
      qm: parseFloat(d.wfl) || 0,
      nkm: (parseFloat(d.nkm) || 0),
      eur_qm: d.wfl > 0 ? (parseFloat(d.nkm) || 0) / parseFloat(d.wfl) : 0,
      nebenkosten: (parseFloat(d._kpis_bwk_y) || 0) / 12, /*v899-bankexport: BWK gesamt/Jahr -> pro Monat*/
      fin_datum: d.kaufdat ? new Date(d.kaufdat).toLocaleDateString('de-DE') : '–',
      monate: d.kaufdat ? _monthsBetween(new Date(d.kaufdat), new Date()) : 0
    };

    // Row 1: Annuitätendarlehen 1 (Hauptdarlehen)
    var d1 = parseFloat(d.d1) || 0;
    if (d1 > 0) {
      rowNr++;
      var d1z = _dpPz(d.d1z) || 0;
      var d1t = _dpPz(d.d1t) || 0;
      var bindj = parseInt(d.d1_bindj) || 10;
      var rate_m = (d1 * (d1z + d1t) / 100) / 12;
      var rate_y = rate_m * 12;
      // Rough Restschuld estimate (proper calc via tilgungsplan)
      /* v3980 · F20/F6: die Restschuld am Ende der Bindung aus derselben Rechnung wie der Reiter Finanzierung
         (calc.js State.rs1, beim Speichern _kpis_rs1_bindung). Bis hier eine Jahresformel: 133.422 statt 132.541 €. */
      var _d1Tf = parseInt(d.d1_tf_mon, 10) || 0;
      var restAfterBind = (typeof d._kpis_rs1_bindung === 'number' && isFinite(d._kpis_rs1_bindung)) ? d._kpis_rs1_bindung
        : _restschuldMonatsgenau(d1, d1z / 100, d1t / 100, bindj * 12, _d1Tf);
      var bindEnd = d.kaufdat ? new Date(d.kaufdat) : new Date();
      bindEnd.setFullYear(bindEnd.getFullYear() + bindj);
      var volltilg = _estimateVolltilgung(d1, d1z / 100, d1t / 100, d.kaufdat ? new Date(d.kaufdat) : new Date());

      rows.push(Object.assign({}, commonFields, {
        nr: rowNr,
        rowType: 'annuitaet1',  // V105: für Filter-UI
        objectId: o.id,
        bank: d.bank_inst || '–',
        art: 'Annuitätendarlehen 1',
        vertragsnr: d.d1_vertrag || '–',
        darl_summe: d1,
        zins: d1z / 100,
        tilgung: d1t / 100,
        kapitaldienst: rate_m,
        zinsbindung: bindj,
        akt_restschuld: _restschuldMonatsgenau(d1, d1z / 100, d1t / 100, commonFields.monate, _d1Tf), /*v899-bankexport · v3980 tilgungsfrei*/
        laufzeit: bindEnd.toLocaleDateString('de-DE'),
        restschuld_ende: restAfterBind,
        volltilgung: volltilg
      }));
    }

    // Row 2: Annuitätendarlehen 2 (Zusatzdarlehen, falls aktiv und Annuität)
    if (d._d2_enabled && d.d2_type === 'annuitaet' && parseFloat(d.d2) > 0) {
      rowNr++;
      var d2 = parseFloat(d.d2);
      var d2z = _dpPz(d.d2z) || 0;
      var d2t = _dpPz(d.d2t) || 0;
      var d2bindj = parseInt(d.d2_bindj) || 10;
      var d2_rate_m = (d2 * (d2z + d2t) / 100) / 12;
      var d2_restEnd = _estimateRestschuld(d2, d2z / 100, d2t / 100, d2bindj);
      var d2bindEnd = d.kaufdat ? new Date(d.kaufdat) : new Date();
      d2bindEnd.setFullYear(d2bindEnd.getFullYear() + d2bindj);
      var d2_volltilg = _estimateVolltilgung(d2, d2z / 100, d2t / 100, d.kaufdat ? new Date(d.kaufdat) : new Date());

      rows.push(Object.assign({}, commonFields, {
        nr: rowNr,
        rowType: 'annuitaet2',  // V105: für Filter-UI
        objectId: o.id,
        bank: d.d2_inst || '–',
        art: 'Annuitätendarlehen 2',
        vertragsnr: d.d2_vertrag || '–',
        darl_summe: d2,
        zins: d2z / 100,
        tilgung: d2t / 100,
        kapitaldienst: d2_rate_m,
        zinsbindung: d2bindj,
        akt_restschuld: _restschuldMonatsgenau(d2, d2z / 100, d2t / 100, commonFields.monate), /*v899-bankexport*/
        laufzeit: d2bindEnd.toLocaleDateString('de-DE'),
        restschuld_ende: d2_restEnd,
        volltilgung: d2_volltilg
      }));
    }

    // Row 3: Tilgungsaussetzungsdarlehen
    if (d._d2_enabled && d.d2_type === 'tilgungsaussetzung' && parseFloat(d.d2) > 0) {
      rowNr++;
      var ds = parseFloat(d.d2);
      var dsz = _dpPz(d.d2z) || 0;
      var dsbindj = parseInt(d.d2_bindj) || 10;
      var ds_rate_m = (ds * dsz / 100) / 12;  // nur Zinsen
      var dsbindEnd = d.kaufdat ? new Date(d.kaufdat) : new Date();
      dsbindEnd.setFullYear(dsbindEnd.getFullYear() + dsbindj);

      rows.push(Object.assign({}, commonFields, {
        nr: rowNr,
        rowType: 'tilgungsaussetzung',  // V105: für Filter-UI
        objectId: o.id,
        bank: d.d2_inst || '–',
        art: 'Tilgungsaussetzungsdarlehen',
        vertragsnr: d.d2_vertrag || '–',
        darl_summe: ds,
        zins: dsz / 100,
        tilgung: 0,
        kapitaldienst: ds_rate_m,
        zinsbindung: dsbindj,
        akt_restschuld: ds,
        laufzeit: dsbindEnd.toLocaleDateString('de-DE'),
        restschuld_ende: ds,  // bleibt voll bis Tilgungsaussetzung endet
        volltilgung: '–'
      }));
    }

    /* v3215 · W-17: je weiteres Darlehen eine Zeile. Gerechnet im Kern DpDarlehenWeitere:
       aktuelle Restschuld = Monate seit Auszahlung (Kauf, sonst 1. Januar des Start-Jahres),
       Restschuld am Ende SEINER Zinsbindung. rowType je Eintrag eindeutig (Auswahl-Schluessel). */
    if (window.DpDarlehenWeitere) {
      var _dwBy = DpDarlehenWeitere.basisJahrAus(d);
      DpDarlehenWeitere.lesen(d.darlehen_weitere).forEach(function (e, i) {
        rowNr++;
        var _ab = DpDarlehenWeitere.abKauf(e, _dwBy);
        var _start = _ab ? (d.kaufdat ? new Date(d.kaufdat) : new Date()) : new Date(e.start_jahr, 0, 1);
        var _mon = _monthsBetween(_start, new Date());
        var _e0 = Object.assign({}, e, { start_jahr: null });
        var _bindEnd = new Date(_start.getTime()); _bindEnd.setFullYear(_bindEnd.getFullYear() + (e.bindj || 10));
        rows.push(Object.assign({}, commonFields, {
          nr: rowNr,
          rowType: 'weitere' + (i + 1),
          objectId: o.id,
          bank: '–',
          art: DpDarlehenWeitere.name(e, i) + (e.art === 'tilgungsaussetzung' ? ' (Tilgungsaussetzung)' : ' (Annuität)'),
          vertragsnr: '–',
          fin_datum: _start.toLocaleDateString('de-DE'),
          darl_summe: e.betrag,
          zins: e.zins / 100,
          tilgung: e.tilg / 100,
          kapitaldienst: DpDarlehenWeitere.rateM(e),
          zinsbindung: e.bindj || 10,
          akt_restschuld: _start > new Date() ? 0 : DpDarlehenWeitere.restNach([_e0], _mon, {}),
          laufzeit: _bindEnd.toLocaleDateString('de-DE'),
          restschuld_ende: DpDarlehenWeitere.restBindungsende(e),
          volltilgung: '–'
        }));
      });
    }

    // V105: Row 4 — Bausparvertrag IMMER als eigene Zeile wenn Bauspar-Card aktiv ist
    //       (= bspar_sum vorhanden ODER d.d2_bspar als Vertragsnummer da)
    //       Mit ECHTEN Bausparvertrag-Daten aus den bspar_* Feldern
    var bsparSum = parseFloat(d.bspar_sum) || 0;
    var bsparRate = parseFloat(d.bspar_rate) || 0;
    var bsparDarZ = parseFloat(d.bspar_dar_z) || 2.5;
    var bsparDarT = parseFloat(d.bspar_dar_t) || 6;
    var bsparActive = bsparSum > 0 || d.d2_bspar || d.bspar_vertrag;
    var bsparAussetzung = (d._d2_enabled && d.d2_type === 'tilgungsaussetzung');

    if (bsparActive) {
      rowNr++;
      // Bauspardarlehensrate (nach Zuteilung) berechnen — Annahme: Bauspardarlehen = Bausparsumme - Guthaben
      // Für Banksicht: monatliche Belastung = aktuelle Sparrate (vor Zuteilung)
      var bsparKapdienst = bsparRate;  // aktuelle Belastung = Sparrate
      var bsparName = d.bspar_inst || (bsparAussetzung ? d.d2_inst : '–') || '–';
      var bsparVertragNr = d.bspar_vertrag || d.d2_bspar || '–';

      rows.push(Object.assign({}, commonFields, {
        nr: rowNr,
        rowType: 'bauspar',                  // V105: für Filter-UI
        objectId: o.id,
        bank: bsparName,
        art: bsparAussetzung
          ? 'Bausparvertrag (Tilgungsaussetzung)'
          : 'Bausparvertrag',
        vertragsnr: bsparVertragNr,
        darl_summe: bsparSum,                 // Bausparsumme als Darlehenssumme
        zins: bsparDarZ / 100,                // Zinssatz Bauspardarlehen
        tilgung: bsparDarT / 100,             // Tilgung Bauspardarlehen
        kapitaldienst: bsparKapdienst,        // monatliche Sparrate als aktueller Kapitaldienst
        zinsbindung: 0,                       // Bausparen hat keine Zinsbindung im klassischen Sinn
        akt_restschuld: bsparSum,             // bei aktiven BSV = Bausparsumme als Ziel
        laufzeit: '–',
        restschuld_ende: 0,                   // bei voller Tilgung Bauspardarlehen = 0
        volltilgung: '–'
      }));
    }
  });

  return rows;
}

function _monthsBetween(from, to) {
  var y = to.getFullYear() - from.getFullYear();
  var m = to.getMonth() - from.getMonth();
  return Math.max(0, y * 12 + m);
}

function _estimateRestschuld(darl, zins, tilg, jahre) {
  // Annuitätendarlehen: standard Formel
  if (zins === 0) return Math.max(0, darl - darl * tilg * jahre);
  var ann = darl * (zins + tilg);
  var q = 1 + zins;
  return darl * Math.pow(q, jahre) - ann * (Math.pow(q, jahre) - 1) / zins;
}

function _estimateVolltilgung(darl, zins, tilg, startDate) {
  if (tilg <= 0) return '–';
  var rest = darl;
  var ann = darl * (zins + tilg);
  var year = startDate.getFullYear();
  var maxYears = 80;
  for (var y = 1; y <= maxYears; y++) {
    rest = rest * (1 + zins) - ann;
    year++;
    if (rest <= 0) {
      var d = new Date(startDate);
      d.setFullYear(year);
      return d.toLocaleDateString('de-DE');
    }
  }
  return 'nach ' + maxYears + ' J';
}

// ═══════════════════════════════════════════════════
// CSV-Export aller 25 Spalten
// ═══════════════════════════════════════════════════
function exportGlobalBankCSV() {
  if (!window._bankexportData) return;
  var rows = window._bankexportData.rows;
  var header = ['Nr','PLZ','Ort','Straße','Hn.','Bezeichnung','Größe_qm','Nettokaltmiete_€',
    '€_pro_qm','Nebenkosten_€','Bank','Art','Finanzierungsdatum','Monate','Vertragsnummer',
    'Darlehenssumme','Zins','Tilgung','Kapitaldienst_Monat','Zinsbindung_Jahre','Aktuelle_Restschuld',
    'Laufzeit_Zuteilung','Restschuld_Ende','Jahr_Volltilgung'];
  var lines = [header];
  rows.forEach(function(r) {
    lines.push([
      r.nr, r.plz, r.ort, r.strasse, r.hnr, r.bez,
      r.qm.toFixed(2), r.nkm.toFixed(2), r.eur_qm.toFixed(2), r.nebenkosten.toFixed(2),
      r.bank, r.art, r.fin_datum, r.monate, r.vertragsnr,
      (r.darl_summe || 0).toFixed(0),
      (r.zins || 0).toFixed(4),
      (r.tilgung || 0).toFixed(4),
      (r.kapitaldienst || 0).toFixed(2),
      r.zinsbindung, (r.akt_restschuld || 0).toFixed(2),
      r.laufzeit, (r.restschuld_ende || 0).toFixed(2), r.volltilgung
    ]);
  });
  var csv = lines.map(function(r) {
    return r.map(function(x) { return '"' + (x == null ? '' : ('' + x)).replace(/"/g, '""') + '"'; }).join(';');
  }).join('\n');
  var blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = ((((typeof _getBranding==='function')?(_getBranding().company||'DealPilot'):'DealPilot').replace(/[^a-zA-Z0-9]/g,'_'))+'_AuswertungBank_') + new Date().toISOString().slice(0, 10) + '.csv';
  a.click();
  toast('✓ CSV exportiert');
}

// ═══════════════════════════════════════════════════
// Excel-Export (XLSX)
// ═══════════════════════════════════════════════════
function exportGlobalBankXLSX() {
  if (typeof Paywall !== 'undefined' && !Paywall.gate('exports')) return;

  if (typeof XLSX === 'undefined') {
    toast('⚠ Excel-Bibliothek (SheetJS) nicht geladen');
    return;
  }
  if (!window._bankexportData) return;
  var rows = window._bankexportData.rows;
  var header = ['Nr','PLZ','Ort','Straße','Hn.','Bezeichnung','Größe [qm]','Nettokaltmiete',
    '€/qm','Nebenkosten','Bank','Art','Finanzierungsdatum','Monate','Vertragsnummer',
    'Darlehenssumme','Zins','Tilgung','Kapitaldienst','Zinsbindung','Akt. Restschuld',
    'Laufzeit/Zuteilung','Restschuld Ende','Jahr Volltilgung'];
  var aoa = [header];
  rows.forEach(function(r) {
    aoa.push([
      r.nr, r.plz, r.ort, r.strasse, r.hnr, r.bez,
      r.qm, r.nkm, r.eur_qm, r.nebenkosten,
      r.bank, r.art, r.fin_datum, r.monate, r.vertragsnr,
      r.darl_summe, r.zins, r.tilgung, r.kapitaldienst,
      r.zinsbindung, r.akt_restschuld,
      r.laufzeit, r.restschuld_ende, r.volltilgung
    ]);
  });
  var ws = XLSX.utils.aoa_to_sheet(aoa);
  var wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'AuswertungBank');
  XLSX.writeFile(wb, ((((typeof _getBranding==='function')?(_getBranding().company||'DealPilot'):'DealPilot').replace(/[^a-zA-Z0-9]/g,'_'))+'_AuswertungBank_') + new Date().toISOString().slice(0, 10) + '.xlsx');
  toast('✓ Excel exportiert');
}

// ═══════════════════════════════════════════════════
// PDF-Export im Querformat (alle 25 Spalten)
// ═══════════════════════════════════════════════════
async function exportGlobalBankPDF() {
  if (typeof window.jspdf === 'undefined') { toast('PDF-Bibliothek lädt noch...'); return; }
  if (!window._bankexportData) return;
  var data = window._bankexportData;
  var jsPDF = window.jspdf.jsPDF;
  // A3 querformat, damit alle 25 Spalten passen
  var doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a3' });

  // Header
  doc.setFillColor(42, 39, 39);
  doc.rect(0, 0, 420, 22, 'F');
  doc.setTextColor.apply(doc, window._pdfGold());
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  var _axB = (typeof _getBranding === 'function') ? _getBranding() : { company: 'DealPilot' }; /*v898-p3*/
  doc.text(((_axB.company || 'DealPilot').toUpperCase()) + ' · AuswertungBank · alle Objekte', 12, 14);
  doc.setFontSize(8);
  doc.setTextColor(180, 180, 180);
  doc.text('Erstellt: ' + new Date().toLocaleDateString('de-DE'), 360, 14);

  // Summary
  var t = data.totals;
  var sy = 28;
  var sumBoxes = [
    ['Anzahl Objekte', '' + t.count],
    ['Anzahl Darlehen', '' + data.rows.length],
    ['Summe Kaufpreis', t.kp.toLocaleString('de-DE') + ' €'],
    ['Summe Restschuld', t.rest.toLocaleString('de-DE') + ' €']
  ];
  sumBoxes.forEach(function(b, i) {
    var x = 12 + i * 95;
    doc.setFillColor(245, 241, 230);
    doc.roundedRect(x, sy, 90, 14, 2, 2, 'F');
    doc.setDrawColor.apply(doc, window._pdfGold());
    doc.setLineWidth(0.4);
    doc.line(x, sy, x, sy + 14);
    doc.setTextColor(122, 115, 112);
    doc.setFontSize(7);
    doc.text(b[0].toUpperCase(), x + 3, sy + 5);
    doc.setTextColor(42, 39, 39);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(b[1], x + 3, sy + 11);
    doc.setFont('helvetica', 'normal');
  });

  // Build rows
  var pdfRows = data.rows.map(function(r) {
    return [
      r.nr, r.plz, r.ort, r.strasse, r.hnr, r.bez,
      r.qm.toFixed(2),
      r.nkm.toFixed(2),
      r.eur_qm.toFixed(2),
      r.nebenkosten.toFixed(2),
      r.bank, r.art, r.fin_datum, r.monate || '', r.vertragsnr,
      (r.darl_summe || 0).toLocaleString('de-DE'),
      r.zins ? (r.zins * 100).toFixed(2) + '%' : '0%',
      r.tilgung ? (r.tilgung * 100).toFixed(2) + '%' : '0%',
      (r.kapitaldienst || 0).toFixed(2),
      (r.zinsbindung || 0) + ' J',
      (r.akt_restschuld || 0).toLocaleString('de-DE'),
      r.laufzeit, (r.restschuld_ende || 0).toLocaleString('de-DE'),
      r.volltilgung
    ];
  });

  doc.autoTable({
    startY: 47,
    head: [['Nr','PLZ','Ort','Straße','Hn.','Bez.','m²','Miete €','€/m²','NK €',
      'Bank','Art','Fin.Datum','Mon','Vertragsnr','Darlehen','Zins','Tilg.','Kap.dienst',
      'Bindg','Akt.Rest','Laufzeit/Zut.','Rest Ende','Volltilg.']],
    body: pdfRows,
    theme: 'striped',
    headStyles: { fillColor: [42, 39, 39], textColor: window._pdfGold(), fontSize: 7, fontStyle: 'bold' },
    bodyStyles: { fontSize: 6.5, cellPadding: 1.2 },
    alternateRowStyles: { fillColor: [248, 246, 240] },
    margin: { left: 6, right: 6 },
    columnStyles: { /*v899-bankexport: Indizes -1 nach Datum-Entfernung*/
      6: { halign: 'right' }, 7: { halign: 'right' }, 8: { halign: 'right' }, 9: { halign: 'right' },
      15: { halign: 'right' }, 16: { halign: 'right' }, 17: { halign: 'right' },
      18: { halign: 'right' }, 20: { halign: 'right' }, 22: { halign: 'right' }
    }
  });

  // Footer
  var pageH = doc.internal.pageSize.getHeight();
  doc.setFontSize(7);
  doc.setTextColor(150, 150, 150);
  doc.text((typeof _getUserContact === 'function' ? _formatContact(_getUserContact()) : 'Junker Immobilien · Hermannstr. 9 · 32609 Hüllhorst · www.junker-immobilien.io'), 12, pageH - 6);

  /* v2630b: die AKTIVE Bank-PDF ist diese zweite Definition (A3) - die erste weiter oben wird von ihr ueberschrieben */
  try { _bxBelwPdf(doc, data); } catch (e) { console.warn('[v2630] Beleihungswert-PDF:', e && e.message); }
  if (typeof _applyWatermarkIfFree === 'function') { try { var _npA=doc.internal.getNumberOfPages(); for(var _pA=1;_pA<=_npA;_pA++){ doc.setPage(_pA); _applyWatermarkIfFree(doc, doc.internal.pageSize.getWidth()); } } catch(e){} } /*v899-bankexport*/
  doc.save(((((typeof _getBranding==='function')?(_getBranding().company||'DealPilot'):'DealPilot').replace(/[^a-zA-Z0-9]/g,'_'))+'_AuswertungBank_') + new Date().toISOString().slice(0, 10) + '.pdf');
  toast('✓ PDF erstellt (A3 Querformat)');
}

/* ═══════════════════════════════════════════════════════════════
   V36: Objekt-ID Konfliktcheck + manueller Edit
═══════════════════════════════════════════════════════════════ */

/**
 * Prüft ob eine Objekt-ID bei einem ANDEREN Objekt schon vergeben ist.
 * Returns: true wenn Konflikt, false wenn frei oder zu sich selbst gehört.
 */
async function _checkObjIdConflict(seq) {
  if (!seq) return false;
  // API-Modus: Backend fragen
  if (typeof Auth !== 'undefined' && Auth.isApiMode && Auth.isApiMode()) {
    try {
      var list = await Auth.apiCall('/objects', { method: 'GET' });
      if (Array.isArray(list)) {
        for (var i = 0; i < list.length; i++) {
          var o = list[i];
          // wenn data._obj_seq === seq UND id !== aktuelles Objekt → Konflikt
          var theirSeq = (o.data && o.data._obj_seq) || o._obj_seq || null;
          if (theirSeq === seq && o.id !== _currentObjKey) return true;
        }
      }
      return false;
    } catch (e) {
      console.warn('_checkObjIdConflict API:', e);
      return false;
    }
  }
  // Local-Modus: localStorage scannen
  try {
    var prefix = (typeof Auth !== 'undefined' && Auth.getStorageKey) ? Auth.getStorageKey('obj_') : 'ji_';
    for (var k = 0; k < localStorage.length; k++) {
      var key = localStorage.key(k);
      if (!key || key.indexOf(prefix) !== 0) continue;
      // Aktuelles Objekt selbst überspringen
      if (key === _currentObjKey) continue;
      try {
        var d = JSON.parse(localStorage.getItem(key) || '{}');
        if (d && d._obj_seq === seq) return true;
      } catch (e) { /* skip */ }
    }
  } catch (e) {}
  return false;
}

/**
 * Modal zum Bearbeiten der Objekt-ID öffnen.
 */
function editObjId() {
  var current = window._currentObjSeq || '';
  var newId = prompt(
    'Objekt-ID ändern\n\n' +
    'Aktuelle ID: ' + (current || '—') + '\n' +
    'Format: JJJJ-NNN (z.B. 2026-007)\n\n' +
    'Neue ID:',
    current
  );
  if (newId === null) return;          // abgebrochen
  newId = newId.trim();
  if (!newId) return;

  // Format validieren
  if (!/^\d{4}-\d{1,4}$/.test(newId)) {
    toast('⚠ Ungültiges Format. Bitte JJJJ-NNN, z.B. 2026-007.');
    return;
  }

  // Konfliktcheck
  _checkObjIdConflict(newId).then(function(conflict) {
    if (conflict) {
      toast('⚠ Objekt-ID "' + newId + '" ist bereits vergeben.');
      return;
    }
    window._currentObjSeq = newId;
    window._objSeqIsPreview = false;   // wenn manuell gesetzt → kein Preview mehr
    if (typeof ObjNumbering !== 'undefined' && ObjNumbering.registerExisting) {
      ObjNumbering.registerExisting(newId);
    }
    if (typeof updHeader === 'function') updHeader();

    // V49: Objekt mit neuer ID speichern + Karte links sofort updaten
    Promise.resolve(typeof saveObj === 'function' ? saveObj({ silent: true }) : null)
      .then(function() {
        if (typeof renderSaved === 'function') {
          try { renderSaved(); } catch(e) { console.warn('[V49] renderSaved fail:', e); }
        }
        toast('✓ Objekt-ID auf ' + newId + ' geändert');
      })
      .catch(function(err) {
        console.warn('[V49] Save nach editObjId fehlgeschlagen:', err);
        // Zurück zur alten ID (nur lokal)
        toast('⚠ Konnte ID nicht speichern: ' + (err.message || 'Fehler'));
      });
  });
}

window.editObjId = editObjId;
window._checkObjIdConflict = _checkObjIdConflict;

/* ═══════════════════════════════════════════════════════════════
   V41: Auto-Save bei Feld-Verlassen (onblur)
═══════════════════════════════════════════════════════════════ */
(function() {
  // V47: Auto-Save IST AUS. Nur noch Dirty-Tracking + manueller Save + Tab-Wechsel-Save
  var _isSaving = false;
  var _isDirty = false;

  function setSaveStatus(state, msg) {
    // Header-Indicator (alt) — bleibt funktional aber nicht mehr Hauptanzeige
    var indicator = document.getElementById('hdr-save-indicator');
    if (indicator) {
      indicator.classList.remove('save-idle', 'save-pending', 'save-saving', 'save-saved', 'save-error');
      indicator.classList.add('save-' + state);
      var textEl = indicator.querySelector('.hdr-save-text');
      if (textEl) textEl.textContent = msg;
    }
    // V47: Floating Save-Button (neu)
    var fbtn = document.getElementById('dp-floating-save');
    if (fbtn) {
      fbtn.classList.remove('fs-idle', 'fs-dirty', 'fs-saving', 'fs-saved', 'fs-error');
      fbtn.classList.add('fs-' + (state === 'pending' ? 'dirty' : state));
      var lbl = fbtn.querySelector('.fs-label');
      if (lbl) lbl.textContent =
        state === 'saving' ? 'Speichere…' :
        state === 'saved'  ? '✓ Gespeichert' :
        state === 'pending' || state === 'dirty' ? 'Speichern' :
        state === 'error'  ? '⚠ Fehler' : 'Speichern';
    }
  }

  /**
   * V47: Bei jeder Eingabe als "dirty" markieren — nicht speichern.
   * Speichern passiert NUR via Save-Button-Klick oder Tab-Wechsel.
   */
  var _dirtySeit = 0;   /* v5770 · Zeitpunkt der letzten Eingabe */
  function markDirty() {
    _isDirty = true;
    _dirtySeit = Date.now();
    setSaveStatus('pending', 'Änderungen erkannt…');
  }

  async function performSave(opts) {
    opts = opts || {};
    if (window._dpUeberfActive) return;  /* v816b-autosave-pause: Wizard macht eigene Saves */
    if (_isSaving) return;
    if (typeof saveObj !== 'function') return;
    // Nur speichern wenn Daten vorhanden
    var kp = document.getElementById('kp');
    var ort = document.getElementById('ort');
    var hasData = (kp && kp.value && parseFloat(kp.value.replace(',', '.')) > 0) ||
                  (ort && ort.value && ort.value.trim().length > 1);
    if (!hasData) return;

    _isSaving = true;
    setSaveStatus('saving', 'Speichere…');
    try {
      window._autoSaveActive = !!opts.silent;
      await Promise.resolve(saveObj({ silent: !!opts.silent }));
      _isDirty = false;
      setSaveStatus('saved', '✓ Gespeichert');
      setTimeout(function() {
        if (!_isSaving && !_isDirty) setSaveStatus('idle', 'Bereit');
      }, 2200);
    } catch (err) {
      console.warn('[V47] Save Fehler:', err);
      setSaveStatus('error', '⚠ Speichern fehlgeschlagen');
    } finally {
      window._autoSaveActive = false;
      _isSaving = false;
    }
  }

  function setupTracking() {
    // Dirty-Tracking auf input + change events
    document.addEventListener('input', function(e) {
      var t = e.target;
      if (!t || !t.tagName) return;
      if (!['INPUT', 'SELECT', 'TEXTAREA'].includes(t.tagName)) return;
      if (!t.id) return;
      // Quick Check, Auth, Settings, etc. nicht
      if (t.id.startsWith('qc_') || t.id.startsWith('auth-') || t.id.startsWith('set_') ||
          t.id.startsWith('beta-') || t.id.startsWith('pdfi-') || t.id.startsWith('me_')) return;
      // Modal-Felder skip
      if (t.closest('.global-view-overlay, .pricing-overlay, .qc-overlay, .ds2-bulk-overlay, .pdfi-overlay, .ds2-kpi-overlay')) return;
      // Container prüfen
      if (!t.closest('.sec, .card')) return;
      try { window._dpDirtyQuelle = { id: t.id, echt: !!e.isTrusted, zeit: Date.now() }; } catch (x) {}   /* v5770 · Diagnose: welche Eingabe zuletzt */
      /* v5770b · gemessen 02.12.2026: auf der LEEREN App stand das Kennzeichen nach dem Laden schon auf ungesichert.
         objekt-bloecke.js stichtag() fuellt wertermittlungsstichtag aus dem Uebergang und feuert ein input-Ereignis,
         beforeunload fragte dann „Seite verlassen?“ ohne jede Eingabe. Abgeleitete Werte und Importe feuern
         untrusted Ereignisse (dispatchEvent); sie sichern selbst bzw. beim Reiterwechsel (v782-always-save).
         Nur echte Eingaben des Nutzers markieren. */
      if (e.isTrusted === false) return;
      markDirty();
    }, true);

    setSaveStatus('idle', 'Bereit');
  }

  // V47: Beim Schließen des Browsers warnen wenn ungespeichert
  window.addEventListener('beforeunload', function(e) {
    if (_isDirty) {
      e.preventDefault();
      e.returnValue = '';
      return '';
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setupTracking);
  } else {
    setTimeout(setupTracking, 100);
  }

  // V47: Globale Funktionen für Save-Button + Tab-Wechsel
  function _hasCurrentObject() {
    try { return !!(window._currentObjKey) || (typeof hasCoreData === 'function' && hasCoreData()); }
    catch (e) { return false; }
  }
  window.dpManualSave = function() { return performSave({ silent: false }); };
  window.dpTabSwitchSave = function() {
    /* v782-always-save: beim Verlassen immer sichern, auch wenn der Dirty-
       Tracker das Feld nicht erfasst hat (Container ohne .sec/.card). */
    if (_hasCurrentObject && _hasCurrentObject()) return performSave({ silent: true });
    if (_isDirty) return performSave({ silent: true });
  };
  window.dpIsDirty = function() { return _isDirty; };
  /* v5770 · ein Save, der NACH der letzten Eingabe begonnen hat, hat sie mitgenommen */
  window.dpMarkClean = function(start) {
    if (!_isDirty || _isSaving) return;
    if (typeof start === 'number' && _dirtySeit > start) return;
    _isDirty = false;
    setSaveStatus('idle', 'Bereit');
  };
  window.setSaveStatus = setSaveStatus;
  // Backwards-compat (Code ruft das evtl noch auf — wird zu no-op)
  window.autoSaveTrigger = function() {};
})();

/**
 * V198 · v1734: Score → menschenlesbares Label für die Pille auf der Objektkarte
 *
 * HIER STANDEN VIER STUFEN: „Sehr gut · Gut · Okay · Schwach", begründet
 * mit „Konsistent mit dealscore2.js calcDealScore2". Die Konsistenz bestand
 * also zu einem anderen Modul — nicht zu der Kette, die CLAUDE.md als die
 * gültige führt:
 *
 *     >= 85  TOP        >= 70  GUT        >= 50  SOLIDE
 *     >= 35  SCHWACH    <  35  KRITISCH
 *
 * Drei Abweichungen, gemessen an frisch angelegten Objekten (Score 41, 56,
 * 62, 64, 68, 79):
 *   · „Okay" statt „SOLIDE"        — kommt in der Doktrin gar nicht vor
 *   · „Sehr gut" statt „TOP"
 *   · KRITISCH fehlte ganz: alles unter 50 hiess „Schwach", auch eine 12
 *
 * > Eine Stufe, die es nicht gibt, kann niemand lesen. Ein Objekt mit Score
 * > 12 und ein Objekt mit Score 49 sahen auf der Karte gleich aus.
 *
 * CLAUDE.md nannte als Quelle `js/dashboard.js:390` — dort stimmt die Kette.
 * Die Objektkarte baut aber `_renderRichCard()` in DIESER Datei, und sie
 * ruft diese Funktion hier (Z. 1243). Die dritte Fundstelle desselben
 * Musters nach `dashboard.js:1283` und dem Marktbericht-ScoringService.
 *
 * Versalien: CLAUDE.md schreibt „Auf der Karte als Versalien-Pille".
 */
function _scoreLabel(s) {
  if (s == null || isNaN(s)) return '–';
  /* v1863 · EINE Kette: score-tiers.js (Sehr gut / Gut / Solide / Schwach / Kritisch) */
  if (window.ScoreTier && typeof ScoreTier.stufe === 'function') return ScoreTier.stufe(s).versal;
  if (s >= 85) return 'SEHR GUT';
  if (s >= 70) return 'GUT';
  if (s >= 50) return 'SOLIDE';
  if (s >= 35) return 'SCHWACH';
  return 'KRITISCH';
}

// V62.2: Auto-saved Indikator im Header zeigen + nach 4s ausblenden
function _showAutoSavedIndicator() {
  var el = document.getElementById('hdr-autosave');
  if (!el) return;
  var textEl = el.querySelector('.hdr-autosave-text');
  if (textEl) textEl.textContent = 'Gespeichert · gerade eben';   /* v2191: war englisch */
  el.style.display = 'inline-flex';
  // Nach 4 Sekunden Text auf "vor X s" updaten + nach 30s ganz ausblenden
  var startTime = Date.now();
  if (window._autoSavedInterval) clearInterval(window._autoSavedInterval);
  window._autoSavedInterval = setInterval(function() {
    var seconds = Math.round((Date.now() - startTime) / 1000);
    if (seconds > 60) {
      el.style.display = 'none';
      clearInterval(window._autoSavedInterval);
      return;
    }
    if (textEl) {
      var t = seconds < 5 ? 'gerade eben' :
              seconds < 60 ? 'vor ' + seconds + ' s' :
              'vor ' + Math.round(seconds/60) + ' min';
      textEl.textContent = 'Gespeichert · ' + t;
    }
  }, 1000);
}
window._showAutoSavedIndicator = _showAutoSavedIndicator;

// ═══════════════════════════════════════════════════════════════
// V63.7: Toggle-Funktionen für Sidebar-Karten Mini-Cards
// ═══════════════════════════════════════════════════════════════

/**
 * Toggle CF Anzeige zwischen Jahr und Monat in den Sidebar-Karten
 */
window._toggleSbcCf = function(card) {
  if (!card) return;
  var mode = card.getAttribute('data-mode') || 'year';
  var newMode = mode === 'year' ? 'month' : 'year';
  card.setAttribute('data-mode', newMode);
  var lbl = card.querySelector('[data-cf-label]');
  var val = card.querySelector('[data-cf-val]');
  if (lbl) lbl.textContent = newMode === 'year' ? 'CF/J' : 'CF/M';
  if (val) val.textContent = newMode === 'year'
    ? card.getAttribute('data-year-val')
    : card.getAttribute('data-month-val');
};

/**
 * Toggle BMR/NMR Anzeige in den Sidebar-Karten
 */
window._toggleSbcBmr = function(card) {
  if (!card) return;
  var mode = card.getAttribute('data-mode') || 'bmr';
  var newMode = mode === 'bmr' ? 'nmr' : 'bmr';
  card.setAttribute('data-mode', newMode);
  var lbl = card.querySelector('[data-bmr-label]');
  var out = card.querySelector('[data-bmr-out]');
  var fill = card.querySelector('[data-bmr-fillel]');
  if (lbl) lbl.textContent = newMode === 'bmr' ? 'BMR' : 'NMR';
  if (out) out.textContent = card.getAttribute('data-' + newMode + '-val');
  if (fill) fill.style.width = card.getAttribute('data-' + newMode + '-fill') + '%';
};

/**
 * V110: Toggle DSCR/LTV Anzeige in den Sidebar-Karten (Marcels Wunsch — Klick auf
 * DSCR-Card wechselt zur LTV-Anzeige). Skala und Farb-Klasse passen sich an.
 */
window._toggleSbcDscr = function(card) {
  if (!card) return;
  var mode = card.getAttribute('data-mode') || 'dscr';
  var newMode = mode === 'dscr' ? 'ltv' : 'dscr';
  card.setAttribute('data-mode', newMode);

  // Farb-Klasse der Card austauschen (sbcm-good/warn/bad/neutral)
  var clsTokens = ['sbcm-good', 'sbcm-warn', 'sbcm-bad', 'sbcm-neutral'];
  clsTokens.forEach(function(c) { card.classList.remove(c); });
  var newCls = card.getAttribute('data-' + newMode + '-cls') || 'neutral';
  card.classList.add('sbcm-' + newCls);

  // Label, Wert, Fill, Marker tauschen
  var lbl = card.querySelector('[data-dscr-label]');
  var out = card.querySelector('[data-dscr-out]');
  var fill = card.querySelector('[data-dscr-fillel]');
  var marker = card.querySelector('[data-dscr-markerel]');
  var alertEl = card.querySelector('[data-dscr-alert]');
  var scaleEl = card.querySelector('[data-dscr-scale]');

  if (lbl) lbl.textContent = newMode === 'dscr' ? 'DSCR' : 'LTV';
  if (out) out.textContent = card.getAttribute('data-' + newMode + '-val');
  var fillPct = card.getAttribute('data-' + newMode + '-fill') || '0';
  if (fill) fill.style.width = fillPct + '%';
  if (marker) marker.style.left = fillPct + '%';

  // Alert-Icon nur bei "bad"
  if (alertEl) {
    alertEl.innerHTML = (newCls === 'bad') ? '<span class="sbcm-alert">⚠</span>' : '';
  }
  // Skala wechseln je nach Modus
  if (scaleEl) {
    scaleEl.innerHTML = newMode === 'dscr'
      ? '<span>0</span><span>1</span><span>1,5</span><span>2+</span>'
      : '<span>0%</span><span>50%</span><span>' + (window.DealPilotSchwellen ? DealPilotSchwellen.fmtPct(DealPilotSchwellen.get().ltvGruen) : '90') + '%</span><span>100%+</span>';   /* v2240: die eingestellte LTV-Grenze */
  }
};

// V63.27: Sortier-Modus für Sidebar-Liste
/* ══ v1982 · VIER SORTIERUNGEN STATT ZWEI ════════════════════════════

   Marcel am 08.10.2026: „wenn man da draufklickt, eine Auswahl kommt,
   dass man dann nach ID sortieren kann, nach Datum, also nach Kaufdatum
   und vielleicht auch nach Lage? Und dass wir dann so Unterkategorien
   machen: A-Lage, B-Lage, C-Lage."

   Die vier Modi und was sie lesen:

     recent   updated_at     (Vorgabe, wie bisher)
     id       seq_no         absteigend, hoechste zuerst
     kaufdat  data->>kaufdat jüngster Kauf zuerst, OHNE Datum nach hinten
     lage     data->>lageklasse  A, B, C, dann ohne - mit Gruppenkoepfen

   > EINE Abweichung von der bisherigen Regel, bewusst: im Modus `lage`
   > steht das aktive Objekt NICHT mehr zwingend oben. Sonst erscheint
   > seine Lageklasse zweimal als Gruppenkopf - einmal fuer die eine
   > Karte oben und einmal fuer den eigentlichen Block. Ein Gruppenkopf,
   > der zweimal dasteht, ist schlimmer als eine Karte, die nicht oben
   > steht.

   Kaufdatum: `kaufdat` kommt als TEXT aus dem JSON (data->>). Ein
   deutsches „14.08.2026" sortiert als Text falsch, deshalb wird es
   normalisiert. `Number(null)` ist 0 und besteht `Number.isFinite` -
   also erst auf Abwesenheit pruefen, dann vergleichen. */
/* v3640 · fuenfter Modus `kunde` (Marcel 17.11.2026: „als Sortierung dann den Kunden zu haben“): uebernommene
   Kundenobjekte des Partners nach Kundennummer, mit Gruppenkopf je Kunde, eigene Objekte dahinter. Im Menue erscheint
   er nur, wenn die Liste ein Kundenobjekt enthaelt (oder er schon gewaehlt ist). Dazu ein Filter „Kunde zeigen“
   (dp_sb_kunde) im selben Menue. Wie bei `lage` steht das aktive Objekt nicht zwingend oben. */
/* v5270f4 · Modus `score` (hoechster zuerst; selbst genutzte Objekte mit dem Haus-Score, vermietete mit dem
   gespeicherten Investor- bzw. DealPilot-Score, ohne Score nach hinten) und Modus `nutzung` (Gruppen Vermietet
   und Selbst genutzt, je Gruppe zuletzt bearbeitet zuerst). `nutzung` erscheint im Menue nur, wenn die Liste ein
   selbst genutztes Objekt enthaelt. Dazu ein Filter Nutzung zeigen (dp_sb_nutzung) im selben Menue. */
var _SB_MODI = ['recent', 'id', 'kaufdat', 'lage', 'score', 'nutzung', 'kunde'];
var _SB_MODI_TEXT = {
  score:   { wort: 'Score',              icon: 'i-gauge' },
  nutzung: { wort: 'Nutzung',            icon: 'i-home' },
  recent:  { wort: 'Zuletzt bearbeitet', icon: 'i-clock' },
  id:      { wort: 'Objekt-ID',          icon: 'i-hash' },
  kaufdat: { wort: 'Kaufdatum',          icon: 'i-calendar' },
  lage:    { wort: 'Lage (A/B/C)',       icon: 'i-pin' },
  kunde:   { wort: 'Kunde',              icon: 'i-user' }
};
var _sbLagePaare = [];

/* v3640 · Kunde eines Listeneintrags: „K-2026-003 · Name“ oder "" (eigenes Objekt) */
function _sbKundeVon(o) {
  if (!o || !o.kunde_client_id) return "";
  return (o.kunde_nr ? o.kunde_nr + ' · ' : '') + (o.kunde_name || 'Kunde');
}
function _sbKundeFilter() {
  try { return localStorage.getItem('dp_sb_kunde') || null; } catch (e) { return null; }
}
function _sbKundeFilterSetzen(id, still) {
  try { if (id) localStorage.setItem('dp_sb_kunde', id); else localStorage.removeItem('dp_sb_kunde'); } catch (e) {}
  if (!still && typeof renderSaved === 'function') renderSaved();
}
window._sbKundeFilterSetzen = _sbKundeFilterSetzen;
function _sbKundeFilterBand(text, n) {
  var e = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  return '<div class="sb-lage-kopf sb-kunde-filter" data-lage="kunde-filter" style="display:flex;align-items:center;gap:6px">' +
    '<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">Nur Kunde ' + e(text) + ' (' + n + ')</span>' +
    '<button type="button" data-sb-kunde-aus="1" title="Filter aufheben" aria-label="Kundenfilter aufheben" style="border:0;background:none;color:inherit;cursor:pointer;font:600 13px/1 Inter,sans-serif;padding:0 2px">×</button></div>';
}
function _sbKundenInListe() {
  var l = (_renderCache && _renderCache.items) || [], seen = {}, out = [];
  l.forEach(function (o) { if (o.kunde_client_id && !seen[o.kunde_client_id]) { seen[o.kunde_client_id] = 1; out.push({ id: o.kunde_client_id, text: _sbKundeVon(o), nr: o.kunde_nr || '' }); } });
  out.sort(function (a, b) { return String(a.nr || a.text).localeCompare(String(b.nr || b.text), 'de', { numeric: true, sensitivity: 'base' }); });
  return out;
}

/* v5270f4 · Nutzung und Score eines Listeneintrags */
function _sbNutzungVon(o) { return o && (o.nutzung === 'eigen' || (o.data && o.data._nutzung === 'eigen')) ? 'eigen' : 'vermietet'; }
function _sbHausScore(o) {
  var v = o ? o.haus_score : null;
  if (v == null || v === '') return null;
  v = Number(v);
  return isFinite(v) && v >= 0 && v <= 100 ? Math.round(v) : null;
}
function _sbScoreKlasse(x) {
  return x == null ? '' : x >= 85 ? 'sbc-score-green-strong' : x >= 70 ? 'sbc-score-green' : x >= 50 ? 'sbc-score-gold' : 'sbc-score-red';
}
function _sbScoreVon(o) {
  if (_sbNutzungVon(o) === 'eigen') return _sbHausScore(o);
  var v = o.ds2_score_persist != null ? o.ds2_score_persist : o.dealpilot_score;
  if (v == null || v === '') return null;
  v = Number(v);
  return isFinite(v) ? v : null;
}
/* v5380p2 · Sortierung Score/Nutzung, Filter Nutzung und Haus-Score auf der Karte gehoeren zur Vorschau-Funktion
   eigennutzer (Marcel 30.11.2026: „als extra deklarieren“). Ohne Freigabe: Menue und Karte wie bisher auf Prod. */
try { if (window.DpVorschau) { DpVorschau.frei('eigennutzer'); DpVorschau.frei('karten_loeschen'); } } catch (e) {}   /* v5380p2 · Stand frueh laden, dp:vorschau zeichnet neu */
function _sbEigFrei() { try { return !!(window.DpVorschau && DpVorschau.istFrei && DpVorschau.istFrei('eigennutzer') === true); } catch (e) { return false; } }
function _sbNutzungFilter() {
  if (!_sbEigFrei()) return null;
  try { var v = localStorage.getItem('dp_sb_nutzung'); return v === 'eigen' || v === 'vermietet' ? v : null; } catch (e) { return null; }
}
function _sbNutzungFilterSetzen(v, still) {
  try { if (v) localStorage.setItem('dp_sb_nutzung', v); else localStorage.removeItem('dp_sb_nutzung'); } catch (e) {}
  if (!still && typeof renderSaved === 'function') renderSaved();
}
window._sbNutzungFilterSetzen = _sbNutzungFilterSetzen;
function _sbNutzungFilterBand(v, n) {
  return '<div class="sb-lage-kopf sb-kunde-filter sb-nutzung-filter" data-lage="nutzung-filter" style="display:flex;align-items:center;gap:6px">' +
    '<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">Nur ' + (v === 'eigen' ? 'selbst genutzte' : 'vermietete') + ' Objekte (' + n + ')</span>' +
    '<button type="button" data-sb-nutzung-aus="1" title="Filter aufheben" aria-label="Nutzungsfilter aufheben" style="border:0;background:none;color:inherit;cursor:pointer;font:600 13px/1 Inter,sans-serif;padding:0 2px">×</button></div>';
}
function _sbEigenInListe() {
  if (!_sbEigFrei()) return false;
  var l = (_renderCache && _renderCache.items) || [];
  return l.some(function (o) { return _sbNutzungVon(o) === 'eigen'; });
}

function _sbSortModus() {
  var m = null;
  try { m = localStorage.getItem('dp_sb_sort'); } catch (e) {}
  if ((m === 'score' || m === 'nutzung') && !_sbEigFrei()) return 'recent';   /* v5380p2 */
  return _SB_MODI.indexOf(m) >= 0 ? m : 'recent';
}

/* Die Lageklasse eines Listeneintrags. Server-Pfad: Spalte `lageklasse`
   (seit v1982 in der Liste-API). Lokaler Pfad: direkt aus dem Datensatz.
   Rueckgabe immer "A", "B", "C" oder "" - nie undefined, damit der
   Gruppenkopf-Vergleich nicht an zwei Sorten Leere scheitert. */
function _sbLageVon(o) {
  if (!o) return "";
  var v = o.lageklasse;
  if (v == null && o.data) v = o.data.lageklasse;
  v = (v == null) ? "" : String(v).trim().toUpperCase();
  return (v === "A" || v === "B" || v === "C") ? v : "";
}

/* Kaufdatum als vergleichbare Zahl. Leer -> null (nicht 0!), damit
   Objekte ohne Kaufdatum hinten landen statt 1970 zu behaupten. */
function _sbKaufdatZahl(o) {
  var v = (o && o.kaufdat != null) ? o.kaufdat : (o && o.data ? o.data.kaufdat : null);
  if (v == null) return null;
  var s = String(v).trim();
  if (!s) return null;
  var m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (m) return Number(m[3]) * 10000 + Number(m[2]) * 100 + Number(m[1]);
  m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return Number(m[1]) * 10000 + Number(m[2]) * 100 + Number(m[3]);
  var t = Date.parse(s);
  return isNaN(t) ? null : t;
}

function _sbVergleich(modus) {
  return function (a, b) {
    /* Aktives Objekt zuerst - ausser im Lage- und Kunden-Modus, siehe Kommentar oben */
    if (modus !== 'lage' && modus !== 'kunde' && modus !== 'nutzung') {
      if (a.id === _currentObjKey && b.id !== _currentObjKey) return -1;
      if (b.id === _currentObjKey && a.id !== _currentObjKey) return 1;
    }
    if (modus === 'id') {
      /* ── v1982b · ZAHLENBEWUSST, NICHT TEXTWEISE ────────────────────

         Am Bildschirm gemessen: `2026-999` stand VOR `2026-1082`, weil
         "9" groesser ist als "1". Der Vergleich war seit V63.27 ein
         reiner Textvergleich und jahrelang richtig - solange keine
         Objektnummer vierstellig wurde. Auf Staging sind 16 von 20
         Nummern ueber 1000, und die hoechste stand an Platz zwei.

         `numeric: true` vergleicht Ziffernblöcke als Zahlen und den
         Rest als Text. Das Jahr vor dem Bindestrich zaehlt dabei mit:
         `2025-1100` landet hinter allen 2026ern. Eine leere
         Objektnummer faellt nach hinten statt nach vorn. */
      var sa = (a.seq_no || ''), sb = (b.seq_no || '');
      if (sa === sb) return 0;
      return String(sb).localeCompare(String(sa), 'de', { numeric: true, sensitivity: 'base' });
    }
    if (modus === 'kaufdat') {
      var ka = _sbKaufdatZahl(a), kb = _sbKaufdatZahl(b);
      if (ka == null && kb == null) return 0;
      if (ka == null) return 1;
      if (kb == null) return -1;
      return kb - ka;
    }
    if (modus === 'score') {   /* v5270f4 · hoechster Score zuerst, ohne Score nach hinten */
      var sca = _sbScoreVon(a), scb = _sbScoreVon(b);
      if (sca == null && scb == null) return new Date(b.updated_at || b._at || 0) - new Date(a.updated_at || a._at || 0);
      if (sca == null) return 1;
      if (scb == null) return -1;
      if (scb !== sca) return scb - sca;
      return new Date(b.updated_at || b._at || 0) - new Date(a.updated_at || a._at || 0);
    }
    if (modus === 'nutzung') {   /* v5270f4 · erst vermietet, dann selbst genutzt */
      var nua = _sbNutzungVon(a), nub = _sbNutzungVon(b);
      if (nua !== nub) return nua === 'vermietet' ? -1 : 1;
      return new Date(b.updated_at || b._at || 0) - new Date(a.updated_at || a._at || 0);
    }
    if (modus === 'kunde') {
      /* v3640 · Kundenobjekte nach Kundennummer (zahlenbewusst), eigene Objekte dahinter; je Kunde zuletzt bearbeitet zuerst */
      var kaa = _sbKundeVon(a), kbb = _sbKundeVon(b);
      if (kaa && !kbb) return -1;
      if (!kaa && kbb) return 1;
      if (kaa !== kbb) return kaa.localeCompare(kbb, 'de', { numeric: true, sensitivity: 'base' });
      return new Date(b.updated_at || b._at || 0) - new Date(a.updated_at || a._at || 0);
    }
    if (modus === 'lage') {
      var ra = { A: 0, B: 1, C: 2 }, la = _sbLageVon(a), lb = _sbLageVon(b);
      var pa = (la in ra) ? ra[la] : 3, pb = (lb in ra) ? ra[lb] : 3;
      if (pa !== pb) return pa - pb;
      /* innerhalb einer Lageklasse: zuletzt bearbeitet zuerst */
      return new Date(b.updated_at || b._at || 0) - new Date(a.updated_at || a._at || 0);
    }
    return new Date(b.updated_at || b._at || 0) - new Date(a.updated_at || a._at || 0);
  };
}

/* ── Die Gruppenkoepfe ─────────────────────────────────────────────────
   Sie werden NACH dem Rendern eingesetzt, nicht im Karten-Template:
   die Karte baut `_renderRichCard()`, und die an zwei Stellen zu
   erweitern hiesse, denselben Eingriff doppelt zu fuehren. */
function _sbLageKoepfeEinsetzen(list) {
  var _modus = _sbSortModus();
  if (_modus !== 'lage' && _modus !== 'kunde' && _modus !== 'nutzung') return 0;
  if (!list || !_sbLagePaare.length) return 0;
  var map = {};
  _sbLagePaare.forEach(function (p) { map[p.key] = p.klasse; });
  var karten = list.querySelectorAll('.sb-card');
  var letzte = null, gesetzt = 0;
  for (var i = 0; i < karten.length; i++) {
    var k = map[karten[i].getAttribute('data-key')];
    if (k == null) k = "";
    if (letzte !== null && k === letzte) continue;
    letzte = k;
    var h = document.createElement('div');
    if (_modus === 'nutzung') {   /* v5270f4 */
      h.className = 'sb-lage-kopf sb-nutzung-kopf';
      h.setAttribute('data-nutzung', k || 'vermietet');
      h.textContent = k === 'eigen' ? 'Selbst genutzt' : 'Vermietet';
      karten[i].parentNode.insertBefore(h, karten[i]);
      gesetzt++;
      continue;
    }
    if (_modus === 'kunde') {   /* v3640 */
      h.className = 'sb-lage-kopf sb-kunde-kopf' + (k ? '' : ' sb-lage-kopf-ohne');
      h.setAttribute('data-kunde', k || 'ohne');
      h.textContent = k ? ('Kunde ' + k) : 'Eigene Objekte';
      karten[i].parentNode.insertBefore(h, karten[i]);
      gesetzt++;
      continue;
    }
    h.className = 'sb-lage-kopf' + (k ? ' sb-lage-kopf-' + k.toLowerCase() : ' sb-lage-kopf-ohne');
    h.setAttribute('data-lage', k || 'ohne');
    h.textContent = k ? (k + '-Lage') : 'ohne Lageklasse';
    karten[i].parentNode.insertBefore(h, karten[i]);
    gesetzt++;
  }
  return gesetzt;
}
window._sbLageKoepfeEinsetzen = _sbLageKoepfeEinsetzen;

/* ── Das Menue am body ─────────────────────────────────────────────── */
function _sbMenueZu() {
  var m = document.getElementById('sb-sort-menu');
  if (m) m.remove();
  var t = document.getElementById('sb-sort-trigger');
  if (t) t.setAttribute('aria-expanded', 'false');
}
window._sbMenueZu = _sbMenueZu;

function toggleSidebarSortMenu(ev) {
  if (ev) { ev.preventDefault(); ev.stopPropagation(); }
  if (document.getElementById('sb-sort-menu')) { _sbMenueZu(); return; }
  var t = document.getElementById('sb-sort-trigger');
  if (!t) return;
  var aktiv = _sbSortModus();
  var r = t.getBoundingClientRect();
  var m = document.createElement('div');
  m.id = 'sb-sort-menu';
  m.className = 'sb-sort-menu';
  m.setAttribute('role', 'menu');
  var html = '<div class="sb-sort-menu-kopf">Sortieren nach</div>';
  var _kunden = _sbKundenInListe();   /* v3640 */
  var _eigenDa = _sbEigenInListe();   /* v5270f4 */
  _SB_MODI.forEach(function (k) {
    if (k === 'kunde' && !_kunden.length && aktiv !== 'kunde') return;
    if (k === 'nutzung' && !_eigenDa && aktiv !== 'nutzung') return;   /* v5270f4 */
    if ((k === 'score' || k === 'nutzung') && !_sbEigFrei()) return;   /* v5380p2 */
    var d = _SB_MODI_TEXT[k];
    html += '<button type="button" class="sb-sort-opt' + (k === aktiv ? ' aktiv' : '')
      + '" data-sort="' + k + '" role="menuitem">'
      + '<svg width="13" height="13" aria-hidden="true"><use href="#' + d.icon + '"/></svg>'
      + '<span>' + d.wort + '</span>'
      + (k === aktiv ? '<svg class="sb-sort-haken" width="13" height="13"><use href="#i-check"/></svg>' : '')
      + '</button>';
  });
  /* v5270f4 · Filter nach Nutzung, nur wenn die Liste ein selbst genutztes Objekt enthaelt */
  if (_eigenDa || _sbNutzungFilter()) {
    var _nfa = _sbNutzungFilter();
    html += '<div class="sb-sort-menu-kopf">Nutzung zeigen</div>';
    [{ id: '', text: 'Alle Objekte' }, { id: 'vermietet', text: 'Vermietet' }, { id: 'eigen', text: 'Selbst genutzt' }].forEach(function (x) {
      var an = (x.id || null) === (_nfa || null);
      html += '<button type="button" class="sb-sort-opt' + (an ? ' aktiv' : '') + '" data-nutzung="' + x.id + '" role="menuitem">'
        + '<svg width="13" height="13" aria-hidden="true"><use href="#i-home"/></svg>'
        + '<span>' + x.text + '</span>'
        + (an ? '<svg class="sb-sort-haken" width="13" height="13"><use href="#i-check"/></svg>' : '')
        + '</button>';
    });
  }
  /* v3640 · Filter nach Kunde */
  if (_kunden.length) {
    var _kfa = _sbKundeFilter();
    var _e3640 = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    html += '<div class="sb-sort-menu-kopf">Kunde zeigen</div>';
    [{ id: '', text: 'Alle Objekte' }].concat(_kunden).forEach(function (x) {
      var an = (x.id || null) === (_kfa || null);
      html += '<button type="button" class="sb-sort-opt' + (an ? ' aktiv' : '') + '" data-kunde="' + _e3640(x.id) + '" role="menuitem">'
        + '<svg width="13" height="13" aria-hidden="true"><use href="#i-user"/></svg>'
        + '<span>' + _e3640(x.text) + '</span>'
        + (an ? '<svg class="sb-sort-haken" width="13" height="13"><use href="#i-check"/></svg>' : '')
        + '</button>';
    });
  }
  m.innerHTML = html;
  document.body.appendChild(m);
  /* Lage erst NACH dem Anhaengen rechnen - vorher hat das Menue keine
     Groesse, und eine Breite von 0 kappt man nirgends richtig. */
  var mb = m.getBoundingClientRect();
  var links = Math.min(r.left, window.innerWidth - mb.width - 8);
  var oben = r.bottom + 6;
  if (oben + mb.height > window.innerHeight - 8) oben = Math.max(8, r.top - mb.height - 6);
  m.style.left = Math.max(8, links) + 'px';
  m.style.top = oben + 'px';
  t.setAttribute('aria-expanded', 'true');
  m.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('.sb-sort-opt') : null;
    if (!b) return;
    e.stopPropagation();
    if (b.hasAttribute('data-kunde')) { _sbMenueZu(); _sbKundeFilterSetzen(b.getAttribute('data-kunde') || null); return; }   /* v3640 */
    if (b.hasAttribute('data-nutzung')) { _sbMenueZu(); _sbNutzungFilterSetzen(b.getAttribute('data-nutzung') || null); return; }   /* v5270f4 */
    setSidebarSort(b.getAttribute('data-sort'));
    _sbMenueZu();
  });
}
window.toggleSidebarSortMenu = toggleSidebarSortMenu;

document.addEventListener('click', function (e) {
  if (!document.getElementById('sb-sort-menu')) return;
  if (e.target.closest && (e.target.closest('#sb-sort-menu') || e.target.closest('#sb-sort-trigger'))) return;
  _sbMenueZu();
}, true);
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape') _sbMenueZu();
});

/* Der Ausloeser zeigt, WONACH gerade sortiert wird - sonst ist das Menue
   eine Entscheidung, die man nach dem Schliessen nicht mehr sieht. */
function _sbAusloeserNachziehen() {
  var t = document.getElementById('sb-sort-trigger');
  if (!t) return;
  var m = _sbSortModus(), d = _SB_MODI_TEXT[m];
  if (!d) return;
  t.setAttribute('data-sort', m);
  t.setAttribute('title', 'Sortierung: ' + d.wort);
  var u = t.querySelector('use');
  if (u) u.setAttribute('href', '#' + d.icon);
  t.classList.add('active');
}
window._sbAusloeserNachziehen = _sbAusloeserNachziehen;

function setSidebarSort(mode) {
  /* v1982: vier Modi statt zwei. Ein unbekannter Modus wird abgewiesen,
     nicht stillschweigend zu `recent` - sonst sieht ein Tippfehler im
     Aufruf wie eine funktionierende Vorgabe aus. */
  if (_SB_MODI.indexOf(mode) < 0) return;
  try { localStorage.setItem('dp_sb_sort', mode); } catch(e) {}
  _sbAusloeserNachziehen();
  if (typeof renderSaved === 'function') renderSaved();
}
window.setSidebarSort = setSidebarSort;

// V63.27: Beim Laden den gespeicherten Sort-Modus visuell aktivieren
(function _initSidebarSort() {
  document.addEventListener('DOMContentLoaded', function() {
    /* v1982: der Ausloeser traegt jetzt das Symbol des aktiven Modus */
    setTimeout(_sbAusloeserNachziehen, 200);
  });
})();


// ═══════════════════════════════════════════════════════════════════
// V251-05: Encrypted Export Helper
// ═══════════════════════════════════════════════════════════════════
async function _encryptForExport(payload) {
  // Ruft Backend-Endpoint, gibt verschluesselten Blob zurueck.
  const token = localStorage.getItem('ji_token');
  if (!token) {
    console.warn('[V251-05] Kein Token — Export bleibt unverschlüsselt');
    return null;
  }
  try {
    const resp = await fetch('/api/v1/export/encrypt', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + token,
      },
      body: JSON.stringify({ payload: payload }),
    });
    if (!resp.ok) {
      console.warn('[V251-05] Encrypt-API Status', resp.status);
      return null;
    }
    return await resp.json();
  } catch (e) {
    console.warn('[V251-05] Encrypt-Call fehlgeschlagen:', e.message);
    return null;
  }
}

// Wrapper: nimmt ein Original-JSON-Payload, gibt entweder verschluesselt
// (wenn Backend erreichbar) oder Plain zurueck. Plus aussagekraeftiger
// Default-Filename.
async function exportWithEncryption(payload, baseFilename) {
  const encrypted = await _encryptForExport(payload);
  const finalPayload = encrypted || payload;
  const ts = new Date().toISOString().replace(/[:T.]/g, '-').slice(0, 17);
  const ext = encrypted ? '.dpkt' : '.json';
  const filename = (baseFilename || 'DealPilot_Objekte') + '_' + ts + ext;

  const blob = new Blob(
    [JSON.stringify(finalPayload, null, 2)],
    { type: encrypted ? 'application/octet-stream' : 'application/json' }
  );
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();

  if (encrypted) {
    if (typeof toast === 'function') toast('✓ Verschluesselter Export: ' + filename);
  } else {
    if (typeof toast === 'function') toast('⚠ Klartext-Export (Server nicht erreichbar): ' + filename);
  }
}
window.exportWithEncryption = exportWithEncryption;

/* v403-ds2-gate: einheitliches "DS2 verfuegbar?"-Kriterium (identisch zum Header renderDealScore2). */
function _dpDs2Available() {
  try {
    if (!window.DealScore2 || typeof window._buildDeal2FromState !== 'function') return false;
    var _kpEl = document.getElementById('kp'), _nkmEl = document.getElementById('nkm');
    var _kp = _kpEl ? ((typeof parseDe === 'function') ? parseDe(_kpEl.value) : parseFloat(_kpEl.value)) : 0;
    var _nkm = _nkmEl ? ((typeof parseDe === 'function') ? parseDe(_nkmEl.value) : parseFloat(_nkmEl.value)) : 0;
    if (!_kp || !_nkm) return false;
    var MIN = 0.70;
    try {
      var us = JSON.parse(localStorage.getItem('dp_user_settings') || '{}');
      if (typeof us.completeness_threshold === 'number' && us.completeness_threshold >= 0.5 && us.completeness_threshold <= 1) MIN = us.completeness_threshold;
    } catch (e) {}
    var deal = window._buildDeal2FromState();
    var pct = 0;
    if (typeof window.DealScore2.getKpiCompleteness === 'function') {
      var r = window.DealScore2.getKpiCompleteness(deal);
      pct = (r && r.percent != null) ? r.percent / 100 : 0;
    } else {
      var res = window.DealScore2.compute(deal);
      pct = (res && res.dataCompleteness != null) ? res.dataCompleteness : 0;
    }
    return pct >= MIN;
  } catch (e) { return false; }
}
window._dpDs2Available = _dpDs2Available;

/* v816 dpuew-ctx: Rechtsklick auf Sidebar-Card -> Ueberfuehrungs-Wizard */
document.addEventListener('contextmenu', function(e){
  try {
    var card = e.target && e.target.closest ? e.target.closest('.sb-card') : null;
    if (!card) return;
    var key = card.getAttribute('data-key'); if (!key) return;
    if (!window.DealPilotUeberfuehrung) return;
    /* v3270 · die Überführung gibt es nur bei Detailgrad Experte - sonst bleibt das Browsermenü */
    if (window.DealPilotMandanten && DealPilotMandanten.gesellschaftenSichtbar && !DealPilotMandanten.gesellschaftenSichtbar()) return;
    e.preventDefault();
    var _doOpen = function(){ if (window.DealPilotUeberfuehrung) DealPilotUeberfuehrung.open(); };
    if (typeof loadSaved === 'function') { Promise.resolve(loadSaved(key)).then(function(){ setTimeout(_doOpen, 150); }); }
    else { _doOpen(); }
  } catch(_e){}
}, false);

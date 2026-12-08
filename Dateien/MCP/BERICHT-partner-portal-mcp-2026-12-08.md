# Partner-Portal im Connector (v6560), Bestand und Abgleich

Stand 08.12.2026. Auftrag Marcel: „das Partner Portal sollte auch im mcp abgebildet werden“.
Vorher (v6520, 07.12.) lag im Connector nur das Partner-COCKPIT: `partner_cockpit`, `partner_kunde`, `partner_anmerkung_schreiben`,
`partner_rueckmeldung_senden`, `partner_objekt_uebergeben` (`backend/src/services/mcp/partner.js`).
Neu mit v6560: `backend/src/services/mcp/partnerPortal.js` mit 13 Werkzeugen (5 lesen, 8 schreiben), dieselbe Ansicht
`ui://dealpilot/partner-v6560.html` (`services/mcp/ui/partner.html`), nur für Konten mit Partner-Paket oder Berater im Team.

Gemessen, nicht angenommen: Funktionen aus `frontend/js/partner-kunden.js` (das Cockpit mit Reitern, heute der Weg in das Portal,
`reseller-portal.js` Z. 217 leitet `openResellerPortal()` dorthin um), `frontend/js/reseller-portal.js` (Fenster mit Übersicht,
Mandanten, Freigaben, Übergeben, Branding, Abrechnung, Z. 199 ff.), `frontend/js/partner-plan-kauf.js` und
`frontend/js/darstellung-reseller.js`; Routen aus `backend/src/routes/partnerKunden.js` (`/api/v1/partner/...`),
`routes/resellerPortal.js` (`/api/v1/reseller/...`), `routes/resellerInvite.js`.

Legende Connector: **ja** = konnte er schon (v6520), **neu** = ab v6560, **Stand** = nur lesend mit Link in die App,
**nein** = bewusst nicht (Grund in der letzten Spalte).

## 1 Übersicht

| Funktion | Frontend | Backend | Connector |
|---|---|---|---|
| Kacheln Plätze, Kunden, neue Stände, Antworten, Aufgaben, Meldungen | partner-kunden.js:552 `uebersichtZeichnen` | GET /partner/cockpit | ja (`partner_cockpit`) |
| Was ansteht | partner-kunden.js:552 | GET /partner/cockpit | ja, ab v6560 mit Sprung in `partner_einladungen` und `partner_plaetze` |
| Lizenz-Pool (alte Übersicht) | reseller-portal.js:263 `loadOverview` | GET /reseller/pool | neu (`partner_plaetze`) |

## 2 Kunden und Plätze

| Funktion | Frontend | Backend | Connector |
|---|---|---|---|
| Kundenliste mit Zugang, Platz, Freigabe, Stufe, Betreuer | partner-kunden.js:872 `kundenZeichnen` | GET /partner/cockpit | ja (`partner_cockpit`, `partner_kunde`) |
| Wer wartet auf einen Platz, wer hat einen | partner-kunden.js:872 | GET /partner/cockpit | neu (`partner_plaetze`) |
| Platz geben | partner-kunden.js:940 `[data-platz]` | POST /partner/kunden/:id/platz | neu (`partner_platz_zuweisen`, nur freie Plätze, kauft nie) |
| Platz entziehen (Name eintippen, Frist) | partner-kunden.js:1496 `entzugDialog` | POST /partner/kunden/:id/entzug | nein: Vertragsfolge für den Kunden (Frist, Planwechsel) |
| Kunde trennen | partner-kunden.js:941 `[data-trenn]` | POST /partner/kunden/:id/trennen | nein: Vertrag |
| Kunde entfernen (Name eintippen) | partner-kunden.js:1116 `entfernenDialog` | POST /partner/kunden/:id/entfernen | nein: löscht Daten |
| Kunde einstellen: Stufe, Rechte, Kontingent, Marke, Netzwerk, Notiz, Kundennummer, Mail-Schalter | partner-kunden.js:1460 `kundeDialog`, 1262 `nrFeld`, 1267 `mailSchalter` | PUT /partner/kunden/:id | nein: Rechte und Kontingent sind Vertrags- und Kostenfragen. Lesen: Stufe und Freigabe in `partner_kunde` |
| Kunde an anderen Berater geben | partner-kunden.js:904 `betreuerWahl` | PUT /partner/kunden/:id `berater_id` | nein: Teamentscheidung, selten |
| Freigabe des Kunden lesen | partner-kunden.js:1344 `freigabeReiter` | GET /partner/kunden/:id/freigabe | ja (`partner_kunde`) |
| Steuerprofil des Kunden lesen | partner-kunden.js:1386 `steuerReiter` | GET /partner/kunden/:id/steuerprofil | nein: Steuerdaten des Kunden (zvE usw.) gehen nicht an den Chat |
| Eigene Objekte einem Kunden zuordnen | partner-kunden.js:1177 `objekteZuordnenDialog` | PUT /partner/objekte/:id/kunde | Stand (Zahl in `partner_kunde`), nein beim Ändern: selten, App |
| Anfrage zurückziehen | partner-kunden.js:938 `[data-zz]` | POST /partner/anfragen/:id/zurueckziehen | neu (`partner_einladung_widerrufen`) |

## 3 Einladen

| Funktion | Frontend | Backend | Connector |
|---|---|---|---|
| Per E-Mail einladen (Name, E-Mail, mit oder ohne Platz, Vorschlag, Objekte vormerken) | partner-kunden.js:577 `einladenZeichnen`, 1237 `einladenSenden` | POST /partner/einladen | neu (`partner_kunde_einladen`: Name, E-Mail, Platz ja/nein. Vorschlag der Freigabe und vorgemerkte Objekte nur in der App) |
| Offene Einladungen und Anfragen sehen | partner-kunden.js:872 (Kunden & Plätze) | GET /partner/cockpit (`anfragen`, `einladungen`) | neu (`partner_einladungen`, Adressen maskiert) |
| Einladung zurückziehen | reseller-portal.js:399 `revokeInvite` | POST /reseller/invites/:id/revoke (nur Inhaber) | neu (`partner_einladung_widerrufen`, Berater wie in der App nur Anfragen) |
| Verbindungscode des Kunden eingeben | partner-kunden.js:1245 `codeSenden` | POST /partner/code | nein: der Code kommt vom Kunden, gehört nicht in einen Chatverlauf (5 Fehlversuche je Stunde) |
| Alter Mandanten-Weg (Einladung ohne Kundenwahl) | reseller-portal.js:390 `submitInvite` | POST /reseller/clients | nein: abgelöst durch /partner/einladen |

## 4 Freigegeben (Kundenstände)

| Funktion | Frontend | Backend | Connector |
|---|---|---|---|
| Kundenstände je Kunde mit Kennzahlen | partner-kunden.js:1507 `staendeZeichnen` | GET /partner/kundenstaende | ja (`partner_kunde`) |
| Als geöffnet markieren | partner-kunden.js:1544 | POST /partner/kundenstaende/:id/geoeffnet | nein: geschieht in der App beim Öffnen |
| Kundenstand übernehmen (weiterführen oder eigener Bestand) | partner-kunden.js:1582 `uebernehmenDialog` | POST /partner/kundenstaende/:id/uebernehmen | nein: legt Objekte und Steuerprofil an, Entscheidung mit Folgen |
| Anmerkung schreiben, Rückmeldung senden | partner-kunden.js (Stand-Ansicht) | POST /partner/kundenstaende/:id/anmerkungen, /zurueck | ja |
| Anmerkung ändern oder löschen | partner-kunden.js | PUT/DELETE /partner/anmerkungen/:id | nein: selten, App |
| Alte Freigaben (bestätigen, zurückgeben, Objekt ansehen, PDF) | reseller-portal.js:414 `loadFreigaben`, 444, 655, 713 | GET/POST /reseller/shares… | nein: alter Weg vor dem Cockpit |

## 5 Übergeben

| Funktion | Frontend | Backend | Connector |
|---|---|---|---|
| Eigenes Objekt an Kunden übergeben | partner-kunden.js:763 `uebergebenZeichnen` → reseller-portal.js:471, 570 | POST /reseller/uebergaben | ja (`partner_objekt_uebergeben`) |
| Vorprüfung (bestehender Kunde, freier Platz) | reseller-portal.js:552 | GET /reseller/uebergaben/vorpruefung | ja (in der Rückfrage) |
| Laufende Übergaben sehen | reseller-portal.js:471 | GET /reseller/uebergaben | ja (`partner_cockpit`) |
| Übergabe widerrufen | reseller-portal.js:590 `uebWiderrufen` | POST /reseller/uebergaben/:id/widerrufen | neu (`partner_uebergabe_widerrufen`, Knopf in der Cockpit-Ansicht) |

## 6 Aufgaben

| Funktion | Frontend | Backend | Connector |
|---|---|---|---|
| Aufgabenliste mit Stand je Kunde | partner-kunden.js:1622 `aufgabenZeichnen` | GET /partner/aufgaben | neu (`partner_aufgaben`), je Kunde schon in `partner_kunde` |
| Aufgabe stellen (frei, Steuerjahr, Bestand senden, Fälligkeit, Kunden) | partner-kunden.js:1654 `aufgabeDialog` | POST /partner/aufgaben | neu (`partner_aufgabe_anlegen`) |
| Erinnern | partner-kunden.js:1643 `[data-er]` | POST /partner/aufgaben/:id/erinnern | neu (`partner_aufgabe_erinnern`) |
| Abschließen | partner-kunden.js:1644 `[data-ab]` | POST /partner/aufgaben/:id/abschliessen | neu (`partner_aufgabe_abschliessen`) |
| Löschen (nur abgeschlossene) | partner-kunden.js:1649 | DELETE /partner/aufgaben/:id | nein: Löschen bleibt in der App |

## 7 Meldungen

| Funktion | Frontend | Backend | Connector |
|---|---|---|---|
| Meldungen lesen (Filter, Seiten) | partner-kunden.js:1675 `meldungenZeichnen` | GET /partner/meldungen | neu (`partner_meldungen`, neueste 30, nur ungelesene wählbar) |
| Alle als gelesen | partner-kunden.js:1704 | POST /partner/meldungen/gelesen | neu (`partner_meldungen_gelesen`, an die gezeigte Zahl gebunden) |
| Meldung bzw. gelesene löschen | partner-kunden.js:1698, 1702 | DELETE /partner/meldungen/:id, POST …/gelesene-loeschen | nein: Löschen bleibt in der App |

## 8 Verwaltung: Marke, Logo, Farben, Dokumente

| Funktion | Frontend | Backend | Connector |
|---|---|---|---|
| Whitelabel an/aus, Name | reseller-portal.js:949 `loadBranding` (in partner-kunden.js:617 `verwaltungZeichnen` eingehängt) | GET/PUT /reseller/branding | Stand (`partner_marke`), Ändern nein: Optik der Marke vor Kunden, mit Vorschau in der App |
| Logo hell/dunkel, Darstellung, Größe, Ausrichtung | reseller-portal.js:1040–1067 | PUT /reseller/branding, /branding-logo-varianten | Stand (hinterlegt ja/nein, Darstellung, Größe). Logo-Bytes gehen nicht an den Chat |
| Farben (Akzent hell/dunkel, Grund, Mailfarbe) | reseller-portal.js:927 ff. | PUT /reseller/branding, /branding-contact | Stand (Farbfelder in der Ansicht) |
| Dokumente hell/dunkel, Logogröße im PDF | reseller-portal.js:1102–1110 | PUT /reseller/branding-contact | Stand |
| Kontakt (Firma, Untertitel, Anschrift, Telefon, E-Mail, Website) | reseller-portal.js:1114–1125 | PUT /reseller/branding-contact | Stand |
| Darstellung für Mandanten (Panel) | darstellung-reseller.js | PUT /reseller/branding-contact `brand_display` | nein: Optik |
| Löschfristen | partner-kunden.js:610 `fristenHtml` | GET /partner/loeschfristen | nein: statischer Text, steht in der App und im AVV |

## 9 Verwaltung: Plätze, Abo, Team

| Funktion | Frontend | Backend | Connector |
|---|---|---|---|
| Kundenplätze gekauft, belegt, reserviert, frei | partner-kunden.js:775 `plaetzeZeichnen` | GET /reseller/pool | neu (`partner_plaetze`) |
| Abo-Stand (Abrechnung, läuft bis) | partner-kunden.js:847 `aboZeichnen` | GET /reseller/abo (liest Stripe) | Stand aus der Datenbank (`licenses.billing_cycle`, `current_period_end`), ohne Stripe-Abruf, ohne Beträge |
| Plätze nachkaufen, reduzieren | partner-kunden.js:781 `plaetzeImAbo`, 818 `plaetzeKaufen` | POST /reseller/plaetze, /seats/checkout | nein: Geld und Stripe (Marcel) |
| Partner-Plan kaufen oder kündigen | partner-plan-kauf.js | /subscription/partner/… | nein: Geld und Stripe |
| Team: Mitglieder, Kunden je Berater, Teamplätze | partner-kunden.js:990 `teamKarte` | GET /partner/team | neu (`partner_plaetze`, Mitglieder als Inhaber, Berater 1 …) |
| Teammitglied einladen, Einladung zurückziehen, entfernen | partner-kunden.js:1036, 1015 | POST /partner/team/einladen …, DELETE /partner/team/:id | nein: belegt bezahlte Teamplätze |
| Teamplätze kaufen | partner-kunden.js:1064 `teamPlaetzeDialog` | GET /partner/team/preis, POST /partner/team/plaetze | nein: Geld und Stripe |
| Abrechnung (alte Seite) | reseller-portal.js:261 | – | nein |

## Was der Connector jetzt kann (v6560)

Lesen: `partner_einladungen`, `partner_plaetze`, `partner_marke`, `partner_aufgaben`, `partner_meldungen` (alle mit Ansicht),
dazu wie bisher `partner_cockpit`, `partner_kunde`. In der Cockpit-Ansicht führt eine Leiste in die fünf Portal-Ansichten.

Schreiben, immer erst Rückfrage und erst nach dem Ja mit Einmal-Token (`bestaetigung.js`, VORSCHAU `fn`):
`partner_kunde_einladen`, `partner_einladung_widerrufen`, `partner_platz_zuweisen`, `partner_aufgabe_anlegen`,
`partner_aufgabe_erinnern`, `partner_aufgabe_abschliessen`, `partner_uebergabe_widerrufen`, `partner_meldungen_gelesen`.
Jede Aktion ruft den Service der App (`partnerKunden.einladen`, `resellerService.revokeInvite`, `partnerKunden.anfrageZurueckziehen`,
`partnerKunden.kundeEinstellen` + `resellerService.assignSeat`, `partnerKunden.aufgabeAnlegen/-Erinnern/-Abschliessen`,
`objektUebergabe.widerrufen`, `partnerKunden.meldungenGelesen`), nichts ist doppelt gerechnet.

## Regeln

- **Rechte** wie im Cockpit: Plan-Merkmal `reseller` oder Berater im Team (tools/list filtert, mcpRpc weist ab, jedes Werkzeug prüft selbst).
  Berater: Einladungen an neue Adressen zieht nur der Inhaber zurück (wie `NUR_INHABER` in routes/resellerPortal.js), Platz und Aufgaben
  nur für eigene Kunden (`darf` aus dem Cockpit, `partnerTeam.darfKunde`).
- **Datenschutz:** Kunden „Kunde n“, Teammitglieder „Inhaber“ bzw. „Berater n“, eingeladene Adressen maskiert (`n…@p….test`, ohne Sternchen,
  weil das Tor `*` aus der Rückfrage entfernt). Freitexte durch den Namensersatz von partner.js. Meldungen tragen den Kunden im Feld
  `kunde_bezeichnung`, nicht `kunde` (das hält mcpSchwaerzen für ein Personenfeld und machte aus „ehemaliger Kunde“ einen Platzhalter „[Name 1]“, gemessen im Prüfer).
- **Testadressen:** Einladen an `.test`, `.invalid`, `example.*` ruft `partnerKunden.einladen` OHNE basis, dann baut der Service keine Mail.
  Dazu filtert `mailerService` Testadressen ohnehin.
- **Geld:** kein Werkzeug kauft, ändert oder kündigt Plätze, Teamplätze oder Abos. Ohne freien Platz sagt `partner_platz_zuweisen` das und gibt den
  Link in die Verwaltung. `partner_plaetze` zeigt keine Preise.

## Prüfer

`tools/mcp-partner-portal-pruefen.mjs` (A Einbau, B Rechte, C Lesen über mcpRpc, D Bestätigungstor, E Kundentext, G Gegenproben,
I Ansicht headless hell/dunkel 720/390 mit Knöpfen), `tools/mcp-partner-portal-pruefen.live.cjs` (Staging im Container, Partner-Testkonto).
Bilder: `Dateien/MCP/ansichten-partner-portal/`.

## Offen für Marcel

- Logo als Bild in der Ansicht `partner_marke`: heute nur „Logo hinterlegt“. Das Bild mitzuschicken hieße Bilddaten an den Chat (Kontext, Kosten).
  Möglich wäre ein Bildlink auf `/api/v1/public/partner-logo`, dann muss die Ansicht diese Adresse laden dürfen (CSP `resourceDomains`).
- Platz entziehen, Kunde trennen oder entfernen, Stufe und Rechte, Marke ändern, Team einladen: auf Wunsch einzeln, jeweils mit Rückfrage.

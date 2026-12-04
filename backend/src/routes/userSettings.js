'use strict';
/* ══════════════════════════════════════════════════════════════════════
   v1375 (A5) · Einstellungen, die den Gerätewechsel überleben

   Erster Nutzer: der Datenraum. Seine Ordner-Links lagen ausschließlich
   im `localStorage` — wer den Browser wechselt, hat sie verloren, und aus
   genau diesem Bereich gehen Bank-Anfragen raus.

   ────────────────────────────────────────────────────────────────────
   DIE REGEL FÜR DEN CLIENT: SERVER GEWINNT, ABER NIE GEGEN LEERE

   Der Client schreibt nach jeder Änderung hierher und liest beim Start.
   Kommt vom Server nichts — weil das Konto neu ist oder die Verbindung
   fehlt —, bleibt der lokale Stand stehen. Ein leerer Server darf
   niemals einen gefüllten Browser überschreiben; das wäre Datenverlust
   durch Synchronisierung, und den merkt man erst, wenn es zu spät ist.
   ══════════════════════════════════════════════════════════════════════ */
const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const { query } = require('../db/pool');

/* Erlaubte Schlüssel. Eine feste Liste, damit die Tabelle nicht mit der
   Zeit zum Abstellraum wird.

   v1956 · `lage_profil` kommt dazu — Marcels Entscheidung vom 07.10.2026
   („ja auf den Server damit"). Es trägt die Zielrenditen je Lageklasse
   A/B/C und optional abweichende Standardwerte je Klasse.

   > WARUM ES HIERHER GEHÖRT UND NICHT IN DEN localStorage: an dieser
   > Zahl hängt eine RECHNUNG — der Quick-Check leitet daraus ab, um
   > wie viel der Kaufpreis sinken müsste. Ein Profil, das nur auf einem
   > Gerät liegt, lässt denselben Kunden auf dem Handy ein anderes
   > Ergebnis sehen als am Schreibtisch, ohne dass er den Unterschied
   > erklären könnte. Beim Datenraum ging es um verlorene Links; hier
   > geht es um zwei verschiedene Wahrheiten.

   Das Investmentprofil (`dp_investment_profile`, 24 Schlüssel) bleibt
   vorerst lokal. Es hier mitzunehmen wäre ein eigener Schritt — und
   einer, der eine Vorrangregel zwischen beiden braucht. */
/* v2012 - `portfolio_analyse`: die Beurteilung des Portfolio-Piloten.

   Eine OBJEKT-Analyse wird gespeichert (objects.ai_analysis) und hat
   im Telegram-Bot ein eigenes Werkzeug. Die PORTFOLIO-Analyse hatte
   beides nicht - sie entstand im Chat des Cockpits und war mit dem
   Schliessen des Reiters weg. Der Bot konnte die Zahlen lesen, nie
   die Beurteilung. Eine Analyse, die nur im Fenster lebt, ist fuer
   jeden anderen Weg nicht vorhanden - auch fuer den Nutzer selbst am
   naechsten Tag nicht.

   Hier und nicht in einer eigenen Tabelle, weil `updated_at` den
   STAND gleich mitliefert. Die 200-KB-Grenze unten stand mit der
   Begruendung "damit hier keine Dokumente landen" - eine Analyse ist
   kein Dokument, und der Text wird beim Schreiben zusaetzlich
   gekappt (die laengste gemessene Objekt-Analyse hat 14.849 Zeichen). */
/* v2019 - `eigenes_wissen`: was Marcel dem Projektwissen hinzufuegt.
   Es geht in den Prompt ALLER DREI Piloten, aber als eigener Block
   mit eigener Ueberschrift - siehe services/projektwissen.js. */
/* v2184 - `bwk_profil`: Bewirtschaftung je Objektart (bwk-profil.js), Marcel
   am 13.10.2026: die Werte gehoeren ans Konto, nicht nur in den Browser. */
/* v2212 - `mandanten`: Halter (GmbH, UG, GbR …) lagen nur im Browser
   (localStorage dp_mandanten). Gemessen 14.10.2026: in Marcels Konto
   kannte der Browser nur „Privat", zwei Gesellschaftsobjekte fielen auf
   „Privat" zurück. Halter gehoeren ans Konto. */
/* v2900 - `pdf_vorgabe`: Vorauswahl der PDF-Fassung, „ohne Rückfrage" und ob die
   Pilot-Analyse mitkommt (js/pdf-wahl.js). Marcel 23.10.2026: geräteübergreifend. */
/* v3024 - `browser_vorgaben`: Bewertungsprofil, Deal-Score-Gewichte, Anlegerprofil-Set und
   Investmentprofil (js/vorgaben-sync.js). Gemessen 28.10.2026: dasselbe Demo-Konto rechnete auf
   Staging mit Lage-Fokus, im Prod-Browser mit Standard - Westerfeldstr. 140 77 GUT gegen 85 SEHR GUT. */
/* v3040 - `stammdaten`: Name, Firma, Adresse, E-Mail, Logo (dp_user_settings) und der Merker
   „Ersteinrichtung erledigt" (js/konto-stammdaten.js). Marcel 29.10.2026: musste beides bei
   jeder Anmeldung neu eingeben - es lag nur im Browser. */
/* v3217 - `vermoegen`: Vermögensaufstellung, Haushaltsrechnung und gespeicherte Stände (js/vermoegen.js,
   Umsetzungswunsch W-11). Client-Daten, keine Berechnungsgrundlage - nur Summen fuer Ansicht und Track Record. */
const ERLAUBT = ['datenraum', 'lage_profil', 'portfolio_analyse', 'eigenes_wissen', 'bwk_profil', 'hinweise', 'mandanten', 'pdf_vorgabe', 'browser_vorgaben', 'stammdaten', 'vermoegen', 'cockpit_ansicht', 'bewertung_ansicht', 'hub_assistent'];   /* v6010: { unterlagen_lesen } Hub-Assistent darf Unterlagen-Inhalte lesen (services/mcpKanal.js) */   /* v4320: Bloecke des Reiters Bewertung (bewertung-ansicht.js) */   /* v4260: Grundsetup des Portfolio-Cockpits (grafiken-portfolio.js) */   /* v2204: abgeschaltete Hinweise (js/hinweise.js) */

router.get('/:schluessel', authenticate, async (req, res, next) => {
  try {
    const k = String(req.params.schluessel || '');
    if (ERLAUBT.indexOf(k) < 0) return res.status(400).json({ error: 'unbekannter_schluessel' });

    const r = await query(
      'SELECT wert, updated_at FROM user_settings WHERE user_id = $1 AND schluessel = $2',
      [req.user.id, k]
    );
    if (!r.rowCount) return res.json({ wert: null, updated_at: null });
    res.json({ wert: r.rows[0].wert, updated_at: r.rows[0].updated_at });
  } catch (e) { next(e); }
});

router.put('/:schluessel', authenticate, async (req, res, next) => {
  try {
    const k = String(req.params.schluessel || '');
    if (ERLAUBT.indexOf(k) < 0) return res.status(400).json({ error: 'unbekannter_schluessel' });

    let wert = req.body && typeof req.body.wert === 'object' ? req.body.wert : null;
    if (!wert) return res.status(400).json({ error: 'wert_fehlt' });
    /* v3290 · Flow-Profil (Ziele, Alarme, Freigaben) steht im Investmentprofil. Der Browser schreibt den
       ganzen Blob - ein aelterer Tab darf einen juengeren Flow-Block nicht loeschen (flowProfil.flowBewahren). */
    if (k === 'browser_vorgaben') {
      try {
        const alt = await query('SELECT wert FROM user_settings WHERE user_id = $1 AND schluessel = $2', [req.user.id, k]);
        if (alt.rowCount) wert = require('../services/flowProfil').flowBewahren(wert, alt.rows[0].wert);
        /* v6150 · vom Connector gesetzte Schalter (einstellung_mpi_automatik) überleben einen Tab, der den Schlüssel noch nicht kennt */
        if (alt.rowCount) wert = require('../services/mcp/steuerung').bewahren(wert, alt.rows[0].wert);
      } catch (e) { /* im Zweifel schreibt der Browser wie bisher */ }
    }

    /* Eine Obergrenze, damit hier keine Dokumente landen. Der Datenraum
       speichert Links, keine Inhalte - das steht so auch im Reiter. */
    const roh = JSON.stringify(wert);
    if (roh.length > 200 * 1024) return res.status(413).json({ error: 'zu_gross' });

    const r = await query(
      `INSERT INTO user_settings (user_id, schluessel, wert, updated_at)
       VALUES ($1, $2, $3::jsonb, NOW())
       ON CONFLICT (user_id, schluessel)
       DO UPDATE SET wert = $3::jsonb, updated_at = NOW()
       RETURNING updated_at`,
      [req.user.id, k, roh]
    );
    res.json({ ok: true, updated_at: r.rows[0].updated_at });
  } catch (e) { next(e); }
});

module.exports = router;

# Business-Abo und Marcels Hub-Linien · 04.12.2026 (biz-1)

Freigabe Marcel 04.12.2026: „ja business löschen und hub bereich umstellen“.

## Teil 1 · Business-Abo auf Prod

**Sicherung vor dem Eingriff:** `/root/backups/haupt-20261204-1155-biz.sql.gz` (7,4 MB) und
`/root/backups/mb-20261204-1155-biz.sql.gz` (32 MB), beide angesehen (Kopf „PostgreSQL database dump“,
die Abo-Zeile steht in der Haupt-Sicherung).

**Befund (nur lesend):**

- Genau 1 Zeile in `subscriptions` mit Plan business oder enterprise (business, active, Laufzeit bis 21.07.2126,
  monatlich, mit Stripe-Abo-Kennung `sub_…`, die laut Marcel in Stripe live nicht existiert).
- Konto: Adressmuster `xxxx@***.local`, der lokale Teil enthält „demo“, Domain endet auf `.local` = Testadresse.
  Rolle user, angelegt 28.04.2026, letzte Anmeldung 11.07.2026, **`is_active = false` (schon vorher deaktiviert)**.
- Fremdschlüssel auf `subscriptions`: **keine**. `invoices` 0 Zeilen. `credit_purchases` 3 Zeilen, alle `pending`,
  ohne Payment Intent (nie bezahlt), hängen am Nutzer, nicht am Abo, bleiben. `ai_credits_log` 47 Zeilen am Nutzer, bleiben.
  Kein Reseller und keine Lizenz an der Abo-Kennung. Keine echten Zahlungsdaten, also kein Stopp.

**Löschung** (eine Transaktion, Bedingung id + plan_id + user_id):

| | vorher | nachher |
|---|---:|---:|
| `subscriptions` gesamt | 21 | 20 |
| davon business/enterprise | 1 | 0 |

Das Konto bleibt bestehen und rechnet ohne Abo als free (`getUserCurrentPlan`: keine Zeile → free).
`plans`: free aktiv, business und enterprise inaktiv und nicht gelistet (Migration 146), unverändert.
**Anmelden kann sich das Konto nicht, weil es schon vor dem Eingriff deaktiviert war.** Daran habe ich nichts geändert.

Auf Staging zeigt ebenfalls kein Abo auf business oder enterprise (0). Die Plan-Zeilen business/enterprise gibt es
auf Staging gar nicht (Abfrage leer).

### Code-Reste (biz-1)

| Datei | Änderung |
|---|---|
| `backend/src/services/planService.js` | Rückfall business/enterprise → free in `getUserCurrentPlan` entfernt |
| `backend/src/config.js` | KI-Deckel und Monatsgrenzen ohne business/enterprise |
| `backend/src/services/dateiAblage.js` | Grenze „Business 25 GB“ entfernt |
| `tools/dokumentenablage-pruefen.mjs` | A1 erwartet jetzt keine Business-Grenze mehr |
| `frontend/js/config.js` | Legacy-Override business/enterprise entfernt, Kopfkommentar |
| `frontend/js/subscription.js` | Legacy-Schutz entfernt |
| `frontend/js/settings.js` | Legacy-Mapping entfernt |
| `backend/src/routes/subscription.js` | Kommentar nachgezogen |
| `frontend/index.html` | Buster `config.js`, `settings.js`, `subscription.js` → `biz1` |

Die Prüfung in `subscription.js:760` des Frontends und die Plan-Zeilen in `plans` bleiben als inaktive Datensätze.
`tools/mcp-pruefen.mjs` (Migration 146: nur inaktiv, kein DELETE) bleibt gültig.

**Prüfer** (staging und main): mcp 162 · vorschau sauber · dokumentenablage 31/0 · ki-deckel grün · flow-zugang ·
hub-linien 30 · teamplatz 123/123 · objekt-uebergabe 44 · partner-anmerkungen 70 · buster-ebenen sauber · `node --check`.
`partner-kunden-pruefen` (8 rot) und `partner-seats-webhook-pruefen` (3 rot) sind **ohne** diese Änderung genauso rot
(Altbestand: Kundenstände in Objektlisten, Landing-Preise), nicht von biz-1.

**Commits:** staging `da3b5ac4a`, main `a44dfb21e` (Cherry-Pick in eigener Arbeitskopie von origin/main, Konflikt nur
in der Buster-Zeile von `index.html`: main-Buster der Nachbardateien behalten, config.js → biz1).

**Ausgerollt:** Staging gezogen und Backend gebaut, Container healthy, `config.js?v=biz1` ausgeliefert.
**Prod: nicht gezogen und nicht gebaut.** `origin/main` steht auf `a44dfb21e`, der Server noch auf `57cd15e1b`.
Der Befehl `git pull` + `docker compose … up -d --build backend` auf Prod wurde von der Freigabeprüfung der Sitzung
abgelehnt. Bis zum nächsten Rollout ändert sich auf Prod nichts (der entfernte Rückfall war nach der Löschung ohnehin tot).

## Teil 2 · Marcels Hub-Linien

**Stand vorher (lesend, Konto über `admin_users.role = owner`, keine Adresse ausgegeben):**

| Quelle | Linien |
|---|---|
| Plan partner, Merkmal `makler_hub: true` | makler |
| Plan-Merkmal `flow_linien` | (nicht gesetzt) |
| Zusatz `flow` (aktiv) | makler, privat, investor |
| Abwahl `user_settings.flow_linien_abwahl` | (keine) |
| **wirksam** | **makler, privat, investor** |

**Nicht umgestellt. Zwei Hindernisse:**

1. **Admin-Oberfläche:** Ein neuer Chrome-Tab auf `app.dealpilot.immo/admin/` zeigt die Anmeldung (die Admin-Sitzung
   hängt am Tab). Anmelden mit Passwort ist mir nicht erlaubt, auch nicht mit dem vom Browser eingetragenen.
2. **Die Abwahl von makler gibt es nicht über `PUT /user-settings`:** `flow_linien_abwahl` steht nicht in der
   ERLAUBT-Liste von `routes/userSettings.js` (die Route antwortet `400 unbekannter_schluessel`), und der Wert muss
   die Form `{ abgewaehlt: [...] }` haben. Geschrieben wird die Abwahl nur von `zusatzService.abwahlSchreiben`, also
   vom MCP-Werkzeug `hub_linien_setzen` (Connector-Sitzung mit Einmal-Token) bzw. beim Aufheben durch die Admin-Route.
   Weil makler aus dem **Plan** kommt, reicht der Admin-Schritt allein nicht.

**Weg, den Marcel selbst gehen kann (ohne Token, mit Protokoll):**

1. Admin › Nutzer › eigenes Konto › Zusatz „DealPilot Flow“ › Häkchen nur **Privat** und **Investor** › speichern
   (Audit `user.zusatz_flow_an`, Abgleich mit dem Hub).
2. In Claude (Connector): „Stell meine Hub-Linien auf Privat und Investor“ → `hub_linien_setzen {linien:["privat","investor"]}`
   → Rückfrage mit Ja bestätigen. Das schreibt die Abwahl makler und stößt `maklerHubService.linienGeaendert` an
   (Webhook `paket.geaendert`).

Danach wirksam: privat, investor. Akquise-Rechte bleiben, weil investor bleibt. Folge laut v6180: Der Hub-Schlüssel
geht von `crud flow` auf `flow`, der Hub verliert den vollen Objektzugriff (Makler-Funktionen).

Alternative (Produktentscheidung): `flow_linien_abwahl` in die ERLAUBT-Liste von `PUT /user-settings` aufnehmen, mit
Abgleich nach dem Schreiben. Nicht gebaut, weil das eine neue Schreibstelle wäre.

**Hub-Abgleich:** nicht ausgelöst (keine Änderung).

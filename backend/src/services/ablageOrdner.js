'use strict';
/* services/ablageOrdner.js — v6340 · ORDNER DER KONTO-ABLAGE (Einstellungen › Dokumente als Explorer)
 *
 * Marcel 06.12.2026: „Unter Einstellungen › Dokumente wollten wir doch auch einen richtigen Explorer mit
 * Ordnerstrukturen anzeigen … so wie unter Beleg und Unterlagen, wo man Ordner und Unterordner anlegen kann.“
 *
 * Die Dateien selbst kennen ihren Ordner schon (dateien.ordner, Pfad mit „/“, bis 8 Ebenen, services/dateiAblage.js).
 * Was fehlte: LEERE Ordner des Kontos. Im Objekt liegen sie im Feld _ablage_ordner am Objekt (ablage-explorer.js),
 * für das Konto gab es keinen Platz. Diese Tabelle (Migration 150) hält nur Pfade, keine Inhalte.
 *
 *   liste(userId)                    eigene Ordner + Ordner, in denen Dateien liegen (alle Objekte)
 *   anlegen(userId, pfad)            legt den Pfad samt Elternordnern an
 *   umbenennen(userId, von, nach)    verschiebt/benennt den Teilbaum: Ordnerzeilen UND Dateien (nur dieses Konto)
 *   loeschen(userId, pfad, opt)      leer: weg. Mit Dateien: ohne opt.mitDateien NICHTS gelöscht, Rückgabe der Liste
 *                                    (es gibt keinen Papierkorb, die Ablage löscht vom Laufwerk). Mit opt.mitDateien:
 *                                    jede Datei über dateiAblage.loeschen (Besitzprüfung je Datei).
 * Jede Abfrage trägt user_id = $1. Ein fremdes Konto sieht und ändert nichts. */
let _query = null;
function q() { return _query || require('../db/pool').query; }
function _setzeQuery(f) { _query = f; }
function ablage() { return require('./dateiAblage'); }

function sauber(p) { return ablage().ordnerSauber(p); }
function teilbaum(p, x) { x = String(x || ''); return x === p || x.indexOf(p + '/') === 0; }
function eltern(p) { const t = p.split('/'), l = []; for (let i = 1; i <= t.length; i++) l.push(t.slice(0, i).join('/')); return l; }

async function liste(userId) {
  const e = await q()('SELECT pfad FROM ablage_ordner WHERE user_id = $1 ORDER BY pfad', [userId]);
  const d = await q()("SELECT DISTINCT ordner FROM dateien WHERE user_id = $1 AND deleted_at IS NULL AND quelle IS DISTINCT FROM 'objektfoto'", [userId]);
  return { eigene: e.rows.map((r) => r.pfad), aus_dateien: d.rows.map((r) => r.ordner).filter(Boolean) };
}

async function anlegen(userId, pfad) {
  const p = sauber(pfad);
  if (!p) { const e = new Error('Bitte einen Namen für den Ordner angeben.'); e.status = 400; throw e; }
  for (const x of eltern(p)) await q()('INSERT INTO ablage_ordner (user_id, pfad) VALUES ($1, $2) ON CONFLICT DO NOTHING', [userId, x]);
  return { pfad: p };
}

async function umbenennen(userId, von, nach) {
  const a = sauber(von), b = sauber(nach);
  const fehler = (s, t) => { const e = new Error(t); e.status = s; return e; };
  if (!a || !b) throw fehler(400, 'Alter und neuer Ordner nötig.');
  if (a === b) return { pfad: b, dateien: 0 };
  if (teilbaum(a, b)) throw fehler(400, 'Ein Ordner kann nicht in sich selbst verschoben werden.');
  /* Ordnerzeilen des Teilbaums */
  const e = await q()('SELECT pfad FROM ablage_ordner WHERE user_id = $1', [userId]);
  for (const r of e.rows) {
    if (!teilbaum(a, r.pfad)) continue;
    const neu = b + r.pfad.slice(a.length);
    await q()('DELETE FROM ablage_ordner WHERE user_id = $1 AND pfad = $2', [userId, r.pfad]);
    await q()('INSERT INTO ablage_ordner (user_id, pfad) VALUES ($1, $2) ON CONFLICT DO NOTHING', [userId, neu]);
  }
  for (const x of eltern(b)) await q()('INSERT INTO ablage_ordner (user_id, pfad) VALUES ($1, $2) ON CONFLICT DO NOTHING', [userId, x]);
  /* Dateien des Teilbaums (alle Objekte dieses Kontos) */
  const d = await q()("SELECT id, ordner FROM dateien WHERE user_id = $1 AND deleted_at IS NULL AND quelle IS DISTINCT FROM 'objektfoto'", [userId]);
  let n = 0;
  for (const r of d.rows) {
    if (!teilbaum(a, r.ordner)) continue;
    const z = await ablage().aendern(userId, r.id, { ordner: b + String(r.ordner).slice(a.length) });
    if (z) n++;
  }
  return { pfad: b, dateien: n };
}

async function loeschen(userId, pfad, opt) {
  opt = opt || {};
  const p = sauber(pfad);
  if (!p) { const e = new Error('Ordner fehlt.'); e.status = 400; throw e; }
  const d = await q()("SELECT d.id, d.name, d.ordner, d.object_id, o.name AS objekt_name FROM dateien d LEFT JOIN objects o ON o.id = d.object_id WHERE d.user_id = $1 AND d.deleted_at IS NULL AND d.quelle IS DISTINCT FROM 'objektfoto'", [userId]);
  const drin = d.rows.filter((r) => teilbaum(p, r.ordner));
  if (drin.length && !opt.mitDateien) return { geloescht: false, leer: false, dateien: drin.map((r) => ({ id: r.id, name: r.name, ordner: r.ordner, objekt_name: r.objekt_name || null })) };
  let n = 0;
  for (const r of drin) if (await ablage().loeschen(userId, r.id)) n++;
  const e = await q()('SELECT pfad FROM ablage_ordner WHERE user_id = $1', [userId]);
  for (const r of e.rows) if (teilbaum(p, r.pfad)) await q()('DELETE FROM ablage_ordner WHERE user_id = $1 AND pfad = $2', [userId, r.pfad]);
  return { geloescht: true, leer: !drin.length, dateien_geloescht: n };
}

module.exports = { liste, anlegen, umbenennen, loeschen, teilbaum, _setzeQuery };

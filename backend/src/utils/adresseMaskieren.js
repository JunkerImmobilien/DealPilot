'use strict';
/* ═══════════════════════════════════════════════════════════════════════
   utils/adresseMaskieren.js — v6180 · Verbindungsadressen nur maskiert ausgeben

   Befund 04.12.2026: db/migrate.js schrieb bei jedem Start config.db.connectionString (DATABASE_URL) mit Passwort ins
   Protokoll (docker logs). Diese Stelle gibt nur noch  postgres://user:***@host:port/db  aus.
     - Passwort immer ***, auch wenn die Adresse nicht als URL lesbar ist (Rückfall per Muster)
     - Abfrageteil (?sslpassword=…, ?password=…) fällt ganz weg
     - ohne Passwort bleibt user@host, ohne Adresse bleibt host:port/db
   Prüfer: tools/geheimnis-ausgabe-pruefen.mjs
   ═══════════════════════════════════════════════════════════════════════ */
function adresseMaskieren(roh) {
  if (roh == null || roh === '') return '';
  const s = String(roh);
  try {
    const u = new URL(s);
    if (!u.host || !/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) throw new Error('keine Adresse mit Host');   /* „user:pw@host/db“ liest URL als Schema u: */
    const nutzer = u.username ? decodeURIComponent(u.username) : '';
    const zugang = nutzer ? nutzer + (u.password ? ':***' : '') + '@' : (u.password ? ':***@' : '');
    return u.protocol + '//' + zugang + u.host + (u.pathname && u.pathname !== '/' ? u.pathname : '');
  } catch (e) {
    /* nicht als URL lesbar: alles zwischen :// bzw. Anfang und dem letzten @ vor dem Host als Zugang behandeln */
    return s.replace(/\?.*$/, '').replace(/^([a-z][a-z0-9+.-]*:\/\/)?([^:@/\s]*):[^@\s]*@/i, (m, p, n) => (p || '') + n + ':***@');
  }
}
module.exports = { adresseMaskieren };

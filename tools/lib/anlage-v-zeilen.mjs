/* v5820 · Gemeinsame Probe fuer steuer-audit-pruefen und sanierung-pruefen.
   Seit v3920 druckt das Werbungskosten-PDF (werbungskosten-pdf.js) seine Zeilen nicht mehr aus einer eigenen Liste,
   sondern aus AnlageVKern.aufstellungBloecke / AnlageVKern.aufstellung. Die beiden alten Pruefungen suchten noch den
   Quelltext der Liste vor v3920 und waren deshalb seitdem rot, obwohl die Zeilen gedruckt werden.
   Hier wird der ECHTE Kern geladen und gefragt, welche Zeilen er fuer gegebene Werte liefert. */
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';

export function anlageVZeilen(root, jahr, werte) {
  const ctx = { console: { log() {}, warn() {}, info() {}, error() {} }, Math, JSON, Number, String, Object, Array, isFinite, parseFloat };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(root, 'frontend/js/anlage-v-kern.js'), 'utf8'), ctx);
  const K = ctx.AnlageVKern;
  const bl = (K.aufstellungBloecke(jahr, werte, {}) || {}).bloecke || [];
  const zeilen = [];
  bl.forEach((b) => (b.rows || []).forEach((r) => zeilen.push({ block: b.k, f: r.f || null, text: r.text, betrag: r.betrag })));
  return zeilen;
}

/* Nutzt das Werbungskosten-PDF den Kern (und nicht wieder eine eigene Liste)? */
export function pdfNutztKern(root) {
  const wk = fs.readFileSync(path.join(root, 'frontend/js/werbungskosten-pdf.js'), 'utf8');
  return /AnlageVKern\.aufstellungBloecke\(/.test(wk) && /K\.aufstellung\(jahr, totals\)/.test(wk);
}

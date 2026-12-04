/* v6110 · DER GESPEICHERTE BERICHT ZEIGT NUR, WAS SEINE STUFE ENTHAELT.

   Seit v1435 setzt ReportOrchestrator bei Stufe 1 und 2 den Quercheck vor dem Payload auf
   „nicht im Umfang“: Boden-, Ertrags- und Sachwert gehoeren zur Wertermittlung (Stufe 3).
   Berichte, die VOR dieser Sperre gespeichert wurden, tragen den Quercheck aber noch voll in
   mb.market_reports.payload. Gemessen auf Staging am 04.12.2026: 9 Berichte der Stufe 1 und 2
   (zuletzt 14.09.2026) mit Sachwert. Jeder Leseweg (App, Profi-Bericht, Dokumente, Claude-Connector
   marktbericht_anzeigen) holt den gespeicherten Bericht ueber GET /reports/one und zeigte ihn dort.

   Marcel 04.12.2026: „Stufe 1 und 2 bekommen keinen Sachwert“. Die Sperre gilt deshalb auch beim
   Lesen, an EINER Stelle, mit demselben Ergebnis wie beim Erzeugen. Die Datenbank bleibt unveraendert. */

export const GRUND_NICHT_IM_UMFANG = 'Boden-, Ertrags- und Sachwert gehören zur Wertermittlung nach ImmoWertV (Stufe 3) '
  + 'und sind in dieser Marktpreisindikation nicht enthalten.';

export function stufeDesBerichts(data) {
  const st = Number(data && data.ref && data.ref.wert_stufe);
  return (st === 1 || st === 2 || st === 3) ? st : null;
}

/** Gibt den Bericht zurueck, bei Stufe 1 und 2 ohne Quercheck (Sachwert, Ertragswert, Bodenwert-Rechnung). */
export function umfangDerStufe(data) {
  const st = stufeDesBerichts(data);
  if (!data || st == null || st >= 3) return data;
  const c = data.cross_check;
  if (c && c.nicht_im_umfang) return data;
  data.cross_check = { available: false, nicht_im_umfang: true, stufe: st, grund: GRUND_NICHT_IM_UMFANG,
    beim_lesen_gesperrt: true };
  /* wie ReportOrchestrator v5300h2: unter Stufe 3 kein Erbbaurecht am Sachwert */
  const eb = data.erbbaurecht;
  if (eb && eb.basis && eb.basis !== 'marktpreisindikation') data.erbbaurecht = data.erbbaurecht_mpi || null;
  return data;
}

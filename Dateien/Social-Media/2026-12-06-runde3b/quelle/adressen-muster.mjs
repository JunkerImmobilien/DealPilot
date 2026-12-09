// adressen-muster.mjs (08.12.2026, Werbung v3c) · gemeinsame Erkennung echter Anschriften für adressen-finden.mjs und adressen-pruefen-film.mjs
// Straßenwort (08.12.2026 nachgeschärft, nachdem die Gegenprobe „<Name> Weg 38“, „Am <Name> 9“, „Am <Name>garten …“ und
// OCR-Lesarten wie „…strafie“ fand):
//  STARK endet auf straße/str./weg/allee/gasse/damm/horst/chaussee → reicht allein
//  SCHWACH endet auf platz/ring/hof/garten/markt/park/feld/berg/ufer/kamp/winkel/wall/steig/pfad/stieg/grund/höhe/aue/bogen/anger
//          → nur mit Hausnummer oder „…“ danach oder mit „Am/An/Im/In/Zum/Zur/Auf“ davor
//  ALLEIN  „Str.“, „Straße“, „Weg“, „Allee“, „Platz“, „Ring“, „Gasse“, „Damm“ hinter einem großgeschriebenen Wort → beide Wörter
//  VORWORT „Am/An der/Im/In der/Zum/Zur/Auf dem <Name> <Nummer>“
const STARK=/^[A-ZÄÖÜ][A-Za-zÄÖÜäöüß\-]{2,}(stra(ß|ss|b|fi|f|g)e|str\.?|weg|allee|gasse|damm|horst|chaussee)([,.]|\.\.\.|…)?$/;
const SCHWACH=/^[A-ZÄÖÜ][A-Za-zÄÖÜäöüß\-]{2,}(platz|ring|hof|garten|markt|park|feld|berg|ufer|kamp|winkel|wall|steig|pfad|stieg|grund|höhe|aue|bogen|anger)[,.]?$/;
const ALLEIN=/^(str\.?|stra(ß|ss|b|fi|f)e|weg|allee|platz|ring|gasse|damm)([,.]|\.\.\.|…)?$/i;   // auch abgeschnitten „Weg...“
const VORWORT=/^(am|an|im|in|auf)$/i;   // „zum/zur“ nicht: „zum Gesamtscore 77“ (gemessen 08.12.)
const ARTIKEL=/^(der|dem|den)$/i;
const NUMMER=/^\d{1,4}[a-zA-Z]?(-\d{1,4})?[,.]?$/;const PUNKTE=/^(\.\.\.|…)$/;
// erfundene Demo-Anschriften (Muster…, Beispiel…, Demo…) und Wörter, die nur so enden (gemessen 08.12.2026)
const AUSNAHME=/^\(?(muster|beispiel|demo)|^(engineering|hovering|partnerplatz|hüllhorst|bauhof|innenhof|marktbericht|marktwert|kapitalmarkt|immobilienmarkt|wohnungsmarkt|arbeitsmarkt|stellplatz|stellplätze|tiefgaragenstellplatz|bielefeld|feld)[,.]?$/i;
export function anschriften(w){   // → Liste [von, bis] Wortindizes
  const out=[];const gross=(t)=>/^[A-ZÄÖÜ]/.test(t);
  for(let j=0;j<w.length;j++){const t=w[j].t;let s=null,e=j;
    const nach=w[j+1]?w[j+1].t:'';const nr=NUMMER.test(nach);const vor=j>0&&VORWORT.test(w[j-1].t)||j>1&&ARTIKEL.test(w[j-1].t)&&VORWORT.test(w[j-2].t);
    if(AUSNAHME.test(t))continue;
    if(ALLEIN.test(t)){if(j>0&&gross(w[j-1].t)&&!/^ort,?$/i.test(w[j-1].t)&&!AUSNAHME.test(w[j-1].t)&&(nr||PUNKTE.test(nach)||/(\.\.\.|…)$/.test(t)||/^(str|stra)/i.test(t)))s=j-1;}
    else if(STARK.test(t))s=j;
    else if(SCHWACH.test(t)&&(nr||PUNKTE.test(nach)||vor))s=j;
    else if(vor&&gross(t)&&nr&&t.length>=3&&!/^(im|in)$/i.test(w[j-1].t))s=j;   // „Am Markt 9“, nicht „Im Bestand 5“
    if(s===null)continue;
    if(j>0&&VORWORT.test(w[s-1]?w[s-1].t:''))s--;else if(s>1&&ARTIKEL.test(w[s-1].t)&&VORWORT.test(w[s-2].t))s-=2;
    if(nr)e=j+1;
    {const txt=w.slice(s,e+1).map(q=>q.t).join(' ');if(/westerfeld\S*\s+140\b/i.test(txt)||/sachsen\S*\s+1[68]\b/i.test(txt))continue;}   // erlaubt, Marcel 08.12.2026
    out.push([s,e]);
  }
  return out;
}

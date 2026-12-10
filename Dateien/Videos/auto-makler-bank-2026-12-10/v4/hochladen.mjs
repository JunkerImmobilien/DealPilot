// hochladen.mjs <ordner> <liste.txt> · Werbefilm v4: Dateien per PUT an die vorab signierten Higgsfield-Adressen schicken.
// liste.txt: je Zeile "<dateiname> <upload_url>". Content-Type aus der Endung. Gibt je Datei den HTTP-Status aus.
import fs from 'node:fs';
import path from 'node:path';
const [, , ordner, liste] = process.argv;
const TYP = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.mp4': 'video/mp4' };
for (const z of fs.readFileSync(liste, 'utf8').split(/\r?\n/).filter(Boolean)) {
  const [name, url] = z.trim().split(/\s+/);
  const typ = TYP[path.extname(name).toLowerCase()] || 'application/octet-stream';
  const r = await fetch(url, { method: 'PUT', headers: { 'Content-Type': typ }, body: fs.readFileSync(path.join(ordner, name)) });
  console.log(name, r.status);
}

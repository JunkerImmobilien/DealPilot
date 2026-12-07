# =====================================================================
#  deploy-staging.ps1   (v3)
#  Rollt den aktuellen Stand des Repos auf den DealPilot-Staging-Server.
#
#  Ablage : <Repo>\tools\deploy-staging.ps1
#  Aufruf : .\tools\deploy-staging.ps1
#
#  NUR ASCII in dieser Datei. Windows PowerShell 5.1 liest eine .ps1 ohne
#  BOM als ANSI, nicht als UTF-8 - ein Umlaut kaeme dann verstuemmelt an.
#
# ---------------------------------------------------------------------
#  DIE WICHTIGSTE REGEL FUER DIESE DATEI
# ---------------------------------------------------------------------
#
#  POWERSHELL-VARIABLEN SIND NICHT GROSS-/KLEINSCHREIBUNGSEMPFINDLICH.
#  $BRANCH und $branch sind DIESELBE Variable.
#
#  Genau daran ist v2 gescheitert, und v3 hat den Fehler im ersten Anlauf
#  wiederholt. Gemessen am 01.09.2026:
#
#      $BRANCH = "staging"
#      $branch = git rev-parse --abbrev-ref HEAD     # ueberschreibt $BRANCH
#      if ($branch -ne $BRANCH) { ... }              # vergleicht main mit main
#
#      -> Ausgabe: branch='main'  BRANCH='main'  -ne ergibt: False
#
#  DIE ZWEIG-SPERRE HAT ALSO NIE FUNKTIONIERT. Wer versehentlich auf main
#  stand, hat main nach origin/staging gepusht - die Sperre, die genau das
#  verhindern sollte, winkte durch und meldete dabei "[ok] lokaler Zweig".
#
#  Dieselbe Falle zweimal mehr: $REMOTE gegen $remote (das Remote-Skript
#  landete als Pfad in einem cd) und $FERN gegen $fern.
#
#  DESHALB: Konfigurationswerte GROSS, alles andere in Kamelschrift, und
#  nie ein Paar, das sich nur in der Schreibweise unterscheidet.
#
# ---------------------------------------------------------------------
#  WAS AN v2 SONST NOCH KAPUTT WAR (alles gemessen, nicht vermutet)
# ---------------------------------------------------------------------
#
#  1) DAS REMOTE-SKRIPT BEKAM EIN BOM -> "set -e" LIEF NIE.
#
#     v2 schickte den Here-String per Pipe an  ssh "bash -s".  Gemessen,
#     was auf dem Server ankam:
#
#         0000000  357 273 277   s   e   t       -   e  \n
#                  ^^^^^^^^^^^ = EF BB BF = UTF-8-BOM
#
#     bash las <BOM>set -e und meldete
#     "bash: line 1: set: command not found". Das war KEIN Schoenheits-
#     fehler: damit war der Abbruch-bei-Fehler auf dem Server nie aktiv.
#     Waere  cd /opt/dealpilot  fehlgeschlagen, haette das Skript
#     froehlich im falschen Verzeichnis weitergemacht.
#
#     Weder $OutputEncoding noch [Console]::OutputEncoding auf
#     UTF8Encoding($false) zu setzen hat geholfen - beides gemessen, das
#     BOM blieb. Deshalb geht das Skript jetzt NICHT mehr durch die
#     PowerShell-Pipe: es wird mit .NET byteweise geschrieben (kein BOM,
#     nur LF), per scp uebertragen und dort ausgefuehrt. Gegenprobe auf
#     dem Server:  od -c  zeigt   #  (Kommentar), dann  set   - e  \n
#
#     Zusaetzlich ist die erste Zeile des Remote-Skripts ein Kommentar.
#     Sollte je wieder ein BOM davorrutschen, verdirbt es nur den
#     Kommentar und nicht die Zeile "set -e".
#
#     Das -replace auf CR ist kein Zierrat: seit die Datei im Repo liegt,
#     checkt git sie mit CRLF aus. Der Here-String traegt dann \r\n, und
#     bash stolpert ueber ein "then\r".
#
#  2) DAS SKRIPT STARB NACH DEM PUSH - UND DER SERVER-PULL FIEL AUS.
#
#     v2 hatte $ErrorActionPreference = "Stop". In Windows PowerShell
#     5.1 verpackt der Konsolen-Host die stderr-Ausgabe eines nativen
#     Programms in einen NativeCommandError. Mit "Stop" wird daraus ein
#     ABBRECHENDER Fehler - und  git push  schreibt seinen Fortschritt
#     ("To https://github.com/...") IMMER auf stderr, auch im Erfolgsfall.
#
#     Beobachtet am 01.09.2026 beim Rollout von v1194:
#         git : To https://github.com/JunkerImmobilien/DealPilot.git
#         + CategoryInfo : NotSpecified: (...) [], RemoteException
#     Der Push war durch, das Skript ging mit Exit 1 raus, und Schritt 6
#     - der Pull auf dem Server - lief nie. Das Skript meldete also
#     FEHLER BEI ERFOLG, und der Server blieb still auf dem alten Stand.
#
#     Jetzt: "Continue" statt "Stop", und nach JEDEM nativen Aufruf wird
#     $LASTEXITCODE geprueft. Das ist die Groesse, die wirklich sagt, ob
#     ein Programm gescheitert ist - stderr sagt es nicht.
#
#  3) "FERTIG" WAR EINE BEHAUPTUNG, KEIN BEWEIS.
#
#     Weil 1 und 2 sich gegenseitig verdeckten, musste der Serverstand
#     bisher jedes Mal von Hand nachgeprueft werden. Schritt 7 tut das
#     jetzt selbst: er liest den HEAD des Servers und vergleicht ihn mit
#     dem lokalen. Stimmen sie nicht ueberein, ist es ein ABBRUCH - egal
#     wie freundlich alles davor ausgesehen hat.
# =====================================================================

# ABSICHTLICH NICHT "Stop" - siehe Punkt 2 im Kopf. Native Programme
# melden Fehler ueber ihren Rueckgabewert, nicht ueber stderr.
$ErrorActionPreference = "Continue"

# --- Konfiguration. GROSS geschrieben, und keine Variable weiter unten
#     darf denselben Namen in anderer Schreibweise tragen. ---
$SERVER    = "root@116.203.214.11"
$REPOPFAD  = "/opt/dealpilot"
$ZWEIG     = "staging"
$FERNPFAD  = "/tmp/dp-deploy-staging.sh"

function Fail($msg) {
    Write-Host ""
    Write-Host "ABBRUCH: $msg" -ForegroundColor Red
    Write-Host ""
    exit 1
}

# Nach jedem nativen Aufruf. $LASTEXITCODE ist die Wahrheit, nicht stderr.
function PruefeExit($was) {
    if ($LASTEXITCODE -ne 0) { Fail "$was fehlgeschlagen (Exit $LASTEXITCODE)." }
}

Write-Host ""
Write-Host "== deploy-staging (v3) ==" -ForegroundColor Cyan

# --- 1) Stehe ich in einem Repo? -------------------------------------
git rev-parse --is-inside-work-tree | Out-Null
if ($LASTEXITCODE -ne 0) { Fail "Kein git-Repo. Bitte im Repo-Ordner ausfuehren." }

# --- 2) Richtiger Zweig? ---------------------------------------------
#     $aktZweig, NICHT $zweig - sonst waere es dieselbe Variable wie
#     $ZWEIG und der Vergleich immer wahr. Siehe Kopf.
$aktZweig = git rev-parse --abbrev-ref HEAD
PruefeExit "git rev-parse HEAD"
$aktZweig = "$aktZweig".Trim()
if ($aktZweig -ne $ZWEIG) {
    Fail "Lokaler Zweig ist '$aktZweig', erwartet '$ZWEIG'. Wechseln mit:  git checkout $ZWEIG"
}
Write-Host "   [ok] lokaler Zweig: $aktZweig"

# --- 3) Nichts Uncommittetes (verfolgte Dateien) ---------------------
#     Unbekannte Dateien werden bewusst ignoriert: auto-save.js und
#     patchesold/ liegen dauerhaft herum und duerfen nicht blockieren.
$offen = git status --porcelain --untracked-files=no
PruefeExit "git status"
if ($offen) {
    Write-Host ""
    Write-Host "ABBRUCH: es liegen ungespeicherte Aenderungen vor:" -ForegroundColor Red
    git status -s
    Write-Host ""
    Write-Host "         Erst committen, dann erneut ausrollen." -ForegroundColor Yellow
    exit 1
}
Write-Host "   [ok] Arbeitsverzeichnis sauber"

# --- 3b) Sind die abgeleiteten Frontend-Konstanten noch aktuell? ------
#
# `backend/src/generated/frontend-konstanten.json` wird aus den
# FRONTEND-Dateien erzeugt (voice-import.js ETAPPEN/RFRAGEN,
# objektart-felder.js ARTEN, storage.js FIELDS, index.html). Der
# Telegram-Bot fuehrt seine Schritt-fuer-Schritt-Anlage daraus.
#
#   > Eine Ableitung, die niemand nachzieht, ist nach der ersten Aenderung
#   > eine Kopie - und zwar eine veraltete. Dann fragt der Bot nach einem
#   > Feld, das es nicht mehr gibt, und nennt es beim alten Namen.
#
# Der Pruefer vergleicht die Pruefsumme jeder Quelldatei. Er bricht ab,
# statt zu warnen: eine Warnung im Deploy liest nach dem dritten Mal
# niemand mehr.
if (Test-Path "tools\frontend-konstanten.mjs") {
    $null = node tools/frontend-konstanten.mjs --pruefen 2>&1
    if ($LASTEXITCODE -ne 0) {
        node tools/frontend-konstanten.mjs --pruefen
        Write-Host ""
        Write-Host "ABBRUCH: die abgeleiteten Frontend-Konstanten sind veraltet." -ForegroundColor Red
        Write-Host "         node tools/frontend-konstanten.mjs" -ForegroundColor Yellow
        Write-Host "         danach die geaenderte JSON mitcommitten." -ForegroundColor Yellow
        Write-Host ""
        exit 1
    }
    Write-Host "   [ok] Frontend-Konstanten aktuell"
}

# --- v3600 - Vorschau-Funktionen hinter Frontend- UND Routen-Sperre ---
# Marcel 17.11.2026: was noch nicht fertig ist, sieht auf Prod kein Kunde.
# Liste: backend/src/services/vorschau-funktionen.json. Rot heisst: eine
# Funktion der Liste waere ohne Sperre erreichbar (Knopf oder Route).
if (Test-Path "tools\vorschau-pruefen.mjs") {
    $null = node tools/vorschau-pruefen.mjs --still 2>&1
    if ($LASTEXITCODE -ne 0) {
        node tools/vorschau-pruefen.mjs --still | Select-String "ROT"
        Write-Host ""
        Write-Host "ABBRUCH: eine Vorschau-Funktion steht ohne Sperre." -ForegroundColor Red
        Write-Host "         node tools/vorschau-pruefen.mjs   (alle Punkte)" -ForegroundColor Yellow
        Write-Host ""
        exit 1
    }
    Write-Host "   [ok] Vorschau-Funktionen gesperrt (tools/vorschau-pruefen.mjs)"
}

# --- v5310g1 - Messungen je Kundenabruf (Miete, Kauf) und Marktkennzahlen je Kreis ---
# Marcel 30.11.2026: bei jedem Kundenabruf auswerten und in die Datenbank schreiben. Rot heisst:
# Rohdaten im Schema, eine GeoMap-Abrufstelle ohne Entscheidung oder kein Entdoppeln.
if (Test-Path "tools\markt-messung-pruefen.mjs") {
    $null = node tools/markt-messung-pruefen.mjs 2>&1
    if ($LASTEXITCODE -ne 0) {
        node tools/markt-messung-pruefen.mjs | Select-String "ROT"
        Write-Host ""
        Write-Host "ABBRUCH: Messung je Abruf verletzt eine Regel." -ForegroundColor Red
        Write-Host "         node tools/markt-messung-pruefen.mjs   (alle Punkte)" -ForegroundColor Yellow
        Write-Host ""
        exit 1
    }
    Write-Host "   [ok] Messungen je Abruf (tools/markt-messung-pruefen.mjs)"
}

# --- v5550f7 - Steuerzeichen in Quelltexten (30.11.2026) ---
# Zweimal stand 0x08 (Backspace) statt \b im Regex: der Regex griff nie, und im Editor sah es richtig aus.
if (Test-Path "tools\steuerzeichen-pruefen.mjs") {
    $null = node tools/steuerzeichen-pruefen.mjs 2>&1
    if ($LASTEXITCODE -ne 0) {
        node tools/steuerzeichen-pruefen.mjs
        Write-Host ""
        Write-Host "ABBRUCH: Steuerzeichen in Quelltexten (meist ein \b, das zum Backspace wurde)." -ForegroundColor Red
        Write-Host ""
        exit 1
    }
    Write-Host "   [ok] Keine Steuerzeichen in Quelltexten (tools/steuerzeichen-pruefen.mjs)"
}

# prod6180 (04.12.2026): Linien des Hubs im Connector
if (Test-Path "tools\hub-linien-pruefen.mjs") {
    $null = node tools/hub-linien-pruefen.mjs 2>&1
    if ($LASTEXITCODE -ne 0) {
        node tools/hub-linien-pruefen.mjs | Select-String "ROT|FEHL"
        Write-Host ""
        Write-Host "ABBRUCH: Linien des Hubs im Connector rot (tools/hub-linien-pruefen.mjs)." -ForegroundColor Red
        Write-Host ""
        exit 1
    }
    Write-Host "   [ok] Linien des Hubs im Connector (tools/hub-linien-pruefen.mjs)"
}

# api-liste-1 (07.12.2026): Freigabeliste der API-Schluessel gegen api.html und die echten Routen
if (Test-Path "tools\api-schluessel-zugang-pruefen.mjs") {
    $null = node tools/api-schluessel-zugang-pruefen.mjs 2>&1
    if ($LASTEXITCODE -ne 0) {
        node tools/api-schluessel-zugang-pruefen.mjs | Select-String "ROT"
        Write-Host ""
        Write-Host "ABBRUCH: Freigabeliste der API-Schluessel rot (tools/api-schluessel-zugang-pruefen.mjs)." -ForegroundColor Red
        Write-Host ""
        exit 1
    }
    Write-Host "   [ok] Freigabeliste der API-Schluessel (tools/api-schluessel-zugang-pruefen.mjs)"
}

# prod6180 (04.12.2026): Keine Geheimnisse in Log-Ausgaben
if (Test-Path "tools\geheimnis-ausgabe-pruefen.mjs") {
    $null = node tools/geheimnis-ausgabe-pruefen.mjs 2>&1
    if ($LASTEXITCODE -ne 0) {
        node tools/geheimnis-ausgabe-pruefen.mjs | Select-String "ROT|FEHL"
        Write-Host ""
        Write-Host "ABBRUCH: Geheimnis in einer Log-Ausgabe (tools/geheimnis-ausgabe-pruefen.mjs)." -ForegroundColor Red
        Write-Host ""
        exit 1
    }
    Write-Host "   [ok] Keine Geheimnisse in Log-Ausgaben (tools/geheimnis-ausgabe-pruefen.mjs)"
}

# landing-zaehlen-1 (Marcel 23.11.2026): jede Seite der Landing zaehlt Besucher. Vom 24.09. bis 23.11.2026 zaehlte nichts.
if (Test-Path "tools\landing-zaehlen-pruefen.mjs") {
    $null = node tools/landing-zaehlen-pruefen.mjs --still 2>&1
    if ($LASTEXITCODE -ne 0) {
        node tools/landing-zaehlen-pruefen.mjs --still
        Write-Host ""
        Write-Host "ABBRUCH: eine Seite der Landing zaehlt keine Besucher." -ForegroundColor Red
        Write-Host ""
        exit 1
    }
    Write-Host "   [ok] Besucherzaehlen auf allen Seiten der Landing (tools/landing-zaehlen-pruefen.mjs)"
}

# landing-kopf-e2-1 (Marcel 30.11.2026, Menue E2): ein Kopf fuer alle Landing-Seiten, geschrieben von tools/landing-kopf-schreiben.mjs.
if (Test-Path "tools\landing-kopf-schreiben.mjs") {
    $null = node tools/landing-kopf-schreiben.mjs --pruefen 2>&1
    if ($LASTEXITCODE -ne 0) {
        node tools/landing-kopf-schreiben.mjs --pruefen
        Write-Host ""
        Write-Host "ABBRUCH: der Kopf einer Landing-Seite weicht vom Baustein ab. Nicht von Hand aendern: node tools/landing-kopf-schreiben.mjs" -ForegroundColor Red
        Write-Host ""
        exit 1
    }
    Write-Host "   [ok] Landing-Kopf auf allen Seiten gleich (tools/landing-kopf-schreiben.mjs --pruefen)"
}

# --- 3b) v2176 - Register-Pflichtfelder gegen die Basislinie ----------
# Marcel am 13.10.2026: "sicherstellen, dass wir immer die notwendigen
# Felder ausfuellen und auch mit Quellen". Jeder Registersatz (Zins,
# Sachwertfaktor ...) muss Quelle, Jahrgang, Stichtag, Lizenz, Beleg mit
# Seite und beim Sachwertfaktor GND und Baupreisindex als Zahl tragen.
# Der Altbestand steht in tools/saat-basislinie.json - mehr als dort ist
# ein Abbruch, weniger ein Hinweis zum Senken.
if (Test-Path "tools\saat-pruefen.mjs") {
    $null = node tools/saat-pruefen.mjs --basislinie 2>&1
    if ($LASTEXITCODE -ne 0) {
        node tools/saat-pruefen.mjs --basislinie | Select-String "NEU|BASISLINIE|DECKUNG|FEHLT|KEINE"
        Write-Host ""
        Write-Host "ABBRUCH: ein Registersatz verletzt den Pflichtfeld-Vertrag." -ForegroundColor Red
        Write-Host "         node tools/saat-pruefen.mjs   (volle Liste je Satz)" -ForegroundColor Yellow
        Write-Host ""
        exit 1
    }
    Write-Host "   [ok] Register-Pflichtfelder (Basislinie)"
}

# v2580 - Wertermittlung am echten Rechenkern (Ertragswert, Sachwert, BWK,
# Barwert-/Abzinsungsfaktoren) gegen die amtlichen Anwendungsbeispiele
# (EW-RL, VW-RL, ImmoWertA), die Prompt-Testfaelle und die eingefrorenen
# Demo-Objekte. Marcel 21.10.2026: "wichtig ist, dass wir richtig mit den
# Werten rechnen". Ohne DB und ohne Netz; Rot = Abbruch.
if (Test-Path "tools\wertermittlung-pruefen.mjs") {
    $wert = node tools/wertermittlung-pruefen.mjs 2>&1
    if ($LASTEXITCODE -ne 0) {
        $wert | Select-Object -First 30
        Write-Host ""
        Write-Host "ABBRUCH: die Wertermittlung weicht von einem Anwendungsbeispiel oder Sollwert ab." -ForegroundColor Red
        Write-Host "         node tools/wertermittlung-pruefen.mjs --alle   (jeder Wert)" -ForegroundColor Yellow
        Write-Host ""
        exit 1
    }
    Write-Host "   [ok] Wertermittlung (amtliche Beispiele, Prompt-Faelle, Demo-Objekte)"
}

# v2545 - Kappungsgrenzen (Paragraf 558 Abs. 3 BGB) der Laender. Marcel am
# 20.10.2026: "vor dem 25.11. pruefen, ob Hessen verlaengert". Statt einer
# Erinnerung, die an einer Sitzung haengt, zeigt jedes Ausrollen die
# Verordnungen, die in 120 Tagen auslaufen. Fehler = Abbruch, Hinweis = gelb.
if (Test-Path "tools\kappungsgrenzen-pruefen.mjs") {
    $kapp = node tools/kappungsgrenzen-pruefen.mjs 2>&1
    if ($LASTEXITCODE -ne 0) {
        $kapp | Select-Object -Last 15
        Write-Host ""
        Write-Host "ABBRUCH: frontend/js/data/kappungsgrenzen.json verletzt den Vertrag." -ForegroundColor Red
        Write-Host ""
        exit 1
    }
    $kapp | Select-String "laeuft am" | ForEach-Object { Write-Host ("   [!] Kappung " + $_.Line.Trim()) -ForegroundColor Yellow }
    Write-Host "   [ok] Kappungsgrenzen-Liste"
}

# v3021 - Jahreswerte-Register (Steuertarif, Soli, AfA-Fristen, VPI, Baupreisindex,
# BWK, Angebotsabschlag ...). Marcel 28.10.2026: "jedes Jahr automatisch neu
# ermitteln, und das muessen wir auch bei den Steuerdaten machen". Rot = ein
# Wert ist ueberfaellig oder eine Spiegelstelle traegt einen anderen Wert;
# "bald faellig" (60 Tage) ist gelb und bricht nicht ab.
if (Test-Path "tools\jahreswerte-pruefen.mjs") {
    $jw = node tools/jahreswerte-pruefen.mjs 2>&1
    if ($LASTEXITCODE -ne 0) {
        $jw | Select-Object -Last 20
        Write-Host ""
        Write-Host "ABBRUCH: Jahreswert ueberfaellig oder Spiegelstellen ungleich." -ForegroundColor Red
        Write-Host "         node tools/jahreswerte-pruefen.mjs --alle   (Agent: .claude/agents/jahreswerte.md)" -ForegroundColor Yellow
        Write-Host ""
        exit 1
    }
    $jw | Select-String "^\[gelb\]" | ForEach-Object { Write-Host ("   [!] Jahreswert " + $_.Line.Substring(8).Trim()) -ForegroundColor Yellow }
    Write-Host "   [ok] Jahreswerte-Register"
}

# --- 4) Was geht raus? ------------------------------------------------
git fetch origin $ZWEIG --quiet
PruefeExit "git fetch"
$voraus = git rev-list --count "origin/$ZWEIG..HEAD"
PruefeExit "git rev-list"
$voraus = "$voraus".Trim()
if ($voraus -eq "0") {
    Write-Host "   [i]  Nichts Neues zu pushen - rolle nur den Server nach." -ForegroundColor Yellow
} else {
    Write-Host "   [i]  $voraus Commit(s) gehen raus:"
    git --no-pager log --oneline "origin/$ZWEIG..HEAD"
}

$standLokal = git rev-parse HEAD
PruefeExit "git rev-parse HEAD"
$standLokal = "$standLokal".Trim()

# --- 5) Push ----------------------------------------------------------
Write-Host ""
Write-Host "-> push nach GitHub" -ForegroundColor Cyan
git push origin $ZWEIG
PruefeExit "git push"

# --- 6) Pull auf dem Server ------------------------------------------
Write-Host ""
Write-Host "-> pull auf Staging" -ForegroundColor Cyan

# $fernSkript, NICHT $remote/$REMOTE - siehe Kopf. Erste Zeile
# ABSICHTLICH ein Kommentar, Begruendung: Punkt 1 im Kopf.
$fernSkript = @'
# dp-deploy-staging - erzeugt von tools/deploy-staging.ps1, nicht von Hand aendern
set -e
cd /opt/dealpilot

B=$(git rev-parse --abbrev-ref HEAD)
echo "   Server-Zweig: $B"
if [ "$B" != "staging" ]; then
  echo "   ABBRUCH: Server steht auf $B, erwartet staging."
  exit 1
fi

# Nur VERFOLGTE Aenderungen zaehlen. auto-save.js und patchesold/ sind
# dauerhaft unbekannt und duerfen den Deploy nicht blockieren.
DIRTY=$(git status --porcelain --untracked-files=no | wc -l)
if [ "$DIRTY" -gt 0 ]; then
  echo "   ABBRUCH: Server hat lokale Aenderungen an verfolgten Dateien:"
  git status --porcelain --untracked-files=no
  exit 1
fi

git pull --ff-only
echo "   AUSGEROLLT: $(git rev-parse --short HEAD)"
'@

# NICHT durch die PowerShell-Pipe - siehe Punkt 1 im Kopf.
# WriteAllText mit UTF8Encoding($false) schreibt die Bytes ohne BOM.
# Das -replace raeumt CR weg: seit die Datei im Repo liegt, checkt git sie
# mit CRLF aus, und bash stolpert ueber ein "then\r".
$tmpPfad = Join-Path $env:TEMP "dp-deploy-staging.sh"
$utf8    = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($tmpPfad, ($fernSkript -replace "`r", ""), $utf8)

scp -q $tmpPfad "${SERVER}:$FERNPFAD"
PruefeExit "scp des Remote-Skripts"

# Out-Host, NICHT bloss "ssh ...": ein nackter Aufruf schreibt in den
# Erfolgs-Stream, und Schritt 7 las diese Ausgabe mit. Alles, was nur
# angezeigt werden soll, geht deshalb direkt an den Host.
ssh $SERVER "bash $FERNPFAD" | Out-Host
PruefeExit "Ausrollen auf dem Server"

# --- 7) BEWEIS statt Behauptung --------------------------------------
#     Punkt 3 im Kopf: bis v2 musste der Serverstand von Hand nachgeprueft
#     werden. Das macht das Skript jetzt selbst.
#
#     Select-Object -Last 1: der Rueckgabewert ist die LETZTE Zeile. Ein
#     Login-Banner, eine motd oder eine Warnung des ssh-Clients wuerden
#     sonst mit im Vergleich landen.
# v1705e: VOLLER Hash, nicht --short.
#     Gemessen am 29.09.2026: der Server meldete 8f5aa70, lokal stand
#     8f5aa704 - DERSELBE Commit. `git rev-parse --short` kuerzt nur so
#     weit, wie es im JEWEILIGEN Repo eindeutig ist, und die beiden Repos
#     haben nicht dieselben Objekte. Der Deploy war erfolgreich, das
#     Skript meldete Abbruch.
#
#     > Ein Waechter, der bei Erfolg Alarm schlaegt, wird abgeschaltet -
#     > und dann faellt der echte Fall auch nicht mehr auf.
$standFern = ssh $SERVER "cd $REPOPFAD && git rev-parse HEAD" | Select-Object -Last 1
PruefeExit "Serverstand lesen"
$standFern = "$standFern".Trim()
if ($standFern -ne $standLokal) {
    Fail "Serverstand ist '$standFern', lokal steht '$standLokal'. Der Server hat NICHT uebernommen."
}
Write-Host "   [ok] Serverstand geprueft: $($standFern.Substring(0,10)) == lokal $($standLokal.Substring(0,10))" -ForegroundColor Green

# --- 8) v2396 - Register-Dateien gegen mb.param_modell ----------------
# Am 19.10.2026 lief die Verknuepfung an vier Stellen auseinander (DB-Wert
# ueber Datei-Sperre, Waisen nach URL-Wechsel, Feldverlust) und kein
# Pruefer sah es: saat-pruefen liest nur die Dateien. Der Abgleich liest
# die Tabelle (nur SELECT). NICHT blockierend - das Ausrollen ist an dieser
# Stelle schon geschehen -, aber laut: ROT und "nicht erreichbar" stehen
# in Rot da, nicht als Fussnote.
if (Test-Path "tools\register-db-abgleich.mjs") {
    $abgl = node tools/register-db-abgleich.mjs "--ssh=$SERVER" 2>&1
    $abglRc = $LASTEXITCODE
    if ($abglRc -eq 0) {
        Write-Host "   [ok] Register gegen Datenbank: sauber" -ForegroundColor Green
        $abgl | Select-String "DECKUNG" | Out-Host
    } elseif ($abglRc -eq 2) {
        Write-Host ""
        Write-Host "   [!!] REGISTER-ABGLEICH NICHT GELAUFEN: Datenbank nicht erreichbar." -ForegroundColor Red
        $abgl | Out-Host
        Write-Host "        node tools/register-db-abgleich.mjs --ssh=$SERVER" -ForegroundColor Yellow
    } else {
        Write-Host ""
        Write-Host "   [!!] REGISTER UND DATENBANK WEICHEN AB:" -ForegroundColor Red
        $abgl | Select-String "DECKUNG|ROT|ERGEBNIS" | Out-Host
        Write-Host "        node tools/register-db-abgleich.mjs --ssh=$SERVER --liste" -ForegroundColor Yellow
        Write-Host "        aufraeumen: docker exec dealpilot-mb-backend node /app/tools/register-saat.mjs --aufraeumen (vorher pg_dump)" -ForegroundColor Yellow
    }
}

Write-Host ""
Write-Host "Fertig. Im Browser Strg+Shift+R." -ForegroundColor Green
Write-Host ""

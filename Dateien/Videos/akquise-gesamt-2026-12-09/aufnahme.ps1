param([string]$Name, [int]$Sekunden = 900)
# Nimmt den Hauptbildschirm (DISPLAY1, 1920x1080) auf, Chrome im Vollbild (F11).
# Stoppen: Datei roh\STOP anlegen oder Sekunden abwarten (ffmpeg bekommt dann "q").
$ff = "C:\Users\ThinkPad\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.0.2-full_build\bin\ffmpeg.exe"
$d = "E:\DealPilot\repo\Dateien\Videos\akquise-gesamt-2026-12-09\roh"
$ziel = "$d\$Name"
Remove-Item "$d\STOP" -ErrorAction SilentlyContinue
$psi = New-Object System.Diagnostics.ProcessStartInfo
$psi.FileName = $ff
$psi.Arguments = "-hide_banner -loglevel error -y -f gdigrab -framerate 30 -offset_x 0 -offset_y 0 -video_size 1920x1080 -draw_mouse 1 -t $Sekunden -i desktop -c:v libx264 -preset veryfast -crf 20 -pix_fmt yuv420p `"$ziel`""
$psi.UseShellExecute = $false; $psi.RedirectStandardInput = $true
$p = [System.Diagnostics.Process]::Start($psi)
while (-not $p.HasExited) { if (Test-Path "$d\STOP") { $p.StandardInput.Write("q"); $p.StandardInput.Flush(); break }; Start-Sleep -Milliseconds 500 }
$p.WaitForExit()
if (Test-Path $ziel) { "fertig: $ziel  $([math]::Round((Get-Item $ziel).Length/1MB,1)) MB" } else { "FEHLER: keine Datei" }

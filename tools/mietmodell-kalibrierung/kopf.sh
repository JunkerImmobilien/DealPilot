#!/bin/bash
# kopf.sh ags seite muster: 6 Zeilen vor der ersten Zeile, die auf muster passt, plus diese und die letzte Datenzeile
cd /c/Users/ThinkPad/AppData/Local/Temp/claude/f8bb0012475d5c5f/63b13a37-20da-4fea-833d-f73ee964bf17/scratchpad/svpdf
awk -v p=$2 'BEGIN{RS="\f"} NR==p' $1.tbl | iconv -f latin1 -t utf-8 | grep -v "^\s*$" | grep -B6 -m1 -E "$3" | cut -c1-170

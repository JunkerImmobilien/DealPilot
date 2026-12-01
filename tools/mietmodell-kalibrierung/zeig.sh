#!/bin/bash
# zeig.sh ags [seite] [n]: ohne Seite → Seiten mit Basistabelle und Baujahr-Prozent
a=$1; cd /c/Users/ThinkPad/AppData/Local/Temp/claude/f8bb0012475d5c5f/63b13a37-20da-4fea-833d-f73ee964bf17/scratchpad/svpdf
if [ -z "$2" ]; then
 awk 'BEGIN{RS="\f"} { n=gsub(/[0-9],[0-9][0-9]/,"&"); if (n>=12 || /Baujahre|Baualtersklasse|Baujahresklasse/) print NR":"n }' $a.tbl | tr '\n' ' '; echo
else
 awk -v p=$2 'BEGIN{RS="\f"} NR==p' $a.tbl | grep -v "^\s*$" | iconv -f latin1 -t utf-8 | cut -c1-150 | grep -E "[0-9],[0-9]{1,2}|Baujahr|Baualter|Tabelle|Wohnfl|%" | head -${3:-26}
fi

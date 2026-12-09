const fs = require('fs');
const stil = require('E:/DealPilot/repo/.claude/worktrees/akquise-7140/backend/src/services/mcp/ansichtStil.js');
let t = fs.readFileSync(__dirname + '/vorlage.html', 'utf8');
t = t.replace('/*@@STIL_CSS@@*/', () => stil.CSS).replace('/*@@STIL_JS@@*/', () => stil.JS);
fs.writeFileSync('E:/DealPilot/repo/Dateien/Demos/akquise-ablauf-2026-12-09/demo.html', t);
console.log('ok', t.length);

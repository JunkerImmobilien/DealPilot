// gemeinsamer CDP-Zugang auf den eigenen Headless-Chrome (Port 9333)
export async function verbinde(){
  const tabs = await (await fetch('http://127.0.0.1:9333/json')).json();
  const t = tabs.find((x) => x.type === 'page');
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => ws.addEventListener('open', r));
  let id = 0; const o = new Map(); const hoerer=[];
  ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && o.has(m.id)) { o.get(m.id)(m); o.delete(m.id); } else if(m.method) hoerer.forEach(h=>h(m)); });
  const cdp = (method, params = {}) => new Promise((r) => { const i = ++id; o.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (x) => { const r = await cdp('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); return r.result && r.result.result ? r.result.result.value : r; };
  await cdp('Page.enable');
  return {ws,cdp,ev,hoerer,warte:(ms)=>new Promise(r=>setTimeout(r,ms))};
}

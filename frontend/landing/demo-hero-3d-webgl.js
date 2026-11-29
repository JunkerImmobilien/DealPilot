/* demo-hero-3d-webgl-1 (H1, 29.11.2026) · Variante B: echtes 3D mit three.js 0.160.0 (jsdelivr, feste Version, Importmap im HTML).
   Marcel 29.11.2026: „Kannst du bei der Demo den Laptop so grafisch darstellen, dass er echt wirkt?“
   Kein fremdes Modell: der Laptop ist aus abgerundeten Boxen (RoundedBoxGeometry) gebaut, Material PBR
   (Aluminium in Space-Grau, Glas, Tastatur als CanvasTexture), Licht aus RoomEnvironment plus goldener Kantenlicht.
   Damit gibt es keine Lizenzfrage (keine fremde Datei, three.js selbst steht unter MIT).
   Bildschirm: das bestehende Bildschirm-HTML (#lpSchirm mit iframe demo-hero-3d-screen.html und dem Video) als
   CSS3DObject exakt auf der Glasfläche, dieselbe Kamera wie WebGL. Der Riss misst in seinem eigenen Dokument richtig.
   Rückfall: kein WebGL, schwaches Gerät (≤ 2 Kerne, ≤ 2 GB, Datensparmodus) oder Fehler beim Laden → Variante A (Foto).
   ?standbild=1 rendert nur das Studiofoto für Variante A (großer Boden, schwarzer Bildschirm) und legt die
   Bildschirm-Ecken in window.__ecken ab (so ist assets/demo-hero-3d/laptop-studio-*.webp entstanden). */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CSS3DRenderer, CSS3DObject } from 'three/addons/renderers/CSS3DRenderer.js';

const t0 = performance.now();
const STANDBILD = /[?&]standbild=1\b/.test(location.search);
const ruhig = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

export const MASSE = { W: 31, baseD: 21.5, baseH: 1.25, lidH: 20.4, lidT: 0.5, SW: 28.4, SH: 28.4 / 1.6, schirmY: 10.55, AUF: -0.2 };

function tastenTextur() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 400;
  const g = c.getContext('2d');
  g.fillStyle = '#0c0c0d'; g.fillRect(0, 0, c.width, c.height);
  const reihen = [14, 14, 14, 13, 12, 10], pad = 10, h = (c.height - pad * 7) / 6;
  reihen.forEach((n, r) => {
    const w = (c.width - pad * (n + 1)) / n;
    for (let i = 0; i < n; i++) {
      let x = pad + i * (w + pad), ww = w;
      if (r === 5 && i === 4) ww = w * 4.6;   /* Leertaste */
      if (r === 5 && i > 4) x += w * 3.6 + pad * 3.6;
      if (r === 5 && i > 4 && x + ww > c.width - pad) continue;
      const y = pad + r * (h + pad);
      const grd = g.createLinearGradient(0, y, 0, y + h); grd.addColorStop(0, '#2a2a2d'); grd.addColorStop(1, '#1b1b1d');
      g.fillStyle = grd; g.beginPath(); g.roundRect(x, y, ww, h, 7); g.fill();
    }
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function schattenTextur() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), grd = g.createRadialGradient(128, 128, 10, 128, 128, 128);
  grd.addColorStop(0, 'rgba(0,0,0,.85)'); grd.addColorStop(.55, 'rgba(0,0,0,.45)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}
/* fein gebürstetes Aluminium: Rauheit-Karte mit waagrechten Strichen */
function buerstTextur() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d'); g.fillStyle = '#7a7a7a'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) { const y = Math.random() * 512, a = Math.random() * .12; g.fillStyle = `rgba(${Math.random() > .5 ? 255 : 0},${Math.random() > .5 ? 255 : 0},${Math.random() > .5 ? 255 : 0},${a})`; g.fillRect(0, y, 512, .6 + Math.random()); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); return t;
}

export function baueLaptop(host, opt = {}) {
  const M = MASSE;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: !!opt.boden, powerPreference: 'high-performance' });
  renderer.setPixelRatio(opt.pixelRatio || Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  host.appendChild(renderer.domElement);

  const szene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  szene.environment = pm.fromScene(new RoomEnvironment(renderer), 0.04).texture;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const kamera = new THREE.PerspectiveCamera(opt.fov || 24, 1, 1, 500);
  kamera.position.set(-17, 20, 64); kamera.lookAt(0, 8.6, 0);

  /* Licht: weich von vorn links, goldene Kante von hinten rechts (Marke) */
  const key = new THREE.DirectionalLight('#fff6e8', 1.9); key.position.set(-6, 46, 8); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 9; key.shadow.blurSamples = 20; key.shadow.bias = -.0004;
  Object.assign(key.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 120 }); szene.add(key);
  const gold = new THREE.SpotLight('#E8CC7A', 1500, 130, .5, .95, 1.3); gold.position.set(30, 30, -46); gold.target.position.set(2, 12, -16); szene.add(gold.target); szene.add(gold);   /* goldene Kante */
  const fuell = new THREE.DirectionalLight('#9fb0c8', .35); fuell.position.set(30, 10, 40); szene.add(fuell);

  const alu = new THREE.MeshPhysicalMaterial({ color: '#4a4b4f', metalness: 1, roughness: .34, roughnessMap: buerstTextur(), clearcoat: .2, clearcoatRoughness: .45, envMapIntensity: .55 });
  const kante = new THREE.MeshPhysicalMaterial({ color: '#6b6c70', metalness: 1, roughness: .22, envMapIntensity: 1.3 });

  const wurzel = new THREE.Group(); szene.add(wurzel);
  const basis = new THREE.Mesh(new RoundedBoxGeometry(M.W, M.baseH, M.baseD, 6, .55), alu);
  basis.position.y = M.baseH / 2; basis.castShadow = true; wurzel.add(basis);
  const tasten = new THREE.Mesh(new THREE.PlaneGeometry(M.W * .86, M.baseD * .42), new THREE.MeshStandardMaterial({ map: tastenTextur(), color: '#8a8a8a', roughness: .9, metalness: 0, envMapIntensity: .2 }));
  tasten.rotation.x = -Math.PI / 2; tasten.position.set(0, M.baseH + .012, -M.baseD * .13); wurzel.add(tasten);
  const pad = new THREE.Mesh(new RoundedBoxGeometry(M.W * .37, .04, M.baseD * .31, 4, .02), new THREE.MeshPhysicalMaterial({ color: '#3d3e42', metalness: .9, roughness: .28, clearcoat: .5, envMapIntensity: .5 }));
  pad.position.set(0, M.baseH + .005, M.baseD * .26); wurzel.add(pad);
  /* Schliff an der Vorderkante (Daumenmulde) als heller Strich */
  const mulde = new THREE.Mesh(new THREE.BoxGeometry(5, .05, .3), kante); mulde.position.set(0, M.baseH - .02, M.baseD / 2 - .05); wurzel.add(mulde);

  /* Deckel: Gelenk an der Hinterkante der Basis. zu = +90° (liegt auf), auf = M.AUF (leicht nach hinten) */
  const gelenk = new THREE.Group(); gelenk.position.set(0, M.baseH, -M.baseD / 2 + .35); wurzel.add(gelenk);
  const deckel = new THREE.Mesh(new RoundedBoxGeometry(M.W, M.lidH, M.lidT, 6, .24), alu);
  deckel.position.set(0, M.lidH / 2, 0); deckel.castShadow = true; gelenk.add(deckel);
  const rahmen = new THREE.Mesh(new THREE.PlaneGeometry(M.W - .5, M.lidH - .45), new THREE.MeshPhysicalMaterial({ color: '#030303', roughness: .2, metalness: 0, clearcoat: .6, clearcoatRoughness: .2, envMapIntensity: .5 }));
  rahmen.position.set(0, M.lidH / 2, M.lidT / 2 + .01); gelenk.add(rahmen);
  const glas = new THREE.Mesh(new THREE.PlaneGeometry(M.SW, M.SH), new THREE.MeshPhysicalMaterial({ color: '#000000', roughness: .22, metalness: 0, clearcoat: .5, clearcoatRoughness: .25, envMapIntensity: .45 }));
  glas.position.set(0, M.schirmY, M.lidT / 2 + .02); gelenk.add(glas);
  const kam = new THREE.Mesh(new THREE.CircleGeometry(.14, 20), new THREE.MeshStandardMaterial({ color: '#1d2730', roughness: .2 }));
  kam.position.set(0, M.lidH - .55, M.lidT / 2 + .02); gelenk.add(kam);

  /* Kontaktschatten */
  const schatten = new THREE.Mesh(new THREE.PlaneGeometry(M.W * 1.9, M.baseD * 2.1), new THREE.MeshBasicMaterial({ map: schattenTextur(), transparent: true, depthWrite: false }));
  schatten.rotation.x = -Math.PI / 2; schatten.position.y = .01; wurzel.add(schatten);
  const nah = new THREE.Mesh(new THREE.PlaneGeometry(M.W * 1.12, M.baseD * 1.16), new THREE.MeshBasicMaterial({ map: schattenTextur(), transparent: true, opacity: .95, depthWrite: false }));
  nah.rotation.x = -Math.PI / 2; nah.position.y = .015; wurzel.add(nah);
  if (opt.boden) {
    /* Schattenfänger: durchsichtiger Boden, der nur den Schatten zeigt (Bild mit Alphakanal, die Seite liefert den Grund) */
    const boden = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ opacity: .55 }));
    boden.rotation.x = -Math.PI / 2; boden.position.y = -.001; boden.receiveShadow = true; szene.add(boden);
    schatten.position.y = .02; schatten.renderOrder = 2;
  }

  function groesse(w, h) { renderer.setSize(w, h, false); renderer.domElement.style.width = w + 'px'; renderer.domElement.style.height = h + 'px'; kamera.aspect = w / h; kamera.updateProjectionMatrix(); }
  function ecken() {
    /* Bildschirm-Ecken in Pixeln (oben links, oben rechts, unten rechts, unten links) */
    szene.updateMatrixWorld(true);
    const s = renderer.getSize(new THREE.Vector2());
    return [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, y]) => {
      const v = new THREE.Vector3(x * M.SW / 2, M.schirmY + y * M.SH / 2, M.lidT / 2 + .03).applyMatrix4(gelenk.matrixWorld).project(kamera);
      return [+((v.x + 1) / 2 * s.x).toFixed(1), +((1 - v.y) / 2 * s.y).toFixed(1)];
    });
  }
  return { renderer, szene, kamera, wurzel, gelenk, groesse, ecken, render: () => renderer.render(szene, kamera) };
}

/* ══ Standbild für Variante A ═════════════════════════════════════════ */
if (STANDBILD) {
  const host = document.getElementById('standbild') || document.body;
  const L = baueLaptop(host, { boden: true, pixelRatio: 1, fov: 22 });
  const W = 2400, H = 1500; L.groesse(W, H);
  L.kamera.position.set(-20, 21, 96); L.kamera.lookAt(-1, 7.6, 0);
  L.gelenk.rotation.x = MASSE.AUF; L.wurzel.rotation.y = .28;
  L.render(); L.render();
  window.__ecken = L.ecken(); window.__bild = L.renderer.domElement.toDataURL('image/png');
  window.__fertig = true;
}

/* ══ Live: Hero mit WebGL-Laptop und CSS3D-Bildschirm ═════════════════ */
export function starteLive() {
  const buehne = document.getElementById('glBuehne'), schirm = document.getElementById('lpSchirm');
  if (!buehne || !schirm) return false;
  const L = baueLaptop(buehne);
  const css = new CSS3DRenderer(); css.domElement.className = 'gl-css'; buehne.appendChild(css.domElement);
  /* #lpSchirm wandert auf die Glasfläche: 1240 × 775 px, skaliert auf SW Zentimeter */
  schirm.classList.add('gl-schirm'); schirm.style.width = '1240px'; schirm.style.height = '775px';
  const obj = new CSS3DObject(schirm); obj.scale.setScalar(MASSE.SW / 1240);
  obj.position.set(0, MASSE.schirmY, MASSE.lidT / 2 + .04); L.gelenk.add(obj);
  const ZU = Math.PI / 2;
  L.gelenk.rotation.x = ruhig ? MASSE.AUF : ZU;
  let w = 0, h = 0, ziel = { ry: .26, rx: 0 }, ist = { ry: .5, rx: .06 }, auf = ruhig ? 1 : 0, aufStart = performance.now() + 300, imBlick = true, ersteZeit = null;
  if (ruhig) ist = { ry: ziel.ry, rx: 0 };
  function groesse() {
    w = buehne.clientWidth; h = buehne.clientHeight; if (!w || !h) return;
    L.groesse(w, h); css.setSize(w, h);
    /* Kameraabstand so, dass der Laptop die Bühne füllt */
    const abst = 64 * Math.max(1, 1.25 / (w / h));
    L.kamera.position.set(-17 * abst / 64, 20 * abst / 64, abst); L.kamera.lookAt(0, 8.6, 0);
  }
  if ('ResizeObserver' in window) new ResizeObserver(groesse).observe(buehne); groesse();
  if (!ruhig) {
    buehne.closest('.h3-hero').addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') return;
      const r = buehne.getBoundingClientRect(); ziel.ry = .26 + ((e.clientX - r.left) / r.width - .5) * .32; ziel.rx = ((e.clientY - r.top) / r.height - .5) * .1;
    });
    buehne.closest('.h3-hero').addEventListener('pointerleave', () => { ziel.ry = .26; ziel.rx = 0; });
  }
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { imBlick = es[0].isIntersecting; }, { threshold: .05 }).observe(buehne);
  function feder(x) { const c = 1.25; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); }   /* leichtes Überschwingen */
  function bild(t) {
    requestAnimationFrame(bild);
    if (!imBlick || document.hidden) return;
    if (auf < 1) auf = Math.max(0, Math.min(1, (t - aufStart) / 1700));
    const a = ruhig ? 1 : feder(auf);
    L.gelenk.rotation.x = ZU + (MASSE.AUF - ZU) * a;
    /* Bildschirm erst sichtbar, wenn der Deckel weit genug offen ist (CSS3D liegt über dem WebGL-Bild) */
    schirm.style.opacity = Math.max(0, Math.min(1, (a - .55) / .3)).toFixed(3);
    ist.ry += (ziel.ry - ist.ry) * .06; ist.rx += (ziel.rx - ist.rx) * .06;
    L.wurzel.rotation.y = ist.ry; L.wurzel.rotation.x = ist.rx;
    L.render(); css.render(L.szene, L.kamera);
    if (ersteZeit === null) { ersteZeit = performance.now() - t0; window.__glZeit = Math.round(ersteZeit); console.info('[demo-hero-3d-webgl] erstes Bild nach ' + window.__glZeit + ' ms'); }
  }
  requestAnimationFrame(bild);
  return true;
}

// =====================================================================================================
// Biblioteca de modelos genéricos para os temas (lote 2027-01-01: carrinho, pasta de dente, liquidificador,
// cortador de grama). Tudo em metros, sem marca/logo/rótulo. Importe com: import * as L from "./_lib.js";
// =====================================================================================================
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export const lerp = (a, b, k) => a + (b - a) * k;
export const ease = k => k * k * (3 - 2 * k);
export const clamp01 = k => Math.min(1, Math.max(0, k));
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export function mat(color, rough = .6, metal = 0, extra = {}) { return new THREE.MeshStandardMaterial(Object.assign({ color, roughness: rough, metalness: metal }, extra)); }
export function rbox(w, h, d, r = .01, seg = 2) { return new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4)); }
export function sombras(g, cast = true, recv = true) { g.traverse(o => { if (o.isMesh) { o.castShadow = cast; o.receiveShadow = recv; } }); return g; }
export function dyn(g) { g.userData.dynamic = true; g.traverse(o => { o.userData.dynamic = true; }); return g; }

// ---------- juntar geometrias por material ----------
export class Pack {
  constructor() { this.by = new Map(); }
  add(geo, m, M4) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (M4) g.applyMatrix4(M4);
    if (!this.by.has(m)) this.by.set(m, []); this.by.get(m).push(g); return this;
  }
  at(geo, m, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) {
    const M = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), typeof s === "number" ? V(s, s, s) : s);
    return this.add(geo, m, M);
  }
  // barra (cilindro) entre dois pontos
  bar(a, b, r, m, seg = 6) {
    a = Array.isArray(a) ? V(...a) : a; b = Array.isArray(b) ? V(...b) : b;
    const d = b.clone().sub(a), L = d.length(); if (L < 1e-5) return this;
    const geo = new THREE.CylinderGeometry(r, r, L, seg, 1, true);
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize());
    return this.add(geo, m, new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(.5), q, V(1, 1, 1)));
  }
  flush(parent, name = "pack") {
    for (const [m, list] of this.by) { const mesh = new THREE.Mesh(mergeGeometries(list), m); mesh.name = name; mesh.castShadow = !m.transparent; mesh.receiveShadow = true; parent.add(mesh); }
    this.by.clear(); return parent;
  }
}

const M = {}; // materiais compartilhados
function mats() {
  if (M.cromo) return M;
  M.cromo = mat("#d9dde3", .22, 1, { envMapIntensity: 1.6 });
  M.aco = mat("#b9bec6", .35, 1, { envMapIntensity: 1.3 });
  M.borracha = mat("#1c1c1f", .85);
  M.vermelho = mat("#c8262b", .4, 0, { envMapIntensity: 1.1 });
  M.madeira = mat("#a46a35", .62); M.madeira2 = mat("#7a4a22", .66);
  M.branco = mat("#f3f3f5", .35); M.azul = mat("#2a6fd8", .35);
  M.vidro = new THREE.MeshPhysicalMaterial({ color: "#dff2f7", roughness: .04, metalness: 0, transparent: true, opacity: .28, envMapIntensity: 2, clearcoat: 1, depthWrite: false });
  M.gelo = new THREE.MeshPhysicalMaterial({ color: "#eef9ff", roughness: .12, transparent: true, opacity: .75, envMapIntensity: 1.8, clearcoat: 1 });
  M.porcelana = mat("#f4f1ea", .18, 0, { envMapIntensity: 1.3 });
  M.verde = mat("#2f7a3a", .55); M.ferro = mat("#3a3c40", .55, .8); M.ferroVerde = mat("#2f5a3a", .5, .5);
  return M;
}
export { mats };

// ---------- roda / rodízio ----------
function rodizio(P, x, y, z, m) { // rodinha de carrinho: garfo + roda de borracha de 12 cm
  const r = .06; const w = new THREE.CylinderGeometry(r, r, .035, 16); w.rotateX(Math.PI / 2);
  P.add(w, m.borracha, new THREE.Matrix4().makeTranslation(x, y + r, z));
  const hub = new THREE.CylinderGeometry(.025, .025, .04, 10); hub.rotateX(Math.PI / 2);
  P.add(hub, m.cromo, new THREE.Matrix4().makeTranslation(x, y + r, z));
  P.bar([x, y + r, z - .025], [x, y + .16, z - .025], .006, m.cromo); P.bar([x, y + r, z + .025], [x, y + .16, z + .025], .006, m.cromo);
}

// ---------- carrinho de supermercado (frente em +x, alça em -x), ~1,0 m de altura ----------
export function makeCarrinho({ alca = "#c8262b" } = {}) {
  const m = mats(), P = new Pack(), g = new THREE.Group(); g.name = "carrinho";
  const alcaM = mat(alca, .4);
  // cesto: topo (y 1.0) de x -.45 a .45, z ±.28; fundo (y .58) de x -.33 a .42, z ±.24
  const yT = 1.0, yB = .58;
  const topo = (k, s) => V(lerp(-.45, .45, k), yT, s * .28), fundo = (k, s) => V(lerp(-.33, .42, k), yB, s * .24);
  const rw = .0035;
  for (let i = 0; i <= 12; i++) { const k = i / 12; for (const s of [-1, 1]) P.bar(topo(k, s), fundo(k, s), rw, m.cromo); } // verticais nas laterais
  for (let j = 0; j <= 7; j++) { const k = j / 7, z = lerp(-1, 1, k); P.bar(V(.45, yT, z * .28), V(.42, yB, z * .24), rw, m.cromo); P.bar(V(-.45, yT, z * .28), V(-.33, yB, z * .24), rw, m.cromo); } // frente e trás
  for (let h = 0; h <= 5; h++) { // anéis horizontais
    const k = h / 5, y = lerp(yB, yT, k), x0 = lerp(-.33, -.45, k), x1 = lerp(.42, .45, k), zz = lerp(.24, .28, k), r = h === 5 || h === 0 ? .006 : rw;
    P.bar([x0, y, -zz], [x1, y, -zz], r, m.cromo); P.bar([x0, y, zz], [x1, y, zz], r, m.cromo);
    P.bar([x0, y, -zz], [x0, y, zz], r, m.cromo); P.bar([x1, y, -zz], [x1, y, zz], r, m.cromo);
  }
  for (let i = 0; i <= 10; i++) { const z = lerp(-.24, .24, i / 10); P.bar([-.33, yB, z], [.42, yB, z], rw, m.cromo); } // fundo gradeado
  // chassi: tubos da alça até as rodas
  for (const s of [-1, 1]) {
    P.bar([-.5, 1.06, s * .27], [-.38, .16, s * .22], .011, m.cromo);          // perna de trás
    P.bar([-.38, .16, s * .22], [.42, .16, s * .17], .011, m.cromo);           // base
    P.bar([.42, .16, s * .17], [.40, yB, s * .2], .009, m.cromo);              // perna da frente
    P.bar([-.38, .3, s * .22], [.4, .3, s * .18], .005, m.cromo);              // prateleira de baixo
  }
  for (let i = 0; i <= 6; i++) { const z = lerp(-.19, .19, i / 6); P.bar([-.36, .3, z], [.4, .3, z * .92], .004, m.cromo); }
  P.bar([-.38, .16, -.22], [-.38, .16, .22], .011, m.cromo); P.bar([.42, .16, -.17], [.42, .16, .17], .011, m.cromo);
  const grip = new THREE.CylinderGeometry(.018, .018, .56, 14); grip.rotateX(Math.PI / 2);
  P.add(grip, alcaM, new THREE.Matrix4().makeTranslation(-.52, 1.07, 0));
  for (const [x, z] of [[-.38, -.22], [-.38, .22], [.42, -.17], [.42, .17]]) rodizio(P, x, 0, z, m);
  P.flush(g, "carrinho");
  return sombras(g);
}

// ---------- cesta de arame (cestinha de mão ou do protótipo) ----------
export function makeCesta({ w = .42, d = .3, h = .2, alca = true, cor = "#c8ccd2" } = {}) {
  const m = mats(), P = new Pack(), g = new THREE.Group(); const am = mat(cor, .3, 1, { envMapIntensity: 1.4 }); const r = .003;
  for (let hh = 0; hh <= 3; hh++) { const y = h * hh / 3, s = 1 - .08 * (1 - hh / 3); const x = w / 2 * s, z = d / 2 * s;
    P.bar([-x, y, -z], [x, y, -z], r * 1.4, am); P.bar([-x, y, z], [x, y, z], r * 1.4, am); P.bar([-x, y, -z], [-x, y, z], r * 1.4, am); P.bar([x, y, -z], [x, y, z], r * 1.4, am); }
  const x0 = w / 2 * .92, z0 = d / 2 * .92;
  for (let i = 0; i <= 8; i++) { const x = lerp(-1, 1, i / 8); P.bar([x * x0, 0, -z0], [x * w / 2, h, -d / 2], r, am); P.bar([x * x0, 0, z0], [x * w / 2, h, d / 2], r, am); P.bar([x * x0, 0, -z0], [x * x0, 0, z0], r, am); }
  for (let i = 0; i <= 5; i++) { const z = lerp(-1, 1, i / 5); P.bar([-x0, 0, z * z0], [-w / 2, h, z * d / 2], r, am); P.bar([x0, 0, z * z0], [w / 2, h, z * d / 2], r, am); }
  if (alca) { const c = new THREE.TorusGeometry(w * .32, .005, 6, 24, Math.PI); P.add(c, am, new THREE.Matrix4().makeTranslation(0, h, 0)); }
  P.flush(g, "cesta"); return sombras(g);
}

// ---------- mercadorias genéricas (caixinhas, latas, frutas) ----------
export function makeCompras(R, n = 10, area = [.36, .24], cores = ["#d9453a", "#f2b233", "#3d8fd6", "#5aa845", "#f0e6cf", "#8e5bc9"]) {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const c = cores[i % cores.length], t = i % 3; let me;
    if (t === 0) { me = new THREE.Mesh(rbox(.07 + R() * .05, .1 + R() * .08, .05 + R() * .03, .006), mat(c, .5)); me.position.y = .07; }
    else if (t === 1) { me = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, .1, 18), mat(c, .3, .6)); me.position.y = .05; }
    else { me = new THREE.Mesh(new THREE.SphereGeometry(.04, 16, 12), mat(i % 2 ? "#e2472c" : "#f5c242", .45)); me.position.y = .04; }
    me.position.x = (R() - .5) * area[0]; me.position.z = (R() - .5) * area[1]; me.position.y += Math.floor(i / 6) * .09; me.rotation.y = R() * 3; g.add(me);
  }
  return sombras(g);
}

// ---------- cadeira dobrável de madeira (frente em +z), ~0,8 m ----------
export function makeCadeira({ rodas = true } = {}) {
  const m = mats(), P = new Pack(), g = new THREE.Group();
  const perna = (a, b) => P.add(rbox(.035, a.distanceTo(b), .022, .006), m.madeira, (() => { const d = b.clone().sub(a); const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()); return new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(.5), q, V(1, 1, 1)); })());
  for (const s of [-1, 1]) {
    perna(V(s * .2, .05, -.2), V(s * .2, .82, .05));  // perna de trás que sobe até o encosto
    perna(V(s * .19, .05, .2), V(s * .19, .45, -.12)); // perna da frente (X)
  }
  for (let i = 0; i < 5; i++) P.at(rbox(.42, .018, .065, .005), m.madeira2, 0, .45, -.13 + i * .07); // ripas do assento
  P.at(rbox(.42, .1, .02, .006), m.madeira2, 0, .74, -.03, -.35); // encosto
  P.at(rbox(.4, .022, .022, .004), m.madeira, 0, .14, -.18); P.at(rbox(.4, .022, .022, .004), m.madeira, 0, .14, .18);
  if (rodas) for (const [x, z] of [[-.2, -.2], [.2, -.2], [-.19, .2], [.19, .2]]) {
    const w = new THREE.CylinderGeometry(.045, .045, .03, 14); w.rotateZ(Math.PI / 2); P.add(w, m.borracha, new THREE.Matrix4().makeTranslation(x, .045, z));
    P.bar([x, .045, z], [x, .09, z], .006, m.cromo);
  }
  P.flush(g, "cadeira"); return sombras(g);
}

// ---------- carrinho de bebê antigo (frente em +x) ----------
export function makeCarrinhoBebe(cor = "#2d3e5c") {
  const m = mats(), g = new THREE.Group(), c = mat(cor, .55);
  const corpo = new THREE.Mesh(rbox(.75, .3, .42, .08, 3), c); corpo.position.y = .62; g.add(corpo);
  const capota = new THREE.Mesh(new THREE.SphereGeometry(.23, 20, 12, 0, Math.PI, 0, Math.PI / 2), c); capota.rotation.set(0, Math.PI / 2, 0); capota.scale.set(1, 1.2, 1); capota.position.set(-.2, .77, 0); g.add(capota);
  const P = new Pack();
  for (const [x, z] of [[-.28, -.24], [-.28, .24], [.28, -.24], [.28, .24]]) {
    const r = .17, t = new THREE.TorusGeometry(r, .012, 6, 24); P.add(t, m.borracha, new THREE.Matrix4().makeTranslation(x, r, z));
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; P.bar([x, r, z], [x + Math.cos(a) * r, r + Math.sin(a) * r, z], .003, m.cromo); }
    P.bar([x, r, z], [x * .6, .5, z * .8], .008, m.cromo);
  }
  P.bar([-.37, .7, -.18], [-.62, 1.0, -.18], .01, m.cromo); P.bar([-.37, .7, .18], [-.62, 1.0, .18], .01, m.cromo); P.bar([-.62, 1.0, -.2], [-.62, 1.0, .2], .014, m.borracha);
  P.flush(g, "bebe"); return sombras(g);
}

// ---------- tubo de pasta de dente (eixo em +x: fundo em x=0, bico em x=.17) ----------
// aperto(k): 0..1 achata o meio. Faixa azul genérica, sem texto.
export function makeTubo({ cor = "#f3f3f5", faixa = "#2a6fd8", tampa = "#2a6fd8", comp = .16, raio = .02, metal = false } = {}) {
  const m = mats(), g = new THREE.Group(); g.name = "tubo";
  const segX = 40, segA = 24;
  const geo = new THREE.CylinderGeometry(1, 1, 1, segA, segX, true); geo.rotateZ(-Math.PI / 2); geo.translate(.5, 0, 0);
  const base = geo.attributes.position.array.slice();
  const cmat = metal ? mat(cor, .3, .9, { envMapIntensity: 1.4 }) : new THREE.MeshPhysicalMaterial({ color: cor, roughness: .3, clearcoat: .6, envMapIntensity: 1.2 });
  // faixa: textura de canvas (uv.x ao longo do tubo? no Cylinder girado, uv.y vai ao longo)
  const cv = document.createElement("canvas"); cv.width = 64; cv.height = 256; const c2 = cv.getContext("2d");
  c2.fillStyle = cor; c2.fillRect(0, 0, 64, 256); c2.fillStyle = faixa; c2.fillRect(0, 90, 64, 60); c2.fillRect(0, 170, 64, 10);
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; cmat.map = tx; cmat.color.set("#ffffff");
  const corpo = new THREE.Mesh(geo, cmat); g.add(corpo);
  const shape = (k) => { // perfil: x em 0..1 ao longo; fundo achatado (selado), bico redondo
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const u = base[i * 3], y0 = base[i * 3 + 1], z0 = base[i * 3 + 2];
      const flat = clamp01(1 - u / .22); // perto do fundo vira chapa
      const sq = k * Math.exp(-((u - .55) ** 2) / .03);    // aperto no meio
      const sy = raio * (1 - .85 * flat) * (1 - .55 * sq), sz = raio * (1 + .45 * flat) * (1 + .15 * sq);
      const taper = u > .9 ? 1 - (u - .9) * 4 : 1;
      pos.setXYZ(i, u * comp, y0 * sy * taper, z0 * sz * taper);
    }
    pos.needsUpdate = true; geo.computeVertexNormals();
  };
  shape(0);
  const selo = new THREE.Mesh(rbox(.012, .006, raio * 2.9, .002), cmat); selo.position.set(.004, 0, 0); g.add(selo);
  const bico = new THREE.Mesh(new THREE.CylinderGeometry(.006, .009, .014, 14), cmat); bico.rotation.z = -Math.PI / 2; bico.position.set(comp + .006, 0, 0); g.add(bico);
  const tp = new THREE.Mesh(new THREE.CylinderGeometry(.011, .012, .018, 18), mat(tampa, .35)); tp.rotation.z = -Math.PI / 2; tp.position.set(comp + .02, 0, 0); g.add(tp);
  g.userData = { shape, tampa: tp, comp, bicoX: comp + .013 };
  return sombras(g);
}

// fio de pasta (TubeGeometry numa curva) que cresce com k
export function makeFioPasta({ cor1 = "#f7f7fa", raio = .0045 } = {}) {
  const g = new THREE.Group(); const m1 = new THREE.MeshPhysicalMaterial({ color: cor1, roughness: .25, clearcoat: .8, envMapIntensity: 1.2 });
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), m1); mesh.castShadow = true; g.add(mesh);
  g.userData.set = (pts, k) => { // pts: array de Vector3 (curva completa); k 0..1 quanto já saiu
    const n = Math.max(2, Math.round(pts.length * clamp01(k))); if (k <= .02) { mesh.visible = false; return; } mesh.visible = true;
    const curve = new THREE.CatmullRomCurve3(pts.slice(0, n));
    mesh.geometry.dispose(); mesh.geometry = new THREE.TubeGeometry(curve, n * 3, raio, 10, false);
  };
  return g;
}

// ---------- escova de dente (cabo em -x, cabeça em +x, cerdas para +y) ----------
export function makeEscova(cor = "#2a9bd8") {
  const m = mats(), g = new THREE.Group(), cm = new THREE.MeshPhysicalMaterial({ color: cor, roughness: .2, clearcoat: 1, transmission: 0, envMapIntensity: 1.3 });
  const cabo = new THREE.Mesh(rbox(.17, .011, .016, .005), cm); cabo.position.x = -.02; g.add(cabo);
  const cab = new THREE.Mesh(rbox(.032, .008, .014, .004), cm); cab.position.set(.078, .001, 0); g.add(cab);
  const P = new Pack(), cer = mat("#f4f6fa", .5);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) P.at(new THREE.CylinderGeometry(.0018, .0018, .012, 5), cer, .066 + i * .005, .011, -.004 + j * .004);
  P.flush(g, "cerdas");
  return sombras(g);
}

// ---------- pote de porcelana com tampa (pasta antiga) ----------
export function makePote() {
  const m = mats(), g = new THREE.Group();
  const pts = [[0, 0], [.045, 0], [.05, .005], [.052, .05], [.048, .056], [0, .056]].map(p => new THREE.Vector2(...p));
  const c = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), m.porcelana); g.add(c);
  const pasta = new THREE.Mesh(new THREE.CylinderGeometry(.046, .046, .004, 32), mat("#e9dcc7", .7)); pasta.position.y = .054; g.add(pasta);
  const fr = new THREE.Mesh(new THREE.TorusGeometry(.05, .003, 6, 40), mat("#2f5aa8", .3)); fr.rotation.x = Math.PI / 2; fr.position.y = .035; g.add(fr);
  const tpts = [[0, .022], [.03, .02], [.048, .01], [.053, .003], [.053, 0], [0, 0]].map(p => new THREE.Vector2(...p));
  const tampa = new THREE.Mesh(new THREE.LatheGeometry(tpts, 40), m.porcelana); tampa.position.y = .057; g.add(tampa);
  const fr2 = new THREE.Mesh(new THREE.TorusGeometry(.03, .0025, 6, 32), mat("#2f5aa8", .3)); fr2.rotation.x = Math.PI / 2; fr2.position.y = .019; tampa.add(fr2);
  g.userData.tampa = tampa; return sombras(g);
}

// ---------- bexiga de porco com tinta (bolsinha amarrada com barbante) ----------
export function makeBexiga(cor = "#c98a7a") {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.SphereGeometry(.04, 24, 16), new THREE.MeshPhysicalMaterial({ color: cor, roughness: .45, clearcoat: .4, sheen: .5, envMapIntensity: 1.1 }));
  b.scale.set(1, .85, 1); b.position.y = .034; g.add(b);
  const pesc = new THREE.Mesh(new THREE.ConeGeometry(.016, .04, 12), b.material); pesc.position.y = .078; g.add(pesc);
  const bar = new THREE.Mesh(new THREE.TorusGeometry(.009, .0022, 6, 16), mat("#d9c9a0", .9)); bar.rotation.x = Math.PI / 2; bar.position.y = .074; g.add(bar);
  const rabo = new THREE.Mesh(new THREE.ConeGeometry(.012, .018, 10), b.material); rabo.position.y = .104; rabo.rotation.x = Math.PI; g.add(rabo);
  return sombras(g);
}

// ---------- cavalete com tela ----------
export function makeCavalete() {
  const m = mats(), P = new Pack(), g = new THREE.Group();
  P.bar([-.3, 0, .15], [-.05, 1.7, 0], .018, m.madeira); P.bar([.3, 0, .15], [.05, 1.7, 0], .018, m.madeira); P.bar([0, 0, -.45], [0, 1.55, -.02], .016, m.madeira);
  P.at(rbox(.7, .03, .06, .005), m.madeira2, 0, .82, .1);
  P.flush(g, "cavalete");
  const cv = document.createElement("canvas"); cv.width = 256; cv.height = 200; const c = cv.getContext("2d");
  c.fillStyle = "#e9e0cc"; c.fillRect(0, 0, 256, 200);
  const gr = c.createLinearGradient(0, 0, 0, 120); gr.addColorStop(0, "#7fb2e0"); gr.addColorStop(1, "#f2d3a0"); c.fillStyle = gr; c.fillRect(10, 10, 236, 110);
  c.fillStyle = "#4f7f3a"; c.beginPath(); c.moveTo(10, 120); for (let x = 10; x <= 246; x += 12) c.lineTo(x, 100 + 15 * Math.sin(x * .05)); c.lineTo(246, 190); c.lineTo(10, 190); c.fill();
  c.fillStyle = "#f4c04a"; c.beginPath(); c.arc(190, 50, 18, 0, 7); c.fill();
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
  const tela = new THREE.Mesh(new THREE.BoxGeometry(.62, .5, .02), [mat("#d8ccb0"), mat("#d8ccb0"), mat("#d8ccb0"), mat("#d8ccb0"), mat("#ffffff", .8, 0, { map: tx }), mat("#d8ccb0")]);
  tela.position.set(0, 1.12, .1); tela.rotation.x = -.08; g.add(tela);
  return sombras(g);
}

// ---------- liquidificador (anos 30/50): base cromada escalonada, copo de vidro, ~0,4 m ----------
// opts.aco: copo de aço fechado (modelo de laboratório)
export function makeLiquidificador(R, { aco = false, baseCor = null } = {}) {
  const m = mats(), g = new THREE.Group(); g.name = "liquidificador";
  const baseM = baseCor ? mat(baseCor, .3, .2, { envMapIntensity: 1.3 }) : m.cromo;
  const bp = [[0, 0], [.085, 0], [.09, .008], [.088, .03], [.078, .034], [.074, .07], [.066, .074], [.062, .12], [.056, .125], [.05, .14], [0, .14]].map(p => new THREE.Vector2(...p));
  const base = new THREE.Mesh(new THREE.LatheGeometry(bp, 48), baseM); g.add(base);
  const pe = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, .006, 32), m.borracha); pe.position.y = .003; g.add(pe);
  for (let i = 0; i < 2; i++) { const bt = new THREE.Mesh(new THREE.CylinderGeometry(.009, .009, .012, 14), i ? m.vermelho : mat("#1c1c1f", .5)); bt.rotation.x = Math.PI / 2; bt.position.set(-.014 + i * .028, .05, .077); g.add(bt); }
  const luz = new THREE.Mesh(new THREE.SphereGeometry(.005, 10, 8), new THREE.MeshStandardMaterial({ color: "#ff6040", emissive: "#ff3010", emissiveIntensity: 0 })); luz.position.set(0, .09, .066); g.add(luz);
  const copo = new THREE.Group(); copo.position.y = .14; g.add(copo);
  const cp = [[.045, 0], [.05, .01], [.062, .22], [.066, .26], [.06, .262]].map(p => new THREE.Vector2(...p));
  const copoGeo = new THREE.LatheGeometry(cp, aco ? 40 : 4); // copo de vidro quadrado (4 lados, estilo antigo)
  const cm = aco ? m.aco : m.vidro;
  const c = new THREE.Mesh(copoGeo, cm); if (!aco) c.rotation.y = Math.PI / 4; c.renderOrder = 4; copo.add(c);
  const colar = new THREE.Mesh(new THREE.CylinderGeometry(.055, .055, .022, 32), baseM); colar.position.y = .008; copo.add(colar);
  const tampa = new THREE.Mesh(new THREE.CylinderGeometry(.068, .068, .018, aco ? 40 : 4), aco ? m.aco : m.borracha); if (!aco) tampa.rotation.y = Math.PI / 4; tampa.position.y = .27; copo.add(tampa);
  if (aco) { for (const a of [0, Math.PI]) { const tr = new THREE.Mesh(new THREE.BoxGeometry(.02, .04, .012), m.aco); tr.position.set(Math.cos(a) * .07, .26, Math.sin(a) * .07); copo.add(tr); } }
  // conteúdo: líquido (cone) + gelo girando (instanced)
  const liq = new THREE.Mesh(new THREE.CylinderGeometry(.056, .046, .14, aco ? 32 : 4, 1), new THREE.MeshPhysicalMaterial({ color: "#f07a9a", roughness: .2, transparent: true, opacity: .8, envMapIntensity: 1.2 }));
  if (!aco) liq.rotation.y = Math.PI / 4; liq.position.y = .085; liq.visible = !aco; copo.add(liq);
  const nG = 14, gelo = new THREE.InstancedMesh(rbox(.022, .022, .022, .004), m.gelo, nG); gelo.visible = !aco; copo.add(gelo);
  const faca = new THREE.Mesh(new THREE.BoxGeometry(.07, .002, .012), m.aco); faca.position.y = .022; copo.add(faca);
  const gd = Array.from({ length: nG }, (_, i) => ({ r: .015 + R() * .025, y: .03 + R() * .15, f: R() * 6.3, s: .7 + R() * .6, w: 6 + R() * 6 }));
  const M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
  g.userData = {
    copo, luz, liq, faca,
    gira(time, vel = 1, nivel = 1) { // vel 0..1 (0 = parado), nivel: quanto de gelo ainda inteiro
      faca.rotation.y = time * 90 * vel;
      gd.forEach((d, i) => { const a = d.f + time * d.w * vel, y = d.y * (1 - .25 * vel) + .02 * Math.sin(time * 9 + i) * vel;
        p.set(Math.cos(a) * d.r, y, Math.sin(a) * d.r); e.set(a * 1.3, a, a * .7); q.setFromEuler(e); s.setScalar(d.s * Math.max(.05, lerp(1, .35, 1 - nivel)));
        M4.compose(p, q, s); gelo.setMatrixAt(i, M4); });
      gelo.instanceMatrix.needsUpdate = true; gelo.computeBoundingSphere();
      liq.scale.set(1, 1 + .05 * vel * Math.sin(time * 30), 1); luz.material.emissiveIntensity = vel > .05 ? 6 : 0;
    },
  };
  g.userData.gira(0, 0);
  return sombras(g);
}

// ---------- copo de drinque ----------
export function makeTaca(cor = "#f07a9a") {
  const m = mats(), g = new THREE.Group();
  const pts = [[0, 0], [.035, 0], [.036, .004], [.004, .01], [.004, .08], [.045, .1], [.05, .16], [.047, .161]].map(p => new THREE.Vector2(...p));
  const c = new THREE.Mesh(new THREE.LatheGeometry(pts, 32), m.vidro); c.renderOrder = 4; g.add(c);
  const l = new THREE.Mesh(new THREE.CylinderGeometry(.045, .02, .05, 24), new THREE.MeshPhysicalMaterial({ color: cor, roughness: .2, transparent: true, opacity: .85 })); l.position.y = .12; g.add(l);
  return sombras(g);
}

// ---------- cortador de grama manual de cilindro (anda em +x; cabo para -x) ----------
export function makeCortador({ antigo = false } = {}) {
  const m = mats(), g = new THREE.Group(); g.name = "cortador";
  const corpoM = antigo ? m.ferroVerde : mat("#2e7d3a", .45, .35, { envMapIntensity: 1.2 });
  const rR = .12; // raio das rodas laterais
  const rodas = [];
  for (const s of [-1, 1]) {
    const rg = new THREE.Group(); rg.position.set(0, rR, s * .22);
    const aro = new THREE.Mesh(new THREE.CylinderGeometry(rR, rR, .03, 32), corpoM); aro.rotation.x = Math.PI / 2; rg.add(aro);
    const pneu = new THREE.Mesh(new THREE.TorusGeometry(rR - .004, .008, 8, 32), m.borracha); rg.add(pneu);
    for (let i = 0; i < 6; i++) { const raio = new THREE.Mesh(new THREE.BoxGeometry(.012, rR * 1.8, .008), m.ferro); raio.rotation.z = i * Math.PI / 6; raio.position.z = s * .016; rg.add(raio); }
    const cubo = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, .05, 14), m.vermelho); cubo.rotation.x = Math.PI / 2; rg.add(cubo);
    g.add(rg); rodas.push(rg);
  }
  // cilindro de lâminas em espiral (5 lâminas), entre as rodas, um pouco à frente
  const cil = new THREE.Group(); cil.position.set(.02, .085, 0); g.add(cil);
  const eixo = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, .42, 10), m.aco); eixo.rotation.x = Math.PI / 2; cil.add(eixo);
  for (let b = 0; b < 5; b++) {
    const pts = []; for (let i = 0; i <= 20; i++) { const u = i / 20, a = b * 2 * Math.PI / 5 + u * 1.3; pts.push(V(Math.cos(a) * .06, Math.sin(a) * .06, lerp(-.2, .2, u))); }
    const lam = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, .005, 5), m.cromo); cil.add(lam);
  }
  for (const s of [-1, 1]) { const disco = new THREE.Mesh(new THREE.CylinderGeometry(.062, .062, .008, 20), corpoM); disco.rotation.x = Math.PI / 2; disco.position.z = s * .2; cil.add(disco); }
  // lâmina fixa + rolo traseiro
  const lf = new THREE.Mesh(new THREE.BoxGeometry(.05, .006, .42), m.aco); lf.position.set(.01, .03, 0); g.add(lf);
  const rolo = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .4, 16), antigo ? m.madeira : m.ferro); rolo.rotation.x = Math.PI / 2; rolo.position.set(-.16, .03, 0); g.add(rolo);
  const P = new Pack();
  for (const s of [-1, 1]) { P.bar([0, rR, s * .2], [-.16, .03, s * .19], .008, corpoM); P.bar([0, rR, s * .2], [-.08, .2, s * .12], .01, corpoM); }
  P.flush(g, "quadro");
  // cabo comprido em -x, subindo
  const cabo = new THREE.Group(); cabo.position.set(-.08, .2, 0); g.add(cabo);
  for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, 1.1, 10), m.madeira); c.position.set(-.385, .44, s * .05); c.rotation.z = Math.PI / 2 - .85; cabo.add(c); }
  const punho = new THREE.Mesh(new THREE.CylinderGeometry(.016, .016, .46, 12), antigo ? m.madeira2 : m.borracha); punho.rotation.x = Math.PI / 2; punho.position.set(-.75, .855, 0); cabo.add(punho);
  g.userData = { rodas, cil, anda(dist) { for (const r of rodas) r.rotation.z = -dist / rR; cil.rotation.z = -dist / .06 * .9; } };
  return sombras(g);
}

// ---------- gramado (caixa de terra + lâminas instanciadas). cortado(x) diz se o ponto já foi cortado ----------
export function makeGrama(R, { w = 2, d = 1.2, n = 9000, alt = .07, terra = true } = {}) {
  const g = new THREE.Group(); g.name = "grama";
  if (terra) { const t = new THREE.Mesh(rbox(w, .06, d, .02), mat("#4a3522", .95)); t.position.y = -.03; t.receiveShadow = true; g.add(t); }
  const base = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat("#3d7a2c", .9)); base.rotation.x = -Math.PI / 2; base.position.y = .001; base.receiveShadow = true; g.add(base);
  const bl = new THREE.ConeGeometry(.004, 1, 3, 1); bl.translate(0, .5, 0);
  const gm = mat("#ffffff", .7, 0, { side: THREE.DoubleSide });
  const inst = new THREE.InstancedMesh(bl, gm, n); inst.receiveShadow = true; inst.castShadow = false;
  const col = new THREE.Color(), D = [];
  for (let i = 0; i < n; i++) { const x = (R() - .5) * w, z = (R() - .5) * d; D.push({ x, z, h: alt * (.6 + R() * .8), rx: (R() - .5) * .5, rz: (R() - .5) * .5, ry: R() * 6.3 });
    col.setHSL(.26 + R() * .06, .55 + R() * .2, .25 + R() * .18); inst.setColorAt(i, col); }
  g.add(inst);
  const M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
  g.userData.atualiza = (cortado = () => false, time = 0) => {
    D.forEach((b, i) => { const c = cortado(b.x, b.z); const h = c ? alt * .25 : b.h; const sw = .08 * Math.sin(time * 1.5 + b.x * 3 + b.z * 2);
      p.set(b.x, 0, b.z); e.set(b.rx + sw, b.ry, b.rz); q.setFromEuler(e); s.set(1, h, 1); M4.compose(p, q, s); inst.setMatrixAt(i, M4); });
    inst.instanceMatrix.needsUpdate = true;
  };
  g.userData.atualiza();
  return g;
}

// pedacinhos de grama voando (partículas instanciadas) atrás de um ponto
export function makeAparas(R, n = 80) {
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(.012, .002, .004), mat("#5fae3e", .6), n);
  const D = Array.from({ length: n }, () => ({ f: R(), z: (R() - .5) * .4, vx: -.3 - R() * .5, vy: .6 + R() * .8, r: R() * 6 }));
  const M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = V(1, 1, 1);
  inst.userData.dynamic = true; inst.frustumCulled = false;
  inst.userData.atualiza = (origem, time, on = 1) => {
    D.forEach((d, i) => { const k = (time * 1.6 + d.f) % 1, tt = k * .5; p.set(origem.x + d.vx * tt, origem.y + d.vy * tt - 4.9 * tt * tt, origem.z + d.z);
      if (p.y < 0 || !on) p.y = -1; e.set(d.r + time * 8, d.r, time * 5); q.setFromEuler(e); M4.compose(p, q, s); inst.setMatrixAt(i, M4); });
    inst.instanceMatrix.needsUpdate = true;
  };
  return inst;
}

// ---------- foice (lâmina curva + cabo) ----------
export function makeFoice() {
  const m = mats(), g = new THREE.Group();
  const cabo = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, 1.5, 10), m.madeira); cabo.position.y = .75; g.add(cabo);
  for (const y of [.55, 1.05]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.01, .01, .14, 8), m.madeira2); p.rotation.z = Math.PI / 2; p.position.set(.07, y, 0); g.add(p); }
  const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(.35, .12, .7, -.05); s.quadraticCurveTo(.35, .04, 0, -.05); s.lineTo(0, 0);
  const lam = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .003, bevelEnabled: false }), m.aco); lam.rotation.x = -Math.PI / 2; lam.position.set(0, .04, 0); g.add(lam);
  return sombras(g);
}

// ---------- rolo de tecido / pano ----------
export function makeRoloTecido(cor = "#7a4bb0", comp = 1.2, raio = .12) {
  const g = new THREE.Group();
  const cv = document.createElement("canvas"); cv.width = 64; cv.height = 64; const c = cv.getContext("2d"); c.fillStyle = cor; c.fillRect(0, 0, 64, 64);
  c.strokeStyle = "rgba(255,255,255,.12)"; for (let i = 0; i < 64; i += 4) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 64); c.stroke(); c.beginPath(); c.moveTo(0, i); c.lineTo(64, i); c.stroke(); }
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(8, 8);
  const tm = new THREE.MeshPhysicalMaterial({ color: "#ffffff", map: tx, roughness: .9, sheen: 1, sheenColor: new THREE.Color(cor).offsetHSL(0, 0, .2), sheenRoughness: .5 });
  const r = new THREE.Mesh(new THREE.CylinderGeometry(raio, raio, comp, 32), tm); r.rotation.x = Math.PI / 2; r.position.y = raio; g.add(r);
  g.userData.mat = tm; return sombras(g);
}
export function matTecido(cor = "#7a4bb0") {
  const cv = document.createElement("canvas"); cv.width = 64; cv.height = 64; const c = cv.getContext("2d"); c.fillStyle = cor; c.fillRect(0, 0, 64, 64);
  c.strokeStyle = "rgba(255,255,255,.12)"; for (let i = 0; i < 64; i += 4) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 64); c.stroke(); c.beginPath(); c.moveTo(0, i); c.lineTo(64, i); c.stroke(); }
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(10, 10);
  return new THREE.MeshPhysicalMaterial({ color: "#ffffff", map: tx, roughness: .9, sheen: 1, sheenColor: new THREE.Color(cor).offsetHSL(0, 0, .25), sheenRoughness: .5, side: THREE.DoubleSide });
}

// ---------- papel de patente (desenho técnico, sem texto legível) ----------
export function makePatente() {
  const cv = document.createElement("canvas"); cv.width = 256; cv.height = 340; const c = cv.getContext("2d");
  c.fillStyle = "#efe4c8"; c.fillRect(0, 0, 256, 340); c.strokeStyle = "#3a2e20"; c.lineWidth = 2;
  c.strokeRect(12, 12, 232, 316);
  c.beginPath(); c.arc(90, 190, 42, 0, 7); c.stroke(); c.beginPath(); c.arc(90, 190, 8, 0, 7); c.stroke();
  for (let i = 0; i < 5; i++) { const a = i * 1.256; c.beginPath(); c.moveTo(90, 190); c.lineTo(90 + Math.cos(a) * 40, 190 + Math.sin(a) * 40); c.stroke(); }
  c.beginPath(); c.moveTo(110, 170); c.lineTo(220, 60); c.stroke(); c.beginPath(); c.moveTo(205, 45); c.lineTo(235, 75); c.stroke();
  c.beginPath(); c.moveTo(30, 240); c.lineTo(226, 240); c.stroke();
  c.lineWidth = 1; for (let y = 262; y < 320; y += 9) { c.beginPath(); c.moveTo(24, y); c.lineTo(24 + 120 + (y * 37 % 80), y); c.stroke(); }
  c.fillStyle = "#8a2a20"; c.beginPath(); c.arc(205, 290, 16, 0, 7); c.fill();
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
  const p = new THREE.Mesh(new THREE.BoxGeometry(.21, .002, .28), [mat("#efe4c8"), mat("#efe4c8"), mat("#ffffff", .85, 0, { map: tx }), mat("#efe4c8"), mat("#efe4c8"), mat("#efe4c8")]);
  p.position.y = .001; p.receiveShadow = true; return p;
}

// ---------- maços de dinheiro genérico (sem nota desenhada) ----------
export function makeMacos(R, n = 8) {
  const g = new THREE.Group(), m1 = mat("#7fa36a", .7), fx = mat("#e8e0c8", .6);
  for (let i = 0; i < n; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.155, .025, .066), m1); b.position.set((i % 3) * .07 - .07 + (R() - .5) * .01, .0125 + Math.floor(i / 3) * .026, (R() - .5) * .04); b.rotation.y = (R() - .5) * .3; g.add(b);
    const f = new THREE.Mesh(new THREE.BoxGeometry(.03, .026, .067), fx); f.position.copy(b.position); f.rotation.copy(b.rotation); g.add(f); }
  return sombras(g);
}

// ---------- microfone antigo de pedestal ----------
export function makeMicrofone() {
  const m = mats(), g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(.13, .15, .03, 32), m.ferro); base.position.y = .015; g.add(base);
  const haste = new THREE.Mesh(new THREE.CylinderGeometry(.01, .01, 1.35, 10), m.cromo); haste.position.y = .7; g.add(haste);
  const cab = new THREE.Mesh(rbox(.09, .13, .05, .025, 3), m.cromo); cab.position.y = 1.45; g.add(cab);
  const gr = new THREE.Mesh(rbox(.075, .11, .052, .02, 2), mat("#2a2a2e", .6, .5)); gr.position.y = 1.45; g.add(gr);
  return sombras(g);
}

// ---------- estante de partitura ----------
export function makeEstante(cor = "#c9a050") {
  const g = new THREE.Group(), mm = mat(cor, .35, .6);
  const f = new THREE.Mesh(rbox(.5, .6, .04, .01), mat("#2a2a40", .5)); f.position.set(0, .8, 0); f.rotation.x = -.25; g.add(f);
  const fr = new THREE.Mesh(rbox(.36, .1, .045, .01), mm); fr.position.set(0, .62, .04); fr.rotation.x = -.25; g.add(fr);
  const h = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, .55, 8), mm); h.position.y = .28; g.add(h);
  const b = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, .02, 20), mm); b.position.y = .01; g.add(b);
  return sombras(g);
}

// ---------- seringa e frascos de vacina ----------
export function makeSeringa() {
  const m = mats(), g = new THREE.Group();
  const corpo = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, .09, 18, 1, true), m.vidro); corpo.rotation.z = Math.PI / 2; g.add(corpo);
  const liq = new THREE.Mesh(new THREE.CylinderGeometry(.0065, .0065, .05, 14), new THREE.MeshStandardMaterial({ color: "#f0c050", emissive: "#604010", emissiveIntensity: .3, transparent: true, opacity: .85 })); liq.rotation.z = Math.PI / 2; liq.position.x = .018; g.add(liq);
  const emb = new THREE.Mesh(new THREE.CylinderGeometry(.0025, .0025, .07, 8), m.branco); emb.rotation.z = Math.PI / 2; emb.position.x = -.07; g.add(emb);
  const ab = new THREE.Mesh(new THREE.CylinderGeometry(.013, .013, .004, 18), m.branco); ab.rotation.z = Math.PI / 2; ab.position.x = -.106; g.add(ab);
  const ag = new THREE.Mesh(new THREE.CylinderGeometry(.0006, .0006, .04, 6), m.cromo); ag.rotation.z = Math.PI / 2; ag.position.x = .065; g.add(ag);
  return sombras(g);
}
export function makeFrascos(n = 6) {
  const m = mats(), g = new THREE.Group(), tm = mat("#c8262b", .4), lm = new THREE.MeshStandardMaterial({ color: "#f0c050", emissive: "#503010", emissiveIntensity: .25, transparent: true, opacity: .85 });
  for (let i = 0; i < n; i++) { const f = new THREE.Group(); f.position.set((i % 3 - 1) * .035, 0, Math.floor(i / 3) * .035);
    const v = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, .045, 16), m.vidro); v.position.y = .0225; v.renderOrder = 4; f.add(v);
    const l = new THREE.Mesh(new THREE.CylinderGeometry(.0105, .0105, .03, 14), lm); l.position.y = .016; f.add(l);
    const t = new THREE.Mesh(new THREE.CylinderGeometry(.009, .009, .01, 14), tm); t.position.y = .05; f.add(t); g.add(f); }
  return sombras(g);
}

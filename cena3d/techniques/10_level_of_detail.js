// 10 Level of detail: arquitetura (Londres georgiana/vitoriana, palácio de pedra no deserto) e palmeiras com THREE.LOD em 3 níveis.
// Lê ctx.world.layout (12 preenche). Se estiver vazio, cria um layout padrão e grava nele.
// Convenção de prédio {x,z,w,d,h}: caixa centrada em (x,z), w = extensão em x (profundidade a partir da rua),
// d = extensão em z (frente ao longo da rua), h = altura da fachada até o topo da platibanda (o telhado fica acima de h).
// A fachada fica no plano x = x - sinal(x)*w/2 (voltada para a rua em x=0), exatamente como o layout indica.
// Publica: ctx.lod = { objects, buildings, palms, palace, windows, levels }, ctx.stats.lod = {l0,l1,l2,total,env}.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// distâncias de troca (m) pensadas para 540x960 com fov 40..55
const DIST = {
  building: [0, 34, 85],   // nível 0 até ~34 m (caixilhos ainda têm 1 px), nível 1 até 85 m, depois caixa
  palm: [0, 38, 95],
  palace: [0, 45, 110],
};
const HYST = 0.12;

// ---------- construtor de geometria com UV em metros e cor por vértice ----------
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _n = new THREE.Vector3();
class Builder {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; }
  _tri(a, b, c, n, col) {
    for (const v of [a, b, c]) {
      this.p.push(v[0], v[1], v[2]); this.n.push(n.x, n.y, n.z); this.c.push(col.r, col.g, col.b);
      const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
      if (az >= ax && az >= ay) this.uv.push(v[0], v[1]);
      else if (ax >= ay) this.uv.push(v[2], v[1]);
      else this.uv.push(v[0], v[2]);
    }
  }
  // quad a,b,c,d (ordem em volta); want = normal desejada [x,y,z] (opcional, corrige a ordem)
  quad(a, b, c, d, col, want) {
    _a.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); _b.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    _n.crossVectors(_a, _b).normalize();
    if (want && _n.x * want[0] + _n.y * want[1] + _n.z * want[2] < 0) { [b, d] = [d, b]; _n.negate(); }
    const n = _n.clone();
    this._tri(a, b, c, n, col); this._tri(a, c, d, n, col);
  }
  tri(a, b, c, col, want) {
    _a.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); _b.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    _n.crossVectors(_a, _b).normalize();
    if (want && _n.x * want[0] + _n.y * want[1] + _n.z * want[2] < 0) { [b, c] = [c, b]; _n.negate(); }
    this._tri(a, b, c, _n.clone(), col);
  }
  // triângulo dos dois lados (as duas ordens) com normal fixa n (folhagem: normal puxada para cima nos dois lados)
  tri2(a, b, c, col, n) { const nn = new THREE.Vector3(...n).normalize(); this._tri(a, b, c, nn, col); this._tri(a, c, b, nn, col); }
  quad2(a, b, c, d, col, n) { this.tri2(a, b, c, col, n); this.tri2(a, c, d, col, n); }
  // caixa alinhada aos eixos; skip = {px,nx,py,ny,pz,nz}
  box(x0, y0, z0, x1, y1, z1, col, skip = {}) {
    if (!skip.pz) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col, [0, 0, 1]);
    if (!skip.nz) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col, [0, 0, -1]);
    if (!skip.px) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col, [1, 0, 0]);
    if (!skip.nx) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col, [-1, 0, 0]);
    if (!skip.py) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], col, [0, 1, 0]);
    if (!skip.ny) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col, [0, -1, 0]);
  }
  // acrescenta uma geometria do three (transformada por m) com uma cor
  geo(g, m, col) {
    const gg = (g.index ? g.toNonIndexed() : g.clone()); gg.applyMatrix4(m);
    const P = gg.attributes.position, N = gg.attributes.normal, U = gg.attributes.uv;
    for (let i = 0; i < P.count; i++) {
      this.p.push(P.getX(i), P.getY(i), P.getZ(i)); this.n.push(N.getX(i), N.getY(i), N.getZ(i));
      this.uv.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0); this.c.push(col.r, col.g, col.b);
    }
    gg.dispose();
  }
  get empty() { return this.p.length === 0; }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}
const C = h => new THREE.Color(h);
const jitter = (col, r, amt) => col.clone().offsetHSL((r() - .5) * amt * .1, (r() - .5) * amt * .3, (r() - .5) * amt);

// ---------- materiais ----------
function makeMaterials(ctx) {
  const tex = ctx.textures || {};
  const rep = (t, meters) => { if (!t) return null; const c = t.clone(); c.wrapS = c.wrapT = THREE.RepeatWrapping; c.repeat.set(1 / meters, 1 / meters); c.needsUpdate = true; return c; };
  const tm = tex.tileMeters || {}, tb = tm.brick || .9, ts = tm.stone || 2;
  const brickN = rep(tex.brickNormal, tb), stoneN = rep(tex.stoneNormal, ts);
  const brickMap = rep(tex.brickColor, tb), brickR = rep(tex.brickRough, tb), stoneMap = rep(tex.stoneColor, ts), stoneR = rep(tex.stoneRough, ts);
  const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, color: 0xffffff }, o));
  const M = {
    brick: std({ roughness: brickR ? 1 : .88, map: brickMap, roughnessMap: brickR, normalMap: brickN, normalScale: new THREE.Vector2(.9, .9) }),
    trim: std({ roughness: .7, normalMap: stoneN, normalScale: new THREE.Vector2(.5, .5) }),
    glass: std({ roughness: .08, metalness: .1, envMapIntensity: 1.2 }),
    roof: std({ roughness: .45, metalness: .05 }),
    far: std({ roughness: .85 }),
    stone: std({ roughness: stoneR ? 1 : .75, map: stoneMap, roughnessMap: stoneR, normalMap: stoneN, normalScale: new THREE.Vector2(.6, .6) }),
    palm: std({ roughness: .8 }), // folhas já vêm com as duas faces e normal para cima
  };
  for (const [k, m] of Object.entries(M)) m.name = "lod_" + k;
  // cor média dos mapas de cor do 01 (sRGB), para casar a cor do nível 0 (mapa x cor do vértice) com os níveis 1 e 2
  M.brickAvg = brickMap ? new THREE.Color().setRGB(.5, .39, .28, THREE.SRGBColorSpace) : null;
  M.stoneMapped = !!stoneMap;
  return M;
}

// ---------- layout padrão ----------
function defaultLondon(layout, rnd) {
  const st = layout.street || { halfWidth: 4, sidewalk: 1.6 };
  const fx = st.halfWidth + st.sidewalk, out = [];
  for (const side of [-1, 1]) {
    let z = -40;
    while (z < 80) {
      const d = 5 + rnd() * 2.2, w = 8 + rnd() * 3, floors = rnd() < .5 ? 3 : 4;
      const h = floors * 3.2 + .9 + rnd() * .4;
      out.push({ x: side * (fx + w / 2), z: z + d / 2, w, d, h });
      z += d;
    }
  }
  return out;
}
function defaultPalms(rnd, palace) {
  const out = [];
  let tries = 0;
  while (out.length < 46 && tries++ < 2000) {
    const a = rnd() * Math.PI * 2, r = 6 + Math.pow(rnd(), .7) * 60;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.abs(x - palace.x) < palace.w / 2 + 2 && Math.abs(z - palace.z) < palace.d / 2 + 2) continue;
    if (out.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < 9)) continue;
    out.push({ x, z, s: .8 + rnd() * .5 });
  }
  // duas palmeiras emoldurando a colunata
  out.push({ x: palace.x - palace.w / 2 - 1.8, z: palace.z + 2, s: 1.15 }, { x: palace.x + palace.w / 2 + 1.6, z: palace.z + 1.5, s: 1.0 });
  return out;
}

// ---------- casa geminada (sistema local: frente em z=0 voltada para +z, x ao longo da rua, fundo em z=-D) ----------
const BRICKS = ["#5c4331", "#4e3a2b", "#6a4b33", "#473629", "#6e3c2c", "#5a4a3a"];
const STUCCO = ["#d9cfba", "#e0d8c6", "#cfc4ad"];
const DOORS = ["#16241c", "#1a1a1e", "#5a1d1d", "#1c2a44", "#2f3b2a"];
const SLATE = "#3b3f47", PAINT = "#ece8dc", IRON = "#141416", POT = "#8a4f36";

// spec: {F (frente), D (fundo), H (altura até a platibanda), color, roof ("duas_aguas"|"mansarda"|"plano"),
//        cols (centros x locais das colunas de janelas), doorX (centro x local da porta)}
// As janelas seguem a mesma grade que o módulo 05 usa para as vidraças acesas (andares de 3,1 m, colunas a cada ~2,1 m),
// para que a vidraça emissiva caia dentro do vão recuado.
function terraceHouse(spec, rnd, winOut) {
  const { F, D, H } = spec;
  const brickCol = spec.color ? C(spec.color).multiplyScalar(.8) : C(BRICKS[(rnd() * BRICKS.length) | 0]);
  const stuccoAll = rnd() < .2; // algumas casas vitorianas inteiras rebocadas
  const stuccoCol = C(STUCCO[(rnd() * STUCCO.length) | 0]);
  const doorCol = C(DOORS[(rnd() * DOORS.length) | 0]);
  const parapet = .85, Hc = H - parapet;                 // topo da cornija
  const gfTop = 3.0;
  const roofType = spec.roof || "duas_aguas";
  const roofH = 1.6 + rnd() * 1.0, ridgeZ = -D * .5;
  const balcon = rnd() < .5;

  const L0 = { brick: new Builder(), trim: new Builder(), glass: new Builder(), roof: new Builder() };
  // bT: cor de vértice do tijolo no nível 0 (multiplica o mapa de cor do 01); bF: cor equivalente nos níveis 1 e 2
  let bT = brickCol, bF = brickCol;
  if (spec.brickAvg) {
    const A = spec.brickAvg, r = new THREE.Color(brickCol.r / A.r, brickCol.g / A.g, brickCol.b / A.b), l = (r.r + r.g + r.b) / 3;
    bT = new THREE.Color(l, l, l).lerp(r, .55);
    bF = new THREE.Color(A.r * bT.r, A.g * bT.g, A.b * bT.b);
  }
  const wallB = y => (stuccoAll || y < gfTop) ? L0.trim : L0.brick;
  const wallC0 = y => (stuccoAll || y < gfTop) ? stuccoCol : bT;
  const wallC = y => (stuccoAll || y < gfTop) ? stuccoCol : bF;

  // aberturas (mesma fórmula do 05: térreo cy 1,35 h 1,9 w 1,25; andar f: cy 3,1f+1,75 h 1,45 w 0,82)
  const opens = [];
  const floors = Math.max(1, Math.floor((H - .8) / 3.1));
  let nf = 0, lastTop = gfTop;
  for (let f = 0; f < floors; f++) {
    const g = f === 0, wh = g ? 1.9 : 1.45, ww = g ? 1.25 : .82, cy = g ? 1.35 : 3.1 * f + 1.75;
    if (cy + wh / 2 > H - .4) break;
    nf = f + 1;
    for (const cx of spec.cols) {
      if (g && Math.abs(cx - spec.doorX) < .01) { opens.push({ x0: cx - .55, x1: cx + .55, y0: .32, y1: 2.85, type: "door", f }); continue; }
      opens.push({ x0: cx - ww / 2, x1: cx + ww / 2, y0: cy - wh / 2, y1: cy + wh / 2, type: "win", f });
      if (!g) lastTop = Math.max(lastTop, cy + wh / 2);
    }
  }
  // sótão: se sobra parede entre o último andar e a cornija, janelinhas (não cobertas pelo 05)
  if (Hc - .35 - lastTop > 1.6) {
    const y0 = lastTop + .7, y1 = Math.min(Hc - .55, y0 + 1.0);
    for (const cx of spec.cols) opens.push({ x0: cx - .38, x1: cx + .38, y0, y1, type: "win", f: nf });
  }
  // fachada em grade: células fora das aberturas
  const xs = [...new Set([-F / 2, F / 2, ...opens.flatMap(o => [o.x0, o.x1])])].sort((a, b) => a - b);
  const ys = [...new Set([0, Hc, gfTop, ...opens.flatMap(o => [o.y0, o.y1])])].sort((a, b) => a - b);
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
    const mx = (xs[i] + xs[i + 1]) / 2, my = (ys[j] + ys[j + 1]) / 2;
    if (opens.some(o => mx > o.x0 && mx < o.x1 && my > o.y0 && my < o.y1)) continue;
    wallB(my).quad([xs[i], ys[j], 0], [xs[i + 1], ys[j], 0], [xs[i + 1], ys[j + 1], 0], [xs[i], ys[j + 1], 0], wallC0(my), [0, 0, 1]);
  }
  // corpo (laterais, fundo) sem a frente
  L0.brick.box(-F / 2, 0, -D, F / 2, H, 0, jitter(bT, rnd, .05), { pz: true, py: true });
  // rusticação do térreo: frisos horizontais
  if (!stuccoAll) for (let y = .45; y < gfTop - .2; y += .42) {
    for (let i = 0; i < xs.length - 1; i++) {
      const mx = (xs[i] + xs[i + 1]) / 2;
      if (opens.some(o => mx > o.x0 && mx < o.x1 && y > o.y0 && y < o.y1)) continue;
      L0.trim.box(xs[i], y - .018, -.01, xs[i + 1], y + .018, .004, stuccoCol.clone().multiplyScalar(.72), { nz: true });
    }
  }
  const stone = stuccoCol.clone().lerp(C("#ffffff"), .15);
  // faixa entre térreo e 1º andar, cornija e platibanda
  L0.trim.box(-F / 2, gfTop - .12, 0, F / 2, gfTop + .1, .09, stone, { nz: true });
  L0.trim.box(-F / 2, Hc - .32, 0, F / 2, Hc - .14, .07, stone, { nz: true });
  L0.trim.box(-F / 2, Hc - .14, 0, F / 2, Hc - .04, .17, stone, { nz: true });
  L0.trim.box(-F / 2, Hc - .04, 0, F / 2, Hc + .06, .3, stone, { nz: true });
  wallB(H).box(-F / 2, Hc + .06, -.35, F / 2, H - .08, 0, wallC0(H), { nz: true });
  L0.trim.box(-F / 2, H - .08, -.42, F / 2, H, .05, stone);

  const rd = .2; // recuo da janela
  for (const o of opens) {
    const wc = wallC0((o.y0 + o.y1) / 2), wb = wallB((o.y0 + o.y1) / 2), revC = wc.clone().multiplyScalar(.8);
    const depth = o.type === "door" ? .32 : rd;
    // ombreiras (revelação do recuo)
    wb.quad([o.x0, o.y0, 0], [o.x0, o.y0, -depth], [o.x0, o.y1, -depth], [o.x0, o.y1, 0], revC, [1, 0, 0]);
    wb.quad([o.x1, o.y0, 0], [o.x1, o.y1, 0], [o.x1, o.y1, -depth], [o.x1, o.y0, -depth], revC, [-1, 0, 0]);
    wb.quad([o.x0, o.y1, 0], [o.x1, o.y1, 0], [o.x1, o.y1, -depth], [o.x0, o.y1, -depth], revC.clone().multiplyScalar(.7), [0, -1, 0]);
    wb.quad([o.x0, o.y0, 0], [o.x0, o.y0, -depth], [o.x1, o.y0, -depth], [o.x1, o.y0, 0], revC, [0, 1, 0]);
    if (o.type === "win") {
      const z = -rd + .03, fw = .065, w = o.x1 - o.x0, hgt = o.y1 - o.y0;
      L0.glass.quad([o.x0, o.y0, z - .02], [o.x1, o.y0, z - .02], [o.x1, o.y1, z - .02], [o.x0, o.y1, z - .02], C("#141a22"), [0, 0, 1]);
      const pc = C(PAINT);
      L0.trim.box(o.x0, o.y0, z - .03, o.x0 + fw, o.y1, z + .04, pc);
      L0.trim.box(o.x1 - fw, o.y0, z - .03, o.x1, o.y1, z + .04, pc);
      L0.trim.box(o.x0, o.y1 - fw, z - .03, o.x1, o.y1, z + .04, pc);
      L0.trim.box(o.x0, o.y0, z - .03, o.x1, o.y0 + fw * 1.4, z + .04, pc);
      const my = o.y0 + hgt * .5; // trilho do meio (guilhotina)
      L0.trim.box(o.x0, my - .035, z - .01, o.x1, my + .035, z + .05, pc);
      // 6 sobre 6: duas barras verticais e uma horizontal em cada folha
      for (const k of [1 / 3, 2 / 3]) L0.trim.box(o.x0 + w * k - .013, o.y0, z - .01, o.x0 + w * k + .013, o.y1, z + .025, pc);
      for (const k of [.25, .75]) L0.trim.box(o.x0, o.y0 + hgt * k - .013, z - .01, o.x1, o.y0 + hgt * k + .013, z + .025, pc);
      // peitoril de pedra e verga
      L0.trim.box(o.x0 - .07, o.y0 - .07, -rd, o.x1 + .07, o.y0, .06, stone);
      if (!stuccoAll && o.f > 0) L0.brick.box(o.x0 - .06, o.y1, -.005, o.x1 + .06, o.y1 + .22, .015, bT.clone().lerp(bT.clone().multiply(C("#ffb090")), .5));
      else L0.trim.box(o.x0 - .06, o.y1, -.005, o.x1 + .06, o.y1 + .16, .03, stone);
      // grade de ferro (balcão) no 1º andar
      if (balcon && o.f === 1) {
        const ic = C(IRON), bz0 = .02, bz1 = .32;
        L0.trim.box(o.x0 - .1, o.y0 - .09, bz0, o.x1 + .1, o.y0 - .02, bz1, stone);
        L0.trim.box(o.x0 - .1, o.y0 + .78, bz1 - .03, o.x1 + .1, o.y0 + .82, bz1, ic);
        for (let x = o.x0 - .08; x <= o.x1 + .09; x += .11) L0.trim.box(x - .01, o.y0 - .02, bz1 - .025, x + .01, o.y0 + .78, bz1 - .005, ic);
      }
      if (winOut) winOut.push({ x: (o.x0 + o.x1) / 2, y: (o.y0 + o.y1) / 2, z, w, h: hgt, floor: o.f });
    } else {
      // porta: painel recuado, bandeira (fanlight) envidraçada, pilastras e frontão, degraus
      const fan = .55, dz = -depth + .02, dy1 = o.y1 - fan;
      L0.trim.box(o.x0, o.y0, dz - .04, o.x1, dy1, dz, doorCol);
      for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) {
        const px0 = o.x0 + .1 + c * (o.x1 - o.x0 - .2) / 2, px1 = px0 + (o.x1 - o.x0 - .2) / 2 - .06;
        const py0 = o.y0 + .15 + r * (dy1 - o.y0 - .2) / 3, py1 = py0 + (dy1 - o.y0 - .2) / 3 - .08;
        L0.trim.box(px0, py0, dz, px1, py1, dz + .025, doorCol.clone().multiplyScalar(1.25));
      }
      L0.trim.box(o.x1 - .22, o.y0 + 1.0, dz, o.x1 - .17, o.y0 + 1.06, dz + .07, C("#b08d3a")); // maçaneta
      L0.glass.quad([o.x0, dy1, dz - .02], [o.x1, dy1, dz - .02], [o.x1, o.y1, dz - .02], [o.x0, o.y1, dz - .02], C("#141a22"), [0, 0, 1]);
      L0.trim.box(o.x0, dy1 - .02, dz - .02, o.x1, dy1 + .05, dz + .04, C(PAINT));
      const mid = (o.x0 + o.x1) / 2;
      for (let k = -2; k <= 2; k++) { // raios da bandeira
        const ang = k * .32, len = fan * .95;
        const m = new THREE.Matrix4().makeTranslation(mid, dy1 + .02, dz + .01).multiply(new THREE.Matrix4().makeRotationZ(ang)).multiply(new THREE.Matrix4().makeTranslation(0, len / 2, 0));
        L0.trim.geo(BAR, m.multiply(new THREE.Matrix4().makeScale(1, len, 1)), C(PAINT));
      }
      const pc = stuccoAll ? stone : C(PAINT);
      L0.trim.box(o.x0 - .24, o.y0, 0, o.x0 - .04, o.y1 + .05, .1, pc);
      L0.trim.box(o.x1 + .04, o.y0, 0, o.x1 + .24, o.y1 + .05, .1, pc);
      L0.trim.box(o.x0 - .34, o.y1 + .05, 0, o.x1 + .34, o.y1 + .28, .2, pc);
      L0.trim.box(o.x0 - .4, o.y1 + .28, 0, o.x1 + .4, o.y1 + .36, .26, pc);
      for (let s = 0; s < 2; s++) L0.trim.box(o.x0 - .3, s * o.y0 / 2, -.32, o.x1 + .3, (s + 1) * o.y0 / 2, .55 - s * .28, C("#b9b2a3"));
      if (winOut) winOut.push({ x: mid, y: o.y1 - fan / 2, z: dz, w: o.x1 - o.x0, h: fan, floor: 0, door: true });
    }
  }

  // telhado de ardósia: perfil (z,y) da frente para o fundo, conforme o tipo do layout
  const rb = Hc - .35, slate = C(SLATE);
  const zF = -.35, zB = -D + .15;
  let prof;
  if (roofType === "mansarda") { const mh = 2.3; prof = [[zF, rb], [zF - .8, rb + mh], [ridgeZ, rb + mh + .55], [zB + .8, rb + mh], [zB, rb]]; }
  else if (roofType === "plano") prof = [[zF, rb + .45], [zB, rb + .45]];
  else prof = [[zF, rb], [ridgeZ, rb + roofH], [zB, rb]];
  const topY = Math.max(...prof.map(p => p[1]));
  const roofQuad = (B, p, q, col, n) => B.quad([-F / 2, p[1], p[0]], [F / 2, p[1], p[0]], [F / 2, q[1], q[0]], [-F / 2, q[1], q[0]], col, n);
  for (let i = 0; i < prof.length - 1; i++) {
    const p = prof[i], q = prof[i + 1], n = [0, 1, q[1] > p[1] ? 1 : q[1] < p[1] ? -1 : 0];
    if (i === 0 && q[1] > p[1]) { // água da frente em fiadas (dente de serra)
      const courses = Math.max(3, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / .38));
      for (let k = 0; k < courses; k++) {
        const k0 = k / courses, k1 = (k + 1) / courses, c = jitter(slate, rnd, .06);
        const a = [p[0] + (q[0] - p[0]) * k0, p[1] + (q[1] - p[1]) * k0 - .05], b = [p[0] + (q[0] - p[0]) * k1, p[1] + (q[1] - p[1]) * k1];
        roofQuad(L0.roof, a, b, c, n);
        roofQuad(L0.roof, a, [a[0], a[1] + .05], c.clone().multiplyScalar(.6), [0, 0, 1]);
      }
    } else roofQuad(L0.roof, p, q, jitter(slate, rnd, .04), n);
  }
  if (prof.length > 2) {
    const ri = prof.findIndex(p => p[1] === topY);
    L0.roof.box(-F / 2, topY - .02, prof[ri][0] - .08, F / 2, topY + .08, prof[ri][0] + .08, C("#4a3e38"));
    for (const sx of [-1, 1]) for (let i = 1; i < prof.length - 1; i++) // empenas laterais (leque)
      L0.brick.tri([sx * F / 2, prof[0][1], prof[0][0]], [sx * F / 2, prof[i][1], prof[i][0]], [sx * F / 2, prof[i + 1][1], prof[i + 1][0]], bT, [sx, 0, 0]);
  } else L0.brick.box(-F / 2, rb, zB, F / 2, rb + .45, zF, bT, { py: true, pz: true });
  L0.brick.box(-F / 2, rb, zF, F / 2, H - .08, -.35, bT, { pz: true }); // fundo da platibanda
  // trapeiras: uma por coluna na mansarda; às vezes uma no telhado de duas águas
  const dormers = roofType === "mansarda" ? spec.cols.map(x => ({ x, k: .5, seg: 0 })) : roofType === "duas_aguas" && rnd() < .5 ? [{ x: (rnd() - .5) * F * .3, k: .45, seg: 0 }] : [];
  for (const dm of dormers) {
    const p = prof[0], q = prof[1], dx = dm.x, dw = .55;
    const dzc = p[0] + (q[0] - p[0]) * dm.k, dyc = p[1] + (q[1] - p[1]) * dm.k - .3;
    L0.roof.box(dx - dw, rb + .05, dzc - 1.0, dx + dw, dyc + 1.05, dzc, slate.clone().multiplyScalar(.85), { ny: true, pz: true });
    L0.roof.quad([dx - dw, rb + .05, dzc], [dx + dw, rb + .05, dzc], [dx + dw, dyc, dzc], [dx - dw, dyc, dzc], slate.clone().multiplyScalar(.85), [0, 0, 1]);
    L0.roof.quad([dx - dw, dyc + .9, dzc], [dx + dw, dyc + .9, dzc], [dx + dw, dyc + 1.05, dzc], [dx - dw, dyc + 1.05, dzc], slate.clone().multiplyScalar(.85), [0, 0, 1]);
    for (const sx of [-1, 1]) L0.roof.quad([dx + sx * dw, dyc, dzc], [dx + sx * .4, dyc, dzc], [dx + sx * .4, dyc + .9, dzc], [dx + sx * dw, dyc + .9, dzc], slate.clone().multiplyScalar(.85), [0, 0, 1]);
    L0.glass.quad([dx - .4, dyc, dzc - .08], [dx + .4, dyc, dzc - .08], [dx + .4, dyc + .9, dzc - .08], [dx - .4, dyc + .9, dzc - .08], C("#141a22"), [0, 0, 1]);
    L0.trim.box(dx - .4, dyc, dzc - .1, dx + .4, dyc + .06, dzc - .04, C(PAINT));
    L0.trim.box(dx - .4, dyc + .45, dzc - .1, dx + .4, dyc + .49, dzc - .04, C(PAINT));
    L0.trim.box(dx - .02, dyc, dzc - .1, dx + .02, dyc + .9, dzc - .05, C(PAINT));
    L0.roof.box(dx - dw - .06, dyc + 1.05, dzc - 1.05, dx + dw + .06, dyc + 1.12, dzc + .08, C("#2c2f35"));
    if (winOut) winOut.push({ x: dx, y: dyc + .45, z: dzc - .08, w: .8, h: .9, floor: 99, dormer: true });
  }
  // chaminé na parede-meia (lado +x), com potes de barro
  const chX = F / 2, chZ = ridgeZ + (rnd() - .5) * 1.2, chTop = topY + 1.1 + rnd() * .6;
  L0.brick.box(chX - .45, rb, chZ - .8, chX + .45, chTop, chZ + .8, bT.clone().multiplyScalar(.85));
  L0.trim.box(chX - .52, chTop, chZ - .87, chX + .52, chTop + .12, chZ + .87, stone);
  const npots = 3 + ((rnd() * 2) | 0);
  for (let i = 0; i < npots; i++) {
    const m = new THREE.Matrix4().makeTranslation(chX, chTop + .12 + .22, chZ - .55 + i * 1.1 / (npots - 1));
    L0.roof.geo(POTG, m, jitter(C(POT), rnd, .1));
  }
  // embasamento abaixo do chão (esconde frestas em calçada inclinada)
  L0.trim.box(-F / 2, -.5, -.2, F / 2, .02, .04, stuccoCol.clone().multiplyScalar(.6), { ny: true });

  // ---- nível 1: caixas + janelas como faixas
  const B1 = new Builder();
  B1.box(-F / 2, -.4, -D, F / 2, H, 0, wallC(H), { pz: true });
  // faixas de janela recuadas (o mesmo recuo do nível 0): a vidraça acesa do 05 fica visível nos dois níveis
  const bands = [];
  for (let f = 0; f <= nf; f++) {
    const os = opens.filter(o => o.f === f && o.type === "win"); if (!os.length) continue;
    bands.push({ x0: Math.min(...os.map(o => o.x0)), x1: Math.max(...os.map(o => o.x1)), y0: Math.min(...os.map(o => o.y0)), y1: Math.max(...os.map(o => o.y1)), col: C("#141a22"), d: rd });
  }
  const door = opens.find(o => o.type === "door");
  if (door) bands.push({ ...door, col: doorCol, d: .3 });
  const bx = [...new Set([-F / 2, F / 2, ...bands.flatMap(o => [o.x0, o.x1])])].sort((a, b) => a - b);
  const by = [...new Set([-.4, H, gfTop, ...bands.flatMap(o => [o.y0, o.y1])])].sort((a, b) => a - b);
  for (let i = 0; i < bx.length - 1; i++) for (let j = 0; j < by.length - 1; j++) {
    const mx = (bx[i] + bx[i + 1]) / 2, my = (by[j] + by[j + 1]) / 2;
    if (bands.some(o => mx > o.x0 && mx < o.x1 && my > o.y0 && my < o.y1)) continue;
    B1.quad([bx[i], by[j], 0], [bx[i + 1], by[j], 0], [bx[i + 1], by[j + 1], 0], [bx[i], by[j + 1], 0], wallC(my), [0, 0, 1]);
  }
  for (const o of bands) {
    const rc = wallC((o.y0 + o.y1) / 2).clone().multiplyScalar(.75), d = o.d;
    B1.quad([o.x0, o.y0, -d], [o.x1, o.y0, -d], [o.x1, o.y1, -d], [o.x0, o.y1, -d], o.col, [0, 0, 1]);
    B1.quad([o.x0, o.y0, 0], [o.x0, o.y0, -d], [o.x0, o.y1, -d], [o.x0, o.y1, 0], rc, [1, 0, 0]);
    B1.quad([o.x1, o.y0, 0], [o.x1, o.y1, 0], [o.x1, o.y1, -d], [o.x1, o.y0, -d], rc, [-1, 0, 0]);
    B1.quad([o.x0, o.y1, 0], [o.x1, o.y1, 0], [o.x1, o.y1, -d], [o.x0, o.y1, -d], rc, [0, -1, 0]);
    B1.quad([o.x0, o.y0, 0], [o.x0, o.y0, -d], [o.x1, o.y0, -d], [o.x1, o.y0, 0], rc, [0, 1, 0]);
  }
  B1.box(-F / 2, Hc - .3, 0, F / 2, Hc, .2, stone, { nz: true });
  for (let i = 0; i < prof.length - 1; i++) { const p = prof[i], q = prof[i + 1]; roofQuad(B1, p, q, slate, [0, 1, q[1] > p[1] ? 1 : q[1] < p[1] ? -1 : 0]); }
  B1.box(chX - .45, rb, chZ - .8, chX + .45, chTop, chZ + .8, bF.clone().multiplyScalar(.85), { ny: true });

  // ---- nível 2: uma caixa (topo cinza ardósia)
  const B2 = new Builder(), y2 = H + (topY - rb) * .4;
  B2.box(-F / 2, -.4, -D, F / 2, y2, 0, wallC(H), { py: true, ny: true });
  B2.quad([-F / 2, y2, 0], [F / 2, y2, 0], [F / 2, y2, -D], [-F / 2, y2, -D], slate, [0, 1, 0]);

  return { L0, B1, B2 };
}
let BAR, POTG; // geometrias compartilhadas pequenas

// ---------- palácio/colunata de pedra clara (frente voltada para +z local) ----------
function flutedColumn(r, h, flutes, seg) {
  const g = new THREE.CylinderGeometry(r * .88, r, h, seg, 1, true);
  const P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), z = P.getZ(i), a = Math.atan2(z, x), k = 1 - .05 * Math.pow(Math.abs(Math.cos(a * flutes / 2)), .6);
    P.setX(i, x * k); P.setZ(i, z * k);
  }
  g.computeVertexNormals();
  return g;
}
function palace(spec, rnd) {
  const W = spec.w || 16, D = Math.max(4.5, spec.d || 9), Htot = spec.h || 6.6, nCol = spec.columns || 8, steps = spec.steps || 3;
  const colR = spec.colRadius || .32, spacing = spec.colSpacing || (W - 1.8) / (nCol - 1);
  const mp = spec._mapped; // com o mapa de cantaria do 01 (arenito claro), cor de vértice perto do branco
  const st = mp ? C("#ffffff") : C("#e6d6b4"), st2 = mp ? C("#ece4d6") : C("#d8c59c"), dark = C("#3a2f25"), sh = mp ? C("#dcd0bc") : C("#c9b48a");
  const L0 = new Builder(), L1 = new Builder(), L2 = new Builder();
  const base = steps * .25, colH = Math.max(3, Htot - base - 1.31), front = D / 2 - .6;
  const M = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
  // plataforma em degraus
  for (let s = 0; s < steps; s++) { const e = (steps - 1 - s) * .4; L0.box(-W / 2 - e, s ? s * .25 : -.6, -D / 2 - e, W / 2 + e, (s + 1) * .25, D / 2 + e, s % 2 ? st : st2); }
  L1.box(-W / 2 - .8, -.6, -D / 2 - .8, W / 2 + .8, base, D / 2 + .8, st2);
  // bloco de trás com portal escuro
  const backZ = Math.min(-D / 2 + 2.6, front - 1.6);
  L0.box(-W / 2 + .3, base, -D / 2 + .3, W / 2 - .3, base + colH + 1.3, backZ, st2, { pz: true });
  const pw = 1.6, ph = 3.4;
  const xs = [-W / 2 + .3, -pw / 2, pw / 2, W / 2 - .3];
  L0.quad([xs[0], base, backZ], [xs[1], base, backZ], [xs[1], base + colH + 1.3, backZ], [xs[0], base + colH + 1.3, backZ], st2, [0, 0, 1]);
  L0.quad([xs[2], base, backZ], [xs[3], base, backZ], [xs[3], base + colH + 1.3, backZ], [xs[2], base + colH + 1.3, backZ], st2, [0, 0, 1]);
  L0.quad([xs[1], base + ph, backZ], [xs[2], base + ph, backZ], [xs[2], base + colH + 1.3, backZ], [xs[1], base + colH + 1.3, backZ], st2, [0, 0, 1]);
  L0.box(-pw / 2, base, backZ - .8, pw / 2, base + ph, backZ - .79, dark);
  L0.quad([-pw / 2, base, backZ], [-pw / 2, base, backZ - .8], [-pw / 2, base + ph, backZ - .8], [-pw / 2, base + ph, backZ], sh, [1, 0, 0]);
  L0.quad([pw / 2, base, backZ], [pw / 2, base + ph, backZ], [pw / 2, base + ph, backZ - .8], [pw / 2, base, backZ - .8], sh, [-1, 0, 0]);
  L0.quad([-pw / 2, base + ph, backZ], [pw / 2, base + ph, backZ], [pw / 2, base + ph, backZ - .8], [-pw / 2, base + ph, backZ - .8], sh.clone().multiplyScalar(.7), [0, -1, 0]);
  L0.box(-pw / 2 - .25, base + ph, backZ, pw / 2 + .25, base + ph + .4, backZ + .12, st);
  // nichos/janelas cegas no bloco de trás
  for (const sx of [-1, 1]) for (let i = 1; i <= 2; i++) {
    const cx = sx * (pw / 2 + i * (W / 2 - pw / 2) / 3);
    L0.box(cx - .45, base + 1.2, backZ, cx + .45, base + 3.1, backZ + .02, dark.clone().lerp(st2, .35));
  }
  // colunas caneladas com base e capitel
  const colG = flutedColumn(colR, colH - .5, 16, 24), colG1 = new THREE.CylinderGeometry(colR * .9, colR, colH, 8, 1, true);
  const baseG = new THREE.CylinderGeometry(colR * 1.3, colR * 1.38, .22, 16), capG = new THREE.CylinderGeometry(colR * 1.3, colR * .88, .22, 16);
  const geos0 = [], geos1 = [];
  for (let i = 0; i < nCol; i++) {
    const x = (i - (nCol - 1) / 2) * spacing;
    L0.geo(baseG, M(x, base + .11, front), st);
    L0.box(x - .46, base, front - .46, x + .46, base + .06, front + .46, st2);
    L0.geo(colG, M(x, base + .22 + (colH - .5) / 2, front), jitter(st, rnd, .03));
    L0.geo(capG, M(x, base + colH - .17, front), st);
    L0.box(x - .48, base + colH - .06, front - .48, x + .48, base + colH + .06, front + .48, st);
    L1.geo(colG1, M(x, base + colH / 2, front), st);
  }
  // entablamento (arquitrave, friso com tríglifos, cornija) e teto
  const eY = base + colH + .06;
  L0.box(-W / 2 + .3, eY, front - .55, W / 2 - .3, eY + .5, front + .5, st);
  L0.box(-W / 2 + .3, eY + .5, front - .5, W / 2 - .3, eY + 1.0, front + .45, st2);
  for (let x = -W / 2 + .7; x < W / 2 - .5; x += .9) L0.box(x - .14, eY + .52, front + .45, x + .14, eY + .98, front + .5, st);
  L0.box(-W / 2 + .1, eY + 1.0, front - .7, W / 2 - .1, eY + 1.25, front + .72, st);
  L0.box(-W / 2 + .3, eY + .5, backZ, W / 2 - .3, eY + 1.0, front - .5, st2, { pz: true, ny: true });
  L0.box(-W / 2 + .1, eY + 1.0, -D / 2 + .1, W / 2 - .1, eY + 1.25, front - .7, st, { pz: true });
  // cúpula baixa
  const dR = Math.min(2.2, Math.max(1.2, (backZ + D / 2) * .75)), dZ = (backZ - D / 2 + .3) / 2;
  const dome = new THREE.SphereGeometry(dR, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  L0.geo(new THREE.CylinderGeometry(dR + .1, dR + .1, .7, 20, 1), M(0, eY + 1.6, dZ), st2);
  L0.geo(dome, M(0, eY + 1.95, dZ), st);
  // nível 1
  L1.box(-W / 2 + .3, base, -D / 2 + .3, W / 2 - .3, base + colH + 1.3, backZ, st2);
  L1.box(-pw / 2, base, backZ, pw / 2, base + ph, backZ + .01, dark);
  L1.box(-W / 2 + .1, eY, front - .6, W / 2 - .1, eY + 1.25, front + .7, st);
  L1.geo(new THREE.SphereGeometry(dR, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2), M(0, eY + 1.95, dZ), st);
  L1.geo(new THREE.CylinderGeometry(dR + .1, dR + .1, .7, 10, 1, true), M(0, eY + 1.6, dZ), st2);
  // nível 2
  L2.box(-W / 2, -.6, -D / 2, W / 2, eY + 1.25, D / 2, st2, { ny: true });
  L2.box(-dR * .8, eY + 1.25, dZ - dR * .8, dR * .8, eY + 1.95 + dR * .7, dZ + dR * .8, st, { ny: true });
  return { L0, L1, L2 };
}

// ---------- palmeiras ----------
// Palmeira: mesma forma (seed) em dois níveis de qualidade. q=0 detalhada, q=1 simplificada (mesma silhueta, menos polígonos)
function palmBuild(seed, q) {
  const rnd = ((r) => () => r())(rng0(seed)), jr = rng0(seed + 999); // jr: só para cor/jitter (não desalinha a forma entre níveis)
  const B = new Builder();
  const H = 6.5 + rnd() * 1.5, bend = .8 + rnd() * 1.4, R = .24;
  const curve = s => [bend * s * s, s * H, bend * .25 * Math.sin(s * 2.5)];
  const M = q ? 8 : 28, seg = q ? 5 : 9, rings = [];
  for (let j = 0; j <= M; j++) {
    const s = j / M, c = curve(s), c2 = curve(Math.min(1, s + .01)), c1 = curve(Math.max(0, s - .01));
    const T = new THREE.Vector3(c2[0] - c1[0], c2[1] - c1[1], c2[2] - c1[2]).normalize();
    const N = new THREE.Vector3().crossVectors(T, new THREE.Vector3(0, 0, 1)).normalize(), Bn = new THREE.Vector3().crossVectors(T, N);
    const r = R * (1 - .38 * s) * (1 + .25 * Math.max(0, .15 - s) * 6) * (q ? 1 : (j % 2 ? .9 : 1.07));
    rings.push({ c, N, Bn, r, s });
  }
  const trunkC = C("#7d6447"), trunkD = C("#68533c");
  for (let j = 0; j < M; j++) {
    const A = rings[j], Bq = rings[j + 1], col = q ? trunkC.clone().lerp(trunkD, .5) : (j % 2 ? trunkD : trunkC);
    for (let k = 0; k < seg; k++) {
      const a0 = k / seg * Math.PI * 2, a1 = (k + 1) / seg * Math.PI * 2;
      const P = (R_, a) => [R_.c[0] + (R_.N.x * Math.cos(a) + R_.Bn.x * Math.sin(a)) * R_.r, R_.c[1] + (R_.N.y * Math.cos(a) + R_.Bn.y * Math.sin(a)) * R_.r, R_.c[2] + (R_.N.z * Math.cos(a) + R_.Bn.z * Math.sin(a)) * R_.r];
      const p0 = P(A, a0), p1 = P(A, a1), p2 = P(Bq, a1), p3 = P(Bq, a0);
      const mid = (a0 + a1) / 2, out = [A.N.x * Math.cos(mid) + A.Bn.x * Math.sin(mid), A.N.y * Math.cos(mid) + A.Bn.y * Math.sin(mid), A.N.z * Math.cos(mid) + A.Bn.z * Math.sin(mid)];
      B.quad(p0, p1, p2, p3, col, out);
    }
  }
  const top = curve(1);
  const frond = (phi, elev, L, droop, col, nLeaf, leafLen, rachis) => {
    const h = [Math.cos(phi), 0, Math.sin(phi)], side = [-Math.sin(phi), 0, Math.cos(phi)];
    const P = s => [top[0] + h[0] * s * L * Math.cos(elev), top[1] + s * L * Math.sin(elev) - droop * s * s * L, top[2] + h[2] * s * L * Math.cos(elev)];
    const bw = q ? .5 / nLeaf : .035 / L * 2; // no nível 1 os folíolos são mais largos (cobrem a mesma área)
    for (let i = 0; i < nLeaf; i++) {
      const s0 = .06 + i / nLeaf * .92, a = P(s0), b = P(Math.min(1, s0 + bw));
      const l = leafLen * (Math.sin(Math.PI * Math.min(1, s0 * 1.05)) * .8 + .25);
      const c = jitter(col, jr, .1);
      for (const sd of [-1, 1]) {
        const tip = [(a[0] + b[0]) / 2 + side[0] * sd * l * .9 + h[0] * l * .4, (a[1] + b[1]) / 2 - l * .38, (a[2] + b[2]) / 2 + side[2] * sd * l * .9 + h[2] * l * .4];
        const n = [side[0] * sd * .4, 1, side[2] * sd * .4];
        if (q) B.tri2(a, b, tip, c, n);
        else {
          const mid = [(a[0] * .5 + tip[0] * .5) + h[0] * .05, (a[1] * .5 + tip[1] * .5) + .02, (a[2] * .5 + tip[2] * .5) + h[2] * .05];
          B.tri2(a, b, mid, c, n); B.tri2(b, tip, mid, c.clone().multiplyScalar(.9), n); // folíolo fino em duas partes (levemente dobrado)
        }
      }
    }
    if (rachis) for (let i = 0; i < 6; i++) { // ráquis (nervura central)
      const a = P(i / 6), b = P((i + 1) / 6), w = .035 * (1 - i / 7);
      B.quad2([a[0] - side[0] * w, a[1], a[2] - side[2] * w], [a[0] + side[0] * w, a[1], a[2] + side[2] * w], [b[0] + side[0] * w, b[1], b[2] + side[2] * w], [b[0] - side[0] * w, b[1], b[2] - side[2] * w], C("#6f7a3a"), [0, 1, 0]);
    }
  };
  const green = C("#4a6a28"), yel = C("#7a7a34"), dry = C("#8a6b3e");
  const nF = 13;
  for (let i = 0; i < nF; i++) {
    const phi = i / nF * Math.PI * 2 + rnd() * .3, up = i % 3 === 0;
    const elev = up ? .9 + rnd() * .3 : .25 + rnd() * .35, L = 2.6 + rnd() * .7, droop = up ? .7 : 1.0 + rnd() * .4, col = up ? green : (rnd() < .3 ? yel : green);
    if (q && i % 3 === 2) continue; // nível 1: menos folhas
    frond(phi, elev, L, droop, col, q ? 7 : 26, q ? .75 : .7, !q);
  }
  for (let i = 0; i < 5; i++) { // folhas secas penduradas
    const phi = rnd() * Math.PI * 2, elev = -.9 - rnd() * .4, L = 1.6 + rnd() * .4;
    if (!q || i < 2) frond(phi, elev, L, .1, dry, q ? 4 : 10, .3, false);
  }
  if (!q) { // cachos de tâmaras
    const ico = new THREE.IcosahedronGeometry(.2, 0);
    for (let i = 0; i < 3; i++) {
      const a = rnd() * Math.PI * 2;
      B.geo(ico, new THREE.Matrix4().makeTranslation(top[0] + Math.cos(a) * .35, top[1] - .35, top[2] + Math.sin(a) * .35), C("#a8642a"));
    }
  }
  return { geo: B.build(), H, top };
}
const rng0 = seed => { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
function palmCardTexture() {
  const cv = document.createElement("canvas"); cv.width = 128; cv.height = 256;
  const g = cv.getContext("2d");
  g.strokeStyle = "#6e573d"; g.lineWidth = 9; g.lineCap = "round";
  g.beginPath(); g.moveTo(64, 256); g.quadraticCurveTo(60, 150, 70, 70); g.stroke();
  const fr = (a, len, droop) => {
    g.strokeStyle = "#4a6a28"; g.lineWidth = 4;
    for (let i = 0; i < 18; i++) {
      const s = i / 18, x = 70 + Math.cos(a) * len * s, y = 70 - Math.sin(a) * len * s + droop * s * s;
      const l = 14 * Math.sin(Math.PI * Math.min(1, s + .1));
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a + 1.9) * l, y - Math.sin(a + 1.9) * l + l * .6); g.stroke();
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a - 1.9) * l, y - Math.sin(a - 1.9) * l + l * .6); g.stroke();
    }
    g.lineWidth = 3; g.beginPath(); g.moveTo(70, 70);
    g.quadraticCurveTo(70 + Math.cos(a) * len * .5, 70 - Math.sin(a) * len * .5, 70 + Math.cos(a) * len, 70 - Math.sin(a) * len + droop); g.stroke();
  };
  for (const [a, l, d] of [[.2, 56, 40], [2.9, 56, 40], [.7, 50, 22], [2.4, 50, 22], [1.3, 40, 6], [1.85, 40, 6], [-.2, 46, 46], [3.35, 46, 46]]) fr(a, l, d);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 2;
  return t;
}
function palmCardGeo(H) {
  const g1 = new THREE.PlaneGeometry(H * .62, H * 1.18); g1.translate(0, H * .59, 0);
  const g2 = g1.clone().rotateY(Math.PI / 2);
  const g = mergeGeometries([g1, g2]);
  const N = g.attributes.normal; for (let i = 0; i < N.count; i++) N.setXYZ(i, 0, 1, 0); // luz de folhagem: normal para cima
  return g;
}

// ---------- módulo ----------
const state = { objects: [], byEnv: { deserto: [], londres: [] } };

export default {
  id: "10_level_of_detail",
  async setup(ctx) {
    const t0 = performance.now();
    const W = ctx.world, layout = W.layout || (W.layout = {});
    BAR = new THREE.BoxGeometry(.025, 1, .02);
    POTG = new THREE.CylinderGeometry(.09, .12, .45, 8, 1);
    const M = makeMaterials(ctx);
    const rnd = ctx.rng(1010);
    const gh = (env, x, z) => (W.groundHeightEnv ? W.groundHeightEnv(env, x, z) : W.groundHeight ? W.groundHeight(x, z) : 0) || 0;
    const created = { buildings: false, palms: false };
    if (!layout.street) layout.street = { halfWidth: 4, sidewalk: 1.6 };
    if (!layout.buildings || !layout.buildings.length) { layout.buildings = defaultLondon(layout, rnd); created.buildings = true; }
    const pal = layout.palace || { x: 3, z: -13, w: 16, d: 9, rot: 0 };
    if (!layout.palace) layout.palace = pal;
    if (!layout.palms || !layout.palms.length) { layout.palms = defaultPalms(rnd, pal); created.palms = true; }

    const windows = [];
    const lodOf = (levels, dists, env, kind, data) => {
      const lod = new THREE.LOD(); lod.autoUpdate = false; lod.name = "lod_" + kind;
      levels.forEach((o, i) => lod.addLevel(o, dists[i], i ? HYST : 0));
      const tris = levels.map(o => { let n = 0; o.traverse(m => { if (m.isMesh) n += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3; }); return n; });
      lod.userData = { kind, env, tris, ...data };
      W.envGroups[env].add(lod);
      state.objects.push(lod); state.byEnv[env].push(lod);
      return lod;
    };
    const mesh = (geo, mat, cast = true, recv = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = recv; return m; };

    // ---- Londres
    const blds = [];
    for (const b of layout.buildings) {
      const side = b.x >= 0 ? 1 : -1; // +1: prédio em x>0, fachada voltada para -x (igual ao 05)
      const F = b.d, D = b.w, H = b.h;
      const r = ctx.rng((b.seed ?? Math.floor((b.x * 131 + b.z * 977) * 10)) >>> 0);
      const nc = Math.max(1, Math.floor(b.d / 2.1)), pitch = b.d / nc;
      const toLocal = zc => side > 0 ? zc - b.z : -(zc - b.z); // z do mundo -> x local
      const cols = []; for (let c = 0; c < nc; c++) cols.push(toLocal(b.z - b.d / 2 + pitch * (c + .5)));
      const dc = b.door != null ? (b.door ? nc - 1 : 0) : (r() < .5 ? 0 : nc - 1);
      const wl = [];
      const { L0, B1, B2 } = terraceHouse({ F, D, H, color: b.color, roof: b.roof, cols, doorX: cols[dc], brickAvg: M.brickAvg }, r, wl);
      const g0 = new THREE.Group();
      for (const k of ["brick", "trim", "glass", "roof"]) if (!L0[k].empty) g0.add(mesh(L0[k].build(), M[k]));
      const g1 = mesh(B1.build(), M.far), g2 = mesh(B2.build(), M.far, false, true);
      const fx = b.x - side * b.w / 2;
      const lod = lodOf([g0, g1, g2], DIST.building, "londres", "building", { building: b });
      lod.position.set(fx, gh("londres", fx - side * .05, b.z), b.z);
      lod.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      lod.updateMatrixWorld(true);
      for (const w of wl) {
        const p = new THREE.Vector3(w.x, w.y, w.z).applyMatrix4(lod.matrixWorld);
        windows.push({ x: p.x, y: p.y, z: p.z, w: w.w, h: w.h, nx: -side, nz: 0, floor: w.floor, door: !!w.door, building: blds.length });
      }
      blds.push(lod);
    }

    // ---- Deserto: palácio
    const P = palace({ ...pal, _mapped: M.stoneMapped }, ctx.rng(77));
    const pLod = lodOf([mesh(P.L0.build(), M.stone), mesh(P.L1.build(), M.stone), mesh(P.L2.build(), M.stone)], DIST.palace, "deserto", "palace", {});
    pLod.position.set(pal.x, pal.y ?? gh("deserto", pal.x, pal.z), pal.z); pLod.rotation.y = pal.rot ?? ({ "+z": 0, "-z": Math.PI, "+x": Math.PI / 2, "-x": -Math.PI / 2 }[pal.facing] || 0); pLod.updateMatrixWorld(true);

    // ---- Deserto: palmeiras (3 variantes compartilhadas)
    const variants = [0, 1, 2].map(i => {
      const d = palmBuild(500 + i * 37, 0), s1 = palmBuild(500 + i * 37, 1);
      return { det: d.geo, simp: s1.geo, card: palmCardGeo(d.H), H: d.H, tris: [d.geo, s1.geo].map(g => g.attributes.position.count / 3) };
    });
    const cardMat = new THREE.MeshStandardMaterial({ map: palmCardTexture(), alphaTest: .5, side: THREE.DoubleSide, roughness: .85, name: "lod_palmcard" });
    const palms = [];
    for (const p of layout.palms) {
      const v = variants[Math.floor(Math.abs(p.x * 7.3 + p.z * 3.1)) % 3], s = p.s || 1;
      const lod = lodOf([mesh(v.det, M.palm), mesh(v.simp, M.palm, true, false), mesh(v.card, cardMat, false, false)], DIST.palm.map(d => d * Math.sqrt(s)), "deserto", "palm", { palm: p });
      lod.position.set(p.x, (p.y ?? gh("deserto", p.x, p.z)) - .05, p.z); lod.rotation.y = p.leanDir ?? p.rot ?? Math.abs(p.x * 1.7 + p.z * .9) % (Math.PI * 2); lod.scale.setScalar(s);
      lod.updateMatrixWorld(true);
      palms.push(lod);
    }

    ctx.lod = { objects: state.objects, buildings: blds, palms, palace: pLod, windows, distances: DIST, materials: M, created };
    ctx.stats.lod = { l0: 0, l1: 0, l2: 0, total: state.objects.length, setupMs: Math.round(performance.now() - t0), defaultLayout: created };
  },
  update(ctx) {
    const cam = ctx.camera; cam.updateMatrixWorld();
    const env = ctx.shot?.env, list = state.byEnv[env] || [];
    const n = [0, 0, 0]; let tris = 0;
    for (const lod of list) { lod.update(cam); const l = lod.getCurrentLevel(); n[l]++; tris += lod.userData.tris[l]; }
    Object.assign(ctx.stats.lod, { l0: n[0], l1: n[1], l2: n[2], env, total: list.length, tris: Math.round(tris) });
  },
};

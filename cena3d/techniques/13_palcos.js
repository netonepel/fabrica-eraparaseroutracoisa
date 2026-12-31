// 13 Palcos: ambientes genéricos e reutilizáveis para os temas (cada vídeo é de um tema diferente).
// Roda logo depois do 12 e antes do 02. Para cada ambiente cria:
//   ctx.world.envGroups[nome]   Group (visível só nas tomadas com env === nome)
//   ctx.world.ground[nome]      Mesh do chão
//   ctx.world.extraGround[nome] (x,z) => altura do chão (o 12 consulta em groundHeight/groundHeightEnv)
//   ctx.palcos[nome]            o que o tema precisa saber (ver PALCO abaixo)
// Ambientes:
//   estudio          fundo infinito curvo, chão brilhante (reflexo do 06), softboxes, pedestal de 0,9 m.
//                    Cor por tomada: shot.estudioCor = "branco"|"cinza"|"preto"|"azul"|"amarelo"|"rosa"|"verde"|
//                    "laranja"|"vermelho"|"teal"|"roxo" ou "#rrggbb". shot.estudioPedestal = false esconde o pedestal.
//   cozinha          cozinha doméstica: ilha central com tampo de pedra (0,94 m), armários, azulejo, pia, fogão
//                    com panelas, geladeira, janelas com luz do dia, 2 pendentes sobre a ilha.
//   oficina          garagem: bancada de madeira (0,90 m), painel perfurado com ferramentas genéricas, estante,
//                    gaveteiro, pneus, chão de concreto, lâmpada pendente.
//   laboratorio      laboratório antigo (1900-1950): bancada de tampo preto (0,92 m), vidrarias, lousa com rabiscos,
//                    janelas altas, estante de frascos, relógio de parede, piso de tábuas.
//   farmacia_antiga  balcão de madeira escura (1,00 m) e estante até o teto com potes sem rótulo, gaveteiro,
//                    balança, almofariz, globos pendentes, piso xadrez.
//   rua_moderna      rua de cidade de dia: calçada (área central, +0,15 m), mesa de café (0,75 m), rua com faixas,
//                    carros genéricos estacionados, prédios simples, postes, árvores.
//   fabrica          galpão: esteira ao longo de x passando pelo centro (0,93 m, caixas andando), máquinas,
//                    tanques, ponte rolante, janelas altas, luminárias industriais.
// Nada de marca, logo, rótulo legível ou personagem real.
//
// PALCO = ctx.palcos[nome] = {
//   nome, interno, mesaY (altura do tampo onde o objeto do tema fica), chaoY,
//   area {x0,x1,z0,z1} (retângulo livre do tampo, em volta de x=0,z=0), centro [0, mesaY, 0],
//   props {nome: Object3D}  (coisas do ambiente que o tema pode esconder/mover: props.panelas.visible = false)
//   sol {az, elev, intensidade, cor}  (luz da janela; vale quando a tomada NÃO dá sunAz)
//   envMap (PMREM do próprio ambiente), envIntensity, fundo (Color), nevoa {cor, densidade}, amb {ceu, chao, intensidade}
//   praticas [{tipo, pos, alvo, ...}] (o 05 cria luminária + luz), reflexo {y,x0,x1,z0,z1,forca,borrao} (o 06),
//   poeira {caixa:[x0,y0,z0,x1,y1,z1], n, brilho, cor} (o 03), ceu {...} (externos: ajustes do céu do 02)
//   esteira (fabrica) {y, z, x0, x1, velocidade}  // a tomada pode dar shot.esteira = m/s (0 para parar)
// }
// ctx.palcosUtil = { Kit, roundBox, mat, makeCar, makeJar, texturas }  (para temas reaproveitarem)
// Câmeras prontas: import { cam, MESA } from "../techniques/13_palcos.js" no arquivo do tema.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const MESA = { estudio: .9, cozinha: .94, oficina: .9, laboratorio: .92, farmacia_antiga: 1.0, rua_moderna: .9, fabrica: .93 };
export const AMBIENTES = Object.keys(MESA);
export const CORES_ESTUDIO = {
  branco: "#e9e7e2", cinza: "#8d9096", preto: "#141416", azul: "#2f6fb8", amarelo: "#f2c230", rosa: "#e98aa8",
  verde: "#4e9a62", laranja: "#e8783a", vermelho: "#b8323a", teal: "#2a8f8a", roxo: "#6a4aa0", creme: "#e8d9b8",
};

// ---------- câmeras prontas (use nas tomadas: cam: cam.orbita({...})) ----------
const lerp = (a, b, k) => a + (b - a) * k;
const ease = k => k * k * (3 - 2 * k);
const L3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
export const cam = {
  // gira em volta do alvo de 'de' a 'ate' (radianos; 0 = câmera em +z olhando para -z), aproximando 'zoom' (0..1)
  orbita: ({ alvo = [0, 1, 0], raio = 1.2, altura = .35, de = -.35, ate = .35, fov = 38, zoom = 0, sobe = 0 } = {}) => t => {
    const k = ease(t), a = lerp(de, ate, k), r = raio * (1 - zoom * k);
    return { pos: [alvo[0] + Math.sin(a) * r, alvo[1] + altura + sobe * k, alvo[2] + Math.cos(a) * r], look: alvo, fov };
  },
  // vai de um ponto a outro olhando sempre para o alvo (push-in, dolly lateral)
  aproxima: ({ alvo = [0, 1, 0], de = [0, 1.4, 2.5], ate = [0, 1.2, 1.2], fov = 38 } = {}) => t => ({ pos: L3(de, ate, ease(t)), look: alvo, fov }),
  // travelling: câmera e alvo andam juntos
  travelling: ({ de = [-1, 1.4, 2], ate = [1, 1.4, 2], olharDe = [-1, 1, 0], olharAte = [1, 1, 0], fov = 40 } = {}) => t => {
    const k = ease(t); return { pos: L3(de, ate, k), look: L3(olharDe, olharAte, k), fov };
  },
  // grua: sobe e inclina, revelando o ambiente
  grua: ({ alvo = [0, 1, 0], dist = 2.4, de = .4, ate = 2.2, fov = 42, ang = .25 } = {}) => t => {
    const k = ease(t), y = lerp(de, ate, k);
    return { pos: [alvo[0] + Math.sin(ang) * dist, alvo[1] + y - .5, alvo[2] + Math.cos(ang) * dist], look: alvo, fov };
  },
};

// ---------- utilidades ----------
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
function mat(color, rough = .7, metal = 0, extra = {}) { return new THREE.MeshStandardMaterial(Object.assign({ color, roughness: rough, metalness: metal }, extra)); }
function roundBox(w, h, d, r = .01, seg = 2) { return new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4)); }
const BOX = new THREE.BoxGeometry(1, 1, 1);

// junta geometrias estáticas por material num Mesh só (poucas draw calls no SwiftShader)
class Kit {
  constructor() { this.by = new Map(); this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); }
  add(geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    this._e.set(rx, ry, rz); this._q.setFromEuler(this._e);
    this._m.compose(V3(x, y, z), this._q, V3(sx, sy, sz));
    return this.addM(geo, m, this._m);
  }
  box(m, x0, y0, z0, x1, y1, z1, r = 0) { // caixa por cantos (mais fácil de pensar em móveis)
    const w = Math.abs(x1 - x0), h = Math.abs(y1 - y0), d = Math.abs(z1 - z0);
    if (r > 0) return this.add(roundBox(w, h, d, r), m, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    return this.add(BOX, m, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, 0, 0, 0, w, h, d);
  }
  addM(geo, m, M4) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal" && k !== "uv") g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!g.attributes.normal) g.computeVertexNormals();
    g.clearGroups(); g.applyMatrix4(M4);
    if (!this.by.has(m)) this.by.set(m, []);
    this.by.get(m).push(g);
  }
  flush(parent, { cast = true, recv = true, name = "kit" } = {}) {
    const out = [];
    for (const [m, list] of this.by) {
      const mesh = new THREE.Mesh(mergeGeometries(list), m);
      mesh.castShadow = cast && !m.transparent && !m.userData.noCast && !m.isMeshBasicMaterial;
      mesh.receiveShadow = recv && !m.isMeshBasicMaterial; mesh.name = name + "_" + (m.name || m.type);
      parent.add(mesh); out.push(mesh);
    }
    this.by.clear();
    return out;
  }
}

// ---------- texturas de canvas (determinísticas) ----------
function cv(w, h, draw) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); return c; }
function tex(c, rx = 1, ry = 1, srgb = true) {
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; return t;
}
const hex = (c, k = 1) => { const o = new THREE.Color(c); o.multiplyScalar(k); return "#" + o.getHexString(); };
function blotches(g, w, h, R, n, cols, r0, r1, a0, a1) {
  for (let i = 0; i < n; i++) {
    const x = R() * w, y = R() * h, r = r0 + R() * (r1 - r0);
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    const c = new THREE.Color(cols[(R() * cols.length) | 0]), a = a0 + R() * (a1 - a0);
    grd.addColorStop(0, `rgba(${c.r * 255 | 0},${c.g * 255 | 0},${c.b * 255 | 0},${a})`); grd.addColorStop(1, `rgba(${c.r * 255 | 0},${c.g * 255 | 0},${c.b * 255 | 0},0)`);
    g.fillStyle = grd;
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { g.save(); g.translate(ox, oy); g.fillRect(x - r, y - r, 2 * r, 2 * r); g.restore(); } // tileável
  }
}
function grainDots(g, w, h, R, n, light, dark, a) {
  for (let i = 0; i < n; i++) { g.fillStyle = R() < .5 ? light : dark; g.globalAlpha = a * R(); g.fillRect(R() * w, R() * h, 1 + R() * 1.5, 1 + R() * 1.5); }
  g.globalAlpha = 1;
}
const T = {
  // azulejo / ladrilho: nx x ny peças por textura
  tiles(R, { px = 512, nx = 4, ny = 4, cols = ["#efeae0"], grout = "#b9b2a6", gw = 5, checker = null, bevel = .18, vary = .06 } = {}) {
    return cv(px, px * ny / nx, (g, w, h) => {
      g.fillStyle = grout; g.fillRect(0, 0, w, h);
      const tw = w / nx, th = h / ny;
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        let c = new THREE.Color(checker ? checker[(i + j) % 2] : cols[(R() * cols.length) | 0]);
        c.multiplyScalar(1 - vary / 2 + R() * vary);
        const x = i * tw + gw / 2, y = j * th + gw / 2, ww = tw - gw, hh = th - gw;
        const grd = g.createLinearGradient(x, y, x + ww, y + hh);
        grd.addColorStop(0, "#" + c.clone().multiplyScalar(1 + bevel * .6).getHexString()); grd.addColorStop(.5, "#" + c.getHexString()); grd.addColorStop(1, "#" + c.clone().multiplyScalar(1 - bevel * .5).getHexString());
        g.fillStyle = grd; g.fillRect(x, y, ww, hh);
      }
      grainDots(g, w, h, R, w * h / 60, "#ffffff", "#000000", .05);
    });
  },
  // tábuas corridas (ao longo de v)
  planks(R, { px = 512, n = 5, cols = ["#8a5a36", "#7a4e2e", "#94623c", "#6e4428"], gap = "#2a1a10" } = {}) {
    return cv(px, px * 2, (g, w, h) => {
      const bw = w / n;
      for (let i = 0; i < n; i++) {
        const off = R() * h, len = h * (.45 + R() * .5);
        for (const [y0, y1] of [[off - h, off - h + len], [off - h + len, off], [off, off + len], [off + len, off + h]]) {
          const c = cols[(R() * cols.length) | 0];
          g.fillStyle = c; g.fillRect(i * bw, y0, bw, y1 - y0);
          g.strokeStyle = hex(c, .8); g.globalAlpha = .35;
          for (let k = 0; k < 9; k++) { g.beginPath(); const x = i * bw + R() * bw, ph = R() * 6; for (let y = y0; y < y1; y += 8) g.lineTo(x + Math.sin(y * .02 + ph) * 3, y); g.stroke(); }
          g.globalAlpha = 1; g.fillStyle = gap; g.fillRect(i * bw, y1 - 1, bw, 2);
        }
        g.fillStyle = gap; g.fillRect(i * bw, 0, 2, h);
      }
      grainDots(g, w, h, R, 6000, "#ffffff", "#000000", .06);
    });
  },
  // veio de madeira para móveis
  wood(R, base = "#6b4226", { px = 256, streaks = 40 } = {}) {
    return cv(px, px, (g, w, h) => {
      g.fillStyle = base; g.fillRect(0, 0, w, h);
      for (let k = 0; k < streaks; k++) {
        g.strokeStyle = hex(base, R() < .5 ? .72 : 1.18); g.globalAlpha = .25 + R() * .3; g.lineWidth = .6 + R() * 2;
        const x0 = R() * w, ph = R() * 6, amp = 2 + R() * 6;
        g.beginPath(); for (let y = -4; y <= h + 4; y += 4) g.lineTo(x0 + Math.sin(y / h * Math.PI * 2 + ph) * amp, y); g.stroke();
      }
      g.globalAlpha = 1; grainDots(g, w, h, R, 2500, "#ffffff", "#000000", .07);
    });
  },
  concrete(R, base = "#8c8a85", { px = 512, stains = true } = {}) {
    return cv(px, px, (g, w, h) => {
      g.fillStyle = base; g.fillRect(0, 0, w, h);
      blotches(g, w, h, R, 70, [hex(base, .8), hex(base, 1.15), hex(base, .9)], 20, 120, .08, .22);
      if (stains) blotches(g, w, h, R, 8, ["#3a332a", "#2a2622"], 15, 60, .1, .25);
      grainDots(g, w, h, R, 30000, "#ffffff", "#000000", .12);
      g.strokeStyle = hex(base, .55); g.globalAlpha = .4; g.lineWidth = 1;
      for (let k = 0; k < 3; k++) { g.beginPath(); let x = R() * w, y = R() * h; g.moveTo(x, y); for (let s = 0; s < 14; s++) { x += (R() - .5) * 30; y += R() * 14; g.lineTo(x, y); } g.stroke(); }
      g.globalAlpha = 1;
    });
  },
  pegboard(R) {
    return cv(256, 256, (g, w, h) => {
      g.fillStyle = "#b8936a"; g.fillRect(0, 0, w, h); grainDots(g, w, h, R, 4000, "#fff", "#000", .08);
      g.fillStyle = "#2a1d12"; for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { g.beginPath(); g.arc(16 + i * 32, 16 + j * 32, 3.2, 0, 7); g.fill(); }
    });
  },
  // lousa: fundo verde-escuro, nuvens de giz apagado, rabiscos e figuras (sem palavras)
  chalk(R) {
    return cv(1024, 512, (g, w, h) => {
      g.fillStyle = "#1f2b24"; g.fillRect(0, 0, w, h);
      blotches(g, w, h, R, 30, ["#cfd8d0"], 40, 160, .03, .08);
      g.strokeStyle = "#e6ece4"; g.lineCap = "round";
      const scrib = (x, y, len) => { g.lineWidth = 2 + R() * 1.5; g.globalAlpha = .65 + R() * .3; g.beginPath(); g.moveTo(x, y); let cx = x; while (cx < x + len) { cx += 6 + R() * 10; g.lineTo(cx, y + (R() - .5) * 14); } g.stroke(); };
      for (let row = 0; row < 7; row++) { let x = 40 + R() * 40; const y = 50 + row * 62; while (x < w * .55) { const l = 30 + R() * 90; scrib(x, y, l); x += l + 18 + R() * 20; } }
      // hexágono (anel), círculos ligados e um gráfico
      g.lineWidth = 3; g.globalAlpha = .8;
      const hx = w * .72, hy = h * .3, r = 55; g.beginPath(); for (let k = 0; k <= 6; k++) g.lineTo(hx + Math.cos(k * Math.PI / 3) * r, hy + Math.sin(k * Math.PI / 3) * r); g.stroke();
      g.beginPath(); g.arc(hx, hy, r * .55, 0, 7); g.stroke();
      for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; g.beginPath(); g.moveTo(hx + Math.cos(a) * r, hy + Math.sin(a) * r); g.lineTo(hx + Math.cos(a) * r * 1.5, hy + Math.sin(a) * r * 1.5); g.stroke(); }
      g.beginPath(); g.moveTo(w * .62, h * .92); g.lineTo(w * .62, h * .58); g.moveTo(w * .62, h * .92); g.lineTo(w * .95, h * .92); g.stroke();
      g.beginPath(); for (let k = 0; k < 40; k++) g.lineTo(w * .62 + k * 8, h * .9 - Math.pow(k / 40, 2) * h * .3 + (R() - .5) * 4); g.stroke();
      g.globalAlpha = 1;
    });
  },
  // fachada: grade de janelas (dia)
  facade(R, { wall = "#c9c2b5", glass = "#3a4654", frame = "#e8e6e0", cols = 4, rows = 6, px = 256 } = {}) {
    return cv(px, px * rows / cols, (g, w, h) => {
      g.fillStyle = wall; g.fillRect(0, 0, w, h); grainDots(g, w, h, R, 3000, "#fff", "#000", .06);
      const cw = w / cols, rh = h / rows;
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const x = i * cw + cw * .18, y = j * rh + rh * .2, ww = cw * .64, hh = rh * .6;
        g.fillStyle = frame; g.fillRect(x - 3, y - 3, ww + 6, hh + 6);
        const grd = g.createLinearGradient(x, y, x + ww * .4, y + hh);
        const k = .85 + R() * .4; grd.addColorStop(0, hex(glass, 1.6 * k)); grd.addColorStop(.45, hex(glass, k)); grd.addColorStop(1, hex(glass, .7 * k));
        g.fillStyle = grd; g.fillRect(x, y, ww, hh);
        if (R() < .4) { g.fillStyle = "rgba(230,225,215,.55)"; g.fillRect(x, y, ww, hh * (.2 + R() * .5)); } // persiana
        g.fillStyle = frame; g.fillRect(x + ww / 2 - 1.5, y, 3, hh);
      }
    });
  },
  asphalt(R) {
    return cv(512, 512, (g, w, h) => {
      g.fillStyle = "#3b3c3e"; g.fillRect(0, 0, w, h);
      blotches(g, w, h, R, 40, ["#2e2f31", "#48494b"], 20, 100, .15, .3);
      grainDots(g, w, h, R, 50000, "#9a9a98", "#151515", .35);
    });
  },
  belt(R) {
    return cv(128, 128, (g, w, h) => {
      g.fillStyle = "#1c1d1f"; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 8; i++) { g.fillStyle = "#2b2c2f"; g.fillRect(i * 16, 0, 6, h); }
      grainDots(g, w, h, R, 2000, "#555", "#000", .3);
    });
  },
  // vidro de janela visto de dentro (emissivo): céu claro em cima, mais quente embaixo, caixilhos
  windowGlow({ nx = 2, ny = 3, frame = "#f0ede6", fw = 10, top = "#cfe3ff", bottom = "#fff4e0" } = {}) {
    return cv(128, 256, (g, w, h) => {
      const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, top); grd.addColorStop(1, bottom);
      g.fillStyle = grd; g.fillRect(0, 0, w, h);
      g.fillStyle = "rgba(255,255,255,.25)"; g.beginPath(); g.moveTo(0, h * .15); g.lineTo(w * .7, 0); g.lineTo(w, 0); g.lineTo(0, h * .55); g.fill();
      g.fillStyle = frame;
      for (let i = 0; i <= nx; i++) g.fillRect(i * (w - fw) / nx, 0, fw, h);
      for (let j = 0; j <= ny; j++) g.fillRect(0, j * (h - fw) / ny, w, fw);
    });
  },
  corrugated(R, base = "#7d8790") {
    return cv(256, 256, (g, w, h) => {
      for (let x = 0; x < w; x++) { const k = .8 + .25 * Math.sin(x / w * Math.PI * 2 * 8); g.fillStyle = hex(base, k); g.fillRect(x, 0, 1, h); }
      blotches(g, w, h, R, 20, ["#5a4a3a", "#9aa4ac"], 10, 60, .05, .15);
    });
  },
};

// ---------- sala (paredes de uma face só, viradas para dentro: dá para filmar de fora como casa de boneca) ----------
// wins: [{lado: "x0"|"x1"|"z0"|"z1", c (centro ao longo da parede), y0, y1, w}]
function room(group, R, o) {
  const { x0, x1, z0, z1, h, wallMat, floorMat, ceilMat, wins = [], baseboard = null, glowTex, glowColor = new THREE.Color(5, 5, 5.2) } = o;
  // chão
  const fg = new THREE.PlaneGeometry(x1 - x0, z1 - z0); fg.rotateX(-Math.PI / 2);
  const floor = new THREE.Mesh(fg, floorMat); floor.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); floor.receiveShadow = true; floor.name = "chao";
  group.add(floor);
  const cg = new THREE.PlaneGeometry(x1 - x0, z1 - z0); cg.rotateX(Math.PI / 2);
  const ceil = new THREE.Mesh(cg, ceilMat); ceil.position.set((x0 + x1) / 2, h, (z0 + z1) / 2); ceil.name = "teto"; group.add(ceil);
  const kit = new Kit(), frameMat = o.frameMat || mat("#ece8de", .5);
  const sides = {
    z0: { len: x1 - x0, map: (u, y) => V3(x0 + u, y, z0), ry: 0, n: V3(0, 0, 1) },
    z1: { len: x1 - x0, map: (u, y) => V3(x1 - u, y, z1), ry: Math.PI, n: V3(0, 0, -1) },
    x0: { len: z1 - z0, map: (u, y) => V3(x0, y, z1 - u), ry: Math.PI / 2, n: V3(1, 0, 0) },
    x1: { len: z1 - z0, map: (u, y) => V3(x1, y, z0 + u), ry: -Math.PI / 2, n: V3(-1, 0, 0) },
  };
  const glass = new THREE.MeshBasicMaterial({ map: glowTex, color: glowColor, fog: false });
  const winList = [];
  for (const [lado, S] of Object.entries(sides)) {
    const ws = wins.filter(w => w.lado === lado).map(w => {
      // c é dado em coordenada de mundo (x para paredes z0/z1, z para x0/x1): converte para u ao longo da parede
      const u = lado === "z0" ? w.c - x0 : lado === "z1" ? x1 - w.c : lado === "x0" ? z1 - w.c : w.c - z0;
      return { ...w, u0: u - w.w / 2, u1: u + w.w / 2 };
    }).sort((a, b) => a.u0 - b.u0);
    const quad = (ua, ub, ya, yb) => {
      if (ub - ua < 1e-3 || yb - ya < 1e-3) return;
      const g = new THREE.PlaneGeometry(ub - ua, yb - ya);
      // uv em metros (textura de parede com repeat 1 = 1 m)
      const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, ua + uv.getX(i) * (ub - ua), ya + uv.getY(i) * (yb - ya));
      const c = S.map((ua + ub) / 2, (ya + yb) / 2);
      kit.add(g, wallMat, c.x, c.y, c.z, 0, S.ry, 0);
    };
    let u = 0;
    for (const w of ws) {
      quad(u, w.u0, 0, h); quad(w.u0, w.u1, 0, w.y0); quad(w.u0, w.u1, w.y1, h); u = w.u1;
      // vidro emissivo + caixilho (moldura com profundidade)
      const c = S.map((w.u0 + w.u1) / 2, (w.y0 + w.y1) / 2), back = S.n.clone().multiplyScalar(-.1);
      const pg = new THREE.PlaneGeometry(w.w, w.y1 - w.y0);
      kit.add(pg, glass, c.x + back.x, c.y, c.z + back.z, 0, S.ry, 0);
      const fw = .07, d = .14;
      const fr = (du, dy, ww, hh) => { const p = S.map((w.u0 + w.u1) / 2 + du, (w.y0 + w.y1) / 2 + dy); const off = S.n.clone().multiplyScalar(-d / 2 + .02); kit.add(BOX, frameMat, p.x + off.x, p.y, p.z + off.z, 0, S.ry, 0, ww, hh, d); };
      fr(0, (w.y1 - w.y0) / 2, w.w + fw * 2, fw); fr(0, -(w.y1 - w.y0) / 2, w.w + fw * 2, fw);
      fr(-w.w / 2, 0, fw, w.y1 - w.y0); fr(w.w / 2, 0, fw, w.y1 - w.y0);
      // peitoril
      const sp = S.map((w.u0 + w.u1) / 2, w.y0 - .02), so = S.n.clone().multiplyScalar(.05);
      kit.add(BOX, frameMat, sp.x + so.x, sp.y, sp.z + so.z, 0, S.ry, 0, w.w + .2, .04, .2);
      winList.push({ pos: c, n: S.n.clone(), w: w.w, h: w.y1 - w.y0 });
    }
    quad(u, S.len, 0, h);
    if (baseboard) { const c = S.map(S.len / 2, .05); const off = S.n.clone().multiplyScalar(.01); kit.add(BOX, baseboard, c.x + off.x, c.y, c.z + off.z, 0, S.ry, 0, S.len, .1, .02); }
  }
  const meshes = kit.flush(group, { cast: false, recv: true, name: "sala" });
  return { floor, ceil, wins: winList, meshes };
}

// ---------- feixes de luz da janela (falso volumétrico): prisma aditivo da janela para dentro, ao longo do sol ----------
const FEIXE_VS = `varying vec3 vL; void main(){ vL = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const FEIXE_FS = `uniform vec3 uCor; uniform float uForca, uTime; varying vec3 vL;
  void main(){ float k = clamp(vL.z, 0., 1.);
    float edge = (1. - smoothstep(.3, .5, abs(vL.x))) * (1. - smoothstep(.3, .5, abs(vL.y)));
    float n = .75 + .25 * sin(vL.x * 23. + uTime * .3) * sin(vL.y * 17. - uTime * .2);
    float a = uForca * pow(1. - k, 1.4) * smoothstep(0., .08, k) * edge * n;
    gl_FragColor = vec4(uCor * a, a); }`;
function feixes(group, P, wins, forca = .05, comp = 7) {
  const el = THREE.MathUtils.degToRad(P.sol.elev), az = THREE.MathUtils.degToRad(P.sol.az);
  const d = V3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)); // para o sol
  const mat = new THREE.ShaderMaterial({ vertexShader: FEIXE_VS, fragmentShader: FEIXE_FS, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide, fog: false,
    uniforms: { uCor: { value: new THREE.Color(P.sol.cor) }, uForca: { value: forca }, uTime: { value: 0 } } });
  const out = [];
  for (const w of wins) {
    if (w.n.dot(d) >= -.05) continue; // a janela não está virada para o sol (a luz entra no sentido -d)
    // prisma: seção = janela (w x h) no plano da parede; comprimento ao longo de -d. Coordenadas locais em vL: x,y -.5..5, z 0..1
    // dois planos cruzados pelo eixo do feixe (numa caixa, toda face fica na borda e o degradê some)
    const pa = new THREE.PlaneGeometry(1, 1); pa.rotateX(-Math.PI / 2); pa.translate(0, 0, .5);
    const pb = new THREE.PlaneGeometry(1, 1); pb.rotateY(Math.PI / 2); pb.translate(0, 0, .5);
    const g = mergeGeometries([pa, pb]);
    const along = new THREE.Vector3().copy(d).negate();
    const tan = new THREE.Vector3(0, 1, 0).cross(w.n).normalize(); // ao longo da parede
    const M = new THREE.Matrix4().makeBasis(tan.multiplyScalar(w.w), V3(0, w.h, 0), along.multiplyScalar(comp));
    M.setPosition(w.pos);
    const me = new THREE.Mesh(g, mat); me.matrixAutoUpdate = false; me.matrix.copy(M); me.renderOrder = 12; me.name = "feixe"; me.userData.noCull = true;
    me.castShadow = me.receiveShadow = false; group.add(me); out.push(me);
  }
  P.feixes = { meshes: out, mat };
  return out;
}

// ---------- environment map do próprio ambiente (RoomEnvironment adaptado) ----------
// caixa com as cores da sala + emissores onde há janela/luminária/softbox -> PMREM
function roomEnv(pmrem, o) {
  const { x0, x1, z0, z1, h, wall = "#b0a89a", floor = "#6a5a48", ceil = "#d8d4cc", emit = [], k = .6 } = o;
  const s = new THREE.Scene();
  const W = x1 - x0, D = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const basic = (c, m = k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(m), side: THREE.BackSide });
  const walls = new THREE.Mesh(new THREE.BoxGeometry(W, h, D), [basic(wall), basic(wall), basic(ceil), basic(floor), basic(wall), basic(wall)]);
  walls.position.set(cx, h / 2, cz); s.add(walls);
  for (const e of emit) {
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(e.cor || "#ffffff").multiplyScalar(e.i ?? 8), side: THREE.DoubleSide });
    let geo;
    if (e.esfera) geo = new THREE.SphereGeometry(e.esfera, 12, 8);
    else geo = new THREE.PlaneGeometry(e.w, e.h);
    const me = new THREE.Mesh(geo, m); me.position.set(...e.pos);
    if (e.n) me.lookAt(me.position.clone().add(V3(...e.n)));
    s.add(me);
  }
  // o centro da captura é a origem: a sala é transladada para o ponto (0, mesa, 0) ficar no centro
  s.position.set(0, -(o.cy ?? 1), 0);
  const rt = pmrem.fromScene(s, .035, .1, 100);
  s.traverse(m => { if (m.geometry) m.geometry.dispose(); });
  return rt.texture;
}

// ---------- objetos genéricos reaproveitáveis ----------
function lathe(points, seg = 32) { return new THREE.LatheGeometry(points.map(p => new THREE.Vector2(p[0], p[1])), seg); }
// pote de farmácia/laboratório: forma "alto", "redondo", "garrafa", "frasco"
function jarGeo(forma) {
  if (forma === "redondo") return lathe([[0, 0], [.05, 0], [.07, .02], [.075, .07], [.06, .12], [.035, .135], [.035, .15], [0, .15]], 16);
  if (forma === "garrafa") return lathe([[0, 0], [.035, 0], [.04, .01], [.04, .13], [.03, .16], [.013, .19], [.013, .22], [0, .22]], 14);
  if (forma === "frasco") return lathe([[0, 0], [.025, 0], [.028, .01], [.028, .07], [.012, .09], [.012, .11], [0, .11]], 12);
  return lathe([[0, 0], [.055, 0], [.06, .01], [.06, .2], [.045, .225], [.04, .24], [.05, .25], [.05, .27], [0, .28]], 16); // alto
}
function makeJar(forma = "alto", cor = "#8a5a2a", tampa = "#d8d0c0") {
  const g = new THREE.Group();
  const glass = mat(cor, .08, 0, { transparent: true, opacity: .55, envMapIntensity: 1.4 });
  const body = new THREE.Mesh(jarGeo(forma), glass); g.add(body);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(.04, .045, .03, 14), mat(tampa, .4, .3)); lid.position.y = forma === "alto" ? .285 : .16; if (forma !== "garrafa" && forma !== "frasco") g.add(lid);
  return g;
}
// carro genérico (hatch/sedã sem marca): frente para +x, ~4,2 m
function makeCar(cor = "#3a6ea8", { tipo = "hatch", R = Math.random } = {}) {
  const g = new THREE.Group(); g.name = "carro";
  const paint = mat(cor, .28, .4, { envMapIntensity: 1.2 });
  const glass = mat("#1a2028", .05, .2, { envMapIntensity: 1.5 });
  const dark = mat("#1b1b1d", .8);
  const chrome = mat("#cfd3d8", .2, 1);
  const L = tipo === "sedan" ? 4.5 : 4.0, Wd = 1.75;
  const body = new THREE.Mesh(roundBox(L, .62, Wd, .16, 3), paint); body.position.y = .62; g.add(body);
  const cabL = tipo === "sedan" ? 2.3 : 2.4, cab = new THREE.Mesh(roundBox(cabL, .55, Wd - .14, .18, 3), glass);
  cab.position.set(tipo === "sedan" ? -.15 : -.35, 1.15, 0); g.add(cab);
  const roof = new THREE.Mesh(roundBox(cabL - .5, .08, Wd - .2, .04, 2), paint); roof.position.set(cab.position.x - .05, 1.43, 0); g.add(roof);
  for (const s of [-1, 1]) { // colunas
    const p = new THREE.Mesh(BOX, paint); p.scale.set(.1, .5, Wd - .12); p.position.set(cab.position.x + s * (cabL / 2 - .25), 1.15, 0); g.add(p);
  }
  const wheelG = new THREE.CylinderGeometry(.33, .33, .24, 20); wheelG.rotateX(Math.PI / 2);
  const hubG = new THREE.CylinderGeometry(.2, .2, .25, 12); hubG.rotateX(Math.PI / 2);
  for (const x of [L / 2 - .78, -L / 2 + .72]) for (const z of [-1, 1]) {
    const w = new THREE.Mesh(wheelG, dark); w.position.set(x, .33, z * (Wd / 2 - .1)); g.add(w);
    const hb = new THREE.Mesh(hubG, chrome); hb.position.copy(w.position); g.add(hb);
  }
  const lightF = new THREE.MeshStandardMaterial({ color: "#f4f2ea", emissive: "#fffbe8", emissiveIntensity: .4, roughness: .1 });
  const lightB = new THREE.MeshStandardMaterial({ color: "#8a1010", emissive: "#a01818", emissiveIntensity: .3, roughness: .2 });
  for (const z of [-1, 1]) {
    const f = new THREE.Mesh(roundBox(.06, .12, .3, .02), lightF); f.position.set(L / 2, .72, z * .6); g.add(f);
    const b = new THREE.Mesh(roundBox(.06, .12, .32, .02), lightB); b.position.set(-L / 2, .74, z * .6); g.add(b);
  }
  const bump = new THREE.Mesh(roundBox(.12, .14, Wd + .02, .05), dark); bump.position.set(L / 2 - .02, .42, 0); g.add(bump);
  const bump2 = bump.clone(); bump2.position.x = -L / 2 + .02; g.add(bump2);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
// panela genérica de cozinha (para o fogão; o tema pode fazer a dele mais detalhada)
function makePot(raio = .11, alt = .12, cor = "#b8bcc2", cabo = true) {
  const g = new THREE.Group();
  const m = mat(cor, .3, .9);
  const pts = [[0, .004], [raio - .01, .004], [raio, .015], [raio, alt], [raio + .006, alt + .004], [raio - .003, alt], [raio - .006, .02], [raio - .02, .01], [0, .01]];
  g.add(new THREE.Mesh(lathe(pts, 32), m));
  if (cabo) {
    const h = new THREE.Mesh(roundBox(.18, .018, .028, .008), mat("#1c1c1e", .6)); h.position.set(raio + .09, alt - .02, 0); h.rotation.z = .12; g.add(h);
  } else for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.TorusGeometry(.025, .006, 6, 12, Math.PI), m); a.position.set(s * (raio + .012), alt - .02, 0); a.rotation.set(Math.PI / 2, 0, s > 0 ? -Math.PI / 2 : Math.PI / 2); g.add(a); }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

// =====================================================================================
export default {
  id: "13_palcos",
  async setup(ctx) {
    const t0 = performance.now();
    const W = ctx.world;
    W.extraGround = W.extraGround || {};
    ctx.palcos = ctx.palcos || {};
    const pmrem = new THREE.PMREMGenerator(ctx.renderer);
    const nmLater = []; // materiais que recebem normal map do 01 quando ele existir: [mat, nome, rx, ry, escala]
    this.nmLater = nmLater;
    const novo = (nome, extra) => {
      const g = new THREE.Group(); g.name = "palco_" + nome; g.visible = false;
      W.envGroups[nome] = g; ctx.scene.add(g);
      const P = Object.assign({ nome, interno: true, mesaY: MESA[nome], chaoY: 0, centro: [0, MESA[nome], 0], props: {}, praticas: [], envIntensity: 1,
        fundo: new THREE.Color("#101010"), nevoa: { cor: new THREE.Color("#808080"), densidade: .004 }, amb: { ceu: "#ffffff", chao: "#806040", intensidade: .15 } }, extra);
      ctx.palcos[nome] = P;
      W.extraGround[nome] = P.altura || (() => 0);
      return [g, P];
    };
    const R = ctx.rng(1313);

    // =================================================================== ESTÚDIO
    {
      const [g, P] = novo("estudio", {
        area: { x0: -.4, x1: .4, z0: -.4, z1: .4 },
        sol: { az: 30, elev: 58, intensidade: 1.6, cor: "#fff6ec" },
        fundo: new THREE.Color("#0b0b0c"), nevoa: { cor: new THREE.Color("#202022"), densidade: .002 },
        amb: { ceu: "#ffffff", chao: "#808080", intensidade: .12 }, envIntensity: .9,
        reflexo: { y: .001, x0: -8, x1: 8, z0: -3.6, z1: 9, forca: .42, borrao: 2.6, fade: 2.5 },
        poeira: { caixa: [-2, .2, -2, 2, 3, 2], n: 250, brilho: .35, cor: "#fff4e0" },
      });
      // ciclorama: chão plano (z de 9 a -3,5), curva de raio 2,5 e parede até 9 m
      const xs = 24, prof = [];
      for (let z = 9; z > -3.5; z -= 1.25) prof.push([z, 0]);
      for (let k = 0; k <= 12; k++) { const a = k / 12 * Math.PI / 2; prof.push([-3.5 - Math.sin(a) * 2.5, 2.5 - Math.cos(a) * 2.5]); }
      for (let y = 3.5; y <= 9; y += 1.5) prof.push([-6, y]);
      const pos = [], uv = [], idx = [];
      for (let j = 0; j < prof.length; j++) for (let i = 0; i <= xs; i++) { const x = -12 + 24 * i / xs; pos.push(x, prof[j][1], prof[j][0]); uv.push(i / xs, j / (prof.length - 1)); }
      for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < xs; i++) { const a = j * (xs + 1) + i, b = a + xs + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx); geo.computeVertexNormals();
      const cycMat = mat(CORES_ESTUDIO.branco, .55, 0, { envMapIntensity: .6 });
      const cyc = new THREE.Mesh(geo, cycMat); cyc.receiveShadow = true; cyc.name = "ciclorama"; g.add(cyc);
      W.ground.estudio = cyc;
      // pedestal (cilindro com borda chanfrada)
      const pedMat = mat("#f2f0ec", .45, 0);
      const ped = new THREE.Mesh(lathe([[0, 0], [.42, 0], [.42, .86], [.415, .89], [.405, .9], [0, .9]], 48), pedMat);
      ped.castShadow = ped.receiveShadow = true; ped.name = "pedestal"; g.add(ped);
      P.props.pedestal = ped;
      // softboxes e tripés: o 05 cria a luz e o difusor; aqui só a lista
      P.praticas.push(
        { tipo: "softbox", pos: [-2.4, 2.1, 1.6], alvo: [0, .95, 0], w: 1.1, h: 1.5, cor: "#fff4e6", intensidade: 7, tripe: true },
        { tipo: "softbox", pos: [2.6, 1.7, 1.2], alvo: [0, .95, 0], w: .9, h: 1.2, cor: "#eef4ff", intensidade: 2.6, tripe: true },
        { tipo: "softbox", pos: [.6, 3.3, -.3], alvo: [0, .9, 0], w: 1.6, h: .5, cor: "#ffffff", intensidade: 4.5, tripe: false },
        { tipo: "softbox", pos: [-1.6, 1.6, -2.2], alvo: [0, 1.1, 0], w: .35, h: 1.6, cor: "#ffe9d0", intensidade: 9, tripe: true },
        { tipo: "softbox", pos: [1.8, 1.6, -2.1], alvo: [0, 1.1, 0], w: .35, h: 1.6, cor: "#dfe8ff", intensidade: 7, tripe: true },
      );
      // environment do estúdio: sala com a cor do fundo + softboxes + rebatedores grandes (metal precisa de algo
      // claro para refletir). Gerado por cor, sob demanda, e guardado.
      const envEstudio = cor => roomEnv(pmrem2(), { x0: -6, x1: 6, z0: -6, z1: 6, h: 6, wall: cor, floor: cor, ceil: "#303032", k: .42, cy: 1,
        emit: [
          { pos: [-3.2, 1.6, .6], n: [1, 0, 0], w: 3.2, h: 2.6, i: 2.4 }, { pos: [3.2, 1.6, .6], n: [-1, 0, 0], w: 3.2, h: 2.6, i: 1.7 },
          { pos: [0, 4.2, 0], n: [0, -1, 0], w: 3.4, h: 3.4, i: 2.6 }, { pos: [0, 1.5, 4.5], n: [0, 0, -1], w: 4.5, h: 2.6, i: 1.3 },
          { pos: [-2.4, 2.1, 1.6], n: [2.4, -1.2, -1.6], w: 1.1, h: 1.5, i: 10, cor: "#fff4e6" },
          { pos: [2.6, 1.7, 1.2], n: [-2.6, -.8, -1.2], w: .9, h: 1.2, i: 5, cor: "#eef4ff" },
          { pos: [.6, 3.3, -.3], n: [0, -1, 0], w: 1.6, h: .5, i: 9 },
          { pos: [-1.6, 1.6, -2.2], n: [1, 0, 1], w: .35, h: 1.6, i: 14 }, { pos: [1.8, 1.6, -2.1], n: [-1, 0, 1], w: .35, h: 1.6, i: 12 },
        ] });
      const envCache = new Map();
      const pmrem2 = () => this.pmrem2 || (this.pmrem2 = new THREE.PMREMGenerator(ctx.renderer));
      P.envMap = envEstudio(CORES_ESTUDIO.branco); envCache.set(CORES_ESTUDIO.branco, P.envMap);
      this.cycMat = cycMat;
      W.onShot.push(c => {
        if (c.shot.env !== "estudio") return;
        const nome = c.shot.estudioCor || "branco", cor = CORES_ESTUDIO[nome] || nome;
        cycMat.color.set(cor);
        const key = "#" + cycMat.color.getHexString();
        if (!envCache.has(key)) { envCache.set(key, envEstudio(key)); c.stats.palcos_env_estudio = envCache.size; }
        P.envMap = envCache.get(key);
        const lum = cycMat.color.r * .3 + cycMat.color.g * .59 + cycMat.color.b * .11;
        cycMat.roughness = lum < .1 ? .35 : .55;
        P.reflexo.forcaAtual = P.reflexo.forca * (lum < .1 ? 1.5 : lum < .35 ? 1 : .6);
        ped.visible = c.shot.estudioPedestal !== false;
        P.mesaY = ped.visible ? MESA.estudio : 0;
        // pedestal acompanha o fundo (um pouco mais claro) para o objeto ser o único contraste
        pedMat.color.set(cor).lerp(new THREE.Color("#ffffff"), lum < .1 ? .08 : .25);
      });
    }

    // =================================================================== COZINHA
    {
      const [g, P] = novo("cozinha", {
        area: { x0: -.9, x1: .9, z0: -.4, z1: .4 },
        sol: { az: 285, elev: 30, intensidade: 2.6, cor: "#fff1dc" },
        fundo: new THREE.Color("#b8c8d8"), nevoa: { cor: new THREE.Color("#c8c0b0"), densidade: .006 },
        amb: { ceu: "#fff6ea", chao: "#a08060", intensidade: .2 }, envIntensity: 1,
        reflexo: { y: MESA.cozinha + .001, x0: -1.0, x1: 1.0, z0: -.45, z1: .45, forca: .22, borrao: 3, fade: .06 },
        poeira: { caixa: [-2.5, .3, -1.5, 1, 2.4, 2.5], n: 220, brilho: .4, cor: "#fff0d8" },
      });
      const x0 = -3.2, x1 = 3.2, z0 = -2.0, z1 = 3.8, h = 2.7;
      const wallMat = mat("#e7dfcf", .85); const floorT = tex(T.tiles(R, { nx: 4, ny: 4, checker: ["#e9e2d2", "#8a4e34"], grout: "#6a5a4a", gw: 3, vary: .08 }), (x1 - x0) / 1.2, (z1 - z0) / 1.2);
      const floorMat = mat("#ffffff", .5, 0, { map: floorT });
      const glowTex = tex(T.windowGlow({ nx: 2, ny: 2 }));
      const rm = room(g, R, { x0, x1, z0, z1, h, wallMat, floorMat, ceilMat: mat("#f2efe8", .9), glowTex, baseboard: mat("#d8d0c0", .6),
        wins: [{ lado: "z0", c: -.75, y0: 1.12, y1: 2.05, w: 1.2 }, { lado: "x0", c: .4, y0: .95, y1: 2.15, w: 1.5 }] });
      W.ground.cozinha = rm.floor; feixes(g, P, rm.wins, .12, 4);
      const K = new Kit();
      const cab = mat("#5f7f74", .55), cabDark = mat("#4e6a60", .6), handle = mat("#c8c2b4", .25, .9);
      const stone = mat("#e6e2da", .25, 0, { map: tex(T.concrete(R, "#e2ddd3", { stains: false }), 1, 1) });
      const tileT = tex(T.tiles(R, { nx: 4, ny: 8, cols: ["#f2f0ea", "#ecebe4", "#f4f1e8"], grout: "#c9c4b8", gw: 4, bevel: .35 }), 1, 1);
      const tileMat = mat("#ffffff", .22, 0, { map: tileT });
      // ilha central
      K.box(cab, -.95, .1, -.4, .95, .9, .4, .015);
      K.box(mat("#2b2b2b", .8), -.9, 0, -.35, .9, .1, .35);
      for (const x of [-.48, .48]) { K.box(cabDark, x - .45, .16, .401, x + .45, .86, .41, .005); K.box(handle, x - .15, .75, .41, x + .15, .77, .43, .008); }
      K.box(stone, -1.0, .9, -.45, 1.0, .94, .45, .008);
      // bancada do fundo (z0) com armários embaixo e em cima, azulejo, pia e fogão
      K.box(cab, x0, .1, z0, 2.0, .9, z0 + .6, .01); K.box(mat("#2b2b2b", .8), x0, 0, z0, 2.0, .1, z0 + .55);
      for (let x = x0 + .05; x < 1.9; x += .6) { K.box(cabDark, x + .02, .16, z0 + .6, x + .56, .86, z0 + .61, .004); K.box(handle, x + .2, .78, z0 + .61, x + .38, .8, z0 + .63, .006); }
      K.box(stone, x0, .9, z0, 2.0, .94, z0 + .63, .006);
      // azulejo atrás da bancada (até 1,5 m) com recorte da janela
      // azulejo em 3 pedaços (não cobre a janela da pia: x de -1,42 a -0,08)
      const tilePiece = (xa, xb, ya, yb) => { const tg = new THREE.PlaneGeometry(xb - xa, yb - ya); const uv = tg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (xa + uv.getX(i) * (xb - xa)) / .6, (ya + uv.getY(i) * (yb - ya)) / 1.2); K.add(tg, tileMat, (xa + xb) / 2, (ya + yb) / 2, z0 + .005); };
      tilePiece(x0, -1.42, .94, 1.5); tilePiece(-.08, 2.0, .94, 1.5); tilePiece(-1.42, -.08, .94, 1.1);
      for (const [x, w] of [[x0 + .05, .66], [x0 + .75, .66], [1.47, .5]]) { K.box(cab, x, 1.5, z0, x + w, 2.25, z0 + .36, .01); K.box(handle, x + w / 2 - .05, 1.56, z0 + .36, x + w / 2 + .05, 1.58, z0 + .38, .005); }
      // pia sob a janela
      const sinkM = mat("#c9ccd0", .2, .95);
      K.box(sinkM, -1.2, .8, z0 + .1, -.3, .941, z0 + .12); K.box(sinkM, -1.2, .8, z0 + .48, -.3, .941, z0 + .5);
      K.box(sinkM, -1.2, .8, z0 + .1, -1.18, .941, z0 + .5); K.box(sinkM, -.32, .8, z0 + .1, -.3, .941, z0 + .5); K.box(mat("#55585c", .3, .9), -1.18, .8, z0 + .12, -.32, .81, z0 + .48);
      const faucet = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(-.75, .94, z0 + .06), V3(-.75, 1.22, z0 + .06), V3(-.75, 1.26, z0 + .18), V3(-.75, 1.14, z0 + .28)]), 20, .014, 8);
      K.add(faucet, sinkM);
      // fogão (cooktop) e coifa
      const iron = mat("#1a1a1c", .5, .5);
      K.box(mat("#151517", .15, .2), .55, .941, z0 + .05, 1.4, .95, z0 + .58, .005);
      for (const [bx, bz] of [[.75, .18], [1.2, .18], [.75, .44], [1.2, .44]]) { K.add(new THREE.TorusGeometry(.07, .008, 6, 20), iron, bx, .958, z0 + bz, Math.PI / 2); K.add(new THREE.CylinderGeometry(.035, .035, .01, 16), iron, bx, .955, z0 + bz); }
      K.box(mat("#b8bcc0", .3, .9), .5, 1.75, z0, 1.45, 1.95, z0 + .5, .01);
      K.add(new THREE.CylinderGeometry(.14, .14, .75, 20), mat("#b8bcc0", .3, .9), .975, 2.33, z0 + .2);
      // geladeira genérica
      K.box(mat("#e9e9e6", .3, .1), 2.05, 0, z0 + .02, 2.85, 1.95, z0 + .72, .04);
      K.box(mat("#d8d8d4", .3, .1), 2.06, 1.2, z0 + .721, 2.84, 1.205, z0 + .73);
      K.box(handle, 2.12, .7, z0 + .73, 2.14, 1.1, z0 + .76, .008); K.box(handle, 2.12, 1.3, z0 + .73, 2.14, 1.6, z0 + .76, .008);
      // prateleira na parede esquerda com potes e tábua de corte encostada
      K.box(mat("#8a6040", .6, 0, { map: tex(T.wood(R, "#8a6040")) }), x0, 1.45, -1.0, x0 + .25, 1.48, .1);
      const jarCols = ["#e8e0cc", "#cfd8d0", "#e0c8a8", "#c8d0d8"];
      for (let i = 0; i < 5; i++) { const jg = jarGeo(i % 2 ? "redondo" : "alto"); K.add(jg, mat(jarCols[i % 4], .35), x0 + .12, 1.48, -.9 + i * .2, 0, 0, 0, .8, .8, .8); }
      K.box(mat("#a87a50", .6, 0, { map: tex(T.wood(R, "#a87a50")) }), 1.6, .94, z0 + .02, 1.95, 1.34, z0 + .05, .01);
      K.flush(g, { name: "cozinha" });
      // panelas no fogão (props: o tema pode esconder)
      const panelas = new THREE.Group(); panelas.name = "panelas";
      const p1 = makePot(.12, .13, "#b9bdc3", true); p1.position.set(.75, .96, z0 + .18); p1.rotation.y = .6; panelas.add(p1);
      const p2 = makePot(.13, .17, "#3a3f46", false); p2.position.set(1.2, .96, z0 + .44); panelas.add(p2);
      const lid = new THREE.Mesh(lathe([[0, .06], [.02, .06], [.025, .045], [.13, .005], [.135, 0]], 24), mat("#3a3f46", .3, .8)); lid.position.set(1.2, 1.135, z0 + .44); panelas.add(lid);
      lid.castShadow = true;
      g.add(panelas); P.props.panelas = panelas;
      // frutas numa fruteira na bancada do fundo
      const frut = new THREE.Group(); frut.name = "fruteira";
      const bowl = new THREE.Mesh(lathe([[0, 0], [.08, 0], [.15, .06], [.16, .07], [.15, .07], [.07, .01], [0, .01]], 24), mat("#d8cfc0", .4)); frut.add(bowl);
      const fc = ["#d83a2a", "#e8a030", "#9ab83a", "#d83a2a", "#e8c040"];
      for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28; const f = new THREE.Mesh(new THREE.SphereGeometry(.045, 12, 10), mat(fc[i], .45)); f.position.set(Math.cos(a) * .07, .06 + (i === 4 ? .04 : 0), Math.sin(a) * .07); f.castShadow = true; frut.add(f); }
      frut.position.set(-2.4, .94, z0 + .32); g.add(frut); P.props.fruteira = frut;
      P.praticas.push(
        { tipo: "pendente", forma: "cupula", pos: [-.5, 2.05, 0], cor: "#ffd9a8", intensidade: 2.2, alcance: 5, sombra: true },
        { tipo: "pendente", forma: "cupula", pos: [.5, 2.05, 0], cor: "#ffd9a8", intensidade: 2.2, alcance: 5 },
      );
      P.envMap = roomEnv(pmrem, { x0, x1, z0, z1, h, wall: "#e7dfcf", floor: "#8e8880", ceil: "#f2efe8", k: .5, cy: 1,
        emit: [{ pos: [-.75, 1.6, z0 + .01], n: [0, 0, 1], w: 1.2, h: .9, i: 9, cor: "#e6f0ff" }, { pos: [x0 + .01, 1.55, .4], n: [1, 0, 0], w: 1.5, h: 1.2, i: 11, cor: "#fff4e4" },
          { pos: [-.5, 2.05, 0], esfera: .12, i: 6, cor: "#ffd9a8" }, { pos: [.5, 2.05, 0], esfera: .12, i: 6, cor: "#ffd9a8" }] });
    }

    // =================================================================== OFICINA
    {
      const [g, P] = novo("oficina", {
        area: { x0: -.9, x1: .7, z0: -.35, z1: .35 },
        sol: { az: 290, elev: 38, intensidade: 1.6, cor: "#ffe8cc" },
        fundo: new THREE.Color("#2a2622"), nevoa: { cor: new THREE.Color("#5a4c3e"), densidade: .018 },
        amb: { ceu: "#ffe0b8", chao: "#504030", intensidade: .12 }, envIntensity: .75,
        poeira: { caixa: [-2.5, .3, -1, 2, 2.6, 2.5], n: 420, brilho: .55, cor: "#ffe2b0" },
      });
      const x0 = -4, x1 = 4, z0 = -1.1, z1 = 5, h = 3;
      const blockT = tex(T.tiles(R, { nx: 2, ny: 4, cols: ["#8f969c", "#8a9298", "#939a9f"], grout: "#6f7478", gw: 4, bevel: .1, vary: .05 }), 1, 1);
      const wallMat = mat("#ffffff", .9, 0, { map: blockT });
      wallMat.map.repeat.set(1 / .8, 1 / .8); // bloco de 40 x 20 cm (2 x 4 por textura de 0,8 m)
      const floorMat = mat("#ffffff", .8, 0, { map: tex(T.concrete(R, "#8e8a82"), (x1 - x0) / 3, (z1 - z0) / 3) });
      nmLater.push([floorMat, "stoneNormal", (x1 - x0) / 2, (z1 - z0) / 2, .35]);
      const glowTex = tex(T.windowGlow({ nx: 3, ny: 2, frame: "#3a3a3a", top: "#dfeaff", bottom: "#fff0d8" }));
      const rm = room(g, R, { x0, x1, z0, z1, h, wallMat, floorMat, ceilMat: mat("#5a5550", .9), glowTex, frameMat: mat("#3a3a3a", .6, .3),
        wins: [{ lado: "x0", c: .6, y0: 1.6, y1: 2.5, w: 1.6 }, { lado: "z0", c: -2.8, y0: 1.7, y1: 2.5, w: 1.2 }] });
      W.ground.oficina = rm.floor; feixes(g, P, rm.wins, .22, 5);
      const K = new Kit();
      const woodT = tex(T.wood(R, "#9a7048", { streaks: 70 }), 1, 1); woodT.center.set(.5, .5); woodT.rotation = Math.PI / 2; woodT.repeat.set(1, 3);
      const wood = mat("#ffffff", .62, 0, { map: woodT }), woodDark = mat("#7a5434", .75, 0, { map: tex(T.wood(R, "#7a5434")) });
      // bancada: tampo grosso, pernas, travessas, prateleira de baixo
      K.box(wood, -1.3, .84, -.45, 1.3, .9, .4, .006);
      for (const x of [-1.2, 1.2]) for (const z of [-.37, .32]) K.box(woodDark, x - .04, 0, z - .04, x + .04, .84, z + .04);
      K.box(woodDark, -1.2, .12, -.4, 1.2, .15, .35); K.box(woodDark, -1.2, .7, .3, 1.2, .78, .34);
      // morsa genérica na ponta direita
      const vise = mat("#3d5a7a", .45, .6), steel = mat("#9aa0a6", .3, .9);
      K.box(vise, 1.0, .9, .22, 1.24, 1.02, .38, .01); K.box(vise, 1.04, 1.02, .24, 1.2, 1.08, .3, .008); K.box(steel, 1.04, 1.02, .31, 1.2, 1.08, .36, .006);
      K.add(new THREE.CylinderGeometry(.008, .008, .3, 8), steel, 1.12, 1.0, .5, Math.PI / 2);
      // painel perfurado na parede do fundo
      const pegMat = mat("#ffffff", .8, 0, { map: tex(T.pegboard(R), 2.4 / .25, 1.2 / .25) });
      K.add(new THREE.PlaneGeometry(3.2, 1.25), pegMat, 0, 1.68, z0 + .025);
      K.box(woodDark, -1.62, 1.03, z0, 1.62, 1.06, z0 + .05); K.box(woodDark, -1.62, 2.3, z0, 1.62, 2.33, z0 + .05);
      // ferramentas genéricas penduradas (martelo, chaves, chaves de fenda, serrote, alicate, trena, nível)
      const red = mat("#b8342c", .5), yellow = mat("#e0b020", .5), black = mat("#1e1e20", .6), blue = mat("#2f5a9a", .5);
      const zt = z0 + .05;
      // martelo
      K.box(woodDark, -1.4, 1.35, zt, -1.37, 1.75, zt + .03); K.box(steel, -1.45, 1.72, zt, -1.32, 1.77, zt + .035, .006);
      // chaves de boca (3 tamanhos)
      for (let i = 0; i < 4; i++) { const x = -1.15 + i * .1, L = .18 + i * .04; K.box(steel, x - .008, 1.62 - L / 2, zt, x + .008, 1.62 + L / 2, zt + .01, .003); K.add(new THREE.TorusGeometry(.018 + i * .002, .006, 6, 14, Math.PI * 1.4), steel, x, 1.62 + L / 2 + .015, zt + .005, 0, 0, -Math.PI * .2); }
      // chaves de fenda
      for (let i = 0; i < 5; i++) { const x = -.6 + i * .08; K.add(new THREE.CylinderGeometry(.013, .015, .1, 10), [red, yellow, black, blue, red][i], x, 1.85, zt + .025); K.add(new THREE.CylinderGeometry(.004, .004, .14 - i * .01, 6), steel, x, 1.73 + i * .005, zt + .025); }
      // serrote
      // serrote: lâmina trapezoidal com dentes embaixo + cabo de madeira com furo
      const sawS = new THREE.Shape(); sawS.moveTo(0, .02);
      for (let k = 0; k <= 25; k++) sawS.lineTo(k * .02, k % 2 ? .012 + k * .0008 : .02 + k * .0008);
      sawS.lineTo(.5, .06); sawS.lineTo(0, .14); sawS.lineTo(0, .02);
      K.add(new THREE.ExtrudeGeometry(sawS, { depth: .002, bevelEnabled: false }), mat("#c4c8cc", .3, .9), -.1, 1.38, zt + .01);
      const hS = new THREE.Shape(); hS.moveTo(0, 0); hS.lineTo(.13, 0); hS.quadraticCurveTo(.16, .1, .12, .2); hS.lineTo(.02, .2); hS.quadraticCurveTo(-.02, .1, 0, 0);
      const hole = new THREE.Path(); hole.moveTo(.04, .05); hole.lineTo(.1, .05); hole.quadraticCurveTo(.11, .1, .09, .15); hole.lineTo(.05, .15); hole.quadraticCurveTo(.03, .1, .04, .05); hS.holes.push(hole);
      K.add(new THREE.ExtrudeGeometry(hS, { depth: .025, bevelEnabled: true, bevelSize: .004, bevelThickness: .004, bevelSegments: 1 }), woodDark, -.22, 1.36, zt + .002);
      // alicate (duas hastes cruzadas)
      K.box(red, .52, 1.4, zt, .54, 1.62, zt + .02, .006, 0); K.box(red, .58, 1.4, zt, .6, 1.62, zt + .02, .006); K.box(steel, .52, 1.62, zt, .6, 1.72, zt + .02, .006);
      // trena e nível
      K.add(new THREE.CylinderGeometry(.045, .045, .035, 18), yellow, .85, 1.85, zt + .02, Math.PI / 2);
      K.box(yellow, .7, 1.42, zt, 1.4, 1.47, zt + .03, .006); K.box(mat("#8fd0a0", .1, 0, { emissive: "#305a38", emissiveIntensity: .2 }), 1.0, 1.43, zt + .03, 1.08, 1.46, zt + .035);
      // ganchos com rolo de fio
      K.add(new THREE.TorusGeometry(.09, .025, 8, 20), mat("#c06a2a", .6), 1.25, 1.85, zt + .03);
      // estante metálica na parede esquerda com caixas e latas genéricas
      const shelfM = mat("#5d646b", .5, .6);
      for (const y of [.15, .6, 1.05, 1.5, 1.95]) K.box(shelfM, x0, y, 1.6, x0 + .45, y + .03, 3.2);
      for (const z of [1.6, 3.2]) for (const x of [x0 + .02, x0 + .43]) K.box(shelfM, x - .02, 0, z - .02, x + .02, 2.1, z + .02);
      const boxCols = ["#b08a5a", "#a07a4a", "#c49a68", "#8a6a44"];
      for (const y of [.18, .63, 1.08, 1.53]) { let z = 1.68; while (z < 3.1) { const d = .2 + R() * .25; if (R() < .6) { const hh = .15 + R() * .22; K.box(mat(boxCols[(R() * 4) | 0], .85), x0 + .04, y, z, x0 + .4, y + hh, Math.min(z + d, 3.15), .005); } else { for (let k = 0; k < 2; k++) K.add(new THREE.CylinderGeometry(.06, .06, .16, 16), mat(["#7a2a2a", "#2a4a7a", "#4a6a3a", "#c0a030"][(R() * 4) | 0], .35, .6), x0 + .15 + k * .14, y + .08, z + .1); } z += d + .03; } }
      // gaveteiro de ferramentas (vermelho genérico) à direita
      K.box(red, 2.0, .08, -.95, 2.75, 1.0, -.35, .015);
      for (let i = 0; i < 5; i++) { K.box(mat("#9a2a24", .45), 2.02, .14 + i * .17, -.349, 2.73, .27 + i * .17, -.345); K.box(steel, 2.25, .24 + i * .17, -.345, 2.5, .25 + i * .17, -.33, .004); }
      for (const x of [2.06, 2.69]) for (const z of [-.9, -.4]) K.add(new THREE.CylinderGeometry(.035, .035, .03, 12), black, x, .035, z, Math.PI / 2);
      // pneus empilhados no canto direito
      for (let i = 0; i < 3; i++) K.add(new THREE.TorusGeometry(.24, .1, 10, 24), mat("#1b1b1c", .85), 3.35, .1 + i * .2, .4, Math.PI / 2);
      // galão e balde no chão
      K.box(mat("#c0302a", .45, .2), -2.4, 0, -.7, -2.15, .32, -.5, .03);
      K.add(lathe([[0, 0], [.13, 0], [.16, .3], [.165, .31], [0, .31]], 20), mat("#3a6aa8", .5), -2.0, 0, .3);
      K.flush(g, { name: "oficina" });
      P.praticas.push(
        { tipo: "pendente", forma: "cone", pos: [0, 2.05, 0], cor: "#ffcf96", intensidade: 3.2, alcance: 6, sombra: true },
        { tipo: "fluorescente", pos: [0, 2.96, 2.2], comprimento: 1.2, cor: "#e8f0ff", intensidade: 1.0, alcance: 7 },
      );
      P.envMap = roomEnv(pmrem, { x0, x1, z0, z1, h, wall: "#7a7f84", floor: "#6e6a62", ceil: "#4a4540", k: .35, cy: 1,
        emit: [{ pos: [x0 + .01, 2.05, .6], n: [1, 0, 0], w: 1.6, h: .9, i: 8, cor: "#fff0d8" }, { pos: [-2.8, 2.1, z0 + .01], n: [0, 0, 1], w: 1.2, h: .8, i: 6, cor: "#e8f0ff" },
          { pos: [0, 2.0, 0], esfera: .12, i: 10, cor: "#ffcf96" }, { pos: [0, 2.95, 2.2], n: [0, -1, 0], w: 1.2, h: .12, i: 8, cor: "#e8f0ff" }] });
    }

    // =================================================================== LABORATÓRIO (1900-1950)
    {
      const [g, P] = novo("laboratorio", {
        area: { x0: -.7, x1: .7, z0: -.4, z1: .4 },
        sol: { az: 285, elev: 34, intensidade: 2.4, cor: "#f4f0ff" },
        fundo: new THREE.Color("#c8d0d8"), nevoa: { cor: new THREE.Color("#9aa4a8"), densidade: .01 },
        amb: { ceu: "#e8f0ff", chao: "#6a5040", intensidade: .16 }, envIntensity: .9,
        poeira: { caixa: [-3.5, .3, -1, 1.5, 3.2, 3.5], n: 380, brilho: .5, cor: "#f0f4ff" },
      });
      const x0 = -4.5, x1 = 4.5, z0 = -1.6, z1 = 5, h = 3.6;
      const wallMat = mat("#d8d6c6", .9);
      const floorMat = mat("#ffffff", .6, 0, { map: tex(T.planks(R, { n: 6, cols: ["#7a5232", "#6e4a2c", "#84593a", "#6a4428"] }), (x1 - x0) / 1.2, (z1 - z0) / 2.4) });
      const glowTex = tex(T.windowGlow({ nx: 2, ny: 4, frame: "#e8e4d8", fw: 7, top: "#d8e8ff", bottom: "#f8f8ff" }));
      const rm = room(g, R, { x0, x1, z0, z1, h, wallMat, floorMat, ceilMat: mat("#e8e6dc", .9), glowTex, baseboard: mat("#3a2a1e", .6), frameMat: mat("#e8e4d8", .55),
        wins: [{ lado: "x0", c: -.4, y0: 1.0, y1: 3.2, w: 1.1 }, { lado: "x0", c: 1.5, y0: 1.0, y1: 3.2, w: 1.1 }, { lado: "x0", c: 3.4, y0: 1.0, y1: 3.2, w: 1.1 }] });
      W.ground.laboratorio = rm.floor; feixes(g, P, rm.wins, .16, 6);
      const K = new Kit();
      const wood = mat("#ffffff", .6, 0, { map: tex(T.wood(R, "#6a4a30")) }), soap = mat("#1d1f20", .35, 0, { map: tex(T.concrete(R, "#222425", { stains: false })) });
      const brass = mat("#b08a40", .3, .9);
      // bancada: tampo de pedra-sabão preta, armário de madeira com gavetas
      K.box(soap, -1.45, .88, -.52, 1.45, .92, .52, .006);
      K.box(wood, -1.4, .05, -.48, 1.4, .88, .48, .01);
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const x = -1.05 + i * .7; K.box(mat("#5a3e28", .6), x - .32, .62, s * .481, x + .32, .84, s * .49); K.add(new THREE.SphereGeometry(.018, 10, 8), brass, x, .73, s * .5); K.box(mat("#5a3e28", .6), x - .32, .1, s * .481, x + .32, .58, s * .49); }
      // lousa com moldura e aparador de giz
      const chalkMat = mat("#ffffff", .9, 0, { map: tex(T.chalk(R)) });
      K.add(new THREE.PlaneGeometry(3.6, 1.3), chalkMat, 0, 1.95, z0 + .03);
      const fr = mat("#4a3220", .6);
      K.box(fr, -1.88, 1.25, z0, 1.88, 1.3, z0 + .07); K.box(fr, -1.88, 2.6, z0, 1.88, 2.65, z0 + .06); K.box(fr, -1.88, 1.25, z0, -1.8, 2.65, z0 + .06); K.box(fr, 1.8, 1.25, z0, 1.88, 2.65, z0 + .06);
      K.box(fr, -1.8, 1.22, z0, 1.8, 1.25, z0 + .12);
      for (let i = 0; i < 3; i++) K.add(new THREE.CylinderGeometry(.006, .006, .07, 6), mat("#f4f2ea", .9), -1.2 + i * .1, 1.26, z0 + .08, 0, 0, Math.PI / 2);
      // estante de frascos na parede direita
      for (const y of [1.0, 1.45, 1.9, 2.35]) K.box(wood, x1 - .35, y, -1.2, x1, y + .03, 1.6);
      K.box(wood, x1 - .35, 0, -1.25, x1, .95, 1.65, .01);
      const gcol = ["#7a4a1a", "#2a3a6a", "#3a5a3a", "#d8e0e0", "#6a2a2a"];
      for (const y of [1.03, 1.48, 1.93, 2.38]) { let z = -1.1; while (z < 1.5) { const f = ["alto", "redondo", "garrafa", "frasco"][(R() * 4) | 0]; K.add(jarGeo(f), mat(gcol[(R() * 5) | 0], .1, 0, { transparent: true, opacity: .7 }), x1 - .17, y, z, 0, R() * 6, 0, .85, .85, .85); z += .14 + R() * .06; } }
      // relógio de parede (marcas sem números)
      K.add(new THREE.CylinderGeometry(.22, .22, .05, 32), fr, 2.6, 2.75, z0 + .03, Math.PI / 2);
      K.add(new THREE.CylinderGeometry(.19, .19, .052, 32), mat("#f0ead8", .6), 2.6, 2.75, z0 + .035, Math.PI / 2);
      for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; K.box(mat("#202020", .6), 2.6 + Math.sin(a) * .16 - .006, 2.75 + Math.cos(a) * .16 - .015, z0 + .061, 2.6 + Math.sin(a) * .16 + .006, 2.75 + Math.cos(a) * .16 + .015, z0 + .065); }
      // pia de laboratório (cuba de louça) e torneira de pescoço alto no canto esquerdo do fundo
      K.box(mat("#e8e6e0", .3), -3.6, .7, z0 + .05, -2.8, .92, z0 + .6, .03);
      K.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(-3.2, .92, z0 + .08), V3(-3.2, 1.35, z0 + .08), V3(-3.2, 1.4, z0 + .25), V3(-3.2, 1.25, z0 + .35)]), 20, .015, 8), brass);
      K.box(wood, -3.65, 0, z0 + .05, -2.75, .7, z0 + .6);
      K.flush(g, { name: "laboratorio" });
      // vidrarias nas pontas da bancada (prop: o tema pode esconder)
      const vid = new THREE.Group(); vid.name = "vidrarias";
      const vidro = mat("#e8f4f8", .05, 0, { transparent: true, opacity: .28, envMapIntensity: 1.8, depthWrite: false });
      const liq = c => mat(c, .2, 0, { transparent: true, opacity: .75, emissive: c, emissiveIntensity: .15 });
      const addV = (geo, m, x, y, z, s = 1) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.scale.setScalar(s); me.castShadow = !m.transparent || m.opacity > .5; vid.add(me); return me; };
      const erl = [[0, 0], [.07, 0], [.075, .01], [.03, .13], [.018, .15], [.018, .2], [.022, .205], [0, .205]];
      addV(lathe(erl, 24), vidro, -1.15, .92, .1); addV(lathe([[0, 0], [.068, 0], [.06, .03], [.034, .07], [0, .07]], 24), liq("#2a9a6a"), -1.15, .921, .1);
      addV(lathe([[0, 0], [.045, 0], [.046, .14], [.052, .145], [0, .145]], 20), vidro, -.92, .92, -.15); addV(new THREE.CylinderGeometry(.043, .043, .07, 20), liq("#c84a2a"), -.92, .955, -.15);
      addV(lathe([[0, 0], [.05, 0], [.051, .1], [.056, .105], [0, .105]], 20), vidro, -1.3, .92, -.22); addV(new THREE.CylinderGeometry(.048, .048, .04, 20), liq("#3a6ad0"), -1.3, .94, -.22);
      // suporte universal com balão de fundo redondo e garra
      addV(new THREE.BoxGeometry(.16, .015, .24), mat("#2a2a2a", .5, .4), -.95, .928, .25);
      addV(new THREE.CylinderGeometry(.006, .006, .62, 8), mat("#9aa0a6", .3, .9), -.95, 1.24, .17);
      addV(new THREE.BoxGeometry(.14, .012, .012), mat("#9aa0a6", .3, .9), -.9, 1.25, .17);
      const rb = lathe([[0, -.07], [.04, -.06], [.07, -.02], [.07, .02], [.04, .06], [.016, .08], [.016, .16], [0, .16]], 24);
      addV(rb, vidro, -.84, 1.16, .17); addV(new THREE.SphereGeometry(.062, 20, 12, 0, 6.29, Math.PI * .45, Math.PI * .55), liq("#d8b02a"), -.84, 1.16, .17);
      // estante de tubos de ensaio
      addV(new THREE.BoxGeometry(.3, .015, .07), wood, -.55, .99, -.28); addV(new THREE.BoxGeometry(.3, .015, .07), wood, -.55, 1.05, -.28);
      for (const x of [-.69, -.41]) addV(new THREE.BoxGeometry(.015, .14, .07), wood, x, .99, -.28);
      const tcols = ["#c83a3a", "#3a8ac8", "#e8c83a", "#4ab86a", "#a85ac8"];
      for (let i = 0; i < 5; i++) { const x = -.65 + i * .05; addV(new THREE.CylinderGeometry(.008, .008, .15, 10), vidro, x, 1.06, -.28); addV(new THREE.CylinderGeometry(.007, .007, .06, 10), liq(tcols[i]), x, 1.015, -.28); }
      // bico de Bunsen na outra ponta (chama azul fraca)
      addV(new THREE.CylinderGeometry(.04, .045, .015, 16), brass, 1.1, .928, .05); addV(new THREE.CylinderGeometry(.009, .012, .14, 12), brass, 1.1, 1.0, .05);
      const chama = addV(new THREE.ConeGeometry(.012, .06, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(.6, 1.2, 4), transparent: true, opacity: .7, blending: THREE.AdditiveBlending, depthWrite: false }), 1.1, 1.1, .05);
      chama.castShadow = false; vid.userData.chama = chama;
      // pilha de livros e microscópio genérico
      for (let i = 0; i < 3; i++) addV(new THREE.BoxGeometry(.22, .045, .3), mat(["#6a2a2a", "#2a3a5a", "#3a4a2a"][i], .7), 1.2, .945 + i * .045, -.25 + (i % 2) * .02);
      const mic = new THREE.Group(); mic.position.set(.95, .92, -.25); vid.add(mic);
      const micM = mat("#1e1e20", .35, .5);
      for (const [geo, x, y, z, rz] of [[new THREE.BoxGeometry(.12, .02, .16), 0, .01, 0, 0], [new THREE.BoxGeometry(.03, .2, .04), 0, .12, -.05, 0], [new THREE.CylinderGeometry(.018, .018, .16, 14), 0, .23, -.01, .5], [new THREE.BoxGeometry(.1, .01, .08), 0, .1, .01, 0]]) { const me = new THREE.Mesh(geo, micM); me.position.set(x, y, z); me.rotation.x = rz; me.castShadow = true; mic.add(me); }
      g.add(vid); P.props.vidrarias = vid;
      P.praticas.push(
        { tipo: "pendente", forma: "globo", pos: [-.7, 2.6, 0], cor: "#ffe2b8", intensidade: 1.6, alcance: 6, sombra: true },
        { tipo: "pendente", forma: "globo", pos: [.7, 2.6, 0], cor: "#ffe2b8", intensidade: 1.6, alcance: 6 },
      );
      P.envMap = roomEnv(pmrem, { x0, x1, z0, z1, h, wall: "#d8d6c6", floor: "#6e4a2c", ceil: "#e8e6dc", k: .45, cy: 1,
        emit: [-.4, 1.5, 3.4].map(z => ({ pos: [x0 + .01, 2.1, z], n: [1, 0, 0], w: 1.1, h: 2.2, i: 9, cor: "#eef4ff" })).concat([{ pos: [-.7, 2.6, 0], esfera: .15, i: 5, cor: "#ffe2b8" }, { pos: [.7, 2.6, 0], esfera: .15, i: 5, cor: "#ffe2b8" }]) });
    }

    // =================================================================== FARMÁCIA ANTIGA
    {
      const [g, P] = novo("farmacia_antiga", {
        area: { x0: -.8, x1: .8, z0: -.35, z1: .35 },
        sol: { az: 75, elev: 24, intensidade: 2.2, cor: "#ffdcae" },
        fundo: new THREE.Color("#2a2018"), nevoa: { cor: new THREE.Color("#6a5038"), densidade: .012 },
        amb: { ceu: "#ffe0b8", chao: "#3a2618", intensidade: .14 }, envIntensity: .8,
        reflexo: { y: MESA.farmacia_antiga + .001, x0: -1.65, x1: 1.65, z0: -.42, z1: .42, forca: .3, borrao: 2.5, fade: .05 },
        poeira: { caixa: [-1.5, .4, -1.2, 3.8, 3, 3], n: 300, brilho: .5, cor: "#ffe0b0" },
      });
      const x0 = -4, x1 = 4, z0 = -1.8, z1 = 5, h = 3.3;
      const wallMat = mat("#c8b48a", .85);
      const floorMat = mat("#ffffff", .35, 0, { map: tex(T.tiles(R, { nx: 4, ny: 4, checker: ["#ece6d8", "#1e1c1a"], grout: "#8a8478", gw: 2, vary: .04, bevel: .08 }), (x1 - x0) / 1.4, (z1 - z0) / 1.4) });
      const glowTex = tex(T.windowGlow({ nx: 2, ny: 4, frame: "#4a3020", fw: 8, top: "#ffe8c8", bottom: "#fff4e0" }));
      const rm = room(g, R, { x0, x1, z0, z1, h, wallMat, floorMat, ceilMat: mat("#d8c8a8", .9), glowTex, baseboard: mat("#3a2414", .5), frameMat: mat("#4a3020", .55),
        glowColor: new THREE.Color(4.5, 4, 3.4), wins: [{ lado: "x1", c: .6, y0: .9, y1: 2.9, w: 1.3 }] });
      W.ground.farmacia_antiga = rm.floor; feixes(g, P, rm.wins, .2, 6);
      const K = new Kit();
      const mog = mat("#ffffff", .32, 0, { map: tex(T.wood(R, "#5a2e1a")) }), mogD = mat("#ffffff", .5, 0, { map: tex(T.wood(R, "#3e1e10")) });
      const brass = mat("#c09a48", .28, .95);
      // balcão: tampo polido com borda, corpo com painéis, rodapé
      K.box(mog, -1.65, .96, -.42, 1.65, 1.0, .42, .01);
      K.box(mogD, -1.58, .08, -.36, 1.58, .96, .36, .01);
      K.box(mogD, -1.62, 0, -.4, 1.62, .1, .4, .01);
      for (let i = 0; i < 4; i++) { const x = -1.18 + i * .79; K.box(mog, x - .34, .2, .361, x + .34, .86, .375, .01); K.box(mogD, x - .28, .26, .375, x + .28, .8, .382, .006); }
      // estante do fundo até o teto: gaveteiro embaixo, prateleiras com potes
      K.box(mogD, -3.3, 0, z0, 3.3, .95, z0 + .55, .01); K.box(mog, -3.35, .95, z0, 3.35, .99, z0 + .6, .006);
      const knobs = [];
      for (let r = 0; r < 4; r++) for (let c = 0; c < 14; c++) { const x = -3.05 + c * .47, y = .15 + r * .21; K.box(mog, x - .21, y - .09, z0 + .55, x + .21, y + .09, z0 + .565, .005); K.box(mat("#e8dcc0", .6), x - .05, y + .03, z0 + .566, x + .05, y + .06, z0 + .568); knobs.push([x, y - .02]); }
      for (const [x, y] of knobs) K.add(new THREE.SphereGeometry(.014, 8, 6), brass, x, y, z0 + .575);
      K.box(mogD, -3.3, .99, z0, 3.3, 3.0, z0 + .04);
      for (const x of [-3.3, -1.1, 1.1, 3.3]) K.box(mog, x - .05, .99, z0, x + .05, 3.05, z0 + .36);
      const shelfY = [1.38, 1.8, 2.22, 2.64];
      for (const y of shelfY) K.box(mog, -3.3, y - .03, z0, 3.3, y, z0 + .34);
      K.box(mog, -3.4, 3.0, z0, 3.4, 3.12, z0 + .42, .01); // cornija
      K.flush(g, { name: "farmacia" });
      // potes instanciados: 3 formas x cores, cada um com etiqueta lisa (sem texto)
      const forms = ["alto", "redondo", "garrafa"];
      const glassCols = ["#7a4a14", "#1e3a7a", "#2e5a32", "#d8e4e0", "#8a6a2a", "#5a1e2a"];
      const spots = { alto: [], redondo: [], garrafa: [] };
      for (const y of [1.0, ...shelfY]) { let x = -3.2; while (x < 3.2) { if (Math.abs(Math.abs(x) - 1.1) < .1 || (y === 1.0 && Math.abs(x + 2.4) < .3)) { x += .12; continue; } const f = forms[(R() * 3) | 0]; spots[f].push([x, y, z0 + .17 + (R() - .5) * .04, glassCols[(R() * glassCols.length) | 0]]); x += f === "redondo" ? .17 : .14; } }
      const m4 = new THREE.Matrix4(), col = new THREE.Color();
      for (const f of forms) {
        const n = spots[f].length;
        const gm = new THREE.InstancedMesh(jarGeo(f), mat("#ffffff", .1, 0, { transparent: true, opacity: .78, envMapIntensity: 1.6 }), n);
        const lid = new THREE.InstancedMesh(new THREE.CylinderGeometry(.04, .045, .035, 12), mat("#e8e0d0", .35, .2), n);
        const lab = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 16, 1, true, -.6, 1.2), mat("#efe6d0", .7), n);
        spots[f].forEach(([x, y, z, c], i) => {
          m4.makeTranslation(x, y, z); gm.setMatrixAt(i, m4); gm.setColorAt(i, col.set(c));
          const ly = f === "alto" ? .285 : .155; m4.makeTranslation(x, y + ly, z); lid.setMatrixAt(i, m4);
          const lr = (f === "redondo" ? .0755 : f === "garrafa" ? .0405 : .0605), lh = f === "redondo" ? .045 : .06, lyc = f === "alto" ? .12 : f === "redondo" ? .065 : .07;
          m4.compose(V3(x, y + lyc, z), new THREE.Quaternion(), V3(lr, lh, lr)); lab.setMatrixAt(i, m4);
        });
        for (const im of [gm, lid, lab]) { im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); im.receiveShadow = true; g.add(im); }
        lid.castShadow = true; lab.castShadow = false; gm.castShadow = false;
        if (f === "garrafa") lid.count = 0;
        gm.instanceColor.needsUpdate = true;
      }
      // globo de vitrine (frasco grande com líquido colorido, símbolo antigo de farmácia) sobre o balcão
      const props = new THREE.Group(); props.name = "balcao_props";
      const globo = new THREE.Group(); globo.position.set(-2.4, 1.0, z0 + .3);
      const gv = mat("#f0f8ff", .05, 0, { transparent: true, opacity: .3, envMapIntensity: 1.8, depthWrite: false });
      globo.add(new THREE.Mesh(lathe([[0, 0], [.09, 0], [.06, .05], [.04, .12], [.16, .3], [.17, .4], [.12, .52], [.04, .56], [.04, .7], [.07, .74], [0, .78]], 28), gv));
      const gl = new THREE.Mesh(new THREE.SphereGeometry(.155, 24, 16, 0, 6.29, Math.PI * .3, Math.PI * .7), mat("#c82a4a", .1, 0, { transparent: true, opacity: .8, emissive: "#c82a4a", emissiveIntensity: .25 }));
      gl.position.y = .38; globo.add(gl); g.add(globo); P.props.globo = globo;
      // balança de pratos (genérica) e almofariz nas pontas do balcão
      const bal = new THREE.Group(); bal.position.set(-1.25, 1.0, 0);
      const addB = (geo, x, y, z, rz = 0) => { const me = new THREE.Mesh(geo, brass); me.position.set(x, y, z); me.rotation.z = rz; me.castShadow = true; bal.add(me); };
      addB(new THREE.CylinderGeometry(.08, .1, .03, 20), 0, .015, 0); addB(new THREE.CylinderGeometry(.01, .012, .32, 10), 0, .18, 0);
      addB(new THREE.BoxGeometry(.4, .012, .012), 0, .34, 0); addB(new THREE.ConeGeometry(.02, .05, 8), 0, .37, 0);
      for (const s of [-1, 1]) { addB(new THREE.CylinderGeometry(.002, .002, .2, 4), s * .19, .24, 0); addB(lathe([[0, 0], [.07, .02], [.075, .025], [0, .01]], 20), s * .19, .13, 0); }
      props.add(bal);
      const alm = new THREE.Group(); alm.position.set(1.3, 1.0, .05);
      const porc = mat("#ece8de", .4);
      alm.add(new THREE.Mesh(lathe([[0, 0], [.05, 0], [.06, .01], [.075, .07], [.08, .09], [.07, .09], [.055, .03], [0, .025]], 24), porc));
      const pil = new THREE.Mesh(lathe([[0, 0], [.018, 0], [.022, .02], [.011, .05], [.012, .16], [.016, .17], [0, .175]], 12), porc); pil.position.set(.02, .03, 0); pil.rotation.z = -.5; alm.add(pil);
      alm.traverse(o => { if (o.isMesh) o.castShadow = true; }); props.add(alm);
      g.add(props); P.props.balcao = props;
      P.praticas.push(
        { tipo: "pendente", forma: "globo", pos: [-.8, 2.45, .1], cor: "#ffcc88", intensidade: 1.7, alcance: 6, sombra: true },
        { tipo: "pendente", forma: "globo", pos: [.8, 2.45, .1], cor: "#ffcc88", intensidade: 1.7, alcance: 6 },
      );
      P.envMap = roomEnv(pmrem, { x0, x1, z0, z1, h, wall: "#8a6a48", floor: "#6a6258", ceil: "#d8c8a8", k: .38, cy: 1.1,
        emit: [{ pos: [x1 - .01, 1.9, .6], n: [-1, 0, 0], w: 1.3, h: 2.0, i: 9, cor: "#ffe8c8" }, { pos: [-.8, 2.45, .1], esfera: .15, i: 6, cor: "#ffcc88" }, { pos: [.8, 2.45, .1], esfera: .15, i: 6, cor: "#ffcc88" }] });
    }

    // =================================================================== RUA MODERNA (dia)
    {
      const curbZ = -2.5, roadZ1 = -10.5, nearFace = 6.5, farFace = -14.5;
      const alt = (x, z) => (z > curbZ || z < roadZ1) ? .15 : 0;
      const [g, P] = novo("rua_moderna", {
        interno: false, altura: alt, chaoY: .15, mesaY: MESA.rua_moderna,
        area: { x0: -2, x1: 2, z0: -1.8, z1: 3 },
        sol: { az: 40, elev: 56, intensidade: 3.0, cor: "#fff4e4" },
        ceu: { coverage: .3, haze: .4, fogDensity: .006, envIntensity: 1 },
        poeira: null,
      });
      P.centro = [0, .15, 0];
      // chão: calçadas + meio-fio + asfalto
      const asph = mat("#ffffff", .85, 0, { map: tex(T.asphalt(R), 120 / 4, 8 / 4) });
      const walk = mat("#ffffff", .8, 0, { map: tex(T.tiles(R, { nx: 4, ny: 4, cols: ["#b8b4ac", "#aeaaa2", "#c0bcb4"], grout: "#8a8680", gw: 3, vary: .06, bevel: .08 }), 1, 1) });
      const plane = (w, d, m, x, y, z, rx = 1, ry = 1) => { const geo = new THREE.PlaneGeometry(w, d); geo.rotateX(-Math.PI / 2); const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.receiveShadow = true; g.add(me); return me; };
      const road = plane(120, roadZ1 - curbZ < 0 ? curbZ - roadZ1 : 8, asph, 0, 0, (curbZ + roadZ1) / 2);
      const wNear = walk.clone(); wNear.map = walk.map.clone(); wNear.map.repeat.set(120 / 1.6, (nearFace - curbZ) / 1.6);
      const near = plane(120, nearFace - curbZ, wNear, 0, .15, (nearFace + curbZ) / 2);
      const wFar = walk.clone(); wFar.map = walk.map.clone(); wFar.map.repeat.set(120 / 1.6, (roadZ1 - farFace) / 1.6);
      plane(120, roadZ1 - farFace, wFar, 0, .15, (roadZ1 + farFace) / 2);
      W.ground.rua_moderna = near; P.props.rua = road;
      const K = new Kit();
      const curbM = mat("#a8a6a0", .7);
      K.box(curbM, -60, 0, curbZ - .15, 60, .15, curbZ); K.box(curbM, -60, 0, roadZ1, 60, .15, roadZ1 + .15);
      // faixas: tracejado central e faixa de pedestre
      const paint = mat("#f2f0e8", .6), paintY = mat("#e8c030", .6);
      for (let x = -58; x < 58; x += 4) K.box(paint, x, .003, (curbZ + roadZ1) / 2 - .06, x + 2, .006, (curbZ + roadZ1) / 2 + .06);
      for (let z = roadZ1 + .5; z < curbZ - .4; z += .9) K.box(paint, 7.5, .003, z, 10.5, .006, z + .5);
      K.box(paintY, -60, .003, curbZ - .45, 60, .006, curbZ - .35);
      // prédios dos dois lados (fachadas com janelas por textura, térreo com loja e toldo sem letreiro)
      const cols = ["#c9b9a0", "#b8a898", "#d8c8b0", "#a89888", "#c4a890", "#d0c4b4", "#e0d4c0", "#b07a60"];
      const glassC = ["#3a4654", "#2e3a48", "#4a5a6a", "#34404c"];
      const awn = ["#2a6a5a", "#a83a3a", "#2a4a8a", "#c08a2a", "#3a3a3a"];
      const facades = [];
      for (const side of [-1, 1]) {
        let x = -48;
        while (x < 48) {
          // do lado de cá (atrás da câmera) só lojas/sobrados baixos: prédio alto faria sombra na calçada toda
          const w = 7 + R() * 7, hgt = side < 0 ? 9 + R() * 16 : 4.6 + R() * 2.6, face = side < 0 ? farFace : nearFace, d = 10;
          const c = cols[(R() * cols.length) | 0], gc = glassC[(R() * glassC.length) | 0];
          const fl = Math.max(1, Math.round((hgt - 4) / 3.2)), nc = Math.max(2, Math.round(w / 2.6));
          const ftex = tex(T.facade(R, { wall: c, glass: gc, cols: nc, rows: fl }), 1, 1);
          const fm = mat("#ffffff", .75, 0, { map: ftex, envMapIntensity: .8 });
          const zc = face + side * d / 2; // corpo do prédio atrás da fachada
          const bm = mat(c, .85);
          const body = new THREE.Mesh(new THREE.BoxGeometry(w, hgt, d), [bm, bm, bm, bm, side < 0 ? fm : bm, side < 0 ? bm : fm]);
          body.position.set(x + w / 2, .15 + hgt / 2 + 4 * 0, zc); body.castShadow = body.receiveShadow = true; g.add(body);
          // térreo: loja com vidro escuro, porta e toldo
          const sz = face - side * .02;
          K.box(mat(hex(c, .7), .7), x + .05, .15, sz - side * .01, x + w - .05, 4.0, sz);
          K.box(mat("#1c2228", .08, .3, { envMapIntensity: 1.6 }), x + .5, .45, sz - side * .03, x + w - .5, 3.3, sz - side * .015);
          for (let mx = x + .5; mx <= x + w - .4; mx += (w - 1) / 3) K.box(mat("#2a2a2c", .4, .6), mx - .04, .45, sz - side * .05, mx + .04, 3.3, sz - side * .02);
          const am = mat(awn[(R() * awn.length) | 0], .8);
          K.add(BOX, am, x + w / 2, 3.55, sz - side * .6, side * .35, 0, 0, w - .6, .05, 1.3);
          facades.push({ x0: x, x1: x + w, h: hgt, side });
          x += w + (R() < .25 ? 1.5 : 0);
        }
      }
      // árvores em canteiros e postes modernos na calçada perto
      const trunk = mat("#5a4636", .9), leaf = mat("#4a7a3a", .8), leaf2 = mat("#5a8a42", .8), pole = mat("#3a3e42", .45, .7), soil = mat("#4a3a2a", .95);
      for (const x of [-15, -6.5, 6.5, 15]) {
        K.box(curbM, x - .65, .15, -1.75, x + .65, .2, -.45); K.box(soil, x - .6, .15, -1.7, x + .6, .19, -.5);
        K.add(new THREE.CylinderGeometry(.09, .13, 3.0, 8), trunk, x, 1.65, -1.1);
        for (let k = 0; k < 6; k++) K.add(new THREE.IcosahedronGeometry(.9 + R() * .4, 1), k % 2 ? leaf : leaf2, x + (R() - .5) * 1.4, 3.6 + R() * 1.0, -1.1 + (R() - .5) * 1.2);
      }
      for (const x of [-10, 3.2, 14]) {
        K.add(new THREE.CylinderGeometry(.07, .09, 6.5, 10), pole, x, .15 + 3.25, curbZ + .5);
        K.add(new THREE.CylinderGeometry(.04, .04, 1.6, 8), pole, x, 6.55, curbZ - .25, Math.PI / 2 - .15);
        K.box(pole, x - .18, 6.55, curbZ - 1.3, x + .18, 6.68, curbZ - .8, .03); K.box(mat("#f8f6f0", .3, 0, { emissive: "#fffbe8", emissiveIntensity: .2 }), x - .15, 6.53, curbZ - 1.27, x + .15, 6.55, curbZ - .83);
      }
      // mesa de café e duas cadeiras na área central (prop "mesa")
      const mesa = new THREE.Group(); mesa.name = "mesa_cafe";
      const mm = mat("#2a2a2c", .4, .7), top = mat("#d8d4cc", .3, 0, { map: tex(T.concrete(R, "#d8d4cc", { stains: false })) });
      const kt = new Kit();
      kt.add(new THREE.CylinderGeometry(.4, .4, .03, 32), top, 0, .885, 0); kt.add(new THREE.CylinderGeometry(.025, .03, .72, 10), mm, 0, .51, 0); kt.add(new THREE.CylinderGeometry(.25, .27, .03, 24), mm, 0, .165, 0);
      for (const s of [-1, 1]) { const cx = s * .72; kt.box(mm, cx - .22, .58, -.2, cx + .22, .61, .2, .01); for (const dx of [-.18, .18]) for (const dz of [-.17, .17]) kt.add(new THREE.CylinderGeometry(.012, .012, .45, 6), mm, cx + dx, .37, dz); kt.box(mm, cx + s * .2 - .015, .61, -.2, cx + s * .2 + .015, 1.0, .2, .01); }
      kt.flush(mesa, { name: "mesa" }); g.add(mesa); P.props.mesa = mesa;
      K.flush(g, { name: "rua" });
      // carros genéricos estacionados
      const carCols = ["#b8bcc0", "#2a2c30", "#8a1e24", "#e8e8e4", "#2a4a7a", "#4a5a4a", "#c8a040"];
      const carros = new THREE.Group(); carros.name = "carros";
      [[-9, curbZ - 1.25, 0], [4.6, curbZ - 1.25, 0], [12.5, curbZ - 1.25, Math.PI], [-2.5, roadZ1 + 1.25, Math.PI], [8, roadZ1 + 1.25, 0], [-14, roadZ1 + 1.25, Math.PI], [-17, curbZ - 1.25, 0]].forEach(([x, z, ry], i) => {
        const c = makeCar(carCols[i % carCols.length], { tipo: i % 2 ? "sedan" : "hatch" }); c.position.set(x, 0, z); c.rotation.y = ry; carros.add(c);
      });
      g.add(carros); P.props.carros = carros;
      P.layout = { curbZ, roadZ1, nearFace, farFace, facades };
    }

    // =================================================================== FÁBRICA (galpão)
    {
      const [g, P] = novo("fabrica", {
        area: { x0: -1.5, x1: 1.5, z0: -.3, z1: .3 },
        sol: { az: 255, elev: 48, intensidade: 2.8, cor: "#fff0dc" },
        fundo: new THREE.Color("#2a2c30"), nevoa: { cor: new THREE.Color("#8a8e94"), densidade: .028 },
        amb: { ceu: "#dfe8f0", chao: "#4a4640", intensidade: .16 }, envIntensity: .8,
        poeira: { caixa: [-6, .4, -4, 6, 6, 5], n: 700, brilho: .6, cor: "#fff0dc" },
        esteira: { y: MESA.fabrica, z: 0, x0: -9, x1: 9, largura: .6, velocidade: .45 },
      });
      const x0 = -14, x1 = 14, z0 = -10, z1 = 8, h = 8;
      const wallMat = mat("#ffffff", .7, .3, { map: tex(T.corrugated(R, "#8a939b"), 1 / .6, 1 / 2) });
      const floorMat = mat("#ffffff", .75, 0, { map: tex(T.concrete(R, "#8a8780"), (x1 - x0) / 4, (z1 - z0) / 4) });
      nmLater.push([floorMat, "stoneNormal", (x1 - x0) / 2, (z1 - z0) / 2, .3]);
      const glowTex = tex(T.windowGlow({ nx: 6, ny: 2, frame: "#2e3236", fw: 6, top: "#dfeaff", bottom: "#f4f6ff" }));
      const rm = room(g, R, { x0, x1, z0, z1, h, wallMat, floorMat, ceilMat: mat("#5a5e62", .8, .3), glowTex, frameMat: mat("#2e3236", .5, .5), glowColor: new THREE.Color(6, 6, 6.4),
        wins: [{ lado: "x0", c: -6, y0: 4.6, y1: 7.0, w: 5 }, { lado: "x0", c: 1, y0: 4.6, y1: 7.0, w: 5 }, { lado: "z0", c: -7, y0: 4.6, y1: 7.0, w: 5 }, { lado: "z0", c: 0, y0: 4.6, y1: 7.0, w: 5 }, { lado: "z0", c: 7, y0: 4.6, y1: 7.0, w: 5 }, { lado: "x1", c: -4, y0: 4.6, y1: 7.0, w: 6 }] });
      W.ground.fabrica = rm.floor; feixes(g, P, rm.wins, .2, 12);
      const K = new Kit();
      const steel = mat("#5a6068", .45, .8), yellow = mat("#e0b020", .5, .2), dark = mat("#2a2c2e", .6, .5), green = mat("#4a6a5a", .55, .3), grey = mat("#8a9096", .5, .5);
      // faixas amarelas de segurança no chão em volta da esteira
      for (const z of [-1.4, 1.4]) K.box(yellow, -10, .002, z - .05, 10, .005, z + .05);
      // pilares e treliças
      for (const x of [-10, -5, 0, 5, 10]) for (const z of [-6, 4.5]) { K.box(steel, x - .15, 0, z - .15, x + .15, h, z + .15); K.box(yellow, x - .16, 0, z - .16, x + .16, 1.2, z + .16); }
      for (const x of [-10, -5, 0, 5, 10]) { K.box(steel, x - .1, h - .5, z0, x + .1, h - .3, z1); K.box(steel, x - .08, h - 1.3, z0, x + .08, h - 1.2, z1); for (let z = z0; z < z1; z += 2) K.add(BOX, steel, x, h - .8, z + 1, Math.atan2(2, .9) * (Math.floor((z - z0) / 2) % 2 ? 1 : -1), 0, 0, .06, 1.15, .06); }
      // ponte rolante sobre a esteira
      K.box(yellow, -12, 6.3, -.35, 12, 6.7, .35); K.box(dark, -1.2, 5.9, -.5, .2, 6.3, .5); K.add(new THREE.CylinderGeometry(.015, .015, 3.5, 6), dark, -.5, 4.15, 0); K.add(new THREE.TorusGeometry(.12, .03, 8, 16, Math.PI * 1.3), dark, -.5, 2.3, 0, 0, 0, Math.PI * 1.15);
      // esteira: trilhos laterais, pernas, rolos nas pontas
      const e = P.esteira, bw = e.largura;
      for (const s of [-1, 1]) K.box(grey, e.x0, e.y - .12, s * (bw / 2 + .03) - .03, e.x1, e.y + .04, s * (bw / 2 + .03) + .03);
      for (let x = e.x0 + .3; x < e.x1; x += 1.5) for (const s of [-1, 1]) K.box(dark, x - .03, 0, s * (bw / 2 + .03) - .03, x + .03, e.y - .12, s * (bw / 2 + .03) + .03);
      for (let x = e.x0 + .3; x < e.x1; x += 1.5) K.box(dark, x - .03, .25, -bw / 2, x + .03, .3, bw / 2);
      // máquinas genéricas: prensa em pórtico sobre a esteira, painel de controle, tanques, caixa de motor
      K.box(green, -4.6, 0, -1.0, -4.2, 2.6, -.6, .02); K.box(green, -4.6, 0, .6, -4.2, 2.6, 1.0, .02); K.box(green, -4.7, 2.4, -1.05, -4.1, 3.2, 1.05, .03);
      K.box(grey, -4.55, 1.5, -.35, -4.25, 2.4, .35, .02); K.box(dark, -4.5, 1.35, -.3, -4.3, 1.5, .3, .01);
      K.box(green, -6.5, 0, 1.6, -5.4, 1.7, 2.3, .03); K.box(dark, -6.4, 1.0, 1.59, -5.5, 1.55, 1.6);
      const lampCols = ["#20e040", "#e0d020", "#e03020"];
      for (let i = 0; i < 3; i++) K.add(new THREE.CylinderGeometry(.03, .03, .02, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(lampCols[i]).multiplyScalar(3) }), -6.2 + i * .15, 1.4, 1.585, Math.PI / 2);
      for (const [x, z, r, hh] of [[-9, -7.5, 1.1, 4.2], [-6.4, -7.6, 1.0, 3.8], [8.5, -7.4, 1.3, 4.8]]) { K.add(new THREE.CylinderGeometry(r, r, hh, 24), grey, x, hh / 2 + .3, z); K.add(new THREE.SphereGeometry(r, 24, 10, 0, 6.29, 0, Math.PI / 2), grey, x, hh + .3, z); for (const a of [0, 2.1, 4.2]) K.add(new THREE.CylinderGeometry(.06, .06, .4, 8), dark, x + Math.cos(a) * r * .8, .15, z + Math.sin(a) * r * .8); }
      // tubulação ao longo da parede do fundo
      for (const [y, r, c] of [[3.2, .12, steel], [3.6, .08, mat("#a83a2a", .5, .3)], [3.9, .1, mat("#2a5a8a", .5, .3)]]) K.add(new THREE.CylinderGeometry(r, r, 26, 12), c, 0, y, z0 + .4, 0, 0, Math.PI / 2);
      K.box(mat("#6a5a4a", .7), 5.5, 0, -3.2, 7.5, .14, -1.8); // pallet
      for (let i = 0; i < 6; i++) K.box(mat(["#b08a5a", "#a07a4a", "#c49a68"][i % 3], .85), 5.6 + (i % 3) * .62, .14 + Math.floor(i / 3) * .5, -3.1, 6.15 + (i % 3) * .62, .62 + Math.floor(i / 3) * .5, -2.4, .01);
      K.box(mat("#e0b020", .5, .3), 9.5, 0, 2.2, 11.2, 1.1, 3.2, .05); K.box(dark, 9.7, 1.1, 2.4, 10.5, 2.0, 3.0, .03); // empilhadeira simplificada
      for (const [x, z] of [[9.8, 2.2], [10.9, 2.2], [9.8, 3.2], [10.9, 3.2]]) K.add(new THREE.CylinderGeometry(.22, .22, .15, 16), dark, x, .22, z, Math.PI / 2);
      K.box(dark, 11.2, .05, 2.4, 12.2, .1, 2.6); K.box(dark, 11.2, .05, 2.8, 12.2, .1, 3.0); K.box(dark, 11.15, 0, 2.3, 11.25, 2.4, 3.1);
      K.flush(g, { name: "fabrica" });
      // esteira móvel: lona com textura que corre + rolos + caixas (prop "caixas")
      const beltT = tex(T.belt(R), (e.x1 - e.x0) / .5, 1);
      const beltMat = mat("#ffffff", .8, 0, { map: beltT });
      const belt = new THREE.Mesh(new THREE.BoxGeometry(e.x1 - e.x0, .04, bw), beltMat); belt.position.set((e.x0 + e.x1) / 2, e.y - .02, e.z); belt.receiveShadow = true; belt.castShadow = true; g.add(belt);
      const rollers = [];
      for (const x of [e.x0, e.x1]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, bw + .02, 16), grey); r.rotation.x = Math.PI / 2; r.position.set(x, e.y - .04, e.z); g.add(r); rollers.push(r); }
      const caixas = new THREE.Group(); caixas.name = "caixas";
      const cm = mat("#b8905c", .85);
      for (let i = 0; i < 9; i++) { const s = .28 + R() * .1; const c = new THREE.Mesh(roundBox(s * 1.2, s, s, .01), cm); c.castShadow = c.receiveShadow = true; c.userData.u = i / 9; c.userData.h = s; caixas.add(c); }
      g.add(caixas); P.props.caixas = caixas;
      this.fab = { P, beltT, rollers, caixas };
      P.praticas.push(
        { tipo: "industrial", pos: [-5, 6.0, 0], cor: "#ffe6c0", intensidade: 9, alcance: 14 },
        { tipo: "industrial", pos: [0, 6.0, 0], cor: "#ffe6c0", intensidade: 9, alcance: 14, sombra: true },
        { tipo: "industrial", pos: [5, 6.0, 0], cor: "#ffe6c0", intensidade: 9, alcance: 14 },
        { tipo: "industrial", pos: [0, 6.0, -5.5], cor: "#ffe6c0", intensidade: 6, alcance: 12 },
      );
      P.envMap = roomEnv(pmrem, { x0, x1, z0, z1, h, wall: "#7a8288", floor: "#6a6660", ceil: "#4a4e52", k: .35, cy: 1,
        emit: [[-6, "x0"], [1, "x0"]].map(([c]) => ({ pos: [x0 + .01, 5.8, c], n: [1, 0, 0], w: 5, h: 2.4, i: 8, cor: "#eef4ff" }))
          .concat([-7, 0, 7].map(c => ({ pos: [c, 5.8, z0 + .01], n: [0, 0, 1], w: 5, h: 2.4, i: 8, cor: "#eef4ff" })))
          .concat([{ pos: [x1 - .01, 5.8, -4], n: [-1, 0, 0], w: 6, h: 2.4, i: 8, cor: "#eef4ff" }])
          .concat([-5, 0, 5].map(x => ({ pos: [x, 6, 0], esfera: .3, i: 12, cor: "#ffe6c0" }))) });
    }

    // ------------------------------------------------------------------ comum
    for (const P of Object.values(ctx.palcos)) { P.sol.dir = null; P.fundo = new THREE.Color(P.fundo); }
    pmrem.dispose();
    ctx.palcosUtil = { Kit, roundBox, mat, makeCar, makeJar, makePot, jarGeo, lathe, texturas: T, tex, cam, MESA, CORES_ESTUDIO };
    // salvaguarda contra quem cria pessoa/objeto depois: nada aqui é dinâmico, exceto esteira/caixas
    if (this.fab) { this.fab.caixas.userData.dynamic = true; this.fab.caixas.children.forEach(c => c.userData.dynamic = true); this.fab.rollers.forEach(r => r.userData.dynamic = true); }
    ctx.stats.palcos = Object.keys(ctx.palcos).join(",");
    ctx.stats.palcos_setup_ms = Math.round(performance.now() - t0);
    this.defShadow = { l: -15, r: 15, t: 15, b: -15 };
  },

  update(ctx) {
    const s = ctx.shot, P = ctx.palcos?.[s.env];
    // normal maps do 01 (ele roda depois deste setup): liga uma vez
    if (!this.nmDone && ctx.textures?.stoneNormal) {
      this.nmDone = true;
      for (const [m, nome, rx, ry, k] of this.nmLater) { const t = ctx.textures[nome]; if (!t) continue; m.normalMap = ctx.textures.tiled(t, rx, ry); m.normalScale = new THREE.Vector2(k, k); m.needsUpdate = true; }
    }
    const sh = ctx.sun.shadow.camera;
    if (!P) { // deserto/londres: devolve o frustum de sombra do core
      if (this.tight) { Object.assign(sh, { left: -15, right: 15, top: 15, bottom: -15 }); sh.updateProjectionMatrix(); this.tight = false; }
      return;
    }
    // sol = luz da janela (ou do estúdio) quando a tomada não escolheu sunAz
    if (s.sunAz == null) {
      const el = THREE.MathUtils.degToRad(P.sol.elev), az = THREE.MathUtils.degToRad(P.sol.az);
      const d = new THREE.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
      ctx.sunDir = d.clone();
      const c = new THREE.Vector3(...(s.focus || P.centro));
      ctx.sun.position.copy(c).addScaledVector(d, 30); ctx.sun.target.position.copy(c);
    }
    if (s.sunIntensity == null) ctx.sun.intensity = P.sol.intensidade * (1 - .8 * (ctx.rain || 0)) * (1 - (s.night || 0) * .9);
    // sombra mais justa nos palcos (objetos pequenos sobre a mesa)
    const half = s.shadowHalf ?? (P.interno ? (s.env === "fabrica" ? 9 : 4) : 12);
    if (!this.tight || this.tightHalf !== half) { Object.assign(sh, { left: -half, right: half, top: half, bottom: -half, near: .5, far: 80 }); sh.updateProjectionMatrix(); this.tight = true; this.tightHalf = half; }
    ctx.sun.shadow.bias = -.0004; ctx.sun.shadow.normalBias = .02;
    // feixes de janela: só com a luz padrão do palco (se a tomada mudou o sol, somem); shot.feixes = 0..2 ajusta
    if (P.feixes) { const k = s.sunAz == null ? (s.feixes ?? 1) : 0; for (const m of P.feixes.meshes) m.visible = k > 0; P.feixes.mat.uniforms.uForca.value = (P.feixes.forca0 ??= P.feixes.mat.uniforms.uForca.value) * k; P.feixes.mat.uniforms.uTime.value = ctx.time; }
    // fábrica: esteira anda
    if (s.env === "fabrica" && this.fab) {
      const F = this.fab, e = F.P.esteira, v = s.esteira ?? e.velocidade, L = e.x1 - e.x0;
      const dist = v * ctx.time;
      F.beltT.offset.x = -dist / .5;
      for (const r of F.rollers) r.rotation.y = 0, r.rotation.z = 0, r.rotation.set(Math.PI / 2, -dist / .06, 0);
      for (const c of F.caixas.children) { const u = ((c.userData.u * L + dist) % L + L) % L; c.position.set(e.x0 + u, e.y + c.userData.h / 2, e.z); }
      F.caixas.visible = F.P.props.caixas.visible;
    }
    // cozinha/laboratório: chama do Bunsen tremula
    const vid = ctx.palcos.laboratorio?.props?.vidrarias;
    if (s.env === "laboratorio" && vid?.userData.chama) { const k = 1 + .15 * Math.sin(ctx.time * 23) + .08 * Math.sin(ctx.time * 41); vid.userData.chama.scale.set(1, k, 1); }
  },
};

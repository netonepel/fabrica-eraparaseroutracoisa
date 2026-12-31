// Núcleo da cena 3D do canal "Era para ser outra coisa".
// Cada técnica do quadro mora num arquivo próprio em techniques/ e é carregada aqui.
// Contrato de um módulo (export default):
//   { id: "06_planar_reflection", order: 50,
//     setup(ctx)            -> chamado uma vez, depois do mundo base (pode ser async)
//     update(ctx)           -> chamado a cada subquadro, antes de renderizar (ctx.time, ctx.t já atualizados)
//   }
// Veja README.md para a lista completa do ctx.
import * as THREE from "three";

const Q = new URLSearchParams(location.search);
const W = +(Q.get("w") || 540), H = +(Q.get("h") || 960);
const ONLY = Q.get("only") ? Q.get("only").split(",") : null; // ex.: only=01,06
const SKIP = Q.get("skip") ? Q.get("skip").split(",") : [];
const TEMA = Q.get("tema") || "";  // cena3d/temas/<tema>.js: { shots, setup(ctx), update(ctx) }

export const MODULES = [
  "12_procedural_generation", "02_hdri_sky", "01_normal_maps", "04_subsurface_scattering",
  "05_practical_lights", "06_planar_reflection", "03_instance_scattering", "10_level_of_detail",
  "09_frustum_culling", "07_motion_blur", "08_color_grade",
];
// ambientes extras (13_palcos cria): estudio, cozinha, oficina, laboratorio, rua_moderna, ...
MODULES.splice(MODULES.indexOf("02_hdri_sky"), 0, "13_palcos");

// ---------- tomadas (uma por fala do roteiro) ----------
// env: "deserto" (dia de sol, areia, palmeiras) ou "londres" (rua de pedra, entardecer, chuva)
// rain(t): 0..1 intensidade da chuva ao longo da tomada; sunElev em graus; night 0..1
// cam(t): {pos:[x,y,z], look:[x,y,z], fov}
// hero: guarda-chuva principal. crowd: quantidade de pessoas com guarda-chuva (multidão)
const lerp = (a, b, k) => a + (b - a) * k;
const ease = k => k * k * (3 - 2 * k);
export const SHOTS = {
  deserto:  { env: "deserto", sunElev: 55, night: 0, rain: () => 0,
              cam: t => ({ pos: [Math.sin(lerp(-.5, .4, t)) * 5.5, lerp(1.3, 1.8, t), Math.cos(lerp(-.5, .4, t)) * 5.5], look: [0, 1.6, 0], fov: 45 }),
              hero: { color: "#d62f3c", open: 1, style: "parasol", walk: 0 }, people: "rei" },
  deserto2: { env: "deserto", sunElev: 40, night: 0, rain: () => 0,
              cam: t => ({ pos: [lerp(-14, -6, t), lerp(6, 3, t), lerp(14, 8, t)], look: [0, 1.4, 0], fov: 40 }),
              hero: { color: "#e2a63b", open: 1, style: "parasol", walk: 0 }, people: "cortejo" },
  rei:      { env: "deserto", sunElev: 65, night: 0, rain: () => 0,
              cam: t => ({ pos: [lerp(2.2, 1.2, t), lerp(.7, 1.0, t), lerp(3.2, 2.4, t)], look: [0, 1.9, 0], fov: 50 }),
              hero: { color: "#c9a227", open: 1, style: "parasol", walk: 0 }, people: "rei" },
  sombra:   { env: "deserto", sunElev: 75, night: 0, rain: () => 0,
              cam: t => ({ pos: [Math.sin(t * 1.2) * 2.5 + 3, lerp(12, 10, t), Math.cos(t * 1.2) * 2.5 + 3], look: [0, 0, 0], fov: 55 }),
              hero: { color: "#d62f3c", open: 1, style: "parasol", walk: 0 }, people: "um" },
  transicao:{ env: "deserto", sunElev: 30, night: .25, rain: t => ease(Math.min(1, Math.max(0, (t - .3) / .5))),
              cam: t => ({ pos: [lerp(4, 2.6, t), lerp(1.6, 1.3, t), lerp(4, 3, t)], look: [0, 1.8, 0], fov: 45 }),
              hero: { color: "#f0c36a", open: 1, style: "papel", walk: 0 }, people: "um" },
  londres:  { env: "londres", sunElev: 4, night: .7, rain: () => 1,
              cam: t => ({ pos: [lerp(1.8, 1.2, t), lerp(1.2, 1.5, t), t * 3 - 4], look: [0, 1.5, t * 3 + 2], fov: 50 }),
              hero: { color: "#1b1b22", open: 1, style: "classico", walk: 1 }, people: "um" },
  londres2: { env: "londres", sunElev: 8, night: .5, rain: () => .8,
              cam: t => ({ pos: [lerp(-3, -2, t), lerp(3.2, 2.2, t), lerp(-8, -4, t)], look: [0, 1.2, lerp(0, 3, t)], fov: 45 }),
              hero: { color: "#7a2a4a", open: 1, style: "classico", walk: 1 }, people: "damas" },
  hanway:   { env: "londres", sunElev: 3, night: .8, rain: () => 1,
              cam: t => ({ pos: [lerp(.6, .9, t), lerp(.85, 1.0, t), t * 3 + 4.2], look: [0, 1.25, t * 3], fov: 44 }),
              hero: { color: "#1b1b22", open: 1, style: "classico", walk: 1 }, people: "um" },
  lama:     { env: "londres", sunElev: 3, night: .8, rain: () => 1, splash: true,
              cam: t => ({ pos: [lerp(3.4, 2.8, t), lerp(.6, .9, t), t * 3 - 1], look: [0, .9, t * 3 + 1], fov: 48 }),
              hero: { color: "#1b1b22", open: 1, style: "classico", walk: 1 }, people: "um", carriage: true },
  multidao: { env: "londres", sunElev: 10, night: .4, rain: () => .9,
              cam: t => ({ pos: [lerp(-1, 1, t), lerp(14, 11, t), lerp(-6, -2, t)], look: [0, 0, lerp(4, 8, t)], fov: 50 }),
              hero: { color: "#1b1b22", open: 1, style: "classico", walk: 1 }, people: "multidao", crowd: 120 },
};

// ---------- utilidades ----------
export function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// guarda-chuva: copa (cone raso com gomos), varetas, cabo. Devolve Group com .userData.canopy (Mesh da copa)
export function makeUmbrella(opts = {}) {
  const { color = "#1b1b22", style = "classico", radius = style === "parasol" ? 1.6 : 1.05, ribs = style === "papel" ? 24 : 8 } = opts;
  const g = new THREE.Group();
  const seg = ribs * 4, rows = 10, pos = [], idx = [];
  for (let r = 0; r <= rows; r++) {
    const k = r / rows;
    for (let s = 0; s <= seg; s++) {
      const a = s / seg * Math.PI * 2;
      const scallop = 1 - .06 * Math.pow(Math.abs(Math.sin(a * ribs / 2)), .5) * k; // gomos entre varetas
      const rr = radius * k * scallop;
      const y = (style === "papel" ? .32 : .45) * (1 - k * k) * radius * .6;
      pos.push(Math.cos(a) * rr, y, Math.sin(a) * rr);
    }
  }
  for (let r = 0; r < rows; r++) for (let s = 0; s < seg; s++) {
    const a = r * (seg + 1) + s, b = a + seg + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
  const uv = []; for (let r = 0; r <= rows; r++) for (let s = 0; s <= seg; s++) uv.push(s / seg * ribs, r / rows);
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals();
  const canopy = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: .6, side: THREE.DoubleSide }));
  canopy.castShadow = true; canopy.name = "canopy"; g.add(canopy);
  const metal = new THREE.MeshStandardMaterial({ color: style === "parasol" ? "#c9a227" : "#333", metalness: .8, roughness: .35 });
  for (let i = 0; i < ribs; i++) {
    const a = i / ribs * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, radius, 4), metal);
    rib.position.set(Math.cos(a) * radius / 2, .05, Math.sin(a) * radius / 2);
    rib.rotation.set(0, -a, Math.PI / 2 - .12); g.add(rib);
  }
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, style === "parasol" ? 2.4 : 1.0, 6), metal);
  shaft.position.y = style === "parasol" ? -1.1 : -.45; g.add(shaft);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(.06, .015, 6, 12, Math.PI), new THREE.MeshStandardMaterial({ color: "#5a3a22", roughness: .7 }));
  handle.position.y = style === "parasol" ? -2.3 : -.95; handle.rotation.z = Math.PI; g.add(handle);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(.03, .18, 6), metal); tip.position.y = .35 * radius * .6 + .08; g.add(tip);
  g.userData.canopy = canopy; g.userData.style = style;
  return g;
}

// pessoa estilizada: geometrias e materiais compartilhados (pode haver dezenas de pessoas)
const _PG = {}, _PM = {};
function personKit() {
  if (_PG.head) return _PG;
  const V = (r, y) => new THREE.Vector2(r, y);
  const lathe = (pts, seg = 14) => { const g = new THREE.LatheGeometry(pts.map(([r, y]) => V(r, y)), seg); g.scale(1, 1, .7); g.computeVertexNormals(); return g; };
  // sobrecasaca (casaca até o meio da coxa): quadril, cintura marcada, peito, ombros, gola
  _PG.coat = lathe([[.0, .64], [.165, .64], [.17, .72], [.158, .86], [.142, .98], [.136, 1.06], [.152, 1.18], [.172, 1.3], [.176, 1.37], [.15, 1.43], [.085, 1.47], [.05, 1.49], [0, 1.49]]);
  // manto / vestido até o chão: barra larga, cintura, peito, ombros
  _PG.robe = lathe([[0, .005], [.31, .005], [.3, .08], [.255, .4], [.2, .7], [.15, .96], [.138, 1.05], [.152, 1.18], [.17, 1.3], [.174, 1.37], [.148, 1.43], [.085, 1.47], [.05, 1.49], [0, 1.49]], 16);
  _PG.thigh = new THREE.CapsuleGeometry(.07, .33, 2, 7); _PG.thigh.translate(0, -.22, 0);
  _PG.shin = new THREE.CapsuleGeometry(.056, .32, 2, 7); _PG.shin.translate(0, -.2, 0);
  _PG.shoe = new THREE.SphereGeometry(.06, 8, 6); _PG.shoe.scale(.95, .62, 2.0); _PG.shoe.translate(0, .038, .045);
  _PG.shoulder = new THREE.SphereGeometry(.062, 8, 6); _PG.shoulder.scale(1, .85, 1);
  _PG.upper = new THREE.CapsuleGeometry(.043, .2, 2, 6); _PG.upper.translate(0, -.13, 0);
  _PG.fore = new THREE.CapsuleGeometry(.037, .19, 2, 6); _PG.fore.translate(0, -.12, 0);
  _PG.cuff = new THREE.CylinderGeometry(.043, .043, .035, 7); _PG.cuff.translate(0, -.225, 0);
  _PG.hand = new THREE.SphereGeometry(.042, 8, 6); _PG.hand.scale(.85, 1.15, .7);
  _PG.neck = new THREE.CylinderGeometry(.043, .05, .11, 8);
  _PG.head = new THREE.SphereGeometry(.112, 16, 12); _PG.head.scale(.92, 1.08, 1);
  _PG.hair = new THREE.SphereGeometry(.118, 14, 7, 0, Math.PI * 2, 0, Math.PI * .56); _PG.hair.scale(.94, 1.06, 1.04); _PG.hair.rotateX(-.42);
  _PG.bun = new THREE.SphereGeometry(.058, 8, 6);
  _PG.cravat = new THREE.SphereGeometry(.04, 8, 6); _PG.cravat.scale(1.1, 1, .5);
  _PG.belt = new THREE.CylinderGeometry(.142, .142, .045, 14); _PG.belt.scale(1, 1, .7);
  _PG.brim = new THREE.CylinderGeometry(.19, .19, .014, 18); _PG.brim.scale(1, 1, .9);
  _PG.topHat = new THREE.CylinderGeometry(.118, .11, .2, 16);
  _PG.band = new THREE.CylinderGeometry(.113, .113, .032, 16);
  return _PG;
}
function personMat(color, rough = .85, metal = 0) {
  const k = color + "|" + rough + "|" + metal;
  return _PM[k] || (_PM[k] = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }));
}

// pessoa estilizada (sem rosto, sem marca), de pé no chão (pés em y=0), altura ~1.68 (+ cartola). Olha para +z.
// opts: coat, skin, hat (cartola), robe (manto/vestido até o chão), hair (cor; padrão escuro quando sem chapéu, false = careca),
//       pants, shoes, pose ("segura" padrão: mão direita (+x) erguida segurando algo em userData.hand | "parado" | "anda"),
//       hold [x,y,z] (onde fica a mão que segura), scale.
// userData: hand (Vector3 local, sem escala), parts {legL, legR, kneeL, kneeR, armL, armR, elbowL, elbowR, head, body}, walk(phase, amp)
export function makePerson(opts = {}) {
  const { coat = "#2b2b33", skin = "#c8946c", hat = true, robe = false, pose = "segura", scale = 1 } = opts;
  const hair = opts.hair === undefined ? (hat ? false : "#2a1d15") : opts.hair;
  const K = personKit();
  const g = new THREE.Group(); g.name = "pessoa";
  // sem manto, tudo fica num grupo interno que desce na caminhada para o pé de apoio não sair do chão
  const root = robe ? g : new THREE.Group(); if (!robe) { root.name = "corpo"; g.add(root); }
  const cm = personMat(coat, .82), sm = personMat(skin, .55);
  const pm = personMat(opts.pants || "#1d1d23", .8), shm = personMat(opts.shoes || "#16120f", .45);
  const mesh = (geo, mat, parent = root, x = 0, y = 0, z = 0, name = "") => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; if (name) m.name = name; parent.add(m); return m;
  };
  // corpo (primeiro filho: o 12 alarga children[0] nas damas)
  const body = mesh(robe ? K.robe : K.coat, cm, root, 0, 0, 0, "body");
  if (!robe) mesh(K.cravat, personMat("#e8e2d6", .7), root, 0, 1.425, .085);
  else mesh(K.belt, personMat(opts.belt || coat, .6), root, 0, 1.03, 0).scale.set(.99, 1, .99);
  // pernas: quadril -> joelho -> pé (no manto, só os sapatos aparecem na barra)
  const leg = s => {
    const hip = new THREE.Group(); hip.position.set(s * .085, robe ? .5 : .9, 0); root.add(hip);
    const knee = new THREE.Group();
    if (robe) { knee.position.y = -.5; hip.add(knee); mesh(K.shoe, shm, knee, 0, 0, .06); }
    else {
      mesh(K.thigh, pm, hip); knee.position.y = -.44; hip.add(knee);
      mesh(K.shin, pm, knee); mesh(K.shoe, shm, knee, 0, -.46, .0);
    }
    return { hip, knee };
  };
  const L = leg(-1), R = leg(1);
  // ombros, pescoço, cabeça
  mesh(K.shoulder, cm, root, -.165, 1.385, 0); mesh(K.shoulder, cm, root, .165, 1.385, 0);
  mesh(K.neck, sm, root, 0, 1.49, 0);
  const head = mesh(K.head, sm, root, 0, 1.55, 0, "head");
  if (hair) {
    const hm = personMat(hair, .7);
    mesh(K.hair, hm, root, 0, 1.553, -.008);
    if (robe && !hat) mesh(K.bun, hm, root, 0, 1.595, -.1);
  }
  if (hat) {
    const hm = personMat("#141417", .55);
    mesh(K.brim, hm, root, 0, 1.637, 0); mesh(K.topHat, hm, root, 0, 1.745, 0);
    mesh(K.band, personMat(opts.hatBand || "#3a1c20", .6), root, 0, 1.662, 0);
  }
  // braços: grupo no ombro -> cotovelo -> mão (a mão fica a .27 do cotovelo)
  const UP = .26, FO = .27;
  const arm = s => {
    const sh = new THREE.Group(); sh.position.set(s * .19, 1.38, 0); root.add(sh);
    mesh(K.upper, cm, sh);
    const el = new THREE.Group(); el.position.y = -UP; sh.add(el);
    mesh(K.fore, cm, el); mesh(K.cuff, personMat("#e8e2d6", .7), el);
    mesh(K.hand, sm, el, 0, -FO, 0);
    sh.rotation.z = s * .1; el.rotation.x = -.22;
    return { sh, el };
  };
  const AL = arm(-1), AR = arm(1);
  // segurar: IK de dois ossos, cotovelo para baixo/fora/trás
  const hold = new THREE.Vector3(...(opts.hold || [.24, 1.37, .3]));
  const holding = pose === "segura";
  if (holding) {
    const S = AR.sh.position, d = hold.clone().sub(S), dist = Math.min(d.length(), UP + FO - .005), n = d.clone().normalize();
    const along = (UP * UP - FO * FO + dist * dist) / (2 * dist), hgt = Math.sqrt(Math.max(0, UP * UP - along * along));
    const pole = new THREE.Vector3(.45, -1, -.35); pole.addScaledVector(n, -pole.dot(n)).normalize();
    const E = S.clone().addScaledVector(n, along).addScaledVector(pole, hgt);
    const down = new THREE.Vector3(0, -1, 0);
    AR.sh.rotation.set(0, 0, 0); AR.sh.quaternion.setFromUnitVectors(down, E.clone().sub(S).normalize());
    const H = S.clone().addScaledVector(n, dist);
    const local = H.sub(E).normalize().applyQuaternion(AR.sh.quaternion.clone().invert());
    AR.el.rotation.set(0, 0, 0); AR.el.quaternion.setFromUnitVectors(down, local);
  }
  g.userData.pose = pose;
  g.userData.parts = { legL: L.hip, legR: R.hip, kneeL: L.knee, kneeR: R.knee, armL: AL.sh, armR: AR.sh, elbowL: AL.el, elbowR: AR.el, head, body, root };
  // caminhada: phase em radianos (2*PI = um passo de cada perna). amp 0..1.
  const restZ = [AL.sh.rotation.z, AR.sh.rotation.z];
  g.userData.walk = (phase, amp = 1) => {
    const s = Math.sin(phase), A = (robe ? .32 : .48) * amp;
    if (robe) { L.knee.position.z = -.11 * amp * s; R.knee.position.z = .11 * amp * s; } // no manto só os sapatos deslizam na barra
    else { L.hip.rotation.x = A * s; R.hip.rotation.x = -A * s; L.knee.rotation.x = amp * (.08 + .55 * Math.max(0, Math.sin(phase - 1.2))); R.knee.rotation.x = amp * (.08 + .55 * Math.max(0, Math.sin(phase + Math.PI - 1.2)));
      const lift = (h, k) => .9 - .44 * Math.cos(h) - .46 * Math.cos(h + k) - Math.max(.165 * Math.sin(h + k), -.075 * Math.sin(h + k)); // sola: ponta ou calcanhar
      root.position.y = -Math.min(lift(L.hip.rotation.x, L.knee.rotation.x), lift(R.hip.rotation.x, R.knee.rotation.x)); }
    AL.sh.rotation.x = -.75 * A * s; AL.sh.rotation.z = restZ[0]; AL.el.rotation.x = -.22 - .25 * amp * Math.max(0, s);
    if (!holding) { AR.sh.rotation.x = .75 * A * s; AR.sh.rotation.z = restZ[1]; AR.el.rotation.x = -.22 - .25 * amp * Math.max(0, -s); }
  };
  if (pose === "anda") g.userData.walk(1.1);
  // mão direita em coordenadas locais da pessoa (sem a escala): exata em "segura", calculada nas outras poses
  if (holding) g.userData.hand = hold;
  else { g.updateMatrixWorld(true); g.userData.hand = AR.el.localToWorld(new THREE.Vector3(0, -FO, 0)); }
  if (scale !== 1) g.scale.setScalar(scale);
  return g;
}

// ---------- montagem ----------
export async function boot() {
  const canvas = document.getElementById("c");
  canvas.width = W; canvas.height = H;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // o color grade final faz tonemap + sRGB
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, W / H, .05, 600);
  const sun = new THREE.DirectionalLight(0xfff1dc, 3.0);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: .5, far: 120 });
  scene.add(sun, sun.target);
  const ambient = new THREE.HemisphereLight(0xbfd8ff, 0x8a6a40, .35); scene.add(ambient);
  scene.background = new THREE.Color("#8fb6e0");

  const ctx = {
    THREE, renderer, scene, camera, sun, ambient, W, H,
    shot: null, shotName: "", t: 0, time: 0, frame: 0,
    rng, makeUmbrella, makePerson,
    world: {
      envGroups: { deserto: new THREE.Group(), londres: new THREE.Group() }, // tudo de cada ambiente vai no grupo dele
      groundHeight: (x, z) => 0,          // procedural pode substituir
      layout: { street: { halfWidth: 4, sidewalk: 1.6 }, buildings: [], lamps: [], palms: [] }, // procedural preenche
      ground: {},                          // meshes do chão por ambiente (procedural cria; normal maps/reflexo usam)
      hero: null, heroPerson: null, people: [],
      onShot: [],                          // callbacks (ctx) chamados ao trocar de tomada
      onHero: [],                          // callbacks (ctx) chamados quando o guarda-chuva herói é recriado
      heroPersons: {},                     // pessoa herói por ambiente
    },
    motionBlur: { subframes: 1, shutter: .5 }, // 07 ajusta
    post: [],                                   // passes de tela cheia (08 e outros): {order, fragmentShader, uniforms}
    addPost(p) { ctx.post.push(p); ctx.post.sort((a, b) => a.order - b.order); },
    stats: {},                                  // módulos podem registrar números (ex.: objetos culled)
    loaded: [],
  };
  scene.add(ctx.world.envGroups.deserto, ctx.world.envGroups.londres);
  window.ctx = ctx;

  // chão provisório (procedural substitui)
  for (const env of ["deserto", "londres"]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: env === "deserto" ? "#d9b77a" : "#3a3c42", roughness: .9 }));
    m.rotation.x = -Math.PI / 2; m.receiveShadow = true; m.name = "ground_" + env;
    ctx.world.ground[env] = m; ctx.world.envGroups[env].add(m);
  }

  // herói: guarda-chuva + pessoa
  ctx.world.heroPersons.deserto = makePerson({ coat: "#e9dcc0", robe: true, hat: false, skin: "#a8774f", pose: "parado" });
  ctx.world.heroPersons.londres = makePerson({ coat: "#23232b", hat: true });
  for (const p of Object.values(ctx.world.heroPersons)) { p.visible = false; scene.add(p); }
  ctx.world.heroPerson = ctx.world.heroPersons.deserto;

  // tema do vídeo: tomadas próprias + objetos (pode usar qualquer ambiente)
  let temaMod = null;
  if (TEMA) {
    try {
      temaMod = (await import(`./temas/${TEMA}.js?v=${Date.now()}`)).default;
      for (const [k, v] of Object.entries(temaMod.shots || {})) { if (!v.hero) v.hero = { none: true, walk: 0, style: "nenhum", color: "#000" }; if (!v.rain) v.rain = () => 0; if (v.night == null) v.night = 0; if (v.sunElev == null) v.sunElev = 45; SHOTS[k] = v; }
    } catch (e) { ctx.stats.erro_tema = String(e.message || e); console.warn("tema", TEMA, e.message); }
  }
  ctx.tema = temaMod;
  for (const id of MODULES) {
    const num = id.slice(0, 2);
    if (ONLY && !ONLY.includes(num)) continue;
    if (SKIP.includes(num)) continue;
    try {
      const mod = (await import(`./techniques/${id}.js?v=${Date.now()}`)).default;
      if (mod && mod.setup) await mod.setup(ctx);
      ctx.loaded.push(mod);
    } catch (e) { console.warn("módulo", id, "não carregou:", e.message); ctx.stats["erro_" + id] = String(e.message || e); }
  }

  if (temaMod && temaMod.setup) { try { await temaMod.setup(ctx); } catch (e) { ctx.stats.erro_tema_setup = String(e.stack || e); } }

  // pipeline: cena -> HDR (float) -> acumula subquadros (motion blur) -> passes -> tela
  const rtOpt = { type: THREE.HalfFloatType, depthBuffer: true, samples: 4 };
  const rtScene = new THREE.WebGLRenderTarget(W, H, rtOpt);
  const rtAcc = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false });
  const rtA = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false });
  const rtB = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false });
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quadGeo = new THREE.PlaneGeometry(2, 2);
  const vtx = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
  const accMat = new THREE.ShaderMaterial({ vertexShader: vtx, uniforms: { tInput: { value: null }, weight: { value: 1 } },
    fragmentShader: `uniform sampler2D tInput; uniform float weight; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(tInput, vUv).rgb * weight, weight); }`,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, depthTest: false, depthWrite: false, transparent: true });
  const copyMat = new THREE.ShaderMaterial({ vertexShader: vtx, uniforms: { tInput: { value: null } },
    fragmentShader: `uniform sampler2D tInput; varying vec2 vUv;
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      void main(){ vec3 c = aces(texture2D(tInput, vUv).rgb); gl_FragColor = vec4(pow(c, vec3(1./2.2)), 1.); }` });
  const quad = new THREE.Mesh(quadGeo, accMat); const qScene = new THREE.Scene(); qScene.add(quad);
  const postMats = new Map();

  function setShot(name) {
    if (ctx.shotName === name) return;
    ctx.shotName = name; ctx.shot = SHOTS[name];
    for (const [env, grp] of Object.entries(ctx.world.envGroups)) grp.visible = env === ctx.shot.env;
    for (const [env, p] of Object.entries(ctx.world.heroPersons)) p.visible = env === ctx.shot.env && !ctx.shot.hero.none;
    ctx.world.heroPerson = ctx.world.heroPersons[ctx.shot.env] || ctx.world.heroPersons.londres;
    for (const cb of ctx.world.onShot) cb(ctx);
  }

  function placeHero() {
    const s = ctx.shot, hp = ctx.world.heroPerson;
    if (s.hero.none) { if (ctx.world.hero) ctx.world.hero.visible = false; return; }
    if (ctx.world.hero) ctx.world.hero.visible = true;
    const z = s.hero.walk ? ctx.t * 3 : 0;
    hp.position.set(0, ctx.world.groundHeight(0, z), z);
    hp.rotation.y = 0; // olhando para +z

    if (!ctx.world.hero || ctx.world.hero.userData.style !== s.hero.style || ctx.world.hero.userData.color !== s.hero.color) {
      if (ctx.world.hero) scene.remove(ctx.world.hero);
      ctx.world.hero = makeUmbrella({ color: s.hero.color, style: s.hero.style });
      ctx.world.hero.userData.color = s.hero.color;
      scene.add(ctx.world.hero);
      for (const cb of ctx.world.onHero || []) cb(ctx);
    }
    const u = ctx.world.hero;
    if (s.hero.style === "parasol") u.position.set(hp.position.x - .55, hp.position.y + 2.75, hp.position.z - .2); // carregado por servo atrás
    else u.position.set(hp.position.x + .18, hp.position.y + 2.15, hp.position.z + .2);
    u.rotation.set(s.hero.walk ? .1 + .03 * Math.sin(ctx.time * 6) : 0, 0, s.hero.walk ? .05 : 0);
  }

  function updateSun() {
    const s = ctx.shot, el = THREE.MathUtils.degToRad(s.sunElev ?? 45), az = THREE.MathUtils.degToRad(s.sunAz ?? (s.env === "deserto" ? 35 : 250));
    const d = new THREE.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
    ctx.sunDir = d.clone();
    const c = !s.hero.none ? ctx.world.heroPerson.position : new THREE.Vector3(...(s.focus || [0, 0, 0]));
    sun.position.copy(c).addScaledVector(d, 60); sun.target.position.copy(c);
    const rain = s.rain ? s.rain(ctx.t) : 0;
    sun.intensity = (s.sunIntensity ?? (s.env === "deserto" ? 3.2 : 1.2)) * (1 - .8 * rain) * (1 - (s.night || 0) * .9);
    ctx.rain = rain;
  }

  // renderiza um quadro: name = tomada, t = 0..1 dentro da tomada, dur = duração da tomada em s
  window.renderFrame = async (name, t, dur = 4, frame = 0) => {
    setShot(name);
    const N = Math.max(1, ctx.motionBlur.subframes | 0), sh = ctx.motionBlur.shutter / 30; // obturador em segundos (30 fps)
    renderer.setRenderTarget(rtAcc); renderer.setClearColor(0x000000, 0); renderer.clear();
    for (let i = 0; i < N; i++) {
      const dt = N > 1 ? (i / (N - 1) - .5) * sh : 0;
      ctx.time = t * dur + dt; ctx.t = Math.min(1, Math.max(0, ctx.time / dur)); ctx.frame = frame; ctx.sub = i; ctx.dur = dur;
      placeHero(); updateSun();
      const c = ctx.shot.cam(ctx.t); camera.position.set(...c.pos); camera.fov = c.fov; camera.updateProjectionMatrix(); camera.lookAt(...c.look);
      if (ctx.tema && ctx.tema.update) ctx.tema.update(ctx);
      for (const m of ctx.loaded) if (m.update) m.update(ctx);
      renderer.setRenderTarget(rtScene); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, camera);
      quad.material = accMat; accMat.uniforms.tInput.value = rtScene.texture; accMat.uniforms.weight.value = 1 / N;
      renderer.setRenderTarget(rtAcc); renderer.autoClear = false; renderer.render(qScene, quadCam); renderer.autoClear = true;
    }
    let src = rtAcc, dst = rtA;
    for (const p of ctx.post) {
      if (!postMats.has(p)) postMats.set(p, new THREE.ShaderMaterial({ vertexShader: vtx, fragmentShader: p.fragmentShader,
        uniforms: Object.assign({ tInput: { value: null }, resolution: { value: new THREE.Vector2(W, H) }, time: { value: 0 } }, p.uniforms || {}), depthTest: false, depthWrite: false }));
      const m = postMats.get(p); m.uniforms.tInput.value = src.texture; m.uniforms.time.value = ctx.time;
      if (p.beforeRender) p.beforeRender(ctx, m);
      quad.material = m; renderer.setRenderTarget(p.final ? null : dst); renderer.render(qScene, quadCam);
      if (p.final) return true;
      src = dst; dst = dst === rtA ? rtB : rtA;
    }
    quad.material = copyMat; copyMat.uniforms.tInput.value = src.texture; renderer.setRenderTarget(null); renderer.render(qScene, quadCam);
    return true;
  };
  window.grab = (q = .9) => canvas.toDataURL("image/jpeg", q);
  window.ready = true;
}

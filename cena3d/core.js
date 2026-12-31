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

export const MODULES = [
  "12_procedural_generation", "02_hdri_sky", "01_normal_maps", "04_subsurface_scattering",
  "05_practical_lights", "06_planar_reflection", "03_instance_scattering", "10_level_of_detail",
  "09_frustum_culling", "07_motion_blur", "08_color_grade",
];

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

// pessoa estilizada (sem rosto, sem marca): corpo, cabeça, chapéu opcional. Altura ~1.75
export function makePerson(opts = {}) {
  const { coat = "#2b2b33", skin = "#c8946c", hat = true, robe = false } = opts;
  const g = new THREE.Group();
  const cm = new THREE.MeshStandardMaterial({ color: coat, roughness: .85 });
  const body = new THREE.Mesh(robe ? new THREE.ConeGeometry(.34, 1.4, 12) : new THREE.CapsuleGeometry(.2, .75, 4, 10), cm);
  body.position.y = robe ? .7 : .85; body.castShadow = true; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.13, 16, 12), new THREE.MeshStandardMaterial({ color: skin, roughness: .55 }));
  head.position.y = 1.55; head.castShadow = true; head.name = "head"; g.add(head);
  if (hat) {
    const hm = new THREE.MeshStandardMaterial({ color: "#151518", roughness: .6 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, .02, 16), hm); brim.position.y = 1.66; g.add(brim);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(.13, .14, .22, 16), hm); top.position.y = 1.78; g.add(top);
  }
  const arm = new THREE.Mesh(new THREE.CapsuleGeometry(.05, .45, 3, 6), cm); arm.position.set(.22, 1.2, .1); arm.rotation.x = -1.0; g.add(arm);
  g.userData.hand = new THREE.Vector3(.24, 1.38, .32);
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
  ctx.world.heroPersons.deserto = makePerson({ coat: "#e9dcc0", robe: true, hat: false, skin: "#a8774f" });
  ctx.world.heroPersons.londres = makePerson({ coat: "#23232b", hat: true });
  for (const p of Object.values(ctx.world.heroPersons)) { p.visible = false; scene.add(p); }
  ctx.world.heroPerson = ctx.world.heroPersons.deserto;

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
    for (const [env, p] of Object.entries(ctx.world.heroPersons)) p.visible = env === ctx.shot.env;
    ctx.world.heroPerson = ctx.world.heroPersons[ctx.shot.env];
    for (const cb of ctx.world.onShot) cb(ctx);
  }

  function placeHero() {
    const s = ctx.shot, hp = ctx.world.heroPerson;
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
    const s = ctx.shot, el = THREE.MathUtils.degToRad(s.sunElev), az = THREE.MathUtils.degToRad(s.env === "deserto" ? 35 : 250);
    const d = new THREE.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
    ctx.sunDir = d.clone();
    const c = ctx.world.heroPerson.position;
    sun.position.copy(c).addScaledVector(d, 60); sun.target.position.copy(c);
    const rain = s.rain(ctx.t);
    sun.intensity = (s.env === "deserto" ? 3.2 : 1.2) * (1 - .8 * rain) * (1 - s.night * .9);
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

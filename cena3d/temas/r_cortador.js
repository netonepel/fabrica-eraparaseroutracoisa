// Tema do #96: cortador de grama (Edwin Budding, 1830: copiou o cilindro de lâminas que aparava a felpa do pano
// de lã; dizem que testava de noite). Modelos genéricos em _lib.js. f03 = interro 2D, f11 = cta 2D.
import * as THREE from "three";
import { cam, MESA } from "../techniques/13_palcos.js";
import * as L from "./_lib.js";

const { lerp, ease, clamp01, V } = L;
const shots = {
  f01: { env: "estudio", estudioCor: "verde", estudioPedestal: false,
    cam: cam.orbita({ alvo: [-.2, .55, 0], raio: 3.0, altura: .5, de: .75, ate: .35, fov: 34, zoom: .08 }) },
  f02: { env: "londres", sunElev: 20, night: 1, rain: () => 0, sunIntensity: 1, focus: [-4.6, 0, 6],
    cam: t => { const z = 5 + 1.6 * t; return { pos: [-2.2 + .2 * t, 1.6, z + 3.2], look: [-4.6, .95, z + .2], fov: 42 }; } },
  f04: { env: "estudio", estudioCor: "laranja", estudioPedestal: false,
    cam: cam.orbita({ alvo: [0, 1.25, 0], raio: 4.6, altura: .2, de: -.5, ate: -.15, fov: 36 }) },
  f05: { env: "estudio", estudioCor: "amarelo", estudioPedestal: false,
    cam: cam.grua({ alvo: [0, 1.0, -.3], dist: 6.2, de: .9, ate: 2.2, fov: 38, ang: .35 }) },
  f06: { env: "fabrica", esteira: .4,
    cam: cam.orbita({ alvo: [.2, MESA.fabrica + .35, 0], raio: 2.6, altura: .45, de: -.7, ate: -.3, fov: 38 }) },
  f07: { env: "fabrica", esteira: 0,
    cam: cam.orbita({ alvo: [0, MESA.fabrica + .25, 0], raio: 2.3, altura: .8, de: .65, ate: .3, fov: 34, zoom: .1 }) },
  f08: { env: "estudio", estudioCor: "teal", estudioPedestal: false,
    cam: cam.orbita({ alvo: [-.1, .4, 0], raio: 2.2, altura: .3, de: .6, ate: .25, fov: 32, zoom: .12 }) },
  f09: { env: "farmacia_antiga",
    cam: cam.aproxima({ alvo: [0, MESA.farmacia_antiga + .08, 0], de: [.15, 1.65, .85], ate: [.05, 1.5, .55], fov: 34 }) },
  f10: { env: "estudio", estudioCor: "preto", estudioPedestal: false, praticas: .5, look: { exposure: -.2 },
    cam: t => { const x = homemX(t) + .6; return { pos: [x + 1.6 - .6 * t, 1.35, 3.9], look: [x, .85, 0], fov: 38 }; } },
};

const POR = {}; let S = null;
function homemX(t) { return -1.4 + 1.2 * t; } // f10: pessoa empurrando em +x
function cilindroLaminas(raio = .09, comp = 1.0) { // cilindro de lâminas em espiral (o da máquina de pano)
  const m = L.mats(), g = new THREE.Group();
  const eixo = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, comp + .16, 12), m.aco); eixo.rotation.x = Math.PI / 2; g.add(eixo);
  for (let b = 0; b < 6; b++) { const pts = []; for (let i = 0; i <= 30; i++) { const u = i / 30, a = b * Math.PI / 3 + u * 2.2; pts.push(V(Math.cos(a) * raio, Math.sin(a) * raio, lerp(-comp / 2, comp / 2, u))); }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 50, .011, 6), m.cromo)); }
  const nucleo = new THREE.Mesh(new THREE.CylinderGeometry(raio * .55, raio * .55, comp, 20), m.ferro); nucleo.rotation.x = Math.PI / 2; g.add(nucleo);
  for (let i = 0; i < 5; i++) { const d = new THREE.Mesh(new THREE.CylinderGeometry(raio, raio, .006, 20), m.ferro); d.rotation.x = Math.PI / 2; d.position.z = lerp(-comp / 2, comp / 2, (i + .5) / 5); g.add(d); }
  for (const s of [-1, 1]) { const d = new THREE.Mesh(new THREE.CylinderGeometry(raio + .005, raio + .005, .012, 24), m.ferro); d.rotation.x = Math.PI / 2; d.position.z = s * comp / 2; g.add(d); }
  return L.sombras(g);
}

export default {
  shots,
  setup(ctx) {
    const R = ctx.rng(1830), G = ctx.world.envGroups, P = ctx.palcos;
    const grupo = n => { const g = new THREE.Group(); g.visible = false; G[shots[n].env].add(g); POR[n] = g; return g; };
    const pessoa = (o) => { const p = ctx.makePerson(o); p.traverse(x => { if (x.isMesh) x.castShadow = true; }); return p; };
    const empurra = (g, coat) => { // pessoa empurrando cortador (anda em +z)
      const p = pessoa({ coat, hat: true, skin: "#d2a07a", pose: "segura", hold: [.12, 1.05, .4] });
      const co = L.makeCortador({ antigo: true }); co.rotation.y = -Math.PI / 2; co.position.set(0, 0, 1.23); p.add(co); p.userData.co = co; L.dyn(p); g.add(p); return p; };
    const ceifeiro = (g, coat) => { const p = pessoa({ coat, hat: true, skin: "#c8946c", pose: "segura", hold: [.22, .95, .32] });
      const f = L.makeFoice(); const h = p.userData.hand; f.position.set(h.x, h.y - .95, h.z + .12); f.rotation.set(-.15, -Math.PI / 2, 0); p.add(f); L.dyn(p); g.add(p); return p; };
    S = {};
    { const g = grupo("f01"); const gr = L.makeGrama(R, { w: 2.6, d: 1.4, n: 9000 }); g.add(gr); const co = L.dyn(L.makeCortador({ antigo: true })); g.add(co); const ap = L.makeAparas(R); g.add(ap); S.f01 = { gr, co, ap, x0: -.35, v: .55 }; }
    { const g = grupo("f02"); const gh = (x, z) => (ctx.world.groundHeightEnv ? ctx.world.groundHeightEnv("londres", x, z) : 0);
      const gr = L.makeGrama(R, { w: 1.4, d: 4, n: 7000, terra: false }); gr.position.set(-4.6, gh(-4.6, 6.5) + .005, 6.5); g.add(gr);
      const p = empurra(g, "#2b2b33"); S.f02 = { p, gr, gh };
      const luz = new THREE.PointLight("#ffc880", 6, 6, 2); luz.position.set(-3.8, 2.6, 7); g.add(luz); }
    { const g = grupo("f04"); const gr = L.makeGrama(R, { w: 3, d: 1.8, n: 9000, alt: .12 }); g.add(gr); const p = ceifeiro(g, "#6b4a2f"); S.f04 = p; }
    { const g = grupo("f05"); const gr = L.makeGrama(R, { w: 5, d: 2.6, n: 14000, alt: .12 }); g.add(gr);
      S.f05 = ["#6b4a2f", "#3e5b3a", "#5a4a6a"].map((c, i) => { const p = ceifeiro(g, c); p.position.set(-.85 + i * .85, 0, -.5 + i * .45); return p; }); }
    { const g = grupo("f06"), e = P.fabrica.esteira; S.f06 = { e, rolos: [] };
      for (let i = 0; i < 8; i++) { const r = L.makeRoloTecido(["#7a4bb0", "#b04b6a", "#4b7ab0", "#c9a050"][i % 4], .5, .07); r.rotation.y = 0; L.dyn(r); r.userData.u = i / 8; g.add(r); S.f06.rolos.push(r); } }
    { const g = grupo("f07"), y = P.fabrica.mesaY; const tm = L.matTecido("#7a4bb0");
      const pano = new THREE.Mesh(new THREE.PlaneGeometry(1.2, .6, 1, 1), tm); pano.rotation.x = -Math.PI / 2; pano.position.y = y + .012; pano.receiveShadow = true; g.add(pano); S.f07p = tm;
      const cil = L.dyn(cilindroLaminas(.07, .5)); cil.rotation.y = Math.PI / 2; cil.position.set(0, y + .1, 0); g.add(cil); S.f07 = cil;
      const sup = L.mat("#3a3c40", .5, .7); for (const s of [-1, 1]) { const b = new THREE.Mesh(L.rbox(.06, .2, .12, .01), sup); b.position.set(s * .3, y + .1, 0); g.add(b); }
      const fi = new THREE.InstancedMesh(new THREE.BoxGeometry(.006, .002, .002), L.mat("#a98ad0", .9), 60); fi.frustumCulled = false; L.dyn(fi); g.add(fi); S.f07f = fi; S.y07 = y; }
    { const g = grupo("f08"); const gr = L.makeGrama(R, { w: 2, d: 1.2, n: 8000 }); g.add(gr); const co = L.dyn(L.makeCortador({ antigo: true })); g.add(co); const ap = L.makeAparas(R, 100); g.add(ap); S.f08 = { gr, co, ap, x0: -.3, v: .45 }; }
    { const g = grupo("f09"), y = P.farmacia_antiga.mesaY; const pa = L.makePatente(); pa.position.set(0, y, 0); pa.rotation.y = .15; g.add(pa);
      const pena = new THREE.Mesh(new THREE.ConeGeometry(.012, .22, 8), L.mat("#efe8da", .8)); pena.rotation.set(0, 0, -1.3); pena.position.set(.16, y + .03, .08); g.add(pena);
      const ti = new THREE.Mesh(new THREE.CylinderGeometry(.02, .022, .04, 16), L.mat("#1a1a22", .2, .3)); ti.position.set(.18, y + .02, -.08); g.add(ti);
      const mini = L.makeCortador({ antigo: true }); mini.scale.setScalar(.25); mini.position.set(-.18, y, -.05); mini.rotation.y = .7; g.add(mini); }
    { const g = grupo("f10"); const gr = L.makeGrama(R, { w: 3.6, d: 1.6, n: 11000 }); g.add(gr); const p = empurra(g, "#2b2b33"); p.rotation.y = Math.PI / 2; S.f10 = { p, gr };
      const lamp = new THREE.PointLight("#ffbf70", 5, 5, 2); lamp.position.set(1.0, 1.6, .8); g.add(lamp);
      const lan = new THREE.Mesh(new THREE.SphereGeometry(.05, 12, 8), new THREE.MeshStandardMaterial({ color: "#ffd090", emissive: "#ffb060", emissiveIntensity: 6 })); lan.position.copy(lamp.position); g.add(lan); }

    ctx.world.onShot.push(c => { for (const [n, g] of Object.entries(POR)) g.visible = n === c.shotName;
      const fab = c.palcos?.fabrica; if (fab) fab.props.caixas.visible = c.shotName !== "f06" && c.shotName !== "f07"; });
  },
  update(ctx) {
    if (!S) return; const t = ctx.t, time = ctx.time, n = ctx.shotName;
    const rola = (o) => { const x = o.x0 + o.v * t; o.co.position.set(x, 0, 0); o.co.userData.anda(x); o.gr.userData.atualiza((bx, bz) => bx < x - .05 && Math.abs(bz) < .22, time); o.ap.userData.atualiza(V(x - .02, .09, 0), time); };
    if (n === "f01") rola(S.f01);
    if (n === "f08") rola(S.f08);
    if (n === "f02") { const o = S.f02, z = 4.3 + .45 * time; const x = -4.6; o.p.position.set(x, o.gh(x, z), z); o.p.userData.walk?.(time * 5, .8); o.p.userData.co.userData.anda(time * .45);
      o.gr.userData.atualiza((bx, bz) => (bz + 6.5) < z + 1.15 && Math.abs(bx) < .22, time); }
    if (n === "f10") { const o = S.f10, x = homemX(t); o.p.position.set(x, 0, 0); o.p.userData.walk?.(time * 5, .8); o.p.userData.co.userData.anda(time * .5);
      o.gr.userData.atualiza((bx, bz) => bx < x + 1.15 && Math.abs(bz) < .22, time); }
    const foiceia = (p, ph) => { p.rotation.y = .6 * Math.sin(time * 2.6 + ph); p.userData.walk?.(0, 0); };
    if (n === "f04") foiceia(S.f04, 0);
    if (n === "f05") S.f05.forEach((p, i) => foiceia(p, i * .8));
    if (n === "f06") { const e = S.f06.e, Lc = 5, d = (ctx.shot.esteira ?? e.velocidade) * time; S.f06.rolos.forEach(r => { const u = ((r.userData.u * Lc + d) % Lc + Lc) % Lc; r.position.set(-2.5 + u, e.y, 0); }); }
    if (n === "f07") { S.f07.rotation.x = time * 8; S.f07p.map.offset.set(0, -time * .15);
      const M4 = new THREE.Matrix4(); for (let i = 0; i < 60; i++) { const k = (time * 1.5 + i / 60) % 1, z = ((i * 37) % 50) / 100 - .25; M4.makeRotationFromEuler(new THREE.Euler(i, time * 6 + i, 0)); M4.setPosition(-.08 - .4 * k, S.y07 + .03 + .25 * k - .35 * k * k, z); S.f07f.setMatrixAt(i, M4); } S.f07f.instanceMatrix.needsUpdate = true; }
  },
};

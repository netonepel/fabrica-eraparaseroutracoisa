// Tema do #95: liquidificador (1936-37, máquina de bar; depois um modelo fechado de aço foi pro laboratório e
// ajudou a preparar material da vacina da pólio). Modelos genéricos em _lib.js. f03 = interro 2D, f12 = cta 2D.
import * as THREE from "three";
import { cam, MESA } from "../techniques/13_palcos.js";
import * as L from "./_lib.js";

const { lerp, ease, clamp01, V } = L;
const shots = {
  f01: { env: "estudio", estudioCor: "teal",
    cam: cam.orbita({ alvo: [0, MESA.estudio + .32, 0], raio: 1.55, altura: .22, de: -.5, ate: .05, fov: 32, zoom: .1 }) },
  f02: { env: "laboratorio",
    cam: cam.aproxima({ alvo: [0, MESA.laboratorio + .26, 0], de: [.45, 1.55, 1.9], ate: [.2, 1.45, 1.45], fov: 34 }) },
  f04: { env: "oficina", praticas: 1.2,
    cam: cam.orbita({ alvo: [0, MESA.oficina + .28, 0], raio: 1.25, altura: .25, de: .5, ate: -.1, fov: 34 }) },
  f05: { env: "estudio", estudioCor: "roxo", estudioPedestal: false, praticas: 1.3,
    cam: cam.orbita({ alvo: [0, 1.3, 0], raio: 5.0, altura: .15, de: -.3, ate: .15, fov: 36 }) },
  f06: { env: "oficina", praticas: 1.1,
    cam: cam.orbita({ alvo: [0, MESA.oficina + .28, 0], raio: 1.3, altura: .3, de: -.45, ate: .05, fov: 34 }) },
  f07: { env: "cozinha",
    cam: cam.travelling({ de: [-.5, 1.55, 2.1], ate: [.4, 1.5, 1.9], olharDe: [-.25, MESA.cozinha + .28, 0], olharAte: [.25, MESA.cozinha + .28, 0], fov: 36 }) },
  f08: { env: "cozinha", praticas: 1.2,
    cam: cam.orbita({ alvo: [0, MESA.cozinha + .3, 0], raio: 1.25, altura: .12, de: .35, ate: -.15, fov: 34, zoom: .12 }) },
  f09: { env: "laboratorio",
    cam: cam.orbita({ alvo: [0, MESA.laboratorio + .32, 0], raio: 1.6, altura: .45, de: .9, ate: .4, fov: 34 }) },
  f10: { env: "laboratorio",
    cam: cam.orbita({ alvo: [0, MESA.laboratorio + .5, 0], raio: 2.3, altura: .12, de: -.35, ate: .05, fov: 36 }) },
  f11: { env: "estudio", estudioCor: "verde", estudioPedestal: false,
    cam: cam.orbita({ alvo: [-.1, .5, 0], raio: 3.3, altura: .6, de: .9, ate: .5, fov: 34 }) },
};

const POR = {}; let S = null;
export default {
  shots,
  setup(ctx) {
    const R = ctx.rng(1937), G = ctx.world.envGroups, P = ctx.palcos;
    const grupo = n => { const g = new THREE.Group(); g.visible = false; G[shots[n].env].add(g); POR[n] = g; return g; };
    const pessoa = (o) => { const p = ctx.makePerson(o); p.traverse(x => { if (x.isMesh) x.castShadow = true; }); return p; };
    S = {};
    { const g = grupo("f01"), y = P.estudio.mesaY; const lq = L.dyn(L.makeLiquidificador(R)); lq.position.y = y; g.add(lq); S.f01 = lq;
      const t1 = L.makeTaca(); t1.position.set(.17, y, .08); g.add(t1); const t2 = L.makeTaca("#f2b233"); t2.position.set(-.16, y, .1); g.add(t2); }
    const lab = (g, y) => { const lq = L.makeLiquidificador(R, { aco: true }); lq.position.y = y; g.add(lq);
      const fr = L.makeFrascos(6); fr.position.set(.19, y, .06); g.add(fr); const sr = L.makeSeringa(); sr.position.set(-.16, y + .013, .14); sr.rotation.y = .5; g.add(sr); return lq; };
    lab(grupo("f02"), P.laboratorio.mesaY);
    { const g = grupo("f04"), y = P.oficina.mesaY; const lq = L.makeLiquidificador(R); lq.position.set(0, y, 0); g.add(lq);
      L.dyn(lq.userData.copo); S.f04 = lq;
      const ch = new THREE.Mesh(new THREE.CylinderGeometry(.004, .004, .2, 8), L.mat("#888", .4, 1)); ch.rotation.z = Math.PI / 2; ch.position.set(.2, y + .004, .12); g.add(ch);
      const mot = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, .07, 16), L.mat("#b87333", .35, 1)); mot.rotation.z = Math.PI / 2; mot.position.set(-.2, y + .035, .1); g.add(mot); }
    { const g = grupo("f05"); const mi = L.makeMicrofone(); mi.position.set(0, 0, .6); g.add(mi);
      for (let i = 0; i < 3; i++) { const e = L.makeEstante(); e.position.set(-1 + i, 0, -.6 + (i === 1 ? -.2 : 0)); g.add(e); }
      const p = L.dyn(pessoa({ coat: "#1b1b26", hat: false, hair: "#2a1d15", skin: "#d2a07a", pose: "parado" })); p.position.set(.15, 0, .2); g.add(p); S.f05 = p; }
    { const g = grupo("f06"), y = P.oficina.mesaY; const lq = L.dyn(L.makeLiquidificador(R)); lq.position.y = y; g.add(lq); S.f06 = lq;
      const mc = L.makeMacos(R, 9); mc.position.set(.2, y, .08); mc.rotation.y = -.4; g.add(mc);
      const sp = new THREE.InstancedMesh(new THREE.SphereGeometry(.003, 6, 4), new THREE.MeshStandardMaterial({ color: "#ffd080", emissive: "#ffb040", emissiveIntensity: 8 }), 24);
      sp.frustumCulled = false; L.dyn(sp); g.add(sp); S.f06s = sp; S.y06 = y;
      const fu = new THREE.Mesh(new THREE.SphereGeometry(.05, 14, 10), new THREE.MeshStandardMaterial({ color: "#9a9a9a", transparent: true, opacity: .25, depthWrite: false, roughness: 1 })); L.dyn(fu); g.add(fu); S.f06f = fu; }
    { const g = grupo("f07"), y = P.cozinha.mesaY; S.f07 = ["#d9dde3", "#c8262b", "#2f7a8a"].map((c, i) => { const lq = L.dyn(L.makeLiquidificador(R, { baseCor: i ? c : null })); lq.position.set(-.3 + i * .3, y, 0); g.add(lq); return lq; }); }
    { const g = grupo("f08"), y = P.cozinha.mesaY; const lq = L.dyn(L.makeLiquidificador(R)); lq.position.y = y; g.add(lq); S.f08 = lq;
      const t1 = L.makeTaca(); t1.position.set(.16, y, .1); g.add(t1);
      for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(L.rbox(.025, .025, .025, .004), L.mats().gelo); c.position.set(-.14 + (i % 3) * .03, y + .0125, .12 + Math.floor(i / 3) * .03); c.rotation.y = i; g.add(c); } }
    lab(grupo("f09"), P.laboratorio.mesaY);
    { const g = grupo("f10"), y = P.laboratorio.mesaY; lab(g, y);
      const p = pessoa({ coat: "#eeeeea", hat: false, hair: "#3a2a1a", skin: "#d8a880", pose: "parado" }); p.position.set(-.1, 0, -.55); g.add(p); }
    { const g = grupo("f11"); const gr = L.makeGrama(R, { w: 2.2, d: 1.2, n: 7000 }); g.add(gr); S.f11g = gr;
      const co = L.dyn(L.makeCortador()); co.rotation.y = 0; g.add(co); S.f11 = co; const ap = L.makeAparas(R); g.add(ap); S.f11a = ap; }

    ctx.world.onShot.push(c => { for (const [n, g] of Object.entries(POR)) g.visible = n === c.shotName; });
  },
  update(ctx) {
    if (!S) return; const t = ctx.t, time = ctx.time, n = ctx.shotName;
    if (n === "f01") S.f01.userData.gira(time, 1, 1);
    if (n === "f04") { const k = ease(clamp01((t - .1) / .6)); const c = S.f04.userData.copo; c.position.set(-.18 * (1 - k), .14 + .25 * (1 - k), .05 * (1 - k)); c.rotation.z = .6 * (1 - k); S.f04.userData.gira(0, 0); }
    if (n === "f05") { const p = S.f05.userData.parts; if (p) { p.armR.rotation.x = -1.6 + .35 * Math.sin(time * 5); p.armL.rotation.x = -1.2 + .3 * Math.sin(time * 5 + 1.5); } S.f05.rotation.y = Math.PI * .72 + .2 * Math.sin(time * 1.2); }
    if (n === "f06") { // engasga: liga e desliga, faíscas e fumacinha
      const on = Math.sin(time * 7) > .3 ? 1 : 0; S.f06.userData.gira(time, on * .6, 1); S.f06.position.x = .002 * on * Math.sin(time * 90);
      const M4 = new THREE.Matrix4(); for (let i = 0; i < 24; i++) { const k = (time * 2.5 + i / 24) % 1, a = i * 2.4; const vis = on && (i % 3 !== Math.floor(time * 4) % 3);
        M4.makeTranslation(Math.cos(a) * .09 * k + .06, vis ? S.y06 + .07 + .15 * k - .3 * k * k : -5, Math.sin(a) * .09 * k + .06); S.f06s.setMatrixAt(i, M4); } S.f06s.instanceMatrix.needsUpdate = true;
      const f = (time * .5) % 1; S.f06f.position.set(.02, S.y06 + .12 + .2 * f, .03); S.f06f.scale.setScalar(.5 + 1.5 * f); S.f06f.material.opacity = .3 * (1 - f); }
    if (n === "f07") S.f07.forEach((lq, i) => lq.userData.gira(time + i, i === Math.floor(t * 3) ? 1 : .0, 1));
    if (n === "f08") S.f08.userData.gira(time, 1, 1 - .8 * t);
    if (n === "f11") { const x = -.6 + 1.0 * t; S.f11.position.set(x, 0, 0); S.f11.userData.anda(x); S.f11g.userData.atualiza((bx, bz) => bx < x && Math.abs(bz) < .22, time); S.f11a.userData.atualiza(V(x - .05, .08, 0), time); }
  },
};

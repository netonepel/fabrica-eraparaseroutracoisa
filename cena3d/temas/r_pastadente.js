// Tema do #94: tubo de pasta de dente (copiado do tubo de tinta dos pintores; antes, pote de porcelana da família).
// Modelos genéricos em _lib.js. f03 = interro 2D, f12 = cta 2D.
import * as THREE from "three";
import { cam, MESA } from "../techniques/13_palcos.js";
import * as L from "./_lib.js";

const { lerp, ease, clamp01, V } = L;
const shots = {
  f01: { env: "estudio", estudioCor: "azul",
    cam: cam.orbita({ alvo: [-.03, MESA.estudio + .1, 0], raio: .85, altura: .2, de: -.45, ate: .05, fov: 32, zoom: .1 }) },
  f02: { env: "estudio", estudioCor: "preto", praticas: 1.2,
    cam: cam.aproxima({ alvo: [0, MESA.estudio + .16, 0], de: [.2, 1.3, .95], ate: [.1, 1.2, .62], fov: 32 }) },
  f04: { env: "farmacia_antiga",
    cam: cam.orbita({ alvo: [0, MESA.farmacia_antiga + .1, 0], raio: .6, altura: .15, de: .5, ate: -.1, fov: 32 }) },
  f05: { env: "estudio", estudioCor: "vermelho",
    cam: cam.orbita({ alvo: [0, MESA.estudio + .16, 0], raio: .8, altura: .22, de: -.3, ate: .2, fov: 32 }) },
  f06: { env: "oficina",
    cam: cam.orbita({ alvo: [0, MESA.oficina + .12, 0], raio: .9, altura: .2, de: .45, ate: -.15, fov: 34 }) },
  f07: { env: "oficina", praticas: 1.2,
    cam: cam.aproxima({ alvo: [0, MESA.oficina + .07, 0], de: [-.2, 1.3, .95], ate: [-.08, 1.2, .68], fov: 34 }) },
  f08: { env: "londres", sunElev: 30, night: 0, rain: () => 0, sunIntensity: 2.2, focus: [-4.4, 0, 5],
    cam: cam.orbita({ alvo: [-4.75, 1.3, 5.1], raio: 4.0, altura: .3, de: 1.35, ate: 1.0, fov: 40 }) },
  f09: { env: "laboratorio",
    cam: cam.orbita({ alvo: [0, MESA.laboratorio + .45, 0], raio: 2.0, altura: .15, de: -.3, ate: .1, fov: 36 }) },
  f10: { env: "estudio", estudioCor: "verde",
    cam: cam.orbita({ alvo: [-.03, MESA.estudio + .09, 0], raio: .72, altura: .14, de: .45, ate: .1, fov: 32, zoom: .1 }) },
  f11: { env: "cozinha",
    cam: cam.orbita({ alvo: [0, MESA.cozinha + .3, 0], raio: 1.15, altura: .2, de: -.4, ate: .1, fov: 34 }) },
};

const POR = {}; let S = null;
// cena "aperta o tubo e a pasta cai na escova" (f01 e f10)
function cenaAperta(g, y, R) {
  const tb = L.dyn(L.makeTubo()); tb.position.set(-.13, y + .1, 0); tb.rotation.z = -.35; g.add(tb);
  const es = L.makeEscova(); es.position.set(-.02, y + .006, 0); g.add(es);
  const fio = L.makeFioPasta(); g.add(fio); L.dyn(fio);
  tb.updateMatrixWorld(true);
  const bico = V(tb.userData.comp + .014, 0, 0).applyMatrix4(tb.matrix);
  const pts = [bico.clone(), V(bico.x + .004, y + .034, 0), V(.052, y + .029, 0), V(.062, y + .028, 0), V(.072, y + .028, 0), V(.082, y + .029, 0), V(.088, y + .03, 0)];
  const curve = new THREE.CatmullRomCurve3(pts).getPoints(30);
  return { tb, fio, curve };
}
function escovaEmPe(cor, ang, inc) { // escova de cabeça para baixo, enfiada no pote
  const e = L.makeEscova(cor), p = new THREE.Group(); e.rotation.z = -Math.PI / 2; e.position.y = .0; p.add(e);
  p.rotation.set(0, ang, inc); return p;
}

export default {
  shots,
  setup(ctx) {
    const R = ctx.rng(1892), G = ctx.world.envGroups, P = ctx.palcos;
    const grupo = n => { const g = new THREE.Group(); g.visible = false; G[shots[n].env].add(g); POR[n] = g; return g; };
    const pessoa = (o) => { const p = ctx.makePerson(o); p.traverse(x => { if (x.isMesh) x.castShadow = true; }); return p; };
    S = {};
    S.f01 = cenaAperta(grupo("f01"), P.estudio.mesaY, R);
    S.f10 = cenaAperta(grupo("f10"), P.estudio.mesaY, R);
    const cores = ["#2a9bd8", "#e04a4a", "#4fb04a", "#f0b030", "#9a5ad0"];
    { const g = grupo("f02"), y = P.estudio.mesaY; const po = L.makePote(); po.position.y = y; po.userData.tampa.visible = false; g.add(po);
      cores.forEach((c, i) => { const e = escovaEmPe(c, i * 1.26, .25 + .08 * (i % 2)); e.position.set(0, y + .13, 0); g.add(e); }); }
    { const g = grupo("f04"), y = P.farmacia_antiga.mesaY; const po = L.makePote(); po.position.y = y; g.add(po); S.f04 = po; L.dyn(po.userData.tampa);
      const po2 = L.makePote(); po2.position.set(-.16, y, -.1); po2.scale.setScalar(.8); g.add(po2); }
    { const g = grupo("f05"), y = P.estudio.mesaY; const po = L.makePote(); po.position.y = y; po.userData.tampa.visible = false; g.add(po);
      S.f05 = cores.slice(0, 4).map((c, i) => { const e = L.dyn(escovaEmPe(c, 0, 0)); g.add(e); return { e, a: i * Math.PI / 2 + .4 }; }); S.y05 = y; }
    { const g = grupo("f06"), y = P.oficina.mesaY;
      ["#c0392b", "#2f6fb8", "#e0b030"].forEach((c, i) => { const b = L.makeBexiga("#d8a894"); b.position.set(-.1 + i * .1, y, (i % 2) * .05); b.rotation.y = i; g.add(b);
        const bl = new THREE.Mesh(new THREE.SphereGeometry(.012, 12, 8), L.mat(c, .3)); bl.scale.set(1.4, .35, 1.2); bl.position.set(-.1 + i * .1 + .04, y + .002, (i % 2) * .05 + .04); g.add(bl); });
      const pal = new THREE.Mesh(new THREE.CylinderGeometry(.11, .11, .006, 32), L.mat("#b07a45", .5)); pal.scale.set(1.3, 1, 1); pal.position.set(.05, y + .003, .17); g.add(pal);
      const barb = new THREE.Mesh(new THREE.TorusGeometry(.03, .002, 6, 20), L.mat("#d9c9a0", .9)); barb.rotation.x = Math.PI / 2; barb.position.set(-.18, y + .002, .12); g.add(barb); }
    { const g = grupo("f07"), y = P.oficina.mesaY; S.f07 = [];
      ["#c0392b", "#2f6fb8", "#e0b030", "#3c9a50", "#8e44ad"].forEach((c, i) => { const tb = L.makeTubo({ cor: "#c9ccd2", faixa: c, tampa: "#2a2a2e", metal: true, comp: .11, raio: .014 });
        tb.position.set(-.12 + (i % 3) * .07, y + .012, -.06 + Math.floor(i / 3) * .09); tb.rotation.y = .3 + i * .15; g.add(tb); if (i === 1) { L.dyn(tb); S.f07 = tb; } });
      const blob = new THREE.Mesh(new THREE.SphereGeometry(.014, 14, 10), L.mat("#2f6fb8", .25)); blob.scale.set(1.6, .4, 1.1); g.add(blob); S.f07b = blob; L.dyn(blob); }
    { const g = grupo("f08"); const cv = L.makeCavalete(); cv.position.set(-4.35, 0, 5.3); cv.rotation.y = Math.PI / 2 + .4; g.add(cv);
      const pt = L.dyn(pessoa({ coat: "#6b4a2f", hat: false, hair: "#3a2a1a", skin: "#d8a880", pose: "segura", hold: [.22, 1.15, .35] }));
      const tb = L.makeTubo({ cor: "#c9ccd2", faixa: "#c0392b", tampa: "#2a2a2e", metal: true, comp: .1, raio: .013 }); const h = pt.userData.hand; tb.position.set(h.x - .05, h.y, h.z); tb.rotation.y = -Math.PI / 2; pt.add(tb);
      pt.position.set(-5.2, 0, 4.9); pt.rotation.y = Math.PI / 2 + .4; g.add(pt); S.f08 = pt;
      S.gh = (x, z) => (ctx.world.groundHeightEnv ? ctx.world.groundHeightEnv("londres", x, z) : 0); pt.position.y = S.gh(-5.2, 4.9); cv.position.y = S.gh(-4.35, 5.3); }
    { const g = grupo("f09"), y = P.laboratorio.mesaY; const po = L.makePote(); po.position.set(-.12, y, .1); g.add(po);
      const tb = L.makeTubo(); tb.position.set(.05, y + .02, .12); tb.rotation.y = -.3; g.add(tb);
      const d = pessoa({ coat: "#eeeeea", hat: false, hair: "#6a6a6a", skin: "#d8a880", pose: "parado" }); d.position.set(0, 0, -.55); g.add(d); }
    { const g = grupo("f11"), y = P.cozinha.mesaY; const lq = L.dyn(L.makeLiquidificador(R)); lq.position.y = y; lq.rotation.y = -.3; g.add(lq); S.f11 = lq; }

    ctx.world.onShot.push(c => { for (const [n, g] of Object.entries(POR)) g.visible = n === c.shotName; });
  },
  update(ctx) {
    if (!S) return; const t = ctx.t, time = ctx.time, n = ctx.shotName;
    if (n === "f01" || n === "f10") { const o = S[n]; const k = ease(clamp01(t * 1.3)); o.tb.userData.shape(.15 + .7 * k); o.fio.userData.set(o.curve, clamp01(t * 1.25)); }
    if (n === "f04") { const k = ease(clamp01((t - .2) / .5)); const tp = S.f04.userData.tampa; tp.position.set(.03 * k, .057 + .09 * k, 0); tp.rotation.z = .5 * k; }
    if (n === "f05") S.f05.forEach((o, i) => { const ph = (time * .9 + i / 4) % 1, dn = Math.max(0, Math.sin(ph * Math.PI * 2)); // mergulha uma de cada vez
      o.e.position.set(Math.cos(o.a) * .012, S.y05 + .16 - .07 * dn, Math.sin(o.a) * .012); o.e.rotation.set(0, o.a, .3 - .2 * dn); });
    if (n === "f07") { const k = ease(clamp01(t * 1.2)); S.f07.userData.shape(.8 * k); S.f07.updateMatrixWorld(true);
      const b = V(S.f07.userData.comp + .03, 0, 0).applyMatrix4(S.f07.matrix); S.f07b.position.set(b.x, b.y - .008, b.z); S.f07b.scale.set(1.6 * k + .01, .4 * k + .01, 1.1 * k + .01); }
    if (n === "f08") { const p = S.f08; p.userData.parts && (p.userData.parts.armL.rotation.x = -.6 + .15 * Math.sin(time * 3)); }
    if (n === "f11") S.f11.userData.gira(time, 1, 1 - t * .6);
  },
};

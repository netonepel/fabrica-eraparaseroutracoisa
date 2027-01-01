// Tema do #93: carrinho de supermercado (1937, nasceu de cadeiras dobráveis com rodinhas e cestas).
// Modelos genéricos em _lib.js. Uma tomada por fala em 3D (f01..f11; f03 = interro 2D, f12 = cta 2D).
import * as THREE from "three";
import { cam, MESA } from "../techniques/13_palcos.js";
import * as L from "./_lib.js";

const { lerp, ease, clamp01 } = L;
const shots = {
  f01: { env: "estudio", estudioCor: "vermelho", estudioPedestal: false,
    cam: cam.orbita({ alvo: [0, .98, 0], raio: 3.9, altura: .35, de: -.75, ate: -.35, fov: 34, zoom: .12 }) },
  f02: { env: "estudio", estudioCor: "preto", estudioPedestal: false, praticas: 1.2,
    cam: t => { const x = carX(t); return { pos: [x + 1.3 - .5 * t, 1.25, 3.7], look: [x - .05, .98, 0], fov: 36 }; } },
  f04: { env: "londres", sunElev: 32, night: 0, rain: () => 0, sunIntensity: 2.2, focus: [-4.9, 0, 3],
    cam: t => { const z = andaZ(t); return { pos: [-2.5 + .3 * t, 1.5, z + 2.6], look: [-4.85, 1.05, z - .2], fov: 44 }; } },
  f05: { env: "estudio", estudioCor: "laranja",
    cam: cam.orbita({ alvo: [0, MESA.estudio + .3, 0], raio: 1.6, altura: .35, de: .5, ate: -.1, fov: 34, zoom: .1 }) },
  f06: { env: "estudio", estudioCor: "teal", estudioPedestal: false,
    cam: cam.orbita({ alvo: [0, .88, 0], raio: 3.0, altura: .5, de: .7, ate: .25, fov: 34, zoom: .1 }) },
  f07: { env: "estudio", estudioCor: "cinza", estudioPedestal: false,
    cam: cam.orbita({ alvo: [0, 1.25, 0], raio: 5.0, altura: .25, de: -.35, ate: .05, fov: 36 }) },
  f08: { env: "estudio", estudioCor: "roxo", estudioPedestal: false,
    cam: cam.orbita({ alvo: [0, 1.2, 0], raio: 5.2, altura: .3, de: .35, ate: -.05, fov: 36 }) },
  f09: { env: "estudio", estudioCor: "creme", estudioPedestal: false,
    cam: cam.travelling({ de: [-1.2, 1.5, 5.2], ate: [1.0, 1.4, 4.6], olharDe: [-.6, .95, 0], olharAte: [.9, .95, 0], fov: 40 }) },
  f10: { env: "estudio", estudioCor: "amarelo", estudioPedestal: false,
    cam: cam.travelling({ de: [-1.8, 1.25, 2.2], ate: [1.2, 1.35, 2.5], olharDe: [-.6, .7, 0], olharAte: [1.6, .7, 0], fov: 38 }) },
  f11: { env: "estudio", estudioCor: "azul",
    cam: cam.orbita({ alvo: [0, MESA.estudio + .13, 0], raio: .75, altura: .22, de: -.5, ate: .1, fov: 32, zoom: .12 }) },
};
function carX(t) { return -.9 + 1.5 * t; }  // f02: carrinho andando sozinho
function andaZ(t) { return .4 + t * 4.0; }  // f04: cliente andando na calçada

const POR = {}; let S = null;
export default {
  shots,
  setup(ctx) {
    const R = ctx.rng(1937), G = ctx.world.envGroups, P = ctx.palcos;
    const grupo = n => { const g = new THREE.Group(); g.visible = false; G[shots[n].env].add(g); POR[n] = g; return g; };
    const pessoa = (o) => { const p = ctx.makePerson(o); p.traverse(x => { if (x.isMesh) x.castShadow = true; }); return p; };
    S = {};
    { const g = grupo("f01"); const c = L.makeCarrinho(); c.rotation.y = .5; g.add(c);
      const cp = L.makeCompras(R, 9, [.6, .35]); cp.position.set(.05, .6, 0); c.add(cp); }
    { const g = grupo("f02"); const c = L.dyn(L.makeCarrinho()); g.add(c); S.f02 = c; }
    { const g = grupo("f04");
      const p = L.dyn(pessoa({ coat: "#7a3b30", hat: true, skin: "#d2a07a", pose: "segura", hold: [.25, .78, .08] }));
      const cs = L.makeCesta({ w: .36, d: .24, h: .18 }); const h = p.userData.hand; cs.position.set(h.x + .03, h.y - .2, h.z); cs.rotation.y = Math.PI / 2; p.add(cs);
      const cp = L.makeCompras(R, 7, [.28, .16]); cs.add(cp);
      g.add(p); S.f04 = p; S.gh = (x, z) => (ctx.world.groundHeightEnv ? ctx.world.groundHeightEnv("londres", x, z) : 0); }
    { const g = grupo("f05"), y = P.estudio.mesaY; const cs = L.makeCesta({ w: .42, d: .3, h: .2 }); cs.position.y = y; g.add(cs);
      const cp = L.makeCompras(R, 16, [.36, .24]); cp.position.y = y + .005; g.add(cp); S.f05 = cp; cp.userData.dynamic = true; }
    { const g = grupo("f06"); const a = L.makeCadeira(); g.add(a);
      const c1 = L.dyn(L.makeCesta({ w: .44, d: .34, h: .2, alca: false })); g.add(c1);
      const c2 = L.makeCesta({ w: .4, d: .3, h: .12, alca: false }); c2.position.set(0, .16, 0); g.add(c2);
      const cp = L.makeCompras(R, 8, [.34, .24]); c1.add(cp); S.f06 = { c1 }; }
    { const g = grupo("f07"); const c = L.makeCarrinho(); c.position.set(.55, 0, 0); c.rotation.y = Math.PI; g.add(c);
      const p = L.dyn(pessoa({ coat: "#2f3a4a", hat: true, skin: "#c8946c", pose: "parado" })); g.add(p); S.f07 = p; }
    { const g = grupo("f08"); const c = L.makeCarrinho(); c.position.set(.75, 0, .2); c.rotation.y = Math.PI - .3; g.add(c);
      const b = L.makeCarrinhoBebe("#3b3350"); b.position.set(-1.0, 0, -.2); b.rotation.y = .4; g.add(b);
      const p = L.dyn(pessoa({ coat: "#b0443e", hat: false, hair: "#5a3522", skin: "#e0b08a", pose: "parado", robe: true })); g.add(p); S.f08 = p; }
    { const g = grupo("f09"); S.f09 = [];
      const roupas = [["#1f3f6e", true, "#d2a07a"], ["#c04a6a", false, "#e3b591"], ["#3e5b3a", true, "#a8774f"]];
      roupas.forEach(([coat, hat, skin], i) => {
        const p = pessoa({ coat, hat, skin, hair: hat ? false : "#2a1d15", pose: "segura", hold: [.14, 1.04, .42], robe: !hat });
        const c = L.makeCarrinho({ alca: ["#c8262b", "#2a6fd8", "#e0a020"][i] }); c.rotation.y = -Math.PI / 2; c.position.set(.12, 0, .42 + .53); p.add(c);
        const cp = L.makeCompras(R, 8, [.5, .3]); cp.position.set(.05, .6, 0); c.add(cp);
        p.rotation.y = Math.PI / 2; L.dyn(p); g.add(p); S.f09.push({ p, x0: -2.4 - i * 1.6, z: -i * .9 + .6 }); }); }
    { const g = grupo("f10"); for (let i = 0; i < 12; i++) { const c = L.makeCarrinho(); c.position.set(-1.2 + i * .33, 0, 0); c.rotation.y = 0; g.add(c); } }
    { const g = grupo("f11"), y = P.estudio.mesaY; const tb = L.dyn(L.makeTubo()); tb.position.set(-.09, y + .022, 0); tb.rotation.y = .25; g.add(tb);
      const es = L.makeEscova(); es.position.set(.02, y + .006, .07); es.rotation.y = .25; g.add(es); S.f11 = tb; }

    ctx.world.onShot.push(c => { for (const [n, g] of Object.entries(POR)) g.visible = n === c.shotName; });
  },
  update(ctx) {
    if (!S) return; const t = ctx.t, time = ctx.time, n = ctx.shotName;
    if (n === "f02") { S.f02.position.set(carX(t), 0, 0); S.f02.rotation.y = .02 * Math.sin(time * 2); }
    if (n === "f04") { const p = S.f04, z = andaZ(t), x = -4.9; p.position.set(x, S.gh(x, z), z); p.userData.walk?.(time * 6); }
    if (n === "f05") { S.f05.rotation.y = .05 * Math.sin(time * 1.5); }
    if (n === "f06") { const k = ease(clamp01(t * 1.6)); S.f06.c1.position.set(0, .47 + .5 * (1 - k), 0); S.f06.c1.rotation.y = .6 * (1 - k); }
    if (n === "f07") { const p = S.f07, k = ease(clamp01((t - .15) / .5)); p.rotation.y = lerp(Math.PI / 2, -Math.PI / 2 - .3, k);
      const w = clamp01((t - .55) / .45); p.position.set(-.35 - .9 * w, 0, .15 * w); p.userData.walk?.(w > 0 ? time * 6 : 0, w > 0 ? 1 : 0); }
    if (n === "f08") { const p = S.f08, k = ease(clamp01((t - .1) / .5)); p.rotation.y = lerp(-Math.PI / 2 - .2, Math.PI / 2 + .4, k); p.position.set(-.1 + .05 * k, 0, .1); p.userData.walk?.(0, 0); }
    if (n === "f09") for (const o of S.f09) { const x = o.x0 + 1.15 * time; o.p.position.set(x, 0, o.z); o.p.userData.walk?.(time * 6.5 + o.x0); }
    if (n === "f11") { S.f11.userData.shape(.5 + .5 * Math.sin(time * 2.5)); S.f11.rotation.y = .25 + .1 * t; }
  },
};

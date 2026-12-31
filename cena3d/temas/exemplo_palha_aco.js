// =====================================================================================================
// TEMA DE EXEMPLO: palha de aço com sabão (1917: brinde de um vendedor de panelas de alumínio; a esposa
// batizou de "salve nossas panelas"). Serve de MODELO para os temas dos próximos vídeos. Copie a estrutura:
//
//   1. TOMADAS (shots): uma por fala que vai em 3D. Cada uma diz o ambiente (env), a câmera (cam: t => ...),
//      e ajustes do ambiente. Ambientes prontos: estudio, cozinha, oficina, laboratorio, farmacia_antiga,
//      rua_moderna, fabrica (13_palcos) e deserto, londres (12). Use as câmeras prontas de `cam`
//      (orbita, aproxima, travelling, grua) ou escreva a sua; nunca deixe a câmera parada.
//   2. SETUP (uma vez): modele os objetos do tema com primitivas do three.js, em metros, e ponha cada um no
//      grupo do ambiente onde aparece (ctx.world.envGroups[env]). Use ctx.palcos[env].mesaY para saber a altura
//      do tampo. Um Group por tomada (POR_TOMADA) deixa fácil mostrar só o que aquela tomada precisa.
//   3. onShot (troca de tomada): mostra/esconde os grupos e ajusta props do palco (ex.: esconder as caixas da
//      esteira). Registre com ctx.world.onShot.push(fn).
//   4. UPDATE (todo subquadro): anime com ctx.t (0..1 na tomada) e ctx.time (segundos). Tudo tem que depender
//      só do tempo (o render pode pular quadros e renderizar subquadros de motion blur).
//      IMPORTANTE: tudo que se mexe ganha obj.userData.dynamic = true no setup (senão o 09 pode escondê-lo
//      achando que ainda está onde estava na primeira tomada).
//
// Regras: nada de marca, logo, rótulo legível ou personagem real; pessoas sem rosto (ctx.makePerson).
// O objeto principal fica no terço de baixo/meio da tela (o texto ocupa y 15% a 45%).
// Teste: node render.mjs --tema exemplo_palha_aco --shot f01_capa --t .5 --w 270 --h 480 --out /tmp/x.jpg
// =====================================================================================================
import * as THREE from "three";
import { cam, MESA } from "../techniques/13_palcos.js";

const lerp = (a, b, k) => a + (b - a) * k;
const ease = k => k * k * (3 - 2 * k);
const clamp01 = k => Math.min(1, Math.max(0, k));

// ------------------------------------------------------------------ 1. TOMADAS
// Nomes curtos e únicos (o roteiro usa "tres|<tomada>|..."; a ambiência usa AMBIENCIA = {"<tomada>": "<preset>"}).
// Para mudar o sol num palco, dê sunAz (e sunElev); sem sunAz vale a luz da janela do palco.
const shots = {
  // fala 1 (capa): objeto herói no estúdio azul, órbita lenta com aproximação
  // (o alvo fica ACIMA do objeto: assim ele cai no terço de baixo e o título da capa fica livre em cima)
  f01_capa: { env: "estudio", estudioCor: "azul",
    cam: cam.orbita({ alvo: [0, MESA.estudio + .14, 0], raio: 1.2, altura: .2, de: -.4, ate: .15, fov: 32, zoom: .15 }) },
  // vendedor de porta em porta numa rua antiga (Londres sem chuva, fim de tarde nublado)
  // câmera própria: acompanha o vendedor (mesma conta de z do update)
  f02_rua: { env: "londres", sunElev: 18, night: .2, rain: () => 0, sunIntensity: 1.6, focus: [-4.9, 0, 3],
    cam: t => { const z = vendZ(t); return { pos: [-2.4 + .3 * t, 1.55, z + 2.4], look: [-4.85, 1.2, z - .2], fov: 44 }; } },
  // vendedor na porta: a porta abre
  f03_porta: { env: "londres", sunElev: 15, night: .25, rain: () => 0, sunIntensity: 1.5, focus: [-5, 0, 7],
    cam: cam.aproxima({ alvo: [-5.35, 1.3, 7.0], de: [-2.2, 1.75, 4.5], ate: [-2.8, 1.65, 5.2], fov: 42 }) },
  // na cozinha da cliente: a palha esfrega a panela suja e a espuma cresce
  f04_esfrega: { env: "cozinha",
    cam: cam.orbita({ alvo: [0, MESA.cozinha + .1, 0], raio: .5, altura: .32, de: .5, ate: .15, fov: 36 }) },
  // close da bolinha com espuma no estúdio teal (bolhas iridescentes)
  f05_macro: { env: "estudio", estudioCor: "teal", look: { exposure: .5 },
    cam: cam.orbita({ alvo: [0, MESA.estudio + .06, 0], raio: .3, altura: .07, de: .5, ate: -.3, fov: 30 }) },
  // a panela brilhando: gira e o alumínio fica espelhado
  f06_brilho: { env: "cozinha", praticas: 1.2, envIntensity: 1.5,
    cam: cam.aproxima({ alvo: [0, MESA.cozinha + .14, 0], de: [.35, 1.27, 1.2], ate: [.15, 1.19, .8], fov: 34 }) },
  // o brinde virou produto: bolinhas andando na esteira da fábrica
  f07_fabrica: { env: "fabrica", esteira: .55,
    cam: cam.orbita({ alvo: [.2, MESA.fabrica + .12, 0], raio: 1.15, altura: .42, de: -.7, ate: -.35, fov: 40 }) },
  // final: três bolinhas em fila no chão do estúdio vermelho (sem pedestal), panelas empilhadas atrás
  f08_tres: { env: "estudio", estudioCor: "vermelho", estudioPedestal: false,
    cam: cam.aproxima({ alvo: [0, .12, -.1], de: [-.35, .3, 1.05], ate: [-.06, .22, .68], fov: 36 }) },
};
function vendZ(t) { return .4 + t * 4.2; } // f02: posição do vendedor na calçada (usada pela câmera e pelo update)

// ------------------------------------------------------------------ modelos
// Panela de alumínio genérica (anos 1910): perfil com espessura (Lathe), borda enrolada, cabo de chapa rebitado.
function texRiscos() { // marcas de torno (anéis) para o roughnessMap: alumínio repuxado
  const c = document.createElement("canvas"); c.width = 16; c.height = 256; const g = c.getContext("2d");
  for (let y = 0; y < 256; y++) { const v = 120 + 70 * Math.sin(y * 1.7) * Math.sin(y * .23) + (Math.random() * 30 - 15); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, y, 16, 1); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function texSujeira(R) { // manchas de queimado/gordura para a panela suja
  const c = document.createElement("canvas"); c.width = 256; c.height = 256; const g = c.getContext("2d");
  g.fillStyle = "#c9cdd2"; g.fillRect(0, 0, 256, 256);
  // uv do Lathe: v = 0 no centro de baixo (fora) ... 1 no centro de dentro; o canvas é invertido (y = 0 é v = 1): sujeira dentro
  for (let i = 0; i < 34; i++) { const x = R() * 256, y = i < 26 ? R() * 120 : 140 + R() * 110, r = 6 + R() * 26; const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${50 + R() * 40 | 0},${40 + R() * 20 | 0},${30},${(i < 26 ? .3 : .15) + R() * .25})`); gr.addColorStop(1, "rgba(60,40,20,0)"); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function makePanela({ suja = false, R } = {}) {
  const g = new THREE.Group(); g.name = "panela_aluminio";
  const pts = [[0, 0], [.1, 0], [.108, .004], [.112, .012], [.118, .09], [.121, .096], [.126, .1], [.128, .104], [.125, .108], [.121, .106], [.118, .1],
    [.114, .092], [.108, .016], [.102, .008], [.094, .005], [0, .005]].map(p => new THREE.Vector2(p[0], p[1]));
  const rough = texRiscos();
  const alu = new THREE.MeshStandardMaterial({ color: suja ? "#ffffff" : "#e2e5e9", metalness: 1, roughness: suja ? .9 : .6, roughnessMap: rough, map: suja ? texSujeira(R) : null, envMapIntensity: 1.3 });
  const corpo = new THREE.Mesh(new THREE.LatheGeometry(pts, 64), alu); g.add(corpo);
  // cabo: chapa achatada com furo para pendurar, levemente inclinada
  const s = new THREE.Shape(); s.moveTo(0, -.016); s.lineTo(.2, -.011); s.absarc(.2, 0, .011, -Math.PI / 2, Math.PI / 2, false); s.lineTo(0, .016); s.lineTo(0, -.016);
  const furo = new THREE.Path(); furo.absarc(.19, 0, .005, 0, Math.PI * 2, true); s.holes.push(furo);
  const caboG = new THREE.ExtrudeGeometry(s, { depth: .004, bevelEnabled: true, bevelSize: .0012, bevelThickness: .001, bevelSegments: 2, curveSegments: 16 });
  caboG.rotateX(-Math.PI / 2);
  const cabo = new THREE.Mesh(caboG, alu); cabo.position.set(.115, .082, 0); cabo.rotation.z = .2; g.add(cabo);
  for (const z of [-.008, .008]) { const rv = new THREE.Mesh(new THREE.SphereGeometry(.0035, 8, 6), alu); rv.position.set(.124, .075, z); g.add(rv); }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.userData.mat = alu;
  return g;
}

// Palha de aço: ~90 fios (TubeGeometry de curvas aleatórias em volta de um elipsoide) num geometry só,
// núcleo com sabão (azulado) aparecendo entre os fios. Tamanho real: ~7 x 3 x 5 cm.
let FIOS = null;
function fiosGeo(R) {
  if (FIOS) return FIOS;
  const parts = [], A = new THREE.Vector3(.036, .021, .027);
  for (let i = 0; i < 90; i++) {
    let th = R() * Math.PI * 2, ph = Math.acos(R() * 2 - 1); const pts = [];
    for (let k = 0; k < 14; k++) {
      th += (R() - .5) * 1.1 + .35; ph = Math.min(Math.PI - .15, Math.max(.15, ph + (R() - .5) * .7));
      const r = .82 + R() * .26;
      pts.push(new THREE.Vector3(Math.sin(ph) * Math.cos(th) * A.x * r, Math.cos(ph) * A.y * r, Math.sin(ph) * Math.sin(th) * A.z * r));
    }
    const tg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 56, .0008 + R() * .0005, 3);
    tg.deleteAttribute("uv"); parts.push(tg.toNonIndexed());
  }
  // junta na mão (sem depender do addon): concatena posições e normais
  let n = 0; for (const p of parts) n += p.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
  for (const p of parts) { pos.set(p.attributes.position.array, o * 3); nor.set(p.attributes.normal.array, o * 3); o += p.attributes.position.count; p.dispose(); }
  FIOS = new THREE.BufferGeometry(); FIOS.setAttribute("position", new THREE.BufferAttribute(pos, 3)); FIOS.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  return FIOS;
}
const MAT = {};
function makePalha(R) {
  const g = new THREE.Group(); g.name = "palha_de_aco";
  MAT.aco = MAT.aco || new THREE.MeshStandardMaterial({ color: "#a8aeb6", metalness: 1, roughness: .32, envMapIntensity: 1.5 });
  MAT.sabao = MAT.sabao || new THREE.MeshStandardMaterial({ color: "#4f74c8", roughness: .55, metalness: .2 });
  const fios = new THREE.Mesh(fiosGeo(R), MAT.aco); fios.castShadow = true; g.add(fios);
  const nucleo = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), MAT.sabao); nucleo.scale.set(.031, .017, .022); g.add(nucleo);
  g.position.y = .019; // apoiada no chão do grupo
  const raiz = new THREE.Group(); raiz.add(g); raiz.userData.palha = g;
  return raiz;
}

// Espuma: bolhas grandes de "vidro" iridescente (MeshPhysical, sem transmission, que é caro) +
// micro-espuma branca opaca. Instanciadas; cresce com k (0..1) em update.
function makeEspuma(R, { n = 70, micro = 260, raio = .04, altura = .028, rMicro = [.0012, .0035], rBolha = [.0025, .011] } = {}) {
  MAT.bolha = MAT.bolha || new THREE.MeshPhysicalMaterial({ color: "#ffffff", metalness: 0, roughness: .04, transparent: true, opacity: .32,
    iridescence: 1, iridescenceIOR: 1.33, iridescenceThicknessRange: [180, 650], envMapIntensity: 2.2, depthWrite: false, clearcoat: 1 });
  MAT.micro = MAT.micro || new THREE.MeshStandardMaterial({ color: "#f4f6fa", roughness: .45, envMapIntensity: 1.2 });
  const bol = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), MAT.bolha, n);
  const mic = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), MAT.micro, micro);
  mic.castShadow = true; bol.renderOrder = 5;
  const dados = (cnt, rMin, rMax) => Array.from({ length: cnt }, () => {
    const a = R() * Math.PI * 2, d = Math.sqrt(R()) * raio;
    return { x: Math.cos(a) * d, z: Math.sin(a) * d * .75, y: altura * (1 - (d / raio) ** 2) + R() * .006, r: rMin + R() * (rMax - rMin), nasce: R() * .7, fase: R() * 6.3 };
  });
  const B = dados(n, ...rBolha), M = dados(micro, ...rMicro);
  const g = new THREE.Group(); g.name = "espuma"; g.add(mic, bol);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3();
  g.userData.atualiza = (k, time) => { // k = quanto de espuma (0..1)
    for (const [mesh, L] of [[bol, B], [mic, M]]) {
      L.forEach((b, i) => {
        const c = clamp01((k - b.nasce) / .3), w = 1 + .06 * Math.sin(time * 3 + b.fase);
        v.set(b.x, b.y + b.r * .6, b.z); s.setScalar(Math.max(1e-5, b.r * ease(c) * w));
        m4.compose(v, q, s); mesh.setMatrixAt(i, m4);
      });
      mesh.instanceMatrix.needsUpdate = true; mesh.computeBoundingSphere();
    }
  };
  g.userData.atualiza(1, 0);
  return g;
}

// Maleta do vendedor
function makeMaleta() {
  const g = new THREE.Group();
  const couro = new THREE.MeshStandardMaterial({ color: "#5a3620", roughness: .6 }), metal = new THREE.MeshStandardMaterial({ color: "#b8a070", metalness: .9, roughness: .35 });
  const c = new THREE.Mesh(new THREE.BoxGeometry(.48, .34, .14), couro); c.position.y = -.2; g.add(c);
  const a = new THREE.Mesh(new THREE.TorusGeometry(.05, .01, 6, 14, Math.PI), couro); a.position.y = -.03; g.add(a);
  for (const x of [-.22, .22]) for (const y of [-.36, -.04]) { const k = new THREE.Mesh(new THREE.BoxGeometry(.04, .04, .15), metal); k.position.set(x, y, 0); g.add(k); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

// Porta de casa genérica (pivô na dobradiça), para encostar na fachada de Londres
function makePorta() {
  const g = new THREE.Group();
  const madeira = new THREE.MeshStandardMaterial({ color: "#2e4a3a", roughness: .5 }), batente = new THREE.MeshStandardMaterial({ color: "#e8e4da", roughness: .6 });
  const pivo = new THREE.Group(); pivo.position.set(0, 0, -.48); g.add(pivo);
  const folha = new THREE.Mesh(new THREE.BoxGeometry(.06, 2.15, .96), madeira); folha.position.set(0, 1.075, .48); pivo.add(folha);
  for (const y of [.55, 1.55]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.075, .7, .7), madeira); p.position.set(0, y, .48); pivo.add(p); }
  const mac = new THREE.Mesh(new THREE.SphereGeometry(.03, 12, 8), new THREE.MeshStandardMaterial({ color: "#c9a050", metalness: .9, roughness: .3 })); mac.position.set(.05, 1.05, .85); pivo.add(mac);
  for (const [w, h, z, y] of [[.12, 2.35, -.56, 1.175], [.12, 2.35, .56, 1.175], [.12, .14, 0, 2.27]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(.1, h, w === .12 && h < 1 ? 1.24 : .12), batente); b.position.set(.02, y, z); g.add(b); }
  const degrau = new THREE.Mesh(new THREE.BoxGeometry(.5, .15, 1.3), new THREE.MeshStandardMaterial({ color: "#8a8680", roughness: .8 })); degrau.position.set(.2, .075, 0); g.add(degrau);
  const escuro = new THREE.Mesh(new THREE.PlaneGeometry(.96, 2.15), new THREE.MeshBasicMaterial({ color: "#0c0a08" })); escuro.position.set(-.06, 1.075, 0); escuro.rotation.y = Math.PI / 2; g.add(escuro);
  const luz = new THREE.PointLight("#ffb870", 0, 4, 2); luz.position.set(-.5, 1.6, 0); g.add(luz); // luz de dentro de casa quando a porta abre
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.userData = { pivo, luz };
  return g;
}

// ------------------------------------------------------------------ 2. SETUP
const POR_TOMADA = {}; // nome da tomada -> Group com o que só ela mostra
let S = null;          // referências para o update

export default {
  shots,
  setup(ctx) {
    const R = ctx.rng(1917), G = ctx.world.envGroups, P = ctx.palcos;
    const grupo = (tomada) => { const g = new THREE.Group(); g.name = "tema_" + tomada; g.visible = false; G[shots[tomada].env].add(g); POR_TOMADA[tomada] = g; return g; };
    S = {};

    // f01: panela + palha com espuma no pedestal do estúdio
    {
      const g = grupo("f01_capa"), y = P.estudio.mesaY;
      const pan = makePanela({ R }); pan.position.set(-.03, y, -.1); pan.rotation.y = .6; g.add(pan);
      const pa = makePalha(R); pa.position.set(.05, y, .13); pa.rotation.y = -.4; pa.userData.dynamic = true; g.add(pa);
      const esp = makeEspuma(R, { n: 60, micro: 160, rMicro: [.001, .0025] }); esp.position.set(.05, y + .022, .13); g.add(esp);
      S.f01 = { pa, esp };
    }
    // f02/f03: vendedor com maleta e a porta (Londres). Fachada real do 12: procura o prédio do lado esquerdo em z = 7
    {
      const g2 = grupo("f02_rua"), g3 = grupo("f03_porta");
      const vendedor = (grp) => {
        // pose "segura": a mão direita vai até 'hold' (coordenadas da pessoa); aqui, braço caído segurando a maleta
        const p = ctx.makePerson({ coat: "#3b3a40", hat: true, skin: "#d2a07a", pose: "segura", hold: [.25, .8, .06] });
        const mal = makeMaleta(); const h = p.userData.hand || new THREE.Vector3(.25, .8, .06);
        mal.position.set(h.x + .02, h.y, h.z); mal.rotation.y = Math.PI / 2; p.add(mal); p.userData.maleta = mal;
        p.traverse(o => { if (o.isMesh) o.castShadow = true; });
        p.userData.dynamic = true; // anda: fora do frustum culling estático do 09
        grp.add(p); return p;
      };
      S.vend2 = vendedor(g2);
      S.vend3 = vendedor(g3);
      const b = (ctx.world.layout.buildings || []).find(b => b.side === -1 && b.z0 <= 7 && b.z1 >= 7);
      const faceX = -(b ? b.faceX : 5.6);
      const gh = (x, z) => (ctx.world.groundHeightEnv ? ctx.world.groundHeightEnv("londres", x, z) : 0);
      const porta = makePorta(); porta.position.set(faceX + .01, gh(faceX + .3, 7), 7); porta.userData.pivo.userData.dynamic = true; g3.add(porta);
      S.porta = porta; S.faceX = faceX; S.gh = gh;
    }
    // f04: panela suja na ilha da cozinha e a palha esfregando
    {
      const g = grupo("f04_esfrega"), y = P.cozinha.mesaY;
      const pan = makePanela({ suja: true, R }); pan.position.set(0, y, 0); pan.rotation.y = 2.4; g.add(pan);
      const pa = makePalha(R); pa.userData.dynamic = true; g.add(pa);
      const esp = makeEspuma(R, { n: 90, micro: 220, raio: .085, altura: .03, rMicro: [.0015, .004], rBolha: [.004, .013] }); esp.position.set(0, y + .006, 0); g.add(esp);
      S.f04 = { pa, esp, y };
    }
    // f05: só a palha e muita espuma (macro)
    {
      const g = grupo("f05_macro"), y = P.estudio.mesaY;
      const pa = makePalha(R); pa.position.set(0, y, 0); pa.userData.dynamic = true; g.add(pa);
      const esp = makeEspuma(R, { n: 120, micro: 140, raio: .05, altura: .03, rMicro: [.0008, .002], rBolha: [.003, .014] }); esp.position.set(0, y + .02, 0); g.add(esp);
      S.f05 = { pa, esp };
    }
    // f06: panela limpa que gira e fica espelhada (mesma ilha)
    {
      const g = grupo("f06_brilho"), y = P.cozinha.mesaY;
      const pan = makePanela({ R }); pan.position.set(0, y, 0); pan.userData.dynamic = true; g.add(pan);
      S.f06 = { pan };
    }
    // f07: bolinhas na esteira (a esteira do palco anda com shot.esteira m/s)
    {
      const g = grupo("f07_fabrica"), e = P.fabrica.esteira;
      // as bolinhas circulam num trecho de 6 m da esteira (o que a câmera vê), em duas filas
      S.f07 = { e, palhas: [], x0: -3, L: 6 };
      for (let i = 0; i < 36; i++) { const pa = makePalha(R); pa.rotation.y = R() * 6.3; pa.scale.setScalar(1.3); pa.userData.u = (i >> 1) / 18 + (i % 2) * .025; pa.userData.z = (i % 2 ? .12 : -.12) + (R() - .5) * .05; pa.userData.dynamic = true; g.add(pa); S.f07.palhas.push(pa); }
    }
    // f08: três bolinhas em fila no chão do estúdio + panelas empilhadas atrás
    {
      const g = grupo("f08_tres");
      for (let i = 0; i < 3; i++) { const pa = makePalha(R); pa.position.set((i - 1) * .11, 0, 0); pa.rotation.y = i * .7; g.add(pa); }
      for (let i = 0; i < 3; i++) { const pan = makePanela({ R }); pan.position.set(.02, i * .085, -.32); pan.rotation.y = i * 1.1; pan.scale.setScalar(1 - i * .08); g.add(pan); }
    }

    // ------------------------------------------------------------------ 3. onShot
    ctx.world.onShot.push(c => {
      for (const [nome, g] of Object.entries(POR_TOMADA)) g.visible = nome === c.shotName;
      const fab = c.palcos?.fabrica; if (fab) fab.props.caixas.visible = c.shotName !== "f07_fabrica"; // na f07 só bolinhas na esteira
      const coz = c.palcos?.cozinha; if (coz) coz.props.fruteira.visible = true;
    });
  },

  // ------------------------------------------------------------------ 4. UPDATE
  update(ctx) {
    if (!S) return;
    const t = ctx.t, time = ctx.time, n = ctx.shotName;
    if (n === "f01_capa") { S.f01.pa.rotation.y = -.4 + .15 * t; S.f01.esp.userData.atualiza(1, time); }
    if (n === "f02_rua") { // anda pela calçada em +z, balançando
      const v = S.vend2, z = vendZ(t), x = -4.9;
      v.position.set(x, S.gh(x, z), z);
      if (v.userData.walk) v.userData.walk(time * 6.0); // 4,2 m em 4 s: ~1 passo a cada 0,5 s
      v.userData.maleta.rotation.z = .1 * Math.sin(time * 6);
    }
    if (n === "f03_porta") { // parado diante da porta; ela abre a partir de 35% da tomada e acende a luz de dentro
      const v = S.vend3, x = S.faceX + 1.0;
      v.position.set(x, S.gh(x, 7), 6.25); v.rotation.y = -Math.PI / 2 + .45;
      if (v.userData.walk) v.userData.walk(0, 0);
      const k = ease(clamp01((t - .35) / .45));
      S.porta.userData.pivo.rotation.y = -1.25 * k; S.porta.userData.luz.intensity = 6 * k;
    }
    if (n === "f04_esfrega") { // vai e vem dentro da panela; espuma cresce com o tempo
      const pa = S.f04.pa, a = Math.sin(time * 8.5);
      pa.position.set(.03 * a, S.f04.y + .006 + .002 * Math.abs(Math.cos(time * 8.5)), .018 * Math.sin(time * 4.2));
      pa.rotation.set(0, .3 + .25 * a, .08 * a);
      S.f04.esp.userData.atualiza(.15 + .85 * t, time);
    }
    if (n === "f05_macro") { S.f05.pa.rotation.y = time * .12; S.f05.esp.userData.atualiza(1, time); }
    if (n === "f06_brilho") { // gira e fica espelhada
      const pan = S.f06.pan, k = ease(t);
      pan.rotation.set(0, -.6 + 1.6 * k, 0);
      pan.userData.mat.roughness = lerp(.9, .35, k); pan.userData.mat.envMapIntensity = lerp(.9, 1.8, k);
    }
    if (n === "f07_fabrica") { // mesma conta da esteira do palco (13): u anda com velocidade * tempo
      const e = S.f07.e, L = S.f07.L, d = (ctx.shot.esteira ?? e.velocidade) * time;
      for (const pa of S.f07.palhas) { const u = ((pa.userData.u * L + d) % L + L) % L; pa.position.set(S.f07.x0 + u, e.y, pa.userData.z); }
    }
  },
};

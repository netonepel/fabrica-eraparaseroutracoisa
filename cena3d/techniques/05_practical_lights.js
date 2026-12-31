// 05 Practical lights: luzes que existem na cena e iluminam de verdade.
// Londres: lampiões a gás (poste de ferro + lanterna de vidro + chama HDR), um conjunto pequeno de PointLights
// reais reposicionado a cada subquadro nos lampiões mais próximos da câmera (os outros ficam só emissivos),
// janelas acesas nas fachadas e 2 lanternas na carruagem (tomada lama).
// Deserto: só na tomada "transicao" (anoitecendo com chuva), tochas e um braseiro com luz laranja tremulando.
// Palcos do 13 (estudio, cozinha, oficina, ...): cada item de ctx.palcos[env].praticas vira luminária + luz:
//   pendente (forma cupula|cone|globo), fluorescente (RectAreaLight), industrial (cúpula grande), softbox
//   (RectAreaLight + difusor + tripé), luminaria (de bancada, articulada, SpotLight no alvo), lampada (nua no fio).
//   sombra: true -> SpotLight com sombra (1 por ambiente). shot.praticas (0..1, padrão 1) escurece tudo.
//   Temas podem acrescentar depois: ctx.practical.addPalco(env, {tipo, pos, alvo, cor, intensidade, ...}).
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RectAreaLightUniformsLib } from "three/addons/lights/RectAreaLightUniformsLib.js";

const POOL = 6;                 // PointLights reais em Londres (custo por pixel no SwiftShader)
const LAMP_I = 16;               // intensidade (candela) de um lampião
const LAMP_COLOR = 0xffa654;    // gás ~2000 K
const LANTERN_Y = 3.05;         // centro da lanterna acima do chão

// tremulação determinística (só depende do tempo e do índice)
function flick(time, i) {
  return 1 + .07 * Math.sin(time * 13.1 + i * 1.7) + .045 * Math.sin(time * 23.7 + i * 4.1) + .03 * Math.sin(time * 7.3 + i * 2.3);
}
function fireFlick(time, i) {
  return 1 + .18 * Math.sin(time * 9.7 + i * 2.1) + .12 * Math.sin(time * 17.3 + i * .7) + .08 * Math.sin(time * 31.1 + i * 5.3);
}

function lampIronGeometry() {
  const parts = [];
  const add = (g, x, y, z, ry = 0) => { if (ry) g.rotateY(ry); g.translate(x, y, z); parts.push(g); };
  add(new THREE.CylinderGeometry(.13, .17, .35, 8), 0, .175, 0);           // base
  add(new THREE.CylinderGeometry(.09, .12, .12, 8), 0, .41, 0);            // anel da base
  add(new THREE.CylinderGeometry(.042, .055, 2.35, 8), 0, 1.6, 0);         // fuste
  add(new THREE.BoxGeometry(.62, .03, .03), 0, 2.5, 0);                    // barra da escada do acendedor
  add(new THREE.CylinderGeometry(.085, .05, .14, 8), 0, 2.78, 0);          // colar
  add(new THREE.CylinderGeometry(.19, .15, .05, 4).rotateY(Math.PI / 4), 0, 2.84, 0); // fundo da lanterna
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) add(new THREE.BoxGeometry(.022, .5, .022), sx * .125, LANTERN_Y, sz * .125); // cantoneiras
  add(new THREE.ConeGeometry(.25, .26, 4).rotateY(Math.PI / 4), 0, 3.43, 0); // telhado
  add(new THREE.CylinderGeometry(.03, .05, .06, 6), 0, 3.3, 0);            // chaminé curta
  add(new THREE.SphereGeometry(.035, 8, 6), 0, 3.6, 0);                    // pináculo
  return mergeGeometries(parts.map(g => g.toNonIndexed()));
}

// textura da janela: caixilho escuro com 6 vidros, luz mais forte embaixo/centro (cortina nas bordas)
function windowTexture() {
  const c = document.createElement("canvas"); c.width = 64; c.height = 96;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(32, 62, 4, 32, 56, 60);
  grd.addColorStop(0, "#ffffff"); grd.addColorStop(.6, "#d8c0a0"); grd.addColorStop(1, "#7a5a40");
  g.fillStyle = grd; g.fillRect(0, 0, 64, 96);
  g.fillStyle = "rgba(60,25,15,.55)"; g.fillRect(4, 4, 9, 88); g.fillRect(51, 4, 9, 88); // cortinas
  g.fillStyle = "#151210";
  g.fillRect(0, 0, 64, 5); g.fillRect(0, 91, 64, 5); g.fillRect(0, 0, 5, 96); g.fillRect(59, 0, 5, 96); // moldura
  g.fillRect(30, 0, 4, 96); g.fillRect(0, 30, 64, 3); g.fillRect(0, 61, 64, 3);                       // travessas
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 2;
  return tx;
}

export default {
  id: "05_practical_lights",

  async setup(ctx) {
    const { world } = ctx;
    const L = world.envGroups.londres, D = world.envGroups.deserto;
    const layout = world.layout;
    const st = layout.street || { halfWidth: 4, sidewalk: 1.6 };
    // no setup ainda não há tomada: pede a altura de Londres explicitamente (o 12 publica groundHeightEnv)
    const gh = (x, z) => (world.groundHeightEnv ? world.groundHeightEnv("londres", x, z) : (world.groundHeight ? world.groundHeight(x, z) : 0)) || 0;
    const ghD = (x, z) => (world.groundHeightEnv ? world.groundHeightEnv("deserto", x, z) : (world.groundHeight ? world.groundHeight(x, z) : 0)) || 0;
    this.gh = gh;

    // ---------- lampiões ----------
    let lamps = (layout.lamps || []).slice();
    if (!lamps.length) {
      for (let z = -40; z <= 80; z += 10) { lamps.push({ x: 4.6, z }); lamps.push({ x: -4.6, z: z + 5 }); }
      layout.lamps = lamps;
    }
    const N = lamps.length;
    this.lamps = lamps.map((l, i) => { const y = l.y != null ? l.y : gh(l.x, l.z); return { x: l.x, z: l.z, y, i, pos: new THREE.Vector3(l.x, y + LANTERN_Y - .05, l.z) }; });

    const iron = new THREE.MeshStandardMaterial({ color: "#16181a", roughness: .45, metalness: .7 });
    const ironMesh = new THREE.InstancedMesh(lampIronGeometry(), iron, N);
    // vidro: aditivo, brilha sem precisar ordenar
    const glassMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, .72, .3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: true });
    const glassMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(.235, .48, .235), glassMat, N);
    // chama: HDR forte (> 1) para o bloom/tonemap
    const flameMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(14, 7.5, 2.6), fog: true });
    const flameGeo = new THREE.SphereGeometry(.045, 10, 8); flameGeo.scale(1, 1.8, 1);
    const flameMesh = new THREE.InstancedMesh(flameGeo, flameMat, N);
    const m4 = new THREE.Matrix4(), white = new THREE.Color(1, 1, 1);
    this.lamps.forEach((l, k) => {
      m4.makeTranslation(l.x, l.y, l.z); ironMesh.setMatrixAt(k, m4);
      m4.makeTranslation(l.x, l.y + LANTERN_Y, l.z); glassMesh.setMatrixAt(k, m4);
      m4.makeTranslation(l.x, l.y + LANTERN_Y - .08, l.z); flameMesh.setMatrixAt(k, m4);
      glassMesh.setColorAt(k, white); flameMesh.setColorAt(k, white);
    });
    for (const m of [ironMesh, glassMesh, flameMesh]) { m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); }
    ironMesh.castShadow = true; ironMesh.receiveShadow = true;
    ironMesh.name = "lamp_iron"; glassMesh.name = "lamp_glass"; flameMesh.name = "lamp_flame";
    L.add(ironMesh, glassMesh, flameMesh);
    this.glassMesh = glassMesh; this.flameMesh = flameMesh;

    // conjunto pequeno de PointLights reais (sem sombra), reposicionado a cada subquadro
    this.pool = [];
    for (let i = 0; i < POOL; i++) {
      const p = new THREE.PointLight(LAMP_COLOR, 0, 22, 2);
      p.castShadow = false; p.name = "practical_" + i;
      L.add(p); this.pool.push(p);
    }

    // ---------- janelas acesas: montadas no 1º update (o 10 roda depois deste setup e publica ctx.lod.windows) ----------
    this.winTex = windowTexture();
    this.wins = [];

    // ---------- carruagem: material/geom das lanternas (aplicado quando a carruagem existir) ----------
    this.cGlass = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.2, .45), fog: true });
    this.cIron = iron;

    // ---------- deserto, tomada transicao: tochas e braseiro ----------
    const fire = new THREE.Group(); fire.name = "fogo_transicao"; fire.visible = false; D.add(fire);
    const wood = new THREE.MeshStandardMaterial({ color: "#4a3020", roughness: .9 });
    const bronze = new THREE.MeshStandardMaterial({ color: "#6b4a22", roughness: .45, metalness: .8 });
    const flameA = new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 1.35, .22), fog: true, transparent: true, opacity: .9, depthWrite: false });
    const flameB = new THREE.MeshBasicMaterial({ color: new THREE.Color(12, 5.5, 1.2), fog: true });
    const spots = [
      { x: -.35, z: -1.75, h: 1.75, kind: "tocha" },   // atrás do herói, à direita da câmera
      { x: -1.7, z: -.55, h: 1.75, kind: "tocha" },    // atrás do herói, à esquerda
      { x: -.95, z: -.15, h: .55, kind: "braseiro" },  // braseiro baixo entre o herói e a tocha da esquerda
    ];
    this.fires = [];
    spots.forEach((sp, i) => {
      const g = new THREE.Group(); g.position.set(sp.x, ghD(sp.x, sp.z), sp.z);
      if (sp.kind === "tocha") {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(.03, .045, sp.h, 6), wood); pole.position.y = sp.h / 2; g.add(pole);
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(.11, .05, .16, 8, 1, true), bronze); cup.position.y = sp.h + .05; g.add(cup);
      } else {
        for (let k = 0; k < 3; k++) {
          const a = k / 3 * Math.PI * 2;
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, .62, 5), bronze);
          leg.position.set(Math.cos(a) * .17, .28, Math.sin(a) * .17); leg.rotation.set(Math.sin(a) * .3, 0, -Math.cos(a) * .3); g.add(leg);
        }
        const bowl = new THREE.Mesh(new THREE.SphereGeometry(.26, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), bronze);
        bowl.position.y = sp.h + .2; g.add(bowl);
        const coals = new THREE.Mesh(new THREE.CircleGeometry(.23, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, .9, .15) }));
        coals.rotation.x = -Math.PI / 2; coals.position.y = sp.h + .16; g.add(coals);
      }
      const top = sp.kind === "tocha" ? sp.h + .12 : sp.h + .18;
      const r = .09;
      // línguas de fogo: 1 na tocha, 4 no braseiro (cones finos com alturas diferentes)
      const tongues = sp.kind === "tocha" ? [[0, 0, 1]] : [[0, 0, 1.15], [.09, .03, .8], [-.07, .07, .7], [.02, -.09, .75]];
      const outer = new THREE.Group(), inner = new THREE.Group(); g.add(outer, inner);
      outer.position.y = inner.position.y = top;
      tongues.forEach(([x, z, h]) => {
        const o = new THREE.Mesh(new THREE.ConeGeometry(r * (h > .9 ? 1 : .75), r * 3 * h, 7), flameA); o.position.set(x, r * 1.5 * h, z); outer.add(o);
        const n = new THREE.Mesh(new THREE.ConeGeometry(r * .45, r * 1.7 * h, 7), flameB); n.position.set(x, r * .85 * h, z); inner.add(n);
      });
      const light = new THREE.PointLight(0xff7a2a, 0, 14, 2); light.position.y = top + r * 2; g.add(light);
      fire.add(g);
      this.fires.push({ g, outer, inner, light, top, r, i, kind: sp.kind });
    });
    this.fire = fire;

    world.onShot.push(c => {
      this.fire.visible = c.shotName === "transicao";
    });

    ctx.practical = {
      lamps: this.lamps.map(l => ({ x: l.x, z: l.z, y: l.y + LANTERN_Y })),
      pointLights: this.pool, fireLights: this.fires.map(f => f.light),
      windows: 0, lanternY: LANTERN_Y, color: LAMP_COLOR,
      flicker: flick,
    };
    ctx.stats.practical_lamps = N;
    ctx.stats.practical_pool = POOL;

    // ---------- palcos (13) ----------
    this.palco = [];
    if (ctx.palcos) {
      RectAreaLightUniformsLib.init();
      for (const [env, P] of Object.entries(ctx.palcos)) for (const sp of P.praticas || []) this.addPalco(ctx, env, sp);
    }
    ctx.practical.addPalco = (env, sp) => this.addPalco(ctx, env, sp);
    ctx.stats.practical_palco = this.palco.length;
  },

  // luminária + luz de um palco. Devolve {group, light, sp}
  addPalco(ctx, env, sp) {
    const grp = ctx.world.envGroups[env]; if (!grp) return null;
    if (!this._rectInit) { RectAreaLightUniformsLib.init(); this._rectInit = true; }
    const g = new THREE.Group(); g.name = "pratica_" + sp.tipo; grp.add(g);
    const cor = new THREE.Color(sp.cor || "#ffe0b0"), I = sp.intensidade ?? 2;
    const pos = new THREE.Vector3(...sp.pos), alvo = new THREE.Vector3(...(sp.alvo || [sp.pos[0], 0, sp.pos[2]]));
    const metal = new THREE.MeshStandardMaterial({ color: sp.corCupula || "#2a2c2e", roughness: .4, metalness: .7, side: THREE.DoubleSide });
    const emis = k => new THREE.MeshBasicMaterial({ color: cor.clone().multiplyScalar(k), fog: false });
    const cordTo = top => { const len = top - pos.y; if (len <= .01) return; const c = new THREE.Mesh(new THREE.CylinderGeometry(.004, .004, len, 4), new THREE.MeshStandardMaterial({ color: "#111", roughness: .8 })); c.position.set(pos.x, pos.y + len / 2, pos.z); g.add(c); };
    const lathe = (pts, n = 24) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n);
    let light = null, kind = sp.tipo;
    const spot = (angle, pen, dist) => {
      const l = new THREE.SpotLight(cor, I, dist, angle, pen, 2); l.position.copy(pos); l.target.position.copy(alvo);
      if (sp.sombra) { l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -.0006; l.shadow.normalBias = .02; l.shadow.camera.near = .1; l.shadow.camera.far = dist || 12; }
      g.add(l, l.target); return l;
    };
    if (kind === "pendente" || kind === "lampada") {
      const forma = kind === "lampada" ? "nua" : (sp.forma || "cupula");
      cordTo(pos.y + (sp.fio ?? (forma === "globo" ? .6 : .7)));
      if (forma === "cupula") { const sh = new THREE.Mesh(lathe([[.03, .12], [.06, .11], [.16, .04], [.2, -.02], [.205, -.03]]), metal); sh.position.copy(pos); sh.castShadow = true; g.add(sh); }
      if (forma === "cone") { const sh = new THREE.Mesh(lathe([[.025, .1], [.04, .1], [.17, -.05], [.18, -.06]]), metal); sh.position.copy(pos); sh.castShadow = true; g.add(sh); }
      if (forma === "globo") { const gl = new THREE.Mesh(new THREE.SphereGeometry(.13, 20, 14), emis(2.2)); gl.position.copy(pos).y -= .05; g.add(gl); const cap = new THREE.Mesh(new THREE.CylinderGeometry(.04, .05, .05, 12), new THREE.MeshStandardMaterial({ color: "#b08a40", metalness: .9, roughness: .3 })); cap.position.copy(pos).y += .08; g.add(cap); }
      if (forma !== "globo") { const b = new THREE.Mesh(new THREE.SphereGeometry(.035, 12, 8), emis(14)); b.position.copy(pos).y -= .02; g.add(b); }
      if (sp.sombra || forma === "cupula" || forma === "cone") light = spot(forma === "globo" || forma === "nua" ? 1.35 : 1.05, .65, sp.alcance ?? 6);
      else { light = new THREE.PointLight(cor, I, sp.alcance ?? 6, 2); light.position.copy(pos); g.add(light); }
    } else if (kind === "industrial") {
      cordTo(pos.y + (sp.fio ?? 1.2));
      const sh = new THREE.Mesh(lathe([[.05, .2], [.1, .18], [.32, .02], [.4, -.1], [.41, -.11]], 28), new THREE.MeshStandardMaterial({ color: sp.corCupula || "#3a4a44", roughness: .45, metalness: .6, side: THREE.DoubleSide }));
      sh.position.copy(pos); sh.castShadow = true; g.add(sh);
      const b = new THREE.Mesh(new THREE.CircleGeometry(.3, 20), emis(6)); b.rotation.x = Math.PI / 2; b.position.copy(pos).y -= .06; g.add(b);
      light = spot(1.15, .55, sp.alcance ?? 14);
    } else if (kind === "fluorescente") {
      const L = sp.comprimento ?? 1.2;
      const box = new THREE.Mesh(new THREE.BoxGeometry(L + .06, .05, .16), new THREE.MeshStandardMaterial({ color: "#d8d8d4", roughness: .5, metalness: .3 })); box.position.copy(pos); g.add(box);
      for (const dz of [-.035, .035]) { const tb = new THREE.Mesh(new THREE.CylinderGeometry(.013, .013, L, 8), emis(4)); tb.rotation.z = Math.PI / 2; tb.position.set(pos.x, pos.y - .035, pos.z + dz); g.add(tb); }
      light = new THREE.RectAreaLight(cor, I * 4, L, .12); light.position.set(pos.x, pos.y - .05, pos.z); light.lookAt(pos.x, 0, pos.z); g.add(light);
    } else if (kind === "softbox") {
      const w = sp.w ?? 1, h = sp.h ?? 1.3;
      const head = new THREE.Group(); head.position.copy(pos); head.lookAt(alvo); g.add(head);
      const fab = new THREE.MeshStandardMaterial({ color: "#151517", roughness: .9 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(w + .06, h + .06, .32), fab); body.position.z = -.16; head.add(body);
      const dif = new THREE.Mesh(new THREE.PlaneGeometry(w, h), emis(Math.min(6, I * .55))); dif.position.z = .005; head.add(dif);
      if (sp.tripe) { // tripé até o chão
        const st = new THREE.MeshStandardMaterial({ color: "#1c1c1e", roughness: .45, metalness: .6 });
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(.015, .018, pos.y, 8), st); pole.position.set(pos.x, pos.y / 2, pos.z); g.add(pole);
        for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2; const leg = new THREE.Mesh(new THREE.CylinderGeometry(.01, .01, .6, 6), st); leg.position.set(pos.x + Math.cos(a) * .22, .2, pos.z + Math.sin(a) * .22); leg.rotation.set(Math.sin(a) * .9, 0, -Math.cos(a) * .9); g.add(leg); }
      }
      light = new THREE.RectAreaLight(cor, I, w, h); light.position.copy(pos); light.lookAt(alvo); g.add(light);
    } else if (kind === "luminaria") { // de bancada: base, dois braços, cúpula apontando para o alvo
      const st = new THREE.MeshStandardMaterial({ color: sp.corCupula || "#2a4a3a", roughness: .4, metalness: .5 });
      const base = new THREE.Mesh(new THREE.CylinderGeometry(.08, .09, .025, 20), st); base.position.set(pos.x, (sp.baseY ?? 0) + .012, pos.z); g.add(base);
      const j1 = base.position.clone().add(new THREE.Vector3(0, .3, 0)), dir = alvo.clone().sub(pos).normalize();
      const arm = (a, b) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, a.distanceTo(b), 6), st); m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); g.add(m); };
      arm(base.position, j1); arm(j1, pos);
      const sh = new THREE.Mesh(lathe([[.02, .06], [.03, .06], [.08, -.04], [.085, -.05]]), st); sh.position.copy(pos); sh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir); sh.castShadow = true; g.add(sh);
      const b = new THREE.Mesh(new THREE.SphereGeometry(.025, 10, 8), emis(14)); b.position.copy(pos).addScaledVector(dir, .01); g.add(b);
      light = spot(.75, .5, sp.alcance ?? 4);
    }
    g.traverse(o => { if (o.isLight) o.userData.noCull = true; });
    const item = { env, group: g, light, sp, base: light ? light.intensity : 0 };
    this.palco.push(item);
    return item;
  },

  // janelas: usa os vãos do módulo 10 (ctx.lod.windows, já em coordenadas de mundo, no recuo da vidraça);
  // sem o 10, usa a mesma grade (andares de 3,1 m, colunas ~2,1 m) direto do layout
  buildWindows(ctx) {
    this.winBuilt = true;
    const world = ctx.world, layout = world.layout, st = layout.street || { halfWidth: 4, sidewalk: 1.6 };
    const gh = (x, z) => (world.groundHeightEnv ? world.groundHeightEnv("londres", x, z) : (world.groundHeight ? world.groundHeight(x, z) : 0)) || 0;
    const rnd = ctx.rng(5051), wins = [];
    const pick = (ground, door) => {
      const lit = rnd() < (door ? .45 : ground ? .7 : .5);
      if (!lit) return { lit, col: new THREE.Color(.012, .015, .02) };
      const k = 1.2 + rnd() * 2.2, warm = rnd();
      return { lit, col: warm < .8 ? new THREE.Color(1.0 * k, .58 * k, .26 * k) : new THREE.Color(1.0 * k, .78 * k, .5 * k) };
    };
    const src = ctx.lod && ctx.lod.windows && ctx.lod.windows.length ? ctx.lod.windows : null;
    if (src) {
      for (const w of src) {
        const { lit, col } = pick(w.floor === 0, w.door);
        if (!lit) continue;                           // o 10 já tem vidro escuro: só acrescenta as acesas
        const nx = w.nx || 0, nz = w.nz || 0;
        wins.push({ x: w.x - nx * .012, y: w.y, z: w.z - nz * .012, ry: Math.atan2(nx, nz), w: w.w * .96, h: w.h * .96, col, lit });
      }
    } else {
      const minX = st.halfWidth + st.sidewalk - .6;
      for (const b of layout.buildings || []) {
        if (Math.abs(b.x) < minX) continue;
        const side = Math.sign(b.x), fx = b.x - side * (b.w / 2 + .03), base = gh(fx, b.z);
        const floors = Math.max(1, Math.floor((b.h - .8) / 3.1)), cols = Math.max(1, Math.floor(b.d / 2.1)), pitch = b.d / cols;
        for (let f = 0; f < floors; f++) {
          const ground = f === 0, wh = ground ? 1.9 : 1.45, ww = ground ? 1.25 : .82, cy = ground ? 1.35 : 3.1 * f + 1.75;
          if (cy + wh / 2 > b.h - .4) break;
          for (let c = 0; c < cols; c++) {
            if (ground && rnd() < .3) continue;
            const { lit, col } = pick(ground, false);
            wins.push({ x: fx, y: base + cy, z: b.z - b.d / 2 + pitch * (c + .5), ry: side > 0 ? -Math.PI / 2 : Math.PI / 2, w: ww, h: wh, col, lit });
          }
        }
      }
    }
    this.wins = wins;
    ctx.stats.practical_windows_lit = wins.filter(w => w.lit).length;
    ctx.stats.practical_windows_src = src ? "lod10" : "grade05";
    if (ctx.practical) ctx.practical.windows = wins.length;
    if (!wins.length) return;
    const wMat = new THREE.MeshBasicMaterial({ map: this.winTex, fog: true });
    // longe (> ~30 m) o 10 troca a fachada por caixas com a janela no plano da parede: empurra a vidraça
    // acesa 0,25 m na direção da câmera (mesmo pixel na tela, só muda a profundidade) para não sumir atrás
    wMat.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>
        { float L = length(mvPosition.xyz); float k = .25 * smoothstep(26., 33., L);
          mvPosition.xyz *= (L - k) / L; gl_Position = projectionMatrix * mvPosition; }`);
    };
    const wMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), wMat, wins.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    wins.forEach((w, k) => {
      q.setFromAxisAngle(up, w.ry); sc.set(w.w, w.h, 1); p.set(w.x, w.y, w.z);
      m4.compose(p, q, sc); wMesh.setMatrixAt(k, m4); wMesh.setColorAt(k, w.col);
    });
    wMesh.instanceMatrix.needsUpdate = true; wMesh.computeBoundingSphere(); wMesh.name = "windows_lit";
    world.envGroups.londres.add(wMesh);
    this.wMesh = wMesh;
  },

  decorateCarriage(ctx, car) {
    const mounts = car.userData.lanternMounts;
    if (mounts && mounts.length) {                    // o 12 deixa suportes prontos nos cantos da frente
      car.userData.lanterns05 = mounts.slice(0, 2).map(m => { const g = this.makeCarLantern(); g.position.y = .05; m.add(g); return g; });
      return;
    }
    car.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(car.matrixWorld).invert();
    const box = new THREE.Box3(), tmp = new THREE.Box3();
    car.traverse(o => {
      if (!o.isMesh || !o.geometry) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      tmp.copy(o.geometry.boundingBox).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      box.union(tmp);
    });
    if (box.isEmpty()) box.set(new THREE.Vector3(-.8, 0, -1.5), new THREE.Vector3(.8, 2, 1.5));
    const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const longZ = size.z >= size.x;
    const lanterns = [];
    for (const s of [-1, 1]) {
      const g = new THREE.Group();
      const along = .3, y = box.min.y + size.y * .62;
      if (longZ) g.position.set(s * (size.x / 2 + .07) + c.x, y, c.z + size.z * along);
      else g.position.set(c.x + size.x * along, y, s * (size.z / 2 + .07) + c.z);
      g.add(this.makeCarLantern()); car.add(g); lanterns.push(g);
    }
    car.userData.lanterns05 = lanterns;
  },

  makeCarLantern() {
    const g = new THREE.Group(); g.name = "carriage_lantern";
    const glass = new THREE.Mesh(new THREE.BoxGeometry(.13, .2, .13), this.cGlass); g.add(glass);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(.12, .1, 4).rotateY(Math.PI / 4), this.cIron); cap.position.y = .15; g.add(cap);
    const bot = new THREE.Mesh(new THREE.BoxGeometry(.15, .03, .15), this.cIron); bot.position.y = -.11; g.add(bot);
    const fl = new THREE.Mesh(new THREE.SphereGeometry(.03, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(16, 8.5, 3) })); fl.scale.y = 1.7; g.add(fl);
    return g;
  },

  update(ctx) {
    const env = ctx.shot.env, time = ctx.time;
    if (ctx.palcos?.[env]) { // palco do 13: só as luminárias dele (as de Londres ficam escondidas no grupo de Londres)
      const k = ctx.shot.praticas ?? 1;
      for (const it of this.palco) if (it.env === env && it.light) {
        const fl = it.sp.tipo === "lampada" ? flick(time, 7) : 1;
        it.light.intensity = it.base * k * fl;
      }
      ctx.stats.practical_active = this.palco.filter(it => it.env === env).length;
      return;
    }
    if (env === "deserto") {
      if (ctx.shotName !== "transicao") return;
      const dusk = .35 + .65 * Math.min(1, ctx.t * 1.3);  // anoitece: o fogo pesa mais no fim
      for (const f of this.fires) {
        const k = fireFlick(time, f.i);
        f.light.intensity = (f.kind === "tocha" ? 4.5 : 6) * dusk * k;
        f.light.position.y = f.top + f.r * 2 + .04 * Math.sin(time * 11 + f.i);
        f.outer.scale.set(1 + .08 * Math.sin(time * 15 + f.i), k, 1 + .08 * Math.cos(time * 13 + f.i));
        f.inner.scale.set(1, 1 + .25 * (k - 1), 1);
        f.outer.children.forEach((o, j) => { o.scale.y = 1 + .22 * Math.sin(time * (11 + j * 3.7) + j * 2 + f.i); });
        f.outer.rotation.y = time * 2 + f.i;
      }
      return;
    }

    // ---------- Londres ----------
    if (!this.winBuilt) this.buildWindows(ctx);
    const cam = ctx.camera;
    const fwd = new THREE.Vector3(); cam.getWorldDirection(fwd);
    const probe = cam.position.clone().addScaledVector(fwd, 4);

    // chama e vidro tremulando (todos os lampiões)
    const col = this._c || (this._c = new THREE.Color());
    for (const l of this.lamps) {
      const k = flick(time, l.i);
      col.setRGB(k, k * (.97 + .03 * k), k * k); this.flameMesh.setColorAt(l.i, col);
      col.setScalar(.85 + .15 * k); this.glassMesh.setColorAt(l.i, col);
    }
    this.flameMesh.instanceColor.needsUpdate = true; this.glassMesh.instanceColor.needsUpdate = true;

    // carruagem (tomada lama): 2 lanternas e 2 luzes do conjunto
    let reserved = 0;
    const car = ctx.world.carriage;
    if (car && car.visible !== false && (ctx.shot.carriage || ctx.shotName === "lama")) {
      if (!car.userData.lanterns05) this.decorateCarriage(ctx, car);
      car.updateMatrixWorld(true);
      const lan = car.userData.lanterns05;
      for (let j = 0; j < 2 && j < lan.length; j++) {
        const p = this.pool[POOL - 1 - j];
        lan[j].getWorldPosition(p.position);
        p.intensity = 2.2 * flick(time, 50 + j); p.distance = 10;
        reserved++;
      }
    }

    // escolhe os lampiões mais próximos de um ponto à frente da câmera
    const n = POOL - reserved;
    const ds = this._ds || (this._ds = this.lamps.map(l => ({ l, d: 0 })));
    for (const e of ds) e.d = e.l.pos.distanceTo(probe);
    ds.sort((a, b) => a.d - b.d);
    const cut = ds[Math.min(n, ds.length - 1)].d;   // distância do primeiro que ficou de fora
    for (let j = 0; j < n; j++) {
      const p = this.pool[j], e = ds[j];
      if (!e) { p.intensity = 0; continue; }
      p.position.copy(e.l.pos);
      p.distance = 22;
      const fade = ds.length > n ? THREE.MathUtils.smoothstep(cut - e.d, 0, 4) : 1; // some suave antes de trocar de lampião
      p.intensity = LAMP_I * flick(time, e.l.i) * fade;
    }
    let on = 0; for (const p of this.pool) if (p.intensity > 0.01) on++;
    ctx.stats.practical_active = on;
  },
};

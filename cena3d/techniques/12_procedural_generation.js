// 12 Procedural generation: gera o mundo de forma determinística (seed fixo) e publica o layout.
// Roda PRIMEIRO. Publica:
//   world.ground.deserto / .londres  (meshes "ground_deserto"/"ground_londres", UVs em metros, vertexColors, receiveShadow)
//   world.groundHeight(x,z)          (responde pelo ambiente da tomada atual: ctx.shot?.env; sem tomada = deserto)
//   world.groundHeight.deserto(x,z) / .londres(x,z) e world.groundHeightEnv(env,x,z)  (para usar no setup, sem tomada)
//   world.layout: street, buildings, lamps, palms, pool, palace, oasis, flat
//   world.people (pessoas por tomada, mostradas/escondidas no onShot), world.servant, world.carriage
import * as THREE from "three";

const SEED = 9292;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const lerp = (a, b, k) => a + (b - a) * k;

// ---------- ruído de valor 2D com permutação semeada + fBm ----------
function makeNoise(rand) {
  const p = new Uint8Array(512), v = new Float32Array(256);
  for (let i = 0; i < 256; i++) { p[i] = i; v[i] = rand(); }
  for (let i = 255; i > 0; i--) { const j = (rand() * (i + 1)) | 0; const t = p[i]; p[i] = p[j]; p[j] = t; }
  for (let i = 0; i < 256; i++) p[i + 256] = p[i];
  const h = (x, y) => v[p[(p[x & 255] + y) & 511]];
  const noise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), w = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
    const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
    return lerp(lerp(a, b, u), lerp(c, d, u), w); // 0..1
  };
  const fbm = (x, y, oct = 4) => { let s = 0, a = .5, f = 1, n = 0; for (let i = 0; i < oct; i++) { s += a * noise(x * f + i * 17.3, y * f - i * 9.1); n += a; a *= .5; f *= 2.03; } return s / n; };
  return { noise, fbm };
}

export default {
  id: "12_procedural_generation",
  async setup(ctx) {
    const t0 = performance.now();
    const W = ctx.world, L = W.layout;
    const N = makeNoise(ctx.rng(SEED));

    // =====================================================================
    // (1) DESERTO
    // =====================================================================
    const pool = { x: -3, z: -5, w: 6, d: 3, y: 0 };                 // espelho d'água (w em x, d em z)
    const palace = { x: -3, z: -12.5, w: 16, d: 5, h: 6.2, y: 0,    // colunata atrás do espelho d'água
                     columns: 9, colSpacing: 1.9, colRadius: .28, facing: "+z", steps: 3 };
    const oasis = { x: -30, z: -42, r: 9, y: -.6 };                  // oásis distante (depressão com palmeiras)
    const flat = { cx: 0, cz: -2, r0: 9, r1: 22,                      // círculo plano em volta do herói
                   rect: { x0: -13, x1: 6, z0: -18, z1: 2, blend: 11 } };

    // duna transversal com crista assimétrica: barlavento suave, sota-vento íngreme (vento ~ +x)
    const WX = .94, WZ = .34;
    const duneProfile = f => {
      const c = .72;
      if (f < c) { const a = f / c; return .6 * a + .4 * (1 - (1 - a) * (1 - a)); } // sobe devagar, crista com quina
      const b = (f - c) / (1 - c); return Math.pow(1 - b, 1.8);                   // face de deslizamento íngreme
    };
    function duneRaw(x, z) {
      const along = x * WX + z * WZ, across = -x * WZ + z * WX;
      const warp = N.fbm(x * .011 + 3.1, z * .011 - 7.7, 3) * 2 - 1;
      const s1 = along / 36 + 1.1 * warp + .22 * Math.sin(across / 47);
      const f1 = s1 - Math.floor(s1);
      const amp1 = 5.2 * (.35 + .9 * N.fbm(across * .018 + 5, along * .008 - 2, 3));
      const warp2 = N.fbm(x * .04 - 11, z * .04 + 4, 2) * 2 - 1;
      const s2 = (x * .99 + z * .14) / 11.5 + .8 * warp2;
      const f2 = s2 - Math.floor(s2);
      const amp2 = .75 * N.fbm(x * .03 + 9, z * .03, 2);
      const big = (N.fbm(x * .004 + 1, z * .004 + 2, 3) - .45) * 10;
      const detail = (N.fbm(x * .09, z * .09, 3) - .5) * .5;
      const r = Math.hypot(x, z), grow = 1 + clamp((r - 30) / 140, 0, 1.2);
      return (amp1 * duneProfile(f1) + amp2 * duneProfile(f2)) * grow + Math.max(big, -2) + detail;
    }
    function flatMask(x, z) {
      const rc = Math.hypot(x - flat.cx, z - flat.cz);
      const mc = 1 - smooth(flat.r0, flat.r1, rc);
      const R = flat.rect, dx = Math.max(R.x0 - x, 0, x - R.x1), dz = Math.max(R.z0 - z, 0, z - R.z1);
      const mr = 1 - smooth(0, R.blend, Math.hypot(dx, dz));
      return Math.max(mc, mr);
    }
    function hDeserto(x, z) {
      let h = duneRaw(x, z);
      const m = flatMask(x, z);
      h = lerp(h, 0, m);
      const mo = 1 - smooth(oasis.r, oasis.r + 12, Math.hypot(x - oasis.x, z - oasis.z));
      return lerp(h, oasis.y, mo);
    }

    // malha com espaçamento variável (densa no centro, ~0,9 m; ~9 m na borda)
    {
      const HALF = 270, SEG = 170, A = .25;
      const map = u => HALF * (A * u + (1 - A) * u * u * u);
      const nV = (SEG + 1) * (SEG + 1);
      const pos = new Float32Array(nV * 3), uv = new Float32Array(nV * 2), col = new Float32Array(nV * 3);
      const cT = new THREE.Color("#c4925c"), cC = new THREE.Color("#ebcb93"), cF = new THREE.Color("#dcbb84"), tmp = new THREE.Color();
      let k = 0;
      for (let j = 0; j <= SEG; j++) {
        const z = map(j / SEG * 2 - 1);
        for (let i = 0; i <= SEG; i++, k++) {
          const x = map(i / SEG * 2 - 1), y = hDeserto(x, z);
          pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
          uv[k * 2] = x; uv[k * 2 + 1] = -z; // metros
          const m = flatMask(x, z);
          const hn = clamp((y + 1) / 8, 0, 1), nz = N.noise(x * .15, z * .15);
          tmp.copy(cT).lerp(cC, clamp(hn * .9 + (nz - .5) * .25, 0, 1)).lerp(cF, m * .85);
          col[k * 3] = tmp.r; col[k * 3 + 1] = tmp.g; col[k * 3 + 2] = tmp.b;
        }
      }
      const idx = new Uint32Array(SEG * SEG * 6); let q = 0;
      for (let j = 0; j < SEG; j++) for (let i = 0; i < SEG; i++) {
        const a = j * (SEG + 1) + i, b = a + SEG + 1;
        idx[q++] = a; idx[q++] = b; idx[q++] = a + 1; idx[q++] = b; idx[q++] = b + 1; idx[q++] = a + 1;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
      geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
      geo.setIndex(new THREE.BufferAttribute(idx, 1));
      geo.computeVertexNormals(); geo.computeBoundingSphere();
      const mat = new THREE.MeshStandardMaterial({ color: "#ffffff", vertexColors: true, roughness: .93, metalness: 0 });
      replaceGround(ctx, "deserto", new THREE.Mesh(geo, mat));
      ctx.stats.proc_desert_tris = idx.length / 3;
    }

    // palmeiras: em volta do espelho d'água, flanqueando o palácio, oásis distante e algumas soltas
    const R = ctx.rng(SEED + 1), palms = [];
    const addPalm = (x, z, s) => palms.push({ x: +x.toFixed(2), z: +z.toFixed(2), y: +hDeserto(x, z).toFixed(3), s: +s.toFixed(2),
      rot: +(R() * Math.PI * 2).toFixed(3), lean: +(.05 + R() * .18).toFixed(3), leanDir: +(R() * Math.PI * 2).toFixed(3) });
    [[-7.1, -3.6], [-7.4, -6.9], [5.6, -7.4], [1.5, -16.8], [-10.8, -11.5], [6.6, -12.2], [-12.5, -6], [7.5, -3.6], [-7.5, -17]]
      .forEach(([x, z]) => addPalm(x + (R() - .5) * .5, z + (R() - .5) * .5, .85 + R() * .45));
    for (let i = 0; i < 14; i++) { const a = R() * Math.PI * 2, r = 2 + R() * (oasis.r + 2); addPalm(oasis.x + Math.cos(a) * r, oasis.z + Math.sin(a) * r, .8 + R() * .5); }
    for (let i = 0; i < 7; i++) { const a = R() * Math.PI * 2, r = 4 + R() * 7; addPalm(38 + Math.cos(a) * r, -55 + Math.sin(a) * r, .8 + R() * .5); }
    for (let i = 0; i < 10; i++) { const a = R() * Math.PI * 2, r = 26 + R() * 60; addPalm(Math.cos(a) * r, Math.sin(a) * r, .7 + R() * .5); }
    Object.assign(L, { palms, pool, palace, oasis, flat });

    // =====================================================================
    // (2) LONDRES: rua de paralelepípedo ao longo de z
    // =====================================================================
    const street = { halfWidth: 4, sidewalk: 1.6, z0: -40, z1: 80, faceX: 5.6, curb: .15, crown: .07,
                     gutterX: 3.6, gutterDepth: .025, sidewalkSlope: .02 };
    Object.assign(L.street, street);
    function hLondres(x, z) {
      const ax = Math.abs(x);
      if (ax < street.gutterX) return street.crown * (1 - (ax / street.gutterX) ** 2);
      if (ax < street.halfWidth) return -street.gutterDepth * Math.sin(Math.PI * (ax - street.gutterX) / (street.halfWidth - street.gutterX));
      if (ax < street.faceX) return street.curb + street.sidewalkSlope * (ax - street.halfWidth) / street.sidewalk;
      return street.curb + street.sidewalkSlope;
    }
    {
      const Z0 = -62, Z1 = 102, ZS = 82;
      const cRoad = new THREE.Color("#55555b"), cGut = new THREE.Color("#3a3a3f"), cCurb = new THREE.Color("#8d8b86"), cSide = new THREE.Color("#706d68");
      const pos = [], uv = [], col = [], zone = [], idx = [];
      // polilinha: lista de {x,y,u}; zoneFn(x) -> [zona, cor]; want: normal desejada (para acertar o sentido dos triângulos)
      function strip(pts, zoneOf, want) {
        const base = pos.length / 3, n = pts.length;
        for (let j = 0; j <= ZS; j++) {
          const z = Z0 + (Z1 - Z0) * j / ZS;
          for (const p of pts) {
            const [zn, c] = zoneOf(p); const n2 = N.noise(p.x * .7 + 50, z * .7) * .12 - .06;
            pos.push(p.x, p.y, z); uv.push(p.u, -z); zone.push(zn);
            col.push(c.r * (1 + n2), c.g * (1 + n2), c.b * (1 + n2));
          }
        }
        // sentido: testa o primeiro quad
        const e1 = new THREE.Vector3(pts[1].x - pts[0].x, pts[1].y - pts[0].y, 0), e2 = new THREE.Vector3(0, 0, (Z1 - Z0) / ZS);
        const flip = new THREE.Vector3().crossVectors(e1, e2).dot(want) > 0; // e1 x e2 é a normal de (a, a+1, b)
        for (let j = 0; j < ZS; j++) for (let i = 0; i < n - 1; i++) {
          const a = base + j * n + i, b = a + n;
          if (flip) idx.push(a, a + 1, b, a + 1, b + 1, b); else idx.push(a, b, a + 1, b, b + 1, a + 1);
        }
      }
      const up = new THREE.Vector3(0, 1, 0);
      const roadZone = p => Math.abs(p.x) >= street.gutterX - .001 ? [1, cGut] : [0, cRoad];
      const road = [];
      const xsR = [];
      for (let x = -4; x <= -3.6001; x += .1) xsR.push(x);
      for (let x = -3.6; x <= 3.6001; x += .4) xsR.push(x);
      for (let x = 3.7; x <= 4.0001; x += .1) xsR.push(x);
      for (const x of xsR) road.push({ x: +x.toFixed(3), y: hLondres(x * .99999, 0), u: x });
      strip(road, roadZone, up);
      for (const s of [-1, 1]) {
        const gx = s * street.halfWidth;
        // meio-fio (face vertical) com quina chanfrada
        strip([{ x: gx, y: 0, u: s * 4 }, { x: gx, y: street.curb, u: s * (4 + street.curb) }],
          () => [2, cCurb], new THREE.Vector3(-s, 0, 0));
        // calçada + base dos prédios (meio-fio de granito nos primeiros 0,3 m)
        const xs = [4, 4.3, 4.31, 5.6, 8, 14, 40];
        strip(xs.map(ax => ({ x: s * ax, y: hLondres(s * Math.max(4.0001, Math.min(ax, 5.59)), 0), u: s * ax })),
          p => Math.abs(p.x) <= 4.305 ? [2, cCurb] : [3, cSide], up);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
      geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
      geo.setAttribute("zone", new THREE.Float32BufferAttribute(zone, 1)); // 0 pedra da rua, 1 sarjeta, 2 meio-fio, 3 calçada
      geo.setIndex(idx); geo.computeVertexNormals(); geo.computeBoundingSphere();
      const mat = new THREE.MeshStandardMaterial({ color: "#ffffff", vertexColors: true, roughness: .62, metalness: 0 });
      replaceGround(ctx, "londres", new THREE.Mesh(geo, mat));
      ctx.stats.proc_london_tris = idx.length / 3;
    }

    // casas geminadas por subdivisão de lotes: quarteirões de 24 a 44 m separados por becos; cada quarteirão
    // é dividido ao meio recursivamente até lotes de 5 a 8 m de frente
    const RB = ctx.rng(SEED + 2), buildings = [];
    const palette = ["#7b4a3a", "#8a5a44", "#6e6258", "#9a8f7e", "#5d4a40", "#a39883", "#6b3f33", "#807569"];
    function split(z0, z1, out) {
      const len = z1 - z0;
      if (len <= 8.0001) { out.push([z0, z1]); return; }
      const k = Math.ceil(len / 8), kl = Math.floor(k / 2), kr = k - kl;
      const lo = Math.max(5 * kl, len - 8 * kr), hi = Math.min(8 * kl, len - 5 * kr);
      const m = lo <= hi ? lerp(lo, hi, .25 + RB() * .5) : len / 2;
      split(z0, z0 + m, out); split(z0 + m, z1, out);
    }
    for (const side of [-1, 1]) {
      let z = -48 + side * 3;
      let blockId = 0;
      while (z < 90) {
        const bl = 24 + RB() * 20, z1 = Math.min(z + bl, 96);
        const lots = []; split(z, z1, lots);
        const setback = RB() * .35, baseH = 9 + RB() * 6, roof = RB() < .5 ? "mansarda" : (RB() < .5 ? "plano" : "duas_aguas");
        const colorA = palette[(RB() * palette.length) | 0];
        for (const [a, b] of lots) {
          const front = b - a, depth = 9 + RB() * 3, sb = setback + (RB() - .5) * .12;
          const h = clamp(baseH + (RB() - .5) * 2.5, 9, 15), faceX = street.faceX + Math.max(0, sb);
          buildings.push({
            x: +(side * (faceX + depth / 2)).toFixed(3), z: +((a + b) / 2).toFixed(3),
            w: +depth.toFixed(3), d: +front.toFixed(3), h: +h.toFixed(2), y: hLondres(side * 6, 0),
            side, faceX: +faceX.toFixed(3), front: +front.toFixed(3), depth: +depth.toFixed(3), z0: +a.toFixed(3), z1: +b.toFixed(3),
            floors: Math.max(3, Math.round(h / 3.2)), roof, block: side * 100 + blockId,
            color: RB() < .7 ? colorA : palette[(RB() * palette.length) | 0], bay: RB() < .35, door: RB() < .5 ? 0 : 1,
            seed: (RB() * 1e6) | 0,
          });
        }
        blockId++;
        z = z1 + 2.2 + RB() * 1.2; // beco
      }
    }
    // lampiões a cada 12 m alternando lados, na calçada perto do meio-fio
    const lamps = [];
    for (let i = 0, z = -36; z <= 78; z += 12, i++) { const side = i % 2 ? 1 : -1; lamps.push({ x: side * 4.4, z, y: hLondres(side * 4.4, z), side, h: 3.6 }); }
    L.buildings = buildings; L.lamps = lamps;

    // ---------- altura do chão: pelo ambiente da tomada ----------
    const gh = (x, z) => { const e = ctx.shot && ctx.shot.env; if (e === "londres") return hLondres(x, z); if (!e || e === "deserto") return hDeserto(x, z); return (W.extraGround && W.extraGround[e]) ? W.extraGround[e](x, z) : 0; };
    gh.deserto = hDeserto; gh.londres = hLondres;
    W.groundHeight = gh;
    W.groundHeightEnv = (env, x, z) => (env === "londres" ? hLondres(x, z) : env === "deserto" ? hDeserto(x, z) : (W.extraGround && W.extraGround[env]) ? W.extraGround[env](x, z) : 0);
    W.proc = { seed: SEED, noise: N, hDeserto, hLondres, flatMask };

    // =====================================================================
    // (3) PESSOAS
    // =====================================================================
    const gold = new THREE.MeshStandardMaterial({ color: "#c99a2e", metalness: .55, roughness: .38 });
    // rei: o herói do deserto ganha manto dourado e coroa simples
    {
      const king = W.heroPersons.deserto;
      king.traverse(o => { if (o.isMesh && o.name !== "head") { o.material = o.material.clone(); o.material.color.set("#b8892a"); o.material.metalness = .35; o.material.roughness = .5; } });
      const crown = new THREE.Group(); crown.name = "crown";
      const band = new THREE.Mesh(new THREE.CylinderGeometry(.115, .12, .07, 16, 1, true), gold); band.material.side = THREE.DoubleSide; crown.add(band);
      for (let i = 0; i < 7; i++) {
        const a = i / 7 * Math.PI * 2, sp = new THREE.Mesh(new THREE.ConeGeometry(.022, .08, 5), gold);
        sp.position.set(Math.cos(a) * .11, .07, Math.sin(a) * .11); crown.add(sp);
      }
      crown.position.y = 1.67; crown.traverse(o => { if (o.isMesh) o.castShadow = true; }); king.add(crown);
      const sash = new THREE.Mesh(new THREE.CylinderGeometry(.125, .14, .07, 14), new THREE.MeshStandardMaterial({ color: "#7a1f2b", roughness: .7 }));
      sash.position.y = .9; sash.castShadow = true; king.add(sash);
    }
    const people = [];
    const tag = (g, shots, env) => { g.userData.shots = shots; g.userData.env = env; g.visible = false; W.envGroups[env].add(g); people.push(g); return g; };

    // servo que segura o cabo do guarda-sol herói (o core põe o guarda-sol 0,55 m atrás/à esquerda)
    const servant = makeHolder(ctx, { coat: "#d9cbb0", skin: "#8a5a3a" });
    servant.userData.isServant = true;
    tag(servant, ["rei", "cortejo", "um"], "deserto");
    W.servant = servant;

    // cortejo: fila de nobres e servos atrás e à direita do rei, cada um com guarda-sol menor
    const RP = ctx.rng(SEED + 3), cortejo = [];
    const robes = ["#2f5d8a", "#7a2a3a", "#e6dcc6", "#3f6b4a", "#d8ccb0", "#5a3f7a", "#e9e1cf", "#8a5a2a"];
    const paraCols = ["#e2a63b", "#2f7a6b", "#b8323c", "#e9d9a8", "#3a5ea8", "#c9a227", "#7a2a6a", "#e2a63b"];
    const nC = 7;
    for (let i = 0; i < nC; i++) {
      const x = 1.6 + .22 * i + (RP() - .5) * .25, z = -1.3 - 1.45 * i + (RP() - .5) * .2;
      const noble = i % 2 === 0;
      const p = ctx.makePerson({ coat: robes[i % robes.length], skin: ["#a8774f", "#8a5a3a", "#b8865c"][i % 3], robe: true, hat: false });
      const g = new THREE.Group(); g.add(p);
      const u = ctx.makeUmbrella({ color: paraCols[i], style: "parasol", radius: noble ? 1.2 : .95 });
      const s = noble ? .62 : .55; u.scale.setScalar(s);
      u.position.copy(p.userData.hand).add(new THREE.Vector3(0, 2.3 * s, 0)); g.add(u);
      g.position.set(x, hDeserto(x, z), z); g.rotation.y = (RP() - .5) * .15;
      g.userData.phase = RP() * 6.28; g.userData.umbrella = u;
      g.traverse(o => { if (o.isMesh) o.castShadow = true; });
      cortejo.push(tag(g, ["cortejo"], "deserto"));
    }

    // damas de vestido longo com guarda-chuva nas calçadas de Londres (andando em +z)
    const RD = ctx.rng(SEED + 4), damas = [];
    const dress = ["#5b2a3a", "#2e3d5c", "#4a4a3a", "#6b4a2a", "#3a2a4a", "#2f4a44"];
    const umb = ["#1b1b22", "#3a1f2a", "#22283a", "#1b1b22", "#2a2a1f", "#3b2238"];
    const spots = [[-4.95, 1.5], [-4.85, 5.2], [-5.0, 9.6], [4.9, 3.4], [4.95, 7.8]];
    spots.forEach(([x, z], i) => {
      const p = ctx.makePerson({ coat: dress[i], skin: ["#e0b394", "#c8946c", "#d9a888"][i % 3], robe: true, hat: false });
      p.children[0].scale.set(1.18, 1, 1.18);
      const g = new THREE.Group(); g.add(p);
      const u = ctx.makeUmbrella({ color: umb[i], style: "classico", radius: .85 });
      u.position.copy(p.userData.hand).add(new THREE.Vector3(0, .95, 0)); u.rotation.x = .08; g.add(u);
      g.traverse(o => { if (o.isMesh) o.castShadow = true; });
      g.position.set(x, hLondres(x, z), z);
      g.userData.z0 = z; g.userData.speed = .55 + RD() * .2; g.userData.phase = RD() * 6.28; g.userData.umbrella = u;
      damas.push(tag(g, ["damas"], "londres"));
    });
    W.people = people;
    W.peopleBy = { servant, cortejo, damas };

    // =====================================================================
    // (4) CARRUAGEM (tomada lama)
    // =====================================================================
    const car = makeCarriage(ctx);
    car.visible = false; W.envGroups.londres.add(car); W.carriage = car;

    // ---------- troca de tomada ----------
    W.onShot.push(c => {
      const s = c.shot, pp = s.people || "um";
      for (const g of people) {
        let vis = g.userData.env === s.env && g.userData.shots.includes(pp);
        if (g.userData.isServant) vis = vis && s.hero.style === "parasol";
        g.visible = vis;
      }
      car.visible = !!s.carriage;
    });

    ctx.stats.proc_buildings = buildings.length; ctx.stats.proc_lamps = lamps.length; ctx.stats.proc_palms = palms.length;
    ctx.stats.proc_people = people.length; ctx.stats.proc_setup_ms = Math.round(performance.now() - t0);
  },

  update(ctx) {
    const W = ctx.world, s = ctx.shot; if (!s) return;
    const P = W.peopleBy; if (!P) return;
    // servo: mão no cabo do guarda-sol herói
    if (P.servant.visible && W.hero) {
      const u = W.hero.position, hand = P.servant.userData.hand;
      const x = u.x - hand.x, z = u.z - hand.z;
      P.servant.position.set(x, W.proc.hDeserto(x, z), z);
      P.servant.rotation.y = 0;
    }
    for (const g of P.cortejo) if (g.visible) {
      const k = Math.sin(ctx.time * 1.3 + g.userData.phase);
      g.userData.umbrella.rotation.set(.03 * k, ctx.time * .15 + g.userData.phase, .03 * Math.cos(ctx.time * 1.1 + g.userData.phase));
    }
    for (const g of P.damas) if (g.visible) {
      const z = g.userData.z0 + g.userData.speed * ctx.time;
      g.position.set(g.position.x, W.proc.hLondres(g.position.x, z) + .015 * Math.abs(Math.sin(ctx.time * 5 + g.userData.phase)), z);
      g.userData.umbrella.rotation.z = .04 * Math.sin(ctx.time * 2.5 + g.userData.phase);
    }
    const car = W.carriage;
    if (car && car.visible) {
      const t = ctx.t, heroZ = s.hero.walk ? t * 3 : 0;
      const z = heroZ + 10 - 18 * t;                  // passa pelo herói em t ~ 0,55, no sentido -z
      const x = car.userData.laneX;
      car.position.set(x, W.proc.hLondres(x, z), z);
      const d = 15 * t; // metros percorridos em relação ao chão
      for (const wh of car.userData.wheels) wh.rotation.x = -d / wh.userData.r;
      const ph = d * 2.2;
      car.userData.legs.forEach((lg, i) => { lg.rotation.x = .45 * Math.sin(ph + (i === 0 || i === 3 ? 0 : Math.PI)); });
      car.userData.horse.position.y = car.userData.horseY + .03 * Math.abs(Math.sin(ph));
      car.userData.body.rotation.z = .012 * Math.sin(ph * .5);
      car.userData.speed = 15 / (ctx.dur || 4);
    }
  },
};

// ---------- auxiliares ----------
function replaceGround(ctx, env, mesh) {
  const old = ctx.world.ground[env];
  if (old) { old.parent && old.parent.remove(old); old.geometry.dispose(); }
  mesh.name = "ground_" + env; mesh.receiveShadow = true; mesh.castShadow = false;
  ctx.world.envGroups[env].add(mesh); ctx.world.ground[env] = mesh;
}

// servo: pessoa de túnica com o braço erguido segurando o cabo
function makeHolder(ctx, o) {
  const p = ctx.makePerson({ coat: o.coat, skin: o.skin, robe: true, hat: false });
  p.traverse(m => { if (m.isMesh) m.castShadow = true; });
  const arm = p.children.find(c => c.isMesh && c.geometry.type === "CapsuleGeometry" && c.position.x > .2);
  if (arm) { arm.rotation.x = -1.25; arm.position.set(.23, 1.22, .14); }
  p.userData.hand = new THREE.Vector3(.24, 1.36, .34);
  const cloth = new THREE.Mesh(new THREE.SphereGeometry(.14, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: "#efe6d2", roughness: .9 }));
  cloth.position.y = 1.57; cloth.scale.y = .8; cloth.castShadow = true; p.add(cloth);
  return p;
}

// carruagem genérica: caixa laqueada, rodas grandes de raios, cocheiro, cavalo estilizado. Frente para -z.
function makeCarriage(ctx) {
  const g = new THREE.Group(); g.name = "carriage";
  const lac = new THREE.MeshStandardMaterial({ color: "#17171c", roughness: .3, metalness: .1 });
  const trim = new THREE.MeshStandardMaterial({ color: "#5a1a1e", roughness: .45 });
  const wood = new THREE.MeshStandardMaterial({ color: "#3a2416", roughness: .7 });
  const iron = new THREE.MeshStandardMaterial({ color: "#2a2a2e", roughness: .5, metalness: .7 });
  const glass = new THREE.MeshStandardMaterial({ color: "#0c0e12", roughness: .08, metalness: .4 });
  const brass = new THREE.MeshStandardMaterial({ color: "#a9823a", roughness: .35, metalness: .8 });
  const body = new THREE.Group(); g.add(body);
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.15, 1.9), lac); box.position.y = 1.45; body.add(box);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.52, .08, 2.05), lac); roof.position.y = 2.06; body.add(roof);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(1.42, .06, 1.92), brass); rail.position.y = 2.13; body.add(rail);
  const belt = new THREE.Mesh(new THREE.BoxGeometry(1.43, .1, 1.93), trim); belt.position.y = 1.25; body.add(belt);
  for (const s of [-1, 1]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(.75, .45), glass); win.position.set(s * .705, 1.65, .05); win.rotation.y = s * Math.PI / 2; body.add(win);
    const door = new THREE.Mesh(new THREE.BoxGeometry(.02, .9, .8), trim); door.position.set(s * .71, 1.4, .05); body.add(door);
  }
  const fwin = new THREE.Mesh(new THREE.PlaneGeometry(.9, .4), glass); fwin.position.set(0, 1.7, -.955); fwin.rotation.y = Math.PI; body.add(fwin);
  // assento do cocheiro e cocheiro
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.2, .25, .55), lac); seat.position.set(0, 1.95, -1.2); body.add(seat);
  const foot = new THREE.Mesh(new THREE.BoxGeometry(1.1, .05, .5), wood); foot.position.set(0, 1.45, -1.55); foot.rotation.x = .3; body.add(foot);
  const driver = ctx.makePerson({ coat: "#1f1f24", hat: true });
  driver.scale.setScalar(.9); driver.position.set(-.15, 1.35, -1.25); driver.rotation.y = Math.PI; body.add(driver);
  const under = new THREE.Mesh(new THREE.BoxGeometry(.25, .12, 2.6), wood); under.position.set(0, .78, -.2); body.add(under);
  // suportes de lanterna (o módulo 05 põe as lanternas): cantos da frente
  const mounts = [];
  for (const s of [-1, 1]) {
    const br = new THREE.Mesh(new THREE.BoxGeometry(.04, .04, .14), iron); br.position.set(s * .76, 1.82, -.98); body.add(br);
    const m = new THREE.Object3D(); m.name = "lantern_mount"; m.position.set(s * .8, 1.9, -1.04); body.add(m); mounts.push(m);
  }
  // rodas
  const wheels = [];
  const mkWheel = r => {
    const w = new THREE.Group(); w.userData.r = r;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(r - .03, .035, 6, 28), wood); rim.rotation.y = Math.PI / 2; w.add(rim);
    const tyre = new THREE.Mesh(new THREE.TorusGeometry(r - .005, .018, 4, 28), iron); tyre.rotation.y = Math.PI / 2; w.add(tyre);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, .16, 10), iron); hub.rotation.z = Math.PI / 2; w.add(hub);
    for (let i = 0; i < 12; i++) {
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(.014, .018, r - .05, 4), wood);
      const a = i / 12 * Math.PI * 2; sp.position.set(0, Math.cos(a) * (r - .05) / 2, Math.sin(a) * (r - .05) / 2); sp.rotation.x = a; w.add(sp);
    }
    return w;
  };
  for (const [z, r] of [[.75, .72], [-.75, .52]]) for (const s of [-1, 1]) {
    const w = mkWheel(r); w.position.set(s * .86, r, z); g.add(w); wheels.push(w);
  }
  for (const [z, r] of [[.75, .72], [-.75, .52]]) { const ax = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 1.72, 6), iron); ax.rotation.z = Math.PI / 2; ax.position.set(0, r, z); g.add(ax); }
  // varais
  for (const s of [-1, 1]) {
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, 2.6, 5), wood);
    sh.rotation.x = Math.PI / 2 - .08; sh.position.set(s * .38, 1.0, -2.35); g.add(sh);
  }
  // cavalo estilizado
  const hide = new THREE.MeshStandardMaterial({ color: "#4a3022", roughness: .6 });
  const dark = new THREE.MeshStandardMaterial({ color: "#1c140f", roughness: .7 });
  const horse = new THREE.Group(); horse.position.set(0, 0, -2.75); g.add(horse);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(.3, .95, 4, 10), hide); torso.rotation.x = Math.PI / 2; torso.position.y = 1.3; horse.add(torso);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(.13, .22, .8, 8), hide); neck.position.set(0, 1.72, -.72); neck.rotation.x = -.7; horse.add(neck);
  const head = new THREE.Mesh(new THREE.BoxGeometry(.2, .22, .55), hide); head.position.set(0, 1.98, -1.05); head.rotation.x = .55; horse.add(head);
  const mane = new THREE.Mesh(new THREE.BoxGeometry(.05, .18, .75), dark); mane.position.set(0, 1.85, -.62); mane.rotation.x = -.7; horse.add(mane);
  for (const s of [-1, 1]) { const ear = new THREE.Mesh(new THREE.ConeGeometry(.035, .12, 4), hide); ear.position.set(s * .06, 2.17, -.9); horse.add(ear); }
  const tail = new THREE.Mesh(new THREE.ConeGeometry(.07, .6, 6), dark); tail.position.set(0, 1.15, .78); tail.rotation.x = -.5; horse.add(tail);
  const harness = new THREE.Mesh(new THREE.TorusGeometry(.32, .04, 6, 16), new THREE.MeshStandardMaterial({ color: "#20160f", roughness: .5 })); harness.position.set(0, 1.35, -.45); horse.add(harness);
  const legs = [];
  for (const [lx, lz] of [[-.16, -.5], [.16, -.5], [-.16, .5], [.16, .5]]) {
    const pivot = new THREE.Group(); pivot.position.set(lx, 1.15, lz); horse.add(pivot);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(.06, .045, 1.05, 6), hide); leg.position.y = -.55; pivot.add(leg);
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(.065, .07, .1, 6), dark); hoof.position.y = -1.08; pivot.add(hoof);
    legs.push(pivot);
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
  Object.assign(g.userData, { wheels, legs, horse, horseY: 0, body, lanternMounts: mounts, laneX: -2.0, dir: new THREE.Vector3(0, 0, -1), speed: 0,
    wheelContacts: wheels.map(w => w.position) });
  return g;
}

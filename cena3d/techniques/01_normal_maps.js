// 01 Normal maps procedurais (sem arquivos de imagem).
// Gera alturas tileáveis (ruído periódico determinístico) -> normal map (diferença central com wrap).
// Publica ctx.textures = { sandNormal, cobbleNormal, brickNormal, slabNormal, fabricNormal, stoneNormal,
//   cobbleRough, cobbleTint, slabRough, slabTint, brickColor, brickRough, stoneColor, stoneRough, sandTint,
//   tiled(tex, rx, ry), tileMeters{...} }
// Canal alfa de todos os mapas = ruído de baixa frequência (máscara "grande" para quebrar repetição).
// Chão: patch de shader (onBeforeCompile) com UV em coordenadas de mundo (x, -z) / tamanho do tile,
// então não depende das UVs do mesh do módulo 12. Londres: paralelepípedo na rua, laje na calçada.
// Copa do herói: fabricNormal (trama) com normalScale sutil.
import * as THREE from "three";

// ---------- ruído periódico ----------
function lattice(seed, P) {
  const r = (() => { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); })();
  const a = new Float32Array(P * P); for (let i = 0; i < a.length; i++) a[i] = r();
  return a;
}
// value noise periódico: u,v em [0,1), período P células
function makeNoise(seed, P) {
  const L = lattice(seed, P);
  return (u, v) => {
    const x = u * P, y = v * P, xi = Math.floor(x), yi = Math.floor(y);
    let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const x0 = ((xi % P) + P) % P, y0 = ((yi % P) + P) % P, x1 = (x0 + 1) % P, y1 = (y0 + 1) % P;
    const a = L[y0 * P + x0], b = L[y0 * P + x1], c = L[y1 * P + x0], d = L[y1 * P + x1];
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
}
function makeFbm(seed, P, oct = 4) {
  const ns = []; for (let k = 0; k < oct; k++) ns.push(makeNoise(seed + k * 101, P << k));
  return (u, v) => { let s = 0, a = .5, n = 0; for (const f of ns) { s += f(u, v) * a; n += a; a *= .5; } return s / n; };
}
function hash(i, j, s = 0) { let h = (i * 374761393 + j * 668265263 + s * 2147483647) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const fract = x => x - Math.floor(x);

// ---------- texturas ----------
function dataTex(arr, N, srgb = false) {
  const t = new THREE.DataTexture(arr, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 1;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.needsUpdate = true; return t;
}
// alturas (metros) -> normal map. tile = tamanho do tile em metros. alpha = máscara de baixa frequência
function normalTex(h, N, tile, mask) {
  const out = new Uint8Array(N * N * 4), px = tile / N;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const ip = (i + 1) % N, im = (i - 1 + N) % N, jp = (j + 1) % N, jm = (j - 1 + N) % N;
    const sx = (h[j * N + ip] - h[j * N + im]) / (2 * px), sy = (h[jp * N + i] - h[jm * N + i]) / (2 * px);
    const l = Math.hypot(sx, sy, 1), o = (j * N + i) * 4;
    out[o] = (-sx / l * .5 + .5) * 255; out[o + 1] = (-sy / l * .5 + .5) * 255; out[o + 2] = (1 / l * .5 + .5) * 255;
    out[o + 3] = mask[j * N + i] * 255;
  }
  return dataTex(out, N);
}
function grayTex(v, N, mask) {
  const out = new Uint8Array(N * N * 4);
  for (let k = 0; k < N * N; k++) { const g = Math.min(255, Math.max(0, v[k] * 255)); out[k * 4] = out[k * 4 + 1] = out[k * 4 + 2] = g; out[k * 4 + 3] = mask[k] * 255; }
  return dataTex(out, N);
}
function rgbTex(rgb, N, mask, srgb) {
  const out = new Uint8Array(N * N * 4);
  for (let k = 0; k < N * N; k++) { for (let c = 0; c < 3; c++) out[k * 4 + c] = Math.min(255, Math.max(0, rgb[k * 3 + c] * 255)); out[k * 4 + 3] = mask[k] * 255; }
  return dataTex(out, N, srgb);
}
function lowMask(seed, N) {
  const f = makeFbm(seed, 2, 3), m = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) m[j * N + i] = smooth(.25, .75, f(i / N, j / N));
  return m;
}

// ---------- areia: ondulações de vento (perfil assimétrico) + grão ----------
function genSand(N, tile) {
  const h = new Float32Array(N * N), tint = new Float32Array(N * N * 3);
  const warp = makeFbm(11, 3, 3), warp2 = makeFbm(12, 2, 2), grain = makeNoise(13, N / 2), low = makeFbm(14, 4, 3);
  const K = 14; // ondulações por tile (~0.21 m cada com tile 3 m)
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = i / N, v = j / N;
    const ph = fract(u * K + (warp(u, v) - .5) * 3.0 + (warp2(u, v) - .5) * 1.5 + Math.sin(v * Math.PI * 2 * 2) * .35);
    // sobe devagar (barlavento), desce rápido (sotavento)
    const prof = ph < .72 ? smooth(0, 1, ph / .72) : smooth(0, 1, (1 - ph) / .28);
    const amp = .35 + .65 * low(u, v);
    const g = grain(u, v);
    h[j * N + i] = .007 * prof * amp + .0006 * g + .02 * (low(u, v) - .5);
    const s = .95 + .07 * prof * amp + .04 * (g - .5), o = (j * N + i) * 3;
    tint[o] = s; tint[o + 1] = s; tint[o + 2] = s * .99;
  }
  return { h, tint };
}

// ---------- paralelepípedo (setts) de rua londrina molhada, com poças ----------
function genCobble(N, tile) {
  const rows = 16, rowH = tile / rows, gap = .014;
  const h = new Float32Array(N * N), rough = new Float32Array(N * N), tint = new Float32Array(N * N * 3);
  const chip = makeFbm(21, 16, 3), puddle = makeFbm(22, 3, 3), fine = makeNoise(23, N / 4);
  // cortes de cada fileira (periódicos em u)
  const cuts = [];
  for (let r = 0; r < rows; r++) {
    const c = []; let x = hash(r, 7) * .2;
    const off = x;
    while (x < 1 + off - .06) { c.push(x); x += (.19 + hash(r, c.length) * .09) / tile; }
    cuts.push(c);
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = i / N, v = j / N, r = Math.floor(v * rows) % rows, c = cuts[r];
    const yIn = (v * rows - Math.floor(v * rows)) * rowH; // metros dentro da fileira
    // acha a pedra: último corte <= u (com wrap)
    let uu = u; if (uu < c[0]) uu += 1;
    let k = 0; while (k + 1 < c.length && c[k + 1] <= uu) k++;
    const a = c[k], b = k + 1 < c.length ? c[k + 1] : c[0] + 1;
    const dx = Math.min(uu - a, b - uu) * tile, dy = Math.min(yIn, rowH - yIn);
    const d = Math.min(dx, dy) - gap / 2;
    const sid = r * 64 + k, sr = hash(sid, 3), sr2 = hash(sid, 5);
    let hh;
    if (d <= 0) hh = -.018;
    else {
      const cx = (uu - (a + b) / 2) * tile, cy = yIn - rowH / 2;
      hh = .016 * Math.pow(smooth(0, .03, d), .7) + (hash(sid, 9) - .5) * .004 * cx / .1 + (hash(sid, 11) - .5) * .004 * cy / .06
        + .004 * (chip(u, v) - .5) - .006 * (cx * cx + cy * cy) * 4;
    }
    hh += .0008 * fine(u, v);
    const pm = puddle(u, v), wl = -.02 + .034 * smooth(.58, .78, pm); // nível da água
    const wet = hh < wl;
    const o = j * N + i;
    h[o] = wet ? wl : hh;
    const inGap = d <= 0;
    rough[o] = wet ? .04 : inGap ? .12 : (.32 + .25 * sr + .1 * (chip(u, v) - .5));
    let s = inGap ? .45 : (.7 + .45 * sr) * (.9 + .2 * chip(u, v)); if (wet) s *= .62;
    const warm = (sr2 - .5) * .12;
    tint[o * 3] = s * (1 + warm); tint[o * 3 + 1] = s; tint[o * 3 + 2] = s * (1 - warm * .8);
  }
  return { h, rough, tint };
}

// ---------- laje de calçada (0.6 x 0.9 m), desnível por placa ----------
function genSlab(N, tile) {
  const cols = 3, rws = 2, gap = .008;
  const h = new Float32Array(N * N), rough = new Float32Array(N * N), tint = new Float32Array(N * N * 3);
  const n1 = makeFbm(31, 8, 4), puddle = makeFbm(32, 2, 3);
  const cw = tile / cols, rh = tile / rws;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = i / N, v = j / N, r = Math.floor(v * rws), off = (r % 2) * .5;
    const uc = fract(u + off / cols), c = Math.floor(uc * cols);
    const x = (uc * cols - c) * cw, y = (v * rws - r) * rh;
    const d = Math.min(x, cw - x, y, rh - y) - gap / 2, sid = r * 8 + c;
    let hh = d <= 0 ? -.006 : .002 * smooth(0, .006, d) + (hash(sid, 1) - .5) * .01 * (x - cw / 2) / cw + (hash(sid, 2) - .5) * .01 * (y - rh / 2) / rh + .0015 * (n1(u, v) - .5);
    const wl = -.006 + .01 * smooth(.6, .8, puddle(u, v)), wet = hh < wl, o = j * N + i;
    h[o] = wet ? wl : hh;
    rough[o] = wet ? .05 : d <= 0 ? .15 : .45 + .2 * hash(sid, 3) + .15 * (n1(u, v) - .5);
    let s = d <= 0 ? .55 : (.85 + .25 * hash(sid, 4)) * (.92 + .16 * n1(u, v)); if (wet) s *= .7;
    tint[o * 3] = tint[o * 3 + 1] = tint[o * 3 + 2] = s;
  }
  return { h, rough, tint };
}

// ---------- tijolo (aparelho corrido), tile 0.9 m = 4 tijolos x 12 fiadas ----------
function genBrick(N, tile) {
  const bw = 4, bh = 12, mortar = .01;
  const h = new Float32Array(N * N), rough = new Float32Array(N * N), col = new Float32Array(N * N * 3);
  const n1 = makeFbm(41, 16, 4), n2 = makeNoise(42, N / 4);
  const cw = tile / bw, rh = tile / bh;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = i / N, v = j / N, r = Math.floor(v * bh), uc = fract(u + (r % 2) * .5 / bw), c = Math.floor(uc * bw);
    const x = (uc * bw - c) * cw, y = (v * bh - r) * rh, d = Math.min(x, cw - x, y, rh - y) - mortar / 2;
    const sid = r * 16 + c, o = j * N + i;
    const isM = d <= 0;
    h[o] = isM ? -.006 + .001 * n2(u, v) : .003 * smooth(0, .004, d) + .0015 * (n1(u, v) - .5) + .0005 * n2(u, v);
    rough[o] = isM ? .95 : .75 + .15 * n1(u, v);
    // tijolo londrino (stock brick): amarelado/marrom, alguns avermelhados; argamassa cinza clara
    let R, G, B;
    if (isM) { R = .62; G = .6; B = .55; }
    else {
      const k = hash(sid, 7), red = hash(sid, 8) > .8;
      const s = (.75 + .35 * k) * (.88 + .24 * n1(u, v));
      if (red) { R = .52 * s; G = .27 * s; B = .18 * s; } else { R = .6 * s; G = .46 * s; B = .3 * s; }
      const soot = .75 + .25 * n2(u * .5, v * .5); R *= soot; G *= soot; B *= soot;
    }
    col[o * 3] = R; col[o * 3 + 1] = G; col[o * 3 + 2] = B;
  }
  return { h, rough, col };
}

// ---------- pedra de palácio (cantaria), tile 2 m: blocos 1 x 0.5 m ----------
function genStone(N, tile) {
  const bw = 2, bh = 4, joint = .008;
  const h = new Float32Array(N * N), rough = new Float32Array(N * N), col = new Float32Array(N * N * 3);
  const chisel = makeFbm(51, 24, 4), big = makeFbm(52, 4, 3);
  const cw = tile / bw, rh = tile / bh;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = i / N, v = j / N, r = Math.floor(v * bh), uc = fract(u + (r % 2) * .5 / bw), c = Math.floor(uc * bw);
    const x = (uc * bw - c) * cw, y = (v * bh - r) * rh, d = Math.min(x, cw - x, y, rh - y) - joint / 2;
    const sid = r * 8 + c, o = j * N + i, ch = chisel(u, v);
    h[o] = d <= 0 ? -.008 : .006 * smooth(0, .02, d) + .004 * (ch - .5) + .003 * (big(u, v) - .5);
    rough[o] = d <= 0 ? .95 : .7 + .2 * ch;
    const s = d <= 0 ? .7 : (.88 + .18 * hash(sid, 3)) * (.9 + .15 * ch);
    col[o * 3] = .86 * s; col[o * 3 + 1] = .74 * s; col[o * 3 + 2] = .56 * s; // arenito claro
  }
  return { h, rough, col };
}

// ---------- tecido: tela (plain weave) ----------
function genFabric(N) {
  const n = 8, h = new Float32Array(N * N), fz = makeNoise(61, 32);
  const cross = f => Math.sqrt(Math.max(0, 1 - Math.pow((f - .5) / .46, 2))); // perfil redondo do fio
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = i / N * n, v = j / N * n, iu = Math.floor(u), iv = Math.floor(v);
    const fu = u - iu, fv = v - iv;
    const hw = cross(fu) * (.55 + .45 * Math.cos(Math.PI * v + Math.PI * iu)); // urdume ondula ao longo de v
    const hf = cross(fv) * (.55 + .45 * Math.cos(Math.PI * u + Math.PI * iv + Math.PI)); // trama, fase oposta
    h[j * N + i] = .0012 * Math.max(hw, hf) + .00008 * fz(i / N, j / N);
  }
  return { h };
}

// ---------- patch do chão (UV em coordenadas de mundo) ----------
const GROUND_CFG = {
  deserto: { mode: 0, layers: ["sand", "sand"], str: 1.0, rmix: 0 },
  londres: { mode: 1, layers: ["cobble", "slab"], str: 1.0, rmix: 1 },
};

function patchGround(ctx, mesh, env) {
  if (!mesh || !mesh.material) return false;
  const mat = Array.isArray(mesh.material) ? null : mesh.material;
  if (!mat || !(mat.isMeshStandardMaterial)) { ctx.stats.nm01_skip = (mat && mat.type) || "array"; return false; }
  if (mat.userData.nm01 === env) return true;
  const T = ctx.textures, cfg = GROUND_CFG[env], L0 = cfg.layers[0], L1 = cfg.layers[1];
  const U = {
    nm01N0: { value: T[L0 + "Normal"] }, nm01N1: { value: T[L1 + "Normal"] },
    nm01R0: { value: T[L0 + "Rough"] || T.cobbleRough }, nm01R1: { value: T[L1 + "Rough"] || T.slabRough },
    nm01C0: { value: T[L0 + "Tint"] }, nm01C1: { value: T[L1 + "Tint"] },
    nm01Tile0: { value: T.tileMeters[L0] }, nm01Tile1: { value: T.tileMeters[L1] },
    nm01Str: { value: cfg.str }, nm01HalfW: { value: ctx.world.layout?.street?.halfWidth ?? 4 },
    nm01Mode: { value: cfg.mode }, nm01RMix: { value: cfg.rmix }, nm01Wet: { value: 1 },
  };
  mat.userData.nm01 = env; mat.userData.nm01U = U;
  const prev = mat.onBeforeCompile, prevKey = mat.customProgramCacheKey;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev.call(mat, sh, r);
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vNm01W;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvNm01W = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>
varying vec3 vNm01W;
uniform sampler2D nm01N0, nm01N1, nm01R0, nm01R1, nm01C0, nm01C1;
uniform float nm01Tile0, nm01Tile1, nm01Str, nm01HalfW, nm01Mode, nm01RMix, nm01Wet;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
  // camada: deserto = areia; londres = paralelepípedo na rua (|x| < halfW), laje na calçada
  bool nm01L1 = nm01Mode > .5 && abs(vNm01W.x) > nm01HalfW;
  float nm01Tile = nm01L1 ? nm01Tile1 : nm01Tile0;
  vec2 nm01Uv = vec2(vNm01W.x, -vNm01W.z) / nm01Tile;
  float nm01Big = nm01L1 ? texture2D(nm01N1, nm01Uv * .137 + .31).a : texture2D(nm01N0, nm01Uv * .137 + .31).a; // máscara grande, quebra repetição
  float nm01Fade = 1. - smoothstep(25., 90., length(vNm01W - cameraPosition));
  vec3 nm01Tint = nm01L1 ? texture2D(nm01C1, nm01Uv).rgb : texture2D(nm01C0, nm01Uv).rgb;
  nm01Tint = mix(vec3(1.), nm01Tint, .4 + .6 * nm01Fade);
  if (nm01Mode < .5) nm01Tint *= .96 + .08 * nm01Big;
  else nm01Tint *= mix(1., .82, nm01Wet * smoothstep(.7, .92, nm01Big));
  diffuseColor.rgb *= nm01Tint;`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
  if (nm01RMix > 0.) {
    float nm01R = nm01L1 ? texture2D(nm01R1, nm01Uv).g : texture2D(nm01R0, nm01Uv).g;
    nm01R = mix(nm01R, .04, nm01Wet * smoothstep(.74, .92, nm01Big)); // poças grandes, fora do tile
    nm01R = mix(.85, nm01R, nm01Wet);
    roughnessFactor = mix(roughnessFactor, nm01R, nm01RMix);
  }`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
  {
    vec3 nW = normalize((vec4(normal, 0.) * viewMatrix).xyz);
    vec3 tA = normalize(vec3(1., 0., 0.) - nW * nW.x);
    vec3 bA = cross(nW, tA);
    vec3 tn = (nm01L1 ? texture2D(nm01N1, nm01Uv).xyz : texture2D(nm01N0, nm01Uv).xyz) * 2. - 1.;
    float st = nm01Str * nm01Fade;
    if (nm01Mode < .5) st *= .35 + 1.0 * nm01Big; // ondulações mais fortes em manchas
    else st *= 1. - .85 * nm01Wet * smoothstep(.76, .94, nm01Big); // água lisa nas poças grandes
    tn.xy *= st;
    vec3 pw = normalize(tA * tn.x + bA * tn.y + nW * tn.z);
    normal = normalize((viewMatrix * vec4(pw, 0.)).xyz);
  }`);
  };
  mat.customProgramCacheKey = () => (prevKey ? prevKey.call(mat) : "") + "|nm01_" + env;
  mat.needsUpdate = true;
  return true;
}

let lastGround = {};
function applyGrounds(ctx) {
  for (const env of ["deserto", "londres"]) {
    const g = ctx.world.ground?.[env];
    if (!g) continue;
    if (lastGround[env] === g && g.material?.userData?.nm01 === env) continue;
    if (patchGround(ctx, g, env)) lastGround[env] = g;
  }
}

function applyCanopy(ctx) {
  const c = ctx.world.hero?.userData?.canopy;
  if (!c || !c.material || !c.material.isMeshStandardMaterial) return;
  const style = ctx.world.hero.userData.style;
  // uv da copa: u = 0..nº de varetas (1 por gomo), v = 0..1 do centro à borda
  const ribs = style === "papel" ? 24 : 8;
  const R = style === "parasol" ? 1.6 : 1.05;
  const thread = style === "papel" ? .05 : .018; // papel: fibra larga; tecido: ~1,8 cm por célula (visível no close)
  const rx = Math.max(1, Math.round((2 * Math.PI * R / ribs) / (8 * thread))), ry = Math.max(1, Math.round(R / (8 * thread)));
  c.material.normalMap = ctx.textures.tiled(ctx.textures.fabricNormal, rx, ry);
  const s = style === "papel" ? .18 : style === "parasol" ? .32 : .28;
  c.material.normalScale = new THREE.Vector2(s, s);
  c.material.needsUpdate = true;
  ctx.stats.nm01_canopy = `${style} ${rx}x${ry}`;
}

export default {
  id: "01_normal_maps",
  async setup(ctx) {
    const t0 = performance.now();
    const T = ctx.textures = ctx.textures || {};
    const tm = { sand: 3, cobble: 2, slab: 1.8, brick: .9, stone: 2, fabric: 1 };
    T.tileMeters = Object.assign(T.tileMeters || {}, tm);
    T.tiled = (tex, rx, ry = rx) => { const c = tex.clone(); c.repeat.set(rx, ry); c.needsUpdate = true; return c; };

    const sand = genSand(512, tm.sand), mS = lowMask(71, 512);
    T.sandNormal = normalTex(sand.h, 512, tm.sand, mS); T.sandTint = rgbTex(sand.tint, 512, mS, false);
    const cob = genCobble(512, tm.cobble), mC = lowMask(72, 512);
    T.cobbleNormal = normalTex(cob.h, 512, tm.cobble, mC); T.cobbleRough = grayTex(cob.rough, 512, mC); T.cobbleTint = rgbTex(cob.tint, 512, mC, false);
    const sl = genSlab(256, tm.slab), mL = lowMask(73, 256);
    T.slabNormal = normalTex(sl.h, 256, tm.slab, mL); T.slabRough = grayTex(sl.rough, 256, mL); T.slabTint = rgbTex(sl.tint, 256, mL, false);
    const br = genBrick(256, tm.brick), mB = lowMask(74, 256);
    T.brickNormal = normalTex(br.h, 256, tm.brick, mB); T.brickRough = grayTex(br.rough, 256, mB); T.brickColor = rgbTex(br.col, 256, mB, true);
    const st = genStone(256, tm.stone), mT = lowMask(75, 256);
    T.stoneNormal = normalTex(st.h, 256, tm.stone, mT); T.stoneRough = grayTex(st.rough, 256, mT); T.stoneColor = rgbTex(st.col, 256, mT, true);
    const fb = genFabric(128), mF = new Float32Array(128 * 128).fill(1);
    T.fabricNormal = normalTex(fb.h, 128, .018 * 8, mF);

    applyGrounds(ctx);
    ctx.world.onShot.push(c => applyGrounds(c));
    ctx.world.onHero.push(c => applyCanopy(c));
    if (ctx.world.hero) applyCanopy(ctx);
    ctx.stats.nm01_setup_ms = Math.round(performance.now() - t0);
  },
  update(ctx) {
    const g = ctx.world.ground?.[ctx.shot.env];
    if (g && lastGround[ctx.shot.env] !== g) applyGrounds(ctx);
    const U = g?.material?.userData?.nm01U;
    if (U) {
      U.nm01Wet.value = ctx.shot.env === "londres" ? Math.max(.35, ctx.rain ?? 1) : 0;
      if (ctx.world.layout?.street?.halfWidth) U.nm01HalfW.value = ctx.world.layout.street.halfWidth;
    }
  },
};

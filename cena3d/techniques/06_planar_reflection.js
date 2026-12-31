// 06 Planar reflection: reflexo planar de verdade (câmera espelhada -> render target HalfFloat linear).
// (1) Londres: rua + calçadas molhadas. Poças (máscara procedural) com reflexo nítido; resto da pedra
//     com reflexo fraco/borrado em listras verticais, distorcido por ondinhas de chuva (ctx.time, ctx.rain), fresnel.
//     Camada transparente pré-multiplicada por cima do chão: a luz/normal map do chão continua por baixo.
// (2) Deserto: espelho d'água retangular do palácio em ctx.world.layout.pool (opaco, reflete céu/herói/pessoas).
// (3) Palcos do 13 com palco.reflexo = {y, x0, x1, z0, z1, forca, borrao, fade}: chão brilhante do estúdio e tampos
//     polidos (cozinha, farmácia). Camada pré-multiplicada (fresnel + borrão), a luz/sombra do tampo continua por baixo.
//     shot.reflexo (número) troca a força na tomada.
// Um único alvo de reflexo (só um ambiente fica visível por vez), em meia resolução, reaproveitado entre
// subquadros quando a câmera quase não mexeu. O refletor some durante o próprio render (sem recursão).
import * as THREE from "three";

const VERT = /* glsl */`
uniform mat4 textureMatrix;
varying vec4 vProj;
varying vec3 vWorld;
#include <fog_pars_vertex>
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vProj = textureMatrix * wp;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const COMMON = /* glsl */`
uniform sampler2D tRefl;
uniform vec2 reflTexel;
uniform float uTime;
uniform float uRain;
varying vec4 vProj;
varying vec3 vWorld;
#include <fog_pars_fragment>
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 h22(vec2 p){ float a = h21(p); return vec2(a, h21(p + a + 17.1)); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++){ s += a * vnoise(p); p = p * 2.03 + 7.7; a *= .5; } return s; }
// uma camada de anéis de gota: devolve a inclinação (xz) da superfície
vec2 rippleLayer(vec2 p, float cell, float speed, float seed){
  vec2 q = p / cell + seed;
  vec2 id = floor(q), f = fract(q);
  vec2 rnd = h22(id + seed * 3.1);
  vec2 c = .25 + .5 * rnd;
  float ph = fract(uTime * speed + h21(id * 1.7 + seed));
  vec2 d = f - c; float r = length(d) + 1e-4;
  float rad = ph * .45;                       // raio do anel (em células)
  float x = (r - rad) * 38.;
  float ring = sin(x) * exp(-x * x * .08) * (1. - ph) * (1. - ph);
  ring *= step(rnd.x, .2 + .8 * uRain);       // menos gotas com pouca chuva
  return d / r * ring;
}
vec2 ripples(vec2 p){
  vec2 s = rippleLayer(p, .55, .9, 0.) + rippleLayer(p, .43, 1.13, 5.3) + .7 * rippleLayer(p, .31, 1.37, 11.9);
  return s * uRain;
}
float schlick(float c, float f0){ return f0 + (1. - f0) * pow(1. - clamp(c, 0., 1.), 5.); }
float fogF(){
  #ifdef USE_FOG
    #ifdef FOG_EXP2
      return 1. - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
    #else
      return smoothstep(fogNear, fogFar, vFogDepth);
    #endif
  #else
    return 0.;
  #endif
}
vec3 fogC(){
  #ifdef USE_FOG
    return fogColor;
  #else
    return vec3(0.);
  #endif
}
`;

// Londres: saída pré-multiplicada (blend ONE, ONE_MINUS_SRC_ALPHA)
const FRAG_STREET = COMMON + /* glsl */`
uniform sampler2D tCobbleN;
uniform sampler2D tSlabN;
uniform float uHasCobble;
uniform float uTileC;
uniform float uTileS;
uniform float uHalfWidth;
uniform vec3 uStone;
void main(){
  vec2 p = vWorld.xz;
  bool side = abs(p.x) > uHalfWidth;
  // máscara de poças: fbm + mais água junto da sarjeta (borda da rua)
  float n = fbm(p * vec2(.32, .22) + vec2(3.1, 0.)) + .35 * fbm(p * 1.3 + 9.);
  float gutter = smoothstep(uHalfWidth - 1.1, uHalfWidth - .1, abs(p.x)) * (1. - smoothstep(uHalfWidth, uHalfWidth + .05, abs(p.x)));
  float puddle = smoothstep(.77, .83, n + gutter * .35 + .06 * uRain);
  vec2 slope = vec2(0.);
  if (uHasCobble > .5){
    // mesma convenção do módulo 01: uv = (x, -z) / tile; canal alfa = máscara grande das poças dele
    vec2 uvT = vec2(p.x, -p.y) / (side ? uTileS : uTileC);
    vec4 tn = side ? texture2D(tSlabN, uvT) : texture2D(tCobbleN, uvT);
    float big = side ? texture2D(tSlabN, uvT * .137 + .31).a : texture2D(tCobbleN, uvT * .137 + .31).a;
    puddle = max(puddle, smoothstep(.78, .90, big) * (.4 + .6 * uRain));
    vec2 nm = (tn.xy * 2. - 1.); nm.y = -nm.y; // tangente (x, -z) -> mundo xz
    slope += nm * (1. - puddle) * 1.2;
  }
  slope += (vec2(vnoise(p * 6.), vnoise(p * 6. + 31.)) - .5) * (1. - puddle) * .4;
  slope += ripples(p) * (.35 + .65 * puddle);   // anéis de gota (mais visíveis na água parada)
  vec3 N = normalize(vec3(-slope.x * .25, 1., -slope.y * .25));
  vec3 V = normalize(cameraPosition - vWorld);
  float F = schlick(dot(N, V), .04);

  vec2 uv = vProj.xy / vProj.w;
  vec2 uvP = uv + slope * mix(.03, .010, puddle) * vec2(1., .6);
  vec3 sharp = texture2D(tRefl, uvP).rgb;
  // pedra molhada: listras verticais borradas (reflexo esticado típico de rua molhada)
  vec3 blur = vec3(0.); float wsum = 0.;
  for (int i = -3; i <= 3; i++){
    float fi = float(i); float w = 1. - abs(fi) / 4.;
    vec2 o = vec2(fi * .3, fi * 3.6) * reflTexel * 3.;
    blur += texture2D(tRefl, uvP + o + slope * .02).rgb * w; wsum += w;
  }
  blur /= wsum;
  blur = min(blur, vec3(30.));
  sharp = min(sharp, vec3(60.));
  vec3 refl = mix(blur, sharp, puddle);

  float wet = .35 + .65 * uRain;
  float R = F * mix(.5, 2.2, puddle) * wet;
  R = clamp(mix(R, max(R, .30 * wet), puddle), 0., .92);   // poça = espelho mesmo olhando de cima
  float D = (puddle * .45 + .05 * wet) * (1. - R);          // água cobre o difuso da pedra
  float a = clamp(R + D, 0., 1.);
  vec3 col = refl * R + uStone * D;
  float ff = fogF(); col = mix(col, fogC() * a, ff);
  gl_FragColor = vec4(col, a);
}`;

// Deserto: espelho d'água opaco
const FRAG_POOL = COMMON + /* glsl */`
uniform vec3 uWater;
uniform vec4 uRect; // x0, z0, x1, z1
uniform vec3 uSunDir;
uniform vec3 uSunCol;
void main(){
  vec2 p = vWorld.xz;
  float t = uTime;
  vec2 slope = vec2(sin(p.x * 3.1 + t * 1.3 + sin(p.y * 2.) ), sin(p.y * 2.7 - t * 1.1 + p.x)) * .06;
  slope += (vec2(vnoise(p * 4. + t * .3), vnoise(p * 4. + 17. - t * .25)) - .5) * .25;
  vec3 N = normalize(vec3(-slope.x * .2, 1., -slope.y * .2));
  vec3 V = normalize(cameraPosition - vWorld);
  float F = schlick(dot(N, V), .02);
  F = mix(.35, 1., F); // estilizado: espelho d'água de palácio reflete bastante
  vec2 uv = vProj.xy / vProj.w + slope * .012;
  vec3 refl = texture2D(tRefl, uv).rgb;
  // corpo d'água: escurece no meio, borda mais clara (pouca profundidade)
  vec2 e = min(p - uRect.xy, uRect.zw - p); float edge = min(e.x, e.y);
  vec3 body = mix(uWater * 2.2, uWater, smoothstep(0., .6, edge));
  body *= .25 + .75 * max(uSunDir.y, 0.);
  // brilho do sol nas ondinhas
  vec3 H = normalize(uSunDir + V);
  float spec = pow(max(dot(N, H), 0.), 400.) * 40.;
  vec3 col = mix(body, refl, F) + uSunCol * spec * max(uSunDir.y, 0.);
  float ff = fogF(); col = mix(col, fogC(), ff);
  gl_FragColor = vec4(col, 1.);
}`;

// Palcos: chão/tampo brilhante (pré-multiplicado, como a rua)
const FRAG_GLOSS = COMMON + /* glsl */`
uniform float uForca;
uniform float uBorrao;
uniform float uFade;
uniform vec4 uRect; // x0, z0, x1, z1
void main(){
  vec3 V = normalize(cameraPosition - vWorld);
  float F = schlick(V.y, .04);
  vec2 uv = vProj.xy / vProj.w;
  vec3 c = vec3(0.); float ws = 0.;
  for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++) {
    vec2 o = vec2(float(i), float(j));
    float w = 1. - length(o) / 3.2;
    c += texture2D(tRefl, uv + o * reflTexel * uBorrao).rgb * w; ws += w;
  }
  c = min(c / ws, vec3(40.));
  vec2 p = vWorld.xz; vec2 e = min(p - uRect.xy, uRect.zw - p);
  float edge = smoothstep(0., uFade, min(e.x, e.y));
  float R = clamp(uForca * (.15 + .85 * F), 0., .92) * edge;
  vec3 col = c * R;
  float ff = fogF(); col = mix(col, fogC() * R, ff);
  gl_FragColor = vec4(col, R);
}`;

// ------------------------------------------------------------------
const S = {
  rt: null, vcam: new THREE.PerspectiveCamera(), texMat: new THREE.Matrix4(),
  meshes: [], lastKey: "", last: null, renders: 0, reuses: 0, ms: 0,
};
const _v = {
  rp: new THREE.Vector3(), cp: new THREE.Vector3(), n: new THREE.Vector3(0, 1, 0), view: new THREE.Vector3(),
  look: new THREE.Vector3(), target: new THREE.Vector3(), rot: new THREE.Matrix4(), plane: new THREE.Plane(),
  clip: new THREE.Vector4(), q: new THREE.Vector4(), lastPos: new THREE.Vector3(), lastQuat: new THREE.Quaternion(),
};

function renderReflection(ctx, renderer, scene, camera, planeY) {
  const key = ctx.shotName + "|" + ctx.frame + "|" + ctx.sub + "|" + ctx.time.toFixed(5) + "|" + planeY.toFixed(3);
  if (key === S.lastKey) return;               // outro pedaço do mesmo refletor já renderizou este subquadro
  S.lastKey = key;
  camera.updateMatrixWorld();
  const camPos = _v.cp.setFromMatrixPosition(camera.matrixWorld);
  const camQuat = camera.getWorldQuaternion(new THREE.Quaternion());
  const L = S.last;
  if (L && L.shot === ctx.shotName && L.planeY === planeY && Math.abs(ctx.time - L.time) < .04 &&
      camPos.distanceTo(_v.lastPos) < .03 && camQuat.angleTo(_v.lastQuat) < .006 && L.aspect === camera.aspect) {
    S.reuses++; return;                          // câmera quase parada: reaproveita o alvo (subquadros de motion blur)
  }
  const t0 = performance.now();
  const n = _v.n.set(0, 1, 0);
  const rp = _v.rp.set(camPos.x, planeY, camPos.z);
  if (camPos.y <= planeY) return;               // câmera embaixo do plano: nada a refletir

  const view = _v.view.subVectors(rp, camPos).reflect(n).negate().add(rp);
  _v.rot.extractRotation(camera.matrixWorld);
  const look = _v.look.set(0, 0, -1).applyMatrix4(_v.rot).add(camPos);
  const target = _v.target.subVectors(rp, look).reflect(n).negate().add(rp);
  const vc = S.vcam;
  vc.position.copy(view);
  vc.up.set(0, 1, 0).applyMatrix4(_v.rot).reflect(n);
  vc.lookAt(target);
  vc.near = camera.near; vc.far = camera.far;
  vc.updateMatrixWorld();
  vc.projectionMatrix.copy(camera.projectionMatrix);
  vc.projectionMatrixInverse.copy(camera.projectionMatrixInverse);

  S.texMat.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
  S.texMat.multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse); // mundo -> uv do alvo (shader usa modelMatrix)

  // plano de corte oblíquo (Lengyel): nada abaixo do espelho entra no reflexo
  const plane = _v.plane.setFromNormalAndCoplanarPoint(n, rp).applyMatrix4(vc.matrixWorldInverse);
  const clip = _v.clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
  const pm = vc.projectionMatrix, q = _v.q;
  q.x = (Math.sign(clip.x) + pm.elements[8]) / pm.elements[0];
  q.y = (Math.sign(clip.y) + pm.elements[9]) / pm.elements[5];
  q.z = -1; q.w = (1 + pm.elements[10]) / pm.elements[14];
  clip.multiplyScalar(2 / clip.dot(q));
  pm.elements[2] = clip.x; pm.elements[6] = clip.y; pm.elements[10] = clip.z + 1 - .003; pm.elements[14] = clip.w;

  for (const m of S.meshes) m.visible = false;  // sem recursão
  const prevRT = renderer.getRenderTarget(), prevShadow = renderer.shadowMap.autoUpdate, prevAuto = renderer.autoClear;
  const prevClear = renderer.getClearColor(new THREE.Color()), prevAlpha = renderer.getClearAlpha();
  renderer.shadowMap.autoUpdate = false;
  renderer.setRenderTarget(S.rt);
  renderer.state.buffers.depth.setMask(true);
  renderer.setClearColor(0x000000, 1); renderer.autoClear = true;
  renderer.clear();
  renderer.render(scene, vc);
  renderer.shadowMap.autoUpdate = prevShadow; renderer.autoClear = prevAuto;
  renderer.setClearColor(prevClear, prevAlpha);
  renderer.setRenderTarget(prevRT);
  for (const m of S.meshes) m.visible = m.userData.reflEnvOk !== false;

  S.last = { shot: ctx.shotName, planeY, time: ctx.time, aspect: camera.aspect };
  _v.lastPos.copy(camPos); _v.lastQuat.copy(camQuat);
  S.renders++; S.ms += performance.now() - t0;
  ctx.stats.reflexo_renders = S.renders; ctx.stats.reflexo_reuso = S.reuses;
  ctx.stats.reflexo_ms_medio = +(S.ms / S.renders).toFixed(1);
}

function bindStone(ctx, mat) {
  const T = ctx.textures; if (!T?.cobbleNormal) return;
  const U = mat.uniforms;
  U.tCobbleN.value = T.cobbleNormal; U.tSlabN.value = T.slabNormal || T.cobbleNormal;
  U.uTileC.value = T.tileMeters?.cobble || 1; U.uTileS.value = T.tileMeters?.slab || T.tileMeters?.cobble || 1;
  U.uHasCobble.value = 1;
}

function hookReflector(ctx, mesh, planeY) {
  mesh.onBeforeRender = (renderer, scene, camera) => {
    if (camera === S.vcam) return;
    renderReflection(ctx, renderer, scene, camera, planeY);
  };
  S.meshes.push(mesh);
}

export default {
  id: "06_planar_reflection",
  async setup(ctx) {
    const { W, H, world } = ctx;
    S.rt = new THREE.WebGLRenderTarget(Math.max(2, W >> 1), Math.max(2, H >> 1), {
      type: THREE.HalfFloatType, depthBuffer: true, samples: 0,
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false,
    });
    S.rt.texture.name = "reflexo_planar";
    const reflTexel = new THREE.Vector2(1 / S.rt.width, 1 / S.rt.height);
    const shared = {
      tRefl: { value: S.rt.texture }, reflTexel: { value: reflTexel }, textureMatrix: { value: S.texMat },
      uTime: { value: 0 }, uRain: { value: 0 },
    };

    // ---------- (1) Londres: rua + calçadas ----------
    const st = world.layout.street || { halfWidth: 4, sidewalk: 1.6 };
    const hw = st.halfWidth ?? 4, sw = st.sidewalk ?? 1.6;
    const z0 = -40, z1 = 80;
    const cob = ctx.textures?.cobbleNormal || null;
    const streetMat = new THREE.ShaderMaterial({
      name: "wet_street_reflector", vertexShader: VERT, fragmentShader: FRAG_STREET, fog: true,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
        tCobbleN: { value: null }, tSlabN: { value: null }, uHasCobble: { value: 0 }, uTileC: { value: 1 }, uTileS: { value: 1 },
        uHalfWidth: { value: hw }, uStone: { value: new THREE.Color(0.018, 0.018, 0.022) },
      }]),
      transparent: true, depthWrite: false, depthTest: true,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    Object.assign(streetMat.uniforms, shared); // compartilha objetos de uniform (mesmo alvo/tempo)
    bindStone(ctx, streetMat);
    // altura do chão por ambiente (no setup ainda não há tomada: world.groundHeight sozinho responde pelo deserto)
    const ghEnv = (env, x, z) => {
      try {
        if (world.groundHeightEnv) return world.groundHeightEnv(env, x, z) || 0;
        if (world.groundHeight?.[env]) return world.groundHeight[env](x, z) || 0;
        return world.groundHeight(x, z) || 0;
      } catch { return 0; }
    };
    const ghL = (x, z) => ghEnv("londres", x, z);
    // malha que acompanha o abaulamento da rua/sarjeta/calçada (+6 mm); o espelho virtual fica na altura da sarjeta
    const planeY = Math.min(ghL(0, 0), ghL(hw - .2, 0)) + .006;
    const strips = [[-hw, hw, 24], [hw + .02, hw + sw, 2], [-hw - sw, -hw - .02, 2]];
    const londonMeshes = [];
    for (const [xa, xb, nx] of strips) {
      const nz = 24;
      const g = new THREE.PlaneGeometry(xb - xa, z1 - z0, nx, nz);
      g.rotateX(-Math.PI / 2); g.translate((xa + xb) / 2, 0, (z0 + z1) / 2);
      const pa = g.attributes.position;
      for (let i = 0; i < pa.count; i++) pa.setY(i, ghL(pa.getX(i), pa.getZ(i)) + .006);
      pa.needsUpdate = true; g.computeBoundingBox(); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, streetMat);
      m.name = "reflexo_rua"; m.renderOrder = 2; m.castShadow = false; m.receiveShadow = false;
      world.envGroups.londres.add(m); hookReflector(ctx, m, planeY); londonMeshes.push(m);
    }

    // ---------- (2) Deserto: espelho d'água ----------
    let pool = world.layout.pool;
    const madeByUs = !(pool && pool.w > 0 && pool.d > 0);
    if (madeByUs) { pool = { x: -3, z: -4, w: 6, d: 3 }; world.layout.pool = pool; }
    const gh = (x, z) => ghEnv("deserto", x, z);
    const hx = pool.w / 2 + .25, hz = pool.d / 2 + .25;
    const edgeH = Math.max(gh(pool.x - hx, pool.z), gh(pool.x + hx, pool.z), gh(pool.x, pool.z - hz), gh(pool.x, pool.z + hz),
                           gh(pool.x - hx, pool.z - hz), gh(pool.x + hx, pool.z - hz), gh(pool.x - hx, pool.z + hz), gh(pool.x + hx, pool.z + hz));
    const centerH = gh(pool.x, pool.z);
    const basin = centerH < edgeH - .1;               // procedural cavou um tanque?
    const waterY = pool.waterY ?? (basin ? edgeH - .08 : Math.max(edgeH, centerH, pool.y ?? -1e9) + .02);
    pool.waterY = waterY;
    const poolMat = new THREE.ShaderMaterial({
      name: "pool_reflector", vertexShader: VERT, fragmentShader: FRAG_POOL, fog: true,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
        uWater: { value: new THREE.Color(0.012, 0.05, 0.048) },
        uRect: { value: new THREE.Vector4(pool.x - pool.w / 2, pool.z - pool.d / 2, pool.x + pool.w / 2, pool.z + pool.d / 2) },
        uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, .95, .85) },
      }]),
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    });
    Object.assign(poolMat.uniforms, shared);
    const pg = new THREE.PlaneGeometry(pool.w, pool.d); pg.rotateX(-Math.PI / 2);
    const pm = new THREE.Mesh(pg, poolMat);
    pm.position.set(pool.x, waterY, pool.z); pm.name = "reflexo_espelho_dagua";
    world.envGroups.deserto.add(pm); hookReflector(ctx, pm, waterY);
    if (!pool.rim) { // borda de pedra simples se o procedural não fez a borda do tanque
      const stone = new THREE.MeshStandardMaterial({ color: "#d8c49a", roughness: .8 });
      const bw = .35, bh = .14, y = waterY + bh / 2 - .03;
      const rim = new THREE.Group(); rim.name = "borda_espelho_dagua";
      const add = (w, d, x, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, bh, d), stone); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; rim.add(b); };
      add(pool.w + 2 * bw, bw, pool.x, pool.z - pool.d / 2 - bw / 2);
      add(pool.w + 2 * bw, bw, pool.x, pool.z + pool.d / 2 + bw / 2);
      add(bw, pool.d, pool.x - pool.w / 2 - bw / 2, pool.z);
      add(bw, pool.d, pool.x + pool.w / 2 + bw / 2, pool.z);
      world.envGroups.deserto.add(rim); pool.rim = "06";
    }

    // ---------- (3) palcos do 13 ----------
    S.palco = [];
    for (const [env, P] of Object.entries(ctx.palcos || {})) {
      const r = P.reflexo; if (!r || !world.envGroups[env]) continue;
      const m = new THREE.ShaderMaterial({
        name: "palco_reflector_" + env, vertexShader: VERT, fragmentShader: FRAG_GLOSS, fog: true,
        uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
          uForca: { value: r.forca ?? .4 }, uBorrao: { value: r.borrao ?? 2 }, uFade: { value: r.fade ?? .1 },
          uRect: { value: new THREE.Vector4(r.x0, r.z0, r.x1, r.z1) },
        }]),
        transparent: true, depthWrite: false, depthTest: true,
        blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
        blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      });
      Object.assign(m.uniforms, shared);
      const g = new THREE.PlaneGeometry(r.x1 - r.x0, r.z1 - r.z0); g.rotateX(-Math.PI / 2);
      const me = new THREE.Mesh(g, m); me.position.set((r.x0 + r.x1) / 2, r.y + .0015, (r.z0 + r.z1) / 2);
      me.name = "reflexo_" + env; me.renderOrder = 2; me.castShadow = me.receiveShadow = false;
      world.envGroups[env].add(me); hookReflector(ctx, me, r.y);
      S.palco.push({ env, mesh: me, mat: m, r });
    }

    S.shared = shared; S.poolMat = poolMat; S.streetMat = streetMat;
    ctx.reflection = { renderTarget: S.rt, camera: S.vcam, textureMatrix: S.texMat, meshes: S.meshes, poolMesh: pm, streetMeshes: londonMeshes };
    ctx.stats.reflexo = `alvo ${S.rt.width}x${S.rt.height} half; pool ${madeByUs ? "próprio" : "do 12"} y=${waterY.toFixed(2)}; cobble ${cob ? "sim" : "não"}`;
  },
  update(ctx) {
    S.shared.uTime.value = ctx.time;
    S.shared.uRain.value = ctx.rain ?? 0;
    if (ctx.sunDir) S.poolMat.uniforms.uSunDir.value.copy(ctx.sunDir);
    if (S.streetMat.uniforms.uHasCobble.value < .5 && ctx.textures?.cobbleNormal) bindStone(ctx, S.streetMat);
    for (const p of S.palco) if (p.env === ctx.shot.env) {
      const f = ctx.shot.reflexo ?? p.r.forcaAtual ?? p.r.forca ?? .4;
      p.mat.uniforms.uForca.value = f; p.mesh.userData.reflEnvOk = f > .001; p.mesh.visible = f > .001;
    }
  },
};

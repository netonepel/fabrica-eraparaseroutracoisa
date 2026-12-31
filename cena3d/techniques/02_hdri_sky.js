// 02 HDRI sky: céu HDR procedural (gradiente tipo Rayleigh + brilho do sol + disco + nuvens fbm)
// - Fundo: esfera grande (raio 450) que segue a câmera, shader ao vivo (nítido, nuvens andam, transição suave).
// - Iluminação: o mesmo céu (sem o disco do sol, que já é a DirectionalLight) vira mapa de ambiente com
//   PMREMGenerator.fromScene -> scene.environment. Regenerado só quando muda ambiente/sol/noite ou a chuva
//   anda 0,05 (cache por chave, até 12 mapas).
// - scene.background = mesmo PMREM (reserva, fica atrás da esfera), scene.fog (FogExp2) com a cor do horizonte,
//   ctx.ambient (hemisfério) e ctx.sun.color combinando.
// Publica ctx.sky = { mesh, params, uniforms, fogColor, horizon, zenith, sunColor, envMap }.
// Palcos do 13 (ctx.palcos[env]): internos (interno: true) escondem a esfera do céu e usam o PMREM do próprio
// ambiente (palco.envMap), a cor de fundo, a névoa e o hemisfério do palco; externos (rua_moderna) usam este céu
// com os ajustes de palco.ceu = { coverage, haze, fogDensity, envIntensity } (céu de dia mais aberto).
import * as THREE from "three";

const VERT = `varying vec3 vDir;
void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const FRAG = `
uniform vec3 uSunDir, uZenith, uHorizon, uSunCol, uGlowCol, uCloudLit, uCloudDark, uGround, uFog;
uniform float uCoverage, uDisk, uTime, uGlow, uBand, uHaze;
uniform vec2 uWind;
varying vec3 vDir;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), u.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), u.x), u.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++){ s += a * noise(p); p = p * 2.03 + vec2(17.1, 9.2); a *= .5; } return s; }
void main(){
  vec3 d = normalize(vDir);
  float y = d.y, yp = max(y, 0.);
  float mu = dot(d, uSunDir), mup = max(mu, 0.);
  // céu limpo: gradiente horizonte -> zênite, brilho em volta do sol, faixa quente no horizonte do lado do sol
  vec3 sky = mix(uHorizon, uZenith, pow(yp, .35));
  sky += uGlowCol * (pow(mup, 6.) * .5 + pow(mup, 48.) * 1.5) * uGlow;
  float az = max(dot(normalize(d.xz + 1e-4), normalize(uSunDir.xz + 1e-4)), 0.);
  float band = uBand * (.25 + .75 * pow(az, 3.)) * exp(-yp * 9.);
  sky += uGlowCol * band;
  // nuvens num plano: projeção pela altura
  vec2 p = d.xz / (yp + .09) * .55 + uWind * uTime;
  float n = fbm(p);
  float n2 = fbm(p + uSunDir.xz * .22);
  float th = mix(.86, .12, uCoverage);
  float dens = smoothstep(th - .12, th + .2, n) * smoothstep(-.03, .12, y);
  float shade = clamp((n - n2) * 3.5 + .55, 0., 1.);
  vec3 cloud = mix(uCloudDark, uCloudLit, shade);
  cloud += uGlowCol * (pow(mup, 5.) * .8 * uGlow + band * 1.4) * (1. - .6 * dens);
  vec3 col = mix(sky, cloud, dens);
  col += uSunCol * smoothstep(.99985, .99996, mu) * uDisk * (1. - dens);
  // névoa / bruma no horizonte (igual à scene.fog para emendar com o chão)
  col = mix(col, uFog, uHaze * exp(-yp * 7.));
  // abaixo do horizonte: chão distante
  col = mix(col, uFog, smoothstep(0., -.03, y));
  gl_FragColor = vec4(col, 1.);
}`;

const V = (r, g, b) => new THREE.Vector3(r, g, b);
const lerpV = (a, b, k) => a.clone().lerp(b, k);
const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

// parâmetros do céu para (ambiente, elevação do sol, noite, chuva). Tudo linear HDR.
function skyParams(env, sunElev, night, rain, over = null) {
  const e = Math.sin(THREE.MathUtils.degToRad(Math.max(sunElev, 0)));
  const low = smooth(30, 0, sunElev);                              // sol baixo -> faixa laranja
  const sunCol = V(1, .62 + .36 * e, .38 + .55 * e);               // sol quente quanto mais baixo
  const B = (1 - .82 * night);                                      // escurece com a noite
  const storm = env === "londres" ? Math.max(rain, .85) : rain;     // Londres sempre fechado
  const desert = env === "deserto" ? 1 : 0;
  // céu limpo
  const zen0 = V(.045, .15, .6).multiplyScalar(1.3);
  const hor0 = desert ? V(.5, .58, .7) : V(.45, .55, .72);          // deserto: horizonte poeirento
  // tempestade
  const zen1 = V(.09, .1, .125), hor1 = V(.2, .21, .245);
  const zenith = lerpV(zen0, zen1, storm).multiplyScalar(B);
  const horizon = lerpV(hor0, hor1, storm).multiplyScalar(B);
  const cloudLit = lerpV(V(1.25, 1.2, 1.12), V(.24, .25, .29), storm).multiplyScalar(B);
  const cloudDark = lerpV(V(.55, .6, .7), V(.06, .065, .08), storm).multiplyScalar(B);
  const glowCol = lerpV(sunCol, V(1, .42, .14), low).multiplyScalar(B * (1 - .55 * storm));
  const coverage = desert ? .16 + .84 * Math.pow(rain, .8) : .82 + .18 * rain;
  const ground = desert ? V(.6, .45, .28).multiplyScalar(B * (1 - .6 * rain)) : V(.05, .052, .06).multiplyScalar(B);
  const band = low * (env === "londres" ? .7 : .35) * (1 - .3 * storm) + (env === "londres" ? .1 * night : 0);
  const haze = desert ? .3 + .55 * rain : .75;
  // cor da névoa = o que se vê no horizonte (céu + nuvem + um pouco da faixa quente)
  const fog = lerpV(horizon, lerpV(cloudDark, cloudLit, .5), Math.min(1, coverage) * .6)
    .add(glowCol.clone().multiplyScalar(band * .35));
  if (desert) fog.lerp(V(.62, .55, .44).multiplyScalar(B * (1 - .6 * rain)), .35 * (1 - rain)); // poeira
  const P = {
    sunCol, zenith, horizon, cloudLit, cloudDark, glowCol, ground, fog, coverage, band, haze,
    glow: (1 - .85 * storm), disk: 40 * (1 - storm) * B,
    fogDensity: desert ? .007 + .025 * rain : .02 + .012 * rain,
    envIntensity: desert ? 1 : .9,
  };
  if (over) { // palco externo (13): céu de dia, sem a tempestade fixa de Londres
    if (over.coverage != null) P.coverage = over.coverage + (1 - over.coverage) * Math.pow(rain, .8);
    if (over.haze != null) P.haze = over.haze + .4 * rain;
    if (over.fogDensity != null) P.fogDensity = over.fogDensity + .02 * rain;
    if (over.envIntensity != null) P.envIntensity = over.envIntensity;
    if (over.ground) P.ground = V(...over.ground).multiplyScalar(B);
  }
  return P;
}

function makeMaterial() {
  return new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
    uniforms: {
      uSunDir: { value: V(0, 1, 0) }, uZenith: { value: V(0, 0, 0) }, uHorizon: { value: V(0, 0, 0) },
      uSunCol: { value: V(1, 1, 1) }, uGlowCol: { value: V(1, 1, 1) }, uCloudLit: { value: V(1, 1, 1) },
      uCloudDark: { value: V(0, 0, 0) }, uGround: { value: V(0, 0, 0) }, uFog: { value: V(0, 0, 0) },
      uCoverage: { value: 0 }, uDisk: { value: 0 }, uTime: { value: 0 }, uGlow: { value: 1 }, uBand: { value: 0 },
      uHaze: { value: 0 }, uWind: { value: new THREE.Vector2(.012, .006) },
    },
  });
}
function applyParams(mat, P, sunDir, time, disk = true) {
  const u = mat.uniforms;
  u.uSunDir.value.copy(sunDir); u.uZenith.value.copy(P.zenith); u.uHorizon.value.copy(P.horizon);
  u.uSunCol.value.copy(P.sunCol); u.uGlowCol.value.copy(P.glowCol); u.uCloudLit.value.copy(P.cloudLit);
  u.uCloudDark.value.copy(P.cloudDark); u.uGround.value.copy(P.ground); u.uFog.value.copy(P.fog);
  u.uCoverage.value = P.coverage; u.uDisk.value = disk ? P.disk : 0; u.uTime.value = time;
  u.uGlow.value = P.glow; u.uBand.value = P.band; u.uHaze.value = P.haze;
}

export default {
  id: "02_hdri_sky",
  async setup(ctx) {
    const { scene, renderer } = ctx;
    this.mat = makeMaterial();
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(450, 48, 24), this.mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 1e6; // desenha depois dos opacos: pixels cobertos caem no teste de z
    this.mesh.castShadow = this.mesh.receiveShadow = false; this.mesh.name = "sky";
    scene.add(this.mesh);
    // cena separada só para gerar o PMREM (sem disco do sol, nuvens paradas)
    this.envMat = makeMaterial();
    this.skyScene = new THREE.Scene();
    this.skyScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), this.envMat));
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.cache = new Map(); this.key = "";
    scene.fog = new THREE.FogExp2(0x9aa6b4, .004);
    ctx.stats.pmrem_gerados = 0; ctx.stats.pmrem_ms = 0;
    ctx.sky = { mesh: this.mesh, uniforms: this.mat.uniforms, params: null, envMap: null };
  },
  envFor(ctx, env, sunElev, night, rq) {
    const key = `${env}|${sunElev}|${night}|${rq}`;
    let rt = this.cache.get(key);
    if (!rt) {
      const t0 = performance.now();
      const P = skyParams(env, sunElev, night, rq * .05, ctx.palcos?.[env]?.ceu);
      applyParams(this.envMat, P, ctx.sunDir, 0, false);
      rt = this.pmrem.fromScene(this.skyScene, 0, .1, 200);
      this.cache.set(key, rt);
      if (this.cache.size > 12) { const [k0, r0] = this.cache.entries().next().value; if (k0 !== key) { r0.dispose(); this.cache.delete(k0); } }
      ctx.stats.pmrem_gerados++; ctx.stats.pmrem_ms += Math.round(performance.now() - t0);
    }
    return rt;
  },
  update(ctx) {
    const s = ctx.shot, rain = ctx.rain || 0, env = s.env;
    const palco = ctx.palcos?.[env];
    if (palco?.interno && palco.envMap) { this.interior(ctx, palco); return; }
    this.mesh.visible = true;
    const P = skyParams(env, s.sunElev, s.night, rain, palco?.ceu);
    // fundo ao vivo
    applyParams(this.mat, P, ctx.sunDir, ctx.time);
    this.mesh.position.copy(ctx.camera.position);
    // mapa de ambiente (cache por degrau de 0,05 de chuva)
    const rt = this.envFor(ctx, env, s.sunElev, s.night, Math.round(rain / .05));
    const scene = ctx.scene;
    scene.environment = rt.texture; scene.background = rt.texture;
    scene.environmentIntensity = P.envIntensity;
    // névoa
    scene.fog.color.setRGB(P.fog.x, P.fog.y, P.fog.z); scene.fog.density = P.fogDensity;
    // luz ambiente (hemisfério) fraca: o grosso do preenchimento agora vem do environment
    const amb = ctx.ambient;
    amb.color.setRGB(P.zenith.x, P.zenith.y, P.zenith.z).lerp(new THREE.Color(P.horizon.x, P.horizon.y, P.horizon.z), .5);
    const m = Math.max(amb.color.r, amb.color.g, amb.color.b, 1e-4); amb.color.multiplyScalar(1 / m);
    amb.groundColor.setRGB(P.ground.x, P.ground.y, P.ground.z); const mg = Math.max(amb.groundColor.r, amb.groundColor.g, amb.groundColor.b, 1e-4); amb.groundColor.multiplyScalar(1 / mg);
    amb.intensity = .25 * m * (env === "deserto" ? 1 : 1.5);
    // cor do sol (a intensidade continua com o core)
    ctx.sun.color.setRGB(P.sunCol.x, P.sunCol.y, P.sunCol.z).lerp(new THREE.Color(.75, .8, .9), env === "londres" ? .5 : rain * .6);
    ctx.sky.params = P; ctx.sky.envMap = rt.texture; ctx.sky.fogColor = scene.fog.color;
    ctx.sky.horizon = P.horizon; ctx.sky.zenith = P.zenith; ctx.sky.sunColor = P.sunCol;
  },
  // ambiente interno (13): sem céu; luz de ambiente = PMREM da própria sala; sol = luz da janela
  interior(ctx, palco) {
    const scene = ctx.scene, s = ctx.shot;
    this.mesh.visible = false;
    scene.environment = palco.envMap; scene.background = palco.fundo;
    scene.environmentIntensity = (palco.envIntensity ?? 1) * (s.envIntensity ?? 1) * (1 - .7 * (s.night || 0));
    scene.fog.color.copy(palco.nevoa.cor); scene.fog.density = s.fogDensity ?? palco.nevoa.densidade;
    const amb = ctx.ambient;
    amb.color.set(palco.amb.ceu); amb.groundColor.set(palco.amb.chao); amb.intensity = palco.amb.intensidade;
    ctx.sun.color.set(palco.sol.cor);
    const c = ctx.sun.color;
    ctx.sky.params = null; ctx.sky.envMap = palco.envMap; ctx.sky.fogColor = scene.fog.color;
    ctx.sky.sunColor = new THREE.Vector3(c.r, c.g, c.b);
  },
};

// 08 Color grade: o último passe da imagem.
// Dois passes de tela no pipeline do core:
//   order 70  "bloom": em beforeRender extrai os HDR > limiar em 1/2 res, desce para 1/4 e 1/8,
//             borra (gauss separável de 5 amostras lineares) e o shader soma de volta no HDR.
//   order 100 "grade" (final): exposição, white balance, aberração cromática nas bordas, tonemap ACES (Hill),
//             lift/gamma/gain, curva S, saturação, split toning, proteção da faixa de legenda, vinheta,
//             grão animado e sRGB.
// Parâmetros por tomada em LOOKS. Na "transicao" o look interpola de deserto para Londres por ctx.rain.
// Palcos do 13: LOOKS[<ambiente>] (estudio, cozinha, oficina, laboratorio, farmacia_antiga, rua_moderna, fabrica)
// vale para toda tomada desse ambiente; a tomada ajusta com shot.look = { exposure: .2, sat: 1.1, ... }.
// Publica: ctx.grade = { LOOKS, look (atual, já misturado), bloom: {threshold, strength}, override(obj) }.
import * as THREE from "three";

// ---------- looks por tomada ----------
// exposure em stops (EV). temp: + quente / - frio (≈ -1..1). tint: + magenta / - verde.
// lift/gamma/gain: RGB (lift soma nas sombras, gain multiplica, gamma >1 clareia meios-tons).
// contrast: força da curva S (0 = nada). sat: saturação (1 = neutro). shadowTint/highTint: cores do split toning
// (RGB 0..1, 0.5 = neutro), splitBal: -1..1 (desloca o ponto de troca sombra/luz), splitAmt: força.
// vignette, ca (aberração cromática, px na borda a 540 de largura), grain, bloom (força), thr (limiar HDR).
const DESERTO = {
  exposure: .6, temp: .12, tint: .02, auto: .4, key: .18,
  lift: [.018, .012, .0], gamma: [1.0, 1.0, .97], gain: [1.03, 1.0, .93],
  contrast: .22, sat: 1.12,
  shadowTint: [.56, .49, .40], highTint: [.57, .53, .44], splitBal: .1, splitAmt: .22,
  vignette: .32, ca: 1.0, grain: .02, bloom: .55, thr: 1.0,
};
const LONDRES = {
  exposure: .6, temp: -.18, tint: -.02, auto: .5, key: .11,
  lift: [.0, .014, .022], gamma: [.98, 1.0, 1.02], gain: [1.02, 1.0, .97],
  contrast: .28, sat: .92,
  shadowTint: [.36, .52, .56], highTint: [.66, .50, .34], splitBal: -.15, splitAmt: .55,
  vignette: .45, ca: 1.4, grain: .03, bloom: .9, thr: .9,
};
const mix = (a, b, k) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * k) : a + (b - a) * k;
const mixLook = (A, B, k) => Object.fromEntries(Object.keys(A).map(key => [key, mix(A[key], B[key], k)]));
const over = (base, o) => Object.assign({}, base, o);

export const LOOKS = {
  deserto:   over(DESERTO, {}),
  deserto2:  over(DESERTO, { exposure: 0, contrast: .18, splitAmt: .3, vignette: .28 }),      // plano aberto, cortejo
  rei:       over(DESERTO, { exposure: .1, temp: .45, gain: [1.05, 1.0, .9], sat: 1.15, splitAmt: .42, vignette: .38 }), // ouro do rei
  sombra:    over(DESERTO, { exposure: -.1, contrast: .26, sat: 1.05, vignette: .4 }),       // de cima, sol a pino: segura o branco da areia
  transicao: { from: "deserto", to: "londres" },                                              // interpola por ctx.rain
  londres:   over(LONDRES, {}),
  londres2:  over(LONDRES, { exposure: .25, sat: .95, splitAmt: .5 }),
  hanway:    over(LONDRES, { exposure: .45, contrast: .3, vignette: .5, bloom: 1.0 }),
  lama:      over(LONDRES, { exposure: .45, contrast: .3, sat: .9, vignette: .5 }),
  multidao:  over(LONDRES, { exposure: .2, contrast: .24, vignette: .4, ca: 1.0 }),
};
// looks dos palcos (13), por ambiente
const NEUTRO = {
  exposure: .4, temp: 0, tint: 0, auto: .45, key: .18,
  lift: [.01, .01, .01], gamma: [1, 1, 1], gain: [1, 1, 1],
  contrast: .2, sat: 1.05,
  shadowTint: [.5, .5, .5], highTint: [.5, .5, .5], splitBal: 0, splitAmt: 0,
  vignette: .3, ca: .6, grain: .015, bloom: .45, thr: 1.1,
};
const PALCO_LOOKS = {
  estudio:         over(NEUTRO, { exposure: .35, contrast: .26, sat: 1.08, vignette: .38, grain: .008, ca: .4, bloom: .35, shadowTint: [.48, .5, .54], highTint: [.53, .51, .48], splitAmt: .15 }),
  cozinha:         over(NEUTRO, { exposure: .45, temp: .1, sat: 1.08, lift: [.02, .015, .01], gain: [1.03, 1.0, .96], shadowTint: [.46, .5, .52], highTint: [.58, .52, .44], splitAmt: .22, vignette: .32 }),
  oficina:         over(NEUTRO, { exposure: .5, temp: .2, contrast: .28, sat: .98, shadowTint: [.38, .5, .54], highTint: [.64, .52, .38], splitAmt: .38, vignette: .45, grain: .025, bloom: .6 }),
  laboratorio:     over(NEUTRO, { exposure: .45, temp: -.08, tint: -.03, contrast: .24, sat: .88, lift: [.02, .025, .025], shadowTint: [.42, .52, .5], highTint: [.56, .53, .46], splitAmt: .3, vignette: .42, grain: .03, bloom: .5 }),
  farmacia_antiga: over(NEUTRO, { exposure: .5, temp: .25, contrast: .27, sat: .95, lift: [.025, .015, .005], gain: [1.04, 1.0, .9], shadowTint: [.44, .44, .46], highTint: [.66, .54, .38], splitAmt: .4, vignette: .48, grain: .03, bloom: .6 }),
  rua_moderna:     over(NEUTRO, { exposure: .2, temp: .04, contrast: .22, sat: 1.12, shadowTint: [.45, .5, .55], highTint: [.55, .52, .47], splitAmt: .2, vignette: .26, grain: .012 }),
  fabrica:         over(NEUTRO, { exposure: .45, temp: -.12, contrast: .3, sat: .9, lift: [.0, .012, .02], shadowTint: [.38, .5, .56], highTint: [.62, .54, .42], splitAmt: .42, vignette: .45, grain: .028, bloom: .7 }),
};
for (const [k, v] of Object.entries(PALCO_LOOKS)) if (!LOOKS[k]) LOOKS[k] = v;

function currentLook(ctx) {
  const env = ctx.shot?.env;
  const L = LOOKS[ctx.shotName] || PALCO_LOOKS[env] || (env === "londres" ? LOOKS.londres : LOOKS.deserto);
  let look = L;
  if (L.from) {
    const r = Math.min(1, Math.max(0, ctx.rain || 0));
    const k = r * r * (3 - 2 * r);
    look = mixLook(LOOKS[L.from], LOOKS[L.to], k);
    look.exposure += .15 * Math.sin(Math.PI * k); // o céu fecha no meio da troca: compensa um pouco
  }
  if (ctx.shot?.look) look = over(look, ctx.shot.look);
  if (ctx.grade?._override) look = over(look, ctx.grade._override);
  return look;
}

// white balance simples em linear: temperatura (azul<->âmbar) e tint (verde<->magenta), luminância preservada
function wb(temp, tint) {
  const r = 1 + .18 * temp + .04 * tint, g = 1 - .08 * tint, b = 1 - .22 * temp + .04 * tint;
  const l = .2126 * r + .7152 * g + .0722 * b;
  return new THREE.Vector3(r / l, g / l, b / l);
}

const VTX = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;

// ---------- bloom ----------
const PREFILTER = `uniform sampler2D tSrc; uniform vec2 texel; uniform float thr; varying vec2 vUv;
  vec3 pf(vec3 c){ float br = max(c.r, max(c.g, c.b)); float knee = thr * .5;
    float s = clamp(br - thr + knee, 0., 2. * knee); s = s * s / (4. * knee + 1e-4);
    float w = max(s, br - thr) / max(br, 1e-4); return c * w; }
  void main(){ // 4 amostras bilineares = média 4x4: anti-cintilação barata
    vec3 a = pf(min(texture2D(tSrc, vUv + texel * vec2(-1., -1.)).rgb, vec3(40.)));
    vec3 b = pf(min(texture2D(tSrc, vUv + texel * vec2( 1., -1.)).rgb, vec3(40.)));
    vec3 c = pf(min(texture2D(tSrc, vUv + texel * vec2(-1.,  1.)).rgb, vec3(40.)));
    vec3 d = pf(min(texture2D(tSrc, vUv + texel * vec2( 1.,  1.)).rgb, vec3(40.)));
    gl_FragColor = vec4((a + b + c + d) * .25, 1.); }`;
const DOWN = `uniform sampler2D tSrc; uniform vec2 texel; varying vec2 vUv;
  void main(){ vec3 s = texture2D(tSrc, vUv + texel * vec2(-1., -1.)).rgb + texture2D(tSrc, vUv + texel * vec2(1., -1.)).rgb
    + texture2D(tSrc, vUv + texel * vec2(-1., 1.)).rgb + texture2D(tSrc, vUv + texel * vec2(1., 1.)).rgb; gl_FragColor = vec4(s * .25, 1.); }`;
const BLUR = `uniform sampler2D tSrc; uniform vec2 dir; varying vec2 vUv;
  void main(){ // gauss 9 taps em 5 amostras lineares
    vec3 c = texture2D(tSrc, vUv).rgb * .2270270270;
    vec2 o1 = dir * 1.3846153846, o2 = dir * 3.2307692308;
    c += (texture2D(tSrc, vUv + o1).rgb + texture2D(tSrc, vUv - o1).rgb) * .3162162162;
    c += (texture2D(tSrc, vUv + o2).rgb + texture2D(tSrc, vUv - o2).rgb) * .0702702703;
    gl_FragColor = vec4(c, 1.); }`;
const MERGE = `uniform sampler2D tSrc; uniform sampler2D tB2; varying vec2 vUv;
  void main(){ gl_FragColor = vec4(texture2D(tSrc, vUv).rgb * .55 + texture2D(tB2, vUv).rgb * .45, 1.); }`;
const COMPOSITE = `uniform sampler2D tInput; uniform sampler2D tB1; uniform float strength; uniform vec3 bloomTint;
  varying vec2 vUv;
  void main(){ vec3 c = texture2D(tInput, vUv).rgb;
    vec3 b = texture2D(tB1, vUv).rgb;
    gl_FragColor = vec4(c + b * bloomTint * strength, 1.); }`;

// ---------- fotômetro: 1 pixel com a média log da luminância (grade 12x20 com peso no centro) ----------
const METER = `uniform sampler2D tSrc; varying vec2 vUv;
  void main(){ float acc = 0., wsum = 0.;
    for (int j = 0; j < 20; j++) for (int i = 0; i < 12; i++) {
      vec2 p = (vec2(float(i), float(j)) + .5) / vec2(12., 20.);
      vec3 c = min(texture2D(tSrc, p).rgb, vec3(4.)); // lampião/sol não dominam a média
      float l = dot(c, vec3(.2126, .7152, .0722));
      vec2 d = (p - .5) * vec2(1., .8); float w = 1. - .7 * smoothstep(0., .5, length(d));
      acc += log2(l + 1e-4) * w; wsum += w; }
    gl_FragColor = vec4(acc / wsum, 0., 0., 1.); }`;

// ---------- grade final ----------
const GRADE = `uniform sampler2D tInput; uniform vec2 resolution; uniform float time;
  uniform float exposure; uniform vec3 wbMul; uniform vec3 lift; uniform vec3 gammaV; uniform vec3 gain;
  uniform float contrast; uniform float sat; uniform vec3 shadowTint; uniform vec3 highTint; uniform float splitBal; uniform float splitAmt;
  uniform float vignette; uniform float ca; uniform float grain; uniform float textSafe; uniform float frameSeed; uniform sampler2D tLum; uniform float autoAmt; uniform float keyV;
  varying vec2 vUv;
  vec3 aces(vec3 v){ // ACES fitted (Stephen Hill): sRGB linear -> AP1 -> RRT+ODT -> sRGB linear
    const mat3 I = mat3(.59719,.07600,.02840, .35458,.90834,.13383, .04823,.01566,.83777);
    const mat3 O = mat3(1.60475,-.10208,-.00327, -.53108,1.10813,-.07276, -.07367,-.00605,1.07602);
    v = I * v; vec3 a = v * (v + .0245786) - .000090537; vec3 b = v * (.983729 * v + .4329510) + .238081;
    return clamp(O * (a / b), 0., 1.); }
  float luma(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }
  vec3 toSRGB(vec3 c){ c = clamp(c, 0., 1.); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
  vec3 overlay(vec3 base, vec3 b){ return mix(2. * base * b, 1. - 2. * (1. - base) * (1. - b), step(.5, base)); }
  float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  void main(){
    vec2 uv = vUv, d = uv - .5;
    float asp = resolution.x / resolution.y;
    float r2 = dot(d * vec2(asp, 1.), d * vec2(asp, 1.));
    // aberração cromática: só nas bordas (cresce com r^2), deslocamento radial em px de 540
    vec2 off = d * r2 * ca * (resolution.x / 540.) * 4. / resolution;
    vec3 c = vec3(texture2D(tInput, uv - off).r, texture2D(tInput, uv).g, texture2D(tInput, uv + off).b);
    // exposição + white balance (linear, pré-tonemap)
    float avgLog = texture2D(tLum, vec2(.5)).r; // log2 da luminância média da cena
    float autoEv = clamp(log2(keyV) - avgLog, -2., 2.5) * autoAmt;
    c *= exp2(exposure + autoEv) * wbMul;
    // faixa da legenda (y 25%..50% a partir do topo = vUv.y .50..75): comprime só o que estoura, antes do tonemap
    float band = smoothstep(.44, .54, uv.y) * (1. - smoothstep(.72, .80, uv.y));
    float L = luma(c), knee = 1.4;
    float Lc = L > knee ? knee + (L - knee) / (1. + (L - knee) * .9) : L;
    c *= mix(1., Lc / max(L, 1e-5), band * textSafe);
    // tonemap filmic
    c = aces(c);
    // a partir daqui em "display" (gama ~2.2) para as operações de cor ficarem perceptuais
    c = pow(c, vec3(1. / 2.2));
    // lift / gamma / gain (estilo ASC-CDL simplificado)
    c = c * gain + lift * (1. - c);
    c = pow(max(c, 0.), 1. / gammaV);
    // curva S em torno de .45
    vec3 x = clamp(c, 0., 1.);
    vec3 s = x * x * (3. - 2. * x);
    vec3 piv = mix(x, s, contrast); c = piv;
    // saturação
    float Y = luma(c); c = mix(vec3(Y), c, sat);
    // split toning: sombras vs luzes (overlay suave, luminância preservada)
    float w = smoothstep(.15 + splitBal * .2, .75 + splitBal * .2, Y);
    vec3 tone = mix(shadowTint, highTint, w);
    vec3 t = overlay(clamp(c, 0., 1.), tone);
    t *= (Y + 1e-3) / (luma(t) + 1e-3);
    c = mix(c, t, splitAmt);
    // vinheta (oval, mais forte embaixo/em cima do 9:16)
    float v = smoothstep(.95, .2, length(d * vec2(1.1, .95)) * 1.25);
    c *= mix(1., v, vignette);
    // de volta a linear e sRGB exato
    c = pow(clamp(c, 0., 1.), vec3(2.2));
    vec3 o = toSRGB(c);
    // grão de filme animado (mais forte nos meios-tons, monocromático + leve cor)
    vec2 px = floor(uv * resolution * min(1., 540. / resolution.x * 1.)) ;
    float n = hash(px + frameSeed * 37.1) + hash(px * 1.7 + frameSeed * 11.3) - 1.;
    float mid = 1. - abs(luma(o) - .5) * 1.4;
    o += n * grain * mid;
    gl_FragColor = vec4(clamp(o, 0., 1.), 1.); }`;

export default {
  id: "08_color_grade",
  async setup(ctx) {
    const { W, H, renderer } = ctx;
    const mk = (w, h) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0),
      { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    const rtQ = mk(W / 4, H / 4), rtQ2 = mk(W / 4, H / 4), rtE = mk(W / 8, H / 8), rtE2 = mk(W / 8, H / 8);
    const sm = frag => new THREE.ShaderMaterial({ vertexShader: VTX, fragmentShader: frag, depthTest: false, depthWrite: false,
      uniforms: { tSrc: { value: null }, tB2: { value: null }, texel: { value: new THREE.Vector2() }, dir: { value: new THREE.Vector2() }, thr: { value: 1 } } });
    const mPre = sm(PREFILTER), mDown = sm(DOWN), mBlur = sm(BLUR), mMeter = sm(METER), mMerge = sm(MERGE);
    const rtLum = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const qs = new THREE.Scene(), qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mPre); quad.frustumCulled = false; qs.add(quad);
    const pass = (mat, src, dst, setup) => {
      mat.uniforms.tSrc.value = src.texture ?? src; setup && setup(mat.uniforms);
      quad.material = mat; renderer.setRenderTarget(dst); renderer.render(qs, qc);
    };
    const blur2 = (a, b) => { // a -> b (horizontal) -> a (vertical)
      pass(mBlur, a, b, u => u.dir.value.set(1 / a.width, 0));
      pass(mBlur, b, a, u => u.dir.value.set(0, 1 / a.height));
    };

    const grade = {
      LOOKS, look: null, bloom: { threshold: 1, strength: .6 },
      override(o) { grade._override = o; }, _override: null,
    };
    ctx.grade = grade;

    // bloom: order 70, não final
    ctx.addPost({
      order: 70, name: "08_bloom",
      fragmentShader: COMPOSITE,
      uniforms: { tB1: { value: rtQ2.texture }, strength: { value: .6 }, bloomTint: { value: new THREE.Vector3(1, 1, 1) } },
      beforeRender(ctx, m) {
        const look = grade.look || currentLook(ctx);
        const src = m.uniforms.tInput.value;
        // limiar em unidades de cena antes da exposição: o que fica > thr depois da exposição brilha
        const thr = look.thr / Math.pow(2, look.exposure);
        grade.bloom.threshold = thr; grade.bloom.strength = look.bloom;
        // 1/4 res direto: 4 amostras bilineares (cobrem 4x4 texels) com limiar suave
        pass(mPre, src, rtQ, u => { u.texel.value.set(1 / W, 1 / H); u.thr.value = thr; });
        blur2(rtQ, rtQ2);
        pass(mDown, rtQ, rtE, u => u.texel.value.set(.5 / rtQ.width, .5 / rtQ.height));
        blur2(rtE, rtE2);
        pass(mMerge, rtQ, rtQ2, u => { u.tB2.value = rtE.texture; }); // halo largo + médio numa textura só
        m.uniforms.strength.value = look.bloom;
        const warm = ctx.shot?.env === "londres" ? [1.0, .9, .75] : [1.0, .95, .85];
        m.uniforms.bloomTint.value.set(...warm);
      },
    });

    // grade final: order 100
    ctx.addPost({
      order: 100, final: true, name: "08_grade",
      fragmentShader: GRADE,
      uniforms: {
        exposure: { value: 0 }, wbMul: { value: new THREE.Vector3(1, 1, 1) },
        lift: { value: new THREE.Vector3() }, gammaV: { value: new THREE.Vector3(1, 1, 1) }, gain: { value: new THREE.Vector3(1, 1, 1) },
        contrast: { value: .2 }, sat: { value: 1 }, shadowTint: { value: new THREE.Vector3(.5, .5, .5) }, highTint: { value: new THREE.Vector3(.5, .5, .5) },
        splitBal: { value: 0 }, splitAmt: { value: 0 }, vignette: { value: .3 }, ca: { value: 1 }, grain: { value: .03 },
        textSafe: { value: 1 }, frameSeed: { value: 0 }, tLum: { value: rtLum.texture }, autoAmt: { value: 0 }, keyV: { value: .18 },
      },
      beforeRender(ctx, m) {
        const L = grade.look || currentLook(ctx), u = m.uniforms;
        pass(mMeter, m.uniforms.tInput.value, rtLum);
        u.autoAmt.value = L.auto; u.keyV.value = L.key;
        u.exposure.value = L.exposure; u.wbMul.value.copy(wb(L.temp, L.tint));
        u.lift.value.set(...L.lift); u.gammaV.value.set(...L.gamma); u.gain.value.set(...L.gain);
        u.contrast.value = L.contrast; u.sat.value = L.sat;
        u.shadowTint.value.set(...L.shadowTint); u.highTint.value.set(...L.highTint);
        u.splitBal.value = L.splitBal; u.splitAmt.value = L.splitAmt;
        u.vignette.value = L.vignette; u.ca.value = L.ca; u.grain.value = L.grain;
        u.frameSeed.value = (ctx.frame + Math.floor(ctx.time * 30) * 0.618) % 97 + (ctx.shotName.length * 3.1);
        grade.look = null; // recalcula no próximo quadro
      },
    });
  },
  update(ctx) {
    // look do quadro (usa ctx.rain do subquadro final; bloom e grade leem o mesmo)
    ctx.grade.look = currentLook(ctx);
    ctx.stats.grade = ctx.shotName + (LOOKS[ctx.shotName]?.from ? " rain=" + (ctx.rain || 0).toFixed(2) : "");
  },
};

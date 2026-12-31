// 07 Motion blur adaptativo.
// (1) Escolhe ctx.motionBlur.{subframes, shutter} por quadro, medindo quanto a imagem anda na tela:
//     projeta uma grade 3x3 de pontos do mundo (raios da câmera até o chão y=0, ou 80 m se for céu)
//     e o herói, com a câmera da tomada em t-dt e t+dt. Parado -> 1 subquadro; rápido -> até 5,
//     sempre limitado pelo teto ?mb=N (padrão 4) ou window.MB_CAP, e pelo orçamento ?mbms (padrão 2000 ms
//     por quadro): mede o tempo real por subquadro e baixa o teto se N subquadros não couberem.
// (2) Passe barato de pós (order 40): blur direcional pelo fluxo de câmera em espaço de tela
//     (campo bilinear a partir dos 9 vetores da grade), forte nas bordas e fraco no centro.
//     Só entra quando o fluxo passa do limiar e quando há poucos subquadros (< 4); senão sai do ctx.post.
//
// Para que o número de subquadros valha já no quadro pedido (o core lê subframes ANTES de chamar
// update), envolvemos window.renderFrame quando o core o define (Object.defineProperty no setup).
// Se isso não funcionar, update() decide no subquadro 0 e o valor vale para o quadro seguinte.
import * as THREE from "three";
import { SHOTS } from "../core.js";

const Q = new URLSearchParams(location.search);
const CAP = Math.max(1, Math.min(5, +(Q.get("mb") || window.MB_CAP || 4) | 0));
const MAX_SUB = 5;
// orçamento de parede por quadro (ms), medido de uma chamada de renderFrame à seguinte (inclui leitura do quadro)
const BUDGET = +(Q.get("mbms") || window.MB_BUDGET_MS || 2000);

const vtxGrid = [];
for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) vtxGrid.push([-.9 + .9 * i, -.9 + .9 * j]); // NDC, linha de baixo primeiro

const FRAG = `
uniform sampler2D tInput; uniform vec2 resolution;
uniform vec2 f0; uniform vec2 f1; uniform vec2 f2; uniform vec2 f3; uniform vec2 f4;
uniform vec2 f5; uniform vec2 f6; uniform vec2 f7; uniform vec2 f8;
uniform float amount; uniform float centerKeep;
varying vec2 vUv;
// grade 3x3 em uv (.05, .5, .95); f0..f2 = linha de baixo
vec2 flowAt(vec2 uv){
  vec2 g = clamp((uv - .05) / .45, 0., 2.);
  float right = step(1., g.x), top = step(1., g.y);
  vec2 k = g - vec2(right, top);
  vec2 b0 = mix(f0, f1, right), b1 = mix(f1, f2, right);
  vec2 m0 = mix(f3, f4, right), m1 = mix(f4, f5, right);
  vec2 t0 = mix(f6, f7, right), t1 = mix(f7, f8, right);
  vec2 lo0 = mix(b0, m0, top), lo1 = mix(b1, m1, top);
  vec2 hi0 = mix(m0, t0, top), hi1 = mix(m1, t1, top);
  return mix(mix(lo0, lo1, k.x), mix(hi0, hi1, k.x), k.y);
}
void main(){
  vec2 v = flowAt(vUv) * amount;                    // deslocamento total em uv durante o obturador
  vec2 d = (vUv - .5) * vec2(1., resolution.y / resolution.x);
  float edge = smoothstep(.12, .75, length(d) * 1.4);
  v *= mix(centerKeep, 1., edge);
  vec4 c0 = texture2D(tInput, vUv);
  if (dot(v * resolution, v * resolution) < .25) { gl_FragColor = c0; return; }
  vec3 acc = vec3(0.); float wsum = 0.;
  for (int i = 0; i < 9; i++) {
    float s = float(i) / 8. - .5;
    float w = 1. - abs(s) * .8;                       // núcleo triangular suave
    acc += texture2D(tInput, vUv + v * s).rgb * w; wsum += w;
  }
  gl_FragColor = vec4(acc / wsum, c0.a);
}`;

export default {
  id: "07_motion_blur",

  async setup(ctx) {
    const { W, H } = ctx;
    const scale = W / 540;                   // limiares pensados em 540 de largura
    const camA = new THREE.PerspectiveCamera(45, W / H, .05, 600);
    const camB = new THREE.PerspectiveCamera(45, W / H, .05, 600);
    const tmp = new THREE.Vector3(), dir = new THREE.Vector3();
    const flows = vtxGrid.map(() => new THREE.Vector2());
    const st = (ctx.stats.mb = { teto: CAP, orcamento_ms: BUDGET, sub: {}, px: {}, pos: {}, shutter: {} });
    let planned = -1;                         // id do quadro já planejado pelo wrapper

    // Correção do acumulador do core: AdditiveBlending = (SRC_ALPHA, ONE) multiplica a cor pelo peso
    // duas vezes (rgb*w*alpha=w), então N subquadros saem com brilho 1/N. Enquanto o core não troca
    // para (ONE, ONE), trocamos aqui o blending do material de acumulação (reconhecido pelo uniform "weight").
    const r = ctx.renderer, render0 = r.render.bind(r);
    r.render = (scene, cam) => {
      const m = scene.children.length === 1 && scene.children[0].material;
      if (m && m.uniforms && m.uniforms.weight && m.blending === THREE.AdditiveBlending) {
        m.blending = THREE.CustomBlending; m.blendEquation = THREE.AddEquation;
        m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneFactor;
        m.blendSrcAlpha = THREE.OneFactor; m.blendDstAlpha = THREE.OneFactor; m.needsUpdate = true;
        st.corrigiuAcumulador = true;
      }
      return render0(scene, cam);
    };

    function setCam(cam, shot, t) {
      const c = shot.cam(Math.min(1, Math.max(0, t)));
      cam.position.set(...c.pos); cam.fov = c.fov; cam.updateProjectionMatrix(); cam.lookAt(...c.look);
      cam.updateMatrixWorld(true);
    }
    // ponto do mundo visto no pixel ndc da câmera A: chão y=0 (até 80 m) ou 80 m
    function worldAt(ndc, out) {
      out.set(ndc[0], ndc[1], .5).unproject(camA);
      dir.copy(out).sub(camA.position).normalize();
      let d = 80;
      if (dir.y < -1e-3) d = Math.min(80, -camA.position.y / dir.y);
      return out.copy(camA.position).addScaledVector(dir, d);
    }
    function toPx(p, cam) { tmp.copy(p).project(cam); return [tmp.x * W / 2, tmp.y * H / 2, tmp.z]; }

    // mede fluxo (px por 1/30 s) em torno do tempo T (s) da tomada
    function measure(shot, T, dur) {
      const h = 1 / 60;
      const ta = Math.max(0, T - h), tb = Math.min(dur, T + h);
      const k = tb - ta > 1e-6 ? (1 / 30) / (tb - ta) : 0;
      setCam(camA, shot, ta / dur); setCam(camB, shot, tb / dur);
      let maxPx = 0;
      vtxGrid.forEach((ndc, i) => {
        const p = worldAt(ndc, new THREE.Vector3());
        const a = toPx(p, camA), b = toPx(p, camB);
        const fx = (b[0] - a[0]) * k, fy = (b[1] - a[1]) * k;
        flows[i].set(fx / W, fy / H);       // em uv por 1/30 s
        maxPx = Math.max(maxPx, Math.hypot(fx, fy));
      });
      // herói (anda em +z nas tomadas de Londres); medido em relação à câmera
      const hz = t => (shot.hero.walk ? Math.min(1, Math.max(0, t / dur)) * 3 : 0);
      for (const y of [1.0, 2.1]) {
        const a = toPx(new THREE.Vector3(0, y, hz(ta)), camA), b = toPx(new THREE.Vector3(0, y, hz(tb)), camB);
        if (a[2] < 1 && b[2] < 1) maxPx = Math.max(maxPx, Math.hypot(b[0] - a[0], b[1] - a[1]) * k);
      }
      return maxPx;
    }

    const post = {
      order: 40, fragmentShader: FRAG,
      uniforms: Object.assign({ amount: { value: 0 }, centerKeep: { value: .35 } },
        Object.fromEntries(flows.map((_, i) => ["f" + i, { value: new THREE.Vector2() }]))),
      beforeRender(c, m) {
        for (let i = 0; i < 9; i++) m.uniforms["f" + i].value.copy(flows[i]);
        m.uniforms.amount.value = post.uniforms.amount.value;
      },
    };
    let postOn = false;
    function setPost(on) {
      if (on === postOn) return;
      postOn = on;
      const i = ctx.post.indexOf(post);
      if (on && i < 0) ctx.addPost(post);
      if (!on && i >= 0) ctx.post.splice(i, 1);
    }

    function plan(name, t, dur) {
      const shot = SHOTS[name]; if (!shot) return;
      const maxPx = measure(shot, t * dur, dur);
      let shutter = .5;
      let blur = maxPx * shutter;              // rastro em px durante o obturador de 180°
      const legible = 36 * scale;              // acima disso encurta o obturador para não virar borrão
      if (blur > legible) { shutter = .5 * legible / blur; blur = legible; }
      // rastro curto: o passe de pós resolve sozinho (barato); subquadros só quando o rastro é longo
      let n = 1;
      if (blur > 6 * scale) n = Math.ceil(blur / (5 * scale)) + 1;  // ~5 px entre cópias
      if ((shot.carriage || shot.splash) && n < 3) n = 3;           // carruagem/lama: movimento próprio não medido
      const capBudget = perSub > 0 ? Math.max(1, Math.floor(BUDGET / perSub)) : CAP;
      n = Math.max(1, Math.min(MAX_SUB, CAP, capBudget, n));
      st.ms_por_sub = Math.round(perSub);
      ctx.motionBlur.subframes = n; ctx.motionBlur.shutter = shutter;
      // pós: completa o que os subquadros não cobrem (cópias separadas) ou tudo, se n = 1
      const usePost = blur > 1.5 * scale && n < 4;
      post.uniforms.amount.value = usePost ? shutter * (n > 1 ? 1 / n : 1) * 1.0 : 0;
      setPost(usePost);
      st.sub[name] = Math.max(st.sub[name] || 0, n);
      st.px[name] = Math.max(st.px[name] || 0, +blur.toFixed(1));
      st.shutter[name] = +shutter.toFixed(2);
      st.pos[name] = st.pos[name] || usePost;
    }

    // envolve o renderFrame do core assim que ele for definido
    let frameId = 0, perSub = 0, lastStart = 0, lastN = 1;
    try {
      let inner = window.renderFrame;
      const wrap = f => (typeof f === "function" ? (name, t, dur = 4, frame = 0) => {
        const now = performance.now();
        if (lastStart && now - lastStart < 10000) {  // custo por subquadro (limite superior: wall / N)
          const c = (now - lastStart) / lastN; perSub = perSub ? perSub * .6 + c * .4 : c;
        }
        lastStart = now;
        planned = ++frameId; plan(name, t, dur); lastN = ctx.motionBlur.subframes;
        return f(name, t, dur, frame);
      } : f);
      let wrapped = wrap(inner);
      Object.defineProperty(window, "renderFrame", {
        configurable: true, enumerable: true,
        get: () => wrapped, set: f => { inner = f; wrapped = wrap(f); },
      });
      st.modo = "wrapper";
    } catch (e) { st.modo = "update"; }

    this._fallback = c => {
      if (c.sub !== 0 || planned === frameId && st.modo === "wrapper") return;
      plan(c.shotName, c.t, c.dur || 4);      // vale para o próximo quadro
    };
  },

  update(ctx) { if (this._fallback) this._fallback(ctx); },
};

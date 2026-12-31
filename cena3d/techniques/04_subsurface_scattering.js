// 04 Subsurface scattering (aproximado, barato, sem passes extras).
// (1) Translucidez de material fino (copa do guarda-chuva: seda, papel oleado, tecido):
//     luz do sol vinda de TRÁS atravessa o material, tingida pelo albedo (vermelho/dourado acende como abajur),
//     com termo difuso transmitido + termo de espalhamento para frente (distorção pela normal, potência, escala),
//     atenuação por espessura (mais grosso no centro, fino na borda) e faixas escuras nas varetas.
// (2) Pele: wrap lighting + borda avermelhada (luz que "vaza" pela orelha/bochecha), só nas cabeças.
// Publica ctx.sss = { applyTranslucent(material, opts), applySkin(material), uniforms }.
// Tudo entra via onBeforeCompile em MeshStandard/Physical; encadeia com onBeforeCompile anterior (ex.: 01 normal maps).
import * as THREE from "three";

// uniformes compartilhados por todos os materiais (atualizados 1x por subquadro)
const U = {
  sssSunDirView: { value: new THREE.Vector3(0, 1, 0) }, // direção PARA o sol, espaço de visão
  sssSunColor: { value: new THREE.Color(1, 1, 1) },     // cor * intensidade do sol
};

const PRESETS = {
  // distortion: quanto a normal entorta a luz transmitida; power/scale: foco e força do brilho para frente
  // diffuse: transmissão difusa (luz batendo do outro lado); thickness: 0 fino .. 1 grosso; ribs: nº de varetas
  parasol:  { distortion: .25, power: 3.0, scale: 2.2, diffuse: 1.4, thickness: .5, ribShadow: .55, ambient: .05 },
  papel:    { distortion: .20, power: 2.5, scale: 1.9, diffuse: 1.35, thickness: .22, ribShadow: .4, ambient: .06 },
  classico: { distortion: .30, power: 4.0, scale: .6, diffuse: .45, thickness: .75, ribShadow: .35, ambient: .02 },
};

function chainCompile(material, key, inject) {
  if (material.userData["sss_" + key]) return material;
  material.userData["sss_" + key] = true;
  const prev = material.onBeforeCompile;
  const prevKey = material.customProgramCacheKey;
  material.onBeforeCompile = (shader, renderer) => {
    if (prev && prev !== THREE.Material.prototype.onBeforeCompile) prev.call(material, shader, renderer);
    inject(shader);
  };
  material.customProgramCacheKey = () => (prevKey ? prevKey.call(material) : "") + "|sss_" + key + JSON.stringify(material.userData.sssOpts || {});
  material.needsUpdate = true;
  return material;
}

function applyTranslucent(material, opts = {}) {
  if (!material || !material.isMeshStandardMaterial) return material;
  const o = Object.assign({}, PRESETS.parasol, typeof opts === "string" ? PRESETS[opts] : (PRESETS[opts.preset] || {}), typeof opts === "object" ? opts : {});
  material.userData.sssOpts = { d: o.distortion, p: o.power, s: o.scale, f: o.diffuse, th: o.thickness, rs: o.ribShadow, a: o.ambient };
  material.side = THREE.DoubleSide;
  const f = v => Number(v).toFixed(4);
  return chainCompile(material, "trans", shader => {
    Object.assign(shader.uniforms, U);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vSssUv;")
      .replace("#include <uv_vertex>", "#include <uv_vertex>\nvSssUv = uv;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vSssUv;\nuniform vec3 sssSunDirView;\nuniform vec3 sssSunColor;")
      .replace("#include <opaque_fragment>", `
      {
        vec3 L = normalize(sssSunDirView);
        vec3 N = normalize(normal);              // já virada para o lado visto (DoubleSide)
        vec3 V = normalize(geometryViewDir);     // para a câmera
        // espessura: mais grossa perto do centro (camadas, cabo), fina na borda
        float k = clamp(vSssUv.y, 0.0, 1.0);
        float thick = ${f(o.thickness)} * (1.35 - 0.7 * k);
        vec3 alb = diffuseColor.rgb;
        // absorção de Beer: cores do próprio material atravessam, o resto some (tinge e satura)
        vec3 trans = exp(-thick * 6.0 * (1.0 - alb)) * mix(vec3(1.0), alb, 0.55);
        // varetas: faixa escura em cada costura (uv.x tem 1 unidade por gomo)
        float ribs = fract(vSssUv.x);
        float rd = min(ribs, 1.0 - ribs);
        float ribMask = 1.0 - ${f(o.ribShadow)} * (1.0 - smoothstep(0.006, 0.03, rd));
        // costura dos gomos fica um pouco mais clara (tecido esticado, mais fino)
        float seam = 1.0 + 0.12 * smoothstep(0.35, 0.5, rd);
        // 1) transmissão difusa: luz chegando pelo outro lado da folha
        float back = clamp(dot(-N, L), 0.0, 1.0);
        // 2) espalhamento para frente (Barré-Brisebois): luz do sol atravessando em direção ao olho
        vec3 Lt = L + N * ${f(o.distortion)};
        float fwd = pow(clamp(dot(V, -Lt), 0.0, 1.0), ${f(o.power)}) * ${f(o.scale)};
        float tr = ${f(o.diffuse)} * back + fwd * step(0.0, -dot(N, L) + 0.2) + ${f(o.ambient)};
        vec3 sssLight = sssSunColor * trans * tr * ribMask * seam * (1.0 / PI);
        outgoingLight += sssLight;
      }
      #include <opaque_fragment>`);
  });
}

function applySkin(material, opts = {}) {
  if (!material || !material.isMeshStandardMaterial) return material;
  const wrap = opts.wrap ?? .5, rim = opts.rim ?? .35;
  material.userData.sssOpts = { w: wrap, rim };
  const f = v => Number(v).toFixed(4);
  return chainCompile(material, "skin", shader => {
    Object.assign(shader.uniforms, U);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 sssSunDirView;\nuniform vec3 sssSunColor;")
      .replace("#include <opaque_fragment>", `
      {
        vec3 L = normalize(sssSunDirView);
        vec3 N = normalize(normal);
        vec3 V = normalize(geometryViewDir);
        float nl = dot(N, L);
        // wrap lighting: o terminador avança para o lado escuro, com tom avermelhado (sangue sob a pele)
        float w = ${f(wrap)};
        float wrapNL = clamp((nl + w) / (1.0 + w), 0.0, 1.0);
        float extra = max(wrapNL - clamp(nl, 0.0, 1.0), 0.0);
        vec3 sc = vec3(1.0, 0.42, 0.30);
        vec3 skinAdd = sssSunColor * diffuseColor.rgb * (1.0 / PI) * extra * sc;
        // borda: luz que atravessa a parte fina (contra-luz), forte quando o sol está atrás
        float rimT = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0);
        float behind = clamp(dot(-V, L) * 0.5 + 0.5, 0.0, 1.0);
        skinAdd += sssSunColor * diffuseColor.rgb * (1.0 / PI) * rimT * behind * ${f(rim)} * vec3(1.0, 0.35, 0.22);
        outgoingLight += skinAdd;
      }
      #include <opaque_fragment>`);
  });
}

function presetFor(style) { return PRESETS[style] ? style : "classico"; }

function treatHero(ctx) {
  const u = ctx.world.hero; if (!u) return;
  const canopy = u.userData.canopy; if (!canopy) return;
  const style = u.userData.style || "classico";
  // material próprio (não compartilhado), mantendo o que outros módulos já puseram nele
  const m = canopy.material;
  if (m.userData.sss_trans) return;
  const opts = { preset: presetFor(style) };
  if (style === "papel") { m.roughness = Math.min(m.roughness, .45); } // papel oleado: brilho leve
  applyTranslucent(m, opts);
  ctx.stats.sss_hero = style;
}

function treatHeads(ctx, root) {
  let n = 0;
  root.traverse(o => {
    if (o.isMesh && o.name === "head" && o.material && !o.material.userData.sss_skin) {
      if (!o.material.userData.sss_own) { o.material = o.material.clone(); o.material.userData.sss_own = true; } // não contaminar materiais compartilhados com roupa
      applySkin(o.material); n++;
    }
  });
  ctx.stats.sss_heads = (ctx.stats.sss_heads || 0) + n;
}

export default {
  id: "04_subsurface_scattering",
  async setup(ctx) {
    ctx.sss = { applyTranslucent, applySkin, uniforms: U, presets: PRESETS };
    ctx.stats.sss_heads = 0;
    for (const p of Object.values(ctx.world.heroPersons || {})) treatHeads(ctx, p);
    for (const p of ctx.world.people || []) treatHeads(ctx, p);
    treatHero(ctx);
    ctx.world.onHero.push(treatHero);
    // pessoas criadas depois (ex.: por módulos que rodam após o 04): varre uma vez por tomada
    ctx.world.onShot.push(c => treatHeads(c, c.scene));
  },
  update(ctx) {
    const cam = ctx.camera;
    cam.updateMatrixWorld();
    const d = ctx.sunDir || new THREE.Vector3(0, 1, 0);
    U.sssSunDirView.value.copy(d).transformDirection(cam.matrixWorldInverse);
    U.sssSunColor.value.copy(ctx.sun.color).multiplyScalar(ctx.sun.intensity);
    // guarda-chuva recriado sem disparar onHero (segurança)
    if (ctx.world.hero && ctx.world.hero.userData.canopy && !ctx.world.hero.userData.canopy.material.userData.sss_trans) treatHero(ctx);
  },
};

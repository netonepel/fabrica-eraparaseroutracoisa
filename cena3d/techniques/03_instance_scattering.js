// 03 Instance scattering: muitos objetos com InstancedMesh, espalhados de forma determinística (ctx.rng).
//  - chuva: streaks em volta da câmera, movidos no vertex shader (nenhum custo de CPU por gota)
//  - respingos: anéis + coroinha no chão onde a chuva bate (Londres e transicao)
//  - deserto: pedras, tufos de capim seco, conchas e cascalho nas dunas (mais denso perto do herói/câmera)
//  - multidao: pessoas com guarda-chuva andando em +z e -z (corpo, pernas, braço, cabeça, cabo e copa instanciados)
//  - damas (londres2): damas de vestido com sombrinhas menores
//  - poeira no ar dos palcos internos do 13 (palco.poeira = {caixa, n, brilho, cor}): pontos que flutuam devagar,
//    brilham e piscam, movidos no shader (shot.poeira = 0..2 multiplica o brilho; 0 desliga)
// Publica ctx.scatter = { rain, rings, crowd, ladies, desert, dust } e números em ctx.stats.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const RAIN_MAX = 7000, RING_MAX = 1400;
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3();
const tmpE = new THREE.Euler(), UP = new THREE.Vector3(0, 1, 0);

// ---------------- chuva ----------------
function makeRain(ctx) {
  const R = ctx.rng(3301);
  const geo = new THREE.PlaneGeometry(1, 1);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uCenter: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3(16, 14, 26) },
      uVel: { value: new THREE.Vector3(1.4, -9, .6) }, uLen: { value: .55 }, uWidth: { value: .011 },
      uColor: { value: new THREE.Color(.5, .55, .65) }, uShelter: { value: new THREE.Vector4(0, -99, 0, 0) },
    },
    vertexShader: `
      uniform float uTime, uLen, uWidth; uniform vec3 uCenter, uBox, uVel; uniform vec4 uShelter;
      varying float vA; varying float vY;
      void main(){
        vec3 base = instanceMatrix[3].xyz;                       // [0,1)^3
        float h = fract(sin(dot(base, vec3(12.9898,78.233,37.719))) * 43758.5453);
        float sp = .8 + .4 * h;
        vec3 lo = uCenter - uBox * .5;
        vec3 p = base * uBox + uVel * sp * uTime;
        p = lo + mod(p - lo, uBox);
        vec3 dir = normalize(uVel);
        vec3 toCam = normalize(cameraPosition - p);
        vec3 side = normalize(cross(dir, toCam));
        vec3 wp = p + dir * (position.y * uLen * sp) + side * (position.x * uWidth * (1. + .6*h));
        vec3 q = abs(p - uCenter) / (uBox * .5);
        float edge = 1. - smoothstep(.7, 1., max(q.x, max(q.y, q.z)));
        float dc = length(cameraPosition - p);
        float near = smoothstep(.7, 2.6, dc);
        float far = 1. - smoothstep(10., 18., dc);
        // abrigo: sem gota embaixo da copa do herói
        vec2 dh = p.xz - uShelter.xz;
        float shel = (p.y < uShelter.y && dot(dh, dh) < uShelter.w * uShelter.w) ? 0. : 1.;
        vA = edge * near * (.35 + .65 * far) * shel * (.55 + .45 * h);
        vY = position.y + .5;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
      }`,
    fragmentShader: `
      uniform vec3 uColor; varying float vA; varying float vY;
      void main(){
        float a = vA * smoothstep(0., .35, vY) * (1. - smoothstep(.75, 1., vY));
        gl_FragColor = vec4(uColor * a, a);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, RAIN_MAX);
  for (let i = 0; i < RAIN_MAX; i++) { tmpM.makeTranslation(R(), R(), R()); mesh.setMatrixAt(i, tmpM); }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.frustumCulled = false; mesh.renderOrder = 10; mesh.name = "chuva_instancias";
  mesh.count = 0; mesh.visible = false;
  return mesh;
}

// ---------------- poeira no ar (palcos internos) ----------------
const DUST_MAX = 1200;
function makeDust(ctx) {
  const R = ctx.rng(1717), pos = new Float32Array(DUST_MAX * 3);
  for (let i = 0; i < pos.length; i++) pos[i] = R();
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uMin: { value: new THREE.Vector3() }, uMax: { value: new THREE.Vector3(1, 1, 1) },
      uSize: { value: .0035 }, uH: { value: ctx.H }, uColor: { value: new THREE.Color(1, .95, .85) }, uBright: { value: .5 } },
    vertexShader: `
      uniform float uTime, uSize, uH; uniform vec3 uMin, uMax; varying float vA;
      void main(){
        vec3 b = position; float h = fract(sin(dot(b, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
        vec3 sz = uMax - uMin;
        vec3 drift = vec3(sin(uTime * .15 + h * 30.) * .12 + uTime * .01, uTime * (.006 + .018 * h) * (h > .5 ? 1. : -1.), cos(uTime * .11 + h * 17.) * .12);
        vec3 p = uMin + mod(b * sz + drift, sz);
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        float d = -mv.z;
        gl_PointSize = clamp(uSize * (.5 + h) * uH / max(d, .05), 1., 18.);
        float tw = .55 + .45 * sin(uTime * (1.2 + h * 3.) + h * 40.);
        vA = tw * smoothstep(.2, .7, d) * (1. - smoothstep(4., 10., d)) * step(0., d);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uBright; varying float vA;
      void main(){ float r = length(gl_PointCoord - .5); float a = 1. - smoothstep(0., .5, r); a = a * a * vA * uBright;
        gl_FragColor = vec4(uColor * a, a); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false; pts.renderOrder = 11; pts.visible = false; pts.name = "poeira_palco"; pts.userData.noCull = true;
  return pts;
}

// ---------------- respingos no chão ----------------
function makeRings() {
  const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
  const common = `
    uniform float uTime, uRain;
    float hsh(float n){ return fract(sin(n) * 43758.5453); }
  `;
  // anel que abre e some; a cada ciclo o ponto pula um pouco (não fica repetindo no mesmo lugar)
  const ringMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uRain: { value: 0 }, uMaxR: { value: .11 }, uColor: { value: new THREE.Color(.55, .6, .7) } },
    vertexShader: common + `
      uniform float uMaxR; varying vec2 vUv; varying float vLife; varying float vOn;
      void main(){
        vec3 c = instanceMatrix[3].xyz;
        float id = dot(c, vec3(17.13, 3.7, 29.41));
        float per = .45 + .45 * hsh(id);
        float k = uTime / per + hsh(id + 1.3);
        float cyc = floor(k); vLife = fract(k);
        vOn = step(hsh(id + cyc * 7.1), uRain);                 // menos chuva -> menos anéis
        vec2 jit = (vec2(hsh(id + cyc * 3.3), hsh(id + cyc * 5.9)) - .5) * .6;
        float sc = uMaxR * (.7 + .6 * hsh(id + 9.)) * 2.;
        vec3 wp = c + vec3(jit.x, .012, jit.y) + vec3(position.x, 0., position.z) * sc;
        vUv = uv;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
      }`,
    fragmentShader: `
      uniform vec3 uColor; varying vec2 vUv; varying float vLife; varying float vOn;
      void main(){
        float d = length(vUv - .5) * 2.;
        float r = sqrt(vLife);
        float w = .06 + .1 * vLife;
        float ring = smoothstep(w, 0., abs(d - r)) + .5 * smoothstep(w, 0., abs(d - r * .55)) * step(.25, vLife);
        float a = ring * pow(1. - vLife, 1.6) * vOn * step(d, 1.);
        gl_FragColor = vec4(uColor * a, a);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const rings = new THREE.InstancedMesh(geo, ringMat, RING_MAX);
  // coroinha: billboard vertical com gotinhas que sobem no começo do ciclo
  const cgeo = new THREE.PlaneGeometry(1, 1); cgeo.translate(0, .5, 0);
  const crownMat = new THREE.ShaderMaterial({
    uniforms: ringMat.uniforms,
    vertexShader: common + `
      varying vec2 vUv; varying float vLife; varying float vOn;
      void main(){
        vec3 c = instanceMatrix[3].xyz;
        float id = dot(c, vec3(17.13, 3.7, 29.41));
        float per = .45 + .45 * hsh(id);
        float k = uTime / per + hsh(id + 1.3);
        float cyc = floor(k); vLife = fract(k);
        vOn = step(hsh(id + cyc * 7.1), uRain) * step(vLife, .3);
        vec2 jit = (vec2(hsh(id + cyc * 3.3), hsh(id + cyc * 5.9)) - .5) * .6;
        vec3 ctr = c + vec3(jit.x, 0., jit.y);
        vec3 toCam = cameraPosition - ctr; toCam.y = 0.; toCam = normalize(toCam + vec3(1e-4, 0., 0.));
        vec3 side = vec3(toCam.z, 0., -toCam.x);
        float s = .09 * (.6 + .8 * hsh(id + 4.));
        vec3 wp = ctr + side * position.x * s * 1.4 + vec3(0., position.y * s, 0.);
        vUv = uv;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
      }`,
    fragmentShader: `
      uniform vec3 uColor; varying vec2 vUv; varying float vLife; varying float vOn;
      void main(){
        float l = vLife / .3;
        float a = 0.;
        for (int i = 0; i < 5; i++) {
          float fi = float(i);
          float x = .5 + (fi - 2.) * .17 * (.4 + l);
          float y = sin(l * 3.14159) * (.55 + .35 * fract(fi * .618)) ;
          vec2 dd = (vUv - vec2(x, y)) * vec2(1., .6);
          a += smoothstep(.07, .0, length(dd));
        }
        a *= (1. - l) * vOn * 1.4;
        gl_FragColor = vec4(uColor * a, a);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const crowns = new THREE.InstancedMesh(cgeo, crownMat, RING_MAX);
  crowns.instanceMatrix = rings.instanceMatrix; // mesmos pontos
  for (const m of [rings, crowns]) { m.frustumCulled = false; m.count = 0; m.visible = false; m.renderOrder = 9; }
  rings.name = "respingos_aneis"; crowns.name = "respingos_coroa";
  return { rings, crowns, mat: ringMat };
}

function insideBuilding(lay, x, z, pad = 0) {
  for (const b of lay.buildings || []) {
    if (Math.abs(x - b.x) < b.w / 2 + pad && Math.abs(z - b.z) < b.d / 2 + pad) return true;
  }
  return false;
}

// espalha pontos de respingo no chão que a tomada enxerga (raio da câmera em t=0, .5, 1 contra o terreno)
function placeRings(ctx, S) {
  const shot = ctx.shot, gh = ctx.world.groundHeight, lay = ctx.world.layout;
  const R = ctx.rng(7717 + ctx.shotName.length * 131);
  const cam = new THREE.PerspectiveCamera(50, ctx.W / ctx.H, .05, 200);
  const ray = new THREE.Vector3(), o = new THREE.Vector3();
  let n = 0, tries = 0;
  while (n < RING_MAX && tries < RING_MAX * 6) {
    tries++;
    const c = shot.cam(Math.floor(R() * 3) / 2);
    cam.position.set(...c.pos); cam.fov = c.fov; cam.updateProjectionMatrix(); cam.lookAt(...c.look); cam.updateMatrixWorld();
    // mais amostras na metade de baixo da tela (chão perto da câmera)
    const sx = (R() * 2 - 1) * 1.15, sy = -1.1 + Math.pow(R(), 1.3) * 2.2;
    ray.set(sx, sy, .5).unproject(cam).sub(cam.position).normalize();
    if (ray.y > -.02) continue;
    o.copy(cam.position);
    let y0 = gh(o.x, o.z), d = (o.y - y0) / -ray.y;
    for (let it = 0; it < 3; it++) { const px = o.x + ray.x * d, pz = o.z + ray.z * d; y0 = gh(px, pz); d = (o.y - y0) / -ray.y; }
    if (d < .3 || d > 32) continue;
    const x = o.x + ray.x * d, z = o.z + ray.z * d;
    if (shot.env === "londres" && insideBuilding(lay, x, z)) continue;
    tmpM.makeTranslation(x, gh(x, z), z); S.rings.setMatrixAt(n++, tmpM);
  }
  S.rings.instanceMatrix.needsUpdate = true;
  S.ringCount = n;
}

// ---------------- deserto ----------------
function rockGeo() {
  const g = new THREE.IcosahedronGeometry(1, 1);
  const p = g.attributes.position, R = Math.random; // forma fixa abaixo
  const r = (i) => { const s = Math.sin(i * 91.7) * 43758.5453; return s - Math.floor(s); };
  const map = new Map();
  for (let i = 0; i < p.count; i++) {
    const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    if (!map.has(key)) map.set(key, .78 + .4 * r(map.size + 1));
    const k = map.get(key);
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * .7, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
}
function tuftGeo() {
  const blades = [];
  const r = (i) => { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); };
  for (let i = 0; i < 9; i++) {
    const h = .22 + .2 * r(i + 1);
    const b = new THREE.ConeGeometry(.012, h, 3, 1); b.translate(0, h / 2, 0);
    const lean = .25 + .45 * r(i + 7), a = i / 9 * Math.PI * 2 + r(i + 3);
    b.rotateZ(lean); b.rotateY(a); b.translate(Math.cos(a) * .03, 0, Math.sin(a) * .03);
    blades.push(b.toNonIndexed());
  }
  const g = mergeGeometries(blades); g.computeVertexNormals();
  return g;
}

function makeDesert(ctx) {
  const lay = ctx.world.layout, gh = ctx.world.groundHeight;
  const R = ctx.rng(9091);
  const blocked = (x, z, pad) => {
    if (x * x + z * z < 1.4 * 1.4) return true;               // herói / servo
    for (const p of lay.palms || []) if ((x - p.x) ** 2 + (z - p.z) ** 2 < (pad + .8 * (p.s || 1)) ** 2) return true;
    const pl = lay.pool; if (pl && Math.abs(x - pl.x) < pl.w / 2 + pad + .3 && Math.abs(z - pl.z) < pl.d / 2 + pad + .3) return true;
    return insideBuilding(lay, x, z, pad);
  };
  const normalAt = (x, z) => {
    const e = .3, hx = gh(x + e, z) - gh(x - e, z), hz = gh(x, z + e) - gh(x, z - e);
    return tmpP.set(-hx, 2 * e, -hz).normalize();
  };
  const sets = [
    { name: "pedras", n: 420, geo: rockGeo(), rMax: 70, pow: 2.0, size: [.06, .45], sink: .35, shadow: true,
      mat: new THREE.MeshStandardMaterial({ roughness: .95, flatShading: true }), cols: ["#9c7a55", "#86684a", "#6f5a47", "#b08c62", "#7a5e44"] },
    { name: "capim", n: 650, geo: tuftGeo(), rMax: 55, pow: 1.8, size: [.6, 1.5], sink: .02, shadow: true,
      mat: new THREE.MeshStandardMaterial({ roughness: .9, side: THREE.DoubleSide }), cols: ["#b59a5a", "#a88a4c", "#c7ad6e", "#8d7a45", "#9e8550"] },
    { name: "conchas", n: 900, geo: (() => { const g = new THREE.SphereGeometry(1, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, .35, .8); return g; })(),
      rMax: 25, pow: 2.2, size: [.025, .06], sink: .2, shadow: false,
      mat: new THREE.MeshStandardMaterial({ roughness: .5 }), cols: ["#efe3cf", "#e8d4bb", "#f4ece0", "#dcc3a8", "#e9cdb8"] },
    { name: "cascalho", n: 2600, geo: new THREE.DodecahedronGeometry(1, 0),
      rMax: 30, pow: 2.4, size: [.015, .05], sink: .4, shadow: false,
      mat: new THREE.MeshStandardMaterial({ roughness: .95, flatShading: true }), cols: ["#8a6f52", "#6d5844", "#a58662", "#5d4c3d", "#9a7d5b"] },
  ];
  const out = {};
  const col = new THREE.Color();
  for (const s of sets) {
    const mesh = new THREE.InstancedMesh(s.geo, s.mat, s.n);
    let k = 0, tries = 0;
    while (k < s.n && tries < s.n * 8) {
      tries++;
      const r = 1.2 + Math.pow(R(), s.pow) * s.rMax, a = R() * Math.PI * 2;  // mais denso perto do centro (câmeras ficam perto)
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const sc = s.size[0] + (s.size[1] - s.size[0]) * Math.pow(R(), 2.5);
      if (blocked(x, z, sc)) continue;
      const nrm = normalAt(x, z);
      tmpQ.setFromUnitVectors(UP, nrm);
      const spin = new THREE.Quaternion().setFromAxisAngle(UP, R() * Math.PI * 2);
      tmpQ.multiply(spin);
      if (s.name === "conchas" && R() < .5) tmpQ.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), .5));
      const sy = s.name === "pedras" ? sc * (.6 + .6 * R()) : sc;
      tmpS.set(sc * (.8 + .4 * R()), sy, sc * (.8 + .4 * R()));
      const y = gh(x, z) - sy * s.sink;
      tmpM.compose(tmpP.set(x, y, z), tmpQ, tmpS);
      mesh.setMatrixAt(k, tmpM);
      col.set(s.cols[Math.floor(R() * s.cols.length)]).multiplyScalar(.85 + .3 * R());
      mesh.setColorAt(k, col);
      k++;
    }
    mesh.count = k;
    mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = s.shadow; mesh.receiveShadow = true; mesh.name = "deserto_" + s.name;
    mesh.computeBoundingSphere();
    ctx.world.envGroups.deserto.add(mesh);
    out[s.name] = mesh;
    ctx.stats["inst_deserto_" + s.name] = k;
  }
  return out;
}

// ---------------- pedestres com guarda-chuva (multidão e damas) ----------------
function makeWalkers(ctx, opt) {
  const { n, lady, seed } = opt;
  const R = ctx.rng(seed);
  const umbR = lady ? .62 : .82;
  const baseUmb = ctx.makeUmbrella({ style: "classico", radius: 1, ribs: lady ? 10 : 8 });
  const canopyGeo = baseUmb.userData.canopy.geometry.clone();
  canopyGeo.scale(umbR, umbR * (lady ? 1.25 : 1), umbR);
  const parts = {};
  const mk = (name, geo, mat, count, shadow) => {
    const m = new THREE.InstancedMesh(geo, mat, count);
    m.castShadow = shadow; m.receiveShadow = false; m.frustumCulled = false; m.name = (lady ? "damas_" : "multidao_") + name;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    parts[name] = m; return m;
  };
  const white = (r) => new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: r });
  mk("copa", canopyGeo, new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: .45, side: THREE.DoubleSide }), n, true);
  mk("cabo", new THREE.CylinderGeometry(.012, .012, 1, 5), new THREE.MeshStandardMaterial({ color: "#2a2a2a", metalness: .7, roughness: .4 }), n, false);
  mk("cabeca", new THREE.SphereGeometry(.115, 10, 8), white(.6), n, false);
  mk("braco", new THREE.CapsuleGeometry(.045, .36, 2, 5), white(.85), n, false);
  if (lady) {
    mk("vestido", new THREE.ConeGeometry(.36, 1.25, 12, 1, true), new THREE.MeshStandardMaterial({ color: "#fff", roughness: .8, side: THREE.DoubleSide }), n, true);
    mk("tronco", new THREE.CapsuleGeometry(.14, .32, 3, 8), white(.8), n, false);
  } else {
    mk("tronco", new THREE.CapsuleGeometry(.19, .5, 3, 8), white(.85), n, true);
    mk("perna", new THREE.CapsuleGeometry(.065, .66, 2, 6), white(.9), n * 2, false);
    mk("chapeu", new THREE.CylinderGeometry(.12, .13, .16, 8), white(.6), n, false);
  }
  // pessoas: faixa, sentido, velocidade, fase
  const lay = ctx.world.layout, hw = lay.street?.halfWidth ?? 4, sw = lay.street?.sidewalk ?? 1.6;
  const people = [];
  const coats = lady ? ["#5b2b3f", "#2f3f5c", "#6a5a3a", "#3e4a3a", "#7a3b2e", "#4a3a5a", "#8a7a6a", "#2b2b33"] : ["#1e1e24", "#2b2b33", "#3a3328", "#26303a", "#3d2a26", "#2a3326", "#45403a", "#1a1a1e"];
  const umbs = lady ? ["#f2d0d8", "#e9e2c8", "#c9d8ec", "#d8c2e6", "#f4e6cc", "#b84a62", "#ffffff", "#e0b8a0"]
                    : ["#16161b", "#16161b", "#16161b", "#1c1c22", "#121216", "#8c1d24", "#1f3a6b", "#2e5a36", "#c99a2e", "#5a1f3a", "#b0362c", "#e3e1dc"];
  const skins = ["#c8946c", "#a8774f", "#e0b291", "#8a5a3a", "#d9a47e"];
  const zMin = opt.zMin, zMax = opt.zMax, span = zMax - zMin;
  if (lady) {
    for (let i = 0; i < n; i++) {
      // o 12 já põe damas nas calçadas perto do herói (|x|~4,9, z<14): as instanciadas ficam na rua
      // (|x| 1,6..3,3) e, nas calçadas, só mais longe (z0 >= 14)
      const side = i % 2 ? 1 : -1, onWalk = i % 3 === 2;
      const x = onWalk ? side * (hw + .35 + R() * (sw - .7)) : side * (1.6 + R() * 1.7);
      const z0 = onWalk ? 14 + R() * (zMax - 14) : zMin + span * (i + R() * .6) / n;
      people.push({ x, z0, dir: onWalk ? 1 : (R() < .5 ? 1 : -1), sp: .45 + .35 * R(), ph: R() * 6.28 });
    }
  } else {
    const lanes = [];
    for (let x = -(hw + sw - .45); x <= hw + sw - .45 + 1e-6; x += 1.05) if (Math.abs(x) > .95) lanes.push(x);
    const per = Math.ceil(n / lanes.length);
    let k = 0;
    for (let li = 0; li < lanes.length && k < n; li++) {
      const dir = lanes[li] > 0 ? -1 : 1; // mão inglesa à parte: cada lado num sentido
      const sp = 1.0 + .35 * R();
      for (let j = 0; j < per && k < n; j++, k++) {
        people.push({ x: lanes[li] + (R() - .5) * .3, z0: zMin + span * (j + .2 + R() * .5) / per, dir, sp: sp * (.97 + .06 * R()), ph: R() * 6.28 });
      }
    }
  }
  // postes do 12 na faixa da pessoa: desvia um pouco ao passar (lista por pessoa, calculada uma vez)
  for (const p of people) p.lamps = (lay.lamps || []).filter(l => Math.abs(l.x - p.x) < .55).map(l => ({ x: l.x, z: l.z }));
  const col = new THREE.Color();
  people.forEach((p, i) => {
    p.coat = coats[Math.floor(R() * coats.length)]; p.umb = umbs[Math.floor(R() * umbs.length)];
    p.skin = skins[Math.floor(R() * skins.length)];
    p.h = (lady ? .92 : .95) + R() * .1; p.tilt = (R() - .5) * .16; p.uy = R() * .12;
    parts.copa.setColorAt(i, col.set(p.umb));
    parts.tronco.setColorAt(i, col.set(p.coat));
    parts.braco.setColorAt(i, col.set(p.coat));
    parts.cabeca.setColorAt(i, col.set(p.skin));
    parts.cabo.setColorAt(i, col.set("#2a2a2a"));
    if (lady) parts.vestido.setColorAt(i, col.set(p.coat).offsetHSL(0, 0, .04));
    else {
      parts.chapeu.setColorAt(i, col.set(R() < .7 ? "#141417" : "#3a2e24"));
      parts.perna.setColorAt(2 * i, col.set("#1b1b1f")); parts.perna.setColorAt(2 * i + 1, col.set("#1b1b1f"));
    }
  });
  for (const m of Object.values(parts)) if (m.instanceColor) m.instanceColor.needsUpdate = true;
  const group = new THREE.Group(); group.name = lady ? "damas" : "multidao";
  for (const m of Object.values(parts)) group.add(m);
  group.visible = false;
  return { group, parts, people, n, lady, zMin, zMax, span, umbR };
}

const Lm = new THREE.Matrix4(), Pm = new THREE.Matrix4(), Om = new THREE.Matrix4();
function setPart(mesh, i, P, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  tmpE.set(rx, ry, rz); tmpQ.setFromEuler(tmpE);
  Lm.compose(tmpP.set(x, y, z), tmpQ, tmpS.set(sx, sy, sz));
  Om.multiplyMatrices(P, Lm); mesh.setMatrixAt(i, Om);
}
function updateWalkers(ctx, W, count) {
  const gh = ctx.world.groundHeight, t = ctx.time, P = W.parts;
  const hero = ctx.world.heroPerson?.position;
  let shown = 0;
  for (let i = 0; i < count && i < W.people.length; i++) {
    const p = W.people[i];
    let z = p.z0 + p.dir * p.sp * t;
    z = W.zMin + (((z - W.zMin) % W.span) + W.span) % W.span;
    let x = p.x;
    for (const l of p.lamps) {
      const dz = Math.abs(z - l.z);
      if (dz < 1.2) { const k = .5 * (1 + Math.cos(Math.PI * dz / 1.2)); x += Math.sign(p.x - l.x || 1) * (.55 - Math.abs(p.x - l.x)) * k; }
    }
    const step = t * p.sp * (W.lady ? 3.2 : 2.6) + p.ph;           // passadas
    const bob = Math.abs(Math.sin(step)) * (W.lady ? .015 : .035);
    tmpQ.setFromAxisAngle(UP, p.dir > 0 ? 0 : Math.PI);
    Pm.compose(tmpP.set(x, gh(x, z) + bob, z), tmpQ, tmpS.set(p.h, p.h, p.h));
    const sw = Math.sin(step) * .045;
    if (W.lady) {
      setPart(P.vestido, i, Pm, 0, .63, 0, 0, 0, sw * .5);
      setPart(P.tronco, i, Pm, 0, 1.3, 0);
    } else {
      const a = Math.sin(step) * .42;
      setPart(P.perna, 2 * i, Pm, -.1, .45, 0, a, 0, 0); setPart(P.perna, 2 * i + 1, Pm, .1, .45, 0, -a, 0, 0);
      setPart(P.tronco, i, Pm, 0, 1.12, 0, .05, 0, sw);
      setPart(P.chapeu, i, Pm, 0, 1.76, .01);
    }
    setPart(P.cabeca, i, Pm, 0, W.lady ? 1.6 : 1.62, .01);
    setPart(P.braco, i, Pm, .2, 1.36, .14, -1.1, 0, .15);
    // guarda-chuva: cabo da mão até a copa, leve inclinação para a frente (contra a chuva)
    const tilt = .12 + p.tilt + .025 * Math.sin(step * .5), uy = (W.lady ? 1.98 : 2.08) + p.uy;
    setPart(P.cabo, i, Pm, .19, (1.36 + uy) / 2, .26 + tilt * .3, tilt * .5, 0, 0, 1, uy - 1.3, 1);
    setPart(P.copa, i, Pm, .15 - tilt * .05, uy, .2 + tilt * .6, tilt, step * .02, sw * .3);
    shown++;
  }
  for (const m of Object.values(P)) { m.count = m.name.endsWith("perna") ? shown * 2 : shown; m.instanceMatrix.needsUpdate = true; }
  return shown;
}

export default {
  id: "03_instance_scattering",
  async setup(ctx) {
    const S = {};
    S.rain = makeRain(ctx);
    S.dust = makeDust(ctx); ctx.scene.add(S.dust);
    Object.assign(S, makeRings());
    S.desert = makeDesert(ctx);
    S.crowd = makeWalkers(ctx, { n: 160, lady: false, seed: 4242, zMin: -16, zMax: 42 });
    S.ladies = makeWalkers(ctx, { n: 12, lady: true, seed: 5151, zMin: -4, zMax: 30 });
    ctx.world.envGroups.londres.add(S.crowd.group, S.ladies.group);
    ctx.scene.add(S.rain, S.rings, S.crowns);
    ctx.scatter = S;

    ctx.world.onShot.push((c) => {
      const shot = c.shot, grp = c.world.envGroups[shot.env];
      // chuva e respingos vão para o grupo do ambiente da tomada
      for (const m of [S.rain, S.rings, S.crowns]) grp.add(m);
      const rainy = shot.rain(0) > 0 || shot.rain(1) > 0 || shot.rain(.5) > 0;
      S.shotRainy = rainy;
      if (rainy) placeRings(c, S); else S.ringCount = 0;
      S.crowd.group.visible = shot.env === "londres" && (shot.crowd || 0) > 0;
      S.ladies.group.visible = shot.env === "londres" && shot.people === "damas";
      // poeira do palco
      const pd = c.palcos?.[shot.env]?.poeira;
      S.dustOn = !!pd && shot.poeira !== 0;
      if (pd) {
        grp.add(S.dust);
        const k = pd.caixa, u = S.dust.material.uniforms;
        u.uMin.value.set(k[0], k[1], k[2]); u.uMax.value.set(k[3], k[4], k[5]);
        u.uColor.value.set(pd.cor || "#fff4e0"); u.uBright.value = (pd.brilho ?? .5) * 2 * (shot.poeira ?? 1);
        S.dust.geometry.setDrawRange(0, Math.min(DUST_MAX, pd.n || 400));
      }
      c.stats.inst_respingos = S.ringCount;
    });
  },
  update(ctx) {
    const S = ctx.scatter; if (!S) return;
    const rain = ctx.rain || 0, cam = ctx.camera, shot = ctx.shot;
    const t0 = performance.now();
    // ---- chuva ----
    const on = rain > .005;
    S.rain.visible = on;
    if (on) {
      const u = S.rain.material.uniforms;
      u.uTime.value = ctx.time;
      const fwd = tmpP.set(0, 0, -1).applyQuaternion(cam.quaternion);
      u.uCenter.value.copy(cam.position).addScaledVector(fwd, 9);
      const lond = shot.env === "londres";
      // vento leve: inclina as gotas; varia devagar com o tempo
      u.uVel.value.set(1.3 + .4 * Math.sin(ctx.time * .7), -9.5, .5);
      u.uColor.value.setRGB(.55, .6, .72).multiplyScalar((lond ? .32 : .45) * (.6 + .4 * rain));
      S.rain.count = Math.floor(RAIN_MAX * rain);
      const h = ctx.world.hero;
      if (h && h.userData.style !== "parasol") u.uShelter.value.set(h.position.x, h.position.y, h.position.z, .95);
      else u.uShelter.value.set(0, -99, 0, 0);
    }
    // ---- respingos ----
    const ron = on && S.ringCount > 0;
    S.rings.visible = S.crowns.visible = ron;
    if (ron) {
      S.mat.uniforms.uTime.value = ctx.time; S.mat.uniforms.uRain.value = Math.min(1, rain * 1.1);
      S.mat.uniforms.uColor.value.setRGB(.6, .65, .78).multiplyScalar(shot.env === "londres" ? .38 : .45);
      S.rings.count = S.crowns.count = S.ringCount;
    }
    // ---- poeira ----
    S.dust.visible = !!S.dustOn;
    if (S.dustOn) S.dust.material.uniforms.uTime.value = ctx.time + 7.3;
    // ---- multidão / damas ----
    let nc = 0, nl = 0;
    if (S.crowd.group.visible) nc = updateWalkers(ctx, S.crowd, Math.min(S.crowd.n, shot.crowd || 120));
    if (S.ladies.group.visible) nl = updateWalkers(ctx, S.ladies, S.ladies.n);
    const st = ctx.stats;
    st.inst_chuva = on ? S.rain.count : 0;
    st.inst_multidao = nc; st.inst_damas = nl;
    st.inst_ms_update = +(performance.now() - t0).toFixed(2);
  },
};

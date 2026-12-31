// 09 Frustum culling: gerenciador próprio de descarte por grade espacial.
//
// O Three.js já testa cada Mesh contra a câmera, um por um, e trata InstancedMesh como tudo ou nada.
// Aqui os objetos estáticos dos envGroups (prédios, lampiões, palmeiras, LODs...) são agrupados em células
// de CELL metros (plano xz). A cada update monta-se o THREE.Frustum da câmera e células inteiras fora dele
// são escondidas, inclusive do mapa de sombra.
//
// Uma célula fica VISÍVEL se a caixa dela (com margem) tocar:
//   (a) o frustum da câmera;
//   (b) o frustum pelo reflexo: a caixa espelhada no plano do chão (y = mirrorY) toca o frustum, porque a
//       câmera do refletor planar (06) vê o mundo espelhado; assim o reflexo continua completo sem suspend();
//   (c) o volume de sombra: a caixa "arrastada" na direção oposta ao sol até o chão (limitada a SHADOW_MAX m)
//       toca o frustum, ou seja, o objeto pode projetar sombra dentro da vista;
//   (d) a esfera de alcance de uma luz pontual/spot com sombra que esteja na vista (05).
//
// visible "lógico": em vez de escrever obj.visible = false (e ter de restaurar na hora certa, o que briga com
// módulos que rodam antes do 09 no update), cada objeto registrado ganha um acessor em `visible`:
//   - escrever obj.visible = x  -> guarda o valor lógico (o que os outros módulos querem); nunca é perdido;
//   - ler obj.visible           -> valor lógico && !culled (é isso que o renderer e o shadow map leem).
// O 09 só liga/desliga `culled`. Para ler o valor lógico sem o descarte: obj.userData.cullVisible
// ou ctx.cull.logicalVisible(obj).
//
// API publicada em ctx.cull:
//   register(obj, {static=true})  registra (estático) um Object3D; o ambiente vem do envGroup ancestral
//   unregister(obj)               devolve o objeto ao normal (propriedade visible comum, com o valor lógico)
//   refresh(obj)                  recalcula a caixa depois de mover um objeto registrado
//   rescan()                      percorre os envGroups de novo e registra o que for novo
//   suspend() / resume()          desliga/religa o descarte (tudo volta ao valor lógico na hora)
//   withSuspended(fn)             roda fn sem descarte (para renderizar de outro ângulo, ex.: cubemap)
//   compactInstanced(mesh, count, getMatrix(i, m4), radius, opts) -> n
//         reescreve só as instâncias dentro do frustum (mesmos critérios a-c, por esfera) e ajusta mesh.count.
//         opts: {shadow=true, mirror=true, onKeep(i, k)} — onKeep para copiar cor/atributos da instância i
//         para a posição k. Põe mesh.frustumCulled = false (a esfera do Three ficaria desatualizada).
//   isVisibleSphere(center, r) / isVisibleBox(box3)  mesmos critérios, para outros módulos usarem
//   frustum (THREE.Frustum da câmera no último update), CELL, MARGIN, SHADOW_MAX, mirrorY (ajustáveis)
//   noCull: ponha obj.userData.noCull = true antes do setup do 09 para nunca ser registrado.
import * as THREE from "three";

const CELL = 10;          // m
const MARGIN = 1.5;       // m de folga em toda caixa (balanço de palmeira, vento, etc.)
const SHADOW_MAX = 90;    // m: comprimento máximo do arraste de sombra (a câmera de sombra tem far 120)
const BIG = 3 * CELL;     // objeto maior que isso em x ou z: desce nos filhos em vez de registrar inteiro
const SKIP_NAME = /rain|chuva|crowd|multid|people|pessoa|splash|lama|carriage|carruag|sky|ceu|céu|cloud|nuvem|water|agua|água|refle|mirror|espelho/i;

const _m = new THREE.Matrix4(), _box = new THREE.Box3(), _box2 = new THREE.Box3(), _sph = new THREE.Sphere();
const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();

function installAccessor(obj) {
  if (obj.userData.__cullAccessor) return;
  const st = { logical: obj.visible, culled: false };
  obj.userData.__cullAccessor = st;
  Object.defineProperty(obj, "visible", {
    configurable: true, enumerable: true,
    get() { return st.logical && !st.culled; },
    set(v) { st.logical = v; },
  });
  Object.defineProperty(obj.userData, "cullVisible", { configurable: true, enumerable: false, get() { return st.logical; } });
}
function removeAccessor(obj) {
  const st = obj.userData.__cullAccessor; if (!st) return;
  delete obj.visible; obj.visible = st.logical;
  delete obj.userData.cullVisible; delete obj.userData.__cullAccessor;
}

export default {
  id: "09_frustum_culling",

  setup(ctx) {
    const { scene, camera, world } = ctx;
    const frustum = new THREE.Frustum(), projScreen = new THREE.Matrix4();
    const envs = {};                 // env -> { cells: Map(key -> cell), list: [cell] }
    const entries = new Map();       // obj -> entry {obj, env, box, key, pos, quat, scl, moves}
    let suspended = 0;
    let lightsInView = [];           // esferas de luzes com sombra dentro da vista
    let shadowVec = new THREE.Vector3(0, -1, 0), shadowOn = true;
    const shadowFrustum = new THREE.Frustum();

    const api = {
      CELL, MARGIN, SHADOW_MAX, mirrorY: 0, frustum,
      mirror: true,                  // teste (b); 06 pode desligar se não houver refletor no ambiente
      register, unregister, refresh, rescan, suspend, resume, withSuspended,
      compactInstanced, isVisibleSphere, isVisibleBox,
      logicalVisible: o => (o.userData.__cullAccessor ? o.userData.__cullAccessor.logical : o.visible),
      get enabled() { return suspended === 0; },
    };
    ctx.cull = api;
    if (ctx.reflection && typeof ctx.reflection.y === "number") api.mirrorY = ctx.reflection.y;

    // ---------- registro ----------
    const excluded = new Set();
    function markExcluded(o) { if (o) o.traverse(c => excluded.add(c)); }
    function envOf(obj) {
      for (let p = obj; p; p = p.parent) for (const [env, g] of Object.entries(world.envGroups)) if (p === g) return env;
      return "_global";
    }
    function cellOf(env, key) {
      const E = envs[env] || (envs[env] = { cells: new Map(), list: [] });
      let c = E.cells.get(key);
      if (!c) { c = { key, box: new THREE.Box3(), objs: [], visible: true }; E.cells.set(key, c); E.list.push(c); }
      return c;
    }
    function rebuildCellBox(c) {
      c.box.makeEmpty();
      for (const e of c.objs) c.box.union(e.box);
      c.box.expandByScalar(MARGIN);
    }
    function computeBox(obj, box) {
      obj.updateWorldMatrix(true, true);
      box.makeEmpty(); box.expandByObject(obj); // inclui filhos invisíveis (níveis de LOD): conservador
      return box;
    }
    function place(e) {
      const c = e.box.getCenter(_v);
      e.key = Math.floor(c.x / CELL) + "," + Math.floor(c.z / CELL);
      const cell = cellOf(e.env, e.key); cell.objs.push(e); e.cell = cell;
      cell.box.union(_box2.copy(e.box).expandByScalar(MARGIN));
    }
    function snap(e) { e.pos.copy(e.obj.position); e.quat.copy(e.obj.quaternion); e.scl.copy(e.obj.scale); }
    function register(obj, opts = {}) {
      if (!obj || entries.has(obj)) return false;
      const box = computeBox(obj, new THREE.Box3());
      if (box.isEmpty()) return false;
      installAccessor(obj);
      const e = { obj, env: opts.env || envOf(obj), box, pos: new THREE.Vector3(), quat: new THREE.Quaternion(), scl: new THREE.Vector3(), moves: 0 };
      snap(e); place(e); entries.set(obj, e);
      return true;
    }
    function detach(e) {
      const c = e.cell; c.objs.splice(c.objs.indexOf(e), 1); rebuildCellBox(c);
    }
    function unregister(obj) {
      const e = entries.get(obj); if (!e) return;
      detach(e); entries.delete(obj); removeAccessor(obj);
    }
    function refresh(obj) {
      const e = entries.get(obj); if (!e) return;
      detach(e); computeBox(obj, e.box); snap(e); place(e);
    }
    function candidate(o) {
      if (excluded.has(o) || o.userData.noCull || o.userData.dynamic || o.userData.followCamera) return false;
      if (o.isLight || o.isCamera || o.isPoints || o.isLine || o.isSprite || o.isSkinnedMesh || o.isInstancedMesh) return false;
      if (o.frustumCulled === false) return false;  // quem pediu "sempre desenhar" (céu, chuva em shader)
      if (o.name && SKIP_NAME.test(o.name)) return false;
      return true;
    }
    function hasLight(o) { let f = false; o.traverse(c => { if (c.isLight || c.isCamera) f = true; }); return f; }
    function hasUncullable(o) { let f = false; o.traverse(c => { if (c !== o && (excluded.has(c) || c.isInstancedMesh || c.isPoints || c.frustumCulled === false || c.userData.noCull || c.userData.dynamic)) f = true; }); return f; }
    function scanNode(node) {
      for (const o of node.children) {
        if (entries.has(o) || excluded.has(o)) continue;
        if (o.userData.noCull || o.userData.dynamic) continue;
        if (o.isLight || o.isCamera) continue;
        const isGroupish = o.children.length > 0;
        if (isGroupish && (hasLight(o) || hasUncullable(o))) { scanNode(o); continue; } // registra os filhos, não a luz
        if (!candidate(o)) { if (isGroupish && !(o.name && SKIP_NAME.test(o.name))) scanNode(o); continue; }
        computeBox(o, _box);
        if (_box.isEmpty()) { if (isGroupish) scanNode(o); continue; }
        const sx = _box.max.x - _box.min.x, sz = _box.max.z - _box.min.z;
        if (sx > BIG || sz > BIG) { if (isGroupish) scanNode(o); continue; } // chão, rua inteira, grupo grande
        register(o);
      }
    }
    function rescan() {
      excluded.clear();
      for (const g of Object.values(world.ground || {})) markExcluded(g);
      for (const p of world.people || []) markExcluded(p);
      for (const p of Object.values(world.heroPersons || {})) markExcluded(p);
      markExcluded(world.hero); markExcluded(world.heroPerson);
      // qualquer Object3D publicado direto em world (carruagem, etc.) é dinâmico por definição
      for (const [k, v] of Object.entries(world)) if (v && v.isObject3D && k !== "envGroups") markExcluded(v);
      if (ctx.reflection) for (const m of ctx.reflection.meshes || []) markExcluded(m);
      scene.updateMatrixWorld(true);
      for (const g of Object.values(world.envGroups)) scanNode(g);
      return entries.size;
    }
    rescan();
    let scannedOnce = false;

    // luzes com sombra (05): por ambiente; recalcula na troca de tomada
    let shadowLights = [];
    function collectLights() {
      shadowLights = [];
      scene.traverseVisible(o => { if ((o.isPointLight || o.isSpotLight) && o.castShadow) shadowLights.push(o); });
    }
    world.onShot.push(() => { collectLights(); });

    // frustum, sol e luzes do subquadro atual. Os módulos 12/03/10/05/06 rodam ANTES do 09 no update,
    // então compactInstanced/isVisible* chamam prepare() também (a câmera já foi posicionada pelo core).
    const _lastCam = new THREE.Matrix4(), _lastProj = new THREE.Matrix4(); let _lastSub = -1, _lastFrame = -1, _lastShot = "";
    function prepare(force) {
      camera.updateMatrixWorld();
      if (!force && _lastSub === ctx.sub && _lastFrame === ctx.frame && _lastShot === ctx.shotName && _lastCam.equals(camera.matrixWorld) && _lastProj.equals(camera.projectionMatrix)) return;
      _lastSub = ctx.sub; _lastFrame = ctx.frame; _lastShot = ctx.shotName; _lastCam.copy(camera.matrixWorld); _lastProj.copy(camera.projectionMatrix);
      projScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(projScreen);
      // sol: o raio de luz vai de sunDir para o chão
      const sd = ctx.sunDir;
      shadowOn = !!(ctx.sun && ctx.sun.castShadow && ctx.sun.intensity > 0 && sd && sd.y > 0);
      if (shadowOn) {
        shadowVec.copy(sd).multiplyScalar(-1);
        // só o que está dentro da câmera de sombra do sol entra no shadow map: recorta por ela
        const sun = ctx.sun; sun.updateMatrixWorld(); sun.target.updateMatrixWorld();
        sun.shadow.updateMatrices(sun); shadowFrustum.copy(sun.shadow.getFrustum());
      }
      lightsInView = [];
      for (const L of shadowLights) {
        if (!L.visible || L.intensity <= 0) continue;
        L.getWorldPosition(_v);
        const s = new THREE.Sphere(_v.clone(), (L.distance > 0 ? L.distance : 15) + MARGIN);
        if (frustum.intersectsSphere(s)) lightsInView.push(s);
      }
    }

    // ---------- testes ----------
    // (a)+(b)+(c) para uma caixa já com margem
    function boxVisible(b) {
      if (frustum.intersectsBox(b)) return true;
      if (api.mirror) {
        const y = api.mirrorY;
        _box.min.set(b.min.x, 2 * y - b.max.y, b.min.z); _box.max.set(b.max.x, 2 * y - b.min.y, b.max.z);
        if (frustum.intersectsBox(_box)) return true;
      }
      if (shadowOn && b.max.y > api.mirrorY && shadowFrustum.intersectsBox(b)) {
        // arraste até o chão: comprimento = altura acima do chão / componente vertical do raio de sol
        const len = Math.min(api.SHADOW_MAX, (b.max.y - api.mirrorY) / Math.max(1e-3, -shadowVec.y));
        // AABB do volume varrido (caixa + caixa transladada): conservador
        _box.min.set(Math.min(b.min.x, b.min.x + shadowVec.x * len), Math.min(b.min.y, b.min.y + shadowVec.y * len), Math.min(b.min.z, b.min.z + shadowVec.z * len));
        _box.max.set(Math.max(b.max.x, b.max.x + shadowVec.x * len), Math.max(b.max.y, b.max.y + shadowVec.y * len), Math.max(b.max.z, b.max.z + shadowVec.z * len));
        if (frustum.intersectsBox(_box)) return true;
      }
      for (const s of lightsInView) if (s.intersectsBox(b)) return true;
      return false;
    }
    function isVisibleBox(box) { if (suspended) return true; prepare(); _box2.copy(box).expandByScalar(MARGIN); return boxVisible(_box2); }
    function sphereVisible(c, r, shadow, mirror) {
      _sph.center.copy(c); _sph.radius = r;
      if (frustum.intersectsSphere(_sph)) return true;
      if (mirror && api.mirror) { _sph.center.y = 2 * api.mirrorY - c.y; if (frustum.intersectsSphere(_sph)) return true; _sph.center.y = c.y; }
      if (shadow && shadowOn && c.y + r > api.mirrorY) {
        _box.min.set(c.x - r, c.y - r, c.z - r); _box.max.set(c.x + r, c.y + r, c.z + r);
        if (boxVisible(_box)) return true;
      }
      return false;
    }
    function isVisibleSphere(c, r) { if (suspended) return true; prepare(); return sphereVisible(c, r + MARGIN, true, true); }

    // ---------- instâncias ----------
    const _mi = new THREE.Matrix4(), _mw = new THREE.Matrix4();
    function compactInstanced(mesh, count, getMatrix, radius = 1, opts = {}) {
      const shadow = opts.shadow !== false && mesh.castShadow, mirror = opts.mirror !== false;
      mesh.frustumCulled = false;
      if (!suspended) prepare();
      mesh.updateWorldMatrix(true, false);
      const mw = mesh.matrixWorld, ws = mw.getMaxScaleOnAxis();
      let k = 0;
      for (let i = 0; i < count; i++) {
        getMatrix(i, _mi);
        if (!suspended) {
          _mw.multiplyMatrices(mw, _mi);
          _v.setFromMatrixPosition(_mw);
          const r = radius * ws * _mi.getMaxScaleOnAxis() + MARGIN;
          if (!sphereVisible(_v, r, shadow, mirror)) continue;
        }
        mesh.setMatrixAt(k, _mi);
        if (opts.onKeep) opts.onKeep(i, k);
        k++;
      }
      mesh.count = k;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor && opts.onKeep) mesh.instanceColor.needsUpdate = true;
      ctx.stats.culledInstances = ctx.stats.culledInstances || {};
      ctx.stats.culledInstances[mesh.name || mesh.uuid.slice(0, 6)] = k + "/" + count;
      return k;
    }

    // ---------- suspender ----------
    function applyAll(culledFn) {
      for (const E of Object.values(envs)) for (const c of E.list) {
        const cull = culledFn(c);
        c.visible = !cull;
        for (const e of c.objs) e.obj.userData.__cullAccessor.culled = cull;
      }
    }
    function suspend() { suspended++; applyAll(() => false); }
    function resume() { suspended = Math.max(0, suspended - 1); }
    function withSuspended(fn) { suspend(); try { return fn(); } finally { resume(); } }

    api._envs = envs; api._entries = entries; api._collectLights = collectLights;
    this._ctx = ctx;
    let _nUpd = 0, _msSum = 0;
    this._run = (ctx2) => {
      const t0 = performance.now();
      if (!scannedOnce) { scannedOnce = true; rescan(); collectLights(); }
      if (suspended) { ctx.stats.culled = { suspenso: true }; return; }
      // objetos registrados que se moveram: recalcula; quem se mexe sempre sai do gerenciador
      for (const e of entries.values()) {
        const o = e.obj;
        if (!o.position.equals(e.pos) || !o.quaternion.equals(e.quat) || !o.scale.equals(e.scl)) {
          e.moves++;
          if (e.moves > 3) unregister(o); else refresh(o);
        }
      }
      prepare(true);
      const env = ctx.shot ? ctx.shot.env : null;
      let vis = 0, tot = 0, hidden = 0;
      for (const [name, E] of Object.entries(envs)) {
        const active = name === env || name === "_global";
        for (const c of E.list) {
          if (!c.objs.length) continue;
          let cull = false;
          if (active) { tot++; cull = !boxVisible(c.box); if (!cull) vis++; }
          c.visible = !cull;
          for (const e of c.objs) {
            const st = e.obj.userData.__cullAccessor;
            // só conta como escondido o que estava logicamente visível
            st.culled = cull;
            if (cull && st.logical) hidden++;
          }
        }
      }
      ctx.stats.culled = { celulasVisiveis: vis, celulasTotais: tot, objetosEscondidos: hidden, registrados: entries.size, ms: +(performance.now() - t0).toFixed(2), msMedio: 0 };
      _nUpd++; if (_nUpd > 1) { _msSum += performance.now() - t0; ctx.stats.culled.msMedio = +(_msSum / (_nUpd - 1)).toFixed(3); }
    };
  },

  update(ctx) { if (this._run) this._run(ctx); },
};

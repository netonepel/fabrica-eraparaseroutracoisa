# cena3d: fundo 3D dos vídeos (primeiro uso: #92 guarda-chuva)

Three.js 0.170 (node_modules/three) rodando no Chromium headless (SwiftShader, sem GPU, 2 núcleos).
`core.js` monta renderer, cena, câmera, sol, chão provisório, herói (pessoa + guarda-chuva) e o pipeline:
cena -> alvo HDR half-float (MSAA 4) -> acumula `ctx.motionBlur.subframes` subquadros -> passes de `ctx.post` -> tela.
Sem nenhum passe `final`, o core faz ACES + gama 2.2 no fim. **Não edite core.js, index.html nem render.mjs**: se precisar
de algo do núcleo, diga no seu relatório final.

## Técnicas: um arquivo por técnica, em techniques/
Ordem de setup (core.MODULES): 12 procedural, 02 céu HDRI, 01 normal maps, 04 SSS, 05 luzes práticas, 06 reflexo planar,
03 instâncias, 10 LOD, 09 frustum culling, 07 motion blur, 08 color grade. 11 (áudio) é Python, fora do navegador.

```js
// techniques/NN_nome.js
export default {
  id: "NN_nome",
  async setup(ctx) { ... },   // uma vez
  update(ctx) { ... },        // a cada subquadro, depois de posicionar herói/sol/câmera e antes de renderizar
};
```
Importe three com `import * as THREE from "three"` e addons com `import { X } from "three/addons/..."`.
Se a técnica depende de outra que ainda não existe, cheque e siga sem ela (`if (ctx.textures?.brickNormal)`).

## ctx (o que o core oferece)
- `THREE, renderer, scene, camera, sun (DirectionalLight com sombra), ambient (HemisphereLight), W, H`
- `shot` (objeto de SHOTS em core.js), `shotName`, `t` (0..1 na tomada), `time` (segundos na tomada), `dur`, `frame`, `sub` (índice do subquadro)
- `sunDir` (Vector3 unitário para o sol), `rain` (0..1 agora)
- `rng(seed)` gerador determinístico; `makeUmbrella(opts)`, `makePerson(opts)`
- `world.envGroups.deserto|londres`: Group visível só no ambiente da tomada. Ponha cada coisa de ambiente no grupo dele.
- `world.ground.deserto|londres`: mesh do chão (12 troca pelo terreno; 01 e 06 usam)
- `world.groundHeight(x,z)`: altura do chão (12 substitui)
- `world.layout`: `street {halfWidth, sidewalk}`, `buildings [{x,z,w,d,h}]`, `lamps [{x,z}]`, `palms [{x,z,s}]`, `pool {x,z,w,d}` (12 preenche; Londres: rua ao longo de z, de z=-40 a z=80)
- `world.hero` (Group do guarda-chuva herói, `userData.canopy` = Mesh da copa; recriado quando muda o estilo: use `world.onHero`)
- `world.heroPerson` / `world.heroPersons.{deserto,londres}`; `world.people` (outras pessoas, 12 cria)
- `world.onShot.push(fn)` (troca de tomada), `world.onHero.push(fn)` (guarda-chuva novo)
- `motionBlur {subframes, shutter}` (07), `addPost({order, fragmentShader, uniforms, final, beforeRender})` (shader recebe `tInput`, `resolution`, `time`, `varying vec2 vUv`)
- `textures` (01 publica normal maps), `cull` (09 publica gerenciador), `stats` (números para conferir)

## Tomadas (SHOTS em core.js)
deserto, deserto2, rei, sombra, transicao (sol vira chuva), londres, londres2, hanway, lama (carruagem espirra lama), multidao.
Herói no ambiente londres anda em +z: posição z = t*3.

## Testar
`node render.mjs --shot londres --t 0.5 --w 270 --h 480 --out <scratchpad>/x.jpg [--only 12,05]`
Imprime o tempo do quadro e `ctx.stats`. Produção: 540x960, ~1100 quadros; orçamento total ~2 s por quadro com tudo ligado.
Visual: realista-estilizado, nada de logo, marca ou personagem real; pessoas sem rosto.

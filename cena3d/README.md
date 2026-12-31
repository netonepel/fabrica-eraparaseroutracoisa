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
Imprime o tempo do quadro e `ctx.stats`. Produção: 540x960, ~1100 quadros; orçamento total ~2 s por quadro com tudo ligado (o 07 baixa os subquadros para caber).
Visual: realista-estilizado, nada de logo, marca ou personagem real; pessoas sem rosto.

## Temas (um por vídeo) — desde 31/12 todo vídeo é 3D
`cena3d/temas/<roteiro>.js` exporta `{ shots, setup(ctx), update(ctx) }`; abra com `?tema=<roteiro>` (render.mjs `--tema`, ou `"tema"` no plano).
Tomada de tema: `{ env, cam: t => ({pos, look, fov}), focus: [x,y,z], sunElev, sunAz, sunIntensity, night, rain: t => 0..1 }`
(sem `hero`: o guarda-chuva e a pessoa herói do core ficam escondidos). O tema modela os próprios objetos no setup e põe em `ctx.world.envGroups[env]`.
Ambientes: `deserto`, `londres` (12) e os 7 palcos do `13_palcos` abaixo. **Modelo a copiar: `temas/exemplo_palha_aco.js`**
(8 tomadas em estudio, londres, cozinha e fabrica; comentado com o padrão tomadas -> setup -> onShot -> update).
Tudo que se mexe no tema ganha `obj.userData.dynamic = true` no setup (senão o 09 pode escondê-lo).

## Palcos (13_palcos.js): ambientes genéricos para qualquer tema
Objeto do tema na área central (x,z perto de 0), em cima do tampo de altura `ctx.palcos[env].mesaY`.

| env | o que tem | mesaY |
|---|---|---|
| `estudio` | fundo infinito curvo, chão brilhante (reflexo), 5 softboxes, pedestal. `shot.estudioCor` = branco, cinza, preto, azul, amarelo, rosa, verde, laranja, vermelho, teal, roxo, creme ou "#rrggbb"; `shot.estudioPedestal = false` tira o pedestal (aí mesaY = 0) | 0,90 |
| `cozinha` | ilha central de pedra polida, armários, azulejo, pia sob a janela, fogão com panelas, geladeira, 2 pendentes | 0,94 |
| `oficina` | bancada de madeira com morsa, painel perfurado com ferramentas, estante com caixas/latas, gaveteiro, pneus, concreto, pendente | 0,90 |
| `laboratorio` | (1900-1950) bancada de tampo preto, vidrarias e Bunsen nas pontas, lousa com rabiscos, janelas altas, estante de frascos, relógio | 0,92 |
| `farmacia_antiga` | balcão de madeira polida, estante até o teto com potes sem rótulo, gaveteiro, balança, almofariz, globo de vitrine, piso xadrez | 1,00 |
| `rua_moderna` | dia de sol: calçada (+0,15 m) com mesa de café, rua com faixas, carros genéricos, prédios, postes, árvores | 0,90 (mesa) |
| `fabrica` | galpão: esteira ao longo de x (caixas andando), prensa, tanques, ponte rolante, janelas altas com feixes de luz | 0,93 (esteira) |

`ctx.palcos[env]` = `{ mesaY, chaoY, area {x0,x1,z0,z1}, centro, interno, props, sol {az,elev,intensidade,cor}, envMap,
fundo, nevoa, amb, praticas, reflexo, poeira, feixes, esteira (fabrica), layout (rua) }`.
- `props.<nome>` são coisas do palco que o tema pode esconder/mover: estudio `pedestal`; cozinha `panelas`, `fruteira`;
  laboratorio `vidrarias`; farmacia `balcao`, `globo`; rua `mesa`, `carros`, `rua`; fabrica `caixas`.
- Câmeras prontas: `import { cam, MESA } from "../techniques/13_palcos.js"` -> `cam.orbita({alvo, raio, altura, de, ate, fov, zoom})`,
  `cam.aproxima({alvo, de, ate})`, `cam.travelling({de, ate, olharDe, olharAte})`, `cam.grua({...})`. Retrato 9:16 é estreito:
  para um objeto de 30 cm, raio ~1,1 m com fov 32. Alvo um pouco ACIMA do objeto = objeto no terço de baixo (texto livre em cima).
- `ctx.palcosUtil` = `{ Kit (junta malhas por material), roundBox, mat, makeCar(cor), makeJar(forma, cor), makePot, lathe, texturas, tex }`.
- Ajustes por tomada: `sunAz`/`sunElev`/`sunIntensity` (sem `sunAz` vale a luz da janela do palco), `praticas` (0..1+, luminárias),
  `reflexo` (força do chão/tampo brilhante), `poeira` (0 desliga, até 2), `feixes` (0..2), `esteira` (m/s), `envIntensity`,
  `fogDensity`, `shadowHalf` (meio-lado do frustum de sombra), `look` ({exposure, sat, ...} sobre o look do ambiente).
- Luminárias depois do setup: `ctx.practical.addPalco(env, {tipo: "luminaria"|"pendente"|"lampada"|"softbox"|"fluorescente"|"industrial", pos, alvo, cor, intensidade, sombra})`.

O que cada técnica faz nos palcos: 02 usa o PMREM do próprio ambiente nos internos (sem céu) e céu de dia aberto na
rua_moderna; 05 cria pendentes, softboxes (RectAreaLight), fluorescentes, industriais e 1 SpotLight com sombra por
ambiente; 06 reflexo planar no chão do estúdio e nos tampos da cozinha e da farmácia; 03 poeira no ar; 08 um look
por ambiente; 13 ajusta o sol (luz da janela), aperta o frustum de sombra e desenha feixes de luz das janelas.
Custo medido (540x960, 1 subquadro, depois do 1º quadro): ~0,26 a 0,45 s por quadro; o 1º quadro de cada ambiente
compila shaders (0,4 a 2,6 s).

## Ambiência (audio_synthesis.py)
No roteiro: `AMBIENCIA = {"<tomada>": "<preset>"}`. Presets: `estudio`, `cozinha`, `oficina`, `laboratorio`, `farmacia_antiga`,
`fabrica`, `rua_moderna`, `rua_antiga`, `deserto`, `chuva`, `room`. Tomada 3D sem preset = room tone suave; falas 2D (interro,
cta) herdam o som da anterior. Detalhes no topo do script. O r_guarda_chuva continua idêntico (sem AMBIENCIA).

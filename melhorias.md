# Melhorias contínuas (agente MELHORIA)

## Em teste
- 01/01: `tts.py` com ajuste automático de duração: se a narração passar de 45 s, gera de novo com length-scale menor (0,84 até 0,80, ~5% mais rápida; até 3 tentativas) e imprime `DURACAO`/`AVISO`. Por quê: #93 e #95 saíram com ~46 s. Teste: carrinho 46,04 s -> 44,86 s; liquidificador 45,95 s -> 44,37 s; pasta de dente 44,23 s (não mexeu). `TTS_AJUSTE=0` desliga. Medir: próximos lotes todos entre 35 e 45 s sem cortar fala; conferir no tempo médio assistido se a voz mais rápida não piorou (a partir de 05/01).
- 31/12: vídeo com fundo 3D (#92 guarda-chuva, 02/01 16h11). Comparar com os 2D da mesma semana (#85 a #91): views, tempo médio, curtidas, comentários. Medir a partir de 04/01.

## Feitas
- 31/12: cena3d com 12 técnicas (normal maps, céu HDRI, instâncias, SSS, luzes práticas, reflexo planar, motion blur, color grade, frustum culling, LOD, áudio sintetizado, geração procedural); sistema de temas 3D (`cena3d/temas/`); fábrica em agentes (IDEIA, VIDEO, POSTAR, MELHORIA).

- 31/12: 7 ambientes 3D genéricos (estudio, cozinha, oficina, laboratorio, farmacia_antiga, rua_moderna, fabrica) em `cena3d/techniques/13_palcos.js`, ambiência por preset (`AMBIENCIA` no roteiro) e tema de exemplo `cena3d/temas/exemplo_palha_aco.js`.
- 31/12: pessoas 3D com pernas, braços, mãos, cabelo e poses (parado, anda, segura), pés no chão, `userData.walk(fase)`.

## Backlog (ordem sugerida)
0a. Estúdio 3D: o pedestal/tripé do softbox aparece no fundo de várias tomadas (visto em 01/01); recuar/abrir os softboxes de `13_palcos.js` pra fora do enquadramento ou esconder o tripé quando a câmera é fechada.
0. Bug: faixas brancas grossas na tomada `multidao` (vista de cima de Londres); a origem ainda não foi achada (não vem dos módulos 05, 06 nem 13).
1. Primeiros 2 s: começar o vídeo já com movimento forte de câmera + som de impacto no gancho (hoje entra com flash branco).
2. Capa: testar título com 2 linhas maiores em vez de 3 (letra maior no feed).
3. Pessoas 3D: o herói de Londres não anda (chamar `userData.walk`); o módulo 12 pinta de dourado as mãos e o cabelo do rei.
4. Legenda animada: palavra-chave do gancho em amarelo e maior.
5. Efeitos sonoros sincronizados com eventos da tomada (batida, splash, porta) declarados no roteiro.
6. Variar a trilha (hoje é sempre a mesma progressão Lá menor - Fá - Dó - Sol): criar 3 a 4 trilhas e sortear por vídeo.
7. Velocidade: medir quadros/s do render 3D e reduzir (subquadros, resolução do reflexo, LOD mais agressivo).
8. Postar um 2º canal (Reels/Shorts) quando o Neto decidir (ver CLAUDE.md).

## Para o Neto decidir
- Voltar a ~60 s? As análises de 14/12, 21/12 e 28/12 mostram que o curto não ganhou alcance e a retenção caiu.

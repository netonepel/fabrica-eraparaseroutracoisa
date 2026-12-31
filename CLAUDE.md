# Fábrica do canal "Era para ser outra coisa" (@eraparaseroutracoisa, TikTok)

Canal de curiosidades: produtos e invenções que nasceram pra uma coisa e viraram outra. Vídeos 9:16 de **35 a 45 s** (decisão do Neto em 07/12: curtos até o canal bater 10 mil seguidores; depois voltar para ≥ 60 s por causa do Programa de Recompensas), narrados com voz piper (faber), com desenhos próprios, legenda animada, trilha própria, logo e capa com título grande.

O dono (Neto) deixou o canal "nas mãos do Claude". Esta fábrica roda numa **tarefa agendada diária**: ninguém está olhando, então não faça perguntas. Decida pelo que está aqui e registre o que fez.

## Rotina de cada execução

1. **Preparar:** `cd` para esta pasta e rodar `bash setup.sh`.
2. **Ver a fila no Buffer:** mcp__Buffer__list_posts com organizationId `6b10f36c4e7d59d54caa6ed7`, channelIds `["6b10f49e8541f09ecb29938e"]` e status `["scheduled"]`. Conte os agendados.
   - Se houver **6 ou mais**, não produza nada: só registre, rode o agente MELHORIA e termine.
   - Se houver menos, produza `min(4, 9 - agendados)` vídeos. O Buffer grátis aceita no máximo 10 agendados por canal.
   - **Desde 31/12 o trabalho é dividido em 3 agentes** (decisão do Neto). A sessão da tarefa é o orquestrador: depois deste passo, ela cria o lote e chama os agentes, um depois do outro, com a ferramenta Agent (subagent_type `general-purpose`), passando a pasta do repositório, N, o próximo NN e o caminho do lote `lotes/AAAA-MM-DD.json`:
     1. **IDEIA** (`agentes/ideia.md`): faz os passos 3 a 5 abaixo e grava o lote com os roteiros.
     2. **VIDEO** (`agentes/video.md`): faz os passos 6 a 9 e marca cada vídeo como `video_ok` no lote.
     3. **POSTAR** (`agentes/postar.md`): faz os passos 10 e 11 e o registro em `temas_feitos.md` do passo 12.
     4. **MELHORIA** (`agentes/melhoria.md`): roda sempre no fim, mesmo quando a fila está cheia e nada foi produzido: faz UMA melhoria pequena e testada e registra em `melhorias.md` (pedido do Neto em 31/12: "melhorias constantes").
     Desde 31/12 **todo vídeo sai com fundo 3D** (`cena3d/`, ver `agentes/video.md`); 2D só como plano B se o 3D falhar.
     Prompt de cada um: "Você é o agente <NOME> da fábrica do canal Era para ser outra coisa. Leia /home/claude/fabrica-eraparaseroutracoisa/agentes/<arquivo>.md e o CLAUDE.md e siga. Repositório: ...; N = ...; próximo NN = ...; lote: ...". Só chame o próximo se o anterior deixou ao menos um vídeo no status certo. O orquestrador confere o lote no fim de cada agente, faz o git commit/push (passo 12), o passo 13, o 14 e o resumo final (15). Os passos 3 a 11 abaixo continuam valendo como referência para os agentes.
3. **Escolher temas** que NÃO estejam em `temas_feitos.md`. Priorize saúde, corpo, remédio, comida e objetos de casa: foram os que mais prenderam. Evite drogas (derruba o alcance), sexo explícito, política e tragédia.
4. **Pesquisar cada tema com WebSearch:** pelo menos 2 fontes confiáveis (museu, universidade, Smithsonian, Lemelson-MIT, Britannica, site oficial). Fato duvidoso ou conflitante fica de fora, ou entra como "dizem que" / "pode ser lenda".
5. **Escrever o roteiro** em `roteiros/r_<tema>.py`, copiando o formato de um existente (ex.: `roteiros/r_botox.py`):
   - `HANDLE = "@eraparaseroutracoisa"`, `CTA = ("PERGUNTA LINHA 1", "LINHA 2")`, `FALAS = [(legenda, texto_para_voz, cena), ...]`, `FONTES = [...]`.
   - **10 a 12 falas** (vídeo de 35 a 45 s). Fala 1 = o gancho, com a frase mais chocante logo de cara. Última fala = pergunta + "Comenta aí e segue o canal." com cena `cta`.
   - Texto pra voz: nomes estrangeiros escritos como se fala (Fáizer, Djôsef, Klínex, Téflon, três ême), anos por extenso ("mil novecentos e vinte e oito"), números por extenso, vírgulas onde deve haver pausa.
   - **Capa = cena da fala 1:** `titulo|LINHA 1;LINHA 2;LINHA 3|2|objeto|cor`, com 3 linhas curtas (2 a 3 palavras) e a última em amarelo (índice 2). Ex.: `titulo|O BOTOX É;FEITO DE;VENENO MORTAL|2|seringa|roxo`.
   - Cenas disponíveis (cenas2.py): `ano|1928|SUBTITULO|cor`, `card|TEXTO|SUB|cor|objeto_opcional`, `riscado|TEXTO|SUB`, `lista|A;B;C|TITULO|cor`, `grafico|sobe/desce|ROTULO`, `obj|objeto|TEXTO_TOPO|cor|1(amarelo)`, `duas|A1;A2|B1;B2|cor`, `interro|TEXTO`, `contador|1|39|ROTULO` (pisca "DEU ERRADO"), `cta`.
   - Cores: azul, roxo, verde, vermelho, escuro, creme, laranja, teal.
   - Objetos prontos: bolha, cortina, estufa, computador, computador_bolha, frasco, garrafa, pilula, coracao, farmacia, copo, livro, notas, lampada, bafo, museu, mascara, madeira, galpao, espelho, caixa_lenco, missil, ferrugem, lata_spray, navio, mola, mola_escada, radar, chocolate, pipoca, ovo, microondas_gigante, seringa, olho, olho_torto, rosto_rugas, careca, comprimido, comprimido_pressao, mira, cola, dedos_colados, placa, arvore_salgueiro, cereal, cilindro, cilindro_aberto, frigideira, carrapicho, carrapicho_zoom, saquinho_cha.
   - Se precisar de objeto novo, desenhe em `cenas2.py` (função `obj`, antes de `elif nome == "museu":`) com formas simples do Pillow, usando `S()` pra escala e `t` (0 a 1) pra animar. **Nunca** desenhe logo, embalagem ou personagem de marca real.
   - A fonte não tem setas nem símbolos (→ ♪ ☠): use só texto.
6. **Narração:** `python3 tts.py r_<tema> aud_r_<tema>`. Confira a duração: soma dos .wav + 0,05 s por fala tem que ficar **entre 35 e 46 s**. Se passar, corte as falas mais fracas; se ficar abaixo de 35 s, acrescente um fato com fonte.
7. **Prévia:** antes de renderizar, gere a cena 0 em t=0, recorte (0, 240, 1080, 1680) e olhe com Read: o título tem que estar inteiro e grande. Confira também algumas cenas em t=0,7.
8. **Renderizar:** `mkdir -p out; ROTEIRO=r_<tema> AUD=aud_r_<tema> python3 render.py out/NN_<tema>.mp4`. Rode 2 ao mesmo tempo, no máximo (a máquina tem 2 núcleos). NN = próximo número após o maior em `temas_feitos.md`.
9. **Preparar o envio:** `./preparar.sh NN_<tema>`. Ele imprime tamanho, sha256, duração e caminho, e salva a capa em `capas/`. Olhe a capa com Read.
10. **Subir no Drive:** mcp__Google_Drive__create_file com title `NN_<tema>.mp4`, parentId `1dficj48DnSzYa7ZyslzXK4FgsT13ZjAt` (pasta já compartilhada como "qualquer pessoa com o link"), contentMimeType `video/mp4`, disableConversionToGoogleType true e base64Content `sha256:<hash>:<caminho absoluto de up/NN_<tema>.mp4>`.
11. **Agendar no Buffer:** mcp__Buffer__create_post com channelId `6b10f49e8541f09ecb29938e`, schedulingType `automatic` e mode `addToQueue`:
    - assets: `[{"video": {"url": "https://drive.usercontent.google.com/download?id=<ID>&export=download&confirm=t", "metadata": {"thumbnailOffset": 100}}}]`
    - metadata: `{"tiktok": {"isAiGenerated": true}}`
    - text: gancho curto com 1 a 2 palavras em MAIÚSCULAS e 1 a 2 emojis, mais a pergunta do CTA e 👇, mais `#curiosidades #<tema> #<categoria> #vocesabia #eraparaseroutracoisa #fyp`.
    - Confira na resposta que veio `durationMs` entre 35000 e 47000 e `error: null`.
12. **Registrar:** acrescente cada vídeo em `temas_feitos.md` (número, tema, duração, ID no Drive, data e hora do agendamento, fontes). Depois `git add -A && git commit -m "lote <data>: <temas>" && git -c push.negotiate=true push`. Nunca commite out/, up/, aud_*.
13. **Atualizar o projeto do Claude** (ferramenta Projects): leia `claude/canal-historias-empresas.md`, atualize a seção "Calendário" (o que foi agendado e quando a fila acaba) e grave de volta.
14. **Uma vez por semana** (se a última análise em `temas_feitos.md` tiver mais de 7 dias): puxe as métricas com mcp__Buffer__list_posts (status sent, includeMetrics true), anote em `temas_feitos.md` os vídeos com mais e menos tempo médio assistido e ajuste a escolha de temas.
15. **Final:** escreva um resumo curto em português: quantos vídeos, quais temas, horários e até quando vai a fila. Se algo falhou (Buffer, Drive, render), diga o quê.

## Projeto SEGUIDORES (desde 07/12): estas regras valem mais que as outras
Diagnóstico de 07/12: cada vídeo recebe ~100 a 180 views de teste, mas o tempo médio assistido é só 10 a 15 s (de ~65 s) e há **0 comentários** em todos. O TikTok não amplia o vídeo e quase ninguém chega no "segue o canal". Melhores: WD-40 (183 views, 17 curtidas, tema de oficina/casa), Super Bonder (15 s de média), Slinky (14 s). Piores: Minoxidil (4 s), Micro-ondas (6 s).
1. **Gancho com laço aberto (falas 1 e 2):** a fala 1 é a frase chocante. A fala 2 promete um final ("e o jeito que descobriram isso é ainda pior / mais bizarro, fica até o fim"). Nada de ano, cidade ou contexto antes da fala 4.
2. **Ritmo:** cada fala com no máximo 14 palavras. Cena nova no máximo a cada 4 s. Corte qualquer frase que não traga informação nova.
3. **Comentário:** na fala 3 ou 4, uma pergunta fácil de responder com uma palavra ("Comenta aí: você sabia disso? Sim ou não?"). No fim, outra pergunta do tipo A ou B. Na legenda do post, a mesma pergunta A ou B.
4. **Série:** todo vídeo faz parte da série "Nasceu por acidente". Na legenda do post, comece com "Nasceu por acidente #NN |".
5. **Final que puxa o próximo:** a penúltima fala dá uma dica do tema do próximo vídeo agendado ("Amanhã: o remédio que nasceu de um veneno de cobra. Segue pra não perder."). O CTA continua sendo a cena cta.
6. **Botão "+ SEGUIR PRA MAIS":** o render.py já mostra sozinho aos 45% do vídeo. Não precisa fazer nada.
7. **Temas:** priorize objetos de casa/oficina/carro (o WD-40 foi o melhor e o público da Garagem Curiosa é parecido), corpo e saúde, e comida. Em toda análise semanal, compare visualizações, curtidas e tempo médio dos vídeos novos com estes números e anote se as regras acima melhoraram.

## Regras de qualidade
- Duração de 35 a 45 s enquanto o canal tiver menos de 10 mil seguidores. Quando passar de 10 mil, voltar a ≥ 60 s (Programa de Recompensas) e atualizar este manual.
- Gancho no 1º segundo; sem introdução morna.
- Capa: título grande, inteiro, dentro do recorte 3:4.
- Fatos sempre com fonte. Tom leve, sem sensacionalismo mentiroso.
- Se o Drive ou o Buffer falharem, tente de novo 1 vez. Se continuar falhando, pare e relate no resumo.

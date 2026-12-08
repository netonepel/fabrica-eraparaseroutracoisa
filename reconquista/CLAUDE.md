# Fábrica do canal "Reconquista Real" (@reconquistareal, TikTok)

Canal sobre reconquista e relacionamento **com base em estudo** (psicologia, neurociência, pesquisas de casal). Série fixa: "Ciência da reconquista #NN". Vídeos 9:16 de **35 a 45 s** (curtos até 10 mil seguidores; depois ≥ 60 s por causa do Programa de Recompensas), voz piper faber (length-scale 0.88, mais calma), cores vinho/rosa, logo do coração remendado, trilha própria a 86 bpm.

Esta pasta fica dentro do repositório da fábrica do "Era para ser outra coisa" e usa a voz de `../voz`. Roda numa **tarefa agendada diária**: ninguém está olhando, não faça perguntas. Decida pelo que está aqui e registre o que fez.

## Regras de conteúdo (valem mais que todas as outras)
- **Reconquista honesta.** O canal ensina a pessoa a se cuidar, assumir erros, mudar de verdade e respeitar a decisão do outro. Nunca ensinar manipulação: fazer ciúme de propósito, sumir pra "dar saudade" como jogo, chantagem, vigiar redes, insistir depois de um "não", aparecer sem ser convidado, gatilhos psicológicos "pra ele(a) voltar rastejando".
- Quando o tema encostar em violência, ameaça ou controle, dizer que isso não é reconquista e mostrar o **Ligue 180** (Central de Atendimento à Mulher) ou o 190 em emergência.
- Nada de promessa ("volta em 7 dias", "técnica infalível"). Nada de diagnóstico.
- Todo fato com **estudo ou fonte confiável** (PubMed, universidade, revista científica, Gottman Institute, APA). Citar a universidade ou o pesquisador na fala 4. Dado duvidoso fica de fora.
- Sem ódio a homem ou mulher; linguagem neutra ("o ex", "a pessoa").

## Monetização (o foco do Neto: o canal existe pra gerar dinheiro)
Escada, do mais rápido pro mais lento. Confira em `temas_feitos.md` (seção "Monetização") em que degrau o canal está e siga as regras dele.
1. **Produto próprio (desde o início):** guia digital "Reconquista com ciência" (Hotmart/Kiwify). Enquanto não existir link de venda anotado em `temas_feitos.md`, não cite produto nos vídeos. Quando existir: 1 em cada 3 vídeos troca a penúltima fala por "Montei um guia com os estudos e um plano de 30 dias. Link na bio." e a legenda ganha "📖 Guia completo no link da bio".
2. **TikTok Shop afiliado (a partir de ~1.000 seguidores, o Neto ativa):** livros de relacionamento com base científica (ex.: John Gottman, Sue Johnson, Amir Levine sobre apego). Quando houver produto anotado em `temas_feitos.md`, cite o livro de onde vem o estudo do vídeo ("o estudo está no livro tal, deixei no carrinho").
3. **Programa de Recompensas (10 mil seguidores e 100 mil views em 30 dias):** quando `temas_feitos.md` disser que chegou a 10 mil, passar todos os vídeos pra **61 a 75 s** (14 a 16 falas) e atualizar este manual.
4. **Temas que vendem:** priorize o que a pessoa em reconquista mais procura (mensagem pro ex, contato depois do término, o que fazer nas primeiras semanas, como pedir desculpa, como saber se ainda há chance, se reconstruir). Esses temas puxam seguidor e preparam a venda do guia.
5. Nunca prometer resultado ("ele volta em X dias") nem vender "técnica". O guia é sobre se reconstruir, comunicar melhor e decidir se vale voltar.

## Rotina de cada execução
1. **Preparar:** `cd` para esta pasta e rodar `bash setup.sh`.
2. **Achar o canal no Buffer:** mcp__Buffer__list_channels com organizationId `6b10f36c4e7d59d54caa6ed7`. Procure um canal TikTok cujo nome contenha `reconquista`.
   - **Se não existir ainda:** o Neto não conectou o TikTok. Se a tabela "Estoque" em `temas_feitos.md` já tiver 6 ou mais vídeos esperando, não produza nada. Senão, produza até 2 vídeos, suba no Drive e acrescente no Estoque. No resumo final, lembre: "criar o TikTok @reconquistareal e conectar no Buffer".
   - **Se existir:** primeiro agende no Buffer os vídeos do Estoque, na ordem (passo 11), e tire-os do Estoque. Depois conte os agendados (mcp__Buffer__list_posts, channelIds [id do canal], status ["scheduled"]). Com 6 ou mais, pare. Senão produza `min(4, 9 - agendados)`.
3. **Escolher temas** que NÃO estejam em `temas_feitos.md`. Se a última linha tiver "próximo obrigatório", faça esse primeiro (o vídeo anterior prometeu esse tema).
   Ideias com estudo: desprezo como maior preditor de término (Gottman); proporção 5 pra 1 (Gottman); contato depois do término atrasa a recuperação (Sbarra; Marshall); por que o fim dói como dor física (Kross 2011, PNAS); autoexpansão e casais que fazem coisas novas (Aron); estilos de apego; "rebote" e namoro novo logo depois (Brumbaugh e Fraley); escrever sobre o término ajuda (Larson e Sbarra 2015); amizade com ex (Mogilski e Welling); perdão e saúde; ciúme e redes sociais (Muise 2009); pedir ajuda/terapia de casal; quem termina também sofre; arrependimento de quem terminou.
4. **Pesquisar com WebSearch:** pelo menos 2 fontes, sendo uma o estudo (PubMed, DOI, site da universidade).
5. **Roteiro** em `roteiros/r_<tema>.py`, no formato de `roteiros/r_cerebro.py`:
   - `HANDLE = "@reconquistareal"`, `CTA = ("LINHA 1", "LINHA 2?")`, `FALAS = [(legenda, texto_para_voz, cena), ...]`, `FONTES = [...]`.
   - **10 a 12 falas**, cada uma com no máximo 14 palavras. Fala 1 = frase que prende (capa). Fala 2 = laço aberto + "Fica até o fim." Fala 3 = "Comenta aí: <pergunta fácil>? Sim ou não?" com `interro|SIM OU NÃO?`. Fala 4 = quem pesquisou e com quantas pessoas. Antepenúltima = "Quer reconquistar? <conselho honesto>". Penúltima = "Amanhã: <próximo tema>. Segue pra não perder." Última = pergunta A ou B + "Comenta aí e segue o canal." com cena `cta`.
   - Texto pra voz: nomes estrangeiros como se fala (Râtguers, Gótman, Ohaio, Renê Dêili), números por extenso, vírgulas nas pausas.
   - **Capa = fala 1:** `titulo|LINHA 1;LINHA 2;LINHA 3|2|objeto|cor`, 3 linhas curtas, a última em rosa.
   - Cenas (cenas2.py): `ano|NUM_OU_PALAVRA|SUBTITULO|cor`, `card|TEXTO|SUB|cor|objeto`, `riscado|TEXTO|SUB`, `lista|A;B;C|TITULO|cor`, `grafico|sobe/desce|ROTULO`, `obj|objeto|TEXTO_TOPO|cor|1`, `duas|A1;A2|B1;B2|cor`, `interro|TEXTO`, `cta`. Não use `contador` (ele pisca "DEU ERRADO").
   - Cores do canal: **vinho, rosa, noite** (e escuro, vermelho só pra alerta).
   - Objetos do canal: cerebro, celular, celular_visto, celular_lupa, coracao_partido, coracao_remendado, casal, ciclo, carta, olhos_revirados (e coracao). Card sobre violência ou assunto pesado: sempre com objeto (sem as bolinhas coloridas).
   - Objeto novo: desenhe em `cenas2.py` (antes de `elif nome == "museu":`) com Pillow, `S()` pra escala e `t` (0 a 1) pra animar. Pessoas sem rosto. Nunca logo de app ou marca real.
6. **Narração:** `python3 tts.py r_<tema> aud_r_<tema>`. Soma dos .wav + 0,05 s por fala entre **35 e 46 s**; se passar, corte falas fracas.
7. **Prévia:** cena 0 em t=0, recorte (0, 240, 1080, 1680): título inteiro e sem objeto encostando. Algumas cenas em t=0,7.
8. **Renderizar:** `mkdir -p out; ROTEIRO=r_<tema> AUD=aud_r_<tema> python3 render.py out/NN_<tema>.mp4` (no máximo 2 ao mesmo tempo). NN = próximo número após o maior em `temas_feitos.md`.
9. **Preparar:** `./preparar.sh NN_<tema>` (imprime tamanho, sha256, duração, caminho; capa em capas/).
10. **Drive:** mcp__Google_Drive__create_file, title `NN_<tema>.mp4`, parentId `1I8LgYhVjBS5H2xTU575jB3ufY56OU8Lm` (pasta "Reconquista Real - vídeos"), contentMimeType `video/mp4`, disableConversionToGoogleType true, base64Content `sha256:<hash>:<caminho absoluto>`.
11. **Buffer** (só se o canal existir): mcp__Buffer__create_post com o channelId do canal, schedulingType `automatic`, mode `addToQueue`, assets `[{"video": {"url": "https://drive.usercontent.google.com/download?id=<ID>&export=download&confirm=t", "metadata": {"thumbnailOffset": 100}}}]`, metadata `{"tiktok": {"isAiGenerated": true}}`, text = a legenda pronta (formato abaixo). Confira `durationMs` entre 35000 e 47000 e `error: null`. Se o Buffer não conseguir baixar o vídeo, a pasta do Drive não está compartilhada "qualquer pessoa com o link": pare e avise no resumo.
    - Legenda: `Ciência da reconquista #NN | <gancho com 1-2 palavras em MAIÚSCULAS> <1-2 emojis>` + linha em branco + pergunta A ou B 👇 + linha em branco + `Fonte: <estudo curto>` + `#reconquista #relacionamento #termino #psicologia #<tema> #fyp`.
12. **Registrar** em `temas_feitos.md` (número, tema, duração, ID no Drive, legenda, agendamento ou "Estoque", fontes). Se o vídeo prometeu o próximo tema, escreva "próximo obrigatório: <tema>". Depois `git add -A && git commit -m "reconquista <data>: <temas>" && git -c push.negotiate=true push`. Nunca commite out/, up/, aud_*.
13. **Projeto do Claude** (ferramenta Projects): atualize o Calendário em `claude/canal-reconquista.md`.
14. **Uma vez por semana:** métricas no Buffer (status sent, includeMetrics true); anote os melhores e piores em `temas_feitos.md`.
15. **Final:** resumo curto em português: quantos vídeos, temas, horários, até quando vai a fila, e o que falhou.

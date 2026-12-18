# TLOA ATOM ANIMATIONS — FGP Engine

Engine de animação da série TLOA, desenvolvida pela Free Game Plant.

## Estrutura

- index.html — interface do Code Space e Live Action.
- index.css — identidade visual e layout responsivo.
- index.js — integração da interface, importação/exportação de projetos e controles de reprodução.
- fgp-anim-parser.js — análise e validação de scripts FGP Anim.
- fgp-anim-runtime.js — timeline e execução determinística dos comandos.
- three-renderer.js — renderizador 3D Three.js, câmera e efeitos visuais.
- video-exporter.js — exportação MP4 no navegador usando Mediabunny.
- FGP_ANIM_LANGUAGE.md — referência da sintaxe inicial da linguagem.
- Episodes/Episode-001-O-Inicio-de-Tudo.fgpa — roteiro do primeiro episódio TLOA.
- Assets/Characters/ — modelos internos e futuras expressões dos personagens.

## Personagens iniciais

| Personagem | Modelo provisório | Símbolo |
|---|---|---|
| Próton | Esfera azul | + |
| Nêutron | Esfera cinza | n |
| Elétron | Esfera vermelha menor | − |
| Fóton | Esfera amarela menor | Y |
| Up (Quark Up) | Esfera azul | u |
| Down (Quark Down) | Esfera vermelha | d |
| Anti-Próton | Esfera vermelha | − |
| Anti-Nêutron | Esfera branca | −n |
| Pósitron | Esfera azul | + |
| Anti-Quark Up | Esfera roxa | −u |
| Anti-Quark Down | Esfera laranja | +d |
| Neutrino | Esfera ciano pequena | ν |
| Anti-Neutrino | Esfera magenta pequena | ν̅ |
| Glúon Vermelho–Antiverde | Laço energético | g₁ |
| Glúon Vermelho–Antiazul | Laço energético | g₂ |
| Glúon Verde–Antivermelho | Laço energético | g₃ |
| Glúon Verde–Antiazul | Laço energético | g₄ |
| Glúon Azul–Antivermelho | Laço energético | g₅ |
| Glúon Azul–Antiverde | Laço energético | g₆ |
| Glúon Neutro 1 | Laço energético | g₇ |
| Glúon Neutro 2 | Laço energético | g₈ |

Os vinte e um modelos visuais são cadastrados dentro do repositório. Master Flower é um narrador virtual adicional: não possui modelo, não aparece na cena 3D e suas falas são exibidas nas legendas. As pastas expressions estão preparadas para receber as artes fornecidas pelo criador; a Engine não gera rostos automaticamente.

## Interface

- Code Space com numeração de linhas, importação/exportação .fgpa e validação.
- Live Action com visualização 3D.
- Reprodução, parada, início/fim e busca pela timeline.
- Proporções 16:9 e 9:16.
- Câmera 3D controlável por arraste e zoom pela roda/gesto.
- Mensagens de erro e avisos de sintaxe por linha.\n- Legendas integradas ao renderizador 3D, visíveis também na exportação MP4, com quebra automática e manual de linha.

## Linguagem FGP Anim — implementação inicial

Comandos reconhecidos nesta versão:

- SCENE.REGION / SCENE.ENDREGION
- SCENE.TRANSITION: "suave" e SCENE.TRANSITION.Dir/Esc: "replacement"
- SKY.COLOR / SKY.GRADIENT e FLOOR.COLOR (BKG.COLOR / BKG.GRADIENT continuam como aliases do céu)
- CREATE (inclui instâncias independentes com `Personagem#id` e `CREATE.MasterFlower` para o narrador invisível)
- ASK / PAUSA (inclui `MasterFlower.ASK` e `MasterFlower.PAUSA`)
- MOV
- OCULT
- TOLOOK
- CAMERA.FOLLOW
- EFFECT.LATTERBOX.INIT / EXIT
- EFFECT.CAMERASHAKE.INIT / EXIT

Os oito estados de glúon usam variantes próprias do comando CREATE. Consulte FGP_ANIM_LANGUAGE.md para exemplos, nomes aceitos, regras e padrões de duração.

As durações iniciais internas são: MOV = 0,75 s; PAUSA sem valor = 0,5 s; transição suave = 0,8 s; replacement = 0,8 s. ASK recebe o texto da fala e sua duração em segundos. Consulte FGP_ANIM_LANGUAGE.md para a gramática completa.

## Exportação MP4

A exportação gera um MP4 H.264 a 30 FPS, usando o canvas 3D da Engine e a proporção selecionada. Em navegadores compatíveis, o arquivo é escrito progressivamente em disco; nos demais, usa BufferTarget em memória:

- 16:9 — 1920 × 1080.
- 9:16 — 1080 × 1920.
- Sem limite artificial de 90 segundos por exportação. Navegadores com File System Access API transmitem o MP4 diretamente ao arquivo; outros usam memória e podem exigir bastante RAM em vídeos longos.
- Requer navegador com WebCodecs e acesso à CDN do Mediabunny.
- A faixa de áudio ainda não está implementada; a exportação atual é visual.

O projeto usa Three.js 0.180.0 e Mediabunny 1.66.8 via CDN. É necessário estar conectado à internet para carregar essas bibliotecas.

## Verificação automática

O package.json fornece o comando:

    npm run check

O workflow Engine checks executa a verificação de sintaxe JavaScript no GitHub Actions em pushes e pull requests para main.

## Limitações atuais

- As expressões faciais ainda dependem das artes que serão adicionadas às pastas dos personagens.
- ASK exibe legendas cinematográficas na parte inferior, com quebra automática e manual de linha, sem balões de fala. Squash and Stretch continua como representação provisória da fala; não há sincronização labial nem áudio nesta versão.
- A sintaxe completa de posição/ângulo da câmera ainda poderá ser refinada.
- Ainda não há comandos independentes de legendas ou sincronização de áudio.
- A exportação MP4 ainda precisa ser validada em navegadores/dispositivos reais.

# Linguagem FGP Anim — sintaxe inicial

Este documento descreve somente os comandos reconhecidos pelo interpretador atual da TLOA ATOM ANIMATIONS.

## Estrutura de regiões

Cada cena pode ser delimitada por:

    SCENE.REGION
    ...
    SCENE.ENDREGION

Ao iniciar uma região, o estado dos personagens é reiniciado e a região passa a definir a nova cena.

Uma transição suave deve ser declarada entre duas regiões:

    SCENE.TRANSITION: "suave"
    SCENE.REGION
    ...
    SCENE.ENDREGION

A transição suave usa uma duração inicial de 0,8 segundo e troca o conteúdo no ponto central do fade.

A transição replacement também dura 0,8 segundo. A cena antiga sai lateralmente na primeira metade; no ponto central, a nova região começa e seus personagens entram pelo lado oposto, terminando nas coordenadas definidas em CREATE.

    SCENE.TRANSITION.Dir: "replacement"
    SCENE.REGION
    ...

    SCENE.TRANSITION.Esc: "replacement"
    SCENE.REGION
    ...

- Dir: personagens da região antiga saem pela direita; personagens da nova região entram pela esquerda.
- Esc: personagens da região antiga saem pela esquerda; personagens da nova região entram pela direita.

## Personagens

Os vinte e um personagens internos podem ser chamados pelos nomes aceitos abaixo:

| ID | Nome aceito |
|---|---|
| proton | Proton ou Próton |
| neutron | Neutron ou Nêutron |
| electron | Electron ou Elétron |
| photon | Photon ou Fóton |
| quark-up | QuarkUp, Quark-Up ou Up |
| quark-down | QuarkDown, Quark-Down ou Down |
| anti-proton | AntiProton ou Anti-Próton |
| anti-neutron | AntiNeutron ou Anti-Nêutron |
| positron | Positron ou Pósitron |
| anti-quark-up | AntiQuarkUp ou Anti-Quark Up |
| anti-quark-down | AntiQuarkDown ou Anti-Quark Down |
| neutrino | Neutrino |
| anti-neutrino | AntiNeutrino ou Anti-Neutrino |
| gluon-red-antigreen | GluonRedAntiGreen |
| gluon-red-antiblue | GluonRedAntiBlue |
| gluon-green-antired | GluonGreenAntiRed |
| gluon-green-antiblue | GluonGreenAntiBlue |
| gluon-blue-antired | GluonBlueAntiRed |
| gluon-blue-antigreen | GluonBlueAntiGreen |
| gluon-neutral-1 | GluonNeutral1 |
| gluon-neutral-2 | GluonNeutral2 |

### Narrador virtual — Master Flower

Master Flower é um narrador que conversa com os personagens, mas não possui modelo 3D. Ele nunca aparece no Live Action nem no MP4, não ocupa posição no universo e não pode ser alvo de comandos de câmera. Sua fala aparece nas legendas com identificação própria.

    CREATE.MasterFlower
    MasterFlower.ASK: "Olá! Quem é você?", 2
    Photon.ASK: "Sou um fóton!", 1.5
    MasterFlower.PAUSA: 0.5

Crie o narrador uma vez em cada região antes de usar `MasterFlower.ASK` ou `MasterFlower.PAUSA`. O narrador aceita apenas esses dois comandos; não recebe posição, movimento, escala, expressões ou enquadramento. Não é necessário cadastrar imagens ou modelos para ele.

### Instâncias de personagens

É possível criar mais de um personagem do mesmo tipo na mesma cena usando um identificador após `#`. Cada instância tem posição, movimento, fala e visibilidade independentes:

    CREATE.Photon#1.-1.0.0
    CREATE.Photon#2.1.0.0
    Photon#1.ASK: "Sou o primeiro fóton!", 1.5
    Photon#2.ASK: "E eu sou o segundo!", 1.5

O identificador pode conter letras, números, `_` e `-`. Use exatamente o mesmo nome da instância em todos os comandos dela. Sem `#identificador`, o comando continua apontando para a instância padrão daquele tipo. O nome da instância também aparece junto ao nome do personagem na legenda.

### Estados de cor dos glúons

Os oito estados são personagens distintos na linguagem, mas compartilham o mesmo modelo visual de laço energético. As cores abaixo são uma convenção artística para diferenciá-los; não significam que cada glúon tenha uma cor visível literal.

| Estado | Nome na FGP Anim | Estado quântico representado |
|---|---|---|
| g₁ | GluonRedAntiGreen | r anti-g |
| g₂ | GluonRedAntiBlue | r anti-b |
| g₃ | GluonGreenAntiRed | g anti-r |
| g₄ | GluonGreenAntiBlue | g anti-b |
| g₅ | GluonBlueAntiRed | b anti-r |
| g₆ | GluonBlueAntiGreen | b anti-g |
| g₇ | GluonNeutral1 | (r anti-r − g anti-g) / √2 |
| g₈ | GluonNeutral2 | (r anti-r + g anti-g − 2b anti-b) / √6 |

Exemplo:

    CREATE.GluonRedAntiGreen.-1.0.0
    CREATE.GluonBlueAntiRed.1.0.0
    CREATE.GluonNeutral1.0.0.0

Cada variante aceita os comandos normais de personagem, como ASK, PAUSA, MOV, OCULT e TOLOOK.

## Comandos reconhecidos

### Céu e chão

    SKY.COLOR: "#abfff9"
    SKY.GRADIENT: "#abfff9", "#d97706", "diagonal"
    FLOOR.COLOR: "#ffffff"

`SKY.COLOR` define a cor sólida do céu e `SKY.GRADIENT` aceita duas cores CSS e uma direção opcional: `vertical` (padrão), `horizontal` ou `diagonal`. `FLOOR.COLOR` define separadamente a cor do plano horizontal do chão. Os comandos antigos `BKG.COLOR` e `BKG.GRADIENT` continuam funcionando como aliases do céu.

O chão usa material branco sem iluminação de cena por padrão. Todas as partículas, incluindo Photon, recebem sombras ovais simuladas e suaves, que ficam menores e mais transparentes durante os pulos. O Photon permanece apoiado no chão quando parado e mantém seu halo amarelo; ao usar MOV, salta e aterrissa como as demais partículas.

### Movimentação com salto

    Proton.MOV: 2.0.0

`MOV` continua recebendo as coordenadas finais X.Y.Z e mantendo a duração padrão de 0,75 segundo. Para partículas diferentes de Photon, o runtime cria automaticamente um salto com squash na saída e aterrissagem, stretch durante o voo e sombra dinâmica. A altura do salto é calculada pelo runtime e não exige parâmetros adicionais. Photon mantém seu movimento suave e sua flutuação própria, sem salto ou sombra.

O movimento é calculado pelo tempo do roteiro, portanto o Live Action e a exportação MP4 usam a mesma animação determinística.

### Criar personagem

    CREATE.Proton.-1.0.0

Cria e posiciona o personagem nas coordenadas X, Y e Z.

### Fala (ASK)

    Proton.ASK: "Olá, pessoal!", 3

O primeiro parâmetro é o texto da fala, entre aspas. O segundo é a duração em segundos, obrigatória e maior que zero. Durante esse intervalo, a Engine exibe uma legenda cinematográfica na parte inferior do enquadramento, com o nome do personagem discretamente acima do texto. Não são usados balões de fala. A legenda centraliza o texto, respeita a largura do vídeo e faz quebra automática de linha. Também aceita quebras manuais com \\n dentro da string JSON. Até três linhas são exibidas; textos maiores são encurtados com reticências. O personagem continua usando Squash and Stretch como animação provisória de fala enquanto as artes faciais não forem adicionadas.

Aspas duplas e sequências de escape válidas em JSON são aceitas no texto. O comando antigo ASKING não é mais reconhecido.

### Pausa

    Proton.PAUSA: 0.5
    Proton.PAUSA:

A duração é opcional. Quando omitida, o interpretador usa 0,5 segundo e emite um aviso.

### Movimento

    Proton.MOV: 1.8.0.0

Move o personagem até a posição X, Y e Z. Como a sintaxe atual não informa duração, o motor usa uma interpolação inicial de 0,75 segundo.

### Ocultar

    Proton.OCULT

Oculta o personagem.

### Olhar para outro personagem

    Proton.TOLOOK: Neutron

Orienta o personagem para o outro personagem no eixo horizontal.

### Câmera 100% controlada por código

A câmera do Live Action é somente visualização. Arraste, roda do mouse e gestos não alteram sua posição. A mesma câmera é usada na prévia e na exportação MP4.

    CAMERA.POS: 0.0.0.10
    CAMERA.ROT: 0.0.0
    CAMERA.ANGLE: 50
    CAMERA.FOLLOW.Photon
    CAMERA.LOOKAT: Photon#2
    CAMERA.ZOOM: 6
    CAMERA.MOV: 0.0.2.8

- `CAMERA.POS`: posição XYZ da câmera no universo.
- `CAMERA.ROT`: rotação XYZ em graus; quando definida, substitui a orientação automática para o alvo.
- `CAMERA.ANGLE`: campo de visão em graus, entre 1 e 179.
- `CAMERA.FOLLOW.Personagem`: acompanha o personagem; aceita instâncias, como `CAMERA.FOLLOW.Photon#2`.
- `CAMERA.LOOKAT: Personagem`: aponta a câmera para um personagem; aceita instâncias.
- `CAMERA.ZOOM: 6`: distância da câmera ao alvo; maior valor afasta e menor aproxima.
- `CAMERA.MOV: x.y.z`: move a câmera para uma posição absoluta com interpolação suave de 0,75 segundo. Preserva um `CAMERA.ZOOM` explícito, mas encerra follow/orbit/frame e zera dolly, pan e tilt para evitar que modificadores antigos disputem a nova trajetória.

A posição padrão é `0.2.1.8.5` (X.Y.Z), com campo de visão de 42 graus. A câmera usa uma elevação moderada para mostrar o plano do chão e os personagens em perspectiva. Para roteiros com foco no personagem, prefira posições como `CAMERA.POS: 0.2.2.8` e ajuste a distância conforme o enquadramento. Com FOLLOW, a posição configurada é usada como deslocamento relativo ao personagem. Sem FOLLOW ou LOOKAT, a câmera aponta para a origem. Todos os valores são recalculados a partir do tempo do roteiro, garantindo reprodução determinística.

### Direção cinematográfica da câmera

    CAMERA.DOLLY.IN: 3, 1.5
    CAMERA.DOLLY.OUT: 3, 1.5
    CAMERA.PAN: 25, 1
    CAMERA.TILT: -10, 1
    CAMERA.ORBIT: Photon, 180, 3
    CAMERA.FOCUS: Photon
    CAMERA.FOLLOW: Photon, 1.5
    CAMERA.FRAME: Photon, Photon#2, 1.5
    CAMERA.TRANSITION: "smooth", 2

- DOLLY.IN/OUT: aproxima ou afasta a câmera pela distância indicada.
- PAN/TILT: gira a câmera horizontal ou verticalmente pelo ângulo indicado.
- ORBIT: circula ao redor do personagem pelo ângulo indicado.
- FOCUS: direciona o olhar da câmera ao personagem; não aplica desfoque óptico.
- FOLLOW: passa a acompanhar o personagem durante a duração indicada, preservando o enquadramento e a distância da tomada de origem quando houver uma tomada anterior.
- FRAME: enquadra automaticamente um ou mais personagens durante a duração indicada. O cálculo considera o tamanho dos modelos, o campo de visão vertical e a proporção real do vídeo (incluindo 9:16 e 16:9). A composição parte da tomada anterior, evitando retornar à posição padrão. Movimentos Dolly em andamento são incorporados à transição e não causam salto.
- FOCUS: troca o alvo da câmera com transição suave, preservando a distância, o ZOOM, o DOLLY e a orientação da tomada anterior. A referência do último FRAME é mantida durante trocas sucessivas de FOCUS, LOOKAT e FOLLOW, evitando retornar à distância padrão. FOCUS não aplica zoom automático nem reinicia a câmera.
- Uma nova posição CAMERA.POS inicia uma tomada limpa: cancela follow, orbit, frame, dolly, pan, tilt e zoom anteriores. CAMERA.MOV também é um movimento absoluto e limpa modificadores relativos ao assumir a posição da câmera.
- FOCUS, LOOKAT, FOLLOW, ORBIT e FRAME herdam a composição anterior quando possível. Trocar o personagem em foco não deve reiniciar o zoom nem afastar a câmera.
- TRANSITION: define a duração padrão das próximas transições suaves de foco. O padrão é 0,8 segundo.

Ângulos em graus e durações em segundos. Instâncias como Photon#2 são aceitas.

### Letterbox

    EFFECT.LATTERBOX.INIT
    EFFECT.LATTERBOX.INIT: 18
    EFFECT.LATTERBOX.EXIT

O parâmetro opcional define a altura de cada barra como porcentagem da altura total da tela. O padrão é 12%; valores permitidos vão de 0 a 45. LETTERBOX também é aceito como grafia alternativa. EXIT remove as barras.

### Tremor de câmera

    EFFECT.CAMERASHAKE.INIT
    EFFECT.CAMERASHAKE.EXIT

Ativa e desativa o tremor de câmera.

## Regras gerais

- Os comandos não diferenciam maiúsculas de minúsculas.
- Linhas iniciadas com // são comentários.
- Cada comando deve ocupar sua própria linha.
- Coordenadas usam três números separados por pontos: X.Y.Z.
- O editor informa erros e avisos com o número da linha.
- O comando CREATE é necessário para colocar um personagem na cena após o início de uma região. `CREATE.MasterFlower` é uma exceção virtual: registra o narrador invisível sem coordenadas ou objeto 3D.
- Instâncias adicionais usam `Personagem#id`; cada instância deve receber seu próprio CREATE antes dos comandos de ação.
- Comandos desconhecidos ou argumentos inválidos impedem a execução.

## Comportamentos iniciais do motor

Algumas durações são padrões internos enquanto a gramática não recebe parâmetros adicionais:

| Ação | Padrão atual |
|---|---:|
| MOV | 0,75 s |
| PAUSA sem duração | 0,5 s |
| SCENE.TRANSITION: "suave" | 0,8 s |
| SCENE.TRANSITION.Dir/Esc: "replacement" | 0,8 s |

Esses padrões estão centralizados em fgp-anim-parser.js e podem ser alterados sem modificar o restante do runtime.

## Ainda não fechado

- Controles adicionais de easing e curvas de movimento da câmera.
- Frames de rosto/expressão. Eles serão carregados quando os designs forem adicionados às pastas dos personagens.
- Comandos independentes para legendas e sincronização de áudio. O comando ASK já é apresentado como legenda cinematográfica; ainda não há faixa de áudio.


## Movimento do fóton

O fóton permanece apoiado no chão quando está parado. Ele não possui flutuação automática. Assim como as outras partículas, possui uma sombra oval suave diretamente abaixo dele. Quando recebe `MOV`, utiliza impulso, pequeno salto, squash/stretch e aterrissagem. A sombra acompanha a altura do salto, enquanto o brilho amarelo permanece ativo.

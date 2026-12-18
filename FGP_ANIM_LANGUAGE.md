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

### Cor de fundo

    BKG.COLOR: "#070b12"

Aceita valores de cor CSS que o renderizador Three.js consiga interpretar.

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

### Câmera seguindo personagem

    CAMERA.FOLLOW.Proton.POS.ANGLE:

Faz a câmera acompanhar o personagem indicado. A posição e o ângulo iniciais são controlados pela câmera 3D; o usuário também pode orbitar com arraste e aproximar/afastar com a roda ou gesto equivalente.

### Letterbox

    EFFECT.LATTERBOX.INIT
    EFFECT.LATTERBOX.EXIT

Ativa e desativa as barras cinematográficas.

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
- O comando CREATE é necessário para colocar um personagem na cena após o início de uma região.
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

- Parâmetros configuráveis de posição e ângulo da câmera.
- Frames de rosto/expressão. Eles serão carregados quando os designs forem adicionados às pastas dos personagens.
- Comandos independentes para legendas e sincronização de áudio. O comando ASK já é apresentado como legenda cinematográfica; ainda não há faixa de áudio.

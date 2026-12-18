# TLOA ATOM ANIMATIONS — FGP Engine

Engine de animação da série TLOA, desenvolvida pela Free Game Plant.

## Estrutura atual

- `index.html`: estrutura da interface.
- `index.css`: estilos da interface.
- `index.js`: lógica da interface e catálogo interno de personagens.
- `three-renderer.js`: renderizador 3D do Live Action, usando Three.js por CDN.
- `Assets/Characters/`: modelos provisórios e futuras expressões dos personagens.

## Personagens iniciais

| Personagem | Modelo | Símbolo |
|---|---|---|
| Próton | Esfera azul | + |
| Nêutron | Esfera cinza | n |
| Elétron | Esfera vermelha (menor) | − |
| Fóton | Esfera amarela (menor) | Y |

Os arquivos `model.js` guardam os parâmetros de cada personagem. O renderizador `three-renderer.js` usa esses dados para criar esferas 3D com materiais, iluminação e símbolos. As pastas `expressions` continuam preparadas para receber os designs fornecidos pelo criador.

## Estado do desenvolvimento

A interface, a importação/exportação inicial de projetos `.fgpa` e a primeira visualização 3D dos quatro personagens estão preparadas. O renderizador usa Three.js 0.180.0 carregado por CDN. O interpretador FGP Anim, a animação comandada por script, a timeline funcional e a exportação MP4 ainda serão implementados.

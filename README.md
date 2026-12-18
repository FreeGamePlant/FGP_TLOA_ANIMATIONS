# TLOA ATOM ANIMATIONS — FGP Engine

Engine de animação da série TLOA, desenvolvida pela Free Game Plant.

## Estrutura atual

- `index.html`: estrutura da interface.
- `index.css`: estilos da interface.
- `index.js`: lógica da interface e catálogo interno de personagens.
- `Assets/Characters/`: modelos provisórios e futuras expressões dos personagens.

## Personagens iniciais

| Personagem | Modelo | Símbolo |
|---|---|---|
| Próton | Esfera azul | + |
| Nêutron | Esfera cinza | n |
| Elétron | Esfera vermelha (menor) | − |
| Fóton | Esfera amarela (menor) | Y |

Os arquivos `model.js` guardam os parâmetros provisórios de cada personagem. Eles ainda não são geometrias 3D renderizadas. As pastas `expressions` estão preparadas para receber os designs fornecidos pelo criador.

## Estado do desenvolvimento

A interface e a importação/exportação inicial de projetos `.fgpa` estão preparadas. O interpretador FGP Anim, o renderizador 3D, a timeline funcional e a exportação MP4 ainda serão implementados.

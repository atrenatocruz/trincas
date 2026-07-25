# Trincas

PWA-assistente para o jogo de cartas Trincas: mostra a ronda atual (combinação exigida e nº de cartas a distribuir), regista os pontos de cada jogador ao fim de cada ronda e apura o vencedor no fim das 7 rondas. Não simula o jogo em si — as cartas continuam a ser físicas, à mesa.

Funciona 100% offline após a primeira visita e é instalável no telemóvel (Adicionar ao ecrã principal).

## Regras das rondas

| Ronda | Combinação | Cartas distribuídas |
|---|---|---|
| 1 | 2 Trios | 7 |
| 2 | 1 Trio + 1 Sequência | 8 |
| 3 | 2 Sequências | 9 |
| 4 | 3 Trios | 10 |
| 5 | 2 Trios + 1 Sequência | 11 |
| 6 | 2 Sequências + 1 Trio | 12 |
| 7 | 3 Sequências | 13 |

Ganha quem tiver **menos** pontos acumulados no fim das 7 rondas.

## Desenvolvimento

```bash
npm install
npm run dev       # servidor de desenvolvimento
npm run test      # testes unitários da lógica de pontuação
npm run lint       # oxlint
npm run build      # build de produção (gera manifest + service worker)
npm run preview    # serve o build de produção localmente
```

## Stack

Vite + React, Tailwind CSS, `vite-plugin-pwa` (manifest + service worker), `localStorage` para persistência local (jogo em curso + histórico), sem backend.

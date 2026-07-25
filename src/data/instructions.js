export const RULES_SECTIONS = [
  {
    title: 'Preparação',
    items: [
      'Uma pessoa baralha, outra corta o baralho e uma terceira pessoa distribui as cartas a todos os jogadores.',
      'Depois de distribuir, quem deu as cartas vira a carta seguinte do baralho para cima, começando a pilha do meio (o descarte).',
      'Tem prioridade para começar a jogar o jogador imediatamente a seguir a quem deu as cartas, no sentido dos ponteiros do relógio.',
    ],
  },
  {
    title: 'Como jogar',
    items: [
      'Joga-se sempre no sentido dos ponteiros do relógio.',
      'Em cada turno, o jogador tira sempre uma carta — do baralho ou da pilha do meio — e no final descarta sempre uma carta.',
    ],
  },
  {
    title: 'A carta do meio',
    items: [
      'Só se tira uma carta por turno: se tirares a carta do meio, não podes também tirar do baralho nesse mesmo turno (se for a tua vez).',
      'O jogador imediatamente a seguir, pela ordem dos ponteiros do relógio, tem prioridade para tirar a carta do meio — se não quiser, segue-se a ordem dos ponteiros do relógio.',
    ],
  },
  {
    title: 'Abrir jogo',
    items: [
      'Podes abrir jogo (baixar as primeiras combinações da ronda) sem Joker nenhum, mas nunca com mais do que um — no máximo 1 Joker na abertura.',
      'Depois de alguém abrir jogo, os restantes jogadores não podem descartar uma carta que encaixe numa combinação já aberta na mesa — têm de segurar essa carta ou descartar outra.',
    ],
  },
  {
    title: 'Pontuação da ronda',
    items: [
      'Valor das cartas que ficam na mão: do Ás ao 10 valem o seu número (o Ás vale 1); as figuras — Valete, Dama, Rei — valem 20 pontos cada; o Joker vale 50 pontos.',
      'A ronda termina quando um jogador fica sem cartas na mão — esse jogador vence a ronda e regista 0 pontos.',
      'Os restantes jogadores registam os pontos das cartas que ficaram na mão. Em cada ronda tem de haver exatamente um jogador com 0 pontos: o vencedor dessa ronda.',
    ],
  },
]

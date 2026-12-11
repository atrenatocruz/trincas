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
    title: 'Combinações',
    items: [
      'Trio: exatamente 3 cartas do mesmo valor, de naipes diferentes (ex.: 7♠ 7♥ 7♦).',
      'Sequência: 4 ou mais cartas seguidas do mesmo naipe (ex.: 5♥ 6♥ 7♥ 8♥). A sequência pode dar a volta pelo Ás: Q-K-A-2 e K-A-2-3 também valem.',
      'Cada baralho tem 2 Jokers. De 2 a 5 jogadores joga-se com 2 baralhos; com 6 jogadores, com 3 baralhos.',
      'O Joker substitui qualquer carta num trio ou numa sequência (ex: Ás de ouros + Ás de copas + Joker é um trio).',
      'Depois de abrires, podes pôr outro Joker nas tuas combinações (numa ponta de uma sequência tua, ou num trio teu).',
      'Na mesa, o Joker fica fixo no lugar da carta que substitui. Depois de abrires, se tiveres essa carta, podes trocá-la pelo Joker numa sequência de qualquer jogador — e o Joker passa para uma das pontas dessa sequência.',
    ],
  },
  {
    title: 'Abrir jogo',
    items: [
      'Podes abrir jogo (baixar as primeiras combinações da ronda) sem Joker nenhum, mas nunca com mais do que um — no máximo 1 Joker na abertura.',
      'Para abrir tens de baixar, de uma vez, exatamente as combinações da ronda.',
      'Depois de abrires, só podes tirar cartas do baralho — nunca do descarte.',
      'Quando o baralho acaba, baralham-se as cartas do descarte e voltam a ser o baralho — menos a última carta descartada, que fica no descarte.',
      'Se o jogador seguinte não quiser a carta do descarte (tira do baralho), os outros podem pedi-la — incluindo quem a descartou, que a pode recuperar. Fica com ela quem a pediu e está mais perto, no sentido dos ponteiros do relógio (quem a descartou fica em último) — sem castigo.',
      'Depois de abrires — logo na mesma jogada — podes encaixar cartas nas combinações da mesa (tuas ou dos outros): nas pontas das sequências, ou nos trios com uma carta repetida (mesmo valor e naipe de uma que já lá esteja).',
      'Depois de alguém abrir jogo, os restantes jogadores não podem descartar uma carta que encaixe numa combinação já aberta na mesa — têm de segurar essa carta ou descartar outra.',
      'Fecha a ronda quem descartar a última carta da mão.',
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

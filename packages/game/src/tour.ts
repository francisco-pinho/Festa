/**
 * Apresentação do mapa no início da festa: cada frase do narrador e o que a câmara mostra enquanto
 * ele a diz. Só entram frases sobre o que o mapa tem mesmo.
 */
import { eventKindAt, getSpace, tunnelBetween, type Board, type SpaceType } from './board';
import { RULES } from './party';

/** Um plano da câmara: as casas a enquadrar, ou o mapa todo. */
export type TourView = number[] | 'map';

export interface TourLine {
  say: string;
  /** Planos mostrados durante a frase, um a seguir ao outro (tempo dividido por igual). */
  show: TourView[];
  /** Nesta frase a estrela tem de estar no tabuleiro. */
  star?: boolean;
}

/** Troço de 7 casas seguidas, o mais a direito possível, com várias casas de cada um dos `types`. */
function stretch(board: Board, types: SpaceType[]): number[] {
  let best: number[] = [];
  let bestScore = -Infinity;
  for (const first of board.spaces) {
    const run = [first];
    let length = 0;
    while (run.length < 7) {
      const s = run[run.length - 1]!;
      const to = s.next.find((n) => !tunnelBetween(board, s.id, n));
      if (to === undefined || run.some((r) => r.id === to)) break;
      const n = getSpace(board, to);
      length += Math.hypot(n.x - s.x, n.z - s.z);
      run.push(n);
    }
    if (run.length < 7) continue;
    const last = run[run.length - 1]!;
    const counts = types.map((t) => run.filter((s) => s.type === t).length);
    const variety = counts.reduce((sum, n) => sum + Math.min(n, 2) * 5 + n, 0);
    const score = variety + (Math.hypot(last.x - first.x, last.z - first.z) / length) * 15;
    if (score <= bestScore) continue;
    best = run.map((s) => s.id);
    bestScore = score;
  }
  return best;
}

function mapLines(board: Board): TourLine[] {
  const zone = (name: string) => board.spaces.filter((s) => s.zone === name).map((s) => s.id);
  /** Entradas dos caminhos controlados pelo interruptor `flag`. */
  const gates = (flag: string) => board.gates.filter((g) => g.flag === flag).map((g) => [g.from]);
  const tunnels = (kind: string) => board.tunnels.filter((t) => t.kind === kind).map((t) => [t.from]);
  /** A primeira alavanca e o(s) caminho(s) que ela abre. */
  const lever = board.levers.slice(0, 1).flatMap((l) => [[l.spaceId], ...gates(l.flag).slice(0, 1)]);
  const toll = board.tolls.slice(0, 1).map((t) => [t.from, t.to]);
  const cannon = board.cannons.slice(0, 1).map((c) => [c.spaceId]);
  const tollCost = board.tolls[0]?.cost;

  switch (board.theme) {
    case 'island':
      return [
        { say: 'Este mapa é um colar de ilhotas: em cada uma escolhes o caminho à volta.', show: ['map'] },
        { say: 'A maré baixa abre a ponte da baía e a maré alta abre o túnel da gruta. Muda a cada 3 rondas.', show: gates('highTide') },
        { say: 'Puxa a alavanca da aldeia para abrir o portão da selva, que vai até ao vulcão.', show: lever },
        { say: 'E cuidado com o canhão da praia, que te atira para longe!', show: cannon },
      ];
    case 'city':
      return [
        { say: 'Este mapa são quarteirões à volta de uma rotunda.', show: [zone('plaza')] },
        { say: 'Os semáforos mudam a cada ronda: quando uma avenida abre, a outra fecha.', show: gates('greenNS') },
        { say: `O metro liga 3 estações, por ${board.tunnels[0]?.cost} moedas a viagem.`, show: tunnels('metro').slice(0, 2) },
        { say: 'As alavancas trocam os becos em obras: um abre e o outro fecha.', show: lever },
        { say: `A avenida este tem portagem: ${tollCost} moedas, que vão para quem pagou antes.`, show: toll },
      ];
    case 'volcano':
      return [
        { say: 'A cada 3 rondas o vulcão entra em erupção: fecha o atalho da cratera e queima moedas.', show: [...gates('erupting'), zone('crater')] },
        { say: 'A norte há três caminhos: o desfiladeiro, a ponte de lava e a mina.', show: gates('lavaBridge') },
        { say: 'Esta alavanca sobe e desce a ponte de lava.', show: lever.slice(0, 1) },
        { say: `A mina tem portagem: ${tollCost} moedas, que vão para quem pagou antes.`, show: toll },
        { say: `As vagonetas levam-te mais longe por ${board.tunnels[0]?.cost} moedas.`, show: tunnels('cart').slice(0, 1) },
        { say: 'E este géiser atira-te para o outro lado do mapa!', show: cannon },
      ];
    case 'castle':
      return [
        { say: 'O castelo tem três andares: o pátio, o salão e a torre.', show: ['map'] },
        { say: 'As portas das escadarias mudam a cada ronda: quando uma abre, a outra fecha.', show: gates('doorsA') },
        { say: 'Os elevadores estão sempre abertos.', show: tunnels('elevator').slice(0, 1) },
        { say: 'Um castiçal misterioso abre uma passagem secreta até à torre.', show: lever },
        { say: 'O canhão da torre dispara-te para o pátio.', show: cannon },
        {
          say: `E nas casas de evento anda um fantasma, que troca ${RULES.ghostStarPrice} moedas por uma estrela!`,
          show: board.spaces.filter((s) => s.type === 'event' && eventKindAt(board, s.id) === 'ghost').slice(0, 1).map((s) => [s.id]),
        },
      ];
    case 'park':
      return [
        { say: 'Da praça do carrossel parte-se para quatro zonas: circo, doces, labirinto e roda gigante.', show: ['map'] },
        { say: 'O labirinto dos espelhos abre e fecha com esta alavanca.', show: lever },
        { say: `Para a roda gigante paga-se bilhete: ${tollCost} moedas, que vão para quem pagou antes.`, show: toll },
        { say: 'A roda gira a cada ronda e muda de sítio quem lá está.', show: [zone('wheel')] },
        { say: `A montanha-russa é um atalho por ${board.tunnels[0]?.cost} moedas.`, show: tunnels('coaster').slice(0, 1) },
        { say: 'E há um canhão humano, que te atira para longe!', show: cannon },
      ];
  }
}

/** Todas as falas da apresentação, pela ordem em que se dizem. */
export function boardTour(board: Board, starSpaceId: number): TourLine[] {
  const start = [getSpace(board, board.startId).id];
  const lines: TourLine[] = [
    { say: `Bem-vindos à festa no mapa ${board.name}!`, show: ['map'] },
    { say: 'Em cada ronda, cada um lança os dados com o botão A, ou abanando o telemóvel, e anda pelo tabuleiro.', show: [start] },
    { say: 'As casas azuis dão moedas e as vermelhas tiram.', show: [stretch(board, ['blue', 'red'])] },
    { say: 'Há também casas de sorte, de azar, de itens e de eventos.', show: [stretch(board, ['lucky', 'unlucky', 'item', 'event'])] },
    {
      say: `O objetivo é juntar estrelas: quando passares pela estrela com ${RULES.starCost} moedas, podes comprá-la. Ganha quem tiver mais estrelas no fim!`,
      show: [[starSpaceId]],
      star: true,
    },
    { say: 'Nas lojas compras itens, que usas antes de lançar os dados com o botão X.', show: board.shops.slice(0, 1).map((s) => [s.spaceId]) },
    { say: 'O botão menos mostra o mapa todo.', show: ['map'] },
    { say: 'Se parares numa casa onde já está alguém, há duelo (um por ronda)!', show: [start] },
    ...mapLines(board),
    { say: 'No banco, quem passa deposita moedas, e quem lá para leva o cofre todo!', show: board.spaces.filter((s) => s.type === 'bank').slice(0, 1).map((s) => [s.id]) },
    { say: 'E no fim de cada ronda há um minijogo que dá moedas. Boa sorte!', show: ['map'] },
  ];
  // Um mapa do Blender pode não ter alguma destas coisas: sem nada para mostrar, a frase não se diz.
  return lines.map((l) => ({ ...l, show: l.show.filter((v) => v.length > 0) })).filter((l) => l.show.length > 0);
}

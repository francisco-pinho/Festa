import { describe, expect, it } from 'vitest';
import { BOARDS, boardTour } from '../src';

describe('apresentação do mapa', () => {
  for (const { id, create } of BOARDS) {
    it(`${id}: mostra a estrela e tudo o que o mapa tem`, () => {
      const board = create();
      const star = board.spaces.find((s) => s.starCandidate)!.id;
      const lines = boardTour(board, star);
      const shown = new Set(lines.flatMap((l) => l.show).flatMap((v) => (v === 'map' ? [] : v)));
      for (const s of shown) expect(board.spaces[s]).toBeDefined();
      expect(lines.filter((l) => l.star).map((l) => l.show)).toEqual([[[star]]]);
      const tiles = lines.find((l) => l.say.startsWith('As casas azuis'))!.show[0] as number[];
      for (const type of ['blue', 'red']) expect(tiles.filter((t) => board.spaces[t]!.type === type).length).toBeGreaterThan(1);
      const bank = board.spaces.filter((s) => s.type === 'bank').map((s) => s.id);
      const must = [board.levers, board.cannons].flatMap((l) => l.slice(0, 1).map((x) => x.spaceId));
      for (const s of [...must, ...board.tolls.map((t) => t.from), ...bank]) expect(shown).toContain(s);
      // Cada interruptor do mapa tem a entrada do seu caminho à vista.
      for (const flag of new Set(board.gates.map((g) => g.flag))) expect(board.gates.some((g) => g.flag === flag && shown.has(g.from))).toBe(true);
      expect(lines.map((l) => l.say).join(' ')).not.toContain('undefined');
    });
  }
});

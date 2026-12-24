import type { MinigameMode, Rng } from '@festa/game';
import type { Stage } from '../three/Engine';
import type { Engine } from '../three/Engine';
import type { BotPad, PadInput } from '../game/Seats';
import type { Theme } from './scenery';
import type { PadShapes } from '@festa/shared';

export interface MinigameSeat {
  id: string;
  name: string;
  characterId: string;
  /** null em todos contra todos. No 1 contra todos, o solitário é 'blue'. */
  team: 'blue' | 'red' | null;
}

export interface MinigameContext {
  engine: Engine;
  mode: MinigameMode;
  seats: MinigameSeat[];
  rng: Rng;
  /** Habilidade dos bots (definições), 0–1. */
  botSkill: number;
  /** Comando efetivo (telemóvel/teclado, ou o do bot). */
  pad(id: string): PadInput;
  /** Se for preciso, a IA escreve aqui. */
  botPad(id: string): BotPad;
  isBot(id: string): boolean;
  vibrate(id: string, ms: number): void;
  /** Mostra opções desenhadas no telemóvel (tocar numa = carregar no botão dela); sem `shapes`, tira-as. */
  showShapes(id: string, shapes?: PadShapes): void;
  /** Tema do mapa onde se está a jogar (o cenário do minijogo segue-o). */
  theme?: Theme;
  /** Ronda atual (1, 2, …) e total de rondas: os minijogos podem ficar mais difíceis a cada ronda. */
  round?: number;
  rounds?: number;
}

export interface MinigameScore {
  id: string;
  value: string;
}

export interface MinigameRun extends Stage {
  /** Chamado quando a contagem decrescente começa (já se viu o cenário), para movimentos de câmara. */
  intro?(): void;
  /** Começa a contar (depois da contagem decrescente). */
  start(): void;
  readonly finished: boolean;
  /** Segundos que faltam (para o HUD). */
  timeLeft(): number;
  /** Pontuações para mostrar no placar durante o jogo. */
  scores(): MinigameScore[];
  winners(): string[];
  /**
   * Lugares em todos contra todos: grupos do melhor para o pior (empates no mesmo grupo).
   * Opcional: sem isto, quem ganhou fica em 1.º e os outros empatados a seguir.
   */
  ranking?(): string[][];
  /** Esconde as personagens do minijogo (o ecrã de resultados põe as suas no pódio). */
  hideCharacters?(): void;
  dispose(): void;
}

export interface MinigameDef {
  id: string;
  name: string;
  modes: MinigameMode[];
  /** Só para duelos (1 contra 1). */
  duel?: boolean;
  /** Sem a contagem «3, 2, 1, JÁ!» antes de começar (o próprio jogo tem o seu sinal). */
  noCountdown?: boolean;
  description(mode: MinigameMode): string;
  controls: string;
  /** Joystick, cruz direcional ('dpad', ex.: memória de setas) ou nada. */
  stick: boolean | 'dpad';
  buttons: { id: 'a' | 'b'; label: string }[];
  /** Abanar o telemóvel conta como Ⓐ. */
  shake?: boolean;
  /** Rondas (melhor de N; por omissão 1). Os jogos curtos têm várias para não acabarem num instante. */
  rounds?: number;
  /** Modelos (props.ts) que este minijogo usa, além do cenário comum; carregam antes de `create`. */
  props?: readonly string[];
  create(ctx: MinigameContext): MinigameRun;
}

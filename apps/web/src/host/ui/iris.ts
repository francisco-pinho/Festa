/**
 * Transição em íris entre palcos: um círculo fecha para o centro, troca-se a cena às escondidas,
 * a placa gráfica prepara-a e o círculo volta a abrir. Tudo o que muda a cena (trocar o palco,
 * libertar o antigo, esconder personagens, mudar o HUD) vai entre `close()` e `open()`.
 */
import type { Engine } from '../three/Engine';

const CLOSE_S = 0.55;
const OPEN_S = 0.7;
/** Tamanho do círculo aberto: maior que a diagonal do ecrã. */
const FULL = '150vmax';

let el: HTMLElement | null = null;
let closing: Promise<void> | null = null;

function grow(e: HTMLElement, size: string, seconds: number, easing: string): Promise<void> {
  e.style.transition = `width ${seconds}s ${easing}, height ${seconds}s ${easing}`;
  e.style.width = e.style.height = size;
  // Tempo real com setTimeout (o transitionend não chega com o separador escondido).
  return new Promise((r) => setTimeout(r, seconds * 1000));
}

export const iris = {
  /** Fecha a íris. Se já estiver fechada (ou a fechar), resolve com ela. */
  close(): Promise<void> {
    if (closing) return closing;
    if (!el) {
      el = document.createElement('div');
      el.className = 'iris';
      el.style.width = el.style.height = FULL;
      document.getElementById('ui')!.appendChild(el);
      void el.offsetWidth; // aplica o tamanho inicial antes de animar
    }
    closing = grow(el, '0px', CLOSE_S, 'cubic-bezier(0.55, 0, 0.8, 0.4)');
    return closing;
  },

  /** Prepara o palco atual na placa gráfica e abre a íris (resolve quando acabar de abrir). */
  async open(engine: Engine): Promise<void> {
    if (!closing) return;
    await closing;
    if (engine.current) await engine.warmUp(engine.current);
    closing = null;
    const e = el!;
    await grow(e, FULL, OPEN_S, 'cubic-bezier(0.2, 0.6, 0.35, 1)');
    // Se entretanto voltou a fechar, o elemento continua.
    if (!closing && el === e) {
      e.remove();
      el = null;
    }
  },
};

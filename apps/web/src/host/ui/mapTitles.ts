/**
 * Título de abertura de cada mapa: letra, cores e desenho próprios, em SVG
 * (o preenchimento das letras é um desenho: mar, lava, riscas…). O nome vem do tabuleiro.
 */
import '@fontsource/ribeye/latin-400.css';
import '@fontsource/tilt-neon/latin-400.css';
import '@fontsource/rye/latin-400.css';
import '@fontsource/creepster/latin-400.css';
import '@fontsource/sancreek/latin-400.css';
import type { Board } from '@festa/game';

interface TitleStyle {
  font: string;
  size: number;
  /** Desenho que enche as letras (coordenadas do viewBox; as letras vão de ~y 210 a 330). */
  fill: string;
  /** Cores à vez, letra a letra, em vez do `fill`. */
  letters?: string[];
  /** Contorno de dentro e contorno/sombra de fora. */
  rim: string;
  ink: string;
  /** Desenho por trás das letras. */
  back: string;
  /** Luz à volta das letras (néon, lava). */
  glow?: string;
}

const W = 1400;
const H = 430;
const BASE = 330;

const each = <T>(list: T[], draw: (v: T, i: number) => string) => list.map(draw).join('');
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/** Onda a toda a largura, cheia para baixo. */
const wave = (y: number, color: string) => `<path fill="${color}" d="M0 ${y}${'q25 -22 50 0t50 0'.repeat(W / 100)}V${H}H0Z"/>`;

const palm = (x: number, flip: number) => `
  <g transform="translate(${x} 330) scale(${flip} 1)" stroke="#0a2a3a" stroke-width="7" stroke-linejoin="round">
    <path fill="#b9783f" d="M-22 0Q-18 -130 34 -232L58 -222Q20 -120 26 0Z"/>
    <g fill="#38b24a">
      <path d="M46 -228Q-20 -300 -92 -232Q-20 -252 46 -228Z"/>
      <path d="M46 -228Q0 -200 -46 -140Q-40 -220 46 -228Z"/>
      <path d="M46 -228Q110 -305 178 -240Q110 -256 46 -228Z"/>
      <path d="M46 -228Q110 -210 130 -140Q70 -170 46 -228Z"/>
      <path d="M46 -228Q20 -300 60 -326Q84 -280 46 -228Z"/>
    </g>
    <g fill="#7a4a24"><circle cx="34" cy="-214" r="14"/><circle cx="60" cy="-210" r="14"/></g>
  </g>`;

const bat = (x: number, y: number, s: number) =>
  `<path transform="translate(${x} ${y}) scale(${s})" fill="#1a0f33" stroke="#b98cff" stroke-width="3" d="M0 -8L8 -20L12 -6Q40 -34 74 -14Q56 -10 54 8Q38 -4 26 12Q14 4 0 24Q-14 4 -26 12Q-38 -4 -54 8Q-56 -10 -74 -14Q-40 -34 -12 -6L-8 -20Z"/>`;

const pickaxe = (x: number, flip: number) => `
  <g transform="translate(${x} 235) scale(${flip} 1) rotate(28)" stroke="#1c0d0a" stroke-width="7" stroke-linejoin="round">
    <rect x="-9" y="-110" width="18" height="230" rx="6" fill="#a9683a"/>
    <path fill="#aeb6c2" d="M-92 -72Q0 -150 92 -72Q0 -108 -92 -72Z"/>
  </g>`;

const STYLES: Record<Board['theme'], TitleStyle> = {
  // Areia ao sol em cima, mar com espuma em baixo; palmeiras dos lados.
  island: {
    font: 'Ribeye',
    size: 150,
    fill: `<rect width="${W}" height="${H}" fill="#ffe27a"/><rect y="235" width="${W}" height="${H}" fill="#ffc94d"/>${wave(278, '#ffffff')}${wave(287, '#2cc5e8')}${wave(312, '#1590d0')}`,
    rim: '#0a4a6e',
    ink: '#0a2a3a',
    back: `<circle cx="700" cy="215" r="150" fill="#ffd23f" stroke="#ff9f2e" stroke-width="12"/>${palm(110, 1)}${palm(1290, -1)}`,
  },
  // Tubos de néon à frente dos prédios à noite.
  city: {
    font: 'Tilt Neon',
    size: 190,
    fill: `<linearGradient id="mt-n" x1="0" x2="1"><stop offset=".3" stop-color="#ff8fe6"/><stop offset=".7" stop-color="#7df3ff"/></linearGradient><rect width="${W}" height="${H}" fill="url(#mt-n)"/>`,
    rim: '#2a1466',
    ink: '#0b0826',
    glow: '#ff3bd4',
    back: each([150, 220, 120, 260, 180, 290, 210, 300, 170, 250, 130, 200], (h, i) => {
      const x = 100 + i * 100;
      const windows = each(range(Math.floor(h / 34) * 3), (k) => ((k * 7 + i * 5) % 4 < 2 ? `<rect x="${x + 16 + (k % 3) * 26}" y="${370 - h + 16 + Math.floor(k / 3) * 34}" width="15" height="18" fill="${(k + i) % 3 ? '#ffd76a' : '#5fe6ff'}"/>` : ''));
      return `<rect x="${x}" y="${370 - h}" width="102" height="${h}" fill="${i % 2 ? '#1c1650' : '#281d6b'}" stroke="#0b0826" stroke-width="5"/>${windows}`;
    }),
  },
  // Letreiro de mina do faroeste, com rocha em cima e lava a subir; vulcão e picaretas.
  volcano: {
    font: 'Rye',
    size: 138,
    fill: `<linearGradient id="mt-v" x1="0" x2="0" y1="0" y2="1"><stop offset=".48" stop-color="#fff0a0"/><stop offset=".6" stop-color="#ffb02e"/><stop offset=".76" stop-color="#ff4a1c"/></linearGradient><rect width="${W}" height="${H}" fill="url(#mt-v)"/>`,
    rim: '#5a2417',
    ink: '#1c0d0a',
    glow: '#ff5a1f',
    back: `
      <g stroke="#1c0d0a" stroke-width="8" stroke-linejoin="round">
        <path fill="#6b3a30" d="M330 370L590 90L640 104L700 88L760 104L810 90L1070 370Z"/>
        <path fill="#ff5a1f" d="M590 90L640 104L700 88L760 104L810 90L846 130L820 200L790 150L750 230L712 150L668 250L640 150L600 190L556 128Z"/>
        <path fill="#ffb02e" d="M660 88Q640 40 676 14Q684 44 700 4Q730 34 722 56Q744 44 744 88Q700 104 660 88Z"/>
      </g>${pickaxe(160, -1)}${pickaxe(1240, 1)}`,
  },
  // Letras a escorrer, com luz de fantasma; lua, torres e morcegos.
  castle: {
    font: 'Creepster',
    size: 164,
    fill: `<linearGradient id="mt-c" x1="0" x2="0" y1="0" y2="1"><stop offset=".45" stop-color="#eaffd0"/><stop offset=".62" stop-color="#8df06a"/><stop offset=".78" stop-color="#2f9e6b"/></linearGradient><rect width="${W}" height="${H}" fill="url(#mt-c)"/>`,
    rim: '#3b1f73',
    ink: '#140a2b',
    glow: '#9b5cff',
    back: `
      <circle cx="700" cy="170" r="155" fill="#fff3c4" stroke="#e8cf86" stroke-width="8"/>
      <g fill="#33225f" stroke="#140a2b" stroke-width="7" stroke-linejoin="round">
        ${each([[480, 150], [860, 150], [650, 90]], ([x, y]) => `<path d="M${x} 370V${y}H${x! + 90}V370Z"/><path fill="#6b3fb5" d="M${x! - 14} ${y}L${x! + 45} ${y! - 82}L${x! + 104} ${y}Z"/><path fill="#ffd23f" d="M${x! + 32} ${y! + 52}V${y! + 30}a13 13 0 0 1 26 0V${y! + 52}Z"/>`)}
      </g>${bat(210, 110, 1.2)}${bat(1190, 90, 1.3)}${bat(370, 60, 0.8)}${bat(1040, 40, 0.7)}`,
  },
  // Letra de cartaz de circo, cada uma da sua cor; roda gigante e luzes.
  park: {
    font: 'Sancreek',
    size: 144,
    fill: '',
    letters: ['#ff5f7e', '#ffd23f', '#4fd8ff', '#6fe07a'],
    rim: '#4a1450',
    ink: '#4a1450',
    back: `
      <g fill="none" stroke="#4a1450" stroke-width="20"><circle cx="700" cy="190" r="150"/></g>
      <g fill="none" stroke="#ffffff" stroke-width="8"><circle cx="700" cy="190" r="150"/>${each(range(6), (i) => `<path transform="rotate(${i * 30} 700 190)" d="M550 190H850"/>`)}</g>
      ${each(range(12), (i) => {
        const a = (i * Math.PI) / 6;
        return `<circle cx="${700 + Math.cos(a) * 150}" cy="${190 + Math.sin(a) * 150}" r="22" fill="${['#ff5fa2', '#3fd0ff', '#ffd23f', '#4cd964'][i % 4]}" stroke="#4a1450" stroke-width="6"/>`;
      })}
      <path fill="none" stroke="#4a1450" stroke-width="7" d="M40 90Q290 210 540 90M860 90Q1110 210 1360 90"/>
      ${each([40, 860], (x0) => each(range(7), (i) => {
        const t = (i + 0.5) / 7;
        return `<circle cx="${x0 + t * 500}" cy="${96 + 240 * t * (1 - t)}" r="16" fill="${['#ffd23f', '#ff5fa2', '#3fd0ff'][i % 3]}" stroke="#4a1450" stroke-width="5"/>`;
      }))}`,
  },
};

/** Carrega a letra do mapa: sem isto o título aparecia um instante com outra. */
export const loadMapTitle = (board: Board): Promise<unknown> => document.fonts.load(`100px '${STYLES[board.theme].font}'`, board.name).catch(() => {});

export function mapTitleSvg(board: Board): string {
  const s = STYLES[board.theme];
  const text = (attrs: string, dy = 0, body = board.name) => `<text x="${W / 2}" y="${BASE + dy}" ${attrs}>${body}</text>`;
  return `<svg class="map-title" viewBox="0 0 ${W} ${H}" role="img" aria-label="${board.name}">
    <defs>
      <pattern id="mt-fill" patternUnits="userSpaceOnUse" width="${W}" height="${H}">${s.fill}</pattern>
      <filter id="mt-glow" x="-10%" y="-30%" width="120%" height="160%"><feGaussianBlur stdDeviation="14"/></filter>
    </defs>
    ${s.back}
    <g font-family="'${s.font}', 'Fredoka Variable', sans-serif" font-size="${s.size}" text-anchor="middle" stroke-linejoin="round">
      ${s.glow ? text(`fill="${s.glow}" stroke="${s.glow}" stroke-width="44" filter="url(#mt-glow)"`) : ''}
      ${text(`fill="${s.ink}" stroke="${s.ink}" stroke-width="30"`, 9)}
      ${text(`fill="${s.rim}" stroke="${s.rim}" stroke-width="14"`)}
      ${text('fill="url(#mt-fill)"', 0, s.letters && each([...board.name], (c, i) => `<tspan fill="${s.letters![i % s.letters!.length]}">${c}</tspan>`))}
    </g>
  </svg>`;
}

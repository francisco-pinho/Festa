/** Créditos do jogo (música, jingles e modelos 3D), mostrados no menu principal. */

/** Músicas do MintoDog (opengameart.org), licença CC0: o crédito não é obrigatório, mas fica. */
export const MUSIC_CREDITS: { title: string; where: string }[] = [
  { title: 'Cozy Puzzle Title', where: 'ecrã inicial' },
  { title: 'Joyful Jungle', where: 'Ilha' },
  { title: 'Heat Adventure', where: 'Vulcão' },
  { title: 'Magic Puzzle Title', where: 'Castelo' },
  { title: 'Amusement park Stage', where: 'Parque de Diversões' },
  { title: 'Cool City', where: 'Cidade Neon' },
  { title: 'Joyfully', where: 'minijogos' },
  { title: 'Sky Blue Street', where: 'minijogos' },
  { title: 'Sunny City', where: 'minijogos' },
  { title: 'Mountain Stage', where: 'minijogos' },
  { title: 'Plains Stage', where: 'minijogos' },
  { title: 'Fever Stadium', where: 'desportos' },
  { title: 'Bravery Cheer', where: 'fim da festa' },
];

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Créditos em texto simples, para o ecrã da TV da sala («# » marca um título). */
export function creditsLines(): string[] {
  return [
    '# Música',
    MUSIC_CREDITS.map((m) => `«${m.title}» (${m.where})`).join(' · '),
    'MintoDog (opengameart.org/users/mintodog) · CC0 1.0 (domínio público)',
    '# Jingles',
    '«Music Jingles» — Kenney (kenney.nl), CC0',
    '# Modelos 3D',
    'KayKit (Adventurers, Skeletons, Character Animations, Forest Nature, Dungeon, Medieval Hexagon, Platformer, City Builder, Furniture, Restaurant, Halloween, Holiday, Mixed Bag 1 e 2, Board Game, Fantasy Weapons, RPG Tools, Resource, Block, Prototype e Space Base Bits) — Kay Lousberg (kaylousberg.com), CC0',
    'Palmeiras, navios, cais e canhão: Pirate Kit — Kenney (kenney.nl), CC0',
    '«CRT TV» — Timothy Ahene (sketchfab.com/timothyahene) — Sketchfab Free Standard',
  ];
}

/** HTML do painel de créditos. */
export function creditsHtml(): string {
  return `
    <h1>Créditos</h1>
    <div class="credits">
      <h2>Música</h2>
      <p>${MUSIC_CREDITS.map((m) => `«${esc(m.title)}» <small>(${esc(m.where)})</small>`).join(' · ')}</p>
      <p>MintoDog (opengameart.org/users/mintodog)<br>CC0 1.0 (domínio público)</p>
      <h2>Jingles</h2>
      <p>«Music Jingles» — Kenney (kenney.nl), CC0</p>
      <h2>Modelos 3D</h2>
      <p>KayKit (Adventurers, Skeletons, Character Animations, Forest Nature, Dungeon, Medieval Hexagon, Platformer, City Builder, Furniture, Restaurant, Halloween, Holiday, Mixed Bag 1 e 2, Board Game, Fantasy Weapons, RPG Tools, Resource, Block, Prototype e Space Base Bits) — Kay Lousberg (kaylousberg.com), CC0</p>
      <p>Palmeiras, navios, cais e canhão: Pirate Kit — Kenney (kenney.nl), CC0</p>
      <p>«CRT TV» — Timothy Ahene (sketchfab.com/timothyahene) — Sketchfab Free Standard</p>
    </div>`;
}

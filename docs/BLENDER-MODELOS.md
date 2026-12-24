# Modelos no Blender

Os objetos têm o estilo dos packs KayKit (o das personagens): onde um pack tem a peça, o script usa-a
(`kaykit()`); o resto é modelado com a mesma paleta de degradés.

Todos os objetos do jogo que não vêm de um pack (KayKit, Kenney, a TV do Sketchfab, ver
[ASSETS.md](ASSETS.md)) são modelados no **Blender** com scripts Python, em `blender/modelos/`.
Cada script é um grupo (um minijogo, um desporto, um tema de tabuleiro…) e gera dois ficheiros:

- `blender/modelos/<grupo>.blend`: para abrir e ver/mexer no Blender (os modelos lado a lado);
- `apps/web/public/models/festa/<grupo>.glb`: o que o jogo carrega.

O script é a fonte: mudar o `.blend` à mão perde-se na próxima vez que o script correr.

## Gerar um grupo

```
"C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --factory-startup --python blender/modelos/<grupo>.py
```

Para ver um modelo sem abrir o Blender (imagem PNG):

```
"C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b blender/modelos/<grupo>.blend --python blender/modelos/previa.py -- saida.png <modelo>
```

## Regras do kit (`blender/modelos/kit.py`)

- **Coordenadas do jogo** (three.js): x para a direita, y para cima, z para a câmara; ângulos em
  radianos, rotações pela ordem do three (`rot=(x, y, z)`). O kit converte para o Blender.
- **Primitivas**: `box`, `cyl`, `cone`, `sphere`, `ico`, `torus`, `lathe`, `capsule`, `prism`,
  `plane`, `disc`, `ring`, `tube`, `text3d`; `deform` e `noise` deformam a malha.
- **Materiais**: cada material leva a receita do material do jogo e o jogo cria o mesmo que usava
  antes (o aspeto cartoon fica igual): `toon(cor, e=brilho, ei=intensidade)`, `surf(tipo, cor)`
  (texturas de `three/surfaces.ts`: madeira, pedra, tijolo…), `basic`, `std`.
- **Peças dos packs**: `kaykit('kaykit-city/bench', at, rot, scale)` traz um modelo de
  `apps/web/public/models/` com a textura dele. `fit=(largura, altura, fundo)` estica-o para essas
  medidas (`None` segue as outras) e põe a origem no centro da base; `pick(x, y, z, u, v)` diz, face a
  face, outro material (`team('a')`, um `toon` com brilho…), `None` para deixar ou `False` para tirar;
  `skip` deixa nós de fora; `mat` troca o material todo (`keep_uv=True` guarda as UV do pack).
  `beam(chave, p0, p1, largura, altura)` estica uma tábua ou um tronco entre dois pontos; `move` muda uma
  peça já posta.
- **Paleta** (`paleta.py`, `paleta.json`, `festa/paleta.png`): as cores lisas (`toon`, e `surf` de madeira,
  metal, tinta, borracha, pedra, barro e tecido) saem de uma só imagem com degradés verticais, como nas
  personagens; uma cor próxima de uma da KayKit usa a da KayKit. `surf(..., tex=True)` fica com a textura
  (superfícies muito grandes). O `paleta.json` é de todos os grupos: gerar **um de cada vez**.
- **Slots** (`team('a')`, `team('b')`, `team('p1')`…): o jogo troca esse material pelo que passar em
  `model(grupo, nome, { a: material })` (cor da equipa, do jogador, um material que pisca…).
- **Peças**: `m.add(...)` junta as peças paradas numa só malha (menos chamadas de desenho);
  `m.part('nome', ..., pivot=(x, y, z))` deixa uma peça solta, com a origem no pivô, para o jogo
  a mexer (`obj.getObjectByName('nome')`).
- **Origem**: cada modelo fica na origem; a docstring do script diz onde fica a origem de cada um
  (no chão, ao centro, na ponta…) e que medidas o jogo estica.

## No jogo (`apps/web/src/host/three/props.ts`)

- `kit('<grupo>')` é a chave do `.glb`; tem de estar na lista do sítio onde se usa, para carregar
  antes: `ROOM_PROPS` (sala e arranque: dado, acessórios, narrador, pódios), `BOARD_COMMON`
  (tabuleiros), `props` de cada minijogo e `THEME_PROPS` dos desportos.
- `model('<grupo>', '<modelo>', slots)` devolve uma cópia. A geometria e os materiais são
  partilhados entre cópias (só os slots e os materiais marcados como únicos são próprios), por isso
  `disposeObject` não os apaga.

## Grupos

| Grupo | Onde se usa | O que tem |
|---|---|---|
| `acessorios` | `three/accessories.ts` | acessórios das personagens na cabeça, um modelo por tipo (o nome é o `accessory` da personagem); slots a, b, c |
| `apanha` | `minigames/Tag.ts` | parede (26 m em x), pilar (raio 1; o jogo escala x/z pelo raio) e barra giratória (origem no eixo do pilar do meio) |
| `arco` | `minigames/Marksman.ts` | seta, poste do alvo, pistas, fardo de palha e mastro |
| `azulejos` | `minigames/FallingTiles.ts` | azulejo hexagonal e racha |
| `baloes` | `minigames/Balloon.ts` | balão, nó, bomba de ar e medidor |
| `bandeira` | `minigames/FlagRace.ts` | pista, barreira e bandeira da meta |
| `basebol` | `sports/baseball/BaseballStage.ts` | bastão (origem no fundo do cabo), bola (com costuras), boné (slot a = cor da equipa), campo (no lugar: monte, bases, linhas, caixas, postes,… |
| `batata` | `minigames/HotPotato.ts` | bomba com rastilho aceso |
| `bolos` | `minigames/CakeFactory.ts` | forno, embaladora, passadeira, rolos, bicos, bolo e coberturas |
| `bombas` | `minigames/Bomber.ts` | torre do bombardeiro e mira |
| `bowling` | `sports/bowling/BowlingStage.ts` | pino, bola (slot a, com os furos), varredor, pista (origem no x da pista; madeira = slot a, faixa da capota = slot b), retorno de bolas (origem no… |
| `boxe` | `sports/boxing/BoxingStage.ts` | luva (slot a = cor do lutador, o jogo fá-la brilhar), ringue (no lugar: base, saia, escadas, postes, almofadas e cordas; as cordas da frente são… |
| `canoa` | `minigames/Canoe.ts` | canoa_1..canoa_8 (casco aberto para 1 a 8 remadores; fora na cor da equipa = slot a, dentro madeira, bancos onde se sentam) e remo (pá = slot a) |
| `carapaca` | `minigames/ShellSoccer.ts` | campo (linhas, muros, balizas) e carapaça |
| `carrinhos` | `minigames/BumperCars.ts` | carrinho com balões e a barreira da pista |
| `choque` | `minigames/ShockDodge.ts` | cerca elétrica, torre do meio e faísca |
| `comum` | vários minijogos | anel da equipa, bandeirinha |
| `corda` | `minigames/JumpRope.ts` | poste onde a corda está presa |
| `cores` | `minigames/ColorFloor.ts` | azulejo, pedaço, cais, barra do tempo, barco a motor e ilhota |
| `coroa` | `minigames/CrownCapture.ts` | coroa, pedestal e aro dourado da arena |
| `dado` | `three/Dice.ts` | dado de 6 faces de lado 1 (o tamanho vem da escala), com botões e números em relevo; slot a: um só material, as UV escolhem a cor (`COLORS` em `Dice.ts`) |
| `diferencas` | `minigames/Differences.ts` | 18 brinquedos, cada um com um gémeo quase igual (`<nome>_b`), estante, travessa, molduras e círculo |
| `duelo` | `minigames/QuickDraw.ts` | banana esborrachada, pistola de bandeira, estrado e mastro |
| `escalada` | `minigames/Climb.ts` | parede (1 m de largura, o jogo estica), presas de uma pista, risca entre pistas, beiral, bandeira do topo, pedra que cai e aviso |
| `esteiras` | `minigames/ConveyorBombs.ts` | passadeira, risca, calha e faísca |
| `extras` | `stages/boardExtras.ts` | pormenores dos tabuleiros: pássaro (asas `asa_e`/`asa_d`), chamas, nenúfares, chapéu de sol, farol, caranguejo, tocha tiki, pedras de lava, basalto, fumarola, tábua, fonte, torre de queda, barco pirata (`baloico`), terraços, vaso, pilar e carruagens do monorail |
| `fantasmas` | `minigames/GhostHall.ts` | fantasma, parede, portal e porta |
| `forca` | `minigames/RightForce.ts` | bola do jogador (rola; riscas para se ver a rodar) |
| `fotos` | `minigames/PhotoShoot.ts` | pássaros amarelo e azul e borboleta |
| `frutas` | `minigames/FruitFocus.ts` | maçã, banana, laranja, uvas e caixa da fruta |
| `galinha` | `minigames/ChickenChase.ts` | galinha (patas «leg» mexem) e a cerca redonda |
| `gelo` | `minigames/IceRace.ts` | parede da pista, ilha de neve e meta (tudo no lugar) |
| `golfe` | `sports/golf/GolfStage.ts` | taco (origem no ombro; desce até à cabeça a y = -1.33), saco do caddie, saída (caixa da saída e marcadores; origem no centro do topo do relvado) e… |
| `hamburgueres` | `minigames/BurgerStack.ts` | ingredientes, mesa e prato com o pão de baixo |
| `labirinto` | `minigames/TwinMaze.ts` | chão do labirinto, muro (um troço; tijolo na cor da equipa = slot a), estrela da saída e bola (slot a, com uma risca para se ver a rolar) |
| `lenha` | `minigames/TimberChop.ts` | árvore de desenho animado com o pé na origem e o corte (peça 'corte', o jogo põe-na do lado do lenhador e estica-a a cada machadada) |
| `luzes` | `minigames/LightSpeed.ts` | painel das lâmpadas e lâmpada |
| `maestro` | `minigames/Maestro.ts` | estrado do maestro |
| `menu` | `minigames/MemoryMenu.ts` | fatia de pizza, gelado, donut e bandeja |
| `moedas` | `minigames/CoinShower.ts` | a grande (roxa, «3») da Chuva de Moedas (minigames/CoinShower.ts), a normal (dourada, estrela), a faísca do rastilho e o aro de pedra da ilha |
| `morteiro` | `minigames/MortarMayhem.ts` | base de pedra, ladrilho e obus |
| `narrador` | `audio/NarratorPortrait.ts` | microfone de mão (origem onde a mão o agarra) |
| `neve` | `minigames/Snowballs.ts` | bolas (grande e pequena, com contorno), margens de neve e montanhas do fundo (no lugar) |
| `notas` | `minigames/CatchyTunes.ts` | colcheias (boa, grande, má) e o teclado à volta do palco |
| `olhar` | `minigames/LookAway.ts` | seta com contorno e estrado do solitário |
| `ovelhas` | `minigames/CountSheep.ts` | ovelha branca e preta (pernas «perna» mexem) |
| `paredao` | `minigames/WallHole.ts` | chão de azulejo com o xadrez (no lugar, numa só peça) |
| `pesar` | `minigames/WeighBags.ts` | balança (origem no chão, no centro do prato) e saco (1 de largura e de alto, origem no fundo; o jogo estica-o à medida que enche) |
| `pesca` | `minigames/Fishing.ts` | pontão (troço de 2 m, o jogo repete-o), estaca, cana de pesca e boia |
| `picos` | `minigames/SpookySpikes.ts` | espigão, calha (1 m em x, o jogo estica), barra de fantasmas (1 m em x) e poste |
| `pinball` | `minigames/Pinball.ts` | mesa, bumpers, raquete, tampa e bola |
| `pingos` | `minigames/BigDripper.ts` | balde, cano com bicas, suporte e gota |
| `pizzas` | `minigames/PizzaRush.ts` | fatias (uma variante por tamanho de pizza), rodela de chouriço e chama das picantes |
| `ponte` | `minigames/BridgeWork.ts` | tábuas, margem, postes e bandeira da meta |
| `puxa` | `minigames/TugOfWar.ts` | orla do buraco (lama, borda levantada, torrões) e as linhas das equipas, no lugar |
| `puzzle` | `minigames/Jigsaw.ts` | cavalete do quadro e moldura do cursor |
| `relogio` | `minigames/ClockHop.ts` | mostrador com números e o ponteiro |
| `resultados` | `stages/ResultsStage.ts` | o do ecrã de resultados (stages/ResultsStage.ts), um degrau por lugar (degrau_1..4, de 1.7 x 1.7), e o do fim da festa (stages/ShowcaseStage.ts,… |
| `sala` | `stages/livingRoom.ts` | a lareira de tijolo (com as chamas chama_0..6, que o jogo faz tremer; origem de cada uma na base), o quadro do QR (o QR é posto pelo jogo à… |
| `sombras` | `minigames/Shadows.ts` | ecrã com moldura e pernas, e placa das opções |
| `sumo` | `minigames/Sumo.ts` | ringue de raio 1 (o jogo escala x/z pelo raio) |
| `tabuleiro` | `stages/boardObjects.ts` | estante (com livros), passagem (vão escuro da passagem secreta), cancela (peça 'braco' que roda em z), cancela_portagem (peça 'braco'), portagem, banco, placar (peça `pernas`; o jogo pinta o texto no painel)… |
| `temas` | `stages/boardThemes.ts` | objetos dos cenários dos tabuleiros: lojas, barreiras, gruta, mina, cristais, lustre, braseiros, roldanas, roda gigante, carrossel, balões, semáforos, metro e monumento |
| `tenis` | `sports/tennis/TennisStage.ts` | raquete (aro = slot a, cor da equipa), bola (com a costura), campo (no lugar: piso, linhas, postes e fita da rede, placas, cadeira do árbitro e… |
| `treno` | `minigames/Bobsled.ts` | trenó para 1 a 9 tripulantes e a faixa da meta |
| `viagens` | `stages/rideVehicles.ts` | cabine do teleférico/elevador (peças 'porta', 'lanterna', 'garra' e 'corda'), vagoneta da mina (peças 'caixa' e 'roda_0..3') e carrinho da… |
| `volei` | `minigames/BeachVolley.ts` | bola, poste, rede (comprimento 1, o jogo estica) e toalha |

## O que fica feito em código (e porquê)

Não passa para o Blender o que depende de dados do jogo ou é desenhado em tempo real:

- **Tamanhos que vêm dos dados**: chão e relevo dos mapas (ilha, montanhas, planaltos, paredes e
  lajes do castelo, prédios da cidade com janelas desenhadas, skyline, vedação), bacias da fonte e
  canteiros (raio do sítio), vigas, mastros, cabos, carris, travessas, cordas e postes de comprimento
  variável, riscas da estrada e passadeiras, molduras dos vitrais (largura e altura de cada janela).
- **Texturas desenhadas no momento**: marcadores, rede de ténis, lona do boxe, cartas da memória,
  sombras chinesas, blocos do buraco na parede, ecrãs e painéis com texto, tampos das casas (com o
  símbolo e o relevo de cada tipo), paredes e soalho da sala.
- **Efeitos**: explosões, partículas, fogo de artifício, gotas, vapor, névoa, feixe do farol,
  cascata, anel de luz, brilho da estrela.
- **Muitas cópias numa só malha** (`InstancedMesh`): tábuas das pontes, flores, bordas dos caminhos,
  bases das casas, sebes, tufos de erva (com o vento no shader).
- **A TV plana de reserva** da sala: só aparece se a TV de tubo não carregar (o menu tem de passar
  nalgum lado).

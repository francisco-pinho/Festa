# Resumo: modelos no Blender e desempenho (24/12/2026)

Pedido: modelar no Blender todos os modelos que eram feitos em código, e depois tornar o jogo mais
leve para PCs fracos sem mudar nenhuma funcionalidade nem o aspeto. Respostas dadas no início:
«remodelar com mais detalhe» (o aspeto dos modelos pode mudar) e «tudo, incluindo cenário».
Abordagem combinada a meio: **packs primeiro** (KayKit/Kenney), **Blender para o resto** (o que é
só deste jogo: medidas próprias, peças que o código mexe, tamanhos que variam). Não se
descarregou nenhum pack novo.

## O que ficou feito

- **67 grupos de modelos no Blender, 323 modelos** (`blender/modelos/*.py` → `apps/web/public/models/festa/*.glb`):
  todos os minijogos, os 5 desportos, os objetos e cenários dos tabuleiros, veículos das viagens,
  dado, acessórios das personagens, narrador, pódios, montra e sala de estar.
  Como funciona e a lista completa: [BLENDER-MODELOS.md](BLENDER-MODELOS.md).
- Kit Python (`blender/modelos/kit.py`) e carregador no jogo (`model()` em `three/props.ts`):
  os materiais do jogo (toon, superfícies, cor da equipa) são recriados iguais aos de antes.
- Otimizações sem mudar o aspeto (secção abaixo).
- Commits: de `0557344` a `398ae92`, todos na `main`.

## Decisões tomadas sem perguntar

### O que passou para o Blender e o que ficou em código

- **Fica em código** o que depende dos dados do jogo ou é desenhado no momento: chão e relevo dos
  mapas, prédios da cidade (com janelas desenhadas e lógica que os procura), vigas, cabos, carris,
  cordas e postes de comprimento variável, riscas da estrada, molduras dos vitrais (cada janela tem
  o seu tamanho), bacia da fonte e canteiros (raio do sítio), placares e ecrãs com texto, rede de
  ténis, lona do boxe, cartas da memória, sombras chinesas, blocos do buraco na parede, tampos das
  casas (símbolo e relevo desenhados por tipo), paredes e soalho da sala, efeitos (explosões,
  partículas, fogo de artifício, vapor, névoa, cascatas, feixe do farol) e malhas instanciadas
  (tábuas das pontes, flores, bordas, sebes, tufos de erva com vento).
- **A TV plana de reserva da sala fica em código**: só aparece se a TV de tubo (Sketchfab) não
  carregar, e o menu dos jogos tem de passar nalgum lado.

### Alternativas feitas à mão que foram tiradas

- Os modelos dos packs que estão sempre carregados (sofá, mesa, cadeirões, pufes, catos da sala;
  casas da aldeia, rochas altas, candeeiros, archotes, estandartes, poço, baú, moeda…) tinham uma
  versão feita à mão para o caso de o pack falhar. Foram tiradas: se um pack falhar, a peça fica
  de fora e o jogo continua (antes já era assim para a maior parte do cenário).
- Exceção: as pedras da derrocada no tabuleiro usam a pedra do Blender quando o tema não tem
  pedras da KayKit (castelo, parque e cidade não as carregam).

### Pequenas mudanças de aspeto (permitidas por «remodelar com mais detalhe»)

- Modelos com mais pormenor em geral (molduras, pregos, aros, puxadores, lenha na lareira, velas e
  relógio na prateleira, janelas no farol, etc.).
- Pássaros dos tabuleiros: as asas batem as duas para cima e para baixo (antes uma subia e a outra
  descia, como uma gangorra).
- Fantasmas do «Picos Fantasma» em 3D em vez de emojis; bancadas do boxe em degraus; linhas de
  falta do basebol corrigidas.
- Lareira da sala com a boca do lume funda (tijolo à volta, fuligem por dentro, lenha), em vez de
  uma caixa escura à frente da parede; tijolo com a textura de tijolo das superfícies do jogo.
- Carruagens do monorail com janelas em relevo em vez de desenhadas numa textura.
- Armadilha de mandíbulas com as mandíbulas um pouco levantadas (aberta) e uma corrente.
- Lustre do castelo: cada chama continua a tremer sozinha (materiais próprios por chama); os
  cristais de cada grupo partilham um material.

### Estilo KayKit (pedido depois: «no mesmo estilo das personagens»)

- Peças dos packs em vez das nossas: dado, tabuleiro (lojas, pórtico, gruta, barco pirata…), sala, pódios,
  torre do bombardeiro, ingredientes e mesa do hambúrguer, bandeiras, bombas, almofadas das pistas, muros e
  pilares da apanhada, parede dos fantasmas, pontões, tábuas e troncos, bola de praia, sino do boxe, meta do trenó.
- O resto (brinquedos, animais, desportos…) ficou com a mesma forma e a paleta de degradés da KayKit.
- Trenó aberto em cima, com rebordo almofadado: a tripulação vê-se sentada lá dentro.
- Campo da carapaça: muros azuis do lado azul e vermelhos do lado vermelho.
- Carrinhos de choque: corrigidas as riscas pretas que atravessavam a pista nos lados.

## Desempenho (sem mudar o aspeto nem o funcionamento)

Já ganho com os modelos do Blender: as peças paradas de cada modelo são uma só malha (antes cada
peça era uma malha e uma chamada de desenho), e a geometria é partilhada entre cópias.

Além disso:

1. **Peças repetidas dos tabuleiros juntas numa malha por material** (muralhas, ameias e escadas
   do castelo, travessas e pilares dos carris, riscas da estrada, passadeiras): centenas de
   chamadas de desenho passam a poucas. Junta-se depois de a relva ser posta (a relva lança raios
   contra elas; com uma malha enorme a carga ficava mais lenta).
2. **Relva dos tabuleiros mais rápida a pôr**: cada raio só testa o que está no seu quadrado de
   4 m. Resultado igual ao de antes (verificado: as mesmas 5000 posições), ~4x mais rápido num teste.
3. **Explosões**: geometrias e materiais dos estilhaços partilhados por todas; o fumo usa dois
   materiais em vez de nove; sem cores novas a cada fotograma.
4. **Erupção do vulcão**: uma geometria de pedra para todas (antes uma nova por pedra).
5. **Menos lixo na memória**: `disposeObject` já não copia a lista de materiais por cada malha
   (trocas de palco mais rápidas); `toon()` não converte a cor de cada vez; oclusão do tabuleiro
   sem clonar caixas a cada verificação; arrumação do cenário sem procuras repetidas.

### Sugestões que mudam o aspeto (não feitas, ficam à tua escolha)

- A definição «Gráficos» começa em **alto** (oclusão ambiente, brilho e sombras 4096). Num PC
  fraco, **médio** ou **baixo** é muito mais leve. Podia começar em médio, ou o jogo escolher
  sozinho conforme a placa gráfica.
- Limitar a 60 imagens por segundo em monitores de 120/144 Hz.

## O que ver no jogo (não testei em jogo nem fiz build)

Typecheck limpo (só os 2 avisos antigos de variáveis por usar em `ScreenMenu.ts` e
`packages/game/src/board.ts`). Vale a pena ver:

- **Sala**: lareira (chamas a tremer, faúlhas, luz), quadro do QR (o QR lê-se bem com o telemóvel),
  móvel da TV debaixo da TV de tubo, lugares sentados no sofá, cadeirões e pufes.
- **Tabuleiros**: cada tema uma vez (ilha, vulcão, castelo, parque, cidade): pássaros a bater as
  asas, chapéus de sol, farol com o feixe a rodar, tochas tiki, caranguejos, poças e pedras de lava,
  colunas de basalto, ponte de tábuas, muralhas e escadas do castelo, torre de queda, barco pirata a
  baloiçar, fonte, terraços da cidade, monorail e comboio, setas nos cruzamentos, armadilha, derrocada.
- **Vulcão em erupção** (pedras a voar) e **explosões** nos minijogos com bombas.
- **Minijogos e desportos**: todos usam modelos novos; ver se nada aparece fora do sítio, com o
  tamanho errado ou na cor errada da equipa.
- **Montra e resultados**: pódios, ilha, palmeiras, dado, acessórios e narrador.

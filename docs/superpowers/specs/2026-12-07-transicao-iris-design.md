# Transição em íris entre cenas

## Porquê
Entrar e sair de um minijogo (e as outras trocas de palco) é um corte seco: num fotograma está o
tabuleiro, no seguinte o minijogo. Fica pobre e, às vezes, engasga no primeiro fotograma da cena nova.

## Objetivo
- Cada troca de palco passa por uma íris: um círculo fecha para o centro (azul-noite, `--bg`), troca-se
  a cena às escondidas, a placa gráfica prepara-a (`engine.warmUp`) e o círculo volta a abrir.
- Aplica-se a: tabuleiro → minijogo, entre rondas do mesmo minijogo, minijogo → resultados,
  resultados/minijogo → tabuleiro, tabuleiro ↔ «Quem começa?», cerimónia final e pódio.
- O que muda a cena (esconder personagens, libertar o palco antigo, mudar o HUD) acontece com a íris fechada.

## Não-objetivos
- Sem misturas em WebGL (crossfade): mexia no renderizador e no pós-processamento.
- Sem movimentos de câmara especiais à entrada/saída.
- Ecrã de carregamento inicial e desportos (Director) ficam como estão.

## Abordagens
1. Fade para azul-noite: sóbrio, pouco «festa».
2. **Íris (escolhida pelo utilizador)**: ar de jogo de festa, só CSS.
3. Varrimento diagonal com riscas: mais vistoso, cansa ao fim de muitas trocas.

## Como
- `ui/iris.ts`: um elemento em `#ui` com um círculo transparente e uma `box-shadow` enorme a tapar o resto;
  anima-se a largura/altura do círculo. `close()` (resolve logo se já estiver fechada) e
  `open(engine)` (prepara o palco atual com `warmUp` e abre; resolve no fim da animação).
- Por cima do HUD (os painéis e números ficam tapados), por baixo do narrador, menu de pausa e ecrã de carregamento.
- Tempos reais (CSS), ~0,4 s a fechar e ~0,45 s a abrir.

## Fica ao critério de quem faz
Curvas de animação exatas; ordem fina das chamadas em cada ponto de troca.

# Barra de turnos em baixo (tabuleiro)

**Porquê:** o placar no canto superior direito, ordenado pela classificação, não mostra quem joga a seguir nem
quando vem o minijogo. Referência: barra inferior do Mario Party Jamboree.

## Decidido (aprovado pelo utilizador)

- No tabuleiro, o placar passa a ser uma **barra em baixo**, na **ordem de jogo**, que **roda**: quem joga fica à
  esquerda (em destaque), depois os próximos, depois o **marcador do minijogo** no sítio onde acontece, e a seguir
  os que já jogaram nesta ronda.
- Na última ronda o marcador diz que depois do minijogo vem o **fim**.
- O **lugar (1.º, 2.º…)** é um selo em cada cartão; a ordem da barra já não é a classificação.
- Os cartões **deslizam** (FLIP) quando a fila avança ou a ordem muda depois do minijogo.
- **Minijogos e desportos** mantêm a lista à direita (pontuação ao vivo). Decisão minha, aceite.

## Restrições

- Até 10 jogadores (`MAX_PLAYERS`): os cartões encolhem com o número de jogadores para caberem numa linha.
- Sem emojis em texto novo: estrela e moeda desenhadas em CSS.
- Dica, aviso de desligado e narrador sobem para cima da barra enquanto ela está visível.

## Abordagem

`Hud.setScoreboard(entries, bar?)`: com `bar`, o mesmo contentor `.scoreboard` ganha a classe `bar` e mostra
cartões horizontais com o marcador do minijogo em `bar.minigameAt`. Sem `bar`, fica a lista de sempre (minijogos,
desportos). `PartyFlow` guarda quantos já jogaram na ronda (`turnIdx`) e monta a sequência.

## Para o construtor

Tamanhos exatos, cores e animação do cartão ativo.

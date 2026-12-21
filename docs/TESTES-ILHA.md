# Campanha de testes: Ilha do Coqueiro (2026-12-20)

## O que se correu

- **Regras sem gráficos:** 4000 festas simuladas, com 4, 6, 8 e 10 jogadores e com 5, 10, 15 e 20 rondas.
- **Festas reais com bots:** 26 festas no browser, no ecrã 16:9.
  - Com 4, 6, 8 e 10 jogadores: 3 festas de 5 rondas cada, mais 1 festa de 10 rondas.
  - Também uma de 15 rondas com 4 e outra com 6 jogadores, e uma de 20 rondas com 4 jogadores.
  - E 7 festas no painel, num ecrã mais estreito.
- **Minijogos:** 58 minijogos, em todos os modos, com 4, 6, 8 e 10 jogadores. Cada um correu 2 vezes, e cada duelo 3 vezes. São 293 corridas.

**Erros de código:** nenhum. Não houve exceções, avisos na consola, festas paradas nem moedas ou estrelas negativas. Todas as casas foram pisadas.

## Problemas, por ordem de impacto

### 1. Ecrã de resultados do minijogo (pódios)
Acontece em todos os minijogos com 6 ou mais jogadores:
- Os jogadores das pontas ficam fora do ecrã. Com 10 jogadores, ficam cortados dos dois lados.
- As etiquetas "+10 → 30" ficam umas por cima das outras.
- Os textos dos minijogos ficam por cima dos nomes. Exemplos: "estava aqui!" na memória, "Passaram 13 ovelhas" nas ovelhas, "Apanhou…".
- Há cenário à frente da câmara: uma árvore na corda e um arbusto nos morteiros. Na bobsled, os trenós ficam por cima dos pódios.

### 2. Placar do canto superior direito com 8 a 10 linhas
Tapa jogadores nestes minijogos:
- corda, neve, balão, escalada, fruta-certa, pesca
- cabo-equipas, com 4v4, 5v5, 1v7 e 1v9
- bobsled, com o trenó vermelho

### 3. Minijogos em que 8 a 10 jogadores não cabem
- **bombas-passadeira:** com 10 jogadores só se veem 6 passadeiras; com 8 também fica cortado.
- **pizza ffa:** com 6 e com 10 jogadores, as pontas ficam fora.
- **ovelhas:** com 10 jogadores, a fila fica cortada.
- **pesca:** com 8 e 10 jogadores, a fila fica cortada.
- **cabo-equipas:** com 5v5, as duas equipas ficam nos bordos.
- **hamburguer-alto e morteiros:** com 10 jogadores, a câmara fica muito longe e fica tudo minúsculo.
- **escolhe-porta:** com 8 e 10 jogadores, os nomes por cima das portas ficam encavalitados.

### 4. Duelos demais
O duelo acontece em qualquer casa ocupada, exceto na partida:
- Com 8 e 10 jogadores há 3 a 8 duelos por ronda. Uma festa de 5 rondas com 8 jogadores teve 20 minijogos.
- Os mesmos duelos repetem-se em rondas seguidas, por exemplo sombras-duelo, corta-arvore e pesa-sacos.

### 5. Câmara do tabuleiro
- A cabeça de outro jogador fica enorme à frente da câmara. Visto em várias festas.
- A copa de uma árvore ou uma folha tapa a câmara.
- Na montanha, a câmara fica colada às costas do jogador.

### 6. Barra de turnos com 10 jogadores
Sai do ecrã pelos dois lados.

### 7. Água ao sol
- **pesca:** o reflexo do sol é enorme e branco.
- **tabuleiro:** o mar fica muito branco em certos ângulos.

### 8. Fim da festa
- A fila das estrelas bónus fica cortada com 8 e 10 jogadores.
- No pódio final, os nomes ficam sobrepostos com 8 e 10 jogadores. Com 4 jogadores, o nome do 4.º flutua por cima do vencedor.
- Aparece "1 itens"; devia ser "1 item".

### 9. Outros
- **futebol:** os bots amontoam-se todos num canto, por isso o jogo fica parado.
- **fotografia com 8 jogadores:** as personagens de costas em primeiro plano são muito grandes.
- **ordem de jogo com 8 a 10 jogadores:** os dados no ar ficam cortados no topo do ecrã.
- **pontaria (duelo):** uma caixa fica em primeiro plano, no canto inferior esquerdo.

### 10. Equilíbrio (simulação de regras)
- Os bots compram quase só Dado Extra na Taberna do Navio. Foram 23 mil compras, contra 366 de Turbo.
- A Taberna do Navio é a loja mais visitada: 32 mil visitas, contra 5 mil e 4 mil nas outras duas.

## Sem problemas
Estes minijogos funcionaram bem com 4 a 10 jogadores:
- sumo, tag, martelao, batata, maestro, meteoros
- forca-certa, parede-buraco, gelo, plataformas
- pinball, volei, picos-fantasma, rei-coroa
- ementa-memoria, notas-caem, gotas-balde
- carros-choque, bolos-serie, labirinto-dois, puzzle, canoa, olha-lado, bombardeiro, sombras

Os duelos também funcionaram bem.

## Estado das correções (2026-12-20)

1. **Pódios de resultados:** corrigido.
   - A câmara recua conforme o número de jogadores.
   - Os nomes ficam em alturas alternadas.
   - Os letreiros e o cenário que ficavam à frente escondem-se enquanto o ecrã está aberto.
2. **Placar lateral:** corrigido. Com mais de 6 linhas fica mais estreito e compacto, sem estrelas.
3. **Minijogos onde 8 a 10 não cabiam:** corrigido.
   - bombas-passadeira, pizza, ovelhas, pesca e morteiros: a câmara recua até a fila caber.
   - cabo-equipas: a câmara centra-se e recua conforme as equipas.
   - hamburguer-alto: a câmara fica mais perto.
   - escolhe-porta: os nomes ficam em três alturas.
4. **Duelos:** corrigido. Há no máximo um duelo por ronda. Os minijogos repetidos saem da metade jogada há mais tempo.
5. **Câmara do tabuleiro:** corrigido.
   - Outras personagens perto da câmara, ou entre ela e quem joga, ficam transparentes.
   - O mesmo acontece com as copas encostadas à câmara.
6. **Barra de turnos:** corrigido. Com 10 jogadores cabe no ecrã.
7. **Água:** corrigido. O reflexo é menos branco: mais rugosidade e menos verniz.
8. **Fim da festa:** corrigido.
   - Com mais de 6 jogadores, a câmara das estrelas bónus recua.
   - No pódio final, os de trás ficam nos intervalos, com os nomes em alturas alternadas.
   - "1 item", "1 casa" e "1 duelo" já aparecem no singular.
9. **Outros:** corrigido.
   - futebol: só o bot mais perto da bola a persegue; os outros abrem pelo campo. A bola já não encalha nos cantos.
   - fotografia: com mais de 6 jogadores, a câmara recua e sobe.
   - ordem de jogo: a câmara recua com mais jogadores.
   - pontaria: a bandeira passou mais para a frente, e os arbustos já não nascem ao pé da câmara.
10. **Equilíbrio:**
    - Compras: corrigido. Os bots escolhem ao acaso, com mais peso no que é mais caro.
    - Visitas à Taberna do Navio: não mexido. Depende do desenho do mapa.

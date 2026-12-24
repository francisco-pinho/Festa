"""«Hambúrguer Gigante» (minigames/BurgerStack.ts): ingredientes, mesa e prato com o pão de baixo."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
R = 0.5
TABLE_Y = 1
# Espessuras do jogo (a pilha soma estas alturas): não mudar.
THICK = {'patty': 0.17, 'cheese': 0.06, 'lettuce': 0.07, 'tomato': 0.08, 'onion': 0.07}

# Ingredientes da KayKit (restaurante), esticados para as medidas do jogo. Origem em baixo.
h = THICK['patty']
m = Model('carne')
m.add(kaykit('kaykit-restaurant/food_ingredient_burger_cooked', fit=(R * 2.08, h, R * 2.08)))

# Queijo: fatia com os cantos a cair para baixo da espessura.
m = Model('queijo')
m.add(kaykit('kaykit-restaurant/food_ingredient_cheese_slice', fit=(R * 2.4, h * 2.4, R * 2.4), at=(0, -h * 1.3, 0)))

# Alface: folha ondulada maior que a carne.
m = Model('alface')
m.add(kaykit('kaykit-restaurant/food_ingredient_lettuce_slice', fit=(R * 2.4, h * 1.8, R * 2.4), at=(0, -h * 0.7, 0)))

# Tomate: rodela.
m = Model('tomate')
m.add(kaykit('kaykit-restaurant/food_ingredient_tomato_slice', fit=(R * 1.9, h, R * 1.9)))

# Cebola: anéis deitados.
m = Model('cebola')
m.add(kaykit('kaykit-restaurant/food_ingredient_onion_rings', fit=(R * 2, h * 1.4, R * 1.9), at=(0, -h * 0.2, 0)))

# Mesa (1.8 × 1 × 1.2), origem no chão.
m = Model('mesa')
m.add(kaykit('kaykit-dungeon/table_medium', fit=(1.8, TABLE_Y, 1.2)), receive=True)
# Molhos em cima da mesa, do lado do cozinheiro.
for x, c in ((-0.79, 'ketchup'), (0.79, 'mustard')):
    m.add(kaykit(f'kaykit-restaurant/{c}', at=(x, TABLE_Y, -0.48), scale=0.42))

# Prato com o pão de baixo (origem no tampo da mesa; topo do pão a 0.24).
m = Model('prato')
m.add(kaykit('kaykit-restaurant/plate', fit=(R * 3, 0.1, R * 3)))
m.add(kaykit('kaykit-restaurant/food_ingredient_bun_bottom', fit=(R * 2.1, 0.2, R * 2.1), at=(0, 0.04, 0)))

export('hamburgueres')

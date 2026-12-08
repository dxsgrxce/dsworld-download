export const PYTHON_URSINA_SOURCE = `"""
DSWorld (demo 0.32-1.26dc) — Открытый мир выживания на Python (Ursina Engine)
Требуется: pip install ursina
Запуск: python dsworld.py
"""

from ursina import *
from ursina.prefabs.first_person_controller import FirstPersonController
import random
import math

app = Ursina()

# Слои мира: 150 камень, 5 земля, 1 дерн, 1 коренная порода
WORLD_SIZE = 32
STONE_LAYERS = 150
DIRT_LAYERS = 5
TURF_LAYERS = 1

BLOCK_COLORS = {
    'turf': color.rgb(79, 143, 55),
    'dirt': color.rgb(111, 77, 50),
    'stone': color.rgb(122, 126, 133),
    'bedrock': color.rgb(30, 30, 36),
    'wood': color.rgb(94, 64, 38),
    'leaves': color.rgb(47, 108, 39),
    'coal_ore': color.rgb(45, 48, 54),
    'iron_ore': color.rgb(175, 130, 100),
    'sand': color.rgb(226, 203, 139),
    'water': color.rgba(59, 130, 246, 175),
    'scaffolding': color.rgb(199, 151, 80),
}

inventory = {
    'wood_log': 0,
    'planks': 0,
    'cobblestone': 0,
    'coal': 0,
    'iron_ore': 0,
    'sand': 0,
}

class Voxel(Button):
    def __init__(self, position=(0, 0, 0), block_type='turf'):
        super().__init__(
            parent=scene,
            position=position,
            model='cube',
            origin_y=0.5,
            texture='white_cube',
            color=BLOCK_COLORS.get(block_type, color.white),
            highlight_color=color.lime,
        )
        self.block_type = block_type

    def input(self, key):
        if self.hovered:
            if key == 'left mouse down':
                if self.block_type == 'bedrock':
                    return
                if self.block_type == 'coal_ore':
                    inventory['coal'] += random.randint(1, 3)
                elif self.block_type == 'wood':
                    inventory['wood_log'] += 1
                elif self.block_type == 'stone':
                    inventory['cobblestone'] += 1
                destroy(self)
            elif key == 'right mouse down':
                Voxel(position=self.position + mouse.normal, block_type='planks')

# Генерация поверхности, холмов, пруда с песком и деревьев
for x in range(WORLD_SIZE):
    for z in range(WORLD_SIZE):
        hill = max(0, int(math.sin(x * 0.25) * math.cos(z * 0.25) * 3))
        y_top = STONE_LAYERS + DIRT_LAYERS + hill
        dist_pond = math.hypot(x - 10, z - 10)
        if dist_pond < 4:
            Voxel(position=(x, y_top - 1, z), block_type='sand')
            Voxel(position=(x, y_top, z), block_type='water')
        elif dist_pond < 6.5:
            Voxel(position=(x, y_top, z), block_type='sand')
        else:
            Voxel(position=(x, y_top, z), block_type='turf')
            if random.random() < 0.04:
                for h in range(1, 5):
                    Voxel(position=(x, y_top + h, z), block_type='wood')
                for dx in (-1, 0, 1):
                    for dz in (-1, 0, 1):
                        Voxel(position=(x + dx, y_top + 5, z + dz), block_type='leaves')

player = FirstPersonController(position=(16, STONE_LAYERS + DIRT_LAYERS + 4, 16))
Sky()
app.run()
`;

export function downloadPythonScript() {
  const blob = new Blob([PYTHON_URSINA_SOURCE], {
    type: 'text/x-python;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'dsworld_ursina.py';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

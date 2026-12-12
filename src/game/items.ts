import {
  ArmorSlotType,
  BlockId,
  BuildingOption,
  BuildingTier,
  InventorySlot,
  ItemDef,
  ItemId,
  ItemModType,
  ItemRarity,
  ITEM_RARITY_META,
  MobType,
  ProspectorOffer,
  Recipe,
  RecipeIngredient,
} from './types';

export const ITEMS: Record<ItemId, ItemDef> = {
  [ItemId.Turf]: {
    id: ItemId.Turf,
    name: 'Дёрн',
    description: 'Верхний слой лесной почвы. Используется с землёй для получения глины.',
    stackSize: 64,
    placeBlock: BlockId.Turf,
    iconColor: '#4c8c38',
    iconAccent: '#6b4c32',
  },
  [ItemId.TaigaTurf]: {
    id: ItemId.TaigaTurf,
    name: 'Дёрн тайги',
    description: 'Северная хвойная почва. При установке сохраняет таёжный оттенок.',
    stackSize: 64,
    placeBlock: BlockId.TaigaTurf,
    iconColor: '#36694a',
    iconAccent: '#543c2c',
  },
  [ItemId.TundraTurf]: {
    id: ItemId.TundraTurf,
    name: 'Дёрн тундры',
    description: 'Замёрзшая тундровая почва.',
    stackSize: 64,
    placeBlock: BlockId.TundraTurf,
    iconColor: '#68887f',
    iconAccent: '#cbd5e1',
  },
  [ItemId.InfectedTurf]: {
    id: ItemId.InfectedTurf,
    name: 'Заражённый дёрн',
    description: 'Искажённый мицелием дёрн из заражённого леса.',
    stackSize: 64,
    placeBlock: BlockId.InfectedTurf,
    iconColor: '#581c87',
    iconAccent: '#a855f7',
  },
  [ItemId.SnowBlock]: {
    id: ItemId.SnowBlock,
    name: 'Снежный блок',
    description: 'Плотный блок северного снега.',
    stackSize: 64,
    placeBlock: BlockId.SnowBlock,
    iconColor: '#f1f5f9',
    iconAccent: '#bfdbfe',
  },
  [ItemId.SnowLayer]: {
    id: ItemId.SnowLayer,
    name: 'Слой снега',
    description: 'Тонкий неполный покров снега. Не мешает установке блоков и строительству.',
    stackSize: 64,
    placeBlock: BlockId.SnowLayer,
    iconColor: '#f8fafc',
    iconAccent: '#dbeafe',
  },
  [ItemId.Dirt]: {
    id: ItemId.Dirt,
    name: 'Земля',
    description: 'Плотная земля. Вместе с дёрном перерабатывается в глину.',
    stackSize: 64,
    placeBlock: BlockId.Dirt,
    iconColor: '#725036',
    iconAccent: '#543924',
  },
  [ItemId.Mud]: {
    id: ItemId.Mud,
    name: 'Грязь',
    description: 'Вязкая болотная грязь из Пустоши. Замедляет шаг на 30%.',
    stackSize: 64,
    placeBlock: BlockId.Mud,
    iconColor: '#3f2c1f',
    iconAccent: '#291d14',
  },
  [ItemId.TilledSoilDry]: {
    id: ItemId.TilledSoilDry,
    name: 'Вспаханная земля',
    description: 'Сухая грядка, вспаханная мотыгой.',
    stackSize: 64,
    placeBlock: BlockId.TilledSoilDry,
    iconColor: '#69452a',
    iconAccent: '#4b2f1b',
  },
  [ItemId.TilledSoilWet]: {
    id: ItemId.TilledSoilWet,
    name: 'Увлажнённая грядка',
    description: 'Влажная плодородная грядка для выращивания пшеницы.',
    stackSize: 64,
    placeBlock: BlockId.TilledSoilWet,
    iconColor: '#422a19',
    iconAccent: '#2b1a0e',
  },
  [ItemId.Stone]: {
    id: ItemId.Stone,
    name: 'Камень',
    description: 'Гладкая природная горная порода.',
    stackSize: 64,
    placeBlock: BlockId.Stone,
    iconColor: '#7d828a',
    iconAccent: '#5a5f66',
  },
  [ItemId.Bedrock]: {
    id: ItemId.Bedrock,
    name: 'Коренная порода',
    description: 'Неразрушимая глубинная порода на дне мира.',
    stackSize: 64,
    placeBlock: BlockId.Bedrock,
    iconColor: '#27272a',
    iconAccent: '#09090b',
  },
  [ItemId.MossyStone]: {
    id: ItemId.MossyStone,
    name: 'Замшелый камень',
    description: 'Влажный пещерный камень, поросший зелёным мхом.',
    stackSize: 64,
    placeBlock: BlockId.MossyStone,
    iconColor: '#64746b',
    iconAccent: '#3d7a47',
  },
  [ItemId.CaveMoss]: {
    id: ItemId.CaveMoss,
    name: 'Пещерный мох',
    description: 'Мягкий светящийся в полумраке мох из подземелий.',
    stackSize: 64,
    placeBlock: BlockId.CaveMoss,
    iconColor: '#2e7d47',
    iconAccent: '#6ee7b7',
  },
  [ItemId.Dripstone]: {
    id: ItemId.Dripstone,
    name: 'Натёчный камень',
    description: 'Острый минеральный капельник со сводов пещер.',
    stackSize: 64,
    placeBlock: BlockId.Dripstone,
    iconColor: '#7c6f64',
    iconAccent: '#574c43',
  },
  [ItemId.Boulder]: {
    id: ItemId.Boulder,
    name: 'Валун',
    description: 'Крупный прибрежный каменный валун.',
    stackSize: 64,
    placeBlock: BlockId.Boulder,
    iconColor: '#6e737b',
    iconAccent: '#484c52',
  },
  [ItemId.WoodLog]: {
    id: ItemId.WoodLog,
    name: 'Бревно',
    description: 'Добывается из стволов деревьев в любом биоме. При установке адаптируется под биом.',
    stackSize: 64,
    placeBlock: BlockId.WoodLog,
    fuelSeconds: 12,
    iconColor: '#6d4c2f',
    iconAccent: '#b88e5b',
  },
  [ItemId.InfectedWoodLog]: {
    id: ItemId.InfectedWoodLog,
    name: 'Заражённое бревно',
    description: 'Искривлённый ствол заражённого дерева.',
    stackSize: 64,
    placeBlock: BlockId.InfectedWoodLog,
    fuelSeconds: 12,
    iconColor: '#3b1d47',
    iconAccent: '#7e3b96',
  },
  [ItemId.SpruceLog]: {
    id: ItemId.SpruceLog,
    name: 'Бревно ели',
    description: 'Плотная хвойная древесина из тайги и тундры.',
    stackSize: 64,
    placeBlock: BlockId.SpruceLog,
    fuelSeconds: 12,
    iconColor: '#3d281a',
    iconAccent: '#b48a5a',
  },
  [ItemId.MossySpruceLog]: {
    id: ItemId.MossySpruceLog,
    name: 'Замшелое бревно ели',
    description: 'Старый еловый ствол, покрытый северным мхом.',
    stackSize: 64,
    placeBlock: BlockId.MossySpruceLog,
    fuelSeconds: 12,
    iconColor: '#3b3324',
    iconAccent: '#4d7c46',
  },
  [ItemId.PineLog]: {
    id: ItemId.PineLog,
    name: 'Бревно сосны',
    description: 'Высокоствольная смолистая древесина из тайги.',
    stackSize: 64,
    placeBlock: BlockId.PineLog,
    fuelSeconds: 12,
    iconColor: '#784824',
    iconAccent: '#d9a96c',
  },
  [ItemId.PalmLog]: {
    id: ItemId.PalmLog,
    name: 'Ствол пальмы',
    description: 'Кольчатый тропический ствол прибрежной пальмы.',
    stackSize: 64,
    placeBlock: BlockId.PalmLog,
    fuelSeconds: 12,
    iconColor: '#78563a',
    iconAccent: '#a8825d',
  },
  [ItemId.WastelandLog]: {
    id: ItemId.WastelandLog,
    name: 'Сухое дерево',
    description: 'Иссохший обугленный ствол из Пустоши.',
    stackSize: 64,
    placeBlock: BlockId.WastelandLog,
    fuelSeconds: 10,
    iconColor: '#45382e',
    iconAccent: '#2b221b',
  },
  [ItemId.Leaves]: {
    id: ItemId.Leaves,
    name: 'Листва',
    description: 'Листва дерева. В зависимости от биома при установке меняет облик.',
    stackSize: 64,
    placeBlock: BlockId.Leaves,
    iconColor: '#2e7027',
    iconAccent: '#66ba54',
  },
  [ItemId.InfectedLeaves]: {
    id: ItemId.InfectedLeaves,
    name: 'Заражённая листва',
    description: 'Тёмно-фиолетовая крона заражённого леса.',
    stackSize: 64,
    placeBlock: BlockId.InfectedLeaves,
    iconColor: '#4c1d6e',
    iconAccent: '#a855f7',
  },
  [ItemId.SpruceLeaves]: {
    id: ItemId.SpruceLeaves,
    name: 'Хвоя ели',
    description: 'Густые иголки северной ели.',
    stackSize: 64,
    placeBlock: BlockId.SpruceLeaves,
    iconColor: '#1a452e',
    iconAccent: '#529e74',
  },
  [ItemId.PineLeaves]: {
    id: ItemId.PineLeaves,
    name: 'Хвоя сосны',
    description: 'Пышные тёмно-зелёные ветви сосновой кроны.',
    stackSize: 64,
    placeBlock: BlockId.PineLeaves,
    iconColor: '#255a30',
    iconAccent: '#60b069',
  },
  [ItemId.PalmLeaves]: {
    id: ItemId.PalmLeaves,
    name: 'Листва пальмы',
    description: 'Ярко-зелёные широкие листья тропической пальмы.',
    stackSize: 64,
    placeBlock: BlockId.PalmLeaves,
    iconColor: '#4a9e33',
    iconAccent: '#84cc16',
  },
  [ItemId.Ice]: {
    id: ItemId.Ice,
    name: 'Лёд',
    description: 'Прочный голубой лёд. Образуется на поверхности воды при сильном морозе (< -10°C).',
    stackSize: 64,
    placeBlock: BlockId.Ice,
    iconColor: '#93c5fd',
    iconAccent: '#e0f2fe',
  },
  [ItemId.FragileIce]: {
    id: ItemId.FragileIce,
    name: 'Хрупкий лёд',
    description: 'Тонкий лёд (образуется при < 0°C). Трескается и проваливается через 5 сек нагрузки.',
    stackSize: 64,
    placeBlock: BlockId.FragileIce,
    iconColor: '#bae6fd',
    iconAccent: '#f8fafc',
  },
  [ItemId.Cactus]: {
    id: ItemId.Cactus,
    name: 'Кактус',
    description: 'Колючий пустынный кактус. Наносит 1 урона каждые 0.6с при прикосновении.',
    stackSize: 64,
    placeBlock: BlockId.Cactus,
    iconColor: '#2c7a3b',
    iconAccent: '#fef3c7',
  },
  [ItemId.Planks]: {
    id: ItemId.Planks,
    name: 'Доски',
    description: 'Обработанная древесина (1 бревно = 2 доски).',
    stackSize: 64,
    placeBlock: BlockId.Planks,
    fuelSeconds: 8,
    iconColor: '#c29258',
    iconAccent: '#996d3b',
  },
  [ItemId.Sticks]: {
    id: ItemId.Sticks,
    name: 'Палки',
    description: 'Получаются из досок (1 доска = 4 палки). Основа инструментов и факелов.',
    stackSize: 64,
    fuelSeconds: 3,
    iconColor: '#a67944',
    iconAccent: '#6b4723',
  },
  [ItemId.Thread]: {
    id: ItemId.Thread,
    name: 'Нить',
    description: 'Скручена из сухожилия (1 сухожилие = 4 нити). Для одежды и факелов.',
    stackSize: 64,
    iconColor: '#e7e5e4',
    iconAccent: '#a8a29e',
  },
  [ItemId.Cobblestone]: {
    id: ItemId.Cobblestone,
    name: 'Булыжник',
    description: 'Выпадает при добыче камня киркой.',
    stackSize: 64,
    placeBlock: BlockId.Cobblestone,
    iconColor: '#7a7e85',
    iconAccent: '#52565c',
  },
  [ItemId.Workbench]: {
    id: ItemId.Workbench,
    name: 'Рабочий стол',
    description: 'Открывает станочные рецепты (печь, каменные и железные орудия).',
    stackSize: 64,
    placeBlock: BlockId.Workbench,
    iconColor: '#9c6c3c',
    iconAccent: '#d4a66a',
  },
  [ItemId.Furnace]: {
    id: ItemId.Furnace,
    name: 'Печка',
    description: 'Плавит железную руду в слитки, песок в стекло и жарит мясо.',
    stackSize: 64,
    placeBlock: BlockId.Furnace,
    iconColor: '#6b6f76',
    iconAccent: '#f97316',
  },
  [ItemId.ImprovedFurnace]: {
    id: ItemId.ImprovedFurnace,
    name: 'Улучшенная печь',
    description: 'Кирпичная печь высокой тяги — плавит руду и песок в 2 раза быстрее.',
    stackSize: 64,
    placeBlock: BlockId.ImprovedFurnace,
    iconColor: '#9f3d2f',
    iconAccent: '#fbbf24',
  },
  [ItemId.SmithingTable]: {
    id: ItemId.SmithingTable,
    name: 'Стол кузнеца',
    description: 'Кузница для ковки заражённого железа, брони с плотной шкурой и мощных орудий.',
    stackSize: 64,
    placeBlock: BlockId.SmithingTable,
    iconColor: '#334155',
    iconAccent: '#94a3b8',
  },
  [ItemId.Totem]: {
    id: ItemId.Totem,
    name: 'Тотем',
    description: 'Задаёт точку возрождения (до 3 игроков). Заряжается склянками с заразой (1 склянка = 3 возрождения, макс. 30).',
    stackSize: 16,
    placeBlock: BlockId.Totem,
    iconColor: '#4c1d95',
    iconAccent: '#d946ef',
  },
  [ItemId.Altar]: {
    id: ItemId.Altar,
    name: 'Алтарь лича',
    description: 'Неполучаемый ритуальный алтарь для призыва Лича (доступен в креативе). На одном алтаре можно призвать одного Лича.',
    stackSize: 16,
    placeBlock: BlockId.Altar,
    iconColor: '#262133',
    iconAccent: '#e879f9',
  },
  [ItemId.CrabAltarClaw]: {
    id: ItemId.CrabAltarClaw,
    name: 'Клешня Короля крабов',
    description: 'Ритуальный алтарь архипелагов для призыва Короля крабов.',
    stackSize: 16,
    placeBlock: BlockId.CrabAltarClaw,
    iconColor: '#dc2626',
    iconAccent: '#fca5a5',
  },
  [ItemId.Seaweed]: {
    id: ItemId.Seaweed,
    name: 'Водоросли',
    description: 'Морские и речные зелёные водоросли со дна водоёмов.',
    stackSize: 64,
    placeBlock: BlockId.Seaweed,
    iconColor: '#15803d',
    iconAccent: '#4ade80',
  },
  [ItemId.ThornySeaweed]: {
    id: ItemId.ThornySeaweed,
    name: 'Колючие водоросли',
    description: 'Агрессивные фиолетовые водоросли из заражённых водоёмов.',
    stackSize: 64,
    placeBlock: BlockId.ThornySeaweed,
    iconColor: '#6b21a8',
    iconAccent: '#e879f9',
  },
  [ItemId.BedSkull]: {
    id: ItemId.BedSkull,
    name: 'Череп на дне',
    description: 'Костяные останки со дна глубоких и заражённых вод.',
    stackSize: 64,
    placeBlock: BlockId.BedSkull,
    iconColor: '#e7e5e4',
    iconAccent: '#78716c',
  },
  [ItemId.Sign]: {
    id: ItemId.Sign,
    name: 'Табличка',
    description: 'Устанавливается на землю или стены построек. Нажмите E, чтобы написать текст.',
    stackSize: 16,
    placeBlock: BlockId.Sign,
    iconColor: '#c29258',
    iconAccent: '#523418',
  },
  [ItemId.Grinder]: {
    id: ItemId.Grinder,
    name: 'Измельчитель',
    description: 'Рабочая станция 2-го уровня. Перемалывает 2 доски в 1 целлюлозу (расходует резак).',
    stackSize: 8,
    placeBlock: BlockId.Grinder,
    iconColor: '#71717a',
    iconAccent: '#a16207',
  },
  [ItemId.Scarecrow]: {
    id: ItemId.Scarecrow,
    name: 'Пугало',
    description: 'Отпугивает нейтральных и мирных мобов в радиусе 5 блоков на 3с. Прочность 90 (1 ед./мин). Можно бить как манекен!',
    stackSize: 4,
    iconColor: '#ca8a04',
    iconAccent: '#78350f',
  },
  [ItemId.Sand]: {
    id: ItemId.Sand,
    name: 'Песок',
    description: 'Добывается лопатой у пруда. Переплавляется в стекло.',
    stackSize: 64,
    placeBlock: BlockId.Sand,
    iconColor: '#e2cb8b',
    iconAccent: '#c9ad67',
  },
  [ItemId.RedSand]: {
    id: ItemId.RedSand,
    name: 'Красный песок',
    description: 'Ярко-оранжевый пустынный песок из Красной пустыни. Добывается лопатой и плавится в стекло.',
    stackSize: 64,
    placeBlock: BlockId.RedSand,
    iconColor: '#e57a30',
    iconAccent: '#b44914',
  },
  [ItemId.RedRock]: {
    id: ItemId.RedRock,
    name: 'Красный камень',
    description: 'Плотная терракотовая скальная порода из Красной пустыни.',
    stackSize: 64,
    placeBlock: BlockId.RedRock,
    iconColor: '#b24728',
    iconAccent: '#752714',
  },
  [ItemId.Gravel]: {
    id: ItemId.Gravel,
    name: 'Гравий',
    description: 'Речная и морская галька со дна озёр, рек и океана. Добывается лопатой.',
    stackSize: 64,
    placeBlock: BlockId.Gravel,
    iconColor: '#82858a',
    iconAccent: '#5d5f63',
  },
  [ItemId.Glass]: {
    id: ItemId.Glass,
    name: 'Стекло',
    description: 'Прозрачный материал из переплавленного песка для окон и блоков.',
    stackSize: 64,
    placeBlock: BlockId.Glass,
    iconColor: '#bae6fd',
    iconAccent: '#e0f2fe',
  },
  [ItemId.Clay]: {
    id: ItemId.Clay,
    name: 'Глина',
    description: 'Переработана из земли и дёрна. Нужна для кирпичей и бетона.',
    stackSize: 64,
    iconColor: '#8d99a6',
    iconAccent: '#687380',
  },
  [ItemId.ClayBlock]: {
    id: ItemId.ClayBlock,
    name: 'Блок глины',
    description: 'Плотный природный блок сырой глины.',
    stackSize: 64,
    placeBlock: BlockId.ClayBlock,
    iconColor: '#8793a1',
    iconAccent: '#64707d',
  },
  [ItemId.RawBrick]: {
    id: ItemId.RawBrick,
    name: 'Сырой кирпич',
    description: 'Заготовьте из глины и переплавьте в печи для получения готового кирпича.',
    stackSize: 64,
    placeBlock: BlockId.RawBrick,
    iconColor: '#946b54',
    iconAccent: '#73503c',
  },
  [ItemId.DriedBrick]: {
    id: ItemId.DriedBrick,
    name: 'Готовый кирпич',
    description: 'Обожжённый в печи кирпич. Используется с молотком для строительства кирпичных стен 2×2 (10 шт.) и улучшенной печи.',
    stackSize: 64,
    placeBlock: BlockId.DriedBrick,
    iconColor: '#b84a39',
    iconAccent: '#d9705b',
  },
  [ItemId.Torch]: {
    id: ItemId.Torch,
    name: 'Факел',
    description: 'Освещает всё вокруг в руке и может быть установлен на землю, пол или стену.',
    stackSize: 64,
    placeBlock: BlockId.Torch,
    iconColor: '#f59e0b',
    iconAccent: '#785027',
  },
  [ItemId.OilLamp]: {
    id: ItemId.OilLamp,
    name: 'Масляная лампа',
    description: 'Светит на 30% ярче факела и работает под водой. Крепится на пол, стены и потолок. [E] — зажечь/потушить.',
    stackSize: 64,
    placeBlock: BlockId.OilLamp,
    iconColor: '#b45309',
    iconAccent: '#fef08a',
  },
  [ItemId.TigerRug]: {
    id: ItemId.TigerRug,
    name: 'Ковёр из шкуры тигра',
    description: 'Большой декоративный ковёр 3×2 блока из шкуры амурского тигра. Согревает на +4°C в радиусе 3 блоков.',
    stackSize: 16,
    placeBlock: BlockId.TigerRug,
    iconColor: '#ea580c',
    iconAccent: '#18181b',
  },
  [ItemId.Chest]: {
    id: ItemId.Chest,
    name: 'Сундук',
    description: 'Хранилище на 18 слотов. Поставьте два сундука рядом или объедините их в большой сундук (36 слотов).',
    stackSize: 64,
    placeBlock: BlockId.Chest,
    iconColor: '#9c6738',
    iconAccent: '#f59e0b',
  },
  [ItemId.Coal]: {
    id: ItemId.Coal,
    name: 'Уголь',
    description: 'Топливо для печи и основа для факелов.',
    stackSize: 64,
    fuelSeconds: 45,
    iconColor: '#27272a',
    iconAccent: '#52525b',
  },
  [ItemId.Biofuel]: {
    id: ItemId.Biofuel,
    name: 'Биотопливо',
    description: 'Улучшенное топливо для печи: горит в 2 раза дольше угля (90с) и ускоряет переплавку на 35%.',
    stackSize: 64,
    fuelSeconds: 90,
    fuelSpeedMult: 1.35,
    iconColor: '#d97706',
    iconAccent: '#fde047',
  },
  [ItemId.IronOre]: {
    id: ItemId.IronOre,
    name: 'Железная руда',
    description: 'Добывается киркой в пещерах. Плавится в печи.',
    stackSize: 64,
    iconColor: '#7c7774',
    iconAccent: '#d69e72',
  },
  [ItemId.Sulfur]: {
    id: ItemId.Sulfur,
    name: 'Сера',
    description: 'Кристаллическая сера из глубоких пещер (>40 блоков вглубь). Материал для взрывчатки.',
    stackSize: 64,
    iconColor: '#eab308',
    iconAccent: '#fef08a',
  },
  [ItemId.Dynamite]: {
    id: ItemId.Dynamite,
    name: 'Динамит',
    description: 'Добывает камень, руду и деревья взрывом прямо в инвентарь (не повреждает постройки). Зажмите [E] до 5с для дальнего броска.',
    stackSize: 16,
    iconColor: '#dc2626',
    iconAccent: '#fef08a',
  },
  [ItemId.C4]: {
    id: ItemId.C4,
    name: 'Взрывчатка C4',
    description: 'Разрушает только постройки игроков (10–100 ед.). ПКМ по постройке — прикрепить, [E] 3с — активировать/отменить (таймер 15с).',
    stackSize: 8,
    iconColor: '#3f3f46',
    iconAccent: '#ef4444',
  },
  [ItemId.IronIngot]: {
    id: ItemId.IronIngot,
    name: 'Обработанное железо',
    description: 'Железный слиток из печи для инструментов, молотка и металлических домов.',
    stackSize: 64,
    iconColor: '#d4d4d8',
    iconAccent: '#f4f4f5',
  },
  [ItemId.InfectedIronIngot]: {
    id: ItemId.InfectedIronIngot,
    name: 'Заражённое железо',
    description: 'Сплав железа и заражённого черепа. Создаётся на столе кузнеца.',
    stackSize: 64,
    iconColor: '#581c87',
    iconAccent: '#c084fc',
  },
  [ItemId.PointedStick]: {
    id: ItemId.PointedStick,
    name: 'Заострённая палка',
    description: 'Начальное оружие для защиты в лесу (2.3 урона).',
    stackSize: 1,
    toolKind: 'weapon',
    toolTier: 1,
    miningSpeed: 1.1,
    attackDamage: 2.3,
    attackCooldown: 0.56,
    maxDurability: 40,
    iconColor: '#b5844c',
    iconAccent: '#6b4723',
  },
  [ItemId.BoneBlade]: {
    id: ItemId.BoneBlade,
    name: 'Костяной клинок',
    description: 'Лёгкий быстрый клинок из сухожилий и палок (3.5 урона, прочность 80).',
    stackSize: 1,
    toolKind: 'weapon',
    toolTier: 1,
    miningSpeed: 1.2,
    attackDamage: 3.5,
    attackCooldown: 0.32,
    maxDurability: 80,
    iconColor: '#ebd282',
    iconAccent: '#7c5329',
  },
  [ItemId.BonePickaxe]: {
    id: ItemId.BonePickaxe,
    name: 'Костяная кирка',
    description: 'Первая кирка из сухожилий и палок для камня, угля и железа (прочность 50).',
    stackSize: 1,
    toolKind: 'pickaxe',
    toolTier: 1,
    miningSpeed: 1.75,
    attackDamage: 2,
    attackCooldown: 0.88,
    maxDurability: 50,
    iconColor: '#ebd282',
    iconAccent: '#7c5329',
  },
  [ItemId.BoneAxe]: {
    id: ItemId.BoneAxe,
    name: 'Костяной топор',
    description: 'Ускоряет рубку деревьев. Сделан из сухожилий и палок (прочность 50).',
    stackSize: 1,
    toolKind: 'axe',
    toolTier: 1,
    miningSpeed: 1.9,
    attackDamage: 2.8,
    attackCooldown: 0.88,
    maxDurability: 50,
    iconColor: '#ebd282',
    iconAccent: '#7c5329',
  },
  [ItemId.BoneShovel]: {
    id: ItemId.BoneShovel,
    name: 'Костяная лопата',
    description: 'Собирает песок у пруда и копает землю (прочность 50).',
    stackSize: 1,
    toolKind: 'shovel',
    toolTier: 1,
    miningSpeed: 1.9,
    attackDamage: 1.5,
    attackCooldown: 0.88,
    maxDurability: 50,
    iconColor: '#ebd282',
    iconAccent: '#7c5329',
  },
  [ItemId.BoneHoe]: {
    id: ItemId.BoneHoe,
    name: 'Костяная мотыга',
    description: 'ПКМ по дёрну или земле — вспахивает грядку для выращивания пшеницы (прочность 50).',
    stackSize: 1,
    toolKind: 'hoe',
    toolTier: 1,
    miningSpeed: 1.75,
    attackDamage: 2.0,
    attackCooldown: 0.88,
    maxDurability: 50,
    iconColor: '#ebd282',
    iconAccent: '#7c5329',
  },
  [ItemId.StonePickaxe]: {
    id: ItemId.StonePickaxe,
    name: 'Каменная кирка',
    description: 'Быстрее ломает камень и рудные жилы в пещерах (прочность 65).',
    stackSize: 1,
    toolKind: 'pickaxe',
    toolTier: 2,
    miningSpeed: 2.7,
    attackDamage: 2.5,
    attackCooldown: 0.88,
    maxDurability: 65,
    iconColor: '#8b9099',
    iconAccent: '#7c5329',
  },
  [ItemId.IronPickaxe]: {
    id: ItemId.IronPickaxe,
    name: 'Металлическая кирка',
    description: 'Прочная металлическая кирка для быстрой добычи руды (прочность 100).',
    stackSize: 1,
    toolKind: 'pickaxe',
    toolTier: 3,
    miningSpeed: 4.2,
    attackDamage: 3,
    attackCooldown: 0.88,
    maxDurability: 100,
    iconColor: '#e4e4e7',
    iconAccent: '#7c5329',
  },
  [ItemId.StoneShovel]: {
    id: ItemId.StoneShovel,
    name: 'Каменная лопата',
    description: 'Быстро собирает песок, дёрн и землю (прочность 65).',
    stackSize: 1,
    toolKind: 'shovel',
    toolTier: 2,
    miningSpeed: 2.8,
    attackDamage: 2,
    attackCooldown: 0.88,
    maxDurability: 65,
    iconColor: '#8b9099',
    iconAccent: '#7c5329',
  },
  [ItemId.IronShovel]: {
    id: ItemId.IronShovel,
    name: 'Металлическая лопата',
    description: 'Мгновенно копает песок и лесной грунт (прочность 100).',
    stackSize: 1,
    toolKind: 'shovel',
    toolTier: 3,
    miningSpeed: 4.4,
    attackDamage: 2.5,
    attackCooldown: 0.88,
    maxDurability: 100,
    iconColor: '#e4e4e7',
    iconAccent: '#7c5329',
  },
  [ItemId.StoneAxe]: {
    id: ItemId.StoneAxe,
    name: 'Каменный топор',
    description: 'Эффективно рубит стволы деревьев (прочность 65).',
    stackSize: 1,
    toolKind: 'axe',
    toolTier: 2,
    miningSpeed: 2.8,
    attackDamage: 3.5,
    attackCooldown: 0.88,
    maxDurability: 65,
    iconColor: '#8b9099',
    iconAccent: '#7c5329',
  },
  [ItemId.IronAxe]: {
    id: ItemId.IronAxe,
    name: 'Металлический топор',
    description: 'Мощный металлический топор для леса и боя (прочность 100).',
    stackSize: 1,
    toolKind: 'axe',
    toolTier: 3,
    miningSpeed: 4.4,
    attackDamage: 4.5,
    attackCooldown: 0.88,
    maxDurability: 100,
    iconColor: '#e4e4e7',
    iconAccent: '#7c5329',
  },
  [ItemId.StoneHoe]: {
    id: ItemId.StoneHoe,
    name: 'Каменная мотыга',
    description: 'ПКМ по дёрну или земле — вспахивает грядку для пшеницы (прочность 65).',
    stackSize: 1,
    toolKind: 'hoe',
    toolTier: 2,
    miningSpeed: 2.7,
    attackDamage: 2.5,
    attackCooldown: 0.88,
    maxDurability: 65,
    iconColor: '#8b9099',
    iconAccent: '#7c5329',
  },
  [ItemId.IronHoe]: {
    id: ItemId.IronHoe,
    name: 'Металлическая мотыга',
    description: 'Прочная железная мотыга для фермерства (прочность 100).',
    stackSize: 1,
    toolKind: 'hoe',
    toolTier: 3,
    miningSpeed: 4.2,
    attackDamage: 3.0,
    attackCooldown: 0.88,
    maxDurability: 100,
    iconColor: '#e4e4e7',
    iconAccent: '#7c5329',
  },
  [ItemId.StoneSpear]: {
    id: ItemId.StoneSpear,
    name: 'Каменное копьё',
    description: 'Охотничье оружие (4.8 урона, прочность 100). ПКМ (зажать до 3с): мощный выпад с уроном до 2×.',
    stackSize: 1,
    toolKind: 'weapon',
    toolTier: 2,
    miningSpeed: 1,
    attackDamage: 4.8,
    attackCooldown: 0.56,
    maxDurability: 100,
    iconColor: '#9ca3af',
    iconAccent: '#7c5329',
  },
  [ItemId.IronSpear]: {
    id: ItemId.IronSpear,
    name: 'Металлическое копьё',
    description: 'Прочное копьё с металлическим наконечником (7.5 урона, прочность 150). ПКМ (зажать до 2.5с): выпад с уроном до 2×.',
    stackSize: 1,
    toolKind: 'weapon',
    toolTier: 3,
    miningSpeed: 1,
    attackDamage: 7.5,
    attackCooldown: 0.56,
    maxDurability: 150,
    iconColor: '#e4e4e7',
    iconAccent: '#7c5329',
  },
  [ItemId.InfectedBlade]: {
    id: ItemId.InfectedBlade,
    name: 'Заражённый клинок',
    description: 'Быстрый редкий клинок из заражённого железа (8.5 урона, прочность 180).',
    stackSize: 1,
    toolKind: 'weapon',
    toolTier: 4,
    miningSpeed: 1.4,
    attackDamage: 8.5,
    attackCooldown: 0.32,
    maxDurability: 180,
    iconColor: '#7e22ce',
    iconAccent: '#e9d5ff',
  },
  [ItemId.InfectedPickaxe]: {
    id: ItemId.InfectedPickaxe,
    name: 'Заражённая кирка',
    description: 'Редкая кирка (+50% прочности: 150, высокая скорость добычи).',
    stackSize: 1,
    toolKind: 'pickaxe',
    toolTier: 4,
    miningSpeed: 6.2,
    attackDamage: 4,
    attackCooldown: 0.88,
    maxDurability: 150,
    iconColor: '#7e22ce',
    iconAccent: '#e9d5ff',
  },
  [ItemId.InfectedAxe]: {
    id: ItemId.InfectedAxe,
    name: 'Заражённый топор',
    description: 'Редкий топор (+50% прочности: 150, высокая скорость рубки).',
    stackSize: 1,
    toolKind: 'axe',
    toolTier: 4,
    miningSpeed: 6.4,
    attackDamage: 6,
    attackCooldown: 0.88,
    maxDurability: 150,
    iconColor: '#7e22ce',
    iconAccent: '#e9d5ff',
  },
  [ItemId.InfectedShovel]: {
    id: ItemId.InfectedShovel,
    name: 'Заражённая лопата',
    description: 'Редкая лопата (+50% прочности: 150, мгновенная копка).',
    stackSize: 1,
    toolKind: 'shovel',
    toolTier: 4,
    miningSpeed: 6.4,
    attackDamage: 3.2,
    attackCooldown: 0.88,
    maxDurability: 150,
    iconColor: '#7e22ce',
    iconAccent: '#e9d5ff',
  },
  [ItemId.InfectedHoe]: {
    id: ItemId.InfectedHoe,
    name: 'Заражённая мотыга',
    description: 'Редкая мотыга из заражённого железа (прочность 150).',
    stackSize: 1,
    toolKind: 'hoe',
    toolTier: 4,
    miningSpeed: 6.2,
    attackDamage: 4.0,
    attackCooldown: 0.88,
    maxDurability: 150,
    iconColor: '#7e22ce',
    iconAccent: '#e9d5ff',
  },
  [ItemId.InfectedSpear]: {
    id: ItemId.InfectedSpear,
    name: 'Заражённое копьё',
    description: 'Редкое копьё с огромной пробивной силой (10.5 урона, прочность 225). ПКМ (зажать до 2с): выпад с уроном до 2×.',
    stackSize: 1,
    toolKind: 'weapon',
    toolTier: 4,
    miningSpeed: 1.1,
    attackDamage: 10.5,
    attackCooldown: 0.56,
    maxDurability: 225,
    iconColor: '#7e22ce',
    iconAccent: '#e9d5ff',
  },
  [ItemId.WoodenBucket]: {
    id: ItemId.WoodenBucket,
    name: 'Деревянное ведро',
    description: 'Инструмент для переноса воды (вмещает 1 блок воды). ПКМ по воде — набрать, ПКМ по земле — вылить.',
    stackSize: 1,
    toolKind: 'bucket',
    waterCapacity: 1,
    iconColor: '#b5844c',
    iconAccent: '#6b4723',
  },
  [ItemId.IronBucket]: {
    id: ItemId.IronBucket,
    name: 'Металлическое ведро',
    description: 'Прочное ведро из обработанного железа (вмещает 2 блока воды).',
    stackSize: 1,
    toolKind: 'bucket',
    waterCapacity: 2,
    iconColor: '#d4d4d8',
    iconAccent: '#71717a',
  },
  [ItemId.BuildingHammer]: {
    id: ItemId.BuildingHammer,
    name: 'Строительный молоток',
    description: 'Зажмите ПКМ для выбора построек 2×2. ПКМ по готовой постройке — улучшение или разборка.',
    stackSize: 1,
    toolKind: 'hammer',
    toolTier: 2,
    miningSpeed: 1,
    attackDamage: 2,
    attackCooldown: 0.88,
    iconColor: '#94a3b8',
    iconAccent: '#996d3b',
  },
  [ItemId.Bow]: {
    id: ItemId.Bow,
    name: 'Лук',
    description: 'Дальнобойный лук (урон 1–5 ХП в зависимости от силы натяжения). Зажмите ПКМ для натяжения тетивы, используйте стрелы.',
    stackSize: 1,
    toolKind: 'bow',
    toolTier: 2,
    miningSpeed: 1,
    attackDamage: 5,
    attackCooldown: 0.35,
    maxDurability: 140,
    iconColor: '#8b5a2b',
    iconAccent: '#e2e8f0',
  },
  [ItemId.OctopusBow]: {
    id: ItemId.OctopusBow,
    name: 'Осьминожий лук',
    description: 'Усиленный лук с глазами осьминога. При натягивании подсвечивает всех мобов в радиусе 10 блоков на 1.5с.',
    stackSize: 1,
    toolKind: 'bow',
    toolTier: 4,
    miningSpeed: 1,
    attackDamage: 6,
    attackCooldown: 0.32,
    maxDurability: 320,
    iconColor: '#0e7490',
    iconAccent: '#67e8f9',
  },
  [ItemId.Cutter]: {
    id: ItemId.Cutter,
    name: 'Резак',
    description: 'Сменный режущий блок для измельчителя (150 прочности). Перерабатывает доски в целлюлозу.',
    stackSize: 1,
    maxDurability: 150,
    iconColor: '#94a3b8',
    iconAccent: '#6b21a8',
  },
  [ItemId.Shears]: {
    id: ItemId.Shears,
    name: 'Ножницы',
    description: 'Садовые ножницы (прочность 150). Позволяют добывать листву деревьев, водоросли и цветы.',
    stackSize: 1,
    toolKind: 'shears',
    toolTier: 3,
    miningSpeed: 4.5,
    attackDamage: 2.0,
    attackCooldown: 0.45,
    maxDurability: 150,
    iconColor: '#e2e8f0',
    iconAccent: '#7c5329',
  },
  [ItemId.ClothHat]: {
    id: ItemId.ClothHat,
    name: 'Тканевая шапка',
    description: 'Лёгкая кожано-тканевая шапка. Защита 8%, хорошо греет на холоде.',
    stackSize: 1,
    armorSlot: 'head',
    armorDefense: 0.08,
    coldResist: 0.09,
    heatResist: 0,
    maxDurability: 25,
    iconColor: '#a8a29e',
    iconAccent: '#785027',
  },
  [ItemId.RagsChest]: {
    id: ItemId.RagsChest,
    name: 'Лохмотья',
    description: 'Кожаный нагрудник из шкур и нитей. Защита 18%, согревает на холоде.',
    stackSize: 1,
    armorSlot: 'chest',
    armorDefense: 0.18,
    coldResist: 0.2,
    heatResist: 0,
    maxDurability: 25,
    iconColor: '#926239',
    iconAccent: '#d6d3d1',
  },
  [ItemId.SackPants]: {
    id: ItemId.SackPants,
    name: 'Мешковые штаны',
    description: 'Прочные походные штаны. Защита 14%, защищают от холода.',
    stackSize: 1,
    armorSlot: 'legs',
    armorDefense: 0.14,
    coldResist: 0.16,
    heatResist: 0,
    maxDurability: 25,
    iconColor: '#785c3a',
    iconAccent: '#d6d3d1',
  },
  [ItemId.FeltBoots]: {
    id: ItemId.FeltBoots,
    name: 'Валенки',
    description: 'Тёплые валенки из шкур и нитей. Защита 10%, берегут тепло.',
    stackSize: 1,
    armorSlot: 'feet',
    armorDefense: 0.1,
    coldResist: 0.1,
    heatResist: 0,
    maxDurability: 25,
    iconColor: '#57534e',
    iconAccent: '#e7e5e4',
  },
  [ItemId.InsulatedHat]: {
    id: ItemId.InsulatedHat,
    name: 'Утеплённая шапка',
    description: 'Тёплая меховая шапка. Защита 14%, отличная защита от холода.',
    stackSize: 1,
    armorSlot: 'head',
    armorDefense: 0.14,
    coldResist: 0.16,
    heatResist: 0,
    maxDurability: 50,
    isToughArmor: true,
    iconColor: '#4a3222',
    iconAccent: '#d6d3d1',
  },
  [ItemId.WinterShirt]: {
    id: ItemId.WinterShirt,
    name: 'Зимняя рубашка',
    description: 'Плотная верхняя одежда из прочной шкуры. Защита 28%, лучшая защита от холода.',
    stackSize: 1,
    armorSlot: 'chest',
    armorDefense: 0.28,
    coldResist: 0.34,
    heatResist: 0,
    maxDurability: 50,
    isToughArmor: true,
    iconColor: '#5c3c28',
    iconAccent: '#e7e5e4',
  },
  [ItemId.ThickPants]: {
    id: ItemId.ThickPants,
    name: 'Плотные штаны',
    description: 'Усиленные штаны из прочной шкуры. Защита 22%, надёжно согревают.',
    stackSize: 1,
    armorSlot: 'legs',
    armorDefense: 0.22,
    coldResist: 0.24,
    heatResist: 0,
    maxDurability: 50,
    isToughArmor: true,
    iconColor: '#3f281a',
    iconAccent: '#d6d3d1',
  },
  [ItemId.LeatherBoots]: {
    id: ItemId.LeatherBoots,
    name: 'Кожаные сапоги',
    description: 'Прочные сапоги из медвежьей шкуры. Защита 16%, высокая теплоизоляция.',
    stackSize: 1,
    armorSlot: 'feet',
    armorDefense: 0.16,
    coldResist: 0.16,
    heatResist: 0,
    maxDurability: 50,
    isToughArmor: true,
    iconColor: '#3b2619',
    iconAccent: '#a8a29e',
  },
  [ItemId.MetalCoif]: {
    id: ItemId.MetalCoif,
    name: 'Койф',
    description: 'Металлический койф. Защита 18%, слабая защита от холода и жары.',
    stackSize: 1,
    armorSlot: 'head',
    armorDefense: 0.18,
    coldResist: 0.02,
    heatResist: 0.02,
    maxDurability: 90,
    isToughArmor: true,
    iconColor: '#cbd5e1',
    iconAccent: '#475569',
  },
  [ItemId.MetalArmor]: {
    id: ItemId.MetalArmor,
    name: 'Доспех',
    description: 'Тяжёлый металлический доспех. Защита 36%, слабая защита от холода и жары.',
    stackSize: 1,
    armorSlot: 'chest',
    armorDefense: 0.36,
    coldResist: 0.02,
    heatResist: 0.02,
    maxDurability: 90,
    isToughArmor: true,
    iconColor: '#cbd5e1',
    iconAccent: '#475569',
  },
  [ItemId.MetalGreaves]: {
    id: ItemId.MetalGreaves,
    name: 'Поножи',
    description: 'Металлические поножи. Защита 28%, слабая защита от холода и жары.',
    stackSize: 1,
    armorSlot: 'legs',
    armorDefense: 0.28,
    coldResist: 0.02,
    heatResist: 0.02,
    maxDurability: 90,
    isToughArmor: true,
    iconColor: '#cbd5e1',
    iconAccent: '#475569',
  },
  [ItemId.MetalBoots]: {
    id: ItemId.MetalBoots,
    name: 'Боты',
    description: 'Кованые боты. Защита 20%, слабая защита от холода и жары.',
    stackSize: 1,
    armorSlot: 'feet',
    armorDefense: 0.2,
    coldResist: 0.02,
    heatResist: 0.02,
    maxDurability: 90,
    isToughArmor: true,
    iconColor: '#cbd5e1',
    iconAccent: '#475569',
  },
  [ItemId.ChitinHelmet]: {
    id: ItemId.ChitinHelmet,
    name: 'Хитиновый шлем',
    description: 'Панцирный шлем из пластин Короля крабов. Защита 22%, высокая защита от жары.',
    stackSize: 1,
    armorSlot: 'head',
    armorDefense: 0.22,
    coldResist: 0,
    heatResist: 0.16,
    maxDurability: 140,
    isToughArmor: true,
    iconColor: '#9a3412',
    iconAccent: '#fbbf24',
  },
  [ItemId.ChitinChestplate]: {
    id: ItemId.ChitinChestplate,
    name: 'Хитиновая кираса',
    description: 'Панцирная кираса из хитиновых пластин. Защита 42%, отличная защита от жары.',
    stackSize: 1,
    armorSlot: 'chest',
    armorDefense: 0.42,
    coldResist: 0,
    heatResist: 0.32,
    maxDurability: 140,
    isToughArmor: true,
    iconColor: '#9a3412',
    iconAccent: '#fbbf24',
  },
  [ItemId.ChitinLeggings]: {
    id: ItemId.ChitinLeggings,
    name: 'Хитиновые поножи',
    description: 'Тяжёлые хитиновые поножи. Защита 34%, высокая защита от жары.',
    stackSize: 1,
    armorSlot: 'legs',
    armorDefense: 0.34,
    coldResist: 0,
    heatResist: 0.22,
    maxDurability: 140,
    isToughArmor: true,
    iconColor: '#9a3412',
    iconAccent: '#fbbf24',
  },
  [ItemId.ChitinBoots]: {
    id: ItemId.ChitinBoots,
    name: 'Хитиновые ботинки',
    description: 'Панцирные сапоги из хитиновых пластин. Защита 24%, берегут от жары.',
    stackSize: 1,
    armorSlot: 'feet',
    armorDefense: 0.24,
    coldResist: 0,
    heatResist: 0.15,
    maxDurability: 140,
    isToughArmor: true,
    iconColor: '#9a3412',
    iconAccent: '#fbbf24',
  },
  [ItemId.ExtremeWarmHat]: {
    id: ItemId.ExtremeWarmHat,
    name: 'Экстремально тёплая шапка',
    description: 'Шапка из шкуры амурского тигра и хитиновой ткани. Защита 18%, максимальная защита от холода, прочность 200.',
    stackSize: 1,
    armorSlot: 'head',
    armorDefense: 0.18,
    coldResist: 0.95,
    heatResist: 0,
    maxDurability: 200,
    isToughArmor: true,
    iconColor: '#ea580c',
    iconAccent: '#18181b',
  },
  [ItemId.ExtremeWarmChest]: {
    id: ItemId.ExtremeWarmChest,
    name: 'Экстремально тёплая куртка',
    description: 'Утеплённая куртка из шкуры амурского тигра. Защита 36%, максимальная защита от холода, прочность 200.',
    stackSize: 1,
    armorSlot: 'chest',
    armorDefense: 0.36,
    coldResist: 0.95,
    heatResist: 0,
    maxDurability: 200,
    isToughArmor: true,
    iconColor: '#ea580c',
    iconAccent: '#18181b',
  },
  [ItemId.ExtremeWarmPants]: {
    id: ItemId.ExtremeWarmPants,
    name: 'Экстремально тёплые штаны',
    description: 'Тёплые штаны из шкуры амурского тигра. Защита 28%, максимальная защита от холода, прочность 200.',
    stackSize: 1,
    armorSlot: 'legs',
    armorDefense: 0.28,
    coldResist: 0.95,
    heatResist: 0,
    maxDurability: 200,
    isToughArmor: true,
    iconColor: '#ea580c',
    iconAccent: '#18181b',
  },
  [ItemId.ExtremeWarmBoots]: {
    id: ItemId.ExtremeWarmBoots,
    name: 'Экстремально тёплые унты',
    description: 'Меховые сапоги из шкуры амурского тигра. Защита 20%, максимальная защита от холода, прочность 200.',
    stackSize: 1,
    armorSlot: 'feet',
    armorDefense: 0.2,
    coldResist: 0.95,
    heatResist: 0,
    maxDurability: 200,
    isToughArmor: true,
    iconColor: '#ea580c',
    iconAccent: '#18181b',
  },
  [ItemId.MinerHelmet]: {
    id: ItemId.MinerHelmet,
    name: 'Шахтёрская каска',
    description: 'Каска с фонариком удильщика. Освещает путь, защита 14%, слабая защита от холода и жары.',
    stackSize: 1,
    armorSlot: 'head',
    armorDefense: 0.14,
    coldResist: 0.02,
    heatResist: 0.02,
    maxDurability: 150,
    isToughArmor: true,
    iconColor: '#ca8a04',
    iconAccent: '#67e8f9',
  },
  [ItemId.Backpack]: {
    id: ItemId.Backpack,
    name: 'Рюкзак',
    description: 'Вместительный походный рюкзак. Добавляет +18 слотов к инвентарю (всего 36).',
    stackSize: 1,
    armorSlot: 'backpack',
    iconColor: '#854d27',
    iconAccent: '#e7e5e4',
  },
  [ItemId.BreathAmulet]: {
    id: ItemId.BreathAmulet,
    name: 'Амулет дыхания',
    description: 'Магический артефакт (слот с 25 ур.): +500% к запасу воздуха, +25% к скорости плавания, -20% к скорости на суше.',
    stackSize: 1,
    armorSlot: 'magic',
    iconColor: '#06b6d4',
    iconAccent: '#a5f3fc',
  },
  [ItemId.DeathBracelet]: {
    id: ItemId.DeathBracelet,
    name: 'Браслет смерти',
    description: 'Магический артефакт (слот с 25 ур.): 1% шанс мгновенно убить обычного моба при атаке (не работает на боссов).',
    stackSize: 1,
    armorSlot: 'magic',
    iconColor: '#581c87',
    iconAccent: '#e879f9',
  },
  [ItemId.ReinforcementRing]: {
    id: ItemId.ReinforcementRing,
    name: 'Кольцо подкрепления',
    description: 'Магический артефакт (слот с 25 ур.): нажмите [R] (Ульта), чтобы призвать 2 гоблинов-помощников на 10с. Перезарядка 60с.',
    stackSize: 1,
    armorSlot: 'magic',
    iconColor: '#10b981',
    iconAccent: '#fef08a',
  },
  [ItemId.Shield]: {
    id: ItemId.Shield,
    name: 'Щит',
    description: 'Во второй руке (ЛР / F) пассивно снижает получаемый урон на 10% (прочность 120). Дополнительных нажатий не требует.',
    stackSize: 1,
    shieldDefense: 0.1,
    maxDurability: 120,
    iconColor: '#926239',
    iconAccent: '#78716c',
  },
  [ItemId.ReinforcedShield]: {
    id: ItemId.ReinforcedShield,
    name: 'Укреплённый щит',
    description: 'Усиленный панцирем щит: во второй руке (ЛР / F) пассивно снижает получаемый урон на 25% — на 15% лучше обычного (прочность 250).',
    stackSize: 1,
    shieldDefense: 0.25,
    maxDurability: 250,
    iconColor: '#cbd5e1',
    iconAccent: '#d8b4fe',
  },
  [ItemId.SeaEarrings]: {
    id: ItemId.SeaEarrings,
    name: 'Морские серьги',
    description: 'Магический артефакт (слоты 25 / 50 ур.): нажмите [R] (Ульта) — на 7с вихрь притягивает врагов в 3 бл. (5 урона/с), +40% скорости, -90% получаемого урона, в конце отталкивает всех на 4 бл. Откат 30с.',
    stackSize: 1,
    armorSlot: 'magic',
    iconColor: '#0284c7',
    iconAccent: '#7dd3fc',
  },
  [ItemId.PearlNecklace]: {
    id: ItemId.PearlNecklace,
    name: 'Жемчужное ожерелье',
    description: 'Магический артефакт (слоты 25 / 50 ур.): впитывает до 100 ед. получаемого урона. При нажатии [R] (Ульта) передаёт весь накопленный урон ближайшему мобу.',
    stackSize: 1,
    armorSlot: 'magic',
    iconColor: '#f8fafc',
    iconAccent: '#7dd3fc',
  },
  [ItemId.EdibleMushroom]: {
    id: ItemId.EdibleMushroom,
    name: 'Съедобный гриб',
    description: 'Лесной боровик (+2 голода). Пожарьте в печи для большей сытности (+4).',
    stackSize: 32,
    edible: { heal: 0, hunger: 2 },
    iconColor: '#a16207',
    iconAccent: '#fef3c7',
  },
  [ItemId.PoisonMushroom]: {
    id: ItemId.PoisonMushroom,
    name: 'Ядовитый гриб',
    description: 'Ядовит! Используется со стеклом для склянки яда. При съедании снимает 50% ХП.',
    stackSize: 32,
    edible: { heal: 0, hunger: 1, poisonous: true },
    iconColor: '#dc2626',
    iconAccent: '#f8fafc',
  },
  [ItemId.InfectedMushroom]: {
    id: ItemId.InfectedMushroom,
    name: 'Заражённый гриб',
    description: 'Тёмно-фиолетовый гриб из заражённого леса. Основа для склянки с заразой.',
    stackSize: 32,
    edible: { heal: 0, hunger: 1, poisonous: true },
    iconColor: '#9d174d',
    iconAccent: '#e879f9',
  },
  [ItemId.PoisonFlask]: {
    id: ItemId.PoisonFlask,
    name: 'Склянка с ядом',
    description: 'Бросьте ПКМ: накрывает область 3×3 блока и за 5с снимает 25% ХП у мобов (кроме нежити, 1 раз).',
    stackSize: 4,
    iconColor: '#84cc16',
    iconAccent: '#9333ea',
  },
  [ItemId.InfectedFlask]: {
    id: ItemId.InfectedFlask,
    name: 'Склянка с заразой',
    description: 'Бросьте ПКМ: наносит 10 урона живым существам (включая орков), но исцеляет нежить (+10 ХП).',
    stackSize: 4,
    iconColor: '#a21caf',
    iconAccent: '#f0abfc',
  },
  [ItemId.InkFlask]: {
    id: ItemId.InkFlask,
    name: 'Чернильная склянка',
    description: 'Набирается (E) из чернил кальмара. ПКМ — бросить: дезориентирует цель на 4 сек (1 раз на существо). Нужна для табличек и книг.',
    stackSize: 8,
    iconColor: '#18181b',
    iconAccent: '#6366f1',
  },
  [ItemId.WildBerries]: {
    id: ItemId.WildBerries,
    name: 'Дикие ягоды',
    description: 'ПКМ по дёрну/земле — посадить ягодный куст (вырастет за 5 мин). ПКМ в воздух — съесть (+2 голода).',
    stackSize: 32,
    edible: { heal: 0, hunger: 2 },
    iconColor: '#e11d48',
    iconAccent: '#fb7185',
  },
  [ItemId.Blackberry]: {
    id: ItemId.Blackberry,
    name: 'Ежевика',
    description: 'Таёжная ягода с колючего куста (+2 голода). Можно посадить в землю или использовать вместо диких ягод в рецептах.',
    stackSize: 32,
    edible: { heal: 0, hunger: 2 },
    iconColor: '#4c1d95',
    iconAccent: '#c084fc',
  },
  [ItemId.CactusFruit]: {
    id: ItemId.CactusFruit,
    name: 'Плод кактуса',
    description: 'Пустынный плод (+2 голода). В сыром виде вызывает Интоксикацию на 25с (+50% расхода голода). Пожарьте в печи!',
    stackSize: 32,
    edible: { heal: 0, hunger: 2 },
    iconColor: '#db2777',
    iconAccent: '#fde68a',
  },
  [ItemId.CookedCactusFruit]: {
    id: ItemId.CookedCactusFruit,
    name: 'Жареный плод кактуса',
    description: 'Сочный запечённый плод кактуса (+4 голода, без интоксикации).',
    stackSize: 32,
    edible: { heal: 0, hunger: 4 },
    iconColor: '#9d174d',
    iconAccent: '#fdba74',
  },
  [ItemId.BerryBush]: {
    id: ItemId.BerryBush,
    name: 'Ягодный куст',
    description: 'Можно высадить на землю — созреет и даст ягоды.',
    stackSize: 64,
    placeBlock: BlockId.BerryBushEmpty,
    iconColor: '#2f6e27',
    iconAccent: '#e11d48',
  },
  [ItemId.BlackberryBush]: {
    id: ItemId.BlackberryBush,
    name: 'Куст ежевики',
    description: 'Колючий ягодный куст из тайги. Созреет и принесёт ежевику.',
    stackSize: 64,
    placeBlock: BlockId.BlackberryBushEmpty,
    iconColor: '#1d4d2c',
    iconAccent: '#7e22ce',
  },
  [ItemId.ThornyBush]: {
    id: ItemId.ThornyBush,
    name: 'Сухие заросли',
    description: 'Колючие сухие заросли Пустоши. Замедляют цель на 70% и наносят 0.5 урона каждые 0.5с.',
    stackSize: 64,
    placeBlock: BlockId.ThornyBush,
    iconColor: '#5c4b3b',
    iconAccent: '#a8967a',
  },
  [ItemId.ThornyBushSeeds]: {
    id: ItemId.ThornyBushSeeds,
    name: 'Семена колючих кустов',
    description: 'Выпадают с шансом 50% при разрушении сухих зарослей. ПКМ по земле — посадить куст (вырастет за 5 мин).',
    stackSize: 64,
    iconColor: '#78624a',
    iconAccent: '#d6c5a9',
  },
  [ItemId.TallGrass]: {
    id: ItemId.TallGrass,
    name: 'Трава',
    description: 'Декоративный пучок лесной травы. Ставится на землю, дёрн или песок.',
    stackSize: 64,
    placeBlock: BlockId.TallGrass,
    iconColor: '#4c9436',
    iconAccent: '#70ba4f',
  },
  [ItemId.DryGrass]: {
    id: ItemId.DryGrass,
    name: 'Засохшая трава',
    description: 'Сухой блеклый пучок травы из Пустоши.',
    stackSize: 64,
    placeBlock: BlockId.DryGrass,
    iconColor: '#7c6540',
    iconAccent: '#b09668',
  },
  [ItemId.LongGrass]: {
    id: ItemId.LongGrass,
    name: 'Высокая трава',
    description: 'Высокий луговой куст травы. Ставится на землю или дёрн.',
    stackSize: 64,
    placeBlock: BlockId.LongGrass,
    iconColor: '#3d7d2c',
    iconAccent: '#84cc16',
  },
  [ItemId.WildFlower]: {
    id: ItemId.WildFlower,
    name: 'Цветы',
    description: 'Яркий дикий цветок для украшения полян и усадьбы.',
    stackSize: 64,
    placeBlock: BlockId.WildFlower,
    iconColor: '#facc15',
    iconAccent: '#fb7185',
  },
  [ItemId.InfectedOrchid]: {
    id: ItemId.InfectedOrchid,
    name: 'Заражённая орхидея',
    description: 'Редкий светящийся цветок, растущий только в заражённом лесу.',
    stackSize: 64,
    placeBlock: BlockId.InfectedOrchid,
    iconColor: '#a855f7',
    iconAccent: '#f472b6',
  },
  [ItemId.SporeLily]: {
    id: ItemId.SporeLily,
    name: 'Споровая лилия',
    description: 'Экзотическая лилия со светящимся споровым бутоном из заражённого леса.',
    stackSize: 64,
    placeBlock: BlockId.SporeLily,
    iconColor: '#7e22ce',
    iconAccent: '#e879f9',
  },
  [ItemId.FrostBell]: {
    id: ItemId.FrostBell,
    name: 'Морозный колокольчик',
    description: 'Хрупкий ледяной цветок, встречающийся исключительно в тундре.',
    stackSize: 64,
    placeBlock: BlockId.FrostBell,
    iconColor: '#38bdf8',
    iconAccent: '#e0f2fe',
  },
  [ItemId.ArcticCotton]: {
    id: ItemId.ArcticCotton,
    name: 'Арктическая пушица',
    description: 'Пушистый северный цветок, растущий на мёрзлых просторах тундры.',
    stackSize: 64,
    placeBlock: BlockId.ArcticCotton,
    iconColor: '#f8fafc',
    iconAccent: '#cbd5e1',
  },
  [ItemId.TaigaFireweed]: {
    id: ItemId.TaigaFireweed,
    name: 'Таёжный иван-чай',
    description: 'Высокий медоносный цветок с ярким соцветием из северной тайги.',
    stackSize: 64,
    placeBlock: BlockId.TaigaFireweed,
    iconColor: '#ec4899',
    iconAccent: '#f9a8d4',
  },
  [ItemId.BorealSnowdrop]: {
    id: ItemId.BorealSnowdrop,
    name: 'Северный подснежник',
    description: 'Нежный белоснежный цветок с голубой сердцевиной, растущий в тайге.',
    stackSize: 64,
    placeBlock: BlockId.BorealSnowdrop,
    iconColor: '#f1f5f9',
    iconAccent: '#67e8f9',
  },
  [ItemId.AloeBush]: {
    id: ItemId.AloeBush,
    name: 'Куст алоэ',
    description: 'Суккулентный куст алоэ. Ставится на песок, дёрн или землю.',
    stackSize: 64,
    placeBlock: BlockId.AloeBush,
    iconColor: '#16a34a',
    iconAccent: '#86efac',
  },
  [ItemId.Succulent]: {
    id: ItemId.Succulent,
    name: 'Суккулент',
    description: 'Крупный пустынный суккулент из Красной пустыни. Можно посадить на песок или переработать в крем от жары.',
    stackSize: 64,
    placeBlock: BlockId.Succulent,
    iconColor: '#15803d',
    iconAccent: '#84cc16',
  },
  [ItemId.CoalOreBlock]: {
    id: ItemId.CoalOreBlock,
    name: 'Угольная руда',
    description: 'Рудный блок с залежами каменного угля.',
    stackSize: 64,
    placeBlock: BlockId.CoalOre,
    iconColor: '#6b7078',
    iconAccent: '#18181b',
  },
  [ItemId.IronOreBlock]: {
    id: ItemId.IronOreBlock,
    name: 'Железная руда (блок)',
    description: 'Рудный блок с вкраплениями железной руды.',
    stackSize: 64,
    placeBlock: BlockId.IronOre,
    iconColor: '#6b7078',
    iconAccent: '#d69e72',
  },
  [ItemId.SulfurOreBlock]: {
    id: ItemId.SulfurOreBlock,
    name: 'Серная руда',
    description: 'Глубинный рудный блок с кристаллами серы.',
    stackSize: 64,
    placeBlock: BlockId.SulfurOre,
    iconColor: '#6b7078',
    iconAccent: '#eab308',
  },
  [ItemId.Coconut]: {
    id: ItemId.Coconut,
    name: 'Кокос',
    description: 'Тропический плод с прибрежной пальмы. Восстанавливает +2 голода.',
    stackSize: 32,
    edible: { heal: 0, hunger: 2 },
    iconColor: '#5c381f',
    iconAccent: '#f5f0e6',
  },
  [ItemId.WheatSeeds]: {
    id: ItemId.WheatSeeds,
    name: 'Семена пшеницы',
    description: 'Сажаются ПКМ только на увлажнённую вспаханную землю (рядом с водой). Проходят 5 стадий роста.',
    stackSize: 64,
    iconColor: '#84cc16',
    iconAccent: '#d9f99d',
  },
  [ItemId.Wheat]: {
    id: ItemId.Wheat,
    name: 'Пшеница',
    description: 'Спелые золотые колосья. Используется для выпечки хлеба и создания пугала.',
    stackSize: 64,
    iconColor: '#eab308',
    iconAccent: '#fef08a',
  },
  [ItemId.Bread]: {
    id: ItemId.Bread,
    name: 'Хлеб',
    description: 'Свежая румяная буханка (+10 голода, без насыщения). Печётся на верстаке 1 ур. из пшеницы и воды.',
    stackSize: 16,
    edible: { heal: 0, hunger: 10 },
    iconColor: '#b45309',
    iconAccent: '#fcd34d',
  },
  [ItemId.AloeResin]: {
    id: ItemId.AloeResin,
    name: 'Смола алоэ',
    description: 'Целебный сок с кустов алоэ на архипелагах. Нужен для лечебной мази.',
    stackSize: 32,
    iconColor: '#16a34a',
    iconAccent: '#bbf7d0',
  },
  [ItemId.Bandage]: {
    id: ItemId.Bandage,
    name: 'Бинт',
    description: 'ПКМ (удерж. 2с): накладывает повязку и лечит +3 ХП за 6 сек (эффект суммируется).',
    stackSize: 16,
    iconColor: '#f5f5f4',
    iconAccent: '#e11d48',
  },
  [ItemId.HealingSalve]: {
    id: ItemId.HealingSalve,
    name: 'Лечебная мазь',
    description: 'ПКМ (удерж. 2с): наносит мазь алоэ и мгновенно восстанавливает +5 ХП.',
    stackSize: 16,
    iconColor: '#22c55e',
    iconAccent: '#fef08a',
  },
  [ItemId.HeatCream]: {
    id: ItemId.HeatCream,
    name: 'Крем от жары',
    description: 'ПКМ: наносит охлаждающий крем из суккулента и защищает от жары на +10°C в течение 4 минут.',
    stackSize: 16,
    iconColor: '#38bdf8',
    iconAccent: '#bbf7d0',
  },
  [ItemId.CookedMushroom]: {
    id: ItemId.CookedMushroom,
    name: 'Жареный гриб',
    description: 'Ароматный печёный гриб из печи (+4 голода).',
    stackSize: 32,
    edible: { heal: 0, hunger: 4 },
    iconColor: '#78350f',
    iconAccent: '#fbbf24',
  },
  [ItemId.RawMeat]: {
    id: ItemId.RawMeat,
    name: 'Сырое мясо',
    description: 'Добыча с кролика, кабана или мыши (+3 голода). Лучше пожарить в печи.',
    stackSize: 32,
    edible: { heal: 0, hunger: 3 },
    iconColor: '#e11d48',
    iconAccent: '#fecdd3',
  },
  [ItemId.CookedMeat]: {
    id: ItemId.CookedMeat,
    name: 'Приготовленное мясо',
    description: 'Сытное мясо (+6 голода, +1 ХП). Если переесть, даёт эффект Насыщения.',
    stackSize: 32,
    edible: { heal: 1, hunger: 6, saturationSeconds: 30 },
    iconColor: '#9a3412',
    iconAccent: '#fdba74',
  },
  [ItemId.RawCrabMeat]: {
    id: ItemId.RawCrabMeat,
    name: 'Сырое мясо краба',
    description: 'Свежее мясо краба с побережья (+3 голода). В печи становится деликатесом.',
    stackSize: 32,
    edible: { heal: 0, hunger: 3 },
    iconColor: '#fb7185',
    iconAccent: '#fff1f2',
  },
  [ItemId.CookedCrabMeat]: {
    id: ItemId.CookedCrabMeat,
    name: 'Жареное мясо краба',
    description: 'Нежное прожаренное крабовое мясо (+6 голода, +1 ХП, Насыщение при переедании).',
    stackSize: 32,
    edible: { heal: 1, hunger: 6, saturationSeconds: 30 },
    iconColor: '#ea580c',
    iconAccent: '#fef3c7',
  },
  [ItemId.RawOrcMeat]: {
    id: ItemId.RawOrcMeat,
    name: 'Сырое мясо орка',
    description: 'В сыром виде вредно (-2 ХП, +3 голода), но в печи становится ценным блюдом или используется у Алтаря.',
    stackSize: 32,
    edible: { heal: -2, hunger: 3 },
    iconColor: '#65a30d',
    iconAccent: '#991b1b',
  },
  [ItemId.CookedOrcMeat]: {
    id: ItemId.CookedOrcMeat,
    name: 'Приготовленное мясо орка',
    description: 'Восстанавливает +2 ХП и голод (+7). При переедании надолго даёт Насыщение.',
    stackSize: 32,
    edible: { heal: 2, hunger: 7, saturationSeconds: 60 },
    iconColor: '#3f6212',
    iconAccent: '#fcd34d',
  },
  [ItemId.OctopusTentacle]: {
    id: ItemId.OctopusTentacle,
    name: 'Щупальце осьминога',
    description: 'Морской деликатес с Гигантского осьминога. Восстанавливает 8 ед. голода и даёт Насыщение на 75 секунд.',
    stackSize: 32,
    edible: { heal: 1, hunger: 8, saturationSeconds: 75 },
    iconColor: '#4c1d95',
    iconAccent: '#e879f9',
  },
  [ItemId.CookedSeaweed]: {
    id: ItemId.CookedSeaweed,
    name: 'Жареные водоросли',
    description: 'Хрустящие запечённые водоросли из печи (+2.5 голода).',
    stackSize: 32,
    edible: { heal: 0, hunger: 2.5 },
    iconColor: '#166534',
    iconAccent: '#86efac',
  },
  [ItemId.Hide]: {
    id: ItemId.Hide,
    name: 'Шкура',
    description: 'Шкура лесного зверя для пошива одежды и брони.',
    stackSize: 64,
    iconColor: '#926239',
    iconAccent: '#c48f5a',
  },
  [ItemId.ToughHide]: {
    id: ItemId.ToughHide,
    name: 'Прочная шкура',
    description: 'Толстая медвежья или орочья шкура для крепкой брони.',
    stackSize: 64,
    iconColor: '#4a3222',
    iconAccent: '#7c553b',
  },
  [ItemId.TigerHide]: {
    id: ItemId.TigerHide,
    name: 'Шкура тигра',
    description: 'Редкая полосатая шкура Амурского тигра из заснеженной пещеры тундры.',
    stackSize: 32,
    iconColor: '#ea580c',
    iconAccent: '#18181b',
  },
  [ItemId.Sinew]: {
    id: ItemId.Sinew,
    name: 'Сухожилие',
    description: 'Основа костяных инструментов и нитей (1 сухожилие = 4 нити).',
    stackSize: 64,
    iconColor: '#e7e5e4',
    iconAccent: '#d6d3d1',
  },
  [ItemId.Fat]: {
    id: ItemId.Fat,
    name: 'Жир',
    description: 'Ценный животный жир с кабана, орка, бурого медведя и верблюда.',
    stackSize: 64,
    iconColor: '#fef08a',
    iconAccent: '#fde047',
  },
  [ItemId.ScorpionStinger]: {
    id: ItemId.ScorpionStinger,
    name: 'Жало скорпиона',
    description: 'Ядовитый трофей Чёрного скорпиона (10% шанс). 4 жала добавляют оружию и луку яд на столе кузнеца.',
    stackSize: 32,
    iconColor: '#18181b',
    iconAccent: '#a3e635',
  },
  [ItemId.Chitin]: {
    id: ItemId.Chitin,
    name: 'Хитин',
    description: 'Прочный панцирный материал с крабов и пещерных пауков. 10 хитина = 1 хитиновая ткань.',
    stackSize: 64,
    iconColor: '#3f3f46',
    iconAccent: '#7c2d12',
  },
  [ItemId.ChitinCloth]: {
    id: ItemId.ChitinCloth,
    name: 'Хитиновая ткань',
    description: 'Улучшает верстак и сундук до 2-го ур., чинит броню на столе кузнеца (+20% прочности) и нужна для резака.',
    stackSize: 64,
    iconColor: '#52525b',
    iconAccent: '#f59e0b',
  },
  [ItemId.ChitinPlate]: {
    id: ItemId.ChitinPlate,
    name: 'Хитиновая пластина',
    description: 'Редкая броневая пластина с Короля крабов. Нужна для создания хитиновой брони на верстаке 3 ур.',
    stackSize: 32,
    iconColor: '#9a3412',
    iconAccent: '#fbbf24',
  },
  [ItemId.Cellulose]: {
    id: ItemId.Cellulose,
    name: 'Целлюлоза',
    description: 'Древесное волокно из измельчителя. Основа для бинтов и книг.',
    stackSize: 64,
    iconColor: '#f5f5f4',
    iconAccent: '#d6d3d1',
  },
  [ItemId.Book]: {
    id: ItemId.Book,
    name: 'Книга',
    description: 'Записная книга с заметками, оглавлением и подписью. Можно навсегда запечатать (ЛКМ в инвентаре или ПКМ в руке).',
    stackSize: 1,
    iconColor: '#7c2d12',
    iconAccent: '#fef3c7',
  },
  [ItemId.AnglerLantern]: {
    id: ItemId.AnglerLantern,
    name: 'Фонарик удильщика',
    description: 'Редкий биолюминесцентный трофей удильщика (5% шанс). Нужен для шахтёрской каски.',
    stackSize: 16,
    iconColor: '#0ea5e9',
    iconAccent: '#fef08a',
  },
  [ItemId.Aquamarine]: {
    id: ItemId.Aquamarine,
    name: 'Аквамарин',
    description: 'Редкий морской самоцвет, добыча с босса Короля крабов. Нужен для амулета дыхания.',
    stackSize: 16,
    iconColor: '#06b6d4',
    iconAccent: '#cffafe',
  },
  [ItemId.DeathAmethyst]: {
    id: ItemId.DeathAmethyst,
    name: 'Аметист смерти',
    description: 'Тёмно-фиолетовый кристалл с босса Лича. Основа для браслета смерти.',
    stackSize: 16,
    iconColor: '#581c87',
    iconAccent: '#c084fc',
  },
  [ItemId.GluttonyEmerald]: {
    id: ItemId.GluttonyEmerald,
    name: 'Изумруд обжорства',
    description: 'Редкий самоцвет с босса Матери гоблинов. Основа для Кольца подкрепления.',
    stackSize: 16,
    iconColor: '#059669',
    iconAccent: '#6ee7b7',
  },
  [ItemId.Arrow]: {
    id: ItemId.Arrow,
    name: 'Костяная стрела',
    description: 'Костяная стрела (урон 1–5 ХП). Выпадает со скелетов или создаётся на верстаке 1 ур.',
    stackSize: 64,
    iconColor: '#e7e5e4',
    iconAccent: '#92400e',
  },
  [ItemId.MetalArrow]: {
    id: ItemId.MetalArrow,
    name: 'Металлическая стрела',
    description: 'Тяжёлая металлическая стрела (повышенный урон 2–7.5 ХП). Создаётся на верстаке 2 ур.',
    stackSize: 64,
    iconColor: '#cbd5e1',
    iconAccent: '#475569',
  },
  [ItemId.Tusk]: {
    id: ItemId.Tusk,
    name: 'Бивень кабана',
    description: 'Редкий трофей кабана (10% шанс).',
    stackSize: 64,
    iconColor: '#fef9c3',
    iconAccent: '#fde047',
  },
  [ItemId.Fang]: {
    id: ItemId.Fang,
    name: 'Клык вожака',
    description: 'Трофей вожака волчьей стаи (25% шанс).',
    stackSize: 64,
    iconColor: '#f8fafc',
    iconAccent: '#cbd5e1',
  },
  [ItemId.Claws]: {
    id: ItemId.Claws,
    name: 'Когти медведя',
    description: 'Редкий трофей медведя (25% шанс).',
    stackSize: 64,
    iconColor: '#3f3f46',
    iconAccent: '#a1a1aa',
  },
  [ItemId.InfectedSkull]: {
    id: ItemId.InfectedSkull,
    name: 'Заражённый череп',
    description: 'Редкий трофей босса Лича. Используется в столе кузнеца для заражённого железа.',
    stackSize: 64,
    iconColor: '#c084fc',
    iconAccent: '#581c87',
  },
  [ItemId.Essence]: {
    id: ItemId.Essence,
    name: 'Эссенция',
    description: 'Редкая сияющая эссенция пустыни из сундуков РТ и скарабеев (5% шанс).',
    stackSize: 64,
    iconColor: '#38bdf8',
    iconAccent: '#f0abfc',
  },
  [ItemId.PoisonGland]: {
    id: ItemId.PoisonGland,
    name: 'Ядовитая железа',
    description: 'Редкий ядовитый орган Токара (10% шанс).',
    stackSize: 32,
    iconColor: '#65a30d',
    iconAccent: '#bef264',
  },
  [ItemId.ResourceSack]: {
    id: ItemId.ResourceSack,
    name: 'Мешок с ресурсами',
    description: 'Редкая добыча гоблинов и затонувших кораблей. Нажмите ЛКМ в инвентаре, чтобы открыть и получить серебро и ресурсы.',
    stackSize: 16,
    iconColor: '#a16207',
    iconAccent: '#facc15',
  },
  [ItemId.ClamShell]: {
    id: ItemId.ClamShell,
    name: 'Панцирь моллюска',
    description: 'Крепкая створка гигантского моллюска с морского дна и из затонувших кораблей.',
    stackSize: 32,
    iconColor: '#d8b4fe',
    iconAccent: '#e2e8f0',
  },
  [ItemId.Pearl]: {
    id: ItemId.Pearl,
    name: 'Жемчуг',
    description: 'Редкая океанская жемчужина с гигантского моллюска (5%) или из затонувших кораблей (20%).',
    stackSize: 32,
    iconColor: '#f8fafc',
    iconAccent: '#bae6fd',
  },
  [ItemId.SeaSapphire]: {
    id: ItemId.SeaSapphire,
    name: 'Морской Сапфир',
    description: 'Драгоценный кристалл пучины с босса Гигантского осьминога. Используется на верстаке 2 ур. для создания Морских серёг.',
    stackSize: 16,
    iconColor: '#0369a1',
    iconAccent: '#38bdf8',
  },
  [ItemId.OctopusEye]: {
    id: ItemId.OctopusEye,
    name: 'Глаз осьминога',
    description: 'Редкий трофей Гигантского осьминога. 2 глаза соединяются с Луком, чтобы подсвечивать мобов в радиусе 10 блоков.',
    stackSize: 16,
    iconColor: '#0e7490',
    iconAccent: '#fde047',
  },
  [ItemId.CoralPink]: {
    id: ItemId.CoralPink,
    name: 'Розовый коралл',
    description: 'Яркий рифовый коралл со дна Тёплого океана.',
    stackSize: 64,
    placeBlock: BlockId.CoralPink,
    iconColor: '#ec4899',
    iconAccent: '#fbcfe8',
  },
  [ItemId.CoralCyan]: {
    id: ItemId.CoralCyan,
    name: 'Бирюзовый коралл',
    description: 'Сияющий рифовый коралл со дна Тёплого океана.',
    stackSize: 64,
    placeBlock: BlockId.CoralCyan,
    iconColor: '#06b6d4',
    iconAccent: '#cffafe',
  },
  [ItemId.CoralYellow]: {
    id: ItemId.CoralYellow,
    name: 'Жёлтый коралл',
    description: 'Золотистый рифовый коралл со дна Тёплого океана.',
    stackSize: 64,
    placeBlock: BlockId.CoralYellow,
    iconColor: '#eab308',
    iconAccent: '#fef08a',
  },
  [ItemId.CoralPurple]: {
    id: ItemId.CoralPurple,
    name: 'Фиолетовый коралл',
    description: 'Глубоководный рифовый коралл со дна Тёплого океана.',
    stackSize: 64,
    placeBlock: BlockId.CoralPurple,
    iconColor: '#9333ea',
    iconAccent: '#e9d5ff',
  },
  [ItemId.CoralOrange]: {
    id: ItemId.CoralOrange,
    name: 'Оранжевый коралл',
    description: 'Огненный рифовый коралл со дна Тёплого океана.',
    stackSize: 64,
    placeBlock: BlockId.CoralOrange,
    iconColor: '#f97316',
    iconAccent: '#fed7aa',
  },
  [ItemId.OctopusAltarPillar]: {
    id: ItemId.OctopusAltarPillar,
    name: 'Колонна осьминога',
    description: 'Древняя каменная колонна осьминожьего алтаря.',
    stackSize: 64,
    placeBlock: BlockId.OctopusAltarPillar,
    iconColor: '#334155',
    iconAccent: '#0ea5e9',
  },
  [ItemId.OctopusNest]: {
    id: ItemId.OctopusNest,
    name: 'Гнездо осьминогов',
    description: 'Основание гнезда осьминожьего алтаря.',
    stackSize: 64,
    placeBlock: BlockId.OctopusNest,
    iconColor: '#164e63',
    iconAccent: '#22d3ee',
  },
  [ItemId.OctopusEgg]: {
    id: ItemId.OctopusEgg,
    name: 'Яйцо осьминога',
    description: 'Таинственное яйцо в центре алтаря. Разбейте его под водой, чтобы призвать Гигантского осьминога.',
    stackSize: 16,
    placeBlock: BlockId.OctopusEgg,
    iconColor: '#155e75',
    iconAccent: '#c084fc',
  },
  [ItemId.SpawnRabbit]: {
    id: ItemId.SpawnRabbit,
    name: 'Сфера - Кролик',
    description: 'Сфера призыва (ПКМ по земле, чтобы призвать кролика).',
    stackSize: 64,
    spawnMobType: 'rabbit',
    iconColor: '#e7e0d3',
    iconAccent: '#f472b6',
  },
  [ItemId.SpawnInfectedRabbit]: {
    id: ItemId.SpawnInfectedRabbit,
    name: 'Сфера - Заражённый кролик',
    description: 'Сфера призыва (ПКМ по земле, чтобы призвать заражённого кролика).',
    stackSize: 64,
    spawnMobType: 'infected_rabbit',
    iconColor: '#2e1065',
    iconAccent: '#ec4899',
  },
  [ItemId.SpawnBoar]: {
    id: ItemId.SpawnBoar,
    name: 'Сфера - Кабан',
    description: 'Сфера призыва (ПКМ по земле, чтобы призвать кабана).',
    stackSize: 64,
    spawnMobType: 'boar',
    iconColor: '#784e32',
    iconAccent: '#fef3c7',
  },
  [ItemId.SpawnWolf]: {
    id: ItemId.SpawnWolf,
    name: 'Сфера - Волк',
    description: 'Сфера призыва (ПКМ по земле, чтобы призвать волка).',
    stackSize: 64,
    spawnMobType: 'wolf',
    iconColor: '#8e939c',
    iconAccent: '#f59e0b',
  },
  [ItemId.SpawnBear]: {
    id: ItemId.SpawnBear,
    name: 'Сфера - Медведь',
    description: 'Сфера призыва (ПКМ по земле, чтобы призвать медведя).',
    stackSize: 64,
    spawnMobType: 'bear',
    iconColor: '#452b1c',
    iconAccent: '#ef4444',
  },
  [ItemId.SpawnFox]: {
    id: ItemId.SpawnFox,
    name: 'Сфера - Лиса',
    description: 'Сфера призыва (ПКМ по земле, чтобы призвать лису).',
    stackSize: 64,
    spawnMobType: 'fox',
    iconColor: '#ea580c',
    iconAccent: '#fef3c7',
  },
  [ItemId.SpawnBrownBear]: {
    id: ItemId.SpawnBrownBear,
    name: 'Сфера - Бурый медведь',
    description: 'Сфера призыва (ПКМ по земле, чтобы призвать бурого медведя из тундры).',
    stackSize: 64,
    spawnMobType: 'brown_bear',
    iconColor: '#2b1910',
    iconAccent: '#f97316',
  },
  [ItemId.SpawnAmurTiger]: {
    id: ItemId.SpawnAmurTiger,
    name: 'Сфера - Амурский тигр',
    description: 'Сфера призыва (ПКМ по земле, чтобы призвать Амурского тигра).',
    stackSize: 64,
    spawnMobType: 'amur_tiger',
    iconColor: '#f97316',
    iconAccent: '#18181b',
  },
  [ItemId.SpawnBlackScorpion]: {
    id: ItemId.SpawnBlackScorpion,
    name: 'Сфера - Чёрный скорпион',
    description: 'Сфера призыва (ПКМ по земле, чтобы призвать чёрного скорпиона).',
    stackSize: 64,
    spawnMobType: 'black_scorpion',
    iconColor: '#18181b',
    iconAccent: '#84cc16',
  },
  [ItemId.SpawnSolifuge]: {
    id: ItemId.SpawnSolifuge,
    name: 'Сфера - Сольпуга',
    description: 'Сфера призыва (ПКМ по земле, чтобы призвать сольпугу).',
    stackSize: 64,
    spawnMobType: 'solifuge',
    iconColor: '#d4a373',
    iconAccent: '#78350f',
  },
  [ItemId.SpawnCamel]: {
    id: ItemId.SpawnCamel,
    name: 'Сфера - Верблюд',
    description: 'Сфера призыва (ПКМ по земле, чтобы призвать пустынного верблюда).',
    stackSize: 64,
    spawnMobType: 'camel',
    iconColor: '#d97706',
    iconAccent: '#fef3c7',
  },
  [ItemId.SpawnJerboa]: {
    id: ItemId.SpawnJerboa,
    name: 'Сфера - Тушканчик',
    description: 'Сфера призыва (ПКМ по земле, чтобы призвать тушканчика).',
    stackSize: 64,
    spawnMobType: 'jerboa',
    iconColor: '#e9c46a',
    iconAccent: '#f4a261',
  },
  [ItemId.SpawnCoyote]: {
    id: ItemId.SpawnCoyote,
    name: 'Сфера - Койот',
    description: 'Сфера призыва (ПКМ по земле, чтобы призвать койота).',
    stackSize: 64,
    spawnMobType: 'coyote',
    iconColor: '#b08968',
    iconAccent: '#fde68a',
  },
  [ItemId.SpawnSkeletonGuard]: {
    id: ItemId.SpawnSkeletonGuard,
    name: 'Сфера - Скелет-страж',
    description: 'Сфера призыва (ПКМ по земле, чтобы призвать скелета-стража с мечом).',
    stackSize: 64,
    spawnMobType: 'skeleton_guard',
    iconColor: '#e7e5df',
    iconAccent: '#f43f5e',
  },
  [ItemId.SpawnSkeletonArcher]: {
    id: ItemId.SpawnSkeletonArcher,
    name: 'Сфера - Скелет-лучник',
    description: 'Сфера призыва (ПКМ по земле, чтобы призвать скелета-лучника).',
    stackSize: 64,
    spawnMobType: 'skeleton_archer',
    iconColor: '#d6d3cd',
    iconAccent: '#38bdf8',
  },
  [ItemId.SpawnSkeletonProspector]: {
    id: ItemId.SpawnSkeletonProspector,
    name: 'Сфера - Скелет-старатель',
    description: 'Сфера призыва (ПКМ по земле, чтобы призвать скелета-старателя).',
    stackSize: 64,
    spawnMobType: 'skeleton_prospector',
    iconColor: '#9ca3af',
    iconAccent: '#f59e0b',
  },
  [ItemId.SpawnCaveSpider]: {
    id: ItemId.SpawnCaveSpider,
    name: 'Сфера - Пещерный паук',
    description: 'Сфера призыва (ПКМ по земле, чтобы призвать пещерного паука).',
    stackSize: 64,
    spawnMobType: 'cave_spider',
    iconColor: '#18181b',
    iconAccent: '#dc2626',
  },
  [ItemId.SpawnOrc]: {
    id: ItemId.SpawnOrc,
    name: 'Сфера - Орк',
    description: 'Сфера призыва (ПКМ по земле, чтобы призвать могучего орка).',
    stackSize: 64,
    spawnMobType: 'orc',
    iconColor: '#4d7c32',
    iconAccent: '#f97316',
  },
  [ItemId.SpawnLich]: {
    id: ItemId.SpawnLich,
    name: 'Сфера - Лич',
    description: 'Сфера призыва (ПКМ по земле, чтобы призвать босса Лича).',
    stackSize: 64,
    spawnMobType: 'lich',
    iconColor: '#3b0764',
    iconAccent: '#c084fc',
  },
  [ItemId.SpawnLichHand]: {
    id: ItemId.SpawnLichHand,
    name: 'Сфера - Рука лича',
    description: 'Сфера призыва (ПКМ по земле, чтобы призвать костяную руку лича).',
    stackSize: 64,
    spawnMobType: 'lich_hand',
    iconColor: '#581c87',
    iconAccent: '#f0abfc',
  },
  [ItemId.SpawnProspectorGoblin]: {
    id: ItemId.SpawnProspectorGoblin,
    name: 'Сфера - Гоблин-старатель',
    description: 'Сфера призыва (ПКМ по земле, чтобы призвать гоблина-старателя).',
    stackSize: 64,
    spawnMobType: 'prospector_goblin',
    iconColor: '#5b7f3e',
    iconAccent: '#f59e0b',
  },
  [ItemId.SpawnBat]: {
    id: ItemId.SpawnBat,
    name: 'Сфера - Летучая мышь',
    description: 'Сфера призыва (ПКМ по земле, чтобы призвать летучую мышь).',
    stackSize: 64,
    spawnMobType: 'bat',
    iconColor: '#27272a',
    iconAccent: '#ef4444',
  },
  [ItemId.SpawnGoblinPeasant]: {
    id: ItemId.SpawnGoblinPeasant,
    name: 'Сфера - Гоблин-крестьянин',
    description: 'Сфера призыва (ПКМ по земле, чтобы призвать гоблина-крестьянина).',
    stackSize: 64,
    spawnMobType: 'goblin_peasant',
    iconColor: '#61893e',
    iconAccent: '#a16207',
  },
  [ItemId.SpawnGoblinHunter]: {
    id: ItemId.SpawnGoblinHunter,
    name: 'Сфера - Гоблин-охотник',
    description: 'Сфера призыва (ПКМ по земле, чтобы призвать гоблина-охотника с луком).',
    stackSize: 64,
    spawnMobType: 'goblin_hunter',
    iconColor: '#4d7332',
    iconAccent: '#d6b48a',
  },
  [ItemId.SpawnGoblinElder]: {
    id: ItemId.SpawnGoblinElder,
    name: 'Сфера - Гоблин-старейшина',
    description: 'Сфера призыва (ПКМ по земле, чтобы призвать гоблина-старейшину).',
    stackSize: 64,
    spawnMobType: 'goblin_elder',
    iconColor: '#3e6128',
    iconAccent: '#e2e8f0',
  },
  [ItemId.SpawnGoblinGuard]: {
    id: ItemId.SpawnGoblinGuard,
    name: 'Сфера - Гоблин-стражник',
    description: 'Сфера призыва (ПКМ по земле, чтобы призвать бронированного гоблина-стражника с копьём).',
    stackSize: 64,
    spawnMobType: 'goblin_guard',
    iconColor: '#4d7332',
    iconAccent: '#94a3b8',
  },
  [ItemId.SpawnGoblinMud]: {
    id: ItemId.SpawnGoblinMud,
    name: 'Сфера - Гоблин-грязевик',
    description: 'Сфера призыва (ПКМ по земле, чтобы призвать гоблина-грязевика в шляпе).',
    stackSize: 64,
    spawnMobType: 'goblin_mud',
    iconColor: '#5c4228',
    iconAccent: '#84cc16',
  },
  [ItemId.SpawnGoblinHelper]: {
    id: ItemId.SpawnGoblinHelper,
    name: 'Сфера - Гоблин-помощник',
    description: 'Сфера призыва (ПКМ по земле, чтобы призвать союзного гоблина-помощника с кинжалом).',
    stackSize: 64,
    spawnMobType: 'goblin_helper',
    iconColor: '#61893e',
    iconAccent: '#f8fafc',
  },
  [ItemId.SpawnGoblinMother]: {
    id: ItemId.SpawnGoblinMother,
    name: 'Сфера - Мать гоблинов',
    description: 'Сфера призыва (ПКМ по земле, чтобы призвать босса Мать гоблинов на троне).',
    stackSize: 64,
    spawnMobType: 'goblin_mother',
    iconColor: '#3f6212',
    iconAccent: '#ef4444',
  },
  [ItemId.SpawnCrab]: {
    id: ItemId.SpawnCrab,
    name: 'Сфера - Краб',
    description: 'Сфера призыва (ПКМ по земле, чтобы призвать прибрежного краба).',
    stackSize: 64,
    spawnMobType: 'crab',
    iconColor: '#dc2626',
    iconAccent: '#fca5a5',
  },
  [ItemId.SpawnSquid]: {
    id: ItemId.SpawnSquid,
    name: 'Сфера - Кальмар',
    description: 'Сфера призыва (ПКМ в океане, чтобы призвать кальмара).',
    stackSize: 64,
    spawnMobType: 'squid',
    iconColor: '#64748b',
    iconAccent: '#0f172a',
  },
  [ItemId.SpawnAnglerfish]: {
    id: ItemId.SpawnAnglerfish,
    name: 'Сфера - Удильщик',
    description: 'Сфера призыва (ПКМ на глубине океана, чтобы призвать удильщика).',
    stackSize: 64,
    spawnMobType: 'anglerfish',
    iconColor: '#1e293b',
    iconAccent: '#38bdf8',
  },
  [ItemId.SpawnKingCrab]: {
    id: ItemId.SpawnKingCrab,
    name: 'Сфера - Королевский краб',
    description: 'Сфера призыва (ПКМ по песку/воде, чтобы призвать босса Короля крабов).',
    stackSize: 64,
    spawnMobType: 'king_crab',
    iconColor: '#b91c1c',
    iconAccent: '#fbbf24',
  },
  [ItemId.SpawnGiantClam]: {
    id: ItemId.SpawnGiantClam,
    name: 'Сфера - Гигантский моллюск',
    description: 'Сфера призыва (ПКМ в океане, чтобы призвать гигантского моллюска).',
    stackSize: 64,
    spawnMobType: 'giant_clam',
    iconColor: '#a855f7',
    iconAccent: '#f8fafc',
  },
  [ItemId.SpawnShark]: {
    id: ItemId.SpawnShark,
    name: 'Сфера - Акула',
    description: 'Сфера призыва (ПКМ в океане, чтобы призвать акулу).',
    stackSize: 64,
    spawnMobType: 'shark',
    iconColor: '#475569',
    iconAccent: '#e2e8f0',
  },
  [ItemId.SpawnGiantOctopus]: {
    id: ItemId.SpawnGiantOctopus,
    name: 'Сфера - Гигантский осьминог',
    description: 'Сфера призыва (ПКМ в океане, чтобы призвать босса Гигантского осьминога).',
    stackSize: 64,
    spawnMobType: 'giant_octopus',
    iconColor: '#155e75',
    iconAccent: '#c084fc',
  },
  [ItemId.SpawnBabyOctopus]: {
    id: ItemId.SpawnBabyOctopus,
    name: 'Сфера - Осьминожек',
    description: 'Сфера призыва (ПКМ в океане, чтобы призвать маленького осьминожка).',
    stackSize: 64,
    spawnMobType: 'baby_octopus',
    iconColor: '#6d28d9',
    iconAccent: '#f0abfc',
  },
  [ItemId.SpawnKnightOctopus]: {
    id: ItemId.SpawnKnightOctopus,
    name: 'Сфера - Осьминожек-рыцарь',
    description: 'Сфера призыва (ПКМ в океане, чтобы призвать осьминожка-рыцаря в шлеме).',
    stackSize: 64,
    spawnMobType: 'knight_octopus',
    iconColor: '#64748b',
    iconAccent: '#67e8f9',
  },
  [ItemId.SpawnTokar]: {
    id: ItemId.SpawnTokar,
    name: 'Сфера - Токар',
    description: 'Сфера призыва (ПКМ по земле, чтобы призвать Токара).',
    stackSize: 64,
    spawnMobType: 'tokar',
    iconColor: '#9a3412',
    iconAccent: '#22d3ee',
  },
  [ItemId.SpawnRedVenomtooth]: {
    id: ItemId.SpawnRedVenomtooth,
    name: 'Сфера - Красный ядозуб',
    description: 'Сфера призыва (ПКМ по земле, чтобы призвать Красного ядозуба).',
    stackSize: 64,
    spawnMobType: 'red_venomtooth',
    iconColor: '#b91c1c',
    iconAccent: '#facc15',
  },
  [ItemId.SpawnScarab]: {
    id: ItemId.SpawnScarab,
    name: 'Сфера - Скарабей',
    description: 'Сфера призыва (ПКМ по земле, чтобы призвать Скарабея).',
    stackSize: 64,
    spawnMobType: 'scarab',
    iconColor: '#0284c7',
    iconAccent: '#fde047',
  },
  [ItemId.SpawnIrradiatedBoar]: {
    id: ItemId.SpawnIrradiatedBoar,
    name: 'Сфера - Облучённый кабан',
    description: 'Сфера призыва (ПКМ по земле, чтобы призвать Облучённого кабана).',
    stackSize: 64,
    spawnMobType: 'irradiated_boar',
    iconColor: '#3f3f46',
    iconAccent: '#84cc16',
  },
};

export interface BlockMeta {
  id: BlockId;
  name: string;
  hardness: number;
  requiredTool: 'none' | 'pickaxe' | 'shovel' | 'axe';
  solid: boolean;
  transparent: boolean;
  unbreakable?: boolean;
  dropItem?: ItemId;
}

export const BLOCKS: Record<BlockId, BlockMeta> = {
  [BlockId.Air]: { id: BlockId.Air, name: 'Воздух', hardness: 0, requiredTool: 'none', solid: false, transparent: true },
  [BlockId.Turf]: { id: BlockId.Turf, name: 'Дёрн', hardness: 0.7, requiredTool: 'none', solid: true, transparent: false, dropItem: ItemId.Turf },
  [BlockId.Dirt]: { id: BlockId.Dirt, name: 'Земля', hardness: 0.65, requiredTool: 'none', solid: true, transparent: false, dropItem: ItemId.Dirt },
  [BlockId.Stone]: { id: BlockId.Stone, name: 'Камень', hardness: 2.1, requiredTool: 'pickaxe', solid: true, transparent: false, dropItem: ItemId.Cobblestone },
  [BlockId.Bedrock]: { id: BlockId.Bedrock, name: 'Коренная порода', hardness: 9999, requiredTool: 'pickaxe', solid: true, transparent: false, unbreakable: true },
  [BlockId.WoodLog]: { id: BlockId.WoodLog, name: 'Бревно', hardness: 1.3, requiredTool: 'none', solid: true, transparent: false, dropItem: ItemId.WoodLog },
  [BlockId.Leaves]: { id: BlockId.Leaves, name: 'Листва', hardness: 0.28, requiredTool: 'none', solid: true, transparent: true, dropItem: ItemId.Leaves },
  [BlockId.CoalOre]: { id: BlockId.CoalOre, name: 'Угольная руда', hardness: 2.2, requiredTool: 'pickaxe', solid: true, transparent: false, dropItem: ItemId.Coal },
  [BlockId.IronOre]: { id: BlockId.IronOre, name: 'Железная руда', hardness: 2.8, requiredTool: 'pickaxe', solid: true, transparent: false, dropItem: ItemId.IronOre },
  [BlockId.Sand]: { id: BlockId.Sand, name: 'Песок', hardness: 0.8, requiredTool: 'shovel', solid: true, transparent: false, dropItem: ItemId.Sand },
  [BlockId.Water]: { id: BlockId.Water, name: 'Вода', hardness: 9999, requiredTool: 'none', solid: false, transparent: true, unbreakable: true },
  [BlockId.Planks]: { id: BlockId.Planks, name: 'Доски', hardness: 1.0, requiredTool: 'none', solid: true, transparent: false, dropItem: ItemId.Planks },
  [BlockId.Cobblestone]: { id: BlockId.Cobblestone, name: 'Булыжник', hardness: 1.9, requiredTool: 'pickaxe', solid: true, transparent: false, dropItem: ItemId.Cobblestone },
  [BlockId.Workbench]: { id: BlockId.Workbench, name: 'Рабочий стол', hardness: 1.1, requiredTool: 'none', solid: true, transparent: false, dropItem: ItemId.Workbench },
  [BlockId.Furnace]: { id: BlockId.Furnace, name: 'Печка', hardness: 1.9, requiredTool: 'pickaxe', solid: true, transparent: false, dropItem: ItemId.Furnace },
  [BlockId.ImprovedFurnace]: { id: BlockId.ImprovedFurnace, name: 'Улучшенная печь', hardness: 2.3, requiredTool: 'pickaxe', solid: true, transparent: false, dropItem: ItemId.ImprovedFurnace },
  [BlockId.ClayBlock]: { id: BlockId.ClayBlock, name: 'Глина', hardness: 0.75, requiredTool: 'none', solid: true, transparent: false, dropItem: ItemId.Clay },
  [BlockId.RawBrick]: { id: BlockId.RawBrick, name: 'Сырой кирпич', hardness: 0.55, requiredTool: 'none', solid: true, transparent: false, dropItem: ItemId.RawBrick },
  [BlockId.DriedBrick]: { id: BlockId.DriedBrick, name: 'Готовый кирпич', hardness: 1.1, requiredTool: 'none', solid: true, transparent: false, dropItem: ItemId.DriedBrick },
  [BlockId.Glass]: { id: BlockId.Glass, name: 'Стекло', hardness: 0.4, requiredTool: 'none', solid: true, transparent: true, dropItem: ItemId.Glass },
  [BlockId.Torch]: { id: BlockId.Torch, name: 'Факел', hardness: 0.15, requiredTool: 'none', solid: false, transparent: true, dropItem: ItemId.Torch },
  [BlockId.EdibleMushroom]: { id: BlockId.EdibleMushroom, name: 'Съедобный гриб', hardness: 0.18, requiredTool: 'none', solid: false, transparent: true, dropItem: ItemId.EdibleMushroom },
  [BlockId.PoisonMushroom]: { id: BlockId.PoisonMushroom, name: 'Ядовитый гриб', hardness: 0.18, requiredTool: 'none', solid: false, transparent: true, dropItem: ItemId.PoisonMushroom },
  [BlockId.BerryBushRipe]: { id: BlockId.BerryBushRipe, name: 'Ягодный куст', hardness: 0.35, requiredTool: 'none', solid: false, transparent: true },
  [BlockId.BerryBushEmpty]: { id: BlockId.BerryBushEmpty, name: 'Куст (созревает)', hardness: 0.35, requiredTool: 'none', solid: false, transparent: true },
  [BlockId.BerryBushSapling]: { id: BlockId.BerryBushSapling, name: 'Саженец ягодного куста', hardness: 0.25, requiredTool: 'none', solid: false, transparent: true },
  [BlockId.TallGrass]: { id: BlockId.TallGrass, name: 'Лесная трава', hardness: 0.08, requiredTool: 'none', solid: false, transparent: true },
  [BlockId.WildFlower]: { id: BlockId.WildFlower, name: 'Лесной цветок', hardness: 0.08, requiredTool: 'none', solid: false, transparent: true, dropItem: ItemId.WildFlower },
  [BlockId.LongGrass]: { id: BlockId.LongGrass, name: 'Длинная трава', hardness: 0.1, requiredTool: 'none', solid: false, transparent: true },
  [BlockId.Chest]: { id: BlockId.Chest, name: 'Сундук', hardness: 1.0, requiredTool: 'none', solid: true, transparent: false, dropItem: ItemId.Chest },
  [BlockId.FlowingWater]: { id: BlockId.FlowingWater, name: 'Текущая вода', hardness: 9999, requiredTool: 'none', solid: false, transparent: true, unbreakable: true },
  [BlockId.InfectedTurf]: { id: BlockId.InfectedTurf, name: 'Заражённый дёрн', hardness: 0.8, requiredTool: 'none', solid: true, transparent: false, dropItem: ItemId.Dirt },
  [BlockId.InfectedWoodLog]: { id: BlockId.InfectedWoodLog, name: 'Заражённое бревно', hardness: 1.5, requiredTool: 'none', solid: true, transparent: false, dropItem: ItemId.WoodLog },
  [BlockId.InfectedLeaves]: { id: BlockId.InfectedLeaves, name: 'Заражённая листва', hardness: 0.3, requiredTool: 'none', solid: true, transparent: true, dropItem: ItemId.InfectedLeaves },
  [BlockId.InfectedMushroom]: { id: BlockId.InfectedMushroom, name: 'Заражённый гриб', hardness: 0.18, requiredTool: 'none', solid: false, transparent: true, dropItem: ItemId.InfectedMushroom },
  [BlockId.Altar]: { id: BlockId.Altar, name: 'Алтарь лича', hardness: 9999, requiredTool: 'pickaxe', solid: true, transparent: false, unbreakable: true },
  [BlockId.SmithingTable]: { id: BlockId.SmithingTable, name: 'Стол кузнеца', hardness: 1.4, requiredTool: 'pickaxe', solid: true, transparent: false, dropItem: ItemId.SmithingTable },
  [BlockId.MossyStone]: { id: BlockId.MossyStone, name: 'Замшелый камень', hardness: 2.0, requiredTool: 'pickaxe', solid: true, transparent: false, dropItem: ItemId.Cobblestone },
  [BlockId.CaveMoss]: { id: BlockId.CaveMoss, name: 'Пещерный мох', hardness: 0.2, requiredTool: 'none', solid: false, transparent: true },
  [BlockId.Dripstone]: { id: BlockId.Dripstone, name: 'Натёчный камень', hardness: 1.4, requiredTool: 'pickaxe', solid: true, transparent: true, dropItem: ItemId.Cobblestone },
  [BlockId.Gravel]: { id: BlockId.Gravel, name: 'Гравий', hardness: 0.75, requiredTool: 'shovel', solid: true, transparent: false, dropItem: ItemId.Gravel },
  [BlockId.Seaweed]: { id: BlockId.Seaweed, name: 'Водоросли', hardness: 0.12, requiredTool: 'none', solid: false, transparent: true, dropItem: ItemId.Seaweed },
  [BlockId.WoodLogX]: { id: BlockId.WoodLogX, name: 'Поваленное бревно', hardness: 1.3, requiredTool: 'none', solid: true, transparent: false, dropItem: ItemId.WoodLog },
  [BlockId.WoodLogZ]: { id: BlockId.WoodLogZ, name: 'Поваленное бревно', hardness: 1.3, requiredTool: 'none', solid: true, transparent: false, dropItem: ItemId.WoodLog },
  [BlockId.InfectedWoodLogX]: { id: BlockId.InfectedWoodLogX, name: 'Заражённое бревно', hardness: 1.5, requiredTool: 'none', solid: true, transparent: false, dropItem: ItemId.WoodLog },
  [BlockId.InfectedWoodLogZ]: { id: BlockId.InfectedWoodLogZ, name: 'Заражённое бревно', hardness: 1.5, requiredTool: 'none', solid: true, transparent: false, dropItem: ItemId.WoodLog },
  [BlockId.PalmLog]: { id: BlockId.PalmLog, name: 'Ствол пальмы', hardness: 1.25, requiredTool: 'none', solid: true, transparent: false, dropItem: ItemId.WoodLog },
  [BlockId.PalmLeaves]: { id: BlockId.PalmLeaves, name: 'Листва пальмы', hardness: 0.25, requiredTool: 'none', solid: true, transparent: true, dropItem: ItemId.PalmLeaves },
  [BlockId.CoconutCluster]: { id: BlockId.CoconutCluster, name: 'Кокос', hardness: 0.45, requiredTool: 'none', solid: false, transparent: true, dropItem: ItemId.Coconut },
  [BlockId.Boulder]: { id: BlockId.Boulder, name: 'Валун', hardness: 2.2, requiredTool: 'pickaxe', solid: true, transparent: true, dropItem: ItemId.Cobblestone },
  [BlockId.ThornySeaweed]: { id: BlockId.ThornySeaweed, name: 'Колючие водоросли', hardness: 0.2, requiredTool: 'none', solid: false, transparent: true, dropItem: ItemId.ThornySeaweed },
  [BlockId.BedSkull]: { id: BlockId.BedSkull, name: 'Череп на дне', hardness: 0.55, requiredTool: 'none', solid: false, transparent: true, dropItem: ItemId.Sinew },
  [BlockId.Totem]: { id: BlockId.Totem, name: 'Тотем', hardness: 2.2, requiredTool: 'pickaxe', solid: true, transparent: true },
  [BlockId.AloeBush]: { id: BlockId.AloeBush, name: 'Куст алоэ', hardness: 0.35, requiredTool: 'none', solid: false, transparent: true },
  [BlockId.CrabAltarClaw]: { id: BlockId.CrabAltarClaw, name: 'Клешня Короля крабов', hardness: 9999, requiredTool: 'pickaxe', solid: true, transparent: true, unbreakable: true },
  [BlockId.Grinder]: { id: BlockId.Grinder, name: 'Измельчитель', hardness: 1.5, requiredTool: 'none', solid: true, transparent: false, dropItem: ItemId.Grinder },
  [BlockId.Sign]: { id: BlockId.Sign, name: 'Табличка', hardness: 0.5, requiredTool: 'none', solid: false, transparent: true, dropItem: ItemId.Sign },
  [BlockId.SulfurOre]: { id: BlockId.SulfurOre, name: 'Серная руда', hardness: 2.6, requiredTool: 'pickaxe', solid: true, transparent: false, dropItem: ItemId.Sulfur },
  [BlockId.Mud]: { id: BlockId.Mud, name: 'Грязь', hardness: 0.55, requiredTool: 'shovel', solid: true, transparent: false, dropItem: ItemId.Mud },
  [BlockId.TilledSoilDry]: { id: BlockId.TilledSoilDry, name: 'Вспаханная земля', hardness: 0.55, requiredTool: 'shovel', solid: true, transparent: false, dropItem: ItemId.Dirt },
  [BlockId.TilledSoilWet]: { id: BlockId.TilledSoilWet, name: 'Увлажнённая грядка', hardness: 0.55, requiredTool: 'shovel', solid: true, transparent: false, dropItem: ItemId.Dirt },
  [BlockId.Wheat1]: { id: BlockId.Wheat1, name: 'Пшеница (ростки)', hardness: 0.08, requiredTool: 'none', solid: false, transparent: true, dropItem: ItemId.WheatSeeds },
  [BlockId.Wheat2]: { id: BlockId.Wheat2, name: 'Пшеница (стадия 2)', hardness: 0.08, requiredTool: 'none', solid: false, transparent: true, dropItem: ItemId.WheatSeeds },
  [BlockId.Wheat3]: { id: BlockId.Wheat3, name: 'Пшеница (стадия 3)', hardness: 0.08, requiredTool: 'none', solid: false, transparent: true, dropItem: ItemId.WheatSeeds },
  [BlockId.Wheat4]: { id: BlockId.Wheat4, name: 'Пшеница (стадия 4)', hardness: 0.08, requiredTool: 'none', solid: false, transparent: true, dropItem: ItemId.WheatSeeds },
  [BlockId.Wheat5]: { id: BlockId.Wheat5, name: 'Спелая пшеница', hardness: 0.1, requiredTool: 'none', solid: false, transparent: true, dropItem: ItemId.Wheat },
  [BlockId.WastelandLog]: { id: BlockId.WastelandLog, name: 'Сухое дерево', hardness: 1.0, requiredTool: 'none', solid: true, transparent: true, dropItem: ItemId.WoodLog },
  [BlockId.ThornyBush]: { id: BlockId.ThornyBush, name: 'Сухие заросли', hardness: 0.35, requiredTool: 'none', solid: false, transparent: true },
  [BlockId.ThornyBushSapling]: { id: BlockId.ThornyBushSapling, name: 'Саженец колючих кустов', hardness: 0.25, requiredTool: 'none', solid: false, transparent: true },
  [BlockId.TaigaTurf]: { id: BlockId.TaigaTurf, name: 'Дёрн тайги', hardness: 0.7, requiredTool: 'none', solid: true, transparent: false, dropItem: ItemId.TaigaTurf },
  [BlockId.TundraTurf]: { id: BlockId.TundraTurf, name: 'Дёрн тундры', hardness: 0.75, requiredTool: 'none', solid: true, transparent: false, dropItem: ItemId.TundraTurf },
  [BlockId.SnowBlock]: { id: BlockId.SnowBlock, name: 'Снег', hardness: 0.45, requiredTool: 'shovel', solid: true, transparent: false, dropItem: ItemId.SnowBlock },
  [BlockId.SnowLayer]: { id: BlockId.SnowLayer, name: 'Слой снега', hardness: 0.15, requiredTool: 'shovel', solid: false, transparent: true },
  [BlockId.SpruceLog]: { id: BlockId.SpruceLog, name: 'Бревно ели', hardness: 1.35, requiredTool: 'none', solid: true, transparent: false, dropItem: ItemId.SpruceLog },
  [BlockId.MossySpruceLog]: { id: BlockId.MossySpruceLog, name: 'Замшелое бревно ели', hardness: 1.35, requiredTool: 'none', solid: true, transparent: false, dropItem: ItemId.SpruceLog },
  [BlockId.SpruceLogX]: { id: BlockId.SpruceLogX, name: 'Поваленное бревно ели', hardness: 1.35, requiredTool: 'none', solid: true, transparent: false, dropItem: ItemId.SpruceLog },
  [BlockId.SpruceLogZ]: { id: BlockId.SpruceLogZ, name: 'Поваленное бревно ели', hardness: 1.35, requiredTool: 'none', solid: true, transparent: false, dropItem: ItemId.SpruceLog },
  [BlockId.MossySpruceLogX]: { id: BlockId.MossySpruceLogX, name: 'Замшелое поваленное бревно', hardness: 1.35, requiredTool: 'none', solid: true, transparent: false, dropItem: ItemId.SpruceLog },
  [BlockId.MossySpruceLogZ]: { id: BlockId.MossySpruceLogZ, name: 'Замшелое поваленное бревно', hardness: 1.35, requiredTool: 'none', solid: true, transparent: false, dropItem: ItemId.SpruceLog },
  [BlockId.SpruceLeaves]: { id: BlockId.SpruceLeaves, name: 'Хвоя ели', hardness: 0.28, requiredTool: 'none', solid: true, transparent: true, dropItem: ItemId.SpruceLeaves },
  [BlockId.BlackberryBushRipe]: { id: BlockId.BlackberryBushRipe, name: 'Колючая ежевика', hardness: 0.35, requiredTool: 'none', solid: false, transparent: true },
  [BlockId.BlackberryBushEmpty]: { id: BlockId.BlackberryBushEmpty, name: 'Куст ежевики (созревает)', hardness: 0.35, requiredTool: 'none', solid: false, transparent: true },
  [BlockId.BlackberryBushSapling]: { id: BlockId.BlackberryBushSapling, name: 'Саженец ежевики', hardness: 0.25, requiredTool: 'none', solid: false, transparent: true },
  [BlockId.Cactus]: { id: BlockId.Cactus, name: 'Кактус', hardness: 0.45, requiredTool: 'none', solid: true, transparent: true, dropItem: ItemId.Cactus },
  [BlockId.CactusFruit]: { id: BlockId.CactusFruit, name: 'Плод кактуса', hardness: 0.2, requiredTool: 'none', solid: false, transparent: true, dropItem: ItemId.CactusFruit },
  [BlockId.Ice]: { id: BlockId.Ice, name: 'Лёд', hardness: 0.55, requiredTool: 'pickaxe', solid: true, transparent: true, dropItem: ItemId.Ice },
  [BlockId.FragileIce]: { id: BlockId.FragileIce, name: 'Хрупкий лёд', hardness: 0.25, requiredTool: 'none', solid: true, transparent: true, dropItem: ItemId.FragileIce },
  [BlockId.DryGrass]: { id: BlockId.DryGrass, name: 'Засохшая трава', hardness: 0.08, requiredTool: 'none', solid: false, transparent: true },
  [BlockId.PineLog]: { id: BlockId.PineLog, name: 'Бревно сосны', hardness: 1.35, requiredTool: 'none', solid: true, transparent: false, dropItem: ItemId.PineLog },
  [BlockId.PineLogX]: { id: BlockId.PineLogX, name: 'Поваленное бревно сосны', hardness: 1.35, requiredTool: 'none', solid: true, transparent: false, dropItem: ItemId.PineLog },
  [BlockId.PineLogZ]: { id: BlockId.PineLogZ, name: 'Поваленное бревно сосны', hardness: 1.35, requiredTool: 'none', solid: true, transparent: false, dropItem: ItemId.PineLog },
  [BlockId.PineLeaves]: { id: BlockId.PineLeaves, name: 'Хвоя сосны', hardness: 0.28, requiredTool: 'none', solid: true, transparent: true, dropItem: ItemId.PineLeaves },
  [BlockId.CoralPink]: { id: BlockId.CoralPink, name: 'Розовый коралл', hardness: 0.3, requiredTool: 'none', solid: false, transparent: true, dropItem: ItemId.CoralPink },
  [BlockId.CoralCyan]: { id: BlockId.CoralCyan, name: 'Бирюзовый коралл', hardness: 0.3, requiredTool: 'none', solid: false, transparent: true, dropItem: ItemId.CoralCyan },
  [BlockId.CoralYellow]: { id: BlockId.CoralYellow, name: 'Жёлтый коралл', hardness: 0.3, requiredTool: 'none', solid: false, transparent: true, dropItem: ItemId.CoralYellow },
  [BlockId.CoralPurple]: { id: BlockId.CoralPurple, name: 'Фиолетовый коралл', hardness: 0.3, requiredTool: 'none', solid: false, transparent: true, dropItem: ItemId.CoralPurple },
  [BlockId.CoralOrange]: { id: BlockId.CoralOrange, name: 'Оранжевый коралл', hardness: 0.3, requiredTool: 'none', solid: false, transparent: true, dropItem: ItemId.CoralOrange },
  [BlockId.OctopusAltarPillar]: { id: BlockId.OctopusAltarPillar, name: 'Колонна осьминога', hardness: 3.0, requiredTool: 'pickaxe', solid: true, transparent: false, dropItem: ItemId.OctopusAltarPillar },
  [BlockId.OctopusNest]: { id: BlockId.OctopusNest, name: 'Гнездо осьминогов', hardness: 2.5, requiredTool: 'pickaxe', solid: true, transparent: false, dropItem: ItemId.OctopusNest },
  [BlockId.OctopusEgg]: { id: BlockId.OctopusEgg, name: 'Яйцо осьминога', hardness: 0.55, requiredTool: 'none', solid: true, transparent: true },
  [BlockId.InfectedOrchid]: { id: BlockId.InfectedOrchid, name: 'Заражённая орхидея', hardness: 0.08, requiredTool: 'none', solid: false, transparent: true, dropItem: ItemId.InfectedOrchid },
  [BlockId.SporeLily]: { id: BlockId.SporeLily, name: 'Споровая лилия', hardness: 0.08, requiredTool: 'none', solid: false, transparent: true, dropItem: ItemId.SporeLily },
  [BlockId.FrostBell]: { id: BlockId.FrostBell, name: 'Морозный колокольчик', hardness: 0.08, requiredTool: 'none', solid: false, transparent: true, dropItem: ItemId.FrostBell },
  [BlockId.ArcticCotton]: { id: BlockId.ArcticCotton, name: 'Арктическая пушица', hardness: 0.08, requiredTool: 'none', solid: false, transparent: true, dropItem: ItemId.ArcticCotton },
  [BlockId.TaigaFireweed]: { id: BlockId.TaigaFireweed, name: 'Таёжный иван-чай', hardness: 0.08, requiredTool: 'none', solid: false, transparent: true, dropItem: ItemId.TaigaFireweed },
  [BlockId.BorealSnowdrop]: { id: BlockId.BorealSnowdrop, name: 'Северный подснежник', hardness: 0.08, requiredTool: 'none', solid: false, transparent: true, dropItem: ItemId.BorealSnowdrop },
  [BlockId.OilLamp]: { id: BlockId.OilLamp, name: 'Масляная лампа', hardness: 0.25, requiredTool: 'none', solid: false, transparent: true, dropItem: ItemId.OilLamp },
  [BlockId.TigerRug]: { id: BlockId.TigerRug, name: 'Ковёр из шкуры тигра', hardness: 0.35, requiredTool: 'none', solid: false, transparent: true, dropItem: ItemId.TigerRug },
  [BlockId.RedSand]: { id: BlockId.RedSand, name: 'Красный песок', hardness: 0.85, requiredTool: 'shovel', solid: true, transparent: false, dropItem: ItemId.RedSand },
  [BlockId.RedRock]: { id: BlockId.RedRock, name: 'Красный камень', hardness: 2.2, requiredTool: 'pickaxe', solid: true, transparent: false, dropItem: ItemId.RedRock },
  [BlockId.Succulent]: { id: BlockId.Succulent, name: 'Суккулент', hardness: 0.3, requiredTool: 'none', solid: false, transparent: true, dropItem: ItemId.HeatCream },
};

export const RECIPES: Recipe[] = [
  {
    id: 'succulent_heat_cream',
    outputItem: ItemId.HeatCream,
    outputCount: 1,
    category: 'healing',
    station: 'inventory',
    craftSeconds: 1.0,
    ingredients: [{ itemId: ItemId.Succulent, count: 1 }],
    unlockResources: [ItemId.Succulent],
  },
  {
    id: 'planks',
    outputItem: ItemId.Planks,
    outputCount: 2,
    category: 'blocks',
    station: 'inventory',
    craftSeconds: 1.0,
    ingredients: [{ itemId: ItemId.WoodLog, count: 1 }],
    unlockResources: [ItemId.WoodLog],
  },
  {
    id: 'sticks',
    outputItem: ItemId.Sticks,
    outputCount: 4,
    category: 'materials',
    station: 'inventory',
    craftSeconds: 0.8,
    ingredients: [{ itemId: ItemId.Planks, count: 1 }],
    unlockResources: [ItemId.Planks, ItemId.WoodLog],
  },
  {
    id: 'thread',
    outputItem: ItemId.Thread,
    outputCount: 4,
    category: 'materials',
    station: 'inventory',
    craftSeconds: 1.0,
    ingredients: [{ itemId: ItemId.Sinew, count: 1 }],
    unlockResources: [ItemId.Sinew],
  },
  {
    id: 'workbench',
    outputItem: ItemId.Workbench,
    outputCount: 1,
    category: 'building',
    station: 'inventory',
    craftSeconds: 2.0,
    ingredients: [{ itemId: ItemId.Planks, count: 4 }],
    unlockResources: [ItemId.Planks, ItemId.WoodLog],
  },
  {
    id: 'chest',
    outputItem: ItemId.Chest,
    outputCount: 1,
    category: 'building',
    station: 'inventory',
    craftSeconds: 2.2,
    ingredients: [
      { itemId: ItemId.Thread, count: 4 },
      { itemId: ItemId.Planks, count: 16 },
    ],
    unlockResources: [ItemId.Planks, ItemId.Thread],
  },
  // Bone tools (Sinew + Sticks)
  {
    id: 'bone_blade',
    outputItem: ItemId.BoneBlade,
    outputCount: 1,
    category: 'combat',
    station: 'inventory',
    craftSeconds: 2.2,
    ingredients: [
      { itemId: ItemId.Sinew, count: 2 },
      { itemId: ItemId.Sticks, count: 10 },
    ],
    unlockResources: [ItemId.Sinew, ItemId.Sticks],
  },
  {
    id: 'bone_pickaxe',
    outputItem: ItemId.BonePickaxe,
    outputCount: 1,
    category: 'tools',
    station: 'inventory',
    craftSeconds: 2.4,
    ingredients: [
      { itemId: ItemId.Sinew, count: 2 },
      { itemId: ItemId.Sticks, count: 10 },
    ],
    unlockResources: [ItemId.Sinew, ItemId.Sticks],
  },
  {
    id: 'bone_axe',
    outputItem: ItemId.BoneAxe,
    outputCount: 1,
    category: 'tools',
    station: 'inventory',
    craftSeconds: 2.4,
    ingredients: [
      { itemId: ItemId.Sinew, count: 2 },
      { itemId: ItemId.Sticks, count: 10 },
    ],
    unlockResources: [ItemId.Sinew, ItemId.Sticks],
  },
  {
    id: 'bone_shovel',
    outputItem: ItemId.BoneShovel,
    outputCount: 1,
    category: 'tools',
    station: 'inventory',
    craftSeconds: 2.0,
    ingredients: [
      { itemId: ItemId.Sinew, count: 2 },
      { itemId: ItemId.Sticks, count: 10 },
    ],
    unlockResources: [ItemId.Sinew, ItemId.Sticks],
  },
  {
    id: 'bone_hoe',
    outputItem: ItemId.BoneHoe,
    outputCount: 1,
    category: 'tools',
    station: 'inventory',
    craftSeconds: 2.2,
    ingredients: [
      { itemId: ItemId.Sinew, count: 2 },
      { itemId: ItemId.Sticks, count: 10 },
    ],
    unlockResources: [ItemId.Sinew, ItemId.Sticks],
  },
  // Torches (4 sticks + 2 thread + 2 coal = 2 torches)
  {
    id: 'torch',
    outputItem: ItemId.Torch,
    outputCount: 2,
    category: 'blocks',
    station: 'inventory',
    craftSeconds: 1.5,
    ingredients: [
      { itemId: ItemId.Sticks, count: 4 },
      { itemId: ItemId.Thread, count: 2 },
      { itemId: ItemId.Coal, count: 2 },
    ],
    unlockResources: [ItemId.Coal, ItemId.Thread, ItemId.Sticks],
  },
  // Leather / Cloth Armor
  {
    id: 'cloth_hat',
    outputItem: ItemId.ClothHat,
    outputCount: 1,
    category: 'armor',
    station: 'inventory',
    craftSeconds: 2.5,
    ingredients: [
      { itemId: ItemId.Thread, count: 10 },
      { itemId: ItemId.Hide, count: 5 },
    ],
    unlockResources: [ItemId.Thread, ItemId.Hide],
  },
  {
    id: 'rags_chest',
    outputItem: ItemId.RagsChest,
    outputCount: 1,
    category: 'armor',
    station: 'inventory',
    craftSeconds: 3.5,
    ingredients: [
      { itemId: ItemId.Thread, count: 20 },
      { itemId: ItemId.Hide, count: 6 },
    ],
    unlockResources: [ItemId.Thread, ItemId.Hide],
  },
  {
    id: 'sack_pants',
    outputItem: ItemId.SackPants,
    outputCount: 1,
    category: 'armor',
    station: 'inventory',
    craftSeconds: 3.5,
    ingredients: [
      { itemId: ItemId.Thread, count: 24 },
      { itemId: ItemId.Hide, count: 5 },
    ],
    unlockResources: [ItemId.Thread, ItemId.Hide],
  },
  {
    id: 'felt_boots',
    outputItem: ItemId.FeltBoots,
    outputCount: 1,
    category: 'armor',
    station: 'inventory',
    craftSeconds: 2.8,
    ingredients: [
      { itemId: ItemId.Thread, count: 14 },
      { itemId: ItemId.Hide, count: 5 },
    ],
    unlockResources: [ItemId.Thread, ItemId.Hide],
  },
  {
    id: 'backpack',
    outputItem: ItemId.Backpack,
    outputCount: 1,
    category: 'armor',
    station: 'inventory',
    craftSeconds: 3.5,
    ingredients: [
      { itemId: ItemId.Thread, count: 30 },
      { itemId: ItemId.Hide, count: 8 },
    ],
    unlockResources: [ItemId.Thread, ItemId.Hide],
  },
  // Tough-hide Winter Armor Set
  {
    id: 'insulated_hat',
    outputItem: ItemId.InsulatedHat,
    outputCount: 1,
    category: 'armor',
    station: 'inventory',
    craftSeconds: 3.2,
    ingredients: [
      { itemId: ItemId.ToughHide, count: 4 },
      { itemId: ItemId.Thread, count: 32 },
    ],
    unlockResources: [ItemId.ToughHide],
  },
  {
    id: 'winter_shirt',
    outputItem: ItemId.WinterShirt,
    outputCount: 1,
    category: 'armor',
    station: 'inventory',
    craftSeconds: 4.2,
    ingredients: [
      { itemId: ItemId.ToughHide, count: 6 },
      { itemId: ItemId.Thread, count: 40 },
    ],
    unlockResources: [ItemId.ToughHide],
  },
  {
    id: 'thick_pants',
    outputItem: ItemId.ThickPants,
    outputCount: 1,
    category: 'armor',
    station: 'inventory',
    craftSeconds: 4.0,
    ingredients: [
      { itemId: ItemId.ToughHide, count: 5 },
      { itemId: ItemId.Thread, count: 36 },
    ],
    unlockResources: [ItemId.ToughHide],
  },
  {
    id: 'leather_boots',
    outputItem: ItemId.LeatherBoots,
    outputCount: 1,
    category: 'armor',
    station: 'inventory',
    craftSeconds: 3.4,
    ingredients: [
      { itemId: ItemId.ToughHide, count: 4 },
      { itemId: ItemId.Thread, count: 34 },
    ],
    unlockResources: [ItemId.ToughHide],
  },
  {
    id: 'pointed_stick',
    outputItem: ItemId.PointedStick,
    outputCount: 1,
    category: 'combat',
    station: 'inventory',
    craftSeconds: 1.0,
    ingredients: [{ itemId: ItemId.Sticks, count: 2 }],
    unlockResources: [ItemId.Sticks],
  },
  // Clay & Bricks
  {
    id: 'clay_from_soil',
    outputItem: ItemId.Clay,
    outputCount: 2,
    category: 'materials',
    station: 'inventory',
    craftSeconds: 1.8,
    ingredients: [
      { itemId: ItemId.Dirt, count: 2 },
      { itemId: ItemId.Turf, count: 1 },
    ],
    unlockResources: [ItemId.Dirt, ItemId.Turf],
  },
  {
    id: 'raw_brick',
    outputItem: ItemId.RawBrick,
    outputCount: 1,
    category: 'materials',
    station: 'inventory',
    craftSeconds: 1.8,
    ingredients: [{ itemId: ItemId.Clay, count: 2 }],
    unlockResources: [ItemId.Clay],
  },
  // Workbench recipes
  {
    id: 'furnace',
    outputItem: ItemId.Furnace,
    outputCount: 1,
    category: 'building',
    station: 'workbench',
    craftSeconds: 3.5,
    ingredients: [{ itemId: ItemId.Cobblestone, count: 10 }],
    unlockResources: [ItemId.Cobblestone, ItemId.Workbench],
  },
  {
    id: 'building_hammer',
    outputItem: ItemId.BuildingHammer,
    outputCount: 1,
    category: 'tools',
    station: 'workbench',
    craftSeconds: 2.8,
    ingredients: [
      { itemId: ItemId.Planks, count: 4 },
      { itemId: ItemId.IronIngot, count: 2 },
    ],
    unlockResources: [ItemId.IronIngot, ItemId.Planks],
  },
  {
    id: 'bow',
    outputItem: ItemId.Bow,
    outputCount: 1,
    category: 'combat',
    station: 'inventory',
    craftSeconds: 3.2,
    ingredients: [
      { itemId: ItemId.Planks, count: 12 },
      { itemId: ItemId.Thread, count: 20 },
      { itemId: ItemId.Hide, count: 6 },
    ],
    unlockResources: [ItemId.Planks, ItemId.Thread, ItemId.Hide],
  },
  {
    id: 'octopus_bow',
    outputItem: ItemId.OctopusBow,
    outputCount: 1,
    category: 'combat',
    station: 'workbench',
    workbenchLevel: 2,
    craftSeconds: 4.0,
    ingredients: [
      { itemId: ItemId.Bow, count: 1 },
      { itemId: ItemId.OctopusEye, count: 2 },
    ],
    unlockResources: [ItemId.OctopusEye, ItemId.Bow],
  },
  {
    id: 'stone_pickaxe',
    outputItem: ItemId.StonePickaxe,
    outputCount: 1,
    category: 'tools',
    station: 'workbench',
    craftSeconds: 2.8,
    ingredients: [
      { itemId: ItemId.Sticks, count: 4 },
      { itemId: ItemId.Cobblestone, count: 3 },
    ],
    unlockResources: [ItemId.Cobblestone],
  },
  {
    id: 'stone_shovel',
    outputItem: ItemId.StoneShovel,
    outputCount: 1,
    category: 'tools',
    station: 'workbench',
    craftSeconds: 2.4,
    ingredients: [
      { itemId: ItemId.Sticks, count: 4 },
      { itemId: ItemId.Cobblestone, count: 2 },
    ],
    unlockResources: [ItemId.Cobblestone],
  },
  {
    id: 'stone_axe',
    outputItem: ItemId.StoneAxe,
    outputCount: 1,
    category: 'tools',
    station: 'workbench',
    craftSeconds: 2.8,
    ingredients: [
      { itemId: ItemId.Sticks, count: 4 },
      { itemId: ItemId.Cobblestone, count: 3 },
    ],
    unlockResources: [ItemId.Cobblestone],
  },
  {
    id: 'stone_spear',
    outputItem: ItemId.StoneSpear,
    outputCount: 1,
    category: 'combat',
    station: 'workbench',
    craftSeconds: 2.8,
    ingredients: [
      { itemId: ItemId.Sticks, count: 4 },
      { itemId: ItemId.Cobblestone, count: 2 },
    ],
    unlockResources: [ItemId.Cobblestone],
  },
  {
    id: 'iron_pickaxe',
    outputItem: ItemId.IronPickaxe,
    outputCount: 1,
    category: 'tools',
    station: 'workbench',
    craftSeconds: 3.2,
    ingredients: [
      { itemId: ItemId.Sticks, count: 4 },
      { itemId: ItemId.IronIngot, count: 3 },
    ],
    unlockResources: [ItemId.IronIngot],
  },
  {
    id: 'iron_shovel',
    outputItem: ItemId.IronShovel,
    outputCount: 1,
    category: 'tools',
    station: 'workbench',
    craftSeconds: 2.8,
    ingredients: [
      { itemId: ItemId.Sticks, count: 4 },
      { itemId: ItemId.IronIngot, count: 2 },
    ],
    unlockResources: [ItemId.IronIngot],
  },
  {
    id: 'iron_axe',
    outputItem: ItemId.IronAxe,
    outputCount: 1,
    category: 'tools',
    station: 'workbench',
    craftSeconds: 3.2,
    ingredients: [
      { itemId: ItemId.Sticks, count: 4 },
      { itemId: ItemId.IronIngot, count: 3 },
    ],
    unlockResources: [ItemId.IronIngot],
  },
  {
    id: 'iron_spear',
    outputItem: ItemId.IronSpear,
    outputCount: 1,
    category: 'combat',
    station: 'workbench',
    craftSeconds: 3.4,
    ingredients: [
      { itemId: ItemId.Sticks, count: 4 },
      { itemId: ItemId.IronIngot, count: 3 },
    ],
    unlockResources: [ItemId.IronIngot],
  },
  {
    id: 'stone_hoe',
    outputItem: ItemId.StoneHoe,
    outputCount: 1,
    category: 'tools',
    station: 'workbench',
    craftSeconds: 2.6,
    ingredients: [
      { itemId: ItemId.Sticks, count: 4 },
      { itemId: ItemId.Cobblestone, count: 3 },
    ],
    unlockResources: [ItemId.Cobblestone],
  },
  {
    id: 'iron_hoe',
    outputItem: ItemId.IronHoe,
    outputCount: 1,
    category: 'tools',
    station: 'workbench',
    craftSeconds: 3.0,
    ingredients: [
      { itemId: ItemId.Sticks, count: 4 },
      { itemId: ItemId.IronIngot, count: 3 },
    ],
    unlockResources: [ItemId.IronIngot],
  },
  {
    id: 'poison_flask',
    outputItem: ItemId.PoisonFlask,
    outputCount: 1,
    category: 'combat',
    station: 'inventory',
    craftSeconds: 1.8,
    ingredients: [
      { itemId: ItemId.Glass, count: 1 },
      { itemId: ItemId.PoisonMushroom, count: 2 },
    ],
    unlockResources: [ItemId.Glass, ItemId.PoisonMushroom],
  },
  {
    id: 'infected_flask',
    outputItem: ItemId.InfectedFlask,
    outputCount: 1,
    category: 'magic',
    station: 'inventory',
    craftSeconds: 2.0,
    ingredients: [
      { itemId: ItemId.InfectedMushroom, count: 1 },
      { itemId: ItemId.Glass, count: 2 },
    ],
    unlockResources: [ItemId.InfectedMushroom, ItemId.Glass],
  },
  {
    id: 'wooden_bucket',
    outputItem: ItemId.WoodenBucket,
    outputCount: 1,
    category: 'tools',
    station: 'inventory',
    craftSeconds: 2.0,
    ingredients: [{ itemId: ItemId.Planks, count: 8 }],
    unlockResources: [ItemId.Planks, ItemId.WoodLog],
  },
  {
    id: 'iron_bucket',
    outputItem: ItemId.IronBucket,
    outputCount: 1,
    category: 'tools',
    station: 'workbench',
    craftSeconds: 2.8,
    ingredients: [{ itemId: ItemId.IronIngot, count: 4 }],
    unlockResources: [ItemId.IronIngot],
  },
  {
    id: 'smithing_table',
    outputItem: ItemId.SmithingTable,
    outputCount: 1,
    category: 'building',
    station: 'workbench',
    craftSeconds: 3.5,
    ingredients: [
      { itemId: ItemId.Planks, count: 4 },
      { itemId: ItemId.IronIngot, count: 4 },
    ],
    unlockResources: [ItemId.IronIngot, ItemId.Planks],
  },
  {
    id: 'metal_coif',
    outputItem: ItemId.MetalCoif,
    outputCount: 1,
    category: 'armor',
    station: 'workbench',
    craftSeconds: 3.6,
    ingredients: [
      { itemId: ItemId.IronIngot, count: 6 },
      { itemId: ItemId.ToughHide, count: 5 },
      { itemId: ItemId.Thread, count: 50 },
    ],
    unlockResources: [ItemId.IronIngot, ItemId.ToughHide],
  },
  {
    id: 'metal_armor',
    outputItem: ItemId.MetalArmor,
    outputCount: 1,
    category: 'armor',
    station: 'workbench',
    craftSeconds: 4.5,
    ingredients: [
      { itemId: ItemId.IronIngot, count: 10 },
      { itemId: ItemId.ToughHide, count: 6 },
      { itemId: ItemId.Thread, count: 40 },
    ],
    unlockResources: [ItemId.IronIngot, ItemId.ToughHide],
  },
  {
    id: 'metal_greaves',
    outputItem: ItemId.MetalGreaves,
    outputCount: 1,
    category: 'armor',
    station: 'workbench',
    craftSeconds: 4.0,
    ingredients: [
      { itemId: ItemId.IronIngot, count: 8 },
      { itemId: ItemId.ToughHide, count: 4 },
      { itemId: ItemId.Thread, count: 38 },
    ],
    unlockResources: [ItemId.IronIngot, ItemId.ToughHide],
  },
  {
    id: 'metal_boots',
    outputItem: ItemId.MetalBoots,
    outputCount: 1,
    category: 'armor',
    station: 'workbench',
    craftSeconds: 3.6,
    ingredients: [
      { itemId: ItemId.IronIngot, count: 7 },
      { itemId: ItemId.Hide, count: 40 },
      { itemId: ItemId.Thread, count: 40 },
    ],
    unlockResources: [ItemId.IronIngot, ItemId.Hide],
  },
  {
    id: 'improved_furnace',
    outputItem: ItemId.ImprovedFurnace,
    outputCount: 1,
    category: 'building',
    station: 'workbench',
    craftSeconds: 5.0,
    ingredients: [
      { itemId: ItemId.DriedBrick, count: 6 },
      { itemId: ItemId.IronIngot, count: 4 },
      { itemId: ItemId.Cobblestone, count: 4 },
    ],
    unlockResources: [ItemId.DriedBrick, ItemId.IronIngot],
  },
  {
    id: 'totem',
    outputItem: ItemId.Totem,
    outputCount: 1,
    category: 'building',
    station: 'workbench',
    craftSeconds: 4.5,
    ingredients: [
      { itemId: ItemId.Gravel, count: 12 },
      { itemId: ItemId.WoodLog, count: 6 },
      { itemId: ItemId.InfectedIronIngot, count: 1 },
    ],
    unlockResources: [ItemId.InfectedIronIngot, ItemId.Gravel],
  },
  // Demo 1.25 Crafting Recipes
  {
    id: 'chitin_cloth',
    outputItem: ItemId.ChitinCloth,
    outputCount: 1,
    category: 'materials',
    station: 'workbench',
    workbenchLevel: 1,
    craftSeconds: 2.4,
    ingredients: [{ itemId: ItemId.Chitin, count: 10 }],
    unlockResources: [ItemId.Chitin],
  },
  {
    id: 'sign',
    outputItem: ItemId.Sign,
    outputCount: 2,
    category: 'blocks',
    station: 'workbench',
    workbenchLevel: 1,
    craftSeconds: 2.0,
    ingredients: [
      { itemId: ItemId.Planks, count: 10 },
      { itemId: ItemId.Sticks, count: 6 },
      { itemId: ItemId.InkFlask, count: 2 },
    ],
    unlockResources: [ItemId.InkFlask, ItemId.Planks],
  },
  {
    id: 'cutter',
    outputItem: ItemId.Cutter,
    outputCount: 1,
    category: 'tools',
    station: 'workbench',
    workbenchLevel: 2,
    craftSeconds: 3.0,
    ingredients: [
      { itemId: ItemId.InfectedIronIngot, count: 1 },
      { itemId: ItemId.ChitinCloth, count: 2 },
    ],
    unlockResources: [ItemId.ChitinCloth, ItemId.InfectedIronIngot],
  },
  {
    id: 'grinder',
    outputItem: ItemId.Grinder,
    outputCount: 1,
    category: 'building',
    station: 'workbench',
    workbenchLevel: 2,
    craftSeconds: 4.5,
    ingredients: [
      { itemId: ItemId.Planks, count: 10 },
      { itemId: ItemId.IronIngot, count: 12 },
      { itemId: ItemId.Cutter, count: 1 },
    ],
    unlockResources: [ItemId.Cutter, ItemId.IronIngot],
  },
  {
    id: 'miner_helmet',
    outputItem: ItemId.MinerHelmet,
    outputCount: 1,
    category: 'armor',
    station: 'workbench',
    workbenchLevel: 2,
    craftSeconds: 4.2,
    ingredients: [
      { itemId: ItemId.InfectedIronIngot, count: 4 },
      { itemId: ItemId.ToughHide, count: 2 },
      { itemId: ItemId.AnglerLantern, count: 1 },
    ],
    unlockResources: [ItemId.AnglerLantern, ItemId.InfectedIronIngot],
  },
  {
    id: 'book',
    outputItem: ItemId.Book,
    outputCount: 1,
    category: 'misc',
    station: 'workbench',
    workbenchLevel: 2,
    craftSeconds: 3.5,
    ingredients: [
      { itemId: ItemId.Cellulose, count: 20 },
      { itemId: ItemId.Hide, count: 10 },
      { itemId: ItemId.InkFlask, count: 4 },
    ],
    unlockResources: [ItemId.Cellulose, ItemId.InkFlask],
  },
  {
    id: 'bandage',
    outputItem: ItemId.Bandage,
    outputCount: 2,
    category: 'healing',
    station: 'workbench',
    workbenchLevel: 2,
    craftSeconds: 2.2,
    ingredients: [
      { itemId: ItemId.Cellulose, count: 4 },
      { itemId: ItemId.WildBerries, count: 4 },
    ],
    unlockResources: [ItemId.Cellulose, ItemId.WildBerries],
  },
  {
    id: 'healing_salve',
    outputItem: ItemId.HealingSalve,
    outputCount: 1,
    category: 'healing',
    station: 'workbench',
    workbenchLevel: 3,
    craftSeconds: 2.6,
    ingredients: [
      { itemId: ItemId.WildBerries, count: 2 },
      { itemId: ItemId.AloeResin, count: 1 },
    ],
    unlockResources: [ItemId.AloeResin, ItemId.WildBerries],
  },
  {
    id: 'breath_amulet',
    outputItem: ItemId.BreathAmulet,
    outputCount: 1,
    category: 'magic',
    station: 'workbench',
    workbenchLevel: 2,
    craftSeconds: 4.5,
    ingredients: [
      { itemId: ItemId.Aquamarine, count: 1 },
      { itemId: ItemId.InfectedIronIngot, count: 10 },
    ],
    unlockResources: [ItemId.Aquamarine, ItemId.InfectedIronIngot],
  },
  {
    id: 'death_bracelet',
    outputItem: ItemId.DeathBracelet,
    outputCount: 1,
    category: 'magic',
    station: 'workbench',
    workbenchLevel: 2,
    craftSeconds: 5.0,
    ingredients: [
      { itemId: ItemId.DeathAmethyst, count: 1 },
      { itemId: ItemId.IronIngot, count: 30 },
    ],
    unlockResources: [ItemId.DeathAmethyst, ItemId.IronIngot],
  },
  {
    id: 'dynamite',
    outputItem: ItemId.Dynamite,
    outputCount: 1,
    category: 'combat',
    station: 'workbench',
    workbenchLevel: 1,
    craftSeconds: 2.5,
    ingredients: [
      { itemId: ItemId.Sulfur, count: 15 },
      { itemId: ItemId.Cellulose, count: 20 },
    ],
    unlockResources: [ItemId.Sulfur, ItemId.Cellulose],
  },
  {
    id: 'c4_explosive',
    outputItem: ItemId.C4,
    outputCount: 1,
    category: 'raid',
    station: 'workbench',
    workbenchLevel: 2,
    craftSeconds: 4.5,
    ingredients: [
      { itemId: ItemId.Dynamite, count: 10 },
      { itemId: ItemId.InfectedIronIngot, count: 5 },
      { itemId: ItemId.ChitinCloth, count: 20 },
    ],
    unlockResources: [ItemId.Dynamite, ItemId.InfectedIronIngot, ItemId.ChitinCloth],
  },
  {
    id: 'bread',
    outputItem: ItemId.Bread,
    outputCount: 2,
    category: 'food',
    station: 'workbench',
    workbenchLevel: 1,
    craftSeconds: 2.2,
    ingredients: [{ itemId: ItemId.Wheat, count: 4 }],
    waterNeeded: 1,
    unlockResources: [ItemId.Wheat],
  },
  {
    id: 'scarecrow',
    outputItem: ItemId.Scarecrow,
    outputCount: 1,
    category: 'building',
    station: 'workbench',
    workbenchLevel: 2,
    craftSeconds: 4.5,
    ingredients: [
      { itemId: ItemId.Wheat, count: 12 },
      { itemId: ItemId.ChitinCloth, count: 4 },
      { itemId: ItemId.Thread, count: 40 },
      { itemId: ItemId.Hide, count: 20 },
    ],
    unlockResources: [ItemId.Wheat, ItemId.ChitinCloth],
  },
  {
    id: 'reinforcement_ring',
    outputItem: ItemId.ReinforcementRing,
    outputCount: 1,
    category: 'magic',
    station: 'workbench',
    workbenchLevel: 2,
    craftSeconds: 5.0,
    ingredients: [
      { itemId: ItemId.GluttonyEmerald, count: 1 },
      { itemId: ItemId.IronIngot, count: 20 },
    ],
    unlockResources: [ItemId.GluttonyEmerald, ItemId.IronIngot],
  },
  {
    id: 'sea_earrings',
    outputItem: ItemId.SeaEarrings,
    outputCount: 1,
    category: 'magic',
    station: 'workbench',
    workbenchLevel: 2,
    craftSeconds: 5.0,
    ingredients: [
      { itemId: ItemId.SeaSapphire, count: 1 },
      { itemId: ItemId.IronIngot, count: 15 },
    ],
    unlockResources: [ItemId.SeaSapphire, ItemId.IronIngot],
  },
  {
    id: 'pearl_necklace',
    outputItem: ItemId.PearlNecklace,
    outputCount: 1,
    category: 'magic',
    station: 'workbench',
    workbenchLevel: 2,
    craftSeconds: 5.5,
    ingredients: [{ itemId: ItemId.Pearl, count: 8 }],
    unlockResources: [ItemId.Pearl],
  },
  {
    id: 'shield',
    outputItem: ItemId.Shield,
    outputCount: 1,
    category: 'armor',
    station: 'workbench',
    workbenchLevel: 1,
    craftSeconds: 3.4,
    ingredients: [
      { itemId: ItemId.Planks, count: 14 },
      { itemId: ItemId.ChitinCloth, count: 4 },
      { itemId: ItemId.Thread, count: 12 },
    ],
    unlockResources: [ItemId.Planks, ItemId.ChitinCloth],
  },
  {
    id: 'reinforced_shield',
    outputItem: ItemId.ReinforcedShield,
    outputCount: 1,
    category: 'armor',
    station: 'workbench',
    workbenchLevel: 2,
    craftSeconds: 4.5,
    ingredients: [
      { itemId: ItemId.ClamShell, count: 4 },
      { itemId: ItemId.IronIngot, count: 5 },
    ],
    unlockResources: [ItemId.ClamShell, ItemId.IronIngot],
  },
  // Demo 1.30 Crafting Recipes
  {
    id: 'bone_arrow',
    outputItem: ItemId.Arrow,
    outputCount: 4,
    category: 'combat',
    station: 'workbench',
    workbenchLevel: 1,
    craftSeconds: 1.8,
    ingredients: [
      { itemId: ItemId.Sinew, count: 2 },
      { itemId: ItemId.Sticks, count: 4 },
      { itemId: ItemId.Thread, count: 4 },
    ],
    unlockResources: [ItemId.Sinew, ItemId.Sticks, ItemId.Thread],
  },
  {
    id: 'metal_arrow',
    outputItem: ItemId.MetalArrow,
    outputCount: 4,
    category: 'combat',
    station: 'workbench',
    workbenchLevel: 2,
    craftSeconds: 2.2,
    ingredients: [
      { itemId: ItemId.IronIngot, count: 2 },
      { itemId: ItemId.Sticks, count: 8 },
      { itemId: ItemId.Thread, count: 8 },
    ],
    unlockResources: [ItemId.IronIngot, ItemId.Sticks, ItemId.Thread],
  },
  {
    id: 'chitin_helmet',
    outputItem: ItemId.ChitinHelmet,
    outputCount: 1,
    category: 'armor',
    station: 'workbench',
    workbenchLevel: 3,
    craftSeconds: 4.5,
    ingredients: [
      { itemId: ItemId.ChitinPlate, count: 2 },
      { itemId: ItemId.ChitinCloth, count: 25 },
      { itemId: ItemId.Thread, count: 55 },
    ],
    unlockResources: [ItemId.ChitinPlate, ItemId.ChitinCloth],
  },
  {
    id: 'chitin_chestplate',
    outputItem: ItemId.ChitinChestplate,
    outputCount: 1,
    category: 'armor',
    station: 'workbench',
    workbenchLevel: 3,
    craftSeconds: 5.5,
    ingredients: [
      { itemId: ItemId.ChitinPlate, count: 2 },
      { itemId: ItemId.ChitinCloth, count: 30 },
      { itemId: ItemId.Thread, count: 50 },
    ],
    unlockResources: [ItemId.ChitinPlate, ItemId.ChitinCloth],
  },
  {
    id: 'chitin_leggings',
    outputItem: ItemId.ChitinLeggings,
    outputCount: 1,
    category: 'armor',
    station: 'workbench',
    workbenchLevel: 3,
    craftSeconds: 5.0,
    ingredients: [
      { itemId: ItemId.ChitinPlate, count: 2 },
      { itemId: ItemId.ChitinCloth, count: 30 },
      { itemId: ItemId.Thread, count: 50 },
    ],
    unlockResources: [ItemId.ChitinPlate, ItemId.ChitinCloth],
  },
  {
    id: 'chitin_boots',
    outputItem: ItemId.ChitinBoots,
    outputCount: 1,
    category: 'armor',
    station: 'workbench',
    workbenchLevel: 3,
    craftSeconds: 4.5,
    ingredients: [
      { itemId: ItemId.ChitinPlate, count: 2 },
      { itemId: ItemId.ChitinCloth, count: 25 },
      { itemId: ItemId.Thread, count: 55 },
    ],
    unlockResources: [ItemId.ChitinPlate, ItemId.ChitinCloth],
  },
  {
    id: 'shears',
    outputItem: ItemId.Shears,
    outputCount: 1,
    category: 'tools',
    station: 'workbench',
    workbenchLevel: 1,
    craftSeconds: 2.5,
    ingredients: [
      { itemId: ItemId.IronIngot, count: 8 },
      { itemId: ItemId.Sticks, count: 8 },
    ],
    unlockResources: [ItemId.IronIngot, ItemId.Sticks],
  },
  {
    id: 'biofuel',
    outputItem: ItemId.Biofuel,
    outputCount: 2,
    category: 'materials',
    station: 'workbench',
    workbenchLevel: 2,
    craftSeconds: 2.5,
    ingredients: [
      { itemId: ItemId.Fat, count: 4 },
      { itemId: ItemId.Sulfur, count: 6 },
      { itemId: ItemId.Glass, count: 2 },
    ],
    unlockResources: [ItemId.Fat, ItemId.Sulfur, ItemId.Glass],
  },
  {
    id: 'oil_lamp',
    outputItem: ItemId.OilLamp,
    outputCount: 1,
    category: 'blocks',
    station: 'workbench',
    workbenchLevel: 2,
    craftSeconds: 2.5,
    ingredients: [
      { itemId: ItemId.Glass, count: 4 },
      { itemId: ItemId.Fat, count: 4 },
      { itemId: ItemId.IronIngot, count: 2 },
    ],
    unlockResources: [ItemId.Glass, ItemId.Fat, ItemId.IronIngot],
  },
  {
    id: 'tiger_rug',
    outputItem: ItemId.TigerRug,
    outputCount: 1,
    category: 'blocks',
    station: 'workbench',
    workbenchLevel: 3,
    craftSeconds: 4.0,
    ingredients: [
      { itemId: ItemId.TigerHide, count: 8 },
      { itemId: ItemId.Thread, count: 30 },
    ],
    unlockResources: [ItemId.TigerHide, ItemId.Thread],
  },
  {
    id: 'extreme_warm_hat',
    outputItem: ItemId.ExtremeWarmHat,
    outputCount: 1,
    category: 'armor',
    station: 'workbench',
    workbenchLevel: 3,
    craftSeconds: 4.5,
    ingredients: [
      { itemId: ItemId.TigerHide, count: 4 },
      { itemId: ItemId.Thread, count: 40 },
      { itemId: ItemId.ChitinCloth, count: 4 },
    ],
    unlockResources: [ItemId.TigerHide, ItemId.ChitinCloth],
  },
  {
    id: 'extreme_warm_chest',
    outputItem: ItemId.ExtremeWarmChest,
    outputCount: 1,
    category: 'armor',
    station: 'workbench',
    workbenchLevel: 3,
    craftSeconds: 5.0,
    ingredients: [
      { itemId: ItemId.TigerHide, count: 4 },
      { itemId: ItemId.Thread, count: 40 },
      { itemId: ItemId.ChitinCloth, count: 4 },
    ],
    unlockResources: [ItemId.TigerHide, ItemId.ChitinCloth],
  },
  {
    id: 'extreme_warm_pants',
    outputItem: ItemId.ExtremeWarmPants,
    outputCount: 1,
    category: 'armor',
    station: 'workbench',
    workbenchLevel: 3,
    craftSeconds: 4.8,
    ingredients: [
      { itemId: ItemId.TigerHide, count: 4 },
      { itemId: ItemId.Thread, count: 40 },
      { itemId: ItemId.ChitinCloth, count: 4 },
    ],
    unlockResources: [ItemId.TigerHide, ItemId.ChitinCloth],
  },
  {
    id: 'extreme_warm_boots',
    outputItem: ItemId.ExtremeWarmBoots,
    outputCount: 1,
    category: 'armor',
    station: 'workbench',
    workbenchLevel: 3,
    craftSeconds: 4.5,
    ingredients: [
      { itemId: ItemId.TigerHide, count: 4 },
      { itemId: ItemId.Thread, count: 40 },
      { itemId: ItemId.ChitinCloth, count: 4 },
    ],
    unlockResources: [ItemId.TigerHide, ItemId.ChitinCloth],
  },
];

export interface SmithingRecipe {
  id: string;
  group: 'ingot' | 'gear' | 'armor';
  outputItem: ItemId;
  outputCount: number;
  ingredients: RecipeIngredient[];
}

export const SMITHING_RECIPES: SmithingRecipe[] = [
  {
    id: 'smith_infected_iron',
    group: 'ingot',
    outputItem: ItemId.InfectedIronIngot,
    outputCount: 1,
    ingredients: [
      { itemId: ItemId.IronIngot, count: 1 },
      { itemId: ItemId.InfectedSkull, count: 1 },
    ],
  },
  {
    id: 'smith_infected_blade',
    group: 'gear',
    outputItem: ItemId.InfectedBlade,
    outputCount: 1,
    ingredients: [
      { itemId: ItemId.Sticks, count: 4 },
      { itemId: ItemId.InfectedIronIngot, count: 3 },
    ],
  },
  {
    id: 'smith_infected_spear',
    group: 'gear',
    outputItem: ItemId.InfectedSpear,
    outputCount: 1,
    ingredients: [
      { itemId: ItemId.Sticks, count: 4 },
      { itemId: ItemId.InfectedIronIngot, count: 3 },
    ],
  },
  {
    id: 'smith_infected_pickaxe',
    group: 'gear',
    outputItem: ItemId.InfectedPickaxe,
    outputCount: 1,
    ingredients: [
      { itemId: ItemId.Sticks, count: 4 },
      { itemId: ItemId.InfectedIronIngot, count: 3 },
    ],
  },
  {
    id: 'smith_infected_axe',
    group: 'gear',
    outputItem: ItemId.InfectedAxe,
    outputCount: 1,
    ingredients: [
      { itemId: ItemId.Sticks, count: 4 },
      { itemId: ItemId.InfectedIronIngot, count: 3 },
    ],
  },
  {
    id: 'smith_infected_shovel',
    group: 'gear',
    outputItem: ItemId.InfectedShovel,
    outputCount: 1,
    ingredients: [
      { itemId: ItemId.Sticks, count: 4 },
      { itemId: ItemId.InfectedIronIngot, count: 2 },
    ],
  },
  {
    id: 'smith_infected_hoe',
    group: 'gear',
    outputItem: ItemId.InfectedHoe,
    outputCount: 1,
    ingredients: [
      { itemId: ItemId.Sticks, count: 4 },
      { itemId: ItemId.InfectedIronIngot, count: 3 },
    ],
  },
  {
    id: 'smith_metal_coif',
    group: 'armor',
    outputItem: ItemId.MetalCoif,
    outputCount: 1,
    ingredients: [
      { itemId: ItemId.IronIngot, count: 6 },
      { itemId: ItemId.ToughHide, count: 5 },
      { itemId: ItemId.Thread, count: 50 },
    ],
  },
  {
    id: 'smith_metal_armor',
    group: 'armor',
    outputItem: ItemId.MetalArmor,
    outputCount: 1,
    ingredients: [
      { itemId: ItemId.IronIngot, count: 10 },
      { itemId: ItemId.ToughHide, count: 6 },
      { itemId: ItemId.Thread, count: 40 },
    ],
  },
  {
    id: 'smith_metal_greaves',
    group: 'armor',
    outputItem: ItemId.MetalGreaves,
    outputCount: 1,
    ingredients: [
      { itemId: ItemId.IronIngot, count: 8 },
      { itemId: ItemId.ToughHide, count: 4 },
      { itemId: ItemId.Thread, count: 38 },
    ],
  },
  {
    id: 'smith_metal_boots',
    group: 'armor',
    outputItem: ItemId.MetalBoots,
    outputCount: 1,
    ingredients: [
      { itemId: ItemId.IronIngot, count: 7 },
      { itemId: ItemId.Hide, count: 40 },
      { itemId: ItemId.Thread, count: 40 },
    ],
  },
  {
    id: 'smith_octopus_bow',
    group: 'gear',
    outputItem: ItemId.OctopusBow,
    outputCount: 1,
    ingredients: [
      { itemId: ItemId.Bow, count: 1 },
      { itemId: ItemId.OctopusEye, count: 2 },
    ],
  },
];

export const SMELT_RECIPES: Partial<
  Record<ItemId, { output: ItemId; outputCount: number; seconds: number }>
> = {
  [ItemId.IronOre]: { output: ItemId.IronIngot, outputCount: 1, seconds: 4.5 },
  [ItemId.Sand]: { output: ItemId.Glass, outputCount: 1, seconds: 3.0 },
  [ItemId.RawBrick]: { output: ItemId.DriedBrick, outputCount: 1, seconds: 3.0 },
  [ItemId.EdibleMushroom]: { output: ItemId.CookedMushroom, outputCount: 1, seconds: 2.2 },
  [ItemId.RawMeat]: { output: ItemId.CookedMeat, outputCount: 1, seconds: 2.5 },
  [ItemId.RawCrabMeat]: { output: ItemId.CookedCrabMeat, outputCount: 1, seconds: 2.5 },
  [ItemId.RedSand]: { output: ItemId.Glass, outputCount: 1, seconds: 3.0 },
  [ItemId.RawOrcMeat]: { output: ItemId.CookedOrcMeat, outputCount: 1, seconds: 3.0 },
  [ItemId.CactusFruit]: { output: ItemId.CookedCactusFruit, outputCount: 1, seconds: 2.4 },
  [ItemId.Seaweed]: { output: ItemId.CookedSeaweed, outputCount: 1, seconds: 2.2 },
};

// 2x2 House Building Blueprints for Building Hammer
export const BUILDING_OPTIONS: BuildingOption[] = [
  // Foundations (Основа 2x2)
  {
    id: 'foundation_wood',
    kind: 'foundation',
    tier: 'wood',
    label: 'Деревянный фундамент (2×2)',
    cost: [{ itemId: ItemId.Planks, count: 8 }],
  },
  {
    id: 'foundation_concrete',
    kind: 'foundation',
    tier: 'concrete',
    label: 'Бетонный фундамент (2×2)',
    cost: [
      { itemId: ItemId.Clay, count: 4 },
      { itemId: ItemId.Sand, count: 4 },
    ],
  },
  {
    id: 'foundation_metal',
    kind: 'foundation',
    tier: 'metal',
    label: 'Металлический фундамент (2×2)',
    cost: [{ itemId: ItemId.IronIngot, count: 8 }],
  },
  // Walls (Стены 2x2)
  {
    id: 'wall_wood',
    kind: 'wall',
    tier: 'wood',
    label: 'Деревянная стена (2×2)',
    cost: [{ itemId: ItemId.Planks, count: 4 }],
  },
  {
    id: 'wall_stone',
    kind: 'wall',
    tier: 'stone',
    label: 'Каменная стена (2×2)',
    cost: [{ itemId: ItemId.Cobblestone, count: 4 }],
  },
  {
    id: 'wall_brick',
    kind: 'wall',
    tier: 'brick',
    label: 'Кирпичная стена (2×2)',
    cost: [{ itemId: ItemId.DriedBrick, count: 10 }],
  },
  {
    id: 'wall_metal',
    kind: 'wall',
    tier: 'metal',
    label: 'Металлическая стена (2×2)',
    cost: [{ itemId: ItemId.IronIngot, count: 4 }],
  },
  // Doors (Двери 2x2)
  {
    id: 'door_wood',
    kind: 'door',
    tier: 'wood',
    label: 'Деревянная дверь (2×2)',
    cost: [{ itemId: ItemId.Planks, count: 6 }],
  },
  {
    id: 'door_metal',
    kind: 'door',
    tier: 'metal',
    label: 'Металлическая дверь (2×2)',
    cost: [{ itemId: ItemId.IronIngot, count: 3 }],
  },
  // Windows (Окна 2x2)
  {
    id: 'window_wood',
    kind: 'window',
    tier: 'wood',
    label: 'Деревянное окно (2×2)',
    cost: [
      { itemId: ItemId.Planks, count: 4 },
      { itemId: ItemId.Glass, count: 4 },
    ],
  },
  {
    id: 'window_stone',
    kind: 'window',
    tier: 'stone',
    label: 'Каменное окно (2×2)',
    cost: [
      { itemId: ItemId.Cobblestone, count: 4 },
      { itemId: ItemId.Glass, count: 6 },
    ],
  },
  {
    id: 'window_metal',
    kind: 'window',
    tier: 'metal',
    label: 'Металлическое окно [Тонировка]',
    cost: [
      { itemId: ItemId.IronIngot, count: 2 },
      { itemId: ItemId.Glass, count: 10 },
    ],
  },
  // Roofs (Крыши 2x2)
  {
    id: 'roof_wood',
    kind: 'roof',
    tier: 'wood',
    label: 'Деревянная крыша (2×2)',
    cost: [{ itemId: ItemId.Planks, count: 6 }],
  },
  {
    id: 'roof_stone',
    kind: 'roof',
    tier: 'stone',
    label: 'Каменная крыша (2×2)',
    cost: [{ itemId: ItemId.Cobblestone, count: 6 }],
  },
  {
    id: 'roof_metal',
    kind: 'roof',
    tier: 'metal',
    label: 'Металлическая крыша (2×2)',
    cost: [{ itemId: ItemId.IronIngot, count: 4 }],
  },
  // Sloped Roofs (Наклонные крыши 2x2)
  {
    id: 'sloped_roof_wood',
    kind: 'sloped_roof',
    tier: 'wood',
    label: 'Деревянная наклонная крыша',
    cost: [{ itemId: ItemId.Planks, count: 6 }],
  },
  {
    id: 'sloped_roof_brick',
    kind: 'sloped_roof',
    tier: 'brick',
    label: 'Черепичная наклонная крыша',
    cost: [{ itemId: ItemId.DriedBrick, count: 10 }],
  },
  {
    id: 'sloped_roof_metal',
    kind: 'sloped_roof',
    tier: 'metal',
    label: 'Металлическая наклонная крыша',
    cost: [{ itemId: ItemId.IronIngot, count: 4 }],
  },
  // Sloped Roof Corners (Углы наклонных крыш 2x2)
  {
    id: 'sloped_roof_corner_wood',
    kind: 'sloped_roof_corner',
    tier: 'wood',
    label: 'Деревянный угол наклонной крыши',
    cost: [{ itemId: ItemId.Planks, count: 6 }],
  },
  {
    id: 'sloped_roof_corner_brick',
    kind: 'sloped_roof_corner',
    tier: 'brick',
    label: 'Черепичный угол наклонной крыши',
    cost: [{ itemId: ItemId.DriedBrick, count: 10 }],
  },
  {
    id: 'sloped_roof_corner_metal',
    kind: 'sloped_roof_corner',
    tier: 'metal',
    label: 'Металлический угол наклонной крыши',
    cost: [{ itemId: ItemId.IronIngot, count: 4 }],
  },
];

export function getUpgradeOptionsForBuilding(
  kind: BuildingOption['kind'],
  currentTier: BuildingTier,
): { targetTier: BuildingTier; label: string; cost: RecipeIngredient[] }[] {
  const results: { targetTier: BuildingTier; label: string; cost: RecipeIngredient[] }[] = [];
  if (currentTier === 'wood') {
    const stoneOpt = BUILDING_OPTIONS.find(
      (o) =>
        o.kind === kind &&
        (o.tier === 'stone' || (kind === 'foundation' && o.tier === 'concrete')),
    );
    if (stoneOpt) {
      results.push({
        targetTier: stoneOpt.tier,
        label:
          stoneOpt.tier === 'concrete'
            ? 'Улучшить до бетонного'
            : 'Улучшить до каменного',
        cost: stoneOpt.cost,
      });
    }
    if (kind === 'wall' || kind === 'sloped_roof' || kind === 'sloped_roof_corner') {
      const brickOpt = BUILDING_OPTIONS.find(
        (o) => o.kind === kind && o.tier === 'brick',
      );
      if (brickOpt) {
        results.push({
          targetTier: 'brick',
          label: kind === 'wall' ? 'Улучшить до кирпичной' : 'Улучшить до черепичной',
          cost: brickOpt.cost,
        });
      }
    }
    const metalOpt = BUILDING_OPTIONS.find(
      (o) => o.kind === kind && o.tier === 'metal',
    );
    if (metalOpt) {
      results.push({
        targetTier: 'metal',
        label: 'Улучшить до металлического',
        cost: metalOpt.cost,
      });
    }
  } else if (
    currentTier === 'stone' ||
    currentTier === 'concrete' ||
    currentTier === 'brick'
  ) {
    if (currentTier === 'stone' && kind === 'wall') {
      const brickOpt = BUILDING_OPTIONS.find(
        (o) => o.kind === 'wall' && o.tier === 'brick',
      );
      if (brickOpt) {
        results.push({
          targetTier: 'brick',
          label: 'Улучшить до кирпичной',
          cost: brickOpt.cost,
        });
      }
    }
    const metalOpt = BUILDING_OPTIONS.find(
      (o) => o.kind === kind && o.tier === 'metal',
    );
    if (metalOpt) {
      results.push({
        targetTier: 'metal',
        label: 'Улучшить до металлического',
        cost: metalOpt.cost,
      });
    }
  }
  return results;
}

export function isWildBerrySubstitute(itemId: ItemId): boolean {
  return itemId === ItemId.WildBerries || itemId === ItemId.Blackberry;
}

export function matchesRecipeIngredient(slotItemId: ItemId, requiredItemId: ItemId): boolean {
  if (slotItemId === requiredItemId) return true;
  if (requiredItemId === ItemId.WildBerries && slotItemId === ItemId.Blackberry) return true;
  return false;
}

export function createItemSlot(
  itemId: ItemId,
  count = 1,
  mod?: ItemModType,
  poisonMod?: boolean,
): InventorySlot {
  const def = ITEMS[itemId];
  const baseMax = def.maxDurability;
  const bucketFields =
    def.waterCapacity !== undefined
      ? { waterStored: 0, waterCapacity: def.waterCapacity }
      : {};
  if (baseMax !== undefined) {
    const maxDur = mod ? baseMax + 50 : baseMax;
    return {
      itemId,
      count,
      durability: maxDur,
      maxDurability: maxDur,
      mod,
      ...(poisonMod ? { poisonMod: true } : {}),
      ...bucketFields,
    };
  }
  return { itemId, count, ...bucketFields };
}

export function isSpearItem(itemId: ItemId | null | undefined): boolean {
  return (
    itemId === ItemId.StoneSpear ||
    itemId === ItemId.IronSpear ||
    itemId === ItemId.InfectedSpear
  );
}

export function getSpearChargeDuration(itemId: ItemId | null | undefined): number {
  if (itemId === ItemId.InfectedSpear) return 2.0;
  if (itemId === ItemId.IronSpear) return 2.5;
  if (itemId === ItemId.StoneSpear) return 3.0;
  return 3.0;
}

export function getWeaponCooldown(itemId: ItemId | null): number {
  if (!itemId) return 0.32;
  const def = ITEMS[itemId];
  if (def?.attackCooldown) return def.attackCooldown;
  if (
    def?.toolKind === 'axe' ||
    def?.toolKind === 'pickaxe' ||
    def?.toolKind === 'shovel' ||
    def?.toolKind === 'hoe' ||
    def?.toolKind === 'shears' ||
    def?.toolKind === 'hammer'
  ) {
    return 0.88;
  }
  return 0.32;
}

export function getEffectiveAttackDamage(slot: InventorySlot | null): number {
  if (!slot) return 1.2;
  const base = ITEMS[slot.itemId]?.attackDamage ?? 1.2;
  return slot.mod === 'sharpness' ? base * 1.25 : base;
}

export function getEffectiveMiningSpeed(slot: InventorySlot | null): number {
  if (!slot) return 1.0;
  const base = ITEMS[slot.itemId]?.miningSpeed ?? 1.0;
  return slot.mod === 'efficiency' ? base * 1.25 : base;
}

export function getModRequirementForItem(itemId: ItemId): {
  mod: ItemModType;
  modName: string;
  ingredient: ItemId;
  count: number;
  effectText: string;
} | null {
  const def = ITEMS[itemId];
  if (def.toolKind === 'weapon') {
    return {
      mod: 'sharpness',
      modName: 'острота',
      ingredient: ItemId.Tusk,
      count: 4,
      effectText: '+25% к урону и +50 к прочности',
    };
  }
  if (
    def.toolKind === 'pickaxe' ||
    def.toolKind === 'axe' ||
    def.toolKind === 'shovel' ||
    def.toolKind === 'hoe'
  ) {
    return {
      mod: 'efficiency',
      modName: 'мощность',
      ingredient: ItemId.Claws,
      count: 2,
      effectText: '+25% к скорости добычи и +50 к прочности',
    };
  }
  if (def.isToughArmor) {
    return {
      mod: 'thorns',
      modName: 'шипы',
      ingredient: ItemId.Fang,
      count: 2,
      effectText: 'Возвращает 25% урона мобам и +50 к прочности',
    };
  }
  return null;
}

interface ProspectorTradeTemplate {
  id: string;
  giveSilver: number;
  getItem: ItemId;
  getCount: number;
}

const PROSPECTOR_TRADE_POOL: ProspectorTradeTemplate[] = [
  { id: 'silver_planks', giveSilver: 2, getItem: ItemId.Planks, getCount: 6 },
  { id: 'silver_stone', giveSilver: 2, getItem: ItemId.Cobblestone, getCount: 8 },
  { id: 'silver_coal', giveSilver: 3, getItem: ItemId.Coal, getCount: 4 },
  { id: 'silver_clay', giveSilver: 3, getItem: ItemId.Clay, getCount: 6 },
  { id: 'silver_raw_meat', giveSilver: 3, getItem: ItemId.RawMeat, getCount: 3 },
  { id: 'silver_cooked_meat', giveSilver: 4, getItem: ItemId.CookedMeat, getCount: 2 },
  { id: 'silver_torch', giveSilver: 4, getItem: ItemId.Torch, getCount: 4 },
  { id: 'silver_thread', giveSilver: 4, getItem: ItemId.Thread, getCount: 6 },
  { id: 'silver_hide', giveSilver: 4, getItem: ItemId.Hide, getCount: 3 },
  { id: 'silver_sinew', giveSilver: 4, getItem: ItemId.Sinew, getCount: 2 },
  { id: 'silver_iron_ore', giveSilver: 6, getItem: ItemId.IronOre, getCount: 2 },
  { id: 'silver_arrow', giveSilver: 6, getItem: ItemId.Arrow, getCount: 6 },
  { id: 'silver_iron_ingot', giveSilver: 6, getItem: ItemId.IronIngot, getCount: 1 },
  { id: 'silver_tough_hide', giveSilver: 7, getItem: ItemId.ToughHide, getCount: 2 },
];

export function rollProspectorOffers(): ProspectorOffer[] {
  const pool = [...PROSPECTOR_TRADE_POOL];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  return pool.slice(0, 6).map((offer, idx) => ({
    id: `${offer.id}_${idx}`,
    giveSilver: offer.giveSilver,
    getItem: offer.getItem,
    getCount: offer.getCount,
  }));
}

const RARE_ITEMS = new Set<ItemId>([
  ItemId.InfectedSkull,
  ItemId.Essence,
  ItemId.ResourceSack,
  ItemId.Aquamarine,
  ItemId.DeathAmethyst,
  ItemId.GluttonyEmerald,
  ItemId.SeaSapphire,
  ItemId.OctopusBow,
  ItemId.Pearl,
  ItemId.C4,
]);

const STATION_ITEMS = new Set<ItemId>([
  ItemId.Workbench,
  ItemId.Furnace,
  ItemId.ImprovedFurnace,
  ItemId.SmithingTable,
  ItemId.Chest,
  ItemId.Totem,
  ItemId.Grinder,
  ItemId.Scarecrow,
]);

export function getItemRarity(itemId: ItemId): ItemRarity {
  const def = ITEMS[itemId];
  if (
    def.spawnMobType ||
    itemId === ItemId.Altar ||
    itemId === ItemId.Bedrock ||
    itemId === ItemId.CrabAltarClaw
  ) {
    return 'unobtainable';
  }
  if (
    itemId === ItemId.InfectedFlask ||
    itemId === ItemId.BreathAmulet ||
    itemId === ItemId.DeathBracelet ||
    itemId === ItemId.ReinforcementRing ||
    itemId === ItemId.SeaEarrings ||
    itemId === ItemId.PearlNecklace
  ) {
    return 'magic';
  }
  if (itemId === ItemId.Bandage || itemId === ItemId.HealingSalve || itemId === ItemId.HeatCream) {
    return 'healing';
  }
  if (
    itemId === ItemId.PoisonFlask ||
    itemId === ItemId.Dynamite ||
    itemId === ItemId.Arrow ||
    itemId === ItemId.MetalArrow ||
    def.toolKind === 'weapon' ||
    def.toolKind === 'bow'
  ) {
    return 'weapon';
  }
  if (
    def.toolKind === 'pickaxe' ||
    def.toolKind === 'shovel' ||
    def.toolKind === 'axe' ||
    def.toolKind === 'hoe' ||
    def.toolKind === 'shears' ||
    def.toolKind === 'hammer' ||
    def.toolKind === 'bucket' ||
    itemId === ItemId.Cutter
  ) {
    return 'tool';
  }
  if (def.armorSlot || def.shieldDefense) return 'armor';
  if (STATION_ITEMS.has(itemId)) return 'station';
  if (RARE_ITEMS.has(itemId)) return 'rare';
  if (def.edible) return 'food';
  if (def.placeBlock !== undefined) return 'block';
  return 'material';
}

export function getItemRarityMeta(itemId: ItemId) {
  return ITEM_RARITY_META[getItemRarity(itemId)];
}

const iconCache = new Map<string, string>();
let _sharedIconCanvas: HTMLCanvasElement | null = null;
let _sharedIconCtx: CanvasRenderingContext2D | null = null;

export function getItemIconUrl(itemId: ItemId, filled = false): string {
  const cacheKey = filled ? `${itemId}:filled` : itemId;
  const existing = iconCache.get(cacheKey);
  if (existing) return existing;
  if (typeof document === 'undefined') return '';

  const def = ITEMS[itemId];
  if (!_sharedIconCanvas) {
    _sharedIconCanvas = document.createElement('canvas');
    _sharedIconCanvas.width = 32;
    _sharedIconCanvas.height = 32;
    _sharedIconCtx = _sharedIconCanvas.getContext('2d')!;
    _sharedIconCtx.imageSmoothingEnabled = false;
  }
  const canvas = _sharedIconCanvas;
  const ctx = _sharedIconCtx!;
  ctx.clearRect(0, 0, 32, 32);
  ctx.lineWidth = 1;

  const c1 = def.iconColor;
  const c2 = def.iconAccent;

  if (def.toolKind === 'pickaxe') {
    ctx.fillStyle = c2;
    for (let i = 0; i < 16; i++) ctx.fillRect(6 + i, 24 - i, 3, 3);
    ctx.fillStyle = c1;
    ctx.fillRect(7, 5, 16, 4);
    ctx.fillRect(21, 7, 4, 10);
    ctx.fillRect(5, 7, 4, 5);
  } else if (def.toolKind === 'shovel') {
    ctx.fillStyle = c2;
    for (let i = 0; i < 15; i++) ctx.fillRect(6 + i, 24 - i, 3, 3);
    ctx.fillStyle = c1;
    ctx.fillRect(19, 4, 8, 8);
    ctx.fillRect(21, 3, 5, 10);
  } else if (def.toolKind === 'axe') {
    ctx.fillStyle = c2;
    for (let i = 0; i < 16; i++) ctx.fillRect(6 + i, 24 - i, 3, 3);
    ctx.fillStyle = c1;
    ctx.fillRect(16, 4, 9, 10);
    ctx.fillRect(14, 6, 4, 7);
  } else if (def.toolKind === 'hoe') {
    ctx.fillStyle = c2;
    for (let i = 0; i < 16; i++) ctx.fillRect(6 + i, 24 - i, 3, 3);
    ctx.fillStyle = c1;
    ctx.fillRect(13, 5, 13, 4);
    ctx.fillRect(11, 7, 4, 6);
  } else if (itemId === ItemId.PointedStick) {
    ctx.fillStyle = c2;
    for (let i = 0; i < 16; i++) ctx.fillRect(5 + i, 24 - i, 3, 3);
    ctx.fillStyle = c1;
    for (let i = 0; i < 7; i++) ctx.fillRect(19 + i, 10 - i, 3, 3);
    ctx.fillStyle = '#e7d2b5';
    ctx.fillRect(25, 4, 3, 3);
  } else if (
    itemId === ItemId.StoneSpear ||
    itemId === ItemId.IronSpear ||
    itemId === ItemId.InfectedSpear
  ) {
    ctx.fillStyle = c2;
    for (let i = 0; i < 18; i++) ctx.fillRect(4 + i, 25 - i, 2, 2);
    ctx.fillStyle = c1;
    for (let i = 0; i < 7; i++) ctx.fillRect(20 + i, 9 - i, 4, 4);
    ctx.fillRect(24, 3, 5, 5);
  } else if (def.toolKind === 'weapon') {
    ctx.fillStyle = c2;
    for (let i = 0; i < 12; i++) ctx.fillRect(5 + i, 25 - i, 2, 2);
    ctx.fillStyle = c1;
    for (let i = 0; i < 10; i++) ctx.fillRect(15 + i, 15 - i, 4, 4);
  } else if (def.toolKind === 'bow') {
    ctx.strokeStyle = c1;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(13, 16, 11, -Math.PI * 0.44, Math.PI * 0.44);
    ctx.stroke();
    ctx.strokeStyle = c2;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(15, 5);
    ctx.lineTo(15, 27);
    ctx.stroke();
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(10, 15, 16, 2);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(7, 14, 4, 4);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(25, 14, 4, 4);
  } else if (def.toolKind === 'hammer') {
    ctx.fillStyle = c2;
    for (let i = 0; i < 15; i++) ctx.fillRect(6 + i, 24 - i, 3, 3);
    ctx.fillStyle = c1;
    ctx.fillRect(15, 4, 11, 7);
    ctx.fillRect(22, 6, 6, 6);
  } else if (def.toolKind === 'bucket') {
    ctx.fillStyle = c2;
    ctx.fillRect(8, 10, 16, 17);
    ctx.fillStyle = c1;
    ctx.fillRect(9, 12, 14, 13);
    if (filled) {
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(10, 11, 12, 12);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(10, 10, 12, 5);
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(11, 11, 6, 2);
    } else {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(10, 10, 12, 3);
    }
    ctx.strokeStyle = c2;
    ctx.lineWidth = 2;
    ctx.strokeRect(10, 5, 12, 6);
  } else if (itemId === ItemId.Torch) {
    ctx.fillStyle = c2;
    ctx.fillRect(14, 12, 4, 15);
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(13, 7, 6, 6);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(14, 8, 4, 4);
  } else if (itemId === ItemId.OilLamp) {
    ctx.fillStyle = '#78350f';
    ctx.fillRect(13, 4, 6, 3);
    ctx.fillRect(10, 7, 12, 3);
    ctx.fillRect(9, 23, 14, 4);
    ctx.fillStyle = c1;
    ctx.fillRect(10, 10, 2, 13);
    ctx.fillRect(20, 10, 2, 13);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(12, 10, 8, 13);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(13, 13, 6, 7);
    ctx.fillStyle = c2;
    ctx.fillRect(14, 14, 4, 5);
  } else if (itemId === ItemId.TigerRug) {
    ctx.fillStyle = c1;
    ctx.fillRect(5, 8, 22, 16);
    ctx.fillRect(3, 10, 4, 5);
    ctx.fillRect(25, 10, 4, 5);
    ctx.fillRect(3, 18, 4, 5);
    ctx.fillRect(25, 18, 4, 5);
    ctx.fillStyle = c2;
    ctx.fillRect(8, 10, 4, 2);
    ctx.fillRect(19, 10, 4, 2);
    ctx.fillRect(9, 15, 5, 2);
    ctx.fillRect(18, 15, 5, 2);
    ctx.fillRect(10, 20, 4, 2);
    ctx.fillRect(19, 20, 4, 2);
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(12, 21, 8, 3);
  } else if (itemId === ItemId.Biofuel) {
    ctx.fillStyle = '#92400e';
    ctx.fillRect(12, 4, 8, 4);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(7, 8, 18, 18);
    ctx.fillStyle = c1;
    ctx.fillRect(9, 10, 14, 14);
    ctx.fillStyle = c2;
    ctx.fillRect(12, 13, 8, 8);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(14, 14, 3, 3);
  } else if (itemId === ItemId.Shears) {
    ctx.fillStyle = c1;
    for (let i = 0; i < 10; i++) {
      ctx.fillRect(14 + i, 15 - i, 3, 3);
      ctx.fillRect(11 + i, 12 - i, 3, 3);
    }
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(12, 14, 4, 4);
    ctx.fillStyle = c2;
    ctx.fillRect(5, 17, 7, 6);
    ctx.fillRect(11, 21, 7, 6);
    ctx.fillStyle = '#09090b';
    ctx.fillRect(7, 19, 3, 2);
    ctx.fillRect(13, 23, 3, 2);
  } else if (itemId === ItemId.CookedSeaweed) {
    ctx.fillStyle = c1;
    ctx.fillRect(6, 11, 20, 11);
    ctx.fillRect(9, 9, 14, 14);
    ctx.fillStyle = '#14532d';
    ctx.fillRect(8, 13, 16, 3);
    ctx.fillRect(9, 18, 14, 3);
    ctx.fillStyle = c2;
    ctx.fillRect(10, 11, 4, 2);
    ctx.fillRect(17, 15, 5, 2);
  } else if (itemId === ItemId.Sticks) {
    ctx.fillStyle = c1;
    for (let i = 0; i < 18; i++) {
      ctx.fillRect(5 + i, 22 - i, 2, 2);
      ctx.fillRect(8 + i, 25 - i, 2, 2);
    }
  } else if (itemId === ItemId.Thread) {
    ctx.fillStyle = c2;
    ctx.fillRect(10, 8, 12, 16);
    ctx.fillStyle = c1;
    ctx.fillRect(9, 10, 14, 12);
    ctx.fillStyle = '#78716c';
    ctx.fillRect(11, 14, 10, 2);
  } else if (def.armorSlot) {
    ctx.fillStyle = c1;
    if (def.armorSlot === 'magic') {
      if (itemId === ItemId.BreathAmulet) {
        ctx.strokeStyle = '#67e8f9';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(16, 12, 6, Math.PI, 0);
        ctx.stroke();
        ctx.fillStyle = c1;
        ctx.fillRect(10, 14, 12, 12);
        ctx.fillStyle = c2;
        ctx.fillRect(13, 16, 6, 8);
      } else if (itemId === ItemId.SeaEarrings) {
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(10, 10, 4, Math.PI, 0);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(22, 10, 4, Math.PI, 0);
        ctx.stroke();
        ctx.fillStyle = c1;
        ctx.fillRect(6, 13, 8, 12);
        ctx.fillRect(18, 13, 8, 12);
        ctx.fillStyle = c2;
        ctx.fillRect(8, 15, 4, 8);
        ctx.fillRect(20, 15, 4, 8);
      } else if (itemId === ItemId.PearlNecklace) {
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(16, 14, 10, 0.25, Math.PI - 0.25);
        ctx.stroke();
        const pts: [number, number][] = [
          [7, 16],
          [10, 21],
          [16, 24],
          [22, 21],
          [25, 16],
        ];
        for (let i = 0; i < pts.length; i++) {
          const [px, py] = pts[i];
          const r = i === 2 ? 4 : 2.6;
          ctx.fillStyle = c2;
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = c1;
          ctx.beginPath();
          ctx.arc(px - 0.4, py - 0.4, r * 0.72, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.strokeStyle = c1;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(16, 16, 9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = c2;
        ctx.fillRect(13, 5, 6, 5);
        ctx.fillStyle = '#fdf4ff';
        ctx.fillRect(15, 6, 2, 2);
      }
    } else if (def.armorSlot === 'backpack') {
      ctx.fillRect(7, 8, 18, 18);
      ctx.fillRect(9, 5, 14, 4);
      ctx.fillStyle = c2;
      ctx.fillRect(10, 14, 12, 7);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(14, 12, 4, 3);
    } else if (def.armorSlot === 'head') {
      ctx.fillRect(8, 10, 16, 12);
      ctx.fillRect(6, 18, 20, 4);
      ctx.fillStyle = c2;
      ctx.fillRect(8, 18, 16, 3);
      if (itemId === ItemId.MinerHelmet) {
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(13, 9, 6, 5);
      }
    } else if (def.armorSlot === 'chest') {
      ctx.fillRect(6, 7, 20, 18);
      ctx.fillStyle = c2;
      ctx.fillRect(12, 7, 8, 5);
    } else if (def.armorSlot === 'legs') {
      ctx.fillRect(8, 7, 16, 8);
      ctx.fillRect(8, 14, 7, 12);
      ctx.fillRect(17, 14, 7, 12);
    } else {
      ctx.fillRect(7, 9, 8, 16);
      ctx.fillRect(17, 9, 8, 16);
      ctx.fillStyle = c2;
      ctx.fillRect(7, 21, 10, 4);
      ctx.fillRect(17, 21, 10, 4);
    }
  } else if (itemId === ItemId.Shield || itemId === ItemId.ReinforcedShield) {
    ctx.fillStyle = itemId === ItemId.ReinforcedShield ? '#64748b' : '#57534e';
    ctx.fillRect(6, 5, 20, 17);
    ctx.fillRect(9, 22, 14, 4);
    ctx.fillRect(12, 26, 8, 2);
    ctx.fillStyle = c1;
    ctx.fillRect(8, 7, 16, 14);
    ctx.fillRect(11, 21, 10, 4);
    ctx.fillStyle = c2;
    ctx.fillRect(14, 9, 4, 13);
    ctx.fillRect(10, 13, 12, 4);
    if (itemId === ItemId.ReinforcedShield) {
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(15, 14, 2, 2);
    }
  } else if (
    itemId === ItemId.PoisonFlask ||
    itemId === ItemId.InfectedFlask ||
    itemId === ItemId.InkFlask
  ) {
    ctx.fillStyle = '#785027';
    ctx.fillRect(13, 4, 6, 3);
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(12, 7, 8, 5);
    ctx.fillRect(8, 12, 16, 15);
    ctx.fillStyle = c1;
    ctx.fillRect(10, 15, 12, 10);
    ctx.fillStyle = c2;
    ctx.fillRect(12, 18, 8, 5);
  } else if (itemId === ItemId.RawBrick || itemId === ItemId.DriedBrick) {
    ctx.fillStyle = c1;
    ctx.fillRect(5, 10, 22, 12);
    ctx.fillStyle = c2;
    ctx.fillRect(7, 12, 18, 4);
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(5.5, 10.5, 21, 11);
  } else if (
    itemId === ItemId.EdibleMushroom ||
    itemId === ItemId.CookedMushroom ||
    itemId === ItemId.PoisonMushroom ||
    itemId === ItemId.InfectedMushroom
  ) {
    ctx.fillStyle =
      itemId === ItemId.InfectedMushroom
        ? '#4a1d3d'
        : itemId === ItemId.CookedMushroom
        ? '#d97706'
        : '#f5f0e1';
    ctx.fillRect(13, 16, 6, 11);
    ctx.fillStyle = c1;
    ctx.fillRect(6, 9, 20, 8);
    ctx.fillRect(9, 6, 14, 4);
    if (
      itemId === ItemId.PoisonMushroom ||
      itemId === ItemId.InfectedMushroom ||
      itemId === ItemId.CookedMushroom
    ) {
      ctx.fillStyle = c2;
      ctx.fillRect(10, 10, 3, 3);
      ctx.fillRect(18, 9, 3, 3);
    }
  } else if (itemId === ItemId.Coconut) {
    ctx.fillStyle = c1;
    ctx.fillRect(8, 7, 16, 18);
    ctx.fillRect(6, 10, 20, 12);
    ctx.fillStyle = '#3d210f';
    ctx.fillRect(12, 11, 2, 2);
    ctx.fillRect(18, 11, 2, 2);
    ctx.fillRect(15, 15, 2, 2);
    ctx.fillStyle = c2;
    ctx.fillRect(10, 19, 12, 3);
  } else if (
    itemId === ItemId.Coal ||
    itemId === ItemId.IronOre ||
    itemId === ItemId.Sulfur ||
    itemId === ItemId.IronIngot ||
    itemId === ItemId.InfectedIronIngot
  ) {
    if (itemId === ItemId.IronIngot || itemId === ItemId.InfectedIronIngot) {
      ctx.fillStyle = c1;
      ctx.fillRect(6, 12, 20, 10);
      ctx.fillStyle = c2;
      ctx.fillRect(8, 13, 16, 4);
    } else if (itemId === ItemId.Sulfur) {
      ctx.fillStyle = '#a16207';
      ctx.fillRect(8, 9, 16, 16);
      ctx.fillStyle = c1;
      ctx.fillRect(10, 7, 12, 16);
      ctx.fillRect(7, 13, 18, 10);
      ctx.fillStyle = c2;
      ctx.fillRect(11, 9, 5, 6);
      ctx.fillRect(17, 14, 5, 5);
    } else {
      ctx.fillStyle = c1;
      ctx.fillRect(7, 8, 18, 16);
      ctx.fillRect(9, 6, 14, 20);
      ctx.fillStyle = c2;
      ctx.fillRect(10, 10, 4, 4);
      ctx.fillRect(17, 15, 5, 4);
    }
  } else if (itemId === ItemId.Dynamite) {
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(8, 11, 5, 16);
    ctx.fillRect(13, 9, 6, 18);
    ctx.fillRect(19, 11, 5, 16);
    ctx.fillStyle = '#18181b';
    ctx.fillRect(7, 15, 18, 3);
    ctx.fillRect(7, 21, 18, 3);
    ctx.fillStyle = '#d6d3d1';
    ctx.fillRect(15, 5, 2, 5);
    ctx.fillStyle = c2;
    ctx.fillRect(14, 3, 4, 3);
  } else if (itemId === ItemId.C4) {
    ctx.fillStyle = '#27272a';
    ctx.fillRect(5, 8, 22, 16);
    ctx.fillStyle = c1;
    ctx.fillRect(7, 10, 18, 12);
    ctx.fillStyle = '#a1a1aa';
    ctx.fillRect(9, 12, 8, 8);
    ctx.fillStyle = '#14532d';
    ctx.fillRect(18, 12, 5, 4);
    ctx.fillStyle = c2;
    ctx.fillRect(19, 18, 4, 3);
  } else if (itemId === ItemId.InfectedSkull) {
    ctx.fillStyle = c1;
    ctx.fillRect(7, 6, 18, 14);
    ctx.fillRect(10, 19, 12, 7);
    ctx.fillStyle = '#1e1b4b';
    ctx.fillRect(9, 12, 5, 4);
    ctx.fillRect(18, 12, 5, 4);
    ctx.fillStyle = '#e879f9';
    ctx.fillRect(11, 13, 2, 2);
    ctx.fillRect(19, 13, 2, 2);
    ctx.fillStyle = c2;
    ctx.fillRect(12, 22, 2, 4);
    ctx.fillRect(18, 22, 2, 4);
  } else if (itemId === ItemId.ChitinPlate) {
    ctx.fillStyle = '#7c2d12';
    ctx.fillRect(5, 7, 22, 18);
    ctx.fillStyle = c1;
    ctx.fillRect(7, 9, 18, 14);
    ctx.fillStyle = c2;
    ctx.fillRect(9, 10, 14, 3);
    ctx.fillRect(9, 16, 14, 3);
    ctx.fillStyle = '#451a03';
    ctx.fillRect(8, 13, 16, 2);
    ctx.fillRect(8, 19, 16, 2);
  } else if (itemId === ItemId.Arrow || itemId === ItemId.MetalArrow) {
    ctx.fillStyle = c2;
    for (let i = 0; i < 16; i++) ctx.fillRect(6 + i, 24 - i, 2, 2);
    ctx.fillStyle = c1;
    ctx.fillRect(20, 5, 6, 6);
    if (itemId === ItemId.MetalArrow) {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(22, 6, 3, 3);
    }
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(4, 21, 5, 5);
  } else if (
    itemId === ItemId.RawMeat ||
    itemId === ItemId.CookedMeat ||
    itemId === ItemId.RawCrabMeat ||
    itemId === ItemId.CookedCrabMeat ||
    itemId === ItemId.RawOrcMeat ||
    itemId === ItemId.CookedOrcMeat ||
    itemId === ItemId.Hide ||
    itemId === ItemId.ToughHide
  ) {
    ctx.fillStyle = c1;
    ctx.fillRect(6, 9, 20, 14);
    ctx.fillRect(8, 7, 16, 18);
    ctx.fillStyle = c2;
    ctx.fillRect(10, 12, 6, 6);
    if (itemId === ItemId.RawCrabMeat || itemId === ItemId.CookedCrabMeat) {
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(6, 18, 4, 4);
      ctx.fillRect(22, 18, 4, 4);
    }
  } else if (itemId === ItemId.Tusk || itemId === ItemId.Fang || itemId === ItemId.Claws) {
    ctx.fillStyle = c1;
    ctx.fillRect(11, 5, 8, 12);
    ctx.fillRect(13, 16, 6, 7);
    ctx.fillRect(15, 22, 4, 5);
    ctx.fillStyle = c2;
    ctx.fillRect(11, 5, 8, 4);
  } else if (itemId === ItemId.WildBerries || itemId === ItemId.Blackberry) {
    ctx.fillStyle = '#367c2d';
    ctx.fillRect(11, 5, 10, 4);
    ctx.fillStyle = c1;
    ctx.fillRect(7, 11, 9, 9);
    ctx.fillRect(16, 10, 9, 9);
    ctx.fillRect(11, 17, 10, 9);
    ctx.fillStyle = c2;
    ctx.fillRect(9, 13, 3, 3);
    ctx.fillRect(18, 12, 3, 3);
    ctx.fillRect(13, 19, 3, 3);
  } else if (itemId === ItemId.CactusFruit || itemId === ItemId.CookedCactusFruit) {
    ctx.fillStyle = c1;
    ctx.fillRect(8, 7, 16, 18);
    ctx.fillRect(10, 5, 12, 22);
    ctx.fillStyle = c2;
    ctx.fillRect(11, 9, 4, 4);
    ctx.fillRect(18, 14, 3, 3);
    ctx.fillRect(12, 18, 4, 3);
  } else if (itemId === ItemId.Cactus) {
    ctx.fillStyle = c1;
    ctx.fillRect(10, 5, 12, 22);
    ctx.fillStyle = '#16421f';
    ctx.fillRect(14, 5, 4, 22);
    ctx.fillStyle = c2;
    ctx.fillRect(8, 10, 2, 2);
    ctx.fillRect(22, 13, 2, 2);
    ctx.fillRect(8, 19, 2, 2);
  } else if (itemId === ItemId.Fat) {
    ctx.fillStyle = c1;
    ctx.fillRect(7, 9, 18, 14);
    ctx.fillRect(9, 7, 14, 18);
    ctx.fillStyle = c2;
    ctx.fillRect(10, 10, 7, 5);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(11, 11, 3, 2);
  } else if (itemId === ItemId.ScorpionStinger) {
    ctx.fillStyle = c1;
    ctx.fillRect(8, 17, 8, 9);
    ctx.fillRect(13, 12, 7, 7);
    ctx.fillRect(18, 7, 5, 6);
    ctx.fillStyle = c2;
    ctx.fillRect(21, 5, 4, 4);
  } else if (itemId === ItemId.TigerHide) {
    ctx.fillStyle = c1;
    ctx.fillRect(6, 8, 20, 16);
    ctx.fillStyle = c2;
    ctx.fillRect(8, 10, 16, 3);
    ctx.fillRect(8, 16, 16, 3);
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(10, 20, 12, 3);
  } else if (itemId === ItemId.BerryBush || itemId === ItemId.BlackberryBush) {
    ctx.fillStyle = c1;
    ctx.fillRect(6, 8, 20, 18);
    ctx.fillRect(9, 5, 14, 22);
    ctx.fillStyle = itemId === ItemId.BlackberryBush ? '#11301b' : '#1e4a19';
    ctx.fillRect(8, 22, 16, 4);
    ctx.fillStyle = c2;
    ctx.fillRect(9, 10, 4, 4);
    ctx.fillRect(19, 12, 4, 4);
    ctx.fillRect(13, 17, 4, 4);
  } else if (itemId === ItemId.TallGrass || itemId === ItemId.LongGrass || itemId === ItemId.DryGrass) {
    const h = itemId === ItemId.LongGrass ? 18 : 12;
    const topY = 26 - h;
    ctx.fillStyle = c1;
    ctx.fillRect(8, topY + 3, 3, h - 3);
    ctx.fillRect(14, topY, 4, h);
    ctx.fillRect(21, topY + 2, 3, h - 2);
    ctx.fillStyle = c2;
    ctx.fillRect(11, topY + 4, 3, h - 4);
    ctx.fillRect(18, topY + 2, 3, h - 2);
    ctx.fillRect(15, topY - 2, 2, 3);
  } else if (itemId === ItemId.WildFlower) {
    ctx.fillStyle = '#367c2d';
    ctx.fillRect(14, 15, 4, 12);
    ctx.fillRect(10, 20, 4, 3);
    ctx.fillRect(18, 18, 4, 3);
    ctx.fillStyle = c2;
    ctx.fillRect(10, 8, 5, 5);
    ctx.fillRect(17, 8, 5, 5);
    ctx.fillRect(10, 13, 5, 5);
    ctx.fillRect(17, 13, 5, 5);
    ctx.fillStyle = c1;
    ctx.fillRect(13, 10, 6, 6);
  } else if (itemId === ItemId.InfectedOrchid || itemId === ItemId.SporeLily) {
    ctx.fillStyle = '#4c1d95';
    ctx.fillRect(14, 15, 4, 12);
    ctx.fillRect(9, 19, 5, 3);
    ctx.fillRect(18, 18, 5, 3);
    ctx.fillStyle = c1;
    ctx.fillRect(8, 8, 6, 6);
    ctx.fillRect(18, 8, 6, 6);
    ctx.fillRect(11, 13, 10, 5);
    ctx.fillStyle = c2;
    ctx.fillRect(13, 9, 6, 6);
  } else if (itemId === ItemId.FrostBell || itemId === ItemId.BorealSnowdrop) {
    ctx.fillStyle = '#2b6e68';
    ctx.fillRect(11, 8, 3, 19);
    ctx.fillRect(11, 8, 9, 3);
    ctx.fillStyle = c1;
    ctx.fillRect(15, 11, 8, 7);
    ctx.fillStyle = c2;
    ctx.fillRect(16, 15, 6, 4);
  } else if (itemId === ItemId.ArcticCotton) {
    ctx.fillStyle = '#526b5c';
    ctx.fillRect(10, 14, 3, 13);
    ctx.fillRect(19, 12, 3, 15);
    ctx.fillStyle = c2;
    ctx.fillRect(7, 10, 8, 6);
    ctx.fillRect(16, 8, 9, 7);
    ctx.fillStyle = c1;
    ctx.fillRect(8, 9, 6, 5);
    ctx.fillRect(17, 7, 7, 5);
  } else if (itemId === ItemId.TaigaFireweed) {
    ctx.fillStyle = '#2f6833';
    ctx.fillRect(14, 14, 4, 13);
    ctx.fillRect(10, 19, 4, 3);
    ctx.fillRect(18, 19, 4, 3);
    ctx.fillStyle = c1;
    ctx.fillRect(12, 6, 8, 12);
    ctx.fillStyle = c2;
    ctx.fillRect(13, 5, 6, 6);
  } else if (itemId === ItemId.AloeBush || itemId === ItemId.Succulent) {
    ctx.fillStyle = '#15803d';
    ctx.fillRect(12, 5, 8, 22);
    ctx.fillRect(6, 11, 6, 14);
    ctx.fillRect(20, 11, 6, 14);
    ctx.fillStyle = c2;
    ctx.fillRect(14, 6, 4, 17);
    ctx.fillRect(8, 12, 3, 10);
    ctx.fillRect(21, 12, 3, 10);
    if (itemId === ItemId.Succulent) {
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(15, 4, 2, 3);
    }
  } else if (itemId === ItemId.HeatCream) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(8, 11, 16, 15);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(10, 6, 12, 5);
    ctx.fillStyle = c1;
    ctx.fillRect(10, 14, 12, 9);
    ctx.fillStyle = c2;
    ctx.fillRect(14, 16, 4, 5);
    ctx.fillRect(13, 17, 6, 3);
  } else if (itemId === ItemId.Essence) {
    const grad = ctx.createRadialGradient(16, 16, 2, 16, 16, 11);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.45, c1);
    grad.addColorStop(1, c2);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(16, 16, 10, 0, Math.PI * 2);
    ctx.fill();
  } else if (itemId === ItemId.PoisonGland) {
    ctx.fillStyle = c1;
    ctx.fillRect(8, 9, 16, 14);
    ctx.fillRect(11, 6, 10, 19);
    ctx.fillStyle = c2;
    ctx.fillRect(12, 11, 5, 5);
    ctx.fillRect(18, 15, 4, 4);
  } else if (itemId === ItemId.Leaves || itemId === ItemId.SpruceLeaves || itemId === ItemId.PineLeaves) {
    ctx.fillStyle =
      itemId === ItemId.SpruceLeaves
        ? '#0f2b1c'
        : itemId === ItemId.PineLeaves
        ? '#14381d'
        : '#1b4616';
    ctx.fillRect(5, 6, 22, 20);
    ctx.fillStyle = c1;
    ctx.fillRect(7, 8, 8, 8);
    ctx.fillRect(17, 7, 8, 9);
    ctx.fillRect(8, 17, 9, 7);
    ctx.fillStyle = c2;
    ctx.fillRect(10, 10, 4, 4);
    ctx.fillRect(19, 14, 4, 5);
    ctx.fillRect(12, 19, 4, 3);
  } else if (itemId === ItemId.Ice || itemId === ItemId.FragileIce) {
    ctx.fillStyle = c1;
    ctx.fillRect(5, 6, 22, 21);
    ctx.fillStyle = c2;
    ctx.fillRect(7, 8, 9, 3);
    ctx.fillRect(14, 13, 8, 3);
    ctx.fillRect(8, 19, 11, 3);
    if (itemId === ItemId.FragileIce) {
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(11, 8, 2, 16);
      ctx.fillRect(13, 14, 7, 2);
      ctx.fillRect(19, 16, 2, 8);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(5, 6, 22, 21);
  } else if (itemId === ItemId.ThornyBush) {
    ctx.fillStyle = '#3f3225';
    ctx.fillRect(8, 20, 16, 6);
    ctx.fillStyle = c1;
    ctx.fillRect(7, 11, 5, 13);
    ctx.fillRect(13, 7, 6, 17);
    ctx.fillRect(20, 10, 5, 14);
    ctx.fillStyle = c2;
    ctx.fillRect(5, 13, 3, 2);
    ctx.fillRect(24, 12, 3, 2);
    ctx.fillRect(11, 5, 2, 4);
    ctx.fillRect(18, 6, 2, 4);
    ctx.fillRect(9, 17, 3, 2);
    ctx.fillRect(21, 18, 3, 2);
  } else if (itemId === ItemId.ThornyBushSeeds) {
    ctx.fillStyle = c1;
    ctx.fillRect(7, 15, 5, 6);
    ctx.fillRect(14, 9, 5, 7);
    ctx.fillRect(20, 17, 5, 6);
    ctx.fillStyle = c2;
    ctx.fillRect(8, 14, 2, 3);
    ctx.fillRect(15, 8, 2, 3);
    ctx.fillRect(21, 16, 2, 3);
  } else if (
    itemId === ItemId.CoalOreBlock ||
    itemId === ItemId.IronOreBlock ||
    itemId === ItemId.SulfurOreBlock
  ) {
    ctx.fillStyle = c1;
    ctx.fillRect(5, 6, 22, 21);
    ctx.fillStyle = '#52565e';
    ctx.fillRect(7, 8, 18, 17);
    ctx.fillStyle = c2;
    ctx.fillRect(8, 9, 5, 4);
    ctx.fillRect(18, 10, 4, 5);
    ctx.fillRect(11, 17, 6, 4);
    ctx.fillRect(19, 19, 4, 3);
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 2;
    ctx.strokeRect(5, 6, 22, 21);
  } else if (def.spawnMobType) {
    // Glowing faceted summoning sphere icon with orbital rune band
    const grad = ctx.createRadialGradient(13, 12, 2, 16, 16, 12);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.28, c2);
    grad.addColorStop(0.76, c1);
    grad.addColorStop(1, '#09090b');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(16, 16, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = c2;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(16, 16, 13, 4.2, -0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(11, 9, 3, 3);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(16, 16, 11, 0, Math.PI * 2);
    ctx.stroke();
  } else if (itemId === ItemId.Sinew) {
    ctx.fillStyle = c1;
    ctx.fillRect(6, 14, 20, 4);
    ctx.fillRect(8, 10, 16, 3);
    ctx.fillStyle = c2;
    ctx.fillRect(5, 13, 4, 6);
    ctx.fillRect(23, 13, 4, 6);
  } else if (itemId === ItemId.ResourceSack) {
    // Tied burlap resource sack with golden tie & shine
    ctx.fillStyle = '#784820';
    ctx.fillRect(11, 5, 10, 5);
    ctx.fillStyle = c1;
    ctx.fillRect(7, 11, 18, 16);
    ctx.fillRect(9, 9, 14, 18);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(9, 13, 14, 11);
    ctx.fillStyle = c2;
    ctx.fillRect(10, 9, 12, 3);
    ctx.fillRect(14, 15, 4, 5);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(15, 16, 2, 2);
  } else if (itemId === ItemId.Totem) {
    ctx.fillStyle = '#52525b';
    ctx.fillRect(6, 23, 20, 5);
    ctx.fillStyle = '#5c3a1e';
    ctx.fillRect(10, 8, 12, 16);
    ctx.fillStyle = c1;
    ctx.fillRect(12, 5, 8, 5);
    ctx.fillStyle = c2;
    ctx.fillRect(12, 11, 3, 3);
    ctx.fillRect(17, 11, 3, 3);
    ctx.fillRect(13, 17, 6, 4);
  } else if (itemId === ItemId.Altar) {
    // Obsidian ritual altar table with glowing violet diamond crystal
    ctx.fillStyle = '#18181b';
    ctx.fillRect(5, 22, 22, 6);
    ctx.fillStyle = c1;
    ctx.fillRect(7, 13, 18, 10);
    ctx.fillStyle = '#581c87';
    ctx.fillRect(5, 13, 22, 3);
    ctx.fillStyle = c2;
    ctx.fillRect(13, 4, 6, 8);
    ctx.fillRect(11, 6, 10, 4);
    ctx.fillStyle = '#fdf4ff';
    ctx.fillRect(15, 7, 2, 2);
  } else if (itemId === ItemId.Chest) {
    ctx.fillStyle = '#5c3a1e';
    ctx.fillRect(4, 7, 24, 18);
    ctx.fillStyle = c1;
    ctx.fillRect(6, 9, 20, 14);
    ctx.fillStyle = '#3d2410';
    ctx.fillRect(4, 14, 24, 2);
    ctx.fillStyle = c2;
    ctx.fillRect(14, 12, 4, 6);
  } else if (itemId === ItemId.Sign) {
    ctx.fillStyle = '#785027';
    ctx.fillRect(14, 17, 4, 11);
    ctx.fillStyle = c1;
    ctx.fillRect(5, 6, 22, 12);
    ctx.strokeStyle = c2;
    ctx.lineWidth = 2;
    ctx.strokeRect(5, 6, 22, 12);
    ctx.fillStyle = c2;
    ctx.fillRect(8, 10, 16, 2);
    ctx.fillRect(8, 13, 12, 2);
  } else if (itemId === ItemId.Grinder) {
    ctx.fillStyle = '#5c3a1e';
    ctx.fillRect(5, 8, 22, 19);
    ctx.fillStyle = '#3f3f46';
    ctx.fillRect(5, 5, 22, 6);
    ctx.fillStyle = c1;
    ctx.fillRect(9, 13, 14, 10);
    ctx.fillStyle = '#e4e4e7';
    ctx.fillRect(11, 6, 3, 4);
    ctx.fillRect(18, 6, 3, 4);
  } else if (itemId === ItemId.Cutter) {
    ctx.fillStyle = c2;
    ctx.fillRect(6, 13, 14, 6);
    ctx.fillStyle = c1;
    ctx.fillRect(18, 10, 9, 8);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(25, 9, 3, 6);
  } else if (itemId === ItemId.Book) {
    ctx.fillStyle = c1;
    ctx.fillRect(6, 5, 20, 22);
    ctx.fillStyle = c2;
    ctx.fillRect(21, 7, 4, 18);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(10, 9, 8, 5);
  } else if (itemId === ItemId.Bandage) {
    ctx.fillStyle = c1;
    ctx.fillRect(5, 11, 22, 10);
    ctx.fillStyle = '#d6d3d1';
    ctx.fillRect(8, 11, 3, 10);
    ctx.fillRect(21, 11, 3, 10);
    ctx.fillStyle = c2;
    ctx.fillRect(14, 13, 4, 6);
    ctx.fillRect(13, 14, 6, 4);
  } else if (itemId === ItemId.HealingSalve) {
    ctx.fillStyle = '#785027';
    ctx.fillRect(9, 7, 14, 4);
    ctx.fillStyle = '#15803d';
    ctx.fillRect(7, 11, 18, 15);
    ctx.fillStyle = c1;
    ctx.fillRect(9, 13, 14, 11);
    ctx.fillStyle = c2;
    ctx.fillRect(12, 16, 8, 5);
  } else if (itemId === ItemId.AloeResin) {
    ctx.fillStyle = c1;
    ctx.fillRect(13, 6, 6, 6);
    ctx.fillRect(10, 11, 12, 12);
    ctx.fillRect(12, 22, 8, 4);
    ctx.fillStyle = c2;
    ctx.fillRect(12, 13, 4, 5);
  } else if (itemId === ItemId.AnglerLantern) {
    ctx.fillStyle = '#334155';
    ctx.fillRect(13, 5, 6, 4);
    ctx.fillStyle = c1;
    ctx.fillRect(9, 9, 14, 16);
    ctx.fillStyle = c2;
    ctx.fillRect(12, 12, 8, 9);
  } else if (
    itemId === ItemId.Aquamarine ||
    itemId === ItemId.DeathAmethyst ||
    itemId === ItemId.GluttonyEmerald ||
    itemId === ItemId.SeaSapphire
  ) {
    ctx.fillStyle = c1;
    ctx.fillRect(12, 5, 8, 22);
    ctx.fillRect(8, 10, 16, 12);
    ctx.fillStyle = c2;
    ctx.fillRect(12, 9, 5, 8);
  } else if (itemId === ItemId.Pearl) {
    ctx.fillStyle = '#bae6fd';
    ctx.beginPath();
    ctx.arc(16, 16, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(16, 15, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(11, 10, 4, 4);
  } else if (itemId === ItemId.ClamShell) {
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(7, 11, 18, 13);
    ctx.fillStyle = c1;
    ctx.fillRect(5, 8, 22, 12);
    ctx.fillStyle = c2;
    ctx.fillRect(9, 10, 3, 9);
    ctx.fillRect(15, 9, 3, 10);
    ctx.fillRect(21, 10, 3, 9);
  } else if (itemId === ItemId.OctopusTentacle) {
    ctx.fillStyle = c1;
    ctx.fillRect(8, 17, 7, 10);
    ctx.fillRect(11, 10, 7, 10);
    ctx.fillRect(16, 6, 7, 9);
    ctx.fillStyle = c2;
    ctx.fillRect(10, 20, 3, 3);
    ctx.fillRect(13, 13, 3, 3);
    ctx.fillRect(18, 8, 3, 3);
  } else if (itemId === ItemId.OctopusEye) {
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(16, 16, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c1;
    ctx.beginPath();
    ctx.arc(16, 16, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c2;
    ctx.fillRect(12, 14, 8, 4);
    ctx.fillStyle = '#09090b';
    ctx.fillRect(13, 15, 6, 2);
  } else if (
    itemId === ItemId.CoralPink ||
    itemId === ItemId.CoralCyan ||
    itemId === ItemId.CoralYellow ||
    itemId === ItemId.CoralPurple ||
    itemId === ItemId.CoralOrange
  ) {
    ctx.fillStyle = c1;
    ctx.fillRect(14, 15, 4, 13);
    ctx.fillRect(8, 9, 5, 11);
    ctx.fillRect(19, 8, 5, 12);
    ctx.fillStyle = c2;
    ctx.fillRect(9, 6, 4, 5);
    ctx.fillRect(14, 5, 4, 11);
    ctx.fillRect(20, 5, 4, 5);
  } else if (itemId === ItemId.OctopusEgg) {
    ctx.fillStyle = c1;
    ctx.fillRect(9, 7, 14, 18);
    ctx.fillRect(11, 5, 10, 22);
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(11, 10, 4, 5);
    ctx.fillStyle = c2;
    ctx.fillRect(17, 16, 4, 5);
  } else if (itemId === ItemId.WheatSeeds) {
    ctx.fillStyle = c1;
    ctx.fillRect(7, 15, 5, 6);
    ctx.fillRect(14, 9, 5, 7);
    ctx.fillRect(20, 17, 5, 6);
    ctx.fillStyle = c2;
    ctx.fillRect(8, 16, 2, 2);
    ctx.fillRect(15, 10, 2, 3);
    ctx.fillRect(21, 18, 2, 2);
  } else if (itemId === ItemId.Wheat) {
    ctx.fillStyle = '#65a30d';
    ctx.fillRect(14, 18, 3, 10);
    ctx.fillStyle = c1;
    ctx.fillRect(11, 6, 9, 14);
    ctx.fillStyle = c2;
    ctx.fillRect(12, 7, 3, 4);
    ctx.fillRect(16, 10, 3, 4);
    ctx.fillRect(12, 13, 3, 4);
  } else if (itemId === ItemId.Bread) {
    ctx.fillStyle = '#78350f';
    ctx.fillRect(4, 15, 24, 9);
    ctx.fillStyle = c1;
    ctx.fillRect(5, 10, 22, 11);
    ctx.fillStyle = c2;
    ctx.fillRect(8, 11, 5, 4);
    ctx.fillRect(15, 11, 5, 4);
    ctx.fillRect(22, 12, 3, 3);
  } else if (itemId === ItemId.Scarecrow) {
    ctx.fillStyle = '#78350f';
    ctx.fillRect(14, 14, 4, 14);
    ctx.fillRect(6, 14, 20, 3);
    ctx.fillStyle = '#ca8a04';
    ctx.fillRect(10, 13, 12, 8);
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(11, 6, 10, 7);
    ctx.fillStyle = '#92400e';
    ctx.fillRect(8, 5, 16, 3);
    ctx.fillRect(11, 2, 10, 4);
  } else if (itemId === ItemId.Chitin || itemId === ItemId.ChitinCloth || itemId === ItemId.Cellulose) {
    ctx.fillStyle = c1;
    ctx.fillRect(6, 7, 20, 18);
    ctx.fillStyle = c2;
    ctx.fillRect(9, 10, 14, 4);
    ctx.fillRect(9, 18, 14, 4);
  } else if (itemId === ItemId.SnowLayer) {
    ctx.fillStyle = c2;
    ctx.fillRect(4, 18, 24, 9);
    ctx.fillStyle = c1;
    ctx.fillRect(4, 15, 24, 6);
    ctx.strokeStyle = 'rgba(100,116,139,0.5)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(4.5, 15.5, 23, 11);
  } else if (itemId === ItemId.Seaweed || itemId === ItemId.ThornySeaweed) {
    ctx.fillStyle = c1;
    ctx.fillRect(8, 10, 4, 18);
    ctx.fillRect(15, 6, 4, 22);
    ctx.fillRect(21, 13, 4, 15);
    ctx.fillStyle = c2;
    ctx.fillRect(6, 13, 4, 3);
    ctx.fillRect(18, 9, 4, 3);
    ctx.fillRect(13, 18, 4, 3);
  } else if (itemId === ItemId.Dripstone) {
    ctx.fillStyle = c1;
    ctx.fillRect(11, 5, 10, 8);
    ctx.fillRect(12, 13, 8, 7);
    ctx.fillRect(14, 20, 4, 7);
    ctx.fillStyle = c2;
    ctx.fillRect(15, 7, 3, 16);
  } else if (itemId === ItemId.BedSkull) {
    ctx.fillStyle = c1;
    ctx.fillRect(7, 7, 18, 13);
    ctx.fillRect(10, 20, 12, 6);
    ctx.fillStyle = '#18181b';
    ctx.fillRect(10, 12, 4, 4);
    ctx.fillRect(18, 12, 4, 4);
    ctx.fillStyle = c2;
    ctx.fillRect(13, 21, 2, 4);
    ctx.fillRect(17, 21, 2, 4);
  } else if (itemId === ItemId.CrabAltarClaw) {
    ctx.fillStyle = c1;
    ctx.fillRect(8, 10, 16, 14);
    ctx.fillRect(6, 5, 8, 9);
    ctx.fillRect(18, 6, 8, 8);
    ctx.fillStyle = c2;
    ctx.fillRect(10, 14, 12, 4);
  } else {
    ctx.fillStyle = c1;
    ctx.fillRect(5, 6, 22, 10);
    ctx.fillStyle = c2;
    ctx.fillRect(5, 16, 22, 11);
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(5, 6, 22, 21);
  }

  const url = canvas.toDataURL('image/png');
  iconCache.set(cacheKey, url);
  return url;
}

export interface ArmorThermalBounds {
  coldResist: number;
  heatResist: number;
  coldMinC: number;
  heatMaxC: number;
}

export function getArmorThermalBounds(
  armor: Record<ArmorSlotType, InventorySlot | null>,
): ArmorThermalBounds {
  let coldSum = 0;
  let heatSum = 0;
  for (const k of ['head', 'chest', 'legs', 'feet'] as ArmorSlotType[]) {
    const piece = armor[k];
    if (!piece) continue;
    const def = ITEMS[piece.itemId];
    if (def?.coldResist) coldSum += def.coldResist;
    if (def?.heatResist) heatSum += def.heatResist;
  }
  const coldResist = coldSum >= 1.0 ? 1.0 : Math.min(0.95, Math.max(0, coldSum));
  const heatResist = Math.min(0.95, Math.max(0, heatSum));
  const coldMinC = coldResist >= 1.0 ? -50 : Number((5 - coldResist * 28).toFixed(1));
  const heatMaxC = Number((25 + heatResist * 26).toFixed(1));
  return { coldResist, heatResist, coldMinC, heatMaxC };
}

export interface MobTooltipStat {
  hp: number;
  damage: number;
  speedNorm: number; // 7 = скорость кролика
  isBoss?: boolean;
  traits: string;
}

export const MOB_TOOLTIP_STATS: Record<MobType, MobTooltipStat> = {
  rabbit: { hp: 4, damage: 0, speedNorm: 7, traits: 'Мирный, пугливый' },
  crab: { hp: 3, damage: 1, speedNorm: 3, traits: 'Прибрежный, нейтральный' },
  fish: { hp: 4, damage: 0, speedNorm: 4, traits: 'Водный, мирный' },
  squid: { hp: 16, damage: 6, speedNorm: 5, traits: 'Водный, брызгает чернилами' },
  anglerfish: { hp: 45, damage: 10, speedNorm: 5, traits: 'Агрессивный, светится в глубине' },
  king_crab: { hp: 950, damage: 18, speedNorm: 6, isBoss: true, traits: 'БОСС: водовороты, водяные шары, броня' },
  skeleton_prospector: { hp: 36, damage: 7, speedNorm: 3, traits: 'Агрессивный, шахтный скелет' },
  cave_spider: { hp: 24, damage: 3, speedNorm: 8, traits: 'Агрессивный, потолки пещер и паутина' },
  infected_rabbit: { hp: 12, damage: 2, speedNorm: 7, traits: 'Агрессивный, заражённый лес' },
  boar: { hp: 15, damage: 2, speedNorm: 4, traits: 'Нейтральный, при ударе атакует' },
  wolf: { hp: 12, damage: 3, speedNorm: 6, traits: 'Стая (вожак 18 ХП), охотится на кроликов и лис' },
  bear: { hp: 40, damage: 5, speedNorm: 5, traits: 'Агрессивный, сильный удар' },
  skeleton_guard: { hp: 20, damage: 4, speedNorm: 4, traits: 'Агрессивный, ближний бой' },
  skeleton_archer: { hp: 16, damage: 2.5, speedNorm: 3, traits: 'Агрессивный, стреляет из лука' },
  orc: { hp: 60, damage: 5, speedNorm: 4, traits: 'Агрессивный, тяжеловес' },
  prospector_goblin: { hp: 18, damage: 6, speedNorm: 3, traits: 'Торговец (враждебен при атаке)' },
  goblin_peasant: { hp: 14, damage: 1.5, speedNorm: 6, traits: 'Трущобы и лагеря гоблинов' },
  goblin_hunter: { hp: 18, damage: 3, speedNorm: 6, traits: 'Агрессивный, дальний бой (лук)' },
  goblin_elder: { hp: 20, damage: 5, speedNorm: 5, traits: 'Агрессивный, шаман-подрывник и призыватель' },
  goblin_guard: { hp: 30, damage: 7, speedNorm: 3, traits: 'Агрессивный, копьё и броня' },
  goblin_mud: { hp: 16, damage: 2, speedNorm: 6, traits: 'Агрессивный, бросает замедляющую грязь' },
  goblin_helper: { hp: 15, damage: 3, speedNorm: 6, traits: 'Союзный помощник с кинжалом' },
  goblin_mother: { hp: 500, damage: 0, speedNorm: 0, isBoss: true, traits: 'БОСС: метает динамит и призывает орду' },
  bat: { hp: 6, damage: 2, speedNorm: 8, traits: 'Агрессивный, летает в пещерах' },
  lich: { hp: 400, damage: 8, speedNorm: 4, isBoss: true, traits: 'БОСС: тёмная магия и призыв миньонов' },
  lich_hand: { hp: 45, damage: 4, speedNorm: 0, traits: 'Призванная костяная рука босса' },
  fox: { hp: 8, damage: 0, speedNorm: 7, traits: 'Мирный, пугливый, охотится на кроликов' },
  brown_bear: { hp: 60, damage: 7.5, speedNorm: 5, traits: 'Агрессивный, усиленный северный зверь' },
  amur_tiger: { hp: 120, damage: 15, speedNorm: 7, traits: 'Агрессивный, засада в снежной пещере' },
  black_scorpion: { hp: 16, damage: 3, speedNorm: 3, traits: 'Агрессивный, ядовитое жало' },
  solifuge: { hp: 18, damage: 5, speedNorm: 7, traits: 'Нейтральный, стремительная пустынная фаланга' },
  camel: { hp: 50, damage: 10, speedNorm: 3, traits: 'Приручаемый ягодами, езда и 30 слотов' },
  jerboa: { hp: 10, damage: 1, speedNorm: 7, traits: 'Нейтральный, прыгучий грызун' },
  coyote: { hp: 14, damage: 4.2, speedNorm: 7, traits: 'Стаи в пустыне (вожак 20 ХП)' },
  giant_clam: { hp: 20, damage: 0, speedNorm: 5, traits: 'Мирный, пугается и уплывает рывками; в панцире получает 10% урона' },
  shark: { hp: 40, damage: 10, speedNorm: 7, traits: 'Агрессивная: атакует рывком и отплывает; чует кровь в 5× дальше' },
  giant_octopus: { hp: 500, damage: 15, speedNorm: 5, isBoss: true, traits: 'БОСС: 5 фаз, удары щупальцами, вихрь 10 ур/с и призыв осьминожков' },
  baby_octopus: { hp: 20, damage: 3, speedNorm: 4, traits: 'Миньон осьминога: атакует под водой' },
  knight_octopus: { hp: 20, damage: 2, speedNorm: 4, traits: 'В шлеме: плюётся пузырьками на расстоянии' },
  tokar: { hp: 30, damage: 5, speedNorm: 8, traits: 'Агрессивный: плюётся ядом (5 + 5 за 5с), быстрая перебежка после паузы 2с' },
  red_venomtooth: { hp: 20, damage: 6, speedNorm: 10, traits: 'Агрессивный: самая высокая скорость в игре, стремительные укусы' },
  scarab: { hp: 4, damage: 0, speedNorm: 5, traits: 'Мирный летающий жук Красной пустыни, редкий (30–50 опыта)' },
  irradiated_boar: { hp: 19, damage: 2.5, speedNorm: 5, traits: 'Около РТ: быстрее и живучее обычного кабана' },
};

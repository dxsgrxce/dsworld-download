export enum BlockId {
  Air = 0,
  Turf = 1, // Дёрн (1 слой)
  Dirt = 2, // Земля (5 слоев)
  Stone = 3, // Камень (150 слоев)
  Bedrock = 4, // Коренная порода (неразрушаемая, 1 слой)
  WoodLog = 5, // Бревно дерева
  Leaves = 6, // Листва
  CoalOre = 7, // Угольная руда
  IronOre = 8, // Железная руда
  Sand = 9, // Песок (рядом с прудом)
  Water = 10, // Вода (пруд)
  Planks = 11, // Доски
  Cobblestone = 12, // Булыжник
  Workbench = 13, // Рабочий стол (Верстак)
  Furnace = 14, // Печка
  ImprovedFurnace = 15, // Улучшенная печь
  ClayBlock = 16, // Блок глины
  RawBrick = 17,
  DriedBrick = 18,
  // 19: removed BrickWall
  Glass = 20, // Стекло
  Torch = 21, // Факел
  EdibleMushroom = 22, // Съедобный гриб
  PoisonMushroom = 23, // Ядовитый гриб
  BerryBushRipe = 24, // Ягодный куст (с ягодами)
  BerryBushEmpty = 25, // Ягодный куст (созревает после сбора)
  TallGrass = 26, // Лесная трава
  WildFlower = 27, // Лесной цветок
  LongGrass = 28, // Длинная лесная трава (в 2 блока)
  BerryBushSapling = 29, // Посаженный куст (растёт 5 минут)
  Chest = 30, // Сундук
  FlowingWater = 31, // Текущая вода
  InfectedTurf = 32, // Заражённый дёрн
  InfectedWoodLog = 33, // Заражённое дерево
  InfectedLeaves = 34, // Заражённая листва
  InfectedMushroom = 35, // Заражённый гриб
  Altar = 36, // Алтарь призыва
  SmithingTable = 37, // Стол кузнеца
  MossyStone = 38, // Замшелый камень
  CaveMoss = 39, // Пещерный мох
  Dripstone = 40, // Капельник (сталактит/сталагмит)
  Gravel = 41, // Гравий
  Seaweed = 42, // Водоросли
  WoodLogX = 43, // Поваленное бревно (ось X)
  WoodLogZ = 44, // Поваленное бревно (ось Z)
  InfectedWoodLogX = 45, // Заражённое поваленное бревно (ось X)
  InfectedWoodLogZ = 46, // Заражённое поваленное бревно (ось Z)
  PalmLog = 47, // Ствол пальмы
  PalmLeaves = 48, // Листва пальмы
  CoconutCluster = 49, // Кокос на пальме
  Boulder = 50, // Прибрежный валун
  ThornySeaweed = 51, // Колючие водоросли (заражённая вода)
  BedSkull = 52, // Череп на дне заражённой воды
  Totem = 53, // Тотем возрождения
  AloeBush = 54, // Куст алоэ (океанические архипелаги)
  CrabAltarClaw = 55, // Клешня короля-краба (призыв босса на архипелаге)
  Grinder = 56, // Измельчитель
  Sign = 57, // Табличка
  SulfurOre = 58, // Серная руда
  Mud = 59, // Грязь (Пустошь)
  TilledSoilDry = 60, // Вспаханная земля (сухая)
  TilledSoilWet = 61, // Вспаханная земля (увлажнённая)
  Wheat1 = 62, // Пшеница стадия 1
  Wheat2 = 63, // Пшеница стадия 2
  Wheat3 = 64, // Пшеница стадия 3
  Wheat4 = 65, // Пшеница стадия 4
  Wheat5 = 66, // Пшеница стадия 5 (спелая)
  WastelandLog = 67, // Сухое ветвистое дерево Пустоши
  ThornyBush = 68, // Сухие колючие заросли
  ThornyBushSapling = 69, // Саженец колючих кустов
  TaigaTurf = 70, // Дёрн тайги
  TundraTurf = 71, // Замёрзший дёрн тундры
  SnowBlock = 72, // Снег (полный блок)
  SnowLayer = 73, // Тонкий слой снега
  SpruceLog = 74, // Бревно ели
  MossySpruceLog = 75, // Замшелое бревно ели
  SpruceLogX = 76, // Поваленное бревно ели (X)
  SpruceLogZ = 77, // Поваленное бревно ели (Z)
  MossySpruceLogX = 78, // Замшелое поваленное бревно ели (X)
  MossySpruceLogZ = 79, // Замшелое поваленное бревно ели (Z)
  SpruceLeaves = 80, // Хвоя ели
  BlackberryBushRipe = 81, // Куст колючей ежевики (с ягодами)
  BlackberryBushEmpty = 82, // Куст колючей ежевики (созревает)
  BlackberryBushSapling = 83, // Саженец колючей ежевики
  Cactus = 84, // Кактус
  CactusFruit = 85, // Плод кактуса
  Ice = 86, // Лёд
  FragileIce = 87, // Хрупкий лёд
  DryGrass = 88, // Засохшая трава (Пустошь)
  PineLog = 89, // Бревно сосны
  PineLogX = 90, // Поваленное бревно сосны (X)
  PineLogZ = 91, // Поваленное бревно сосны (Z)
  PineLeaves = 92, // Хвоя сосны
  CoralPink = 93, // Розовый коралл
  CoralCyan = 94, // Бирюзовый коралл
  CoralYellow = 95, // Жёлтый коралл
  CoralPurple = 96, // Фиолетовый коралл
  CoralOrange = 97, // Оранжевый коралл
  OctopusAltarPillar = 98, // Колонна осьминожьего алтаря
  OctopusNest = 99, // Гнездо осьминогов
  OctopusEgg = 100, // Яйцо осьминога
  InfectedOrchid = 101, // Заражённая орхидея (заражённый лес)
  SporeLily = 102, // Споровая лилия (заражённый лес)
  FrostBell = 103, // Морозный колокольчик (тундра)
  ArcticCotton = 104, // Полярная пушица (тундра)
  TaigaFireweed = 105, // Таёжный иван-чай (тайга)
  BorealSnowdrop = 106, // Таёжный первоцвет (тайга)
  OilLamp = 107, // Масляная лампа
  TigerRug = 108, // Ковёр из шкуры амурского тигра
  RedSand = 109, // Красный песок (Красная пустыня)
  RedRock = 110, // Красный камень (Красная пустыня)
  Succulent = 111, // Суккулент (Красная пустыня)
}

export enum ItemId {
  // Placeable / resource blocks
  Turf = 'turf',
  TaigaTurf = 'taiga_turf',
  TundraTurf = 'tundra_turf',
  InfectedTurf = 'infected_turf',
  SnowBlock = 'snow_block',
  SnowLayer = 'snow_layer',
  Dirt = 'dirt',
  Mud = 'mud',
  TilledSoilDry = 'tilled_soil_dry',
  TilledSoilWet = 'tilled_soil_wet',
  Stone = 'stone',
  Bedrock = 'bedrock',
  MossyStone = 'mossy_stone',
  CaveMoss = 'cave_moss',
  Dripstone = 'dripstone',
  Boulder = 'boulder',
  WoodLog = 'wood_log',
  InfectedWoodLog = 'infected_wood_log',
  SpruceLog = 'spruce_log',
  MossySpruceLog = 'mossy_spruce_log',
  PineLog = 'pine_log',
  PalmLog = 'palm_log',
  WastelandLog = 'wasteland_log',
  Leaves = 'leaves',
  InfectedLeaves = 'infected_leaves',
  SpruceLeaves = 'spruce_leaves',
  PineLeaves = 'pine_leaves',
  PalmLeaves = 'palm_leaves',
  Ice = 'ice',
  FragileIce = 'fragile_ice',
  Cactus = 'cactus',
  Planks = 'planks',
  Sticks = 'sticks',
  Thread = 'thread',
  Cobblestone = 'cobblestone',
  Workbench = 'workbench',
  Furnace = 'furnace',
  ImprovedFurnace = 'improved_furnace',
  SmithingTable = 'smithing_table',
  Sand = 'sand',
  RedSand = 'red_sand',
  RedRock = 'red_rock',
  Gravel = 'gravel',
  Glass = 'glass',
  Clay = 'clay',
  ClayBlock = 'clay_block',
  RawBrick = 'raw_brick',
  DriedBrick = 'dried_brick',
  Torch = 'torch',
  OilLamp = 'oil_lamp',
  TigerRug = 'tiger_rug',
  Chest = 'chest',
  Totem = 'totem',
  Altar = 'altar',
  CrabAltarClaw = 'crab_altar_claw',
  Seaweed = 'seaweed',
  ThornySeaweed = 'thorny_seaweed',
  BedSkull = 'bed_skull',
  Sign = 'sign',
  Grinder = 'grinder',
  Scarecrow = 'scarecrow',

  // Ores & smelting
  Coal = 'coal',
  Biofuel = 'biofuel',
  IronOre = 'iron_ore',
  Sulfur = 'sulfur',
  CoalOreBlock = 'coal_ore_block',
  IronOreBlock = 'iron_ore_block',
  SulfurOreBlock = 'sulfur_ore_block',
  IronIngot = 'iron_ingot',
  InfectedIronIngot = 'infected_iron_ingot',
  Dynamite = 'dynamite',
  C4 = 'c4',

  // Tools & weapons (PointedStick -> Bone -> Stone -> Iron -> Infected, Buckets, Building Hammer, Bow, Cutter, Hoes)
  PointedStick = 'pointed_stick',
  BoneBlade = 'bone_blade',
  BonePickaxe = 'bone_pickaxe',
  BoneAxe = 'bone_axe',
  BoneShovel = 'bone_shovel',
  BoneHoe = 'bone_hoe',
  StonePickaxe = 'stone_pickaxe',
  IronPickaxe = 'iron_pickaxe',
  StoneShovel = 'stone_shovel',
  IronShovel = 'iron_shovel',
  StoneAxe = 'stone_axe',
  IronAxe = 'iron_axe',
  StoneHoe = 'stone_hoe',
  IronHoe = 'iron_hoe',
  StoneSpear = 'stone_spear',
  IronSpear = 'iron_spear',
  InfectedBlade = 'infected_blade',
  InfectedPickaxe = 'infected_pickaxe',
  InfectedAxe = 'infected_axe',
  InfectedShovel = 'infected_shovel',
  InfectedHoe = 'infected_hoe',
  InfectedSpear = 'infected_spear',
  WoodenBucket = 'wooden_bucket',
  IronBucket = 'iron_bucket',
  BuildingHammer = 'building_hammer',
  Bow = 'bow',
  OctopusBow = 'octopus_bow',
  Cutter = 'cutter',
  Shears = 'shears',

  // Armor / Clothing, Backpack & Magic accessories
  ClothHat = 'cloth_hat', // Тканевая шапка
  RagsChest = 'rags_chest', // Лохмотья
  SackPants = 'sack_pants', // Мешковые штаны
  FeltBoots = 'felt_boots', // Валенки
  InsulatedHat = 'insulated_hat', // Утеплённая шапка
  WinterShirt = 'winter_shirt', // Зимняя рубашка
  ThickPants = 'thick_pants', // Плотные штаны
  LeatherBoots = 'leather_boots', // Кожаные сапоги
  MetalCoif = 'metal_coif', // Койф
  MetalArmor = 'metal_armor', // Доспех
  MetalGreaves = 'metal_greaves', // Поножи
  MetalBoots = 'metal_boots', // Боты
  ChitinHelmet = 'chitin_helmet', // Хитиновый шлем
  ChitinChestplate = 'chitin_chestplate', // Хитиновая кираса
  ChitinLeggings = 'chitin_leggings', // Хитиновые поножи
  ChitinBoots = 'chitin_boots', // Хитиновые ботинки
  ExtremeWarmHat = 'extreme_warm_hat', // Экстремально тёплая шапка
  ExtremeWarmChest = 'extreme_warm_chest', // Экстремально тёплая куртка
  ExtremeWarmPants = 'extreme_warm_pants', // Экстремально тёплые штаны
  ExtremeWarmBoots = 'extreme_warm_boots', // Экстремально тёплые унты
  MinerHelmet = 'miner_helmet', // Шахтёрская каска
  Backpack = 'backpack', // Рюкзак (+18 слотов)
  Shield = 'shield', // Щит
  ReinforcedShield = 'reinforced_shield', // Укреплённый щит
  BreathAmulet = 'breath_amulet', // Амулет дыхания
  DeathBracelet = 'death_bracelet', // Браслет смерти
  ReinforcementRing = 'reinforcement_ring', // Кольцо подкрепления
  SeaEarrings = 'sea_earrings', // Морские серьги
  PearlNecklace = 'pearl_necklace', // Жемчужное ожерелье

  // Mushrooms, berries, potions, medicine, farming & food
  EdibleMushroom = 'edible_mushroom',
  PoisonMushroom = 'poison_mushroom',
  InfectedMushroom = 'infected_mushroom',
  PoisonFlask = 'poison_flask',
  InfectedFlask = 'infected_flask',
  InkFlask = 'ink_flask',
  WildBerries = 'wild_berries',
  Blackberry = 'blackberry',
  CactusFruit = 'cactus_fruit',
  CookedCactusFruit = 'cooked_cactus_fruit',
  BerryBush = 'berry_bush',
  BlackberryBush = 'blackberry_bush',
  ThornyBush = 'thorny_bush',
  ThornyBushSeeds = 'thorny_bush_seeds',
  TallGrass = 'tall_grass',
  DryGrass = 'dry_grass',
  LongGrass = 'long_grass',
  WildFlower = 'wild_flower',
  InfectedOrchid = 'infected_orchid',
  SporeLily = 'spore_lily',
  FrostBell = 'frost_bell',
  ArcticCotton = 'arctic_cotton',
  TaigaFireweed = 'taiga_fireweed',
  BorealSnowdrop = 'boreal_snowdrop',
  AloeBush = 'aloe_bush',
  Succulent = 'succulent',
  Coconut = 'coconut',
  WheatSeeds = 'wheat_seeds',
  Wheat = 'wheat',
  Bread = 'bread',
  AloeResin = 'aloe_resin',
  Bandage = 'bandage',
  HealingSalve = 'healing_salve',
  HeatCream = 'heat_cream',
  CookedMushroom = 'cooked_mushroom',
  RawMeat = 'raw_meat',
  CookedMeat = 'cooked_meat',
  RawCrabMeat = 'raw_crab_meat',
  CookedCrabMeat = 'cooked_crab_meat',
  RawOrcMeat = 'raw_orc_meat',
  CookedOrcMeat = 'cooked_orc_meat',
  OctopusTentacle = 'octopus_tentacle',
  CookedSeaweed = 'cooked_seaweed',

  // Mob drops & materials
  Hide = 'hide',
  ToughHide = 'tough_hide',
  TigerHide = 'tiger_hide',
  Sinew = 'sinew',
  Fat = 'fat',
  ScorpionStinger = 'scorpion_stinger',
  Chitin = 'chitin',
  ChitinCloth = 'chitin_cloth',
  ChitinPlate = 'chitin_plate',
  Cellulose = 'cellulose',
  Book = 'book',
  AnglerLantern = 'angler_lantern',
  Aquamarine = 'aquamarine',
  DeathAmethyst = 'death_amethyst',
  GluttonyEmerald = 'gluttony_emerald',
  Arrow = 'arrow',
  MetalArrow = 'metal_arrow',
  Tusk = 'tusk',
  Fang = 'fang',
  Claws = 'claws',
  InfectedSkull = 'infected_skull',
  Essence = 'essence',
  PoisonGland = 'poison_gland',
  ResourceSack = 'resource_sack',
  ClamShell = 'clam_shell',
  Pearl = 'pearl',
  SeaSapphire = 'sea_sapphire',
  OctopusEye = 'octopus_eye',
  CoralPink = 'coral_pink',
  CoralCyan = 'coral_cyan',
  CoralYellow = 'coral_yellow',
  CoralPurple = 'coral_purple',
  CoralOrange = 'coral_orange',
  OctopusAltarPillar = 'octopus_altar_pillar',
  OctopusNest = 'octopus_nest',
  OctopusEgg = 'octopus_egg',

  // Creative Spawn Spheres (Сферы призыва)
  SpawnRabbit = 'spawn_rabbit',
  SpawnInfectedRabbit = 'spawn_infected_rabbit',
  SpawnBoar = 'spawn_boar',
  SpawnWolf = 'spawn_wolf',
  SpawnBear = 'spawn_bear',
  SpawnFox = 'spawn_fox',
  SpawnBrownBear = 'spawn_brown_bear',
  SpawnAmurTiger = 'spawn_amur_tiger',
  SpawnBlackScorpion = 'spawn_black_scorpion',
  SpawnSolifuge = 'spawn_solifuge',
  SpawnCamel = 'spawn_camel',
  SpawnJerboa = 'spawn_jerboa',
  SpawnCoyote = 'spawn_coyote',
  SpawnSkeletonGuard = 'spawn_skeleton_guard',
  SpawnSkeletonArcher = 'spawn_skeleton_archer',
  SpawnSkeletonProspector = 'spawn_skeleton_prospector',
  SpawnCaveSpider = 'spawn_cave_spider',
  SpawnOrc = 'spawn_orc',
  SpawnLich = 'spawn_lich',
  SpawnLichHand = 'spawn_lich_hand',
  SpawnProspectorGoblin = 'spawn_prospector_goblin',
  SpawnBat = 'spawn_bat',
  SpawnGoblinPeasant = 'spawn_goblin_peasant',
  SpawnGoblinHunter = 'spawn_goblin_hunter',
  SpawnGoblinElder = 'spawn_goblin_elder',
  SpawnGoblinGuard = 'spawn_goblin_guard',
  SpawnGoblinMud = 'spawn_goblin_mud',
  SpawnGoblinHelper = 'spawn_goblin_helper',
  SpawnGoblinMother = 'spawn_goblin_mother',
  SpawnCrab = 'spawn_crab',
  SpawnSquid = 'spawn_squid',
  SpawnAnglerfish = 'spawn_anglerfish',
  SpawnKingCrab = 'spawn_king_crab',
  SpawnGiantClam = 'spawn_giant_clam',
  SpawnShark = 'spawn_shark',
  SpawnGiantOctopus = 'spawn_giant_octopus',
  SpawnBabyOctopus = 'spawn_baby_octopus',
  SpawnKnightOctopus = 'spawn_knight_octopus',
  SpawnTokar = 'spawn_tokar',
  SpawnRedVenomtooth = 'spawn_red_venomtooth',
  SpawnScarab = 'spawn_scarab',
  SpawnIrradiatedBoar = 'spawn_irradiated_boar',
}

export type GameMode = 'survival' | 'creative';

export type WorldDifficulty = 'adventure' | 'easy' | 'normal' | 'hardcore' | 'nightmare';

export interface DifficultyMeta {
  id: WorldDifficulty;
  name: string;
  shortDesc: string;
  badgeColor: string;
}

export const DIFFICULTY_META: Record<WorldDifficulty, DifficultyMeta> = {
  adventure: {
    id: 'adventure',
    name: 'Приключение',
    shortDesc: 'Мобы не атакуют, нет голода, лут не выпадает при смерти',
    badgeColor: '#38bdf8',
  },
  easy: {
    id: 'easy',
    name: 'Начальная',
    shortDesc: 'Голод тратится вдвое медленнее, мобы наносят -50% урона, лут не выпадает',
    badgeColor: '#4ade80',
  },
  normal: {
    id: 'normal',
    name: 'Обычная',
    shortDesc: 'Стандартный баланс. Вещи остаются в могилке, при смерти теряется 25% опыта',
    badgeColor: '#facc15',
  },
  hardcore: {
    id: 'hardcore',
    name: 'Хардкор',
    shortDesc: 'Нет насыщения, +25% урона мобов, день/ночь по 15 мин, -10% лута и -50% опыта при смерти',
    badgeColor: '#f97316',
  },
  nightmare: {
    id: 'nightmare',
    name: 'Кошмар',
    shortDesc: 'Как Хардкор, но возродиться можно только 1 раз за весь мир и при смерти теряется 100% опыта',
    badgeColor: '#ef4444',
  },
};

export interface ChatMessage {
  id: string;
  sender: string;
  senderColor?: string;
  senderAccountId?: string;
  text: string;
  kind: 'player' | 'system' | 'error';
  timestamp: number;
  teleportTarget?: {
    x: number;
    y?: number;
    z: number;
    label: string;
  };
}

export type ToolKind = 'none' | 'pickaxe' | 'shovel' | 'axe' | 'hoe' | 'shears' | 'weapon' | 'bow' | 'hammer' | 'bucket';

export type ArmorSlotType = 'head' | 'chest' | 'legs' | 'feet' | 'backpack' | 'magic' | 'magic2';

export type ItemModType = 'sharpness' | 'thorns' | 'efficiency';

export const ITEM_MOD_LABELS: Record<ItemModType, string> = {
  sharpness: 'острота',
  thorns: 'шипы',
  efficiency: 'мощность',
};

export type ItemRarity =
  | 'unobtainable'
  | 'rare'
  | 'station'
  | 'magic'
  | 'food'
  | 'healing'
  | 'weapon'
  | 'tool'
  | 'armor'
  | 'material'
  | 'block';

export const ITEM_RARITY_META: Record<
  ItemRarity,
  {
    label: string;
    textClass: string;
    borderClass: string;
    badgeClass: string;
    dotClass: string;
  }
> = {
  unobtainable: {
    label: 'Неполучаемый',
    textClass: 'text-red-400',
    borderClass: 'border-red-500/70',
    badgeClass: 'bg-red-950/70 text-red-300 border-red-700/70',
    dotClass: 'bg-red-400',
  },
  rare: {
    label: 'Редкое',
    textClass: 'text-yellow-300',
    borderClass: 'border-yellow-400/80',
    badgeClass: 'bg-yellow-950/70 text-yellow-200 border-yellow-600/80',
    dotClass: 'bg-yellow-400',
  },
  station: {
    label: 'Рабочий блок',
    textClass: 'text-emerald-400',
    borderClass: 'border-emerald-500/70',
    badgeClass: 'bg-emerald-950/70 text-emerald-300 border-emerald-700/70',
    dotClass: 'bg-emerald-400',
  },
  magic: {
    label: 'Магия',
    textClass: 'text-pink-400',
    borderClass: 'border-pink-500/70',
    badgeClass: 'bg-pink-950/70 text-pink-300 border-pink-700/70',
    dotClass: 'bg-pink-400',
  },
  food: {
    label: 'Еда',
    textClass: 'text-orange-400',
    borderClass: 'border-orange-500/70',
    badgeClass: 'bg-orange-950/70 text-orange-300 border-orange-700/70',
    dotClass: 'bg-orange-400',
  },
  healing: {
    label: 'Лечение',
    textClass: 'text-[#6ee7b7]',
    borderClass: 'border-[#34d399]/75',
    badgeClass: 'bg-teal-950/75 text-[#6ee7b7] border-[#34d399]/70',
    dotClass: 'bg-[#6ee7b7]',
  },
  weapon: {
    label: 'Оружие',
    textClass: 'text-purple-400',
    borderClass: 'border-purple-500/70',
    badgeClass: 'bg-purple-950/70 text-purple-300 border-purple-700/70',
    dotClass: 'bg-purple-400',
  },
  tool: {
    label: 'Инструмент',
    textClass: 'text-blue-400',
    borderClass: 'border-blue-500/70',
    badgeClass: 'bg-blue-950/70 text-blue-300 border-blue-700/70',
    dotClass: 'bg-blue-400',
  },
  armor: {
    label: 'Одежда',
    textClass: 'text-lime-400',
    borderClass: 'border-lime-500/70',
    badgeClass: 'bg-lime-950/70 text-lime-300 border-lime-700/70',
    dotClass: 'bg-lime-400',
  },
  material: {
    label: 'Материал',
    textClass: 'text-cyan-300',
    borderClass: 'border-cyan-500/70',
    badgeClass: 'bg-cyan-950/70 text-cyan-300 border-cyan-700/70',
    dotClass: 'bg-cyan-400',
  },
  block: {
    label: 'Блок',
    textClass: 'text-white',
    borderClass: 'border-zinc-300/60',
    badgeClass: 'bg-zinc-800/80 text-white border-zinc-400/60',
    dotClass: 'bg-white',
  },
};

export type CraftingCategory =
  | 'all'
  | 'combat'
  | 'tools'
  | 'healing'
  | 'raid'
  | 'armor'
  | 'blocks'
  | 'building'
  | 'materials'
  | 'food'
  | 'magic'
  | 'rare'
  | 'misc'
  | 'eggs';

export interface ItemDef {
  id: ItemId;
  name: string;
  description: string;
  stackSize: number;
  placeBlock?: BlockId;
  toolKind?: ToolKind;
  toolTier?: number; // 1 bone, 2 stone, 3 iron, 4 infected
  miningSpeed?: number;
  attackDamage?: number;
  attackCooldown?: number;
  maxDurability?: number;
  waterCapacity?: number;
  armorSlot?: ArmorSlotType;
  armorDefense?: number; // damage reduction fraction (e.g. 0.1 = 10%)
  shieldDefense?: number; // passive offhand damage reduction fraction (e.g. 0.1 = 10%)
  coldResist?: number; // 0..1 protection against cold accumulation
  heatResist?: number; // 0..1 protection against heat accumulation
  isToughArmor?: boolean;
  spawnMobType?: MobType;
  edible?: {
    heal: number;
    hunger: number;
    poisonous?: boolean;
    saturationSeconds?: number;
  };
  fuelSeconds?: number;
  fuelSpeedMult?: number;
  iconColor: string;
  iconAccent: string;
}

export interface RecipeIngredient {
  itemId: ItemId;
  count: number;
}

export interface Recipe {
  id: string;
  outputItem: ItemId;
  outputCount: number;
  category: Exclude<CraftingCategory, 'all'>;
  station: 'inventory' | 'workbench';
  workbenchLevel?: 1 | 2 | 3;
  craftSeconds: number;
  ingredients: RecipeIngredient[];
  waterNeeded?: number;
  unlockResources: ItemId[];
}

export interface BookData {
  title: string;
  author: string;
  toc: string;
  content: string;
  sealed: boolean;
}

export interface InventorySlot {
  itemId: ItemId;
  count: number;
  durability?: number;
  maxDurability?: number;
  mod?: ItemModType;
  poisonMod?: boolean;
  waterStored?: number;
  waterCapacity?: number;
  bookData?: BookData;
  absorbedDamage?: number;
}

export interface CraftQueueItem {
  uid: string;
  recipeId: string;
  outputItem: ItemId;
  outputCount: number;
  totalSeconds: number;
  remainingSeconds: number;
  ingredients: RecipeIngredient[];
  waterRefund?: number;
}

export interface FurnaceState {
  key: string;
  isImproved: boolean;
  inputItem: ItemId | null;
  inputCount: number;
  fuelItem: ItemId | null;
  fuelCount: number;
  outputItem: ItemId | null;
  outputCount: number;
  burnRemaining: number;
  burnTotal: number;
  burnSpeedMult?: number;
  smeltProgress: number;
  smeltTotal: number;
}

export interface DryingBrickState {
  key: string;
  x: number;
  y: number;
  z: number;
  progress: number;
  duration: number;
  exposedToSky: boolean;
}

export type StationKind =
  | 'workbench'
  | 'furnace'
  | 'improved_furnace'
  | 'chest'
  | 'smithing_table'
  | 'totem'
  | 'grinder';

export interface TotemPlayerEntry {
  id: string;
  name: string;
}

export interface TotemState {
  id: string;
  x: number;
  y: number;
  z: number;
  charges: number;
  maxCharges: number;
  registeredPlayers: TotemPlayerEntry[];
}

export interface PlacedStationInfo {
  id: string;
  kind: StationKind;
  x: number;
  y: number;
  z: number;
  rotY: number;
  halfW: number;
  height: number;
  halfD: number;
  onFoundation: boolean;
  partnerId: string | null;
}

export interface ChestState {
  id: string;
  isLarge: boolean;
  level?: 1 | 2;
  slots: (InventorySlot | null)[];
  partnerId: string | null;
}

export interface GrinderState {
  id: string;
  inputCount: number;
  outputCount: number;
  cutterDurability: number;
  cutterMaxDurability: number;
  progress: number;
  totalSeconds: number;
}

export interface PlacedSignInfo {
  id: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  nx?: number;
  ny?: number;
  nz?: number;
  isWall: boolean;
  isHanging?: boolean;
  text: string;
}

export interface MapMarker {
  id: string;
  label: string;
  x: number;
  z: number;
  color: string;
  kind?: 'custom' | 'death';
  createdAt?: number;
}

export type MobType =
  | 'rabbit'
  | 'infected_rabbit'
  | 'boar'
  | 'wolf'
  | 'bear'
  | 'skeleton_guard'
  | 'skeleton_archer'
  | 'skeleton_prospector'
  | 'cave_spider'
  | 'orc'
  | 'lich'
  | 'lich_hand'
  | 'prospector_goblin'
  | 'bat'
  | 'goblin_peasant'
  | 'goblin_hunter'
  | 'goblin_elder'
  | 'goblin_guard'
  | 'goblin_mud'
  | 'goblin_helper'
  | 'goblin_mother'
  | 'crab'
  | 'squid'
  | 'anglerfish'
  | 'king_crab'
  | 'fish'
  | 'fox'
  | 'brown_bear'
  | 'amur_tiger'
  | 'black_scorpion'
  | 'solifuge'
  | 'camel'
  | 'jerboa'
  | 'coyote'
  | 'giant_clam'
  | 'shark'
  | 'giant_octopus'
  | 'baby_octopus'
  | 'knight_octopus'
  | 'tokar'
  | 'red_venomtooth'
  | 'scarab'
  | 'irradiated_boar';

export interface ProspectorOffer {
  id: string;
  giveSilver: number;
  getItem: ItemId;
  getCount: number;
}

export interface ProspectorTraderState {
  mobId: string;
  offers: ProspectorOffer[];
  tradesCompleted: number;
}

export interface MobHudTarget {
  id: string;
  type: MobType;
  name: string;
  hp: number;
  maxHp: number;
  isLeader?: boolean;
  aggressive: boolean;
  hunger?: number;
  tamed?: boolean;
  camelName?: string;
}

export interface BossHudInfo {
  id: string;
  bossType: 'lich' | 'king_crab' | 'goblin_mother' | 'giant_octopus';
  name: string;
  hp: number;
  maxHp: number;
  stage: 1 | 2 | 3 | 4 | 5;
  handsCount: number;
}

export interface TargetInfo {
  kind: 'block' | 'mob';
  progress: number; // 0..1 when mining, or HP ratio for mob
  isMining: boolean;
  mob?: MobHudTarget;
  buildingHpPct?: number;
  c4Target?: {
    id: string;
    armed: boolean;
    countdown: number;
  } | null;
}

export interface ToastNotification {
  id: string;
  title: string;
  detail: string;
  itemId?: ItemId;
  kind: 'craft' | 'info' | 'warning';
}

export interface HitMarkerInfo {
  isCrit: boolean;
  damage: number;
  nonce: number;
}

export interface PlayerState {
  hp: number;
  maxHp: number;
  hunger: number;
  maxHunger: number;
  oxygen: number;
  maxOxygen: number;
  isUnderwater: boolean;
  isInfectedUnderwater?: boolean;
  poisonRemaining: number;
  poisonDamagePending: number;
  saturationRemaining: number;
  inkBlotRemaining: number;
  healChannelRemaining: number;
  healChannelTotal: number;
  healChannelLabel: string;
  bandageHotRemaining: number;
  bandageStacks: number;
  level: number;
  xp: number;
  xpToNext: number;
  critChance: number;
  silver: number;
  nearWorkbench: boolean;
  nearFurnace: boolean;
  ambientTempC: number;
  coldLevel: number; // 0..100
  heatLevel: number; // 0..100
  heatProtectionRemaining: number; // seconds remaining from Heat Cream
  infectionLevel: number; // 0..100
  intoxicationRemaining: number; // seconds
  stunRemaining: number; // seconds
  mountedCamelId?: string | null;
}

export interface TamedCamelState {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  hunger: number;
  maxHunger: number;
  backpacks: [InventorySlot | null, InventorySlot | null];
  cargo: (InventorySlot | null)[];
}

export interface DebugInfo {
  fps: number;
  x: number;
  y: number;
  z: number;
  biome: string;
  aimedBlockName: string | null;
  aimedBlockId: number | null;
  isCrouching: boolean;
}

export const MULTIPLAYER_ARROW_COLORS = [
  '#ef4444', // 1. красный
  '#3b82f6', // 2. синий
  '#22c55e', // 3. зелёный
  '#eab308', // 4. жёлтый
  '#ec4899', // 5. розовый
  '#06b6d4', // 6. голубой
  '#84cc16', // 7. салатовый
  '#f97316', // 8. оранжевый
  '#a855f7', // 9. фиолетовый
  '#9ca3af', // 10. серый
] as const;

export const MULTIPLAYER_COLOR_NAMES = [
  'Красный',
  'Синий',
  'Зелёный',
  'Жёлтый',
  'Розовый',
  'Голубой',
  'Салатовый',
  'Оранжевый',
  'Фиолетовый',
  'Серый',
] as const;

// 2x2 Rust-style House Building System
export type BuildingKind =
  | 'foundation'
  | 'wall'
  | 'door'
  | 'window'
  | 'roof'
  | 'sloped_roof'
  | 'sloped_roof_corner';
export type BuildingTier = 'wood' | 'concrete' | 'stone' | 'brick' | 'metal';

export interface BuildingOption {
  id: string;
  kind: BuildingKind;
  tier: BuildingTier;
  label: string;
  cost: RecipeIngredient[];
}

export interface PlacedBuildingInfo {
  id: string;
  kind: BuildingKind;
  tier: BuildingTier;
  gx: number;
  gy: number;
  gz: number;
  rotY: number;
  wx?: number;
  wz?: number;
  isOpen?: boolean;
  hp?: number;
  maxHp?: number;
}

export interface PlacedBuildingTorchInfo {
  id: string;
  x: number;
  y: number;
  z: number;
  nx: number;
  ny: number;
  nz: number;
  isOilLamp?: boolean;
  isLit?: boolean;
}

export interface PlacedC4Info {
  id: string;
  buildingId: string;
  x: number;
  y: number;
  z: number;
  nx: number;
  ny: number;
  nz: number;
  armed: boolean;
  countdown: number;
}

export type GraphicsQuality = 'low' | 'medium' | 'high';
export type ShadowQuality = 'off' | 'low' | 'high';
export type RenderScaleMode = '0.75' | '1.0' | 'auto';
export type ControlSchemeMode = 'auto' | 'desktop' | 'mobile';
export type MobileControlScale = 'compact' | 'normal' | 'large';

export type CameraViewMode = 'first' | 'third' | 'second';

export type HairStyleId = 'short' | 'spiky' | 'long' | 'bob' | 'mohawk' | 'bald';
export type HatStyleId =
  | 'none'
  | 'cap'
  | 'beanie'
  | 'bandana'
  | 'straw'
  | 'crown'
  | 'viking'
  | 'wizard'
  | 'ushanka'
  | 'hood';
export type FaceAccessoryId =
  | 'none'
  | 'glasses'
  | 'shades'
  | 'visor'
  | 'mask'
  | 'eyepatch'
  | 'monocle'
  | 'scar';
export type CapeStyleId = 'none' | 'short' | 'royal' | 'tattered' | 'scarf' | 'wings' | 'quiver';
export type FacialHairStyleId = 'none' | 'mustache' | 'goatee' | 'beard' | 'stubble' | 'viking';

export interface PlayerAppearance {
  skinColor: string;
  hairStyle: HairStyleId;
  hairColor: string;
  eyeColor: string;
  shirtColor: string;
  pantsColor: string;
  shoesColor: string;
  hatStyle?: HatStyleId;
  hatColor?: string;
  faceAccessory?: FaceAccessoryId;
  faceAccessoryColor?: string;
  capeStyle?: CapeStyleId;
  capeColor?: string;
  facialHairStyle?: FacialHairStyleId;
}

export const DEFAULT_PLAYER_APPEARANCE: PlayerAppearance = {
  skinColor: '#eab88f',
  hairStyle: 'short',
  hairColor: '#4b311c',
  eyeColor: '#1f2937',
  shirtColor: '#2d6a4f',
  pantsColor: '#2b3a55',
  shoesColor: '#3f2e21',
  hatStyle: 'none',
  hatColor: '#92400e',
  faceAccessory: 'none',
  faceAccessoryColor: '#18181b',
  capeStyle: 'none',
  capeColor: '#991b1b',
  facialHairStyle: 'none',
};

export type KeybindAction =
  | 'forward'
  | 'backward'
  | 'left'
  | 'right'
  | 'jump'
  | 'sprint'
  | 'crouch'
  | 'inventory'
  | 'interact'
  | 'drop'
  | 'map'
  | 'camera'
  | 'fly'
  | 'swapOffhand'
  | 'ultimate'
  | 'chat'
  | 'debug';

export type PcKeybindings = Record<KeybindAction, string>;

export interface PcControlSettings {
  keybindings: PcKeybindings;
  invertMouseY: boolean;
  toggleCrouch: boolean;
  toggleSprint: boolean;
  keybindsMigratedV2?: boolean;
}

export interface MobileControlSettings {
  controlMode: ControlSchemeMode;
  touchSensitivity: number; // 0.4..2.5
  invertLookY: boolean;
  joystickSize: MobileControlScale;
  buttonOpacity: number; // 0.4..1.0
  autoSprint: boolean;
  leftHanded: boolean;
  swapActionButtons: boolean;
}

export type DominantHand = 'right' | 'left';
export type AnimationStyle = 'new' | 'old';
export type AutoSaveIntervalMinutes = 2 | 5 | 10;
export type MusicSwitchMinutes = 1 | 2 | 5;

export interface GameSettings {
  graphicsQuality: GraphicsQuality;
  renderDistance: number; // chunk radius (4..10)
  shadowQuality: ShadowQuality;
  renderScale: RenderScaleMode;
  weatherEffects: boolean; // clouds, stars, rain streaks
  torchLightLimit: number; // 2 | 4 | 6
  fov: number; // 60..95
  mouseSensitivity: number; // 0.4..2.2
  muted: boolean;
  sfxVolume: number; // 0..1
  musicEnabled: boolean;
  musicVolume: number; // 0..1
  menuMusicEnabled: boolean;
  musicSwitchMinutes: MusicSwitchMinutes;
  ambientEnabled: boolean;
  ambientVolume: number; // 0..1
  autoSaveEnabled: boolean;
  autoSaveIntervalMinutes: AutoSaveIntervalMinutes;
  autoJump: boolean;
  dominantHand: DominantHand;
  isPrivateAccount: boolean;
  animationStyle: AnimationStyle;
  pcControls: PcControlSettings;
  mobileControls: MobileControlSettings;
}

export interface WorldMeta {
  id: string;
  name: string;
  seed: number;
  gameMode: GameMode;
  difficulty?: WorldDifficulty;
  createdAt: number;
  lastPlayedAt: number;
  lastSavedAt?: number;
  cloudSynced?: boolean;
  ownerId?: string;
  admins?: string[];
}

export interface UserAccountInfo {
  uid: string;
  displayName: string;
  email: string;
  emailVerified: boolean;
  provider: 'google' | 'password';
  accountCode?: string;
  isPrivateAccount?: boolean;
}

export interface FriendEntry {
  accountId: string; // e.g. #0000001
  displayName: string;
  online: boolean;
  lobbyId?: string | null;
  lobbyName?: string | null;
  appearance?: PlayerAppearance;
}

export interface FriendRequestEntry {
  id: string;
  fromAccountId: string;
  fromDisplayName: string;
  fromAppearance?: PlayerAppearance;
  toAccountId: string;
  toDisplayName: string;
  toAppearance?: PlayerAppearance;
  createdAt: number;
}

export interface DirectChatMessage {
  id: string;
  fromAccountId: string;
  toAccountId: string;
  senderName: string;
  text: string;
  timestamp: number;
}

export interface PlayerSearchResult {
  accountId: string;
  displayName: string;
  online: boolean;
  appearance?: PlayerAppearance;
  isFriend?: boolean;
  pendingOutgoing?: boolean;
  pendingIncoming?: boolean;
}

export interface GameUpdateMailItem {
  id: string;
  version: string;
  title: string;
  dateLabel: string;
  highlights: string[];
}

export interface LobbySettings {
  maxPlayers: number; // 2..10, default 5
  friendlyFire: boolean;
  difficulty: WorldDifficulty;
  adminCommandsEnabled: boolean; // default true
  trackersEnabled: boolean;
}

export interface LobbyPlayerInfo {
  accountId: string;
  name: string;
  colorIndex: number;
  colorHex: string;
  isHost: boolean;
  isAdmin: boolean;
  online: boolean;
  appearance: PlayerAppearance;
}

export interface RemotePlayerState extends LobbyPlayerInfo {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  crouch: boolean;
  swingAnim: number;
  hp: number;
  maxHp: number;
  isDead: boolean;
  infectionLevel?: number;
  heldItemId: ItemId | null;
  offhandItemId: ItemId | null;
  armor: {
    head?: ItemId | null;
    chest?: ItemId | null;
    legs?: ItemId | null;
    feet?: ItemId | null;
    backpack?: ItemId | null;
  };
  lastUpdateMs: number;
}

export interface LobbySummary {
  id: string;
  name: string;
  worldName: string;
  seed: number;
  gameMode: GameMode;
  hostAccountId: string;
  hostName: string;
  playerCount: number;
  settings: LobbySettings;
  players: LobbyPlayerInfo[];
}

export interface MobSyncEntry {
  id: string;
  type: MobType;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  isLeader?: boolean;
  furVariant?: 'normal' | 'tundra';
  crabScale?: number;
  hurtFlash?: number;
  hurtKind?: 'damage' | 'poison' | 'sun' | 'magic' | 'crit';
  provoked?: boolean;
  isRoosting?: boolean;
  isBurrowed?: boolean;
  tamed?: boolean;
  clamClosed?: boolean;
  clamMouthOpen?: boolean;
  spiderOnCeiling?: boolean;
  isDownedPile?: boolean;
}

export interface LobbyWorldSyncPayload {
  modifiedBlocks: number[]; // flat [x, y, z, blockId, ...]
  buildings: PlacedBuildingInfo[];
  buildingTorches: PlacedBuildingTorchInfo[];
  stations: PlacedStationInfo[];
  chests: ChestState[];
  furnaces: FurnaceState[];
  grinders: GrinderState[];
  totems: TotemState[];
  signs: PlacedSignInfo[];
  scarecrows?: PlacedScarecrowInfo[];
  cycleSeconds: number;
  isRaining: boolean;
}

export interface SerializedSlotEntry extends InventorySlot {
  idx: number;
}

export interface PlacedScarecrowInfo {
  id: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  durability: number;
  maxDurability?: number;
}

export interface PlacedGravestoneInfo {
  id: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  items: InventorySlot[];
}

export interface WorldSaveSnapshot {
  playerPos: [number, number, number];
  yaw: number;
  pitch: number;
  cycleSeconds: number;
  hp: number;
  hunger: number;
  oxygen: number;
  level: number;
  xp: number;
  silver: number;
  selectedHotbar: number;
  isFlying: boolean;
  boundTotemId: string;
  discoveredItems: ItemId[];
  slots: SerializedSlotEntry[];
  offhand?: InventorySlot | null;
  armor: Record<ArmorSlotType, InventorySlot | null>;
  modifiedBlocks: number[];
  stations: PlacedStationInfo[];
  buildings: PlacedBuildingInfo[];
  buildingTorches?: PlacedBuildingTorchInfo[];
  c4Charges?: PlacedC4Info[];
  furnaces: FurnaceState[];
  chests: ChestState[];
  totems: TotemState[];
  grinders?: GrinderState[];
  signs?: PlacedSignInfo[];
  scarecrows?: PlacedScarecrowInfo[];
  gravestones?: PlacedGravestoneInfo[];
  nightmareRespawnsLeft?: number;
  mapMarkers?: MapMarker[];
  admins?: string[];
  workbenchLevel?: 1 | 2 | 3;
  workbenchUpgradeRemaining?: number;
  spentAltarKeys?: string[];
  coldLevel?: number;
  heatLevel?: number;
  infectionLevel?: number;
  unlitOilLamps?: string[];
  intoxicationRemaining?: number;
  heatProtectionRemaining?: number;
  tamedCamels?: TamedCamelState[];
  acquiredBuffs?: string[];
  pendingBuffOffers?: string[][];
  awardedBuffLevels?: number[];
}


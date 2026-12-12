export type BuffRarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface BuffEffect {
  maxHp?: number;
  fullAbsorbChance?: number; // 0.015 = 1.5%
  damageResistPct?: number; // 0.02 = 2%
  damagePct?: number; // 0.02 = 2%
  moveSpeedPct?: number; // 0.02 = 2%
  crouchSpeedPct?: number; // 0.04 = 4%
  swimSpeedPct?: number; // 0.04 = 4%
  instaKillChance?: number; // 0.002 = 0.2%
  critChancePct?: number; // 0.005 = 0.5%
  critDamagePct?: number; // 0.04 = 4%
  darkVisibilityPct?: number; // 0.10 = 10%
  doubleHitChance?: number; // 0.05 = 5%
  stoneOreMiningSpeedPct?: number; // 0.04 = 4%
  luckPct?: number; // 0.15 = 15%
  fallDamageReductionPct?: number; // 0.25 = 25%
  coldHeatResistPct?: number; // 0.25 = 25%
  doubleMobXpChance?: number; // 0.20 = 20%
}

export interface BuffDef {
  id: string;
  rarity: BuffRarity;
  title: string;
  description: string;
  effect: BuffEffect;
}

export interface PlayerBuffStats {
  bonusMaxHp: number;
  fullAbsorbChance: number;
  damageResistPct: number;
  damagePct: number;
  moveSpeedPct: number;
  crouchSpeedPct: number;
  swimSpeedPct: number;
  instaKillChance: number;
  critChancePct: number;
  critDamagePct: number;
  darkVisibilityPct: number;
  doubleHitChance: number;
  stoneOreMiningSpeedPct: number;
  luckPct: number;
  fallDamageReductionPct: number;
  coldHeatResistPct: number;
  doubleMobXpChance: number;
}

export const BUFF_LEVEL_MILESTONES: readonly number[] = [5, 10, 15, 20, 25];

export const BUFF_RARITY_META: Record<
  BuffRarity,
  {
    label: string;
    weight: number;
    colorHex: string;
    textClass: string;
    borderClass: string;
    bgClass: string;
    glowClass: string;
  }
> = {
  common: {
    label: 'Обычный',
    weight: 50,
    colorHex: '#f4f4f5',
    textClass: 'text-zinc-100',
    borderClass: 'border-zinc-200/75',
    bgClass: 'bg-zinc-900/90',
    glowClass: 'shadow-[0_0_24px_rgba(244,244,245,0.16)]',
  },
  rare: {
    label: 'Редкий',
    weight: 27.5,
    colorHex: '#fb923c',
    textClass: 'text-orange-400',
    borderClass: 'border-orange-400/80',
    bgClass: 'bg-orange-950/65',
    glowClass: 'shadow-[0_0_28px_rgba(251,146,60,0.28)]',
  },
  epic: {
    label: 'Эпический',
    weight: 15,
    colorHex: '#c084fc',
    textClass: 'text-purple-400',
    borderClass: 'border-purple-400/85',
    bgClass: 'bg-purple-950/65',
    glowClass: 'shadow-[0_0_30px_rgba(192,132,252,0.32)]',
  },
  legendary: {
    label: 'Легендарный',
    weight: 7.5,
    colorHex: '#facc15',
    textClass: 'text-yellow-300',
    borderClass: 'border-yellow-400/90',
    bgClass: 'bg-yellow-950/65',
    glowClass: 'shadow-[0_0_36px_rgba(250,204,21,0.38)]',
  },
};

export const BUFF_DEFS: readonly BuffDef[] = [
  // Common (white) — 50%
  {
    id: 'common_hp_05',
    rarity: 'common',
    title: 'Живучесть I',
    description: '+0.5 ед. к максимальному здоровью',
    effect: { maxHp: 0.5 },
  },
  {
    id: 'common_absorb_15',
    rarity: 'common',
    title: 'Отвод удара I',
    description: '+1.5% шанс на полное поглощение урона',
    effect: { fullAbsorbChance: 0.015 },
  },
  {
    id: 'common_resist_2',
    rarity: 'common',
    title: 'Закалённая кожа I',
    description: '+2% сопротивление к урону',
    effect: { damageResistPct: 0.02 },
  },
  {
    id: 'common_damage_2',
    rarity: 'common',
    title: 'Боевой напор I',
    description: '+2% к наносимому урону',
    effect: { damagePct: 0.02 },
  },
  {
    id: 'common_speed_2',
    rarity: 'common',
    title: 'Лёгкий шаг I',
    description: '+2% к скорости передвижения',
    effect: { moveSpeedPct: 0.02 },
  },

  // Rare (orange) — 27.5%
  {
    id: 'rare_hp_1',
    rarity: 'rare',
    title: 'Живучесть II',
    description: '+1 ед. к максимальному здоровью',
    effect: { maxHp: 1 },
  },
  {
    id: 'rare_absorb_3',
    rarity: 'rare',
    title: 'Отвод удара II',
    description: '+3% шанс на полное поглощение урона',
    effect: { fullAbsorbChance: 0.03 },
  },
  {
    id: 'rare_resist_35',
    rarity: 'rare',
    title: 'Закалённая кожа II',
    description: '+3.5% сопротивление к урону',
    effect: { damageResistPct: 0.035 },
  },
  {
    id: 'rare_damage_3',
    rarity: 'rare',
    title: 'Боевой напор II',
    description: '+3% к наносимому урону',
    effect: { damagePct: 0.03 },
  },
  {
    id: 'rare_speed_3',
    rarity: 'rare',
    title: 'Лёгкий шаг II',
    description: '+3% к скорости передвижения',
    effect: { moveSpeedPct: 0.03 },
  },
  {
    id: 'rare_crouch_4',
    rarity: 'rare',
    title: 'Тень следопыта I',
    description: '+4% к скорости передвижения на приседе',
    effect: { crouchSpeedPct: 0.04 },
  },
  {
    id: 'rare_swim_4',
    rarity: 'rare',
    title: 'Плавник I',
    description: '+4% к скорости передвижения в воде',
    effect: { swimSpeedPct: 0.04 },
  },
  {
    id: 'rare_instakill_02',
    rarity: 'rare',
    title: 'Точный укол I',
    description: '+0.2% шанс на мгновенное убийство обычного моба',
    effect: { instaKillChance: 0.002 },
  },
  {
    id: 'rare_crit_05',
    rarity: 'rare',
    title: 'Верный глаз I',
    description: '+0.5% к шансу критического удара',
    effect: { critChancePct: 0.005 },
  },
  {
    id: 'rare_crit_dmg_4',
    rarity: 'rare',
    title: 'Тяжёлый крит I',
    description: '+4% к урону от критического удара',
    effect: { critDamagePct: 0.04 },
  },

  // Epic (purple) — 15%
  {
    id: 'epic_hp_2',
    rarity: 'epic',
    title: 'Живучесть III',
    description: '+2 ед. к максимальному здоровью',
    effect: { maxHp: 2 },
  },
  {
    id: 'epic_damage_4',
    rarity: 'epic',
    title: 'Боевой напор III',
    description: '+4% к наносимому урону',
    effect: { damagePct: 0.04 },
  },
  {
    id: 'epic_speed_4',
    rarity: 'epic',
    title: 'Лёгкий шаг III',
    description: '+4% к скорости передвижения',
    effect: { moveSpeedPct: 0.04 },
  },
  {
    id: 'epic_crouch_6',
    rarity: 'epic',
    title: 'Тень следопыта II',
    description: '+6% к скорости передвижения на приседе',
    effect: { crouchSpeedPct: 0.06 },
  },
  {
    id: 'epic_swim_6',
    rarity: 'epic',
    title: 'Плавник II',
    description: '+6% к скорости передвижения в воде',
    effect: { swimSpeedPct: 0.06 },
  },
  {
    id: 'epic_instakill_05',
    rarity: 'epic',
    title: 'Точный укол II',
    description: '+0.5% шанс на мгновенное убийство обычного моба',
    effect: { instaKillChance: 0.005 },
  },
  {
    id: 'epic_crit_1',
    rarity: 'epic',
    title: 'Верный глаз II',
    description: '+1% к шансу критического удара',
    effect: { critChancePct: 0.01 },
  },
  {
    id: 'epic_crit_dmg_6',
    rarity: 'epic',
    title: 'Тяжёлый крит II',
    description: '+6% к урону от критического удара',
    effect: { critDamagePct: 0.06 },
  },
  {
    id: 'epic_dark_vis_10',
    rarity: 'epic',
    title: 'Ночное зрение I',
    description: '+10% к видимости ночью и в темноте',
    effect: { darkVisibilityPct: 0.1 },
  },
  {
    id: 'epic_double_hit_5',
    rarity: 'epic',
    title: 'Эхо клинка I',
    description: '+5% к шансу двойного выстрела с лука или удара оружием',
    effect: { doubleHitChance: 0.05 },
  },
  {
    id: 'epic_mining_4',
    rarity: 'epic',
    title: 'Мастер кирки I',
    description: '+4% к скорости добычи руды и камня',
    effect: { stoneOreMiningSpeedPct: 0.04 },
  },
  {
    id: 'epic_resist_5',
    rarity: 'epic',
    title: 'Закалённая кожа III',
    description: '+5% сопротивления к урону',
    effect: { damageResistPct: 0.05 },
  },

  // Legendary (yellow) — 7.5%
  {
    id: 'legendary_hp_4',
    rarity: 'legendary',
    title: 'Сердце титана',
    description: '+4 ед. к максимальному здоровью',
    effect: { maxHp: 4 },
  },
  {
    id: 'legendary_damage_75',
    rarity: 'legendary',
    title: 'Ярость воителя',
    description: '+7.5% к наносимому урону',
    effect: { damagePct: 0.075 },
  },
  {
    id: 'legendary_speed_75',
    rarity: 'legendary',
    title: 'Порыв ветра',
    description: '+7.5% к скорости передвижения',
    effect: { moveSpeedPct: 0.075 },
  },
  {
    id: 'legendary_crouch_10',
    rarity: 'legendary',
    title: 'Призрачный крадущийся',
    description: '+10% к скорости передвижения на приседе',
    effect: { crouchSpeedPct: 0.1 },
  },
  {
    id: 'legendary_swim_10',
    rarity: 'legendary',
    title: 'Воля океана',
    description: '+10% к скорости передвижения в воде',
    effect: { swimSpeedPct: 0.1 },
  },
  {
    id: 'legendary_crit_25',
    rarity: 'legendary',
    title: 'Идеальный прицел',
    description: '+2.5% к шансу критического удара',
    effect: { critChancePct: 0.025 },
  },
  {
    id: 'legendary_crit_dmg_15',
    rarity: 'legendary',
    title: 'Сокрушительный удар',
    description: '+15% к урону от критического удара',
    effect: { critDamagePct: 0.15 },
  },
  {
    id: 'legendary_dark_vis_25',
    rarity: 'legendary',
    title: 'Соколиный взгляд ночи',
    description: '+25% к видимости ночью и в темноте',
    effect: { darkVisibilityPct: 0.25 },
  },
  {
    id: 'legendary_double_hit_12',
    rarity: 'legendary',
    title: 'Вихрь атак',
    description: '+12% к шансу двойного выстрела с лука и удара оружием',
    effect: { doubleHitChance: 0.12 },
  },
  {
    id: 'legendary_mining_10',
    rarity: 'legendary',
    title: 'Гроза глубин',
    description: '+10% к скорости добычи руды и камня',
    effect: { stoneOreMiningSpeedPct: 0.1 },
  },
  {
    id: 'legendary_luck_15',
    rarity: 'legendary',
    title: 'Благословение удачи',
    description: '+15% к удаче при выпадении добычи и руды',
    effect: { luckPct: 0.15 },
  },
  {
    id: 'legendary_fall_25',
    rarity: 'legendary',
    title: 'Кошачье приземление',
    description: '-25% к получаемому урону от падения',
    effect: { fallDamageReductionPct: 0.25 },
  },
  {
    id: 'legendary_resist_75',
    rarity: 'legendary',
    title: 'Нерушимая броня',
    description: '+7.5% сопротивления к урону',
    effect: { damageResistPct: 0.075 },
  },
  {
    id: 'legendary_thermal_25',
    rarity: 'legendary',
    title: 'Стихийная закалка',
    description: '+25% сопротивления к холоду и жаре',
    effect: { coldHeatResistPct: 0.25 },
  },
  {
    id: 'legendary_double_xp_20',
    rarity: 'legendary',
    title: 'Мудрость охотника',
    description: '20% шанс получить двойной опыт с мобов и боссов',
    effect: { doubleMobXpChance: 0.2 },
  },
];

export const BUFF_BY_ID: Record<string, BuffDef> = Object.fromEntries(
  BUFF_DEFS.map((b) => [b.id, b]),
);

const BUFF_POOLS_BY_RARITY: Record<BuffRarity, BuffDef[]> = {
  common: BUFF_DEFS.filter((b) => b.rarity === 'common'),
  rare: BUFF_DEFS.filter((b) => b.rarity === 'rare'),
  epic: BUFF_DEFS.filter((b) => b.rarity === 'epic'),
  legendary: BUFF_DEFS.filter((b) => b.rarity === 'legendary'),
};

function rollRarity(): BuffRarity {
  const r = Math.random() * 100;
  if (r < 50) return 'common';
  if (r < 77.5) return 'rare';
  if (r < 92.5) return 'epic';
  return 'legendary';
}

export function rollThreeBuffChoices(): string[] {
  const picked: string[] = [];
  let safety = 0;
  while (picked.length < 3 && safety < 80) {
    safety++;
    const rarity = rollRarity();
    const pool = BUFF_POOLS_BY_RARITY[rarity];
    const cand = pool[Math.floor(Math.random() * pool.length)];
    if (!cand || picked.includes(cand.id)) continue;
    picked.push(cand.id);
  }
  while (picked.length < 3) {
    const fallback = BUFF_DEFS[Math.floor(Math.random() * BUFF_DEFS.length)];
    if (fallback && !picked.includes(fallback.id)) {
      picked.push(fallback.id);
    }
  }
  return picked;
}

export function computePlayerBuffStats(acquiredBuffIds: string[]): PlayerBuffStats {
  const stats: PlayerBuffStats = {
    bonusMaxHp: 0,
    fullAbsorbChance: 0,
    damageResistPct: 0,
    damagePct: 0,
    moveSpeedPct: 0,
    crouchSpeedPct: 0,
    swimSpeedPct: 0,
    instaKillChance: 0,
    critChancePct: 0,
    critDamagePct: 0,
    darkVisibilityPct: 0,
    doubleHitChance: 0,
    stoneOreMiningSpeedPct: 0,
    luckPct: 0,
    fallDamageReductionPct: 0,
    coldHeatResistPct: 0,
    doubleMobXpChance: 0,
  };
  for (const id of acquiredBuffIds) {
    const def = BUFF_BY_ID[id];
    if (!def) continue;
    const e = def.effect;
    if (e.maxHp) stats.bonusMaxHp += e.maxHp;
    if (e.fullAbsorbChance) stats.fullAbsorbChance += e.fullAbsorbChance;
    if (e.damageResistPct) stats.damageResistPct += e.damageResistPct;
    if (e.damagePct) stats.damagePct += e.damagePct;
    if (e.moveSpeedPct) stats.moveSpeedPct += e.moveSpeedPct;
    if (e.crouchSpeedPct) stats.crouchSpeedPct += e.crouchSpeedPct;
    if (e.swimSpeedPct) stats.swimSpeedPct += e.swimSpeedPct;
    if (e.instaKillChance) stats.instaKillChance += e.instaKillChance;
    if (e.critChancePct) stats.critChancePct += e.critChancePct;
    if (e.critDamagePct) stats.critDamagePct += e.critDamagePct;
    if (e.darkVisibilityPct) stats.darkVisibilityPct += e.darkVisibilityPct;
    if (e.doubleHitChance) stats.doubleHitChance += e.doubleHitChance;
    if (e.stoneOreMiningSpeedPct) stats.stoneOreMiningSpeedPct += e.stoneOreMiningSpeedPct;
    if (e.luckPct) stats.luckPct += e.luckPct;
    if (e.fallDamageReductionPct) stats.fallDamageReductionPct += e.fallDamageReductionPct;
    if (e.coldHeatResistPct) stats.coldHeatResistPct += e.coldHeatResistPct;
    if (e.doubleMobXpChance) stats.doubleMobXpChance += e.doubleMobXpChance;
  }
  stats.fullAbsorbChance = Math.min(0.65, stats.fullAbsorbChance);
  stats.damageResistPct = Math.min(0.65, stats.damageResistPct);
  stats.fallDamageReductionPct = Math.min(0.85, stats.fallDamageReductionPct);
  stats.coldHeatResistPct = Math.min(0.85, stats.coldHeatResistPct);
  stats.doubleMobXpChance = Math.min(0.85, stats.doubleMobXpChance);
  return stats;
}

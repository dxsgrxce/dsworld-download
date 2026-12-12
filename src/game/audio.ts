import { BlockId, MobType } from './types';

export type MusicMode = 'menu' | 'game' | 'boss' | 'silent';
export type BossMusicType = 'lich' | 'king_crab' | 'goblin_mother' | 'giant_octopus';
export type FootstepSurface = 'grass' | 'sand' | 'gravel' | 'snow' | 'ice' | 'stone' | 'wood' | 'water';
export type BlockSoundMaterial = 'stone' | 'wood' | 'dirt' | 'sand' | 'foliage' | 'glass' | 'metal';

export interface AudioSettingsPayload {
  muted: boolean;
  sfxVolume: number;
  musicEnabled: boolean;
  musicVolume: number;
  menuMusicEnabled: boolean;
  musicSwitchMinutes?: 1 | 2 | 5;
  ambientEnabled: boolean;
  ambientVolume: number;
}

export interface AudioEnvironmentState {
  biome: string;
  isCave: boolean;
  isUnderwater: boolean;
  isInfected: boolean;
  isRaining: boolean;
  dayFactor: number;
  active: boolean;
}

interface MusicTrackDef {
  id: string;
  title: string;
  bpm: number;
  stepSubdiv: number; // steps per beat (2 = 8ths, 4 = 16ths)
  lengthSteps: number;
  leadWave: OscillatorType;
  padWave: OscillatorType;
  bassWave: OscillatorType;
  leadFilterHz: number;
  padFilterHz: number;
  // MIDI note numbers (null = rest)
  melody: (number | null)[];
  harmony: (number | null)[];
  chords: (number[] | null)[];
  bass: (number | null)[];
  drums?: ('kick' | 'snare' | 'hat' | null)[];
}

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// MIDI Reference:
// C3=48 D3=50 E3=52 F3=53 G3=55 A3=57 B3=59
// C4=60 D4=62 E4=64 F4=65 G4=67 A4=69 B4=71
// C5=72 D5=74 E5=76 F5=77 G5=79 A5=81 B5=83

const MENU_TRACK: MusicTrackDef = {
  id: 'menu_hearth',
  title: 'У новогоднего костра (Меню)',
  bpm: 88,
  stepSubdiv: 2,
  lengthSteps: 32,
  leadWave: 'triangle',
  padWave: 'sine',
  bassWave: 'triangle',
  leadFilterHz: 2800,
  padFilterHz: 1150,
  melody: [
    69, null, 72, 74, 76, null, 74, 72,
    69, null, 67, null, 69, null, null, null,
    72, null, 74, 76, 79, null, 76, 74,
    72, null, 71, 69, 67, null, null, null,
  ],
  harmony: [
    64, null, 76, null, 69, null, 79, null,
    62, null, 74, null, 64, null, 76, null,
    67, null, 79, null, 72, null, 84, null,
    65, null, 77, null, 62, null, 74, null,
  ],
  chords: [
    [57, 60, 64, 69], null, null, null, null, null, null, null,
    [50, 57, 62, 66], null, null, null, null, null, null, null,
    [48, 55, 60, 64], null, null, null, null, null, null, null,
    [55, 59, 62, 67], null, null, null, null, null, null, null,
  ],
  bass: [
    45, null, null, null, 45, null, null, null,
    50, null, null, null, 50, null, null, null,
    48, null, null, null, 48, null, null, null,
    43, null, null, null, 43, null, null, null,
  ],
};

const INGAME_TRACKS: MusicTrackDef[] = [
  {
    id: 'emerald_meadows',
    title: 'Новогодние луга',
    bpm: 86,
    stepSubdiv: 2,
    lengthSteps: 32,
    leadWave: 'sine',
    padWave: 'triangle',
    bassWave: 'sine',
    leadFilterHz: 3100,
    padFilterHz: 1050,
    melody: [
      72, null, 76, null, 79, null, 76, 74,
      72, null, null, null, 69, null, 72, null,
      74, null, 76, 79, 81, null, 79, 76,
      74, null, 72, null, 67, null, null, null,
    ],
    harmony: [
      60, null, 64, 79, 67, null, 76, null,
      57, null, 60, 76, 64, null, 72, null,
      62, null, 65, 77, 69, null, 79, null,
      55, null, 59, 74, 62, null, 71, null,
    ],
    chords: [
      [48, 55, 60, 64], null, null, null, null, null, null, null,
      [45, 52, 57, 60], null, null, null, null, null, null, null,
      [53, 57, 60, 64], null, null, null, null, null, null, null,
      [43, 50, 55, 59], null, null, null, null, null, null, null,
    ],
    bass: [
      36, null, null, null, 48, null, null, null,
      45, null, null, null, 40, null, null, null,
      41, null, null, null, 45, null, null, null,
      43, null, null, null, 38, null, null, null,
    ],
  },
  {
    id: 'taiga_wanderer',
    title: 'Снежные тропы тайги',
    bpm: 96,
    stepSubdiv: 2,
    lengthSteps: 32,
    leadWave: 'triangle',
    padWave: 'sine',
    bassWave: 'triangle',
    leadFilterHz: 2650,
    padFilterHz: 1080,
    melody: [
      64, null, 67, 71, 72, null, 71, 67,
      69, null, 67, 64, 62, null, null, null,
      67, null, 71, 74, 76, null, 74, 71,
      72, null, 71, 69, 64, null, null, null,
    ],
    harmony: [
      59, null, 74, null, 64, null, 76, null,
      57, null, 72, null, 59, null, 71, null,
      62, null, 74, null, 67, null, 79, null,
      60, null, 72, null, 59, null, 71, null,
    ],
    chords: [
      [52, 55, 59, 64], null, null, null, null, null, null, null,
      [48, 52, 57, 60], null, null, null, null, null, null, null,
      [55, 59, 62, 67], null, null, null, null, null, null, null,
      [50, 54, 57, 62], null, null, null, null, null, null, null,
    ],
    bass: [
      40, null, null, 40, 47, null, null, null,
      45, null, null, 45, 43, null, null, null,
      43, null, null, 43, 47, null, null, null,
      48, null, null, 45, 40, null, null, null,
    ],
  },
  {
    id: 'twilight_horizon',
    title: 'Новогодний горизонт',
    bpm: 78,
    stepSubdiv: 2,
    lengthSteps: 32,
    leadWave: 'sine',
    padWave: 'sine',
    bassWave: 'sine',
    leadFilterHz: 2450,
    padFilterHz: 920,
    melody: [
      69, null, 74, null, 77, null, 76, null,
      74, null, null, null, 72, null, 69, null,
      71, null, 74, null, 79, null, 76, null,
      74, null, 72, null, 69, null, null, null,
    ],
    harmony: [
      62, null, 74, 65, null, 77, 64, null,
      60, null, 72, null, 64, null, 76, null,
      59, null, 71, 62, null, 74, 67, null,
      65, null, 77, null, 62, null, 74, null,
    ],
    chords: [
      [50, 57, 62, 65], null, null, null, null, null, null, null,
      [48, 55, 60, 64], null, null, null, null, null, null, null,
      [43, 55, 59, 62], null, null, null, null, null, null, null,
      [45, 52, 57, 60], null, null, null, null, null, null, null,
    ],
    bass: [
      38, null, null, null, 45, null, null, null,
      36, null, null, null, 43, null, null, null,
      43, null, null, null, 38, null, null, null,
      45, null, null, null, 38, null, null, null,
    ],
  },
  {
    id: 'ancient_stones',
    title: 'Зимний перезвон',
    bpm: 82,
    stepSubdiv: 2,
    lengthSteps: 32,
    leadWave: 'triangle',
    padWave: 'triangle',
    bassWave: 'sine',
    leadFilterHz: 2250,
    padFilterHz: 880,
    melody: [
      67, null, 70, null, 74, null, 72, 70,
      67, null, null, null, 65, null, 62, null,
      67, null, 70, 74, 75, null, 74, 70,
      69, null, 67, null, 62, null, null, null,
    ],
    harmony: [
      55, null, 79, null, 62, null, 74, null,
      53, null, 77, null, 58, null, 70, null,
      55, null, 79, null, 63, null, 75, null,
      57, null, 81, null, 55, null, 74, null,
    ],
    chords: [
      [43, 50, 55, 58], null, null, null, null, null, null, null,
      [41, 48, 53, 57], null, null, null, null, null, null, null,
      [48, 55, 60, 63], null, null, null, null, null, null, null,
      [45, 50, 57, 62], null, null, null, null, null, null, null,
    ],
    bass: [
      43, null, null, null, 38, null, null, null,
      41, null, null, null, 36, null, null, null,
      48, null, null, null, 43, null, null, null,
      45, null, null, null, 38, null, null, null,
    ],
  },
  {
    id: 'northern_winds',
    title: 'Эхо северных вершин',
    bpm: 92,
    stepSubdiv: 2,
    lengthSteps: 32,
    leadWave: 'sine',
    padWave: 'triangle',
    bassWave: 'sine',
    leadFilterHz: 2700,
    padFilterHz: 980,
    melody: [
      74, null, 77, null, 81, null, 79, 77,
      74, null, 72, null, 69, null, null, null,
      72, null, 76, null, 79, null, 77, 76,
      74, null, 72, 69, 67, null, null, null,
    ],
    harmony: [
      62, null, 69, 77, 65, null, 74, null,
      60, null, 67, 76, 62, null, 69, null,
      64, null, 72, 79, 67, null, 76, null,
      62, null, 69, 74, 60, null, 67, null,
    ],
    chords: [
      [50, 57, 62, 65], null, null, null, null, null, null, null,
      [48, 55, 60, 64], null, null, null, null, null, null, null,
      [53, 57, 60, 64], null, null, null, null, null, null, null,
      [43, 50, 55, 59], null, null, null, null, null, null, null,
    ],
    bass: [
      38, null, null, null, 45, null, null, null,
      36, null, null, null, 43, null, null, null,
      41, null, null, null, 48, null, null, null,
      43, null, null, null, 38, null, null, null,
    ],
  },
];

// Boss fight 1: Lich — мрачная и таинственная (C# Phrygian/Minor, ominous organ & ritual drums)
const BOSS_LICH_TRACK: MusicTrackDef = {
  id: 'boss_lich',
  title: 'Трон Лича (Босс)',
  bpm: 132,
  stepSubdiv: 4,
  lengthSteps: 64,
  leadWave: 'sawtooth',
  padWave: 'sawtooth',
  bassWave: 'sawtooth',
  leadFilterHz: 1900,
  padFilterHz: 720,
  melody: [
    73, null, 74, null, 76, null, 74, null, 73, null, 71, null, 73, null, null, null,
    73, null, 74, null, 76, null, 79, null, 77, null, 76, null, 74, null, null, null,
    80, null, 79, null, 76, null, 74, null, 73, null, 71, null, 73, null, 76, null,
    74, null, 73, null, 71, null, 68, null, 69, null, 71, null, 73, null, null, null,
  ],
  harmony: [
    61, null, null, null, 64, null, null, null, 61, null, null, null, 64, null, null, null,
    61, null, null, null, 65, null, null, null, 64, null, null, null, 62, null, null, null,
    68, null, null, null, 64, null, null, null, 61, null, null, null, 64, null, null, null,
    62, null, null, null, 59, null, null, null, 61, null, null, null, 64, null, null, null,
  ],
  chords: [
    [49, 52, 56], null, null, null, null, null, null, null, null, null, null, null, null, null, null, null,
    [50, 53, 57], null, null, null, null, null, null, null, null, null, null, null, null, null, null, null,
    [44, 49, 52], null, null, null, null, null, null, null, null, null, null, null, null, null, null, null,
    [47, 50, 56], null, null, null, null, null, null, null, [49, 52, 56], null, null, null, null, null, null, null,
  ],
  bass: [
    37, 37, null, 37, 49, null, 37, null, 37, 37, null, 37, 49, null, 40, null,
    38, 38, null, 38, 50, null, 38, null, 38, 38, null, 38, 50, null, 41, null,
    32, 32, null, 32, 44, null, 32, null, 37, 37, null, 37, 49, null, 40, null,
    35, 35, null, 35, 47, null, 35, null, 37, null, 40, null, 44, null, 49, null,
  ],
  drums: [
    'kick', null, 'hat', null, 'snare', null, 'hat', 'kick',
    'kick', null, 'hat', null, 'snare', null, 'hat', null,
    'kick', null, 'hat', null, 'snare', null, 'hat', 'kick',
    'kick', 'kick', 'hat', null, 'snare', null, 'hat', 'snare',
    'kick', null, 'hat', null, 'snare', null, 'hat', 'kick',
    'kick', null, 'hat', null, 'snare', null, 'hat', null,
    'kick', null, 'hat', null, 'snare', null, 'hat', 'kick',
    'kick', 'snare', 'kick', 'snare', 'kick', null, 'snare', 'hat',
  ],
};

// Boss fight 2: King Crab — энергичная тропическая тема (F Mixolydian marimba/steel-drum syncopation)
const BOSS_CRAB_TRACK: MusicTrackDef = {
  id: 'boss_king_crab',
  title: 'Король-краб (Тропический шторм)',
  bpm: 138,
  stepSubdiv: 4,
  lengthSteps: 64,
  leadWave: 'triangle',
  padWave: 'sine',
  bassWave: 'triangle',
  leadFilterHz: 4200,
  padFilterHz: 1500,
  melody: [
    77, null, 81, 84, null, 81, 79, null, 77, null, 79, 81, null, 77, 74, null,
    72, null, 76, 79, null, 81, 79, null, 77, null, 74, 77, null, 79, 81, null,
    84, null, 86, 84, null, 81, 79, null, 81, null, 79, 77, null, 74, 72, null,
    74, 77, null, 79, 81, null, 79, 77, 76, null, 72, 76, 77, null, null, null,
  ],
  harmony: [
    65, null, 69, null, 72, null, 69, null, 65, null, 69, null, 72, null, 67, null,
    60, null, 64, null, 67, null, 72, null, 65, null, 69, null, 72, null, 74, null,
    72, null, 76, null, 79, null, 76, null, 69, null, 72, null, 76, null, 72, null,
    67, null, 70, null, 74, null, 70, null, 64, null, 67, null, 69, null, null, null,
  ],
  chords: [
    [53, 57, 60], null, null, null, null, null, [53, 57, 60], null, null, null, null, null, null, null, null, null,
    [48, 52, 55], null, null, null, null, null, [53, 57, 60], null, null, null, null, null, null, null, null, null,
    [53, 57, 60], null, null, null, null, null, [55, 59, 62], null, null, null, null, null, null, null, null, null,
    [50, 53, 57], null, null, null, null, null, [48, 52, 55], null, null, null, null, null, null, null, null, null,
  ],
  bass: [
    41, null, null, 41, null, 45, 48, null, 41, null, null, 41, 45, null, 48, null,
    36, null, null, 36, null, 40, 43, null, 41, null, null, 43, 45, null, 48, null,
    41, null, null, 45, 48, null, 43, null, 43, null, null, 43, 47, null, 50, null,
    38, null, null, 41, 45, null, 36, null, 36, null, 40, null, 41, null, 48, null,
  ],
  drums: [
    'kick', null, 'hat', 'hat', 'snare', null, 'kick', 'hat',
    'kick', 'hat', 'snare', null, 'kick', null, 'hat', 'snare',
    'kick', null, 'hat', 'hat', 'snare', null, 'kick', 'hat',
    'kick', 'hat', 'snare', 'hat', 'kick', 'snare', 'hat', 'snare',
    'kick', null, 'hat', 'hat', 'snare', null, 'kick', 'hat',
    'kick', 'hat', 'snare', null, 'kick', null, 'hat', 'snare',
    'kick', null, 'hat', 'kick', 'snare', null, 'kick', 'hat',
    'kick', 'snare', 'hat', 'snare', 'kick', 'kick', 'snare', 'hat',
  ],
};

// Boss fight 3: Goblin Mother — средневековая боевая тема (D Dorian lute/brass + war drums)
const BOSS_GOBLIN_MOTHER_TRACK: MusicTrackDef = {
  id: 'boss_goblin_mother',
  title: 'Мать гоблинов (Средневековая битва)',
  bpm: 120,
  stepSubdiv: 4,
  lengthSteps: 64,
  leadWave: 'sawtooth',
  padWave: 'triangle',
  bassWave: 'triangle',
  leadFilterHz: 2550,
  padFilterHz: 1100,
  melody: [
    62, null, 69, null, 69, 67, 65, 67, 69, null, 62, null, 65, null, 64, null,
    62, null, 65, null, 67, null, 69, 70, 69, null, 67, null, 65, null, 64, null,
    74, null, 74, null, 72, 70, 69, 70, 72, null, 69, null, 67, null, 65, null,
    64, null, 65, 67, 69, null, 67, 65, 64, null, 62, null, 62, null, null, null,
  ],
  harmony: [
    57, null, 62, null, 65, null, 62, null, 57, null, 62, null, 65, null, 64, null,
    53, null, 57, null, 60, null, 62, null, 57, null, 60, null, 62, null, 61, null,
    65, null, 69, null, 67, null, 65, null, 64, null, 67, null, 65, null, 62, null,
    61, null, 64, null, 65, null, 64, null, 61, null, 57, null, 62, null, null, null,
  ],
  chords: [
    [50, 57, 62], null, null, null, null, null, null, null, [48, 55, 60], null, null, null, null, null, null, null,
    [53, 57, 60], null, null, null, null, null, null, null, [45, 52, 57], null, null, null, null, null, null, null,
    [50, 53, 57], null, null, null, null, null, null, null, [48, 52, 55], null, null, null, null, null, null, null,
    [45, 49, 52], null, null, null, null, null, null, null, [50, 57, 62], null, null, null, null, null, null, null,
  ],
  bass: [
    38, null, 38, null, 45, null, 38, null, 36, null, 36, null, 43, null, 36, null,
    41, null, 41, null, 45, null, 41, null, 33, null, 33, null, 45, null, 40, null,
    38, null, 38, null, 45, null, 38, null, 36, null, 36, null, 43, null, 41, null,
    33, null, 40, null, 45, null, 40, null, 38, null, 45, null, 38, null, null, null,
  ],
  drums: [
    'kick', null, null, 'hat', 'snare', null, 'kick', null,
    'kick', null, 'snare', null, 'snare', 'snare', 'hat', null,
    'kick', null, null, 'hat', 'snare', null, 'kick', null,
    'kick', 'hat', 'snare', null, 'kick', 'snare', 'snare', 'hat',
    'kick', null, null, 'hat', 'snare', null, 'kick', null,
    'kick', null, 'snare', null, 'snare', 'snare', 'hat', null,
    'kick', 'kick', 'snare', null, 'kick', null, 'snare', 'hat',
    'kick', 'snare', 'kick', 'snare', 'kick', null, null, null,
  ],
};

// Boss fight 4: Giant Octopus — бездонный океанский вихрь (E Phrygian/Minor abyssal brass & surging pulse)
const BOSS_OCTOPUS_TRACK: MusicTrackDef = {
  id: 'boss_giant_octopus',
  title: 'Гигантский осьминог (Пучина)',
  bpm: 128,
  stepSubdiv: 4,
  lengthSteps: 64,
  leadWave: 'sawtooth',
  padWave: 'sine',
  bassWave: 'sawtooth',
  leadFilterHz: 2100,
  padFilterHz: 950,
  melody: [
    64, null, 65, 67, null, 71, 69, null, 67, null, 65, 64, null, 62, 64, null,
    64, null, 67, 71, null, 72, 71, null, 69, null, 67, 65, null, 64, null, null,
    76, null, 74, 72, null, 71, 69, null, 71, null, 69, 67, null, 65, 64, null,
    65, null, 67, 69, 71, null, 69, 67, 65, null, 64, 62, 64, null, null, null,
  ],
  harmony: [
    52, null, 55, null, 59, null, 57, null, 55, null, 53, null, 52, null, 50, null,
    52, null, 59, null, 60, null, 59, null, 57, null, 55, null, 52, null, null, null,
    64, null, 62, null, 59, null, 57, null, 59, null, 57, null, 55, null, 52, null,
    53, null, 55, null, 59, null, 57, null, 55, null, 52, null, 52, null, null, null,
  ],
  chords: [
    [40, 47, 52], null, null, null, null, null, null, null, [41, 48, 53], null, null, null, null, null, null, null,
    [40, 47, 52], null, null, null, null, null, null, null, [43, 50, 55], null, null, null, null, null, null, null,
    [45, 52, 57], null, null, null, null, null, null, null, [43, 47, 52], null, null, null, null, null, null, null,
    [41, 45, 50], null, null, null, null, null, null, null, [40, 47, 52], null, null, null, null, null, null, null,
  ],
  bass: [
    28, 28, null, 40, null, 28, 40, null, 29, 29, null, 41, null, 29, 41, null,
    28, 28, null, 40, null, 28, 43, null, 31, 31, null, 43, null, 28, 40, null,
    33, 33, null, 45, null, 33, 45, null, 31, 31, null, 43, null, 29, 41, null,
    29, 29, null, 41, null, 31, 43, null, 28, null, 35, null, 40, null, 28, null,
  ],
  drums: [
    'kick', null, 'hat', null, 'snare', null, 'kick', 'hat',
    'kick', 'hat', 'snare', null, 'kick', 'snare', 'hat', null,
    'kick', null, 'hat', 'kick', 'snare', null, 'kick', 'hat',
    'kick', 'snare', 'hat', 'snare', 'kick', null, 'snare', 'hat',
    'kick', null, 'hat', null, 'snare', null, 'kick', 'hat',
    'kick', 'hat', 'snare', null, 'kick', 'snare', 'hat', null,
    'kick', 'kick', 'snare', 'hat', 'kick', null, 'snare', 'hat',
    'kick', 'snare', 'kick', 'snare', 'kick', null, 'snare', null,
  ],
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private underwaterFilter: BiquadFilterNode | null = null;
  private underwaterMuffleGain: GainNode | null = null;

  private whiteNoiseBuf: AudioBuffer | null = null;
  private pinkNoiseBuf: AudioBuffer | null = null;

  private muted = false;
  private sfxVolume = 0.85;
  private musicEnabled = true;
  private musicVolume = 0.55;
  private menuMusicEnabled = true;
  private musicSwitchMinutes: 1 | 2 | 5 = 2;
  private ambientEnabled = true;
  private ambientVolume = 0.65;

  private unlockInstalled = false;
  private throttles = new Map<string, number>();

  // Music scheduler state
  private musicMode: MusicMode = 'menu';
  private bossMusicType: BossMusicType = 'lich';
  private musicNight = false;
  private musicInfected = false;
  private activeTrack: MusicTrackDef | null = null;
  private lastGameTrackId = '';
  private musicStepIndex = 0;
  private musicNextNoteTime = 0;
  private musicTrackPlayUntilMs = 0;
  private musicGapUntilMs = 0;
  private musicTimerId: number | null = null;
  private musicFadeGain: GainNode | null = null;

  // Ambient continuous bed nodes
  private ambientNodesReady = false;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private waterFilter: BiquadFilterNode | null = null;
  private waterGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;
  private caveOsc: OscillatorNode | null = null;
  private caveFilter: BiquadFilterNode | null = null;
  private caveGain: GainNode | null = null;
  private ambientTimerId: number | null = null;
  private nextBiomeChimeAt = 0;
  private nextThunderAt = 0;
  private wavePhase = 0;

  private envState: AudioEnvironmentState = {
    biome: 'Лесная равнина',
    isCave: false,
    isUnderwater: false,
    isInfected: false,
    isRaining: false,
    dayFactor: 1,
    active: false,
  };

  constructor() {
    if (typeof window !== 'undefined') {
      this.installGestureUnlock();
    }
  }

  private iosAudioPrimed = false;

  private installGestureUnlock() {
    if (this.unlockInstalled || typeof window === 'undefined') return;
    this.unlockInstalled = true;
    const onUnlock = () => {
      const ctx = this.getOrCreateContext(false);
      if (!ctx) return;
      const finishUnlock = () => {
        if (!this.iosAudioPrimed && ctx.state === 'running') {
          this.iosAudioPrimed = true;
          try {
            // iOS WebKit requires a buffer playback inside the touch/click gesture to unlock hardware audio
            const buf = ctx.createBuffer(1, 1, 22050);
            const src = ctx.createBufferSource();
            src.buffer = buf;
            src.connect(ctx.destination);
            src.start(0);
          } catch {
            // ignore
          }
        }
        this.syncBusGains();
        this.ensureLoopsStarted();
      };
      if (ctx.state === 'suspended') {
        ctx.resume().then(finishUnlock).catch(() => {});
      } else if (ctx.state === 'running') {
        finishUnlock();
      }
    };
    window.addEventListener('pointerdown', onUnlock, { passive: true });
    window.addEventListener('keydown', onUnlock, { passive: true });
    window.addEventListener('touchstart', onUnlock, { passive: true });
    window.addEventListener('touchend', onUnlock, { passive: true });
  }

  private getOrCreateContext(tryResume = true): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();

        this.masterGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.musicGain = this.ctx.createGain();
        this.musicFadeGain = this.ctx.createGain();
        this.ambientGain = this.ctx.createGain();
        this.underwaterFilter = this.ctx.createBiquadFilter();
        this.underwaterFilter.type = 'lowpass';
        this.underwaterFilter.frequency.value = 20000;
        this.underwaterFilter.Q.value = 0.85;
        this.underwaterMuffleGain = this.ctx.createGain();
        this.underwaterMuffleGain.gain.value = 1;

        this.sfxGain.connect(this.underwaterFilter);
        this.musicFadeGain.connect(this.musicGain);
        this.musicGain.connect(this.underwaterFilter);
        this.underwaterFilter.connect(this.underwaterMuffleGain);
        this.underwaterMuffleGain.connect(this.masterGain);
        this.ambientGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);

        this.buildNoiseBuffers(this.ctx);
        this.syncBusGains();
      } catch {
        this.ctx = null;
        return null;
      }
    }
    if (tryResume && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private ensureSfxContext(): AudioContext | null {
    if (this.muted || this.sfxVolume <= 0.005) return null;
    const ctx = this.getOrCreateContext(true);
    if (!ctx) return null;
    return ctx;
  }

  private buildNoiseBuffers(ctx: AudioContext) {
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 2;
    const white = ctx.createBuffer(1, length, sampleRate);
    const wData = white.getChannelData(0);
    for (let i = 0; i < length; i++) {
      wData[i] = Math.random() * 2 - 1;
    }
    this.whiteNoiseBuf = white;

    const pink = ctx.createBuffer(1, length, sampleRate);
    const pData = pink.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < length; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.0168980;
      pData[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
    }
    this.pinkNoiseBuf = pink;
  }

  private syncBusGains() {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.musicGain || !this.ambientGain) {
      return;
    }
    const now = this.ctx.currentTime;
    const masterTarget = this.muted ? 0 : 1;
    const sfxTarget = this.muted ? 0 : this.sfxVolume;
    const wantMusic =
      !this.muted &&
      this.musicMode !== 'silent' &&
      (this.musicMode === 'menu' ? this.menuMusicEnabled : this.musicEnabled);
    const musicTarget = wantMusic ? this.musicVolume * 0.52 : 0;
    const ambTarget = !this.muted && this.ambientEnabled && this.envState.active ? this.ambientVolume * 0.65 : 0;

    this.masterGain.gain.setTargetAtTime(masterTarget, now, 0.04);
    this.sfxGain.gain.setTargetAtTime(sfxTarget, now, 0.04);
    this.musicGain.gain.setTargetAtTime(musicTarget, now, 0.25);
    this.ambientGain.gain.setTargetAtTime(ambTarget, now, 0.22);
    if (this.underwaterFilter && this.underwaterMuffleGain) {
      const submerged = this.envState.active && this.envState.isUnderwater;
      this.underwaterFilter.frequency.setTargetAtTime(submerged ? 410 : 20000, now, 0.12);
      this.underwaterMuffleGain.gain.setTargetAtTime(submerged ? 0.56 : 1.0, now, 0.12);
    }
  }

  private canTrigger(key: string, cooldownMs: number): boolean {
    const now = performance.now();
    const last = this.throttles.get(key) ?? 0;
    if (now - last < cooldownMs) return false;
    this.throttles.set(key, now);
    return true;
  }

  private spawnNoiseBurst(
    ctx: AudioContext,
    dest: AudioNode,
    opts: {
      startTime?: number;
      duration: number;
      pink?: boolean;
      filterType?: BiquadFilterType;
      freqStart: number;
      freqEnd?: number;
      q?: number;
      gainPeak: number;
      attack?: number;
    },
  ) {
    const buf = opts.pink ? this.pinkNoiseBuf : this.whiteNoiseBuf;
    if (!buf) return;
    const t0 = opts.startTime ?? ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const offset = Math.random() * Math.max(0.1, buf.duration - opts.duration - 0.05);

    const filter = ctx.createBiquadFilter();
    filter.type = opts.filterType ?? 'bandpass';
    filter.frequency.setValueAtTime(Math.max(30, opts.freqStart), t0);
    if (opts.freqEnd !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(30, opts.freqEnd),
        t0 + opts.duration,
      );
    }
    filter.Q.setValueAtTime(opts.q ?? 1.0, t0);

    const gain = ctx.createGain();
    const atk = Math.min(opts.attack ?? 0.008, opts.duration * 0.4);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(Math.max(0.0001, opts.gainPeak), t0 + atk);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(t0, offset);
    src.stop(t0 + opts.duration + 0.02);
  }

  private spawnTone(
    ctx: AudioContext,
    dest: AudioNode,
    opts: {
      startTime?: number;
      duration: number;
      type?: OscillatorType;
      freqStart: number;
      freqEnd?: number;
      gainPeak: number;
      attack?: number;
      filterHz?: number;
    },
  ) {
    const t0 = opts.startTime ?? ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = opts.type ?? 'sine';
    osc.frequency.setValueAtTime(Math.max(20, opts.freqStart), t0);
    if (opts.freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd), t0 + opts.duration);
    }

    const gain = ctx.createGain();
    const atk = Math.min(opts.attack ?? 0.006, opts.duration * 0.35);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(Math.max(0.0001, opts.gainPeak), t0 + atk);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.duration);

    if (opts.filterHz) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(Math.max(40, opts.filterHz), t0);
      osc.connect(f);
      f.connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(dest);
    osc.start(t0);
    osc.stop(t0 + opts.duration + 0.02);
  }

  // ==================== SETTINGS & PUBLIC LIFECYCLE ====================

  setMuted(m: boolean) {
    this.muted = m;
    this.syncBusGains();
  }

  isMuted(): boolean {
    return this.muted;
  }

  private getBossTrack(bossType: BossMusicType): MusicTrackDef {
    if (bossType === 'king_crab') return BOSS_CRAB_TRACK;
    if (bossType === 'goblin_mother') return BOSS_GOBLIN_MOTHER_TRACK;
    if (bossType === 'giant_octopus') return BOSS_OCTOPUS_TRACK;
    return BOSS_LICH_TRACK;
  }

  applySettings(settings: AudioSettingsPayload) {
    this.muted = settings.muted;
    this.sfxVolume = Math.max(0, Math.min(1, settings.sfxVolume));
    this.musicEnabled = settings.musicEnabled;
    this.musicVolume = Math.max(0, Math.min(1, settings.musicVolume));
    this.menuMusicEnabled = settings.menuMusicEnabled;
    if (settings.musicSwitchMinutes === 1 || settings.musicSwitchMinutes === 2 || settings.musicSwitchMinutes === 5) {
      if (this.musicSwitchMinutes !== settings.musicSwitchMinutes && this.musicMode === 'game' && this.musicTrackPlayUntilMs > 0) {
        this.musicTrackPlayUntilMs = performance.now() + settings.musicSwitchMinutes * 60_000;
      }
      this.musicSwitchMinutes = settings.musicSwitchMinutes;
    }
    this.ambientEnabled = settings.ambientEnabled;
    this.ambientVolume = Math.max(0, Math.min(1, settings.ambientVolume));
    this.syncBusGains();
    this.ensureLoopsStarted();
  }

  setMusicMode(
    mode: MusicMode,
    isNight = false,
    isInfected = false,
    bossType: BossMusicType = 'lich',
  ) {
    this.musicNight = isNight;
    this.musicInfected = isInfected;
    const bossChanged = mode === 'boss' && this.bossMusicType !== bossType;
    this.bossMusicType = bossType;
    if (this.musicMode === mode && !bossChanged) {
      this.syncBusGains();
      return;
    }
    const prevMode = this.musicMode;
    this.musicMode = mode;

    // Reset track cleanly when switching context (e.g. menu <-> game <-> boss)
    if (mode === 'silent') {
      this.activeTrack = null;
      this.envState.active = false;
    } else if (mode === 'menu') {
      this.activeTrack = MENU_TRACK;
      this.musicStepIndex = 0;
      this.musicGapUntilMs = 0;
      this.envState.active = false;
      if (this.ctx) this.musicNextNoteTime = this.ctx.currentTime + 0.08;
    } else if (mode === 'boss') {
      this.activeTrack = this.getBossTrack(bossType);
      this.musicStepIndex = 0;
      this.musicGapUntilMs = 0;
      if (this.ctx) this.musicNextNoteTime = this.ctx.currentTime + 0.06;
    } else if (mode === 'game') {
      if (
        prevMode === 'boss' ||
        prevMode === 'menu' ||
        !this.activeTrack ||
        this.activeTrack.id === 'menu_hearth' ||
        this.activeTrack.id.startsWith('boss_')
      ) {
        this.pickRandomGameTrack();
        this.musicGapUntilMs = prevMode === 'boss' ? performance.now() + 2500 : 0;
        if (this.ctx) this.musicNextNoteTime = this.ctx.currentTime + 0.12;
      }
    }
    this.syncBusGains();
    this.ensureLoopsStarted();
  }

  skipTrack() {
    this.getOrCreateContext(true);
    if (this.musicMode === 'game') {
      this.pickRandomGameTrack();
    } else if (this.musicMode === 'menu') {
      this.activeTrack = MENU_TRACK;
      this.musicStepIndex = 0;
    } else if (this.musicMode === 'boss') {
      this.activeTrack = this.getBossTrack(this.bossMusicType);
      this.musicStepIndex = 0;
    }
    this.musicGapUntilMs = 0;
    if (this.ctx) {
      this.musicNextNoteTime = this.ctx.currentTime + 0.08;
    }
    this.ensureLoopsStarted();
  }

  getCurrentTrackName(): string {
    if (this.musicMode === 'silent') return 'Тишина';
    if (this.musicMode === 'menu') {
      return this.menuMusicEnabled ? MENU_TRACK.title : 'Музыка меню выкл.';
    }
    if (!this.musicEnabled) return 'Музыка выкл.';
    if (this.musicMode === 'boss') return this.getBossTrack(this.bossMusicType).title;
    if (this.musicGapUntilMs > performance.now()) return 'Перерыв между треками (2 мин)';
    return this.activeTrack?.title ?? INGAME_TRACKS[0].title;
  }

  updateEnvironment(env: AudioEnvironmentState) {
    const wasActive = this.envState.active;
    const wasUnderwater = this.envState.isUnderwater;
    this.envState = { ...env };
    if (wasActive !== env.active || wasUnderwater !== env.isUnderwater) {
      this.syncBusGains();
    }
    if (env.active) {
      this.ensureLoopsStarted();
    }
  }

  private pickRandomGameTrack() {
    let pool = INGAME_TRACKS.filter((t) => t.id !== this.lastGameTrackId);
    if (this.musicNight || this.musicInfected) {
      const moody = pool.filter(
        (t) =>
          t.id === 'twilight_horizon' ||
          t.id === 'ancient_stones' ||
          t.id === 'northern_winds',
      );
      if (moody.length > 0 && Math.random() < 0.7) {
        pool = moody;
      }
    }
    const chosen = pool[Math.floor(Math.random() * pool.length)] ?? INGAME_TRACKS[0];
    this.activeTrack = chosen;
    this.lastGameTrackId = chosen.id;
    this.musicStepIndex = 0;
    this.musicTrackPlayUntilMs = performance.now() + this.musicSwitchMinutes * 60_000;
  }

  private ensureLoopsStarted() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    if (this.musicTimerId === null) {
      this.musicNextNoteTime = this.ctx.currentTime + 0.08;
      this.musicTimerId = window.setInterval(() => this.tickMusic(), 110);
    }
    if (!this.ambientNodesReady) {
      this.initAmbientNodes(this.ctx);
    }
    if (this.ambientTimerId === null) {
      this.ambientTimerId = window.setInterval(() => this.tickAmbient(), 240);
    }
  }

  // ==================== MUSIC SEQUENCER ====================

  private tickMusic() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || !this.musicFadeGain) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    if (this.muted || this.musicVolume <= 0.005 || this.musicMode === 'silent') return;
    if (this.musicMode === 'menu' && !this.menuMusicEnabled) return;
    if (this.musicMode !== 'menu' && !this.musicEnabled) return;

    const nowMs = performance.now();
    if (this.musicGapUntilMs > nowMs) {
      this.musicNextNoteTime = ctx.currentTime + 0.08;
      return;
    }

    if (!this.activeTrack) {
      if (this.musicMode === 'menu') this.activeTrack = MENU_TRACK;
      else if (this.musicMode === 'boss') this.activeTrack = this.getBossTrack(this.bossMusicType);
      else this.pickRandomGameTrack();
      this.musicStepIndex = 0;
      this.musicNextNoteTime = ctx.currentTime + 0.08;
    }

    const track = this.activeTrack;
    if (!track) return;

    const secPerStep = 60 / track.bpm / track.stepSubdiv;
    const lookahead = ctx.currentTime + 0.28;

    if (this.musicNextNoteTime < ctx.currentTime - 0.25) {
      this.musicNextNoteTime = ctx.currentTime + 0.05;
    }

    while (this.musicNextNoteTime < lookahead) {
      this.scheduleMusicStep(ctx, track, this.musicStepIndex, this.musicNextNoteTime, secPerStep);
      this.musicNextNoteTime += secPerStep;
      this.musicStepIndex++;

      if (this.musicStepIndex >= track.lengthSteps) {
        this.musicStepIndex = 0;
        if (this.musicMode === 'game' && nowMs >= this.musicTrackPlayUntilMs) {
          // Track finished its active interval; take a 2-minute break before next random melody
          this.pickRandomGameTrack();
          this.musicGapUntilMs = nowMs + 120_000;
          break;
        }
      }
    }
  }

  private scheduleMusicStep(
    ctx: AudioContext,
    track: MusicTrackDef,
    step: number,
    t: number,
    secPerStep: number,
  ) {
    if (!this.musicFadeGain) return;
    const dest = this.musicFadeGain;
    const isBoss = track.id.startsWith('boss_');

    // Pad chords (sustained warm bed)
    const chord = track.chords[step];
    if (chord) {
      const padDur = secPerStep * (isBoss ? 14 : 7.5);
      for (const note of chord) {
        this.spawnTone(ctx, dest, {
          startTime: t,
          duration: padDur,
          type: track.padWave,
          freqStart: midiToHz(note),
          gainPeak: isBoss ? 0.032 : 0.036,
          attack: isBoss ? 0.12 : 0.35,
          filterHz: track.padFilterHz,
        });
      }
    }

    // Bass voice
    const bassNote = track.bass[step];
    if (bassNote !== null && bassNote !== undefined) {
      this.spawnTone(ctx, dest, {
        startTime: t,
        duration: secPerStep * (isBoss ? 1.5 : 3.4),
        type: track.bassWave,
        freqStart: midiToHz(bassNote),
        gainPeak: isBoss ? 0.095 : 0.075,
        attack: isBoss ? 0.01 : 0.04,
        filterHz: isBoss ? 480 : 340,
      });
    }

    // Harmony / festive celesta arpeggio pluck
    const harmNote = track.harmony[step];
    if (harmNote !== null && harmNote !== undefined) {
      const isSparkle = !isBoss && harmNote >= 70;
      this.spawnTone(ctx, dest, {
        startTime: t,
        duration: secPerStep * (isBoss ? 1.8 : isSparkle ? 1.35 : 2.6),
        type: isBoss ? 'triangle' : 'sine',
        freqStart: midiToHz(harmNote),
        gainPeak: isBoss ? 0.05 : isSparkle ? 0.032 : 0.042,
        attack: isSparkle ? 0.004 : 0.015,
        filterHz: isSparkle ? 3600 : 1400,
      });
      if (isSparkle) {
        this.spawnTone(ctx, dest, {
          startTime: t,
          duration: secPerStep * 0.65,
          type: 'sine',
          freqStart: midiToHz(harmNote + 12),
          gainPeak: 0.014,
          attack: 0.003,
        });
      }
    }

    // Lead melody + festive holiday bell shimmer
    const leadNote = track.melody[step];
    if (leadNote !== null && leadNote !== undefined) {
      const pitchShift = !isBoss && this.musicInfected ? -1 : 0; // slight eerie semitone shift in infected biome
      this.spawnTone(ctx, dest, {
        startTime: t,
        duration: secPerStep * (isBoss ? 1.9 : 2.5),
        type: track.leadWave,
        freqStart: midiToHz(leadNote + pitchShift),
        gainPeak: isBoss ? 0.068 : 0.072,
        attack: isBoss ? 0.014 : 0.022,
        filterHz: track.leadFilterHz,
      });
      if (!isBoss) {
        // Crystalline New Year glockenspiel overtone preserving original melody motif
        this.spawnTone(ctx, dest, {
          startTime: t,
          duration: secPerStep * 1.15,
          type: 'sine',
          freqStart: midiToHz(leadNote + pitchShift + 12),
          gainPeak: 0.026,
          attack: 0.004,
          filterHz: 4600,
        });
      }
    }

    // Festive winter sleigh-bell jingle pulse on non-boss tracks
    if (!isBoss) {
      if (step % 2 === 0) {
        const strongBeat = step % 4 === 0;
        this.spawnNoiseBurst(ctx, dest, {
          startTime: t,
          duration: strongBeat ? 0.075 : 0.05,
          filterType: 'bandpass',
          freqStart: strongBeat ? 7600 : 8800,
          q: 3.4,
          gainPeak: strongBeat ? 0.022 : 0.014,
          attack: 0.003,
        });
        if (strongBeat) {
          this.spawnTone(ctx, dest, {
            startTime: t,
            duration: 0.09,
            type: 'sine',
            freqStart: 2790,
            gainPeak: 0.008,
            attack: 0.002,
          });
        }
      }
    }

    // Percussion for boss fight
    const drum = track.drums?.[step];
    if (drum === 'kick') {
      this.spawnTone(ctx, dest, {
        startTime: t,
        duration: 0.16,
        type: 'sine',
        freqStart: 125,
        freqEnd: 38,
        gainPeak: 0.16,
        attack: 0.003,
      });
    } else if (drum === 'snare') {
      this.spawnNoiseBurst(ctx, dest, {
        startTime: t,
        duration: 0.11,
        filterType: 'bandpass',
        freqStart: 1650,
        q: 0.8,
        gainPeak: 0.075,
        attack: 0.002,
      });
      this.spawnTone(ctx, dest, {
        startTime: t,
        duration: 0.08,
        type: 'triangle',
        freqStart: 190,
        freqEnd: 95,
        gainPeak: 0.07,
        attack: 0.002,
      });
    } else if (drum === 'hat') {
      this.spawnNoiseBurst(ctx, dest, {
        startTime: t,
        duration: 0.045,
        filterType: 'highpass',
        freqStart: 6200,
        q: 1.2,
        gainPeak: 0.028,
        attack: 0.001,
      });
    }
  }

  // ==================== BIOME & WORLD AMBIENT SOUNDSCAPE ====================

  private initAmbientNodes(ctx: AudioContext) {
    if (this.ambientNodesReady || !this.ambientGain || !this.pinkNoiseBuf || !this.whiteNoiseBuf) {
      return;
    }
    this.ambientNodesReady = true;

    // 1. Wind / Forest leaves layer
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = this.pinkNoiseBuf;
    windSrc.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 620;
    this.windFilter.Q.value = 0.9;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    windSrc.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.ambientGain);
    windSrc.start();

    // 2. Ocean waves / River brook / Underwater rumble layer
    const waterSrc = ctx.createBufferSource();
    waterSrc.buffer = this.pinkNoiseBuf;
    waterSrc.loop = true;
    this.waterFilter = ctx.createBiquadFilter();
    this.waterFilter.type = 'lowpass';
    this.waterFilter.frequency.value = 500;
    this.waterFilter.Q.value = 0.7;
    this.waterGain = ctx.createGain();
    this.waterGain.gain.value = 0;
    waterSrc.connect(this.waterFilter);
    this.waterFilter.connect(this.waterGain);
    this.waterGain.connect(this.ambientGain);
    waterSrc.start();

    // 3. Rain patter layer
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = this.whiteNoiseBuf;
    rainSrc.loop = true;
    this.rainFilter = ctx.createBiquadFilter();
    this.rainFilter.type = 'bandpass';
    this.rainFilter.frequency.value = 2600;
    this.rainFilter.Q.value = 0.55;
    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0;
    rainSrc.connect(this.rainFilter);
    this.rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.ambientGain);
    rainSrc.start();

    // 4. Deep cave / infected eerie sub drone
    this.caveOsc = ctx.createOscillator();
    this.caveOsc.type = 'triangle';
    this.caveOsc.frequency.value = 54;
    this.caveFilter = ctx.createBiquadFilter();
    this.caveFilter.type = 'lowpass';
    this.caveFilter.frequency.value = 140;
    this.caveGain = ctx.createGain();
    this.caveGain.gain.value = 0;
    this.caveOsc.connect(this.caveFilter);
    this.caveFilter.connect(this.caveGain);
    this.caveGain.connect(this.ambientGain);
    this.caveOsc.start();
  }

  private tickAmbient() {
    const ctx = this.ctx;
    if (
      !ctx ||
      ctx.state !== 'running' ||
      !this.ambientNodesReady ||
      !this.ambientGain ||
      !this.windGain ||
      !this.windFilter ||
      !this.waterGain ||
      !this.waterFilter ||
      !this.rainGain ||
      !this.rainFilter ||
      !this.caveGain ||
      !this.caveOsc
    ) {
      return;
    }
    if (typeof document !== 'undefined' && document.hidden) return;
    if (this.muted || !this.ambientEnabled || this.ambientVolume <= 0.005 || !this.envState.active) {
      return;
    }

    const now = ctx.currentTime;
    const nowMs = performance.now();
    const e = this.envState;
    this.wavePhase += 0.24 * 1.15;

    let windVol = 0.04;
    let windHz = 620;
    let waterVol = 0;
    let waterHz = 520;
    let rainVol = 0;
    let caveVol = 0;
    let caveHz = 54;

    if (e.isUnderwater) {
      windVol = 0;
      waterVol = 0.14;
      waterHz = 185;
      caveVol = 0.035;
      caveHz = 46;
      if (nowMs > this.nextBiomeChimeAt) {
        this.nextBiomeChimeAt = nowMs + 2800 + Math.random() * 4000;
        this.playDrownBubble(0.05);
      }
    } else if (e.isCave) {
      windVol = 0.018;
      windHz = 280;
      caveVol = 0.065;
      caveHz = 52;
      if (nowMs > this.nextBiomeChimeAt) {
        this.nextBiomeChimeAt = nowMs + 3500 + Math.random() * 5500;
        this.spawnCaveDrip(ctx);
      }
    } else {
      const b = e.biome;
      if (b === 'Океан' || b === 'Побережье') {
        const surfSwell = 0.5 + 0.5 * Math.sin(this.wavePhase);
        waterVol = 0.045 + surfSwell * 0.075;
        waterHz = 360 + surfSwell * 420;
        windVol = 0.045 + surfSwell * 0.02;
        windHz = 780;
      } else if (b === 'Река' || b === 'Озеро') {
        waterVol = 0.065;
        waterHz = 720 + Math.sin(this.wavePhase * 2.1) * 90;
        windVol = 0.032;
        windHz = 650;
      } else if (b === 'Скалистые холмы') {
        const gust = 0.5 + 0.5 * Math.sin(this.wavePhase * 0.65);
        windVol = 0.06 + gust * 0.055;
        windHz = 420 + gust * 280;
      } else if (b === 'Заражённый лес' || e.isInfected) {
        windVol = 0.045;
        windHz = 380;
        caveVol = 0.05;
        caveHz = 48;
      } else {
        // Лесная равнина / Холмистый лес
        const breeze = 0.5 + 0.5 * Math.sin(this.wavePhase * 0.8);
        windVol = 0.03 + breeze * 0.025;
        windHz = 620 + breeze * 220;
      }

      if (e.isRaining) {
        rainVol = 0.085;
        windVol += 0.025;
        if (nowMs > this.nextThunderAt) {
          if (this.nextThunderAt > 0) {
            this.playThunder();
          }
          this.nextThunderAt = nowMs + 22000 + Math.random() * 26000;
        }
      } else {
        this.nextThunderAt = 0;
      }

      // Sporadic biome wildlife/atmosphere accents
      if (!e.isRaining && nowMs > this.nextBiomeChimeAt) {
        this.nextBiomeChimeAt = nowMs + 4200 + Math.random() * 6800;
        if (e.isInfected || b === 'Заражённый лес') {
          this.spawnInfectedWhisper(ctx);
        } else if (e.dayFactor > 0.45 && (b === 'Лесная равнина' || b === 'Холмистый лес' || b === 'Река' || b === 'Озеро')) {
          this.spawnBirdChirp(ctx);
        } else if (e.dayFactor <= 0.3 && b !== 'Океан') {
          this.spawnNightCricket(ctx);
        } else if (b === 'Побережье' || b === 'Океан') {
          this.spawnSeagullCall(ctx);
        }
      }
    }

    this.windGain.gain.setTargetAtTime(windVol, now, 0.35);
    this.windFilter.frequency.setTargetAtTime(windHz, now, 0.35);
    this.waterGain.gain.setTargetAtTime(waterVol, now, 0.35);
    this.waterFilter.frequency.setTargetAtTime(waterHz, now, 0.35);
    this.rainGain.gain.setTargetAtTime(rainVol, now, 0.3);
    this.caveGain.gain.setTargetAtTime(caveVol, now, 0.4);
    this.caveOsc.frequency.setTargetAtTime(caveHz, now, 0.4);
  }

  private spawnBirdChirp(ctx: AudioContext) {
    if (!this.ambientGain) return;
    const now = ctx.currentTime;
    const base = 1750 + Math.random() * 950;
    const chirps = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < chirps; i++) {
      const t = now + i * 0.11;
      this.spawnTone(ctx, this.ambientGain, {
        startTime: t,
        duration: 0.08,
        type: 'sine',
        freqStart: base + i * 140,
        freqEnd: base * (1.28 + Math.random() * 0.15),
        gainPeak: 0.025,
        attack: 0.008,
      });
    }
  }

  private spawnNightCricket(ctx: AudioContext) {
    if (!this.ambientGain) return;
    const now = ctx.currentTime;
    const freq = 3400 + Math.random() * 450;
    for (let i = 0; i < 3; i++) {
      this.spawnTone(ctx, this.ambientGain, {
        startTime: now + i * 0.065,
        duration: 0.035,
        type: 'sine',
        freqStart: freq,
        freqEnd: freq * 0.98,
        gainPeak: 0.015,
        attack: 0.004,
      });
    }
  }

  private spawnSeagullCall(ctx: AudioContext) {
    if (!this.ambientGain) return;
    const now = ctx.currentTime;
    this.spawnTone(ctx, this.ambientGain, {
      startTime: now,
      duration: 0.24,
      type: 'triangle',
      freqStart: 1180,
      freqEnd: 820,
      gainPeak: 0.02,
      attack: 0.03,
      filterHz: 1800,
    });
  }

  private spawnCaveDrip(ctx: AudioContext) {
    if (!this.ambientGain) return;
    const now = ctx.currentTime;
    const pitch = 920 + Math.random() * 450;
    this.spawnTone(ctx, this.ambientGain, {
      startTime: now,
      duration: 0.12,
      type: 'sine',
      freqStart: pitch,
      freqEnd: pitch * 1.48,
      gainPeak: 0.042,
      attack: 0.004,
    });
  }

  private spawnInfectedWhisper(ctx: AudioContext) {
    if (!this.ambientGain) return;
    const now = ctx.currentTime;
    const pitch = 440 + Math.random() * 320;
    this.spawnTone(ctx, this.ambientGain, {
      startTime: now,
      duration: 0.65,
      type: 'sine',
      freqStart: pitch,
      freqEnd: pitch * 0.87,
      gainPeak: 0.022,
      attack: 0.18,
    });
    this.spawnNoiseBurst(ctx, this.ambientGain, {
      startTime: now,
      duration: 0.55,
      pink: true,
      filterType: 'bandpass',
      freqStart: 1300,
      freqEnd: 650,
      q: 3.5,
      gainPeak: 0.02,
      attack: 0.15,
    });
  }

  // ==================== UPGRADED WORLD & PLAYER SFX ====================

  playFootstep(surface: FootstepSurface) {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const j = (Math.random() - 0.5) * 0.14;

    if (surface === 'stone') {
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.055,
        type: 'triangle',
        freqStart: 225 * (1 + j),
        freqEnd: 76,
        gainPeak: 0.055,
      });
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.045,
        filterType: 'bandpass',
        freqStart: 1580 * (1 + j),
        q: 2.2,
        gainPeak: 0.042,
      });
    } else if (surface === 'wood') {
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.075,
        type: 'triangle',
        freqStart: 175 * (1 + j),
        freqEnd: 88,
        gainPeak: 0.07,
      });
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.04,
        type: 'sine',
        freqStart: 420 * (1 + j),
        freqEnd: 240,
        gainPeak: 0.03,
      });
    } else if (surface === 'sand') {
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.095,
        pink: true,
        filterType: 'highpass',
        freqStart: 1950 * (1 + j),
        freqEnd: 1050,
        q: 0.9,
        gainPeak: 0.058,
      });
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.05,
        type: 'sine',
        freqStart: 105,
        freqEnd: 52,
        gainPeak: 0.026,
      });
    } else if (surface === 'gravel') {
      // Coarse pebbles crunch (2 rapid micro-bursts + gritty midrange)
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.065,
        pink: false,
        filterType: 'bandpass',
        freqStart: 1320 * (1 + j),
        freqEnd: 680,
        q: 1.5,
        gainPeak: 0.06,
      });
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now + 0.032,
        duration: 0.055,
        pink: true,
        filterType: 'bandpass',
        freqStart: 2250 * (1 - j),
        freqEnd: 1150,
        q: 1.8,
        gainPeak: 0.048,
      });
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.045,
        type: 'triangle',
        freqStart: 155 * (1 + j),
        freqEnd: 72,
        gainPeak: 0.042,
      });
    } else if (surface === 'snow') {
      // Crisp powder crunch
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.11,
        pink: true,
        filterType: 'bandpass',
        freqStart: 2650 * (1 + j),
        freqEnd: 1450,
        q: 1.3,
        gainPeak: 0.068,
        attack: 0.014,
      });
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now + 0.025,
        duration: 0.075,
        pink: false,
        filterType: 'highpass',
        freqStart: 3200,
        freqEnd: 1900,
        q: 1.6,
        gainPeak: 0.032,
      });
    } else if (surface === 'ice') {
      // Crystalline ice tap + subtle skate scrape
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.065,
        type: 'sine',
        freqStart: 940 * (1 + j),
        freqEnd: 620,
        gainPeak: 0.042,
      });
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.045,
        type: 'triangle',
        freqStart: 290 * (1 + j),
        freqEnd: 140,
        gainPeak: 0.045,
      });
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now + 0.01,
        duration: 0.08,
        pink: false,
        filterType: 'highpass',
        freqStart: 3600,
        freqEnd: 2400,
        q: 1.5,
        gainPeak: 0.035,
      });
    } else if (surface === 'water') {
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.14,
        pink: true,
        filterType: 'bandpass',
        freqStart: 880 * (1 + j),
        freqEnd: 340,
        q: 1.2,
        gainPeak: 0.075,
      });
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now + 0.015,
        duration: 0.07,
        type: 'sine',
        freqStart: 320,
        freqEnd: 540,
        gainPeak: 0.035,
      });
    } else {
      // grass
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.075,
        pink: true,
        filterType: 'bandpass',
        freqStart: 1250 * (1 + j),
        freqEnd: 650,
        q: 1.0,
        gainPeak: 0.048,
      });
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.055,
        type: 'sine',
        freqStart: 108 * (1 + j),
        freqEnd: 52,
        gainPeak: 0.042,
      });
    }
  }

  playJump() {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    if (!this.canTrigger('jump', 120)) return;
    const now = ctx.currentTime;
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.09,
      type: 'sine',
      freqStart: 135,
      freqEnd: 245,
      gainPeak: 0.055,
      attack: 0.008,
    });
    this.spawnNoiseBurst(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.07,
      pink: true,
      filterType: 'bandpass',
      freqStart: 620,
      freqEnd: 1100,
      gainPeak: 0.032,
    });
  }

  playLand(hard = false) {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    if (!this.canTrigger('land', 100)) return;
    const now = ctx.currentTime;
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now,
      duration: hard ? 0.16 : 0.09,
      type: 'triangle',
      freqStart: hard ? 140 : 110,
      freqEnd: 38,
      gainPeak: hard ? 0.14 : 0.07,
    });
    this.spawnNoiseBurst(ctx, this.sfxGain, {
      startTime: now,
      duration: hard ? 0.15 : 0.08,
      pink: true,
      filterType: 'lowpass',
      freqStart: hard ? 950 : 620,
      gainPeak: hard ? 0.095 : 0.045,
    });
  }

  playWaterSplash(entering = true, heavy = false) {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    if (!this.canTrigger('splash', 140)) return;
    const now = ctx.currentTime;
    const dur = heavy ? 0.52 : entering ? 0.34 : 0.22;
    this.spawnNoiseBurst(ctx, this.sfxGain, {
      startTime: now,
      duration: dur,
      pink: true,
      filterType: 'bandpass',
      freqStart: entering ? (heavy ? 1450 : 1100) : 750,
      freqEnd: entering ? (heavy ? 240 : 360) : 1200,
      q: 0.85,
      gainPeak: heavy ? 0.21 : entering ? 0.14 : 0.095,
    });
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now + 0.015,
      duration: heavy ? 0.2 : 0.12,
      type: 'sine',
      freqStart: heavy ? 180 : entering ? 240 : 320,
      freqEnd: heavy ? 420 : entering ? 480 : 620,
      gainPeak: heavy ? 0.085 : 0.055,
    });
  }

  playSwimStroke() {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    if (!this.canTrigger('swim_stroke', 340)) return;
    const now = ctx.currentTime;
    const j = (Math.random() - 0.5) * 0.15;
    this.spawnNoiseBurst(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.22,
      pink: true,
      filterType: 'bandpass',
      freqStart: 560 * (1 + j),
      freqEnd: 290,
      q: 1.1,
      gainPeak: 0.068,
      attack: 0.04,
    });
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now + 0.03,
      duration: 0.12,
      type: 'sine',
      freqStart: 220 * (1 + j),
      freqEnd: 350,
      gainPeak: 0.025,
      attack: 0.02,
    });
  }

  playSubmerge() {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    if (!this.canTrigger('submerge', 280)) return;
    const now = ctx.currentTime;
    this.spawnNoiseBurst(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.35,
      pink: true,
      filterType: 'lowpass',
      freqStart: 680,
      freqEnd: 160,
      q: 1.2,
      gainPeak: 0.12,
      attack: 0.03,
    });
    for (let i = 0; i < 3; i++) {
      const f = 260 + i * 95 + Math.random() * 45;
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now + 0.04 + i * 0.065,
        duration: 0.09,
        type: 'sine',
        freqStart: f,
        freqEnd: f * 1.9,
        gainPeak: 0.045,
      });
    }
  }

  playBucketFill(fill: boolean) {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    this.spawnNoiseBurst(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.22,
      pink: true,
      filterType: 'bandpass',
      freqStart: fill ? 520 : 980,
      freqEnd: fill ? 1150 : 420,
      q: 1.4,
      gainPeak: 0.1,
    });
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now + 0.03,
      duration: 0.14,
      type: 'sine',
      freqStart: fill ? 310 : 480,
      freqEnd: fill ? 590 : 250,
      gainPeak: 0.06,
    });
  }

  private resolveBlockMaterial(input?: BlockId | BlockSoundMaterial): BlockSoundMaterial {
    if (
      input === 'stone' ||
      input === 'wood' ||
      input === 'dirt' ||
      input === 'sand' ||
      input === 'foliage' ||
      input === 'glass' ||
      input === 'metal'
    ) {
      return input;
    }
    if (input === undefined) return 'dirt';
    switch (input) {
      case BlockId.Glass:
      case BlockId.Ice:
      case BlockId.FragileIce:
        return 'glass';
      case BlockId.Furnace:
      case BlockId.ImprovedFurnace:
      case BlockId.SmithingTable:
        return 'metal';
      case BlockId.Stone:
      case BlockId.Bedrock:
      case BlockId.CoalOre:
      case BlockId.IronOre:
      case BlockId.SulfurOre:
      case BlockId.Cobblestone:
      case BlockId.DriedBrick:
      case BlockId.Altar:
      case BlockId.MossyStone:
      case BlockId.Dripstone:
      case BlockId.Boulder:
      case BlockId.CrabAltarClaw:
      case BlockId.RedRock:
        return 'stone';
      case BlockId.WoodLog:
      case BlockId.WoodLogX:
      case BlockId.WoodLogZ:
      case BlockId.InfectedWoodLog:
      case BlockId.InfectedWoodLogX:
      case BlockId.InfectedWoodLogZ:
      case BlockId.SpruceLog:
      case BlockId.SpruceLogX:
      case BlockId.SpruceLogZ:
      case BlockId.MossySpruceLog:
      case BlockId.MossySpruceLogX:
      case BlockId.MossySpruceLogZ:
      case BlockId.PineLog:
      case BlockId.PineLogX:
      case BlockId.PineLogZ:
      case BlockId.PalmLog:
      case BlockId.WastelandLog:
      case BlockId.Planks:
      case BlockId.Workbench:
      case BlockId.Chest:
      case BlockId.Grinder:
      case BlockId.Sign:
      case BlockId.Totem:
      case BlockId.Torch:
        return 'wood';
      case BlockId.Leaves:
      case BlockId.InfectedLeaves:
      case BlockId.PalmLeaves:
      case BlockId.SpruceLeaves:
      case BlockId.PineLeaves:
      case BlockId.EdibleMushroom:
      case BlockId.PoisonMushroom:
      case BlockId.InfectedMushroom:
      case BlockId.BerryBushRipe:
      case BlockId.BerryBushEmpty:
      case BlockId.BerryBushSapling:
      case BlockId.BlackberryBushRipe:
      case BlockId.BlackberryBushEmpty:
      case BlockId.BlackberryBushSapling:
      case BlockId.ThornyBush:
      case BlockId.ThornyBushSapling:
      case BlockId.TallGrass:
      case BlockId.LongGrass:
      case BlockId.DryGrass:
      case BlockId.WildFlower:
      case BlockId.InfectedOrchid:
      case BlockId.SporeLily:
      case BlockId.FrostBell:
      case BlockId.ArcticCotton:
      case BlockId.TaigaFireweed:
      case BlockId.BorealSnowdrop:
      case BlockId.CaveMoss:
      case BlockId.Seaweed:
      case BlockId.ThornySeaweed:
      case BlockId.AloeBush:
      case BlockId.Wheat1:
      case BlockId.Wheat2:
      case BlockId.Wheat3:
      case BlockId.Wheat4:
      case BlockId.Wheat5:
      case BlockId.Cactus:
      case BlockId.CactusFruit:
      case BlockId.CoconutCluster:
      case BlockId.Succulent:
        return 'foliage';
      case BlockId.Sand:
      case BlockId.RedSand:
      case BlockId.Gravel:
      case BlockId.SnowBlock:
      case BlockId.SnowLayer:
      case BlockId.RawBrick:
      case BlockId.ClayBlock:
        return 'sand';
      case BlockId.Dirt:
      case BlockId.Turf:
      case BlockId.InfectedTurf:
      case BlockId.TaigaTurf:
      case BlockId.TundraTurf:
      case BlockId.Mud:
      case BlockId.TilledSoilDry:
      case BlockId.TilledSoilWet:
      case BlockId.BedSkull:
      default:
        return 'dirt';
    }
  }

  playMineTick(hardOrMat: boolean | BlockId | BlockSoundMaterial = false) {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const j = Math.random() * 0.14;
    const mat: BlockSoundMaterial =
      typeof hardOrMat === 'boolean'
        ? hardOrMat
          ? 'stone'
          : 'dirt'
        : this.resolveBlockMaterial(hardOrMat);

    if (mat === 'stone' || mat === 'metal') {
      const pitchBase = mat === 'metal' ? 1120 : 840;
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: mat === 'metal' ? 0.11 : 0.08,
        type: 'triangle',
        freqStart: pitchBase * (1 + j),
        freqEnd: mat === 'metal' ? 680 : 480,
        gainPeak: 0.055,
      });
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.055,
        type: 'sine',
        freqStart: 215 * (1 + j),
        freqEnd: 82,
        gainPeak: 0.055,
      });
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.045,
        filterType: 'highpass',
        freqStart: 1900,
        gainPeak: 0.04,
      });
    } else if (mat === 'wood') {
      // Crisp wooden chop knock
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.065,
        type: 'triangle',
        freqStart: 255 * (1 + j),
        freqEnd: 112,
        gainPeak: 0.065,
      });
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.04,
        pink: true,
        filterType: 'bandpass',
        freqStart: 1180,
        q: 1.5,
        gainPeak: 0.04,
      });
    } else if (mat === 'foliage') {
      // Leafy brush & twig rustle
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.075,
        pink: true,
        filterType: 'bandpass',
        freqStart: 2200 * (1 + j * 0.6),
        freqEnd: 900,
        q: 1.1,
        gainPeak: 0.048,
      });
    } else if (mat === 'glass') {
      // High crystalline tap
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.06,
        type: 'sine',
        freqStart: 1650 * (1 + j),
        freqEnd: 1120,
        gainPeak: 0.045,
      });
    } else if (mat === 'sand') {
      // Granular scoop
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.07,
        filterType: 'bandpass',
        freqStart: 1450 * (1 + j * 0.5),
        freqEnd: 820,
        q: 1.3,
        gainPeak: 0.05,
      });
    } else {
      // Dirt / turf thump
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.065,
        type: 'triangle',
        freqStart: 165 * (1 + j),
        freqEnd: 70,
        gainPeak: 0.06,
      });
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.055,
        pink: true,
        filterType: 'bandpass',
        freqStart: 740,
        q: 1.1,
        gainPeak: 0.045,
      });
    }
  }

  playBlockBreak(blockOrMat?: BlockId | BlockSoundMaterial) {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const mat = this.resolveBlockMaterial(blockOrMat);
    const pitchJ = 0.94 + Math.random() * 0.12;

    if (mat === 'glass') {
      // Sparkling multi-shard glass/ice shatter
      const shardFreqs = [2150, 2980, 1720, 3550];
      shardFreqs.forEach((f, idx) => {
        this.spawnTone(ctx, this.sfxGain!, {
          startTime: now + idx * 0.022,
          duration: 0.095,
          type: 'sine',
          freqStart: f * pitchJ,
          freqEnd: f * 0.68,
          gainPeak: 0.045,
        });
      });
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.19,
        filterType: 'highpass',
        freqStart: 2600,
        freqEnd: 1300,
        gainPeak: 0.09,
      });
    } else if (mat === 'stone') {
      // Heavy rock fracture + falling pebbles
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.16,
        type: 'triangle',
        freqStart: 148 * pitchJ,
        freqEnd: 46,
        gainPeak: 0.125,
      });
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now + 0.015,
        duration: 0.09,
        type: 'square',
        freqStart: 420 * pitchJ,
        freqEnd: 165,
        gainPeak: 0.04,
        filterHz: 1100,
      });
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.17,
        pink: true,
        filterType: 'bandpass',
        freqStart: 1350,
        freqEnd: 380,
        q: 1.0,
        gainPeak: 0.1,
      });
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now + 0.08,
        duration: 0.09,
        filterType: 'bandpass',
        freqStart: 1900,
        q: 2.0,
        gainPeak: 0.04,
      });
    } else if (mat === 'metal') {
      // Metallic ring + anvil clank
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.24,
        type: 'triangle',
        freqStart: 640 * pitchJ,
        freqEnd: 320,
        gainPeak: 0.09,
      });
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.2,
        type: 'sine',
        freqStart: 1180 * pitchJ,
        freqEnd: 880,
        gainPeak: 0.055,
      });
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.11,
        filterType: 'highpass',
        freqStart: 1800,
        gainPeak: 0.065,
      });
    } else if (mat === 'wood') {
      // Hollow resonant wood crack & splinter
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.13,
        type: 'triangle',
        freqStart: 270 * pitchJ,
        freqEnd: 92,
        gainPeak: 0.115,
      });
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now + 0.02,
        duration: 0.075,
        type: 'sawtooth',
        freqStart: 480 * pitchJ,
        freqEnd: 190,
        gainPeak: 0.042,
        filterHz: 1100,
      });
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.12,
        pink: true,
        filterType: 'bandpass',
        freqStart: 1100,
        freqEnd: 460,
        q: 1.4,
        gainPeak: 0.075,
      });
    } else if (mat === 'foliage') {
      // Crisp leaf rustle + dry twig snap
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.18,
        pink: true,
        filterType: 'bandpass',
        freqStart: 2500 * pitchJ,
        freqEnd: 780,
        q: 0.9,
        gainPeak: 0.085,
      });
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now + 0.015,
        duration: 0.05,
        type: 'triangle',
        freqStart: 580 * pitchJ,
        freqEnd: 240,
        gainPeak: 0.04,
      });
    } else if (mat === 'sand') {
      // Crunchy sand / gravel / snow scatter
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.17,
        filterType: 'bandpass',
        freqStart: 1750 * pitchJ,
        freqEnd: 620,
        q: 1.15,
        gainPeak: 0.09,
      });
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.09,
        type: 'sine',
        freqStart: 155 * pitchJ,
        freqEnd: 62,
        gainPeak: 0.065,
      });
    } else {
      // Earthy dirt / turf / mud clod break
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.12,
        type: 'triangle',
        freqStart: 195 * pitchJ,
        freqEnd: 56,
        gainPeak: 0.105,
      });
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.14,
        pink: true,
        filterType: 'bandpass',
        freqStart: 960,
        freqEnd: 340,
        q: 0.95,
        gainPeak: 0.09,
      });
    }
  }

  playBlockPlace() {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.085,
      type: 'triangle',
      freqStart: 165,
      freqEnd: 86,
      gainPeak: 0.095,
    });
    this.spawnNoiseBurst(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.05,
      pink: true,
      filterType: 'lowpass',
      freqStart: 950,
      gainPeak: 0.045,
    });
  }

  playHurt() {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    if (!this.canTrigger('player_hurt', 90)) return;
    const now = ctx.currentTime;
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.22,
      type: 'sawtooth',
      freqStart: 195,
      freqEnd: 52,
      gainPeak: 0.14,
      filterHz: 750,
    });
    this.spawnNoiseBurst(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.12,
      filterType: 'bandpass',
      freqStart: 900,
      freqEnd: 350,
      gainPeak: 0.08,
    });
  }

  playEat(poison = false) {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const freqs = poison ? [310, 220, 145] : [250, 320, 410];
    freqs.forEach((f, idx) => {
      const t = now + idx * 0.065;
      this.spawnNoiseBurst(ctx, this.sfxGain!, {
        startTime: t,
        duration: 0.05,
        pink: true,
        filterType: 'bandpass',
        freqStart: 1350,
        q: 1.5,
        gainPeak: 0.05,
      });
      this.spawnTone(ctx, this.sfxGain!, {
        startTime: t,
        duration: 0.08,
        type: poison ? 'sawtooth' : 'triangle',
        freqStart: f,
        freqEnd: poison ? f * 0.72 : f * 1.12,
        gainPeak: 0.065,
        filterHz: poison ? 900 : 1800,
      });
    });
  }

  // ==================== CRAFTING, SMITHING & UI SFX ====================

  playCraftStart() {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.08,
      type: 'triangle',
      freqStart: 380,
      freqEnd: 570,
      gainPeak: 0.08,
    });
    this.spawnNoiseBurst(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.045,
      pink: true,
      filterType: 'bandpass',
      freqStart: 1500,
      gainPeak: 0.035,
    });
  }

  playCraftTick() {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const pitch = 520 + Math.random() * 140;
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.045,
      type: 'triangle',
      freqStart: pitch,
      freqEnd: pitch * 0.65,
      gainPeak: 0.04,
    });
    this.spawnNoiseBurst(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.035,
      filterType: 'bandpass',
      freqStart: 2100,
      q: 1.8,
      gainPeak: 0.025,
    });
  }

  playCraftComplete() {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const t = now + i * 0.058;
      this.spawnTone(ctx, this.sfxGain!, {
        startTime: t,
        duration: i === 3 ? 0.28 : 0.2,
        type: i === 3 ? 'triangle' : 'sine',
        freqStart: freq,
        gainPeak: i === 3 ? 0.075 : 0.085,
        attack: 0.008,
      });
    });
  }

  playCraftCancel() {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.11,
      type: 'triangle',
      freqStart: 420,
      freqEnd: 240,
      gainPeak: 0.07,
    });
  }

  playSmithingHammer() {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    // Anvil strike metallic ring
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.36,
      type: 'sine',
      freqStart: 1080,
      freqEnd: 1065,
      gainPeak: 0.095,
      attack: 0.002,
    });
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.28,
      type: 'triangle',
      freqStart: 1640,
      freqEnd: 1615,
      gainPeak: 0.055,
      attack: 0.002,
    });
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.09,
      type: 'triangle',
      freqStart: 220,
      freqEnd: 80,
      gainPeak: 0.09,
    });
  }

  // ==================== COMBAT & BOW SFX ====================

  playAttackSwing() {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    this.spawnNoiseBurst(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.11,
      pink: true,
      filterType: 'bandpass',
      freqStart: 950,
      freqEnd: 340,
      q: 1.2,
      gainPeak: 0.075,
    });
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.08,
      type: 'sine',
      freqStart: 210,
      freqEnd: 75,
      gainPeak: 0.038,
    });
  }

  playMeleeHit(isCrit: boolean) {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    if (!isCrit) {
      // Clean muffled flesh/armor thud + subtle snap
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.095,
        type: 'triangle',
        freqStart: 145,
        freqEnd: 46,
        gainPeak: 0.1,
        filterHz: 340,
      });
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.055,
        pink: true,
        filterType: 'lowpass',
        freqStart: 780,
        gainPeak: 0.055,
      });
      return;
    }

    // Critical hit: heavy slash + bright harmonic crit shimmer
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.15,
      type: 'sawtooth',
      freqStart: 320,
      freqEnd: 82,
      gainPeak: 0.115,
      filterHz: 1400,
    });
    this.spawnNoiseBurst(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.09,
      filterType: 'bandpass',
      freqStart: 1700,
      freqEnd: 650,
      gainPeak: 0.07,
    });
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.17,
      type: 'sine',
      freqStart: 920,
      freqEnd: 1440,
      gainPeak: 0.095,
    });
  }

  playBowDraw() {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    if (!this.canTrigger('bow_draw', 250)) return;
    const now = ctx.currentTime;
    this.spawnNoiseBurst(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.16,
      pink: true,
      filterType: 'bandpass',
      freqStart: 420,
      freqEnd: 780,
      q: 3.0,
      gainPeak: 0.04,
      attack: 0.03,
    });
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.15,
      type: 'triangle',
      freqStart: 145,
      freqEnd: 215,
      gainPeak: 0.025,
      attack: 0.04,
    });
  }

  playBowShoot() {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    // Bowstring twang
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.12,
      type: 'triangle',
      freqStart: 360,
      freqEnd: 112,
      gainPeak: 0.085,
    });
    // Arrow air whip
    this.spawnNoiseBurst(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.085,
      filterType: 'bandpass',
      freqStart: 2200,
      freqEnd: 750,
      q: 1.4,
      gainPeak: 0.065,
    });
  }

  playArrowHit(isMob: boolean, isCrit = false) {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    if (!this.canTrigger('arrow_hit', 45)) return;
    const now = ctx.currentTime;
    if (isMob) {
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.08,
        type: 'triangle',
        freqStart: isCrit ? 480 : 280,
        freqEnd: 95,
        gainPeak: 0.085,
      });
      if (isCrit) {
        this.spawnTone(ctx, this.sfxGain, {
          startTime: now,
          duration: 0.14,
          type: 'sine',
          freqStart: 980,
          freqEnd: 1480,
          gainPeak: 0.07,
        });
      }
    } else {
      // Thunk into wood/stone block
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.065,
        type: 'triangle',
        freqStart: 195,
        freqEnd: 82,
        gainPeak: 0.06,
      });
    }
  }

  // ==================== MOB VOCALIZATIONS & BOSS ATTACKS ====================

  private playMobVoice(
    type: MobType,
    event: 'alert' | 'hurt' | 'death' | 'attack' | 'ambient',
    gainScale = 1,
  ) {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    const throttleKey = `mob_${type}_${event}`;
    const cd = event === 'ambient' ? 600 : event === 'hurt' ? 80 : 120;
    if (!this.canTrigger(throttleKey, cd)) return;

    const now = ctx.currentTime;
    const g = Math.max(0.15, Math.min(1.2, gainScale));
    const isDeath = event === 'death';
    const isHurt = event === 'hurt';
    const isAmb = event === 'ambient';
    const isAtk = event === 'attack';

    if (type === 'bear' || type === 'brown_bear') {
      const grizzly = type === 'brown_bear';
      const f0 = isHurt ? (grizzly ? 112 : 125) : isDeath ? (grizzly ? 94 : 110) : isAmb ? (grizzly ? 62 : 74) : grizzly ? 86 : 96;
      const f1 = isDeath ? (grizzly ? 28 : 34) : isHurt ? 58 : 44;
      const dur = isDeath ? 0.62 : isAmb ? 0.48 : 0.36;
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: dur,
        type: 'sawtooth',
        freqStart: f0,
        freqEnd: f1,
        gainPeak: (isAmb ? 0.065 : 0.12) * g,
        filterHz: grizzly ? 360 : 420,
      });
      if (grizzly && !isAmb) {
        this.spawnTone(ctx, this.sfxGain, {
          startTime: now + 0.03,
          duration: dur * 0.78,
          type: 'triangle',
          freqStart: f0 * 0.72,
          freqEnd: f1 * 0.85,
          gainPeak: 0.075 * g,
        });
      }
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now,
        duration: dur * 0.85,
        pink: true,
        filterType: 'bandpass',
        freqStart: grizzly ? 240 : 280,
        freqEnd: 130,
        q: 1.5,
        gainPeak: (isAmb ? 0.045 : 0.09) * g,
      });
    } else if (type === 'amur_tiger') {
      // Fierce feline growl & snarl
      const f0 = isDeath ? 168 : isHurt ? 240 : isAtk ? 195 : 108;
      const f1 = isDeath ? 38 : isHurt ? 115 : 54;
      const dur = isDeath ? 0.68 : isAmb ? 0.42 : 0.32;
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: dur,
        type: 'sawtooth',
        freqStart: f0,
        freqEnd: f1,
        gainPeak: (isAmb ? 0.06 : 0.12) * g,
        filterHz: isAtk || isHurt ? 980 : 540,
      });
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now + 0.02,
        duration: dur * 0.8,
        pink: true,
        filterType: 'bandpass',
        freqStart: isAtk ? 1450 : 620,
        freqEnd: 280,
        q: 1.2,
        gainPeak: (isAmb ? 0.04 : 0.085) * g,
      });
    } else if (type === 'orc') {
      const f0 = isHurt ? 140 : isDeath ? 105 : isAtk ? 95 : 82;
      const f1 = isDeath ? 32 : 44;
      const dur = isDeath ? 0.48 : 0.32;
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: dur,
        type: 'sawtooth',
        freqStart: f0,
        freqEnd: f1,
        gainPeak: (isAmb ? 0.055 : 0.11) * g,
        filterHz: 480,
      });
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now + 0.02,
        duration: dur * 0.7,
        type: 'triangle',
        freqStart: f0 * 1.45,
        freqEnd: f1 * 1.2,
        gainPeak: 0.05 * g,
      });
    } else if (type === 'lich') {
      const dur = isDeath ? 0.95 : 0.52;
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: dur,
        type: 'sawtooth',
        freqStart: isHurt ? 215 : 158,
        freqEnd: isDeath ? 26 : 42,
        gainPeak: 0.13 * g,
        filterHz: 720,
      });
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: dur * 0.92,
        type: 'sine',
        freqStart: isDeath ? 480 : 330,
        freqEnd: isDeath ? 88 : 195,
        gainPeak: 0.08 * g,
      });
    } else if (
      type === 'skeleton_guard' ||
      type === 'skeleton_archer' ||
      type === 'skeleton_prospector' ||
      type === 'lich_hand'
    ) {
      // Dry rattling bone clicks (+ pickaxe metal clink for skeleton_prospector)
      const clicks = isDeath ? 4 : 2;
      for (let i = 0; i < clicks; i++) {
        const t = now + i * (isDeath ? 0.055 : 0.045);
        const pitch =
          (type === 'lich_hand' ? 340 : type === 'skeleton_prospector' ? 620 : 540) +
          Math.random() * 220 -
          i * 45;
        this.spawnTone(ctx, this.sfxGain, {
          startTime: t,
          duration: 0.045,
          type: 'triangle',
          freqStart: pitch,
          freqEnd: pitch * 0.45,
          gainPeak: (isAmb ? 0.032 : 0.062) * g,
        });
        this.spawnNoiseBurst(ctx, this.sfxGain, {
          startTime: t,
          duration: 0.035,
          filterType: 'bandpass',
          freqStart: type === 'skeleton_prospector' ? 2350 : 1850,
          q: 2.6,
          gainPeak: (isAmb ? 0.025 : 0.05) * g,
        });
      }
    } else if (type === 'wolf' || type === 'coyote') {
      const isCoyote = type === 'coyote';
      if (isAmb) {
        // Wolf deep howl vs coyote desert yip-howl
        this.spawnTone(ctx, this.sfxGain, {
          startTime: now,
          duration: isCoyote ? 0.42 : 0.65,
          type: 'triangle',
          freqStart: isCoyote ? 420 : 270,
          freqEnd: isCoyote ? 680 : 460,
          gainPeak: 0.055 * g,
          attack: 0.08,
          filterHz: 1150,
        });
        this.spawnTone(ctx, this.sfxGain, {
          startTime: now + (isCoyote ? 0.24 : 0.35),
          duration: isCoyote ? 0.34 : 0.48,
          type: 'sine',
          freqStart: isCoyote ? 680 : 460,
          freqEnd: isCoyote ? 380 : 290,
          gainPeak: 0.045 * g,
          attack: 0.04,
        });
      } else {
        this.spawnTone(ctx, this.sfxGain, {
          startTime: now,
          duration: isDeath ? 0.34 : 0.2,
          type: 'sawtooth',
          freqStart: isHurt || isDeath ? (isCoyote ? 520 : 420) : isCoyote ? 340 : 275,
          freqEnd: isDeath ? 125 : 145,
          gainPeak: 0.08 * g,
          filterHz: 1050,
        });
      }
    } else if (type === 'fox') {
      // Crisp playful fox yip / sharp hurt yelp / fading whimper
      if (isAmb || event === 'alert') {
        for (let i = 0; i < 2; i++) {
          this.spawnTone(ctx, this.sfxGain, {
            startTime: now + i * 0.095,
            duration: 0.075,
            type: 'triangle',
            freqStart: 620 + i * 110,
            freqEnd: 880 - i * 80,
            gainPeak: (isAmb ? 0.038 : 0.065) * g,
            filterHz: 1900,
          });
        }
      } else {
        this.spawnTone(ctx, this.sfxGain, {
          startTime: now,
          duration: isDeath ? 0.28 : 0.14,
          type: 'sawtooth',
          freqStart: isDeath ? 690 : 780,
          freqEnd: isDeath ? 240 : 380,
          gainPeak: 0.065 * g,
          filterHz: 1800,
        });
      }
    } else if (type === 'camel') {
      // Resonant deep camel groan / outraged bellow
      const f0 = isHurt || isDeath ? 158 : isAmb ? 92 : 124;
      const f1 = isDeath ? 52 : isHurt ? 105 : 74;
      const dur = isDeath ? 0.56 : isAmb ? 0.44 : 0.32;
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: dur,
        type: 'sawtooth',
        freqStart: f0,
        freqEnd: f1,
        gainPeak: (isAmb ? 0.048 : 0.092) * g,
        filterHz: 490,
      });
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now + 0.03,
        duration: dur * 0.65,
        pink: true,
        filterType: 'bandpass',
        freqStart: 420,
        q: 1.8,
        gainPeak: (isAmb ? 0.025 : 0.045) * g,
      });
    } else if (type === 'jerboa') {
      // Rapid tiny desert rodent chirp
      const count = isDeath ? 1 : 2;
      for (let i = 0; i < count; i++) {
        this.spawnTone(ctx, this.sfxGain, {
          startTime: now + i * 0.05,
          duration: isDeath ? 0.14 : 0.042,
          type: 'sine',
          freqStart: isDeath ? 1220 : 1480 + i * 190,
          freqEnd: isDeath ? 640 : 1850,
          gainPeak: (isAmb ? 0.026 : 0.05) * g,
        });
      }
    } else if (type === 'boar' || type === 'irradiated_boar') {
      const irr = type === 'irradiated_boar';
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: isHurt || isDeath ? 0.24 : 0.15,
        type: 'sawtooth',
        freqStart: isHurt || isDeath ? (irr ? 330 : 290) : irr ? 148 : 128,
        freqEnd: isDeath ? 75 : isHurt ? 185 : 78,
        gainPeak: (isAmb ? 0.042 : 0.072) * g,
        filterHz: irr ? 740 : 620,
      });
    } else if (type === 'tokar') {
      // Sharp avian-canid screech / toxic hiss
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: isDeath ? 0.42 : isAtk ? 0.22 : 0.28,
        type: 'sawtooth',
        freqStart: isAtk ? 460 : isHurt ? 520 : 340,
        freqEnd: isDeath ? 110 : isAtk ? 220 : 410,
        gainPeak: (isAmb ? 0.048 : 0.095) * g,
        filterHz: 1650,
      });
      if (isAtk) {
        this.spawnNoiseBurst(ctx, this.sfxGain, {
          startTime: now,
          duration: 0.18,
          filterType: 'highpass',
          freqStart: 2000,
          gainPeak: 0.06 * g,
        });
      }
    } else if (type === 'red_venomtooth') {
      // Quick reptilian hiss & snap
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now,
        duration: isDeath ? 0.24 : 0.12,
        filterType: 'bandpass',
        freqStart: 2400,
        freqEnd: 900,
        gainPeak: (isAmb ? 0.032 : 0.07) * g,
      });
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.11,
        type: 'sawtooth',
        freqStart: 420,
        freqEnd: 180,
        gainPeak: 0.06 * g,
        filterHz: 1100,
      });
    } else if (type === 'scarab') {
      // Soft iridescent wing buzz / chitter
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: isDeath ? 0.16 : 0.1,
        type: 'triangle',
        freqStart: 640,
        freqEnd: isDeath ? 290 : 780,
        gainPeak: (isAmb ? 0.02 : 0.04) * g,
      });
    } else if (type === 'goblin_mother') {
      // Booming goblin matron cackle / shriek
      const syllables = isDeath ? 2 : 3;
      for (let i = 0; i < syllables; i++) {
        const t = now + i * 0.09;
        this.spawnTone(ctx, this.sfxGain, {
          startTime: t,
          duration: isDeath ? 0.28 : 0.11,
          type: 'sawtooth',
          freqStart: (isHurt ? 340 : 250) + i * 45,
          freqEnd: isDeath ? 110 : 390,
          gainPeak: (isAmb ? 0.06 : 0.11) * g,
          filterHz: 1150,
        });
      }
    } else if (
      type === 'goblin_peasant' ||
      type === 'goblin_hunter' ||
      type === 'goblin_elder' ||
      type === 'prospector_goblin' ||
      type === 'goblin_guard' ||
      type === 'goblin_mud' ||
      type === 'goblin_helper'
    ) {
      // Mischievous goblin cackle / gruff guard / mud gurgle
      const base =
        type === 'goblin_guard'
          ? 270
          : type === 'goblin_mud'
          ? 305
          : type === 'goblin_elder'
          ? 330
          : type === 'prospector_goblin'
          ? 410
          : type === 'goblin_helper'
          ? 540
          : 480;
      const syllables = isAmb ? 2 : isDeath ? 1 : 2;
      for (let i = 0; i < syllables; i++) {
        const t = now + i * 0.075;
        this.spawnTone(ctx, this.sfxGain, {
          startTime: t,
          duration: isDeath ? 0.22 : 0.08,
          type: type === 'goblin_guard' ? 'sawtooth' : 'triangle',
          freqStart: base + i * 75,
          freqEnd: isDeath ? base * 0.45 : base * 1.18,
          gainPeak: (isAmb ? 0.036 : 0.065) * g,
          filterHz: type === 'goblin_mud' ? 880 : 1500,
        });
      }
      if (type === 'goblin_mud') {
        this.spawnNoiseBurst(ctx, this.sfxGain, {
          startTime: now,
          duration: 0.11,
          pink: true,
          filterType: 'bandpass',
          freqStart: 620,
          q: 2.2,
          gainPeak: 0.04 * g,
        });
      }
    } else if (type === 'cave_spider' || type === 'black_scorpion' || type === 'solifuge') {
      // Chitinous mandibles / pincers + arachnid hiss
      const clicks = isDeath ? 3 : 2;
      for (let i = 0; i < clicks; i++) {
        this.spawnTone(ctx, this.sfxGain, {
          startTime: now + i * 0.042,
          duration: 0.028,
          type: 'square',
          freqStart: (type === 'cave_spider' ? 1150 : 940) + i * 160,
          freqEnd: 460,
          gainPeak: (isAmb ? 0.024 : 0.052) * g,
          filterHz: 2100,
        });
      }
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now,
        duration: isDeath ? 0.2 : 0.1,
        filterType: 'highpass',
        freqStart: 2200,
        gainPeak: (isAmb ? 0.02 : 0.048) * g,
      });
    } else if (type === 'bat') {
      // Rapid high bat chirps + wing flutter
      const chirps = isHurt || isDeath ? 1 : 2;
      for (let i = 0; i < chirps; i++) {
        this.spawnTone(ctx, this.sfxGain, {
          startTime: now + i * 0.055,
          duration: 0.05,
          type: 'sine',
          freqStart: isDeath ? 1200 : 1650 + Math.random() * 400,
          freqEnd: isDeath ? 520 : 1120,
          gainPeak: (isAmb ? 0.028 : 0.052) * g,
        });
      }
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.09,
        pink: true,
        filterType: 'bandpass',
        freqStart: 520,
        q: 1.5,
        gainPeak: 0.032 * g,
      });
    } else if (type === 'king_crab') {
      const f0 = isDeath ? 135 : isHurt ? 175 : isAtk ? 150 : 108;
      const f1 = isDeath ? 38 : 64;
      const dur = isDeath ? 0.72 : 0.36;
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: dur,
        type: 'sawtooth',
        freqStart: f0,
        freqEnd: f1,
        gainPeak: (isAmb ? 0.065 : 0.125) * g,
        filterHz: 520,
      });
      for (let i = 0; i < (isDeath ? 3 : 2); i++) {
        this.spawnTone(ctx, this.sfxGain, {
          startTime: now + i * 0.06,
          duration: 0.04,
          type: 'square',
          freqStart: 640 + i * 120,
          freqEnd: 310,
          gainPeak: (isAmb ? 0.025 : 0.05) * g,
          filterHz: 1400,
        });
      }
    } else if (type === 'crab') {
      for (let i = 0; i < 2; i++) {
        this.spawnTone(ctx, this.sfxGain, {
          startTime: now + i * 0.05,
          duration: 0.03,
          type: 'square',
          freqStart: 920 + i * 180,
          freqEnd: 540,
          gainPeak: (isAmb ? 0.022 : 0.044) * g,
          filterHz: 1800,
        });
      }
    } else if (type === 'anglerfish') {
      // Deep-sea sub-bass lure pulse + jaw snap
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: isDeath ? 0.35 : 0.18,
        type: 'sawtooth',
        freqStart: isAtk ? 145 : 88,
        freqEnd: isDeath ? 32 : 48,
        gainPeak: (isAmb ? 0.045 : 0.085) * g,
        filterHz: 420,
      });
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.11,
        pink: true,
        filterType: 'bandpass',
        freqStart: 620,
        freqEnd: 290,
        gainPeak: 0.05 * g,
      });
    } else if (type === 'squid') {
      // Pressurized underwater bubble-jet squirt
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now,
        duration: isDeath ? 0.22 : 0.12,
        pink: true,
        filterType: 'bandpass',
        freqStart: 980,
        freqEnd: 380,
        q: 1.6,
        gainPeak: (isAmb ? 0.035 : 0.065) * g,
      });
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.1,
        type: 'sine',
        freqStart: 420,
        freqEnd: 185,
        gainPeak: 0.035 * g,
      });
    } else if (type === 'giant_octopus') {
      const f0 = isDeath ? 120 : isHurt ? 165 : isAtk ? 140 : 95;
      const f1 = isDeath ? 28 : 48;
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: isDeath ? 0.85 : 0.38,
        type: 'sawtooth',
        freqStart: f0,
        freqEnd: f1,
        gainPeak: (isAmb ? 0.06 : 0.13) * g,
        filterHz: 520,
      });
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.28,
        pink: true,
        filterType: 'bandpass',
        freqStart: 680,
        freqEnd: 210,
        gainPeak: (isAmb ? 0.04 : 0.09) * g,
      });
    } else if (type === 'baby_octopus' || type === 'knight_octopus') {
      const knight = type === 'knight_octopus';
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.12,
        pink: true,
        filterType: 'bandpass',
        freqStart: knight ? 1150 : 950,
        freqEnd: 420,
        gainPeak: (isAmb ? 0.03 : 0.06) * g,
      });
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.1,
        type: knight ? 'triangle' : 'sine',
        freqStart: knight ? 540 : 480,
        freqEnd: knight ? 260 : 210,
        gainPeak: 0.045 * g,
      });
    } else if (type === 'shark') {
      // Aggressive underwater lunge + jaw snap
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now,
        duration: isDeath ? 0.3 : 0.14,
        pink: true,
        filterType: 'bandpass',
        freqStart: 520,
        freqEnd: 170,
        gainPeak: (isAmb ? 0.045 : 0.095) * g,
      });
      if (isAtk) {
        this.spawnTone(ctx, this.sfxGain, {
          startTime: now,
          duration: 0.08,
          type: 'square',
          freqStart: 220,
          freqEnd: 65,
          gainPeak: 0.075 * g,
          filterHz: 750,
        });
      }
    } else if (type === 'giant_clam') {
      // Water jet burst or heavy shell slam
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now,
        duration: isHurt ? 0.08 : 0.16,
        pink: true,
        filterType: 'bandpass',
        freqStart: isHurt ? 880 : 620,
        freqEnd: isHurt ? 320 : 220,
        gainPeak: 0.055 * g,
      });
      if (isHurt) {
        this.spawnTone(ctx, this.sfxGain, {
          startTime: now,
          duration: 0.06,
          type: 'triangle',
          freqStart: 320,
          freqEnd: 110,
          gainPeak: 0.08 * g,
        });
      }
    } else if (type === 'fish') {
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.09,
        pink: true,
        filterType: 'bandpass',
        freqStart: 750,
        freqEnd: 420,
        gainPeak: 0.04 * g,
      });
    } else {
      // rabbit / infected_rabbit
      const inf = type === 'infected_rabbit';
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: isDeath ? 0.18 : 0.085,
        type: inf ? 'sawtooth' : 'sine',
        freqStart: inf ? 580 : 760,
        freqEnd: inf ? 290 : isDeath ? 420 : 980,
        gainPeak: (isAmb ? 0.025 : 0.048) * g,
        filterHz: 1800,
      });
    }
  }

  playMobAlert(type: MobType) {
    this.playMobVoice(type, 'alert', 1);
  }

  playMobHurt(type: MobType) {
    this.playMobVoice(type, 'hurt', 0.95);
  }

  playMobDeath(type: MobType) {
    this.playMobVoice(type, 'death', 1.1);
  }

  playMobAttack(type: MobType) {
    this.playMobVoice(type, 'attack', 0.9);
  }

  playMobAmbient(type: MobType, proximity01 = 0.7) {
    this.playMobVoice(type, 'ambient', proximity01);
  }

  playBossDeath(bossType: BossMusicType) {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    if (!this.canTrigger(`boss_death_${bossType}`, 600)) return;
    const now = ctx.currentTime;

    if (bossType === 'lich') {
      // Descending spectral wail -> arcane chord shatter -> deep void implosion
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: 1.45,
        type: 'sawtooth',
        freqStart: 392,
        freqEnd: 34,
        gainPeak: 0.145,
        filterHz: 1200,
      });
      [587.33, 493.88, 349.23, 220].forEach((f, idx) => {
        this.spawnTone(ctx, this.sfxGain!, {
          startTime: now + idx * 0.14,
          duration: 0.45,
          type: 'sine',
          freqStart: f,
          freqEnd: f * 0.52,
          gainPeak: 0.075,
        });
      });
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now + 0.92,
        duration: 0.65,
        type: 'triangle',
        freqStart: 135,
        freqEnd: 24,
        gainPeak: 0.18,
      });
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now + 0.9,
        duration: 0.55,
        pink: true,
        filterType: 'lowpass',
        freqStart: 1400,
        freqEnd: 180,
        gainPeak: 0.12,
      });
    } else if (bossType === 'king_crab') {
      // Titanic crustacean roar -> cracking shell fractures -> abyssal water slam
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.95,
        type: 'sawtooth',
        freqStart: 165,
        freqEnd: 36,
        gainPeak: 0.15,
        filterHz: 620,
      });
      for (let i = 0; i < 4; i++) {
        this.spawnTone(ctx, this.sfxGain, {
          startTime: now + 0.18 + i * 0.13,
          duration: 0.08,
          type: 'square',
          freqStart: 780 - i * 110,
          freqEnd: 240,
          gainPeak: 0.065,
          filterHz: 1500,
        });
      }
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now + 0.85,
        duration: 0.55,
        type: 'triangle',
        freqStart: 118,
        freqEnd: 28,
        gainPeak: 0.18,
      });
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now + 0.85,
        duration: 0.6,
        pink: true,
        filterType: 'bandpass',
        freqStart: 1100,
        freqEnd: 220,
        gainPeak: 0.13,
      });
    } else if (bossType === 'giant_octopus') {
      // Abyssal leviathan roar -> echoing tentacle collapse -> deep oceanic surge
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: 1.3,
        type: 'sawtooth',
        freqStart: 195,
        freqEnd: 28,
        gainPeak: 0.16,
        filterHz: 750,
      });
      [329.63, 293.66, 246.94, 164.81].forEach((f, idx) => {
        this.spawnTone(ctx, this.sfxGain!, {
          startTime: now + idx * 0.14,
          duration: 0.42,
          type: 'triangle',
          freqStart: f,
          freqEnd: f * 0.5,
          gainPeak: 0.08,
        });
      });
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now + 0.75,
        duration: 0.65,
        pink: true,
        filterType: 'lowpass',
        freqStart: 1200,
        freqEnd: 150,
        gainPeak: 0.15,
      });
    } else {
      // Goblin Mother: frantic cackle -> fuse hiss -> booming throne blast
      [420, 520, 360].forEach((f, idx) => {
        this.spawnTone(ctx, this.sfxGain!, {
          startTime: now + idx * 0.11,
          duration: 0.16,
          type: 'sawtooth',
          freqStart: f,
          freqEnd: f * 0.72,
          gainPeak: 0.1,
          filterHz: 1200,
        });
      });
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now + 0.35,
        duration: 0.55,
        filterType: 'highpass',
        freqStart: 2200,
        gainPeak: 0.055,
      });
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now + 0.95,
        duration: 0.65,
        type: 'triangle',
        freqStart: 145,
        freqEnd: 26,
        gainPeak: 0.19,
      });
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now + 0.95,
        duration: 0.62,
        pink: true,
        filterType: 'lowpass',
        freqStart: 1250,
        freqEnd: 160,
        gainPeak: 0.14,
      });
    }
  }

  playBossAttack(
    kind: 'telegraph' | 'beam' | 'summon' | 'slam',
    bossType?: BossMusicType,
  ) {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    if (kind === 'telegraph') {
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.55,
        type: 'sine',
        freqStart: 280,
        freqEnd: 920,
        gainPeak: 0.09,
        attack: 0.08,
      });
    } else if (kind === 'beam') {
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.32,
        type: 'sawtooth',
        freqStart: 620,
        freqEnd: 95,
        gainPeak: 0.16,
        filterHz: 2200,
      });
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.28,
        filterType: 'bandpass',
        freqStart: 2400,
        freqEnd: 480,
        gainPeak: 0.11,
      });
    } else if (kind === 'summon') {
      const notes =
        bossType === 'goblin_mother'
          ? [293.66, 349.23, 440]
          : [220, 277.18, 329.63];
      notes.forEach((f, i) => {
        this.spawnTone(ctx, this.sfxGain!, {
          startTime: now + i * 0.06,
          duration: 0.45,
          type: bossType === 'goblin_mother' ? 'sawtooth' : 'triangle',
          freqStart: f,
          freqEnd: f * 0.96,
          gainPeak: 0.085,
          filterHz: 1100,
        });
      });
    } else {
      // slam
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.26,
        type: 'triangle',
        freqStart: bossType === 'king_crab' ? 110 : 125,
        freqEnd: 32,
        gainPeak: 0.16,
      });
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.2,
        pink: true,
        filterType: 'lowpass',
        freqStart: 640,
        gainPeak: 0.1,
      });
    }
  }

  // ==================== EXTRA WORLD, UI & REWARD SFX ====================

  playDoorToggle(isOpen: boolean) {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.13,
      type: 'triangle',
      freqStart: isOpen ? 165 : 220,
      freqEnd: isOpen ? 235 : 130,
      gainPeak: 0.085,
    });
    this.spawnNoiseBurst(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.12,
      pink: true,
      filterType: 'bandpass',
      freqStart: 540,
      freqEnd: 320,
      q: 2.2,
      gainPeak: 0.055,
    });
  }

  playChestOpen(isOpen = true) {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    // Wooden lid creak + latch click
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.16,
      type: 'sawtooth',
      freqStart: isOpen ? 190 : 280,
      freqEnd: isOpen ? 310 : 145,
      gainPeak: 0.045,
      filterHz: 750,
    });
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now + 0.03,
      duration: 0.06,
      type: 'triangle',
      freqStart: 620,
      freqEnd: 320,
      gainPeak: 0.05,
    });
  }

  playContainerOpen(kind: 'workbench' | 'furnace' | 'smithing' | 'trader' | 'altar' | 'totem' | 'inventory') {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    if (kind === 'smithing') {
      this.playSmithingHammer();
    } else if (kind === 'furnace') {
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.16,
        pink: true,
        filterType: 'bandpass',
        freqStart: 880,
        freqEnd: 340,
        gainPeak: 0.07,
      });
    } else if (kind === 'trader') {
      this.playCoinTrade();
    } else if (kind === 'altar' || kind === 'totem') {
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.25,
        type: 'sine',
        freqStart: kind === 'altar' ? 280 : 392,
        freqEnd: kind === 'altar' ? 210 : 523.25,
        gainPeak: 0.07,
        attack: 0.03,
      });
    } else if (kind === 'inventory') {
      // Soft leather pouch zip/rustle
      this.spawnNoiseBurst(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.07,
        pink: true,
        filterType: 'bandpass',
        freqStart: 1200,
        freqEnd: 1650,
        gainPeak: 0.035,
      });
    } else {
      // workbench
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.075,
        type: 'triangle',
        freqStart: 320,
        freqEnd: 210,
        gainPeak: 0.06,
      });
    }
  }

  playEquipArmor() {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    this.spawnNoiseBurst(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.08,
      pink: true,
      filterType: 'bandpass',
      freqStart: 1100,
      gainPeak: 0.05,
    });
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now + 0.02,
      duration: 0.1,
      type: 'triangle',
      freqStart: 520,
      freqEnd: 740,
      gainPeak: 0.065,
    });
  }

  playItemDrop() {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    this.spawnNoiseBurst(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.075,
      pink: true,
      filterType: 'bandpass',
      freqStart: 1400,
      freqEnd: 650,
      gainPeak: 0.045,
    });
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.07,
      type: 'sine',
      freqStart: 420,
      freqEnd: 260,
      gainPeak: 0.04,
    });
  }

  playTotemAction(kind: 'bind' | 'refuel' | 'break') {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    if (kind === 'bind') {
      [392, 493.88, 587.33, 783.99].forEach((f, i) => {
        this.spawnTone(ctx, this.sfxGain!, {
          startTime: now + i * 0.065,
          duration: 0.34,
          type: 'sine',
          freqStart: f,
          gainPeak: 0.075,
        });
      });
    } else if (kind === 'refuel') {
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.24,
        type: 'triangle',
        freqStart: 440,
        freqEnd: 880,
        gainPeak: 0.085,
      });
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now + 0.08,
        duration: 0.26,
        type: 'sine',
        freqStart: 660,
        freqEnd: 990,
        gainPeak: 0.065,
      });
    } else {
      // break
      this.playBlockBreak();
      this.spawnTone(ctx, this.sfxGain, {
        startTime: now,
        duration: 0.42,
        type: 'sawtooth',
        freqStart: 380,
        freqEnd: 95,
        gainPeak: 0.085,
        filterHz: 950,
      });
    }
  }

  playC4Beep(urgent = false) {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now,
      duration: urgent ? 0.06 : 0.085,
      type: 'sine',
      freqStart: urgent ? 1950 : 1480,
      freqEnd: urgent ? 1850 : 1420,
      gainPeak: urgent ? 0.095 : 0.07,
    });
  }

  playC4Armed(armed = true) {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const freqs = armed ? [980, 1480] : [1320, 740];
    freqs.forEach((f, i) => {
      this.spawnTone(ctx, this.sfxGain!, {
        startTime: now + i * 0.075,
        duration: 0.09,
        type: 'triangle',
        freqStart: f,
        freqEnd: f,
        gainPeak: 0.09,
      });
    });
  }

  playExplosion(big = false) {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now,
      duration: big ? 0.72 : 0.48,
      type: 'triangle',
      freqStart: big ? 135 : 155,
      freqEnd: 24,
      gainPeak: big ? 0.28 : 0.22,
    });
    this.spawnNoiseBurst(ctx, this.sfxGain, {
      startTime: now,
      duration: big ? 0.78 : 0.52,
      pink: true,
      filterType: 'lowpass',
      freqStart: big ? 1600 : 1300,
      freqEnd: 140,
      gainPeak: big ? 0.24 : 0.18,
    });
  }

  playToolBreak() {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    this.spawnNoiseBurst(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.14,
      filterType: 'bandpass',
      freqStart: 1900,
      freqEnd: 450,
      gainPeak: 0.1,
    });
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.16,
      type: 'sawtooth',
      freqStart: 310,
      freqEnd: 75,
      gainPeak: 0.09,
      filterHz: 1100,
    });
  }

  playHeal() {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 880].forEach((f, i) => {
      this.spawnTone(ctx, this.sfxGain!, {
        startTime: now + i * 0.055,
        duration: 0.22,
        type: 'sine',
        freqStart: f,
        gainPeak: 0.055,
      });
    });
  }

  playCoinTrade() {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.12,
      type: 'sine',
      freqStart: 1318.5,
      gainPeak: 0.07,
    });
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now + 0.055,
      duration: 0.22,
      type: 'sine',
      freqStart: 1760,
      gainPeak: 0.08,
    });
  }

  playDrownBubble(vol = 0.075) {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const base = 260 + Math.random() * 140;
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.11,
      type: 'sine',
      freqStart: base,
      freqEnd: base * 2.1,
      gainPeak: vol,
    });
  }

  playThunder() {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    // Distant rolling thunder rumble
    this.spawnNoiseBurst(ctx, this.sfxGain, {
      startTime: now,
      duration: 1.45,
      pink: true,
      filterType: 'lowpass',
      freqStart: 320,
      freqEnd: 75,
      q: 0.8,
      gainPeak: 0.16,
      attack: 0.09,
    });
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.9,
      type: 'triangle',
      freqStart: 78,
      freqEnd: 30,
      gainPeak: 0.12,
      attack: 0.06,
    });
  }

  playUiClick() {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    if (!this.canTrigger('ui_click', 35)) return;
    const now = ctx.currentTime;
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.035,
      type: 'sine',
      freqStart: 680,
      freqEnd: 510,
      gainPeak: 0.038,
      attack: 0.002,
    });
  }

  playLevelUp() {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const t = now + i * 0.075;
      this.spawnTone(ctx, this.sfxGain!, {
        startTime: t,
        duration: i === 3 ? 0.42 : 0.24,
        type: 'triangle',
        freqStart: freq,
        gainPeak: 0.095,
      });
    });
  }

  playBerryPick() {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.075,
      type: 'sine',
      freqStart: 540,
      freqEnd: 820,
      gainPeak: 0.06,
    });
  }

  playXpPickup() {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    if (!this.canTrigger('xp', 40)) return;
    const now = ctx.currentTime;
    const pitch = 740 + Math.random() * 240;
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.095,
      type: 'sine',
      freqStart: pitch,
      freqEnd: pitch * 1.45,
      gainPeak: 0.06,
    });
  }

  playArcaneExplosion() {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    this.spawnTone(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.78,
      type: 'sawtooth',
      freqStart: 120,
      freqEnd: 28,
      gainPeak: 0.22,
      filterHz: 600,
    });
    this.spawnNoiseBurst(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.62,
      pink: true,
      filterType: 'bandpass',
      freqStart: 950,
      freqEnd: 180,
      gainPeak: 0.16,
    });
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.56,
      type: 'triangle',
      freqStart: 540,
      freqEnd: 135,
      gainPeak: 0.13,
    });
  }

  playBookSeal() {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.18,
      type: 'triangle',
      freqStart: 220,
      freqEnd: 110,
      gainPeak: 0.12,
    });
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now + 0.08,
      duration: 0.28,
      type: 'sine',
      freqStart: 660,
      freqEnd: 880,
      gainPeak: 0.08,
    });
    this.spawnNoiseBurst(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.14,
      filterType: 'bandpass',
      freqStart: 1200,
      freqEnd: 400,
      gainPeak: 0.07,
    });
  }

  playInkSplash() {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    if (!this.canTrigger('ink_splash', 60)) return;
    const now = ctx.currentTime;
    this.spawnNoiseBurst(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.24,
      pink: true,
      filterType: 'bandpass',
      freqStart: 950,
      freqEnd: 240,
      gainPeak: 0.14,
    });
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.16,
      type: 'sine',
      freqStart: 320,
      freqEnd: 95,
      gainPeak: 0.11,
    });
  }

  playDeathScytheProc() {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.48,
      type: 'sawtooth',
      freqStart: 420,
      freqEnd: 65,
      gainPeak: 0.18,
      filterHz: 1100,
    });
    this.spawnNoiseBurst(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.35,
      filterType: 'highpass',
      freqStart: 1400,
      freqEnd: 3200,
      gainPeak: 0.12,
    });
  }

  playSkeletonRevive() {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    if (!this.canTrigger('skel_revive', 120)) return;
    const now = ctx.currentTime;
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.42,
      type: 'triangle',
      freqStart: 160,
      freqEnd: 340,
      gainPeak: 0.1,
    });
    this.spawnNoiseBurst(ctx, this.sfxGain, {
      startTime: now + 0.05,
      duration: 0.22,
      filterType: 'bandpass',
      freqStart: 1100,
      freqEnd: 600,
      gainPeak: 0.08,
    });
  }

  playWhirlpoolPulse() {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    if (!this.canTrigger('whirlpool', 220)) return;
    const now = ctx.currentTime;
    this.spawnNoiseBurst(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.55,
      pink: true,
      filterType: 'lowpass',
      freqStart: 420,
      freqEnd: 140,
      gainPeak: 0.12,
      attack: 0.08,
    });
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.45,
      type: 'sine',
      freqStart: 115,
      freqEnd: 72,
      gainPeak: 0.09,
    });
  }

  playOctopusEggShatter() {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    this.spawnNoiseBurst(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.42,
      pink: true,
      filterType: 'bandpass',
      freqStart: 1650,
      freqEnd: 260,
      gainPeak: 0.2,
    });
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.75,
      type: 'sawtooth',
      freqStart: 185,
      freqEnd: 32,
      gainPeak: 0.18,
      filterHz: 650,
    });
  }

  playSeaEarringsUlt() {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    this.spawnNoiseBurst(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.65,
      pink: true,
      filterType: 'bandpass',
      freqStart: 320,
      freqEnd: 1280,
      q: 2.0,
      gainPeak: 0.16,
    });
    [392, 523.25, 659.25].forEach((f, idx) => {
      this.spawnTone(ctx, this.sfxGain!, {
        startTime: now + idx * 0.06,
        duration: 0.35,
        type: 'sine',
        freqStart: f,
        freqEnd: f * 1.18,
        gainPeak: 0.075,
      });
    });
  }

  playWindBlast() {
    const ctx = this.ensureSfxContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    this.spawnNoiseBurst(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.42,
      pink: true,
      filterType: 'bandpass',
      freqStart: 1500,
      freqEnd: 280,
      gainPeak: 0.19,
    });
    this.spawnTone(ctx, this.sfxGain, {
      startTime: now,
      duration: 0.32,
      type: 'triangle',
      freqStart: 240,
      freqEnd: 58,
      gainPeak: 0.15,
    });
  }
}

export const soundEngine = new SoundEngine();

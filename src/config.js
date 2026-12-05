// Все числа игры. Баланс крутим здесь, в сценах цифр почти нет.

export const WIDTH = 1280;
export const HEIGHT = 720;
export const FONT = 'Trebuchet MS, Arial, sans-serif';

// поле 19×7 клеток по 64px, левый верхний угол в (32, 260).
// колонка 0 - ёлка, последняя - отсюда выходят мыши
export const CELL = 64;
export const COLS = 19;
export const ROWS = 7;
export const GRID_X = 32;
export const GRID_Y = 260;
export const TREE_COL = 0;
export const SPAWN_COL = COLS - 1;

const cells = (list) => list.map(([col, row]) => ({ col, row }));

// лёд: мыши скользят в 2 раза быстрее, строить нельзя
export const ICE_CELLS = cells([[4, 1], [6, 5], [9, 3], [11, 0], [12, 6], [14, 2], [15, 4]]);
export const ICE_CELLS_2 = cells([[4, 3], [7, 6], [8, 2], [11, 4], [12, 0], [14, 5], [16, 3]]);
export const ICE_CELLS_3 = cells([[2, 1], [4, 5], [6, 2], [8, 0], [9, 4], [11, 6], [12, 2], [14, 0], [15, 5]]);

// бочки с углём: ком в бочку = взрыв, мыши вокруг замерзают
export const BARRELS_1 = cells([[8, 1], [10, 5]]);
export const BARRELS_2 = cells([[9, 5], [13, 2]]);
export const BARRELS_3 = cells([[7, 4], [13, 3]]);

export const START_SNOW = 30;
export const TREE_LIVES = 5;
export const DAWN_TIME = 270;

export const FLAKE_SNOW = 4;
export const FLAKE_EVERY = 1.5;
export const MAX_FLAKES = 12;
export const FLAKE_CATCH_RADIUS = 45;
export const FLAKE_HOVER_RADIUS = 30;   // навёл мышь - снежинка собралась сама
export const SKY_BOTTOM = 252;      // ниже этой линии снежинка тает в сугробе

export const SNOWMAN_PRICE = 20;
export const SNOWMAN_HP = 10;
export const SNOWMAN_RANGE = 3 * CELL;
export const SNOWMAN_RELOAD = 1.1;
export const SNOWMAN_DAMAGE = 1;
export const SNOWBALL_SPEED = 320;

export const WALL_PRICE = 10;
export const WALL_HP = 12;

export const REPAIR_PRICE = 5;
export const REPAIR_HP = 4;

export const MELT_SPEED = 0.15;     // hp/сек, т.е. ~1 hp за 7 сек
export const CANDLE_MELT = 5;       // множитель рядом со свечой
// твист ночи: в начале снег валит гуще, к рассвету реже, а постройки тают быстрее
export const NIGHT_FLAKES = [0.8, 1];    // множитель паузы между снежинками: начало ночи, рассвет
export const DAWN_MELT = 0.15;            // к рассвету таяние +15%

export const BALL_PIXELS_PER_SNOW = 16;
export const BALL_START_RADIUS = 10;
export const BALL_MAX_RADIUS = 42;
export const BALL_SPEED = 260;

// Щелкунчик бьёт слабо специально - главная защита снеговики
export const NUT_SPEED = 130;
export const NUT_DAMAGE = 1;
export const NUT_RELOAD = 0.9;
export const NUT_REACH = 40;
export const NUT_GUARD = 10 * CELL;  // дальше 10 клеток от ёлки не убегает

// frames - кадры ходьбы из sprayt.jpg
export const MOUSE_TYPES = {
  mouse: { image: 'mouse', frames: ['mouse7', 'mouse5'], hp: 4, speed: 46, damage: 1, score: 10, scale: 0.92 },
  miner: { image: 'mouse_miner', frames: ['miner1', 'miner2', 'miner3', 'miner2'], hp: 6, speed: 28, damage: 1, score: 20, scale: 0.92 },
  candle: { image: 'mouse_candle', frames: ['candle1', 'candle2', 'candle3', 'candle2'], hp: 4, speed: 44, damage: 1, score: 15, scale: 0.78 },
  king: { image: 'mouse_king', frames: ['king_side'], hp: 75, speed: 18, damage: 5, score: 200, scale: 0.7 }
};

export const KING_FIRE_EVERY = 10;
export const FIRE_TIME = 4;
export const FIRE_MELT = 2;

export const ULT_CHARGE = 25;
// вагонетка со снегом: Мари толкает по ряду, сбивает всех мышей, сквозь свои постройки проходит
export const CART_PRICE = 15;
export const CART_COOLDOWN = 25;  // сек, отсчёт - когда вагонетка уехала за край
export const CART_SPEED = 380;
export const CART_KING_DAMAGE = 15;  // короля не сбить целиком, только ранить
export const ULT_DAMAGE = 8;
export const BLIZZARD_TIME = 5;
export const FREEZE_TIME = 4;
export const FREEZE_RADIUS = 1.6 * CELL;

// groups пачек по size мышей; пачка каждые step сек, внутри пачки по 0.7 сек
function makeGroups(type, groups, size, firstTime, step) {
  const list = [];
  for (let g = 0; g < groups; g++) {
    for (let i = 0; i < size; i++) list.push({ type, time: firstTime + g * step + i * 0.7 });
  }
  return list;
}

// time - секунда ночи, когда выходит мышь.
// Выход босса длится 3.6 сек (темнеет, гром), поэтому король на 3.6 позже start

// 2 уровень: без обучения, шахтёры раньше
export const WAVES_2 = [
  { name: 0, start: 0, mice: [{ type: 'mouse', time: 20 }, { type: 'mouse', time: 24 }, { type: 'mouse', time: 28 }] },
  { name: 1, start: 38, mice: [...makeGroups('mouse', 4, 5, 40, 10), ...makeGroups('miner', 1, 2, 62, 10)] },
  {
    name: 2, start: 90,
    mice: [...makeGroups('mouse', 4, 6, 92, 12), ...makeGroups('miner', 4, 2, 96, 12), ...makeGroups('candle', 2, 1, 110, 14)]
  },
  {
    name: 3, start: 146,
    mice: [...makeGroups('mouse', 4, 5, 148, 11), ...makeGroups('miner', 3, 2, 151, 12), ...makeGroups('candle', 3, 2, 154, 12)]
  },
  {
    name: 4, start: 206,
    mice: [...makeGroups('mouse', 4, 4, 208, 10), ...makeGroups('candle', 3, 2, 212, 12), ...makeGroups('miner', 3, 2, 216, 12)]
  }
];

// 3 уровень: больше свечей, король крепче
export const WAVES_3 = [
  { name: 0, start: 0, mice: [{ type: 'mouse', time: 18 }, { type: 'mouse', time: 21 }, { type: 'mouse', time: 24 }] },
  { name: 1, start: 34, mice: [...makeGroups('mouse', 4, 5, 36, 10), ...makeGroups('miner', 2, 2, 52, 10)] },
  {
    name: 2, start: 86,
    mice: [...makeGroups('mouse', 4, 5, 88, 11), ...makeGroups('miner', 3, 2, 92, 12), ...makeGroups('candle', 2, 2, 104, 12)]
  },
  {
    name: 3, start: 142,
    mice: [...makeGroups('mouse', 5, 5, 144, 11), ...makeGroups('miner', 4, 2, 147, 11), ...makeGroups('candle', 3, 2, 152, 12)]
  },
  {
    name: 'boss', start: 206.4,
    mice: [{ type: 'king', time: 210 }, ...makeGroups('mouse', 4, 4, 214, 10), ...makeGroups('candle', 3, 2, 218, 12), ...makeGroups('miner', 2, 2, 222, 12)]
  }
];

// сдвигаем расписание раньше: меньше пустого ожидания, плотнее поток
const earlier = (waves, seconds, keepFirst) => waves.map((wave, i) => {
  if (keepFirst && i === 0) return wave;
  return {
    name: wave.name,
    start: Math.max(0, wave.start - seconds),
    mice: wave.mice.map(({ type, time }) => ({ type, time: time - seconds }))
  };
});

// 1 уровень - спокойное обучение на ~2 минуты, без босса: 3 мыши, потом две лёгкие волны
export const WAVES_1 = [
  { name: 0, start: 0, mice: [{ type: 'mouse', time: 12 }, { type: 'mouse', time: 15 }, { type: 'mouse', time: 18 }] },
  { name: 1, start: 32, mice: makeGroups('mouse', 3, 4, 34, 10) },
  { name: 2, start: 72, mice: [...makeGroups('mouse', 4, 5, 74, 9), ...makeGroups('miner', 3, 2, 78, 10), ...makeGroups('candle', 2, 1, 88, 12)] }
];

// Мышиный король - только на 3 уровне
export const LEVELS = [
  { number: 1, startSnow: START_SNOW + 30, kingHp: 75, tutorial: true, ice: ICE_CELLS, waves: WAVES_1, dawn: 125, barrels: BARRELS_1 },
  { number: 2, startSnow: 50, kingHp: 80, tutorial: false, ice: ICE_CELLS_2, waves: earlier(WAVES_2, 8, false), dawn: DAWN_TIME - 8, barrels: BARRELS_2 },
  { number: 3, startSnow: 50, kingHp: 85, tutorial: false, ice: ICE_CELLS_3, waves: earlier(WAVES_3, 8, false), dawn: DAWN_TIME - 8, barrels: BARRELS_3 }
];

// speed - ночь быстрее (НЕ легче: снежинки падают в реальном времени, снега за волну меньше)
// skip - не выпускаем каждую N-ю мышь (0 = всех)
export const DIFFICULTIES = {
  // shield - на обучающем уровне последнее сердце ёлки не отнять; killSnow - снег за каждую мышь
  easy: { speed: 1.3, skip: 5, mouseHp: 0.9, kingHp: 0.8, snow: 10, lives: 6, mouseSpeed: 1, shield: true, killSnow: 2 },
  normal: { speed: 1, skip: 0, mouseHp: 0.9, kingHp: 0.85, snow: 10, lives: 5, mouseSpeed: 1, shield: true, killSnow: 2 },
  hard: { speed: 1, skip: 0, mouseHp: 1, kingHp: 1, snow: 0, lives: 5, mouseSpeed: 1, killSnow: 1 },
  super: { speed: 1, skip: 0, mouseHp: 1.1, kingHp: 1.1, snow: 10, lives: 5, mouseSpeed: 1.05, killSnow: 1 }
};

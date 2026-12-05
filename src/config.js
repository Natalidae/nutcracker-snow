// Все числа игры в одном месте. Меняешь тут - меняется игра.

// экран
export const WIDTH = 1280;
export const HEIGHT = 720;
export const FONT = 'Trebuchet MS, Arial, sans-serif';

// сетка на снежном поле
export const CELL = 64;
export const COLS = 19;
export const ROWS = 7;
export const GRID_X = 32;
export const GRID_Y = 260;

// колонка 0 - там стоит ёлка, последняя колонка - оттуда приходят мыши
export const TREE_COL = 0;
export const SPAWN_COL = COLS - 1;

// ледяные клетки (на них мыши скользят в 2 раза быстрее, строить нельзя)
export const ICE_CELLS = [
  { col: 4, row: 1 },
  { col: 6, row: 5 },
  { col: 9, row: 3 },
  { col: 11, row: 0 },
  { col: 12, row: 6 },
  { col: 14, row: 2 },
  { col: 15, row: 4 }
];

// старт
export const START_SNOW = 30;
export const TREE_LIVES = 5;
export const DAWN_TIME = 270; // секунд до рассвета

// снежинки
export const FLAKE_SNOW = 4;        // сколько даёт одна снежинка
export const FLAKE_EVERY = 1.5;     // раз в сколько секунд падает новая
export const MAX_FLAKES = 12;       // больше не бывает на экране
export const FLAKE_CATCH_RADIUS = 45; // как близко мышка должна быть при нажатии F
export const SKY_BOTTOM = 252;      // ниже снежинка падает в сугроб и пропадает

// постройки
export const SNOWMAN_PRICE = 20;
export const SNOWMAN_HP = 10;
export const SNOWMAN_RANGE = 3 * CELL;
export const SNOWMAN_RELOAD = 1.1;  // примерно 1 снежок в секунду
export const SNOWMAN_DAMAGE = 1;
export const SNOWBALL_SPEED = 320;

export const WALL_PRICE = 10;
export const WALL_HP = 12;

export const REPAIR_PRICE = 5;      // подсыпать снег
export const REPAIR_HP = 4;

// таяние
export const MELT_SPEED = 0.15;     // hp в секунду (примерно 1 hp за 7 секунд)
export const CANDLE_MELT = 5;       // рядом с мышью со свечой тает в 5 раз быстрее

// снежный ком
export const BALL_PIXELS_PER_SNOW = 16; // 1 снег за каждые 16 пикселей
export const BALL_START_RADIUS = 10;
export const BALL_MAX_RADIUS = 42;
export const BALL_SPEED = 260;

// Щелкунчик: сам бегает к мыши, которая ближе всех к ёлке, и бьёт саблей.
// Бьёт слабо - главная защита всё равно снеговики.
export const NUT_SPEED = 130;       // пикселей в секунду
export const NUT_DAMAGE = 1;
export const NUT_RELOAD = 0.9;      // секунд между ударами
export const NUT_REACH = 40;        // с какого расстояния достаёт саблей
export const NUT_GUARD = 7 * CELL;  // дальше этого от ёлки не убегает

// враги
export const MOUSE_TYPES = {
  // frames - кадры ходьбы (картинки из sprayt.jpg)
  mouse: { image: 'mouse', frames: ['mouse7', 'mouse5'], hp: 4, speed: 46, damage: 1, score: 10, scale: 0.92 },
  miner: { image: 'mouse_miner', frames: ['miner1', 'miner2', 'miner3', 'miner2'], hp: 9, speed: 32, damage: 1, score: 20, scale: 0.8 },
  candle: { image: 'mouse_candle', frames: ['candle1', 'candle2', 'candle3', 'candle2'], hp: 4, speed: 44, damage: 1, score: 15, scale: 0.78 },
  king: { image: 'mouse_king', frames: ['king_side'], hp: 75, speed: 18, damage: 5, score: 200, scale: 0.7 }
};

// босс: раз в 10 секунд поджигает клетку
export const KING_FIRE_EVERY = 10;
export const FIRE_TIME = 4;
export const FIRE_MELT = 2;         // hp в секунду постройкам рядом с огнём

// волны уровня 1. time - на какой секунде ночи выходит мышь
// мыши идут пачками (group), чтобы было тяжело
export const WAVES = [
  { name: 0, start: 0, mice: [{ type: 'mouse', time: 15 }, { type: 'mouse', time: 18 }, { type: 'mouse', time: 21 }] },
  { name: 1, start: 40, mice: makeGroups('mouse', 4, 5, 42, 11) },
  {
    name: 2, start: 92,
    mice: makeGroups('mouse', 4, 6, 94, 12).concat(makeGroups('miner', 4, 3, 98, 12))
  },
  {
    name: 3, start: 148,
    mice: makeGroups('mouse', 5, 6, 150, 10).concat(makeGroups('miner', 5, 3, 153, 10), makeGroups('candle', 5, 2, 156, 10))
  },
  {
    // выход босса длится 3.6 секунды: сначала темнеет и гремит, потом выходит король
    name: 'boss', start: 206.4,
    mice: [{ type: 'king', time: 210 }].concat(makeGroups('mouse', 5, 5, 214, 9), makeGroups('candle', 4, 2, 218, 11), makeGroups('miner', 4, 3, 222, 10))
  }
];

// ---------- уровень 2 ----------
// обучения нет, мыши идут сразу и чаще. Шахтёры раньше.
export const ICE_CELLS_2 = [
  { col: 4, row: 3 },
  { col: 7, row: 6 },
  { col: 8, row: 2 },
  { col: 11, row: 4 },
  { col: 12, row: 0 },
  { col: 14, row: 5 },
  { col: 16, row: 3 }
];

export const WAVES_2 = [
  { name: 0, start: 0, mice: [{ type: 'mouse', time: 20 }, { type: 'mouse', time: 24 }, { type: 'mouse', time: 28 }] },
  { name: 1, start: 38, mice: makeGroups('mouse', 4, 5, 40, 10).concat(makeGroups('miner', 1, 2, 62, 10)) },
  {
    name: 2, start: 90,
    mice: makeGroups('mouse', 4, 6, 92, 12).concat(makeGroups('miner', 4, 3, 96, 12), makeGroups('candle', 2, 1, 110, 14))
  },
  {
    name: 3, start: 146,
    mice: makeGroups('mouse', 4, 5, 148, 11).concat(makeGroups('miner', 3, 3, 151, 12), makeGroups('candle', 3, 2, 154, 12))
  },
  {
    name: 'boss', start: 206.4,
    mice: [{ type: 'king', time: 210 }].concat(makeGroups('mouse', 4, 4, 214, 10), makeGroups('candle', 3, 2, 218, 12), makeGroups('miner', 3, 2, 222, 12))
  }
];

// ---------- уровень 3 (самый сложный) ----------
// 3 волны, потом король. Мышей со свечами больше, король крепче. Снега на старте больше,
// чтобы можно было сразу поставить защиту.
export const ICE_CELLS_3 = [
  { col: 2, row: 1 },
  { col: 4, row: 5 },
  { col: 6, row: 2 },
  { col: 8, row: 0 },
  { col: 9, row: 4 },
  { col: 11, row: 6 },
  { col: 12, row: 2 },
  { col: 14, row: 0 },
  { col: 15, row: 5 }
];

export const WAVES_3 = [
  { name: 0, start: 0, mice: [{ type: 'mouse', time: 18 }, { type: 'mouse', time: 21 }, { type: 'mouse', time: 24 }] },
  { name: 1, start: 34, mice: makeGroups('mouse', 4, 5, 36, 10).concat(makeGroups('miner', 2, 2, 52, 10)) },
  {
    name: 2, start: 86,
    mice: makeGroups('mouse', 4, 5, 88, 11).concat(makeGroups('miner', 3, 3, 92, 12), makeGroups('candle', 2, 2, 104, 12))
  },
  {
    name: 3, start: 142,
    mice: makeGroups('mouse', 5, 5, 144, 11).concat(makeGroups('miner', 4, 3, 147, 11), makeGroups('candle', 3, 2, 152, 12))
  },
  {
    // после третьей волны выходит король
    name: 'boss', start: 206.4,
    mice: [{ type: 'king', time: 210 }].concat(makeGroups('mouse', 4, 4, 214, 10), makeGroups('candle', 3, 2, 218, 12), makeGroups('miner', 3, 2, 222, 12))
  }
];

// все уровни. startSnow - снег на старте, kingHp - здоровье короля,
// tutorial - показывать ли подсказки обучения
// сдвигаем волны раньше на seconds секунд: меньше ожидания, мыши идут плотнее
// skipFirst = true - первую волну (обучение) не трогаем
function earlier(waves, seconds, skipFirst) {
  const result = [];
  for (let i = 0; i < waves.length; i++) {
    if (skipFirst && i === 0) {
      result.push(waves[i]);
      continue;
    }
    const mice = [];
    for (let j = 0; j < waves[i].mice.length; j++) {
      mice.push({ type: waves[i].mice[j].type, time: waves[i].mice[j].time - seconds });
    }
    result.push({ name: waves[i].name, start: Math.max(0, waves[i].start - seconds), mice: mice });
  }
  return result;
}

// бочки с углём на поле: если закатить в них снежный ком - взрыв, мыши рядом замерзают
export const BARRELS_1 = [{ col: 8, row: 1 }, { col: 10, row: 5 }];
export const BARRELS_2 = [{ col: 9, row: 5 }, { col: 13, row: 2 }];
export const BARRELS_3 = [{ col: 7, row: 4 }, { col: 13, row: 3 }];

// dawn - на какой секунде ночи рассвет
// на 1 уровне волны идут на 14 секунд раньше, поэтому снега на старте больше (+30)
export const LEVELS = [
  { number: 1, startSnow: START_SNOW + 30, kingHp: 75, tutorial: true, ice: ICE_CELLS, waves: earlier(WAVES, 14, true), dawn: DAWN_TIME - 14, barrels: BARRELS_1 },
  { number: 2, startSnow: 50, kingHp: 80, tutorial: false, ice: ICE_CELLS_2, waves: earlier(WAVES_2, 8, false), dawn: DAWN_TIME - 8, barrels: BARRELS_2 },
  { number: 3, startSnow: 50, kingHp: 85, tutorial: false, ice: ICE_CELLS_3, waves: earlier(WAVES_3, 8, false), dawn: DAWN_TIME - 8, barrels: BARRELS_3 }
];

// новые штуки для веселья
export const ULT_CHARGE = 25;        // секунд до супер-удара Щелкунчика
export const ULT_DAMAGE = 8;         // урон супер-удара (обычной мыши хватает)
export const BLIZZARD_TIME = 5;      // золотая метель: столько секунд снеговики стреляют в 2 раза быстрее
export const FREEZE_TIME = 4;        // бочка взорвалась - мыши стоят замёрзшие
export const FREEZE_RADIUS = 1.6 * CELL;

// помощник: groups пачек по size мышей, пачка каждые step секунд, внутри пачки через 0.7 сек
function makeGroups(type, groups, size, firstTime, step) {
  const list = [];
  for (let g = 0; g < groups; g++) {
    for (let i = 0; i < size; i++) {
      list.push({ type: type, time: firstTime + g * step + i * 0.7 });
    }
  }
  return list;
}

// ---------- сложность (выбирается в настройках меню) ----------
// speed    - во сколько раз быстрее идёт ночь (уровень короче)
// skip     - каждую такую мышь не выпускаем (0 - выпускаем всех)
// mouseHp  - во сколько раз меняется здоровье мышей
// kingHp   - во сколько раз меняется здоровье короля
// snow     - сколько снега добавить на старте
// lives    - сколько жизней у ёлки
// mouseSpeed - во сколько раз быстрее бегают мыши
export const DIFFICULTIES = {
  easy: { speed: 1.6, skip: 2, mouseHp: 0.6, kingHp: 0.5, snow: 40, lives: 10, mouseSpeed: 1 },
  normal: { speed: 1.3, skip: 4, mouseHp: 0.8, kingHp: 0.75, snow: 20, lives: 7, mouseSpeed: 1 },
  hard: { speed: 1, skip: 0, mouseHp: 1, kingHp: 1, snow: 0, lives: 5, mouseSpeed: 1 },
  super: { speed: 1, skip: 0, mouseHp: 1.1, kingHp: 1.1, snow: 10, lives: 5, mouseSpeed: 1.05 }
};

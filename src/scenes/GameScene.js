import Phaser from 'phaser';
import {
  FONT, WIDTH, HEIGHT,
  CELL, COLS, ROWS, GRID_X, GRID_Y, TREE_COL, SPAWN_COL,
  FLAKE_EVERY, MAX_FLAKES, FLAKE_CATCH_RADIUS, FLAKE_HOVER_RADIUS,
  NIGHT_FLAKES, DAWN_MELT,
  SNOWMAN_PRICE, SNOWMAN_RANGE, SNOWMAN_RELOAD, SNOWMAN_DAMAGE, SNOWBALL_SPEED,
  WALL_PRICE, REPAIR_PRICE, REPAIR_HP,
  MELT_SPEED, CANDLE_MELT,
  BALL_PIXELS_PER_SNOW, BALL_START_RADIUS, BALL_MAX_RADIUS, BALL_SPEED,
  KING_FIRE_EVERY, FIRE_TIME, FIRE_MELT,
  LEVELS, DIFFICULTIES,
  ULT_CHARGE, CART_PRICE, CART_COOLDOWN, CART_SPEED, CART_KING_DAMAGE, BLIZZARD_TIME, FREEZE_TIME, FREEZE_RADIUS
} from '../config.js';
import { getDifficulty } from '../difficulty.js';
import { t } from '../i18n.js';
import { playSound, playMusic, stopMusic, toggleSound, setMusicRate } from '../sound.js';
import Snowflake from '../objects/Snowflake.js';
import Building from '../objects/Building.js';
import Mouse from '../objects/Mouse.js';
import Nutcracker from '../objects/Nutcracker.js';
import Mari from '../objects/Mari.js';
import TutorialHand from '../objects/TutorialHand.js';

const NO_PATH = 999;
const { Between, Distance } = Phaser.Math;
const PRICE = { snowman: SNOWMAN_PRICE, wall: WALL_PRICE };
const cellX = col => GRID_X + col * CELL + CELL / 2;
const cellY = row => GRID_Y + row * CELL + CELL / 2;
const outlined = (size, color, extra = {}) =>
  ({ fontFamily: FONT, fontSize: size + 'px', color, stroke: '#0b1d3a', strokeThickness: 3, ...extra });

const BUBBLE_TIME = 5.5;   // сколько секунд висит реплика
// реплики обычных мышей: с какой секунды ночи
const MOUSE_LINES = [
  { key: 'mouse_belka', at: 24 },
  { key: 'mouse_maikuduk', at: 45 }
];

export default class GameScene extends Phaser.Scene {
  constructor() {
    super('Game');
  }

  init(data) {
    this.level = data?.level || 1;
  }

  create() {
    this.levelInfo = LEVELS[this.level - 1];
    this.waves = this.levelInfo.waves;
    this.diff = DIFFICULTIES[getDifficulty()];
    // часы и твины сцены переживают restart - после выхода из паузы в меню они остались бы стоять
    this.time.paused = false;
    this.tweens.resumeAll();

    Object.assign(this, {
      nightTime: 0,
      playTime: 0,          // настоящие секунды: ночь на лёгкой идёт быстрее
      snow: this.levelInfo.startSnow + this.diff.snow,
      lives: this.diff.lives,
      maxLives: this.diff.lives,
      score: 0,
      selectedTool: 'snowman',
      gameOver: false,
      endTimer: 0,
      win: false,
      stats: { flakes: 0, kills: 0, built: 0 },
      flakes: [], buildings: [], mice: [], snowballs: [], fires: [],
      flakeTimer: 0.3,
      ball: null,
      pressCell: null,
      king: null,
      kingFireTimer: KING_FIRE_EVERY,
      waveIndex: -1,
      tutorialStep: this.levelInfo.tutorial ? 1 : 7,
      tutorialTimer: 0,
      steamTimer: 0,
      bossIntroTime: -1,    // -1 = босс ещё не начал выходить
      bossLight: null,
      gameSpeed: 1,
      ultCharge: 0,
      blizzardTime: 0,
      magicTimer: -1,       // -1 = в этой волне особая снежинка уже была
      kingTalkTimer: 3,
      kingBubble: null,
      paused: false,
      pauseBox: null,
      shieldShown: false,
      minerHintShown: false,
      minerMidTalk: false,  // шахтёр повторяет про тормозок в середине ночи
      minerTalkAt: Infinity,
      mouseLine: 0,         // какую реплику обычной мыши говорить следующей
      ballDemoTime: 0,
      cartMode: false,     // выбираем ряд для вагонетки
      cart: null,
      cartCooldown: 0
    });

    // на лёгкой выкидываем каждую skip-ю мышь (короля никогда)
    let count = 0;
    this.spawnList = this.waves.flatMap(w => w.mice)
      .filter(m => m.type === 'king' || !(this.diff.skip > 0 && ++count % this.diff.skip === 0))
      .sort((a, b) => a.time - b.time);

    this.add.image(WIDTH / 2, HEIGHT / 2, 'bg').setDepth(-10);
    this.decorateMine();

    // grid[row][col] - постройка или null; картинка-подложка только у льда
    this.grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    this.tiles = this.grid.map((line, row) => line.map((_, col) =>
      this.isIce(col, row) ? this.add.image(cellX(col), cellY(row), 'tile_ice').setDepth(-5).setTint(0x4a6fa8) : null));

    const lines = this.add.graphics().setDepth(-6).lineStyle(1, 0xffffff, 0.1);
    for (let col = 0; col <= COLS; col++) lines.lineBetween(GRID_X + col * CELL, GRID_Y, GRID_X + col * CELL, GRID_Y + ROWS * CELL);
    for (let row = 0; row <= ROWS; row++) lines.lineBetween(GRID_X, GRID_Y + row * CELL, GRID_X + COLS * CELL, GRID_Y + row * CELL);

    const iceFrame = this.add.graphics().setDepth(-4).lineStyle(2, 0x9ad8ff, 0.9);
    for (const { col, row } of this.levelInfo.ice) {
      iceFrame.strokeRect(GRID_X + col * CELL + 2, GRID_Y + row * CELL + 2, CELL - 4, CELL - 4);
    }

    // бочки с углём - привет Караганде: ком в бочку = взрыв и заморозка
    this.barrels = this.levelInfo.barrels.map(({ col, row }) => {
      const x = cellX(col), y = cellY(row);
      const image = this.add.image(x, y + 24, 'barrel').setOrigin(0.5, 1).setScale(0.62).setDepth(y + 24);
      return { col, row, x, y, image, dead: false };
    });

    this.pathArrows = this.add.graphics().setDepth(-4);
    this.distance = this.countDistance();
    this.showPath();

    const treeX = GRID_X + CELL / 2;
    const treeBottom = GRID_Y + 5 * CELL;
    const treeScale = 1.1;
    this.tree = this.add.image(treeX, treeBottom, 'tree_nostar').setOrigin(0.5, 1).setScale(treeScale).setDepth(treeBottom);
    // центр звезды - 16px от верха картинки ёлки (высота 249)
    this.starScale = treeScale * 1.2;
    this.star = this.add.image(treeX, treeBottom - (249 - 16) * treeScale, 'star').setScale(this.starScale).setDepth(treeBottom + 1);
    this.nutcracker = new Nutcracker(this, GRID_X + CELL * 1.6, GRID_Y + 3 * CELL + 50);
    this.mari = new Mari(this, 36, treeBottom + 34);

    const overlay = (color, depth) => this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, color, 0).setDepth(depth);
    this.darkness = overlay(0x000000, 980);
    this.redFlash = overlay(0xb00010, 981);
    this.lightning = overlay(0xe8f0ff, 982);
    this.blizzardLight = overlay(0xbfe6ff, 978);

    // виньетку рисуем один раз на canvas
    if (!this.textures.exists('vignette')) {
      const texture = this.textures.createCanvas('vignette', WIDTH, HEIGHT);
      const ctx = texture.getContext();
      const gradient = ctx.createRadialGradient(WIDTH / 2, HEIGHT / 2, HEIGHT * 0.35, WIDTH / 2, HEIGHT / 2, WIDTH * 0.62);
      gradient.addColorStop(0, 'rgba(150, 0, 20, 0)');
      gradient.addColorStop(1, 'rgba(150, 0, 20, 0.9)');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      texture.refresh();
    }
    this.vignette = this.add.image(WIDTH / 2, HEIGHT / 2, 'vignette').setDepth(983).setAlpha(0);

    this.hover = this.add.graphics().setDepth(2);
    this.tutorialHand = new TutorialHand(this);
    this.createHud();

    this.input.on('pointerdown', p => this.onPointerDown(p));
    this.input.on('pointermove', p => this.onPointerMove(p));
    this.input.on('pointerup', p => this.onPointerUp(p));
    const keys = {
      F: () => this.catchFlake(),
      ONE: () => this.selectTool('snowman'),
      TWO: () => this.selectTool('wall'),
      THREE: () => this.toggleCartMode(),
      M: () => toggleSound(this),
      Q: () => this.useUlt(this.rowUnderPointer()),
      SPACE: () => this.toggleSpeed(),
      ESC: () => this.onEsc(),
      P: () => this.togglePause()
    };
    for (const [key, action] of Object.entries(keys)) {
      this.input.keyboard.on('keydown-' + key, () => {
        if (!this.paused || key === 'ESC' || key === 'P') action();
      });
    }

    playMusic(this, 'music');
  }

  // шахтёрская Караганда на полосе над полем: штольня с рельсами, вагонетка, фонари, уголь.
  // Только декор - стоит между фоном (-10) и линиями сетки (-6)
  decorateMine() {
    const ground = GRID_Y + 2;
    const prop = (key, x, scale, tint) => {
      const image = this.add.image(x, ground, key).setOrigin(0.5, 1).setScale(scale).setDepth(-7);
      if (tint) image.setTint(tint);
      return image;
    };

    const rails = this.add.graphics().setDepth(-8);
    rails.fillStyle(0x4a3326, 1);
    for (let x = 1060; x < WIDTH; x += 14) rails.fillRect(x, ground - 7, 6, 7);
    rails.lineStyle(2, 0x8a8f9a, 1).lineBetween(1060, ground - 6, WIDTH, ground - 6).lineBetween(1060, ground - 2, WIDTH, ground - 2);

    prop('mine', 990, 0.62);
    prop('miner_cart', 1140, 0.7);
    prop('rocks1', 1225, 0.7, 0x2c2a33);
    prop('lamp', 895, 0.62);
    prop('lamp', 280, 0.62);
    prop('crate', 335, 0.62);
    prop('rocks1', 390, 0.75, 0x2c2a33);

    // тёплый свет фонарей мерцает (ADD - светит, а не закрашивает серым)
    for (const x of [895, 280]) {
      const light = this.add.graphics({ x, y: ground - 78 }).setDepth(-7).setBlendMode(Phaser.BlendModes.ADD);
      for (let r = 30; r > 0; r -= 5) light.fillStyle(0xffb050, 0.07).fillCircle(0, 0, r);
      this.tweens.add({ targets: light, alpha: 0.5, duration: Between(500, 900), yoyo: true, repeat: -1 });
    }
  }

  // ---------- интерфейс ----------
  createHud() {
    const cx = WIDTH / 2;
    const panel = (x, y, w, h, alpha = 0.65) => this.add.rectangle(x, y, w, h, 0x050f24, alpha).setOrigin(0, 0).setDepth(1000);

    // снег - главная валюта, сразу говорим как его ловить
    panel(8, 8, 236, 84);
    this.add.image(32, 32, 'snowflake').setDepth(1001);
    this.snowText = this.add.text(54, 14, '0', { fontFamily: FONT, fontSize: '30px', fontStyle: 'bold', color: '#ffffff' }).setDepth(1001);
    this.add.text(54, 50, t('currency'), { fontFamily: FONT, fontSize: '14px', color: '#bfe3ff' }).setDepth(1001);
    this.add.text(54, 68, t('press_f'), { fontFamily: FONT, fontSize: '14px', color: '#ffe7a8' }).setDepth(1001);

    const heartStep = this.maxLives > 5 ? 22 : 28;
    this.hearts = Array.from({ length: this.maxLives }, (_, i) =>
      this.add.image(24 + i * heartStep, 112, 'heart').setScale(0.75).setDepth(1001));

    panel(8, 130, 236, 42).setInteractive({ useHandCursor: true }).on('pointerdown', () => this.useUlt());
    this.ultText = this.add.text(16, 134, '', { fontFamily: FONT, fontSize: '13px', color: '#ffe7a8' }).setDepth(1001);
    this.add.rectangle(16, 155, 220, 9, 0x000000, 0.5).setOrigin(0, 0).setDepth(1000);
    this.ultBar = this.add.rectangle(16, 155, 0, 9, 0xbfe3ff).setOrigin(0, 0).setDepth(1001);

    this.speedButton = this.add.text(WIDTH - 90, 150, '', {
      fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: '#ffffff', backgroundColor: '#1c2b4a'
    }).setOrigin(0.5).setPadding(10, 4).setDepth(1001).setInteractive({ useHandCursor: true });
    this.speedButton.on('pointerdown', () => this.toggleSpeed());
    this.add.text(WIDTH - 90, 174, t('speed_key'), { fontFamily: FONT, fontSize: '13px', color: '#9fb8ff' }).setOrigin(0.5, 0).setDepth(1001);

    this.waveText = this.add.text(cx, 12, '', outlined(20, '#ffe7a8', { fontStyle: 'bold', strokeThickness: 4 })).setOrigin(0.5, 0).setDepth(1001);
    this.add.rectangle(cx - 100, 42, 200, 10, 0x000000, 0.5).setOrigin(0, 0).setDepth(1000);
    this.dawnBar = this.add.rectangle(cx - 100, 42, 0, 10, 0xffb347).setOrigin(0, 0).setDepth(1001);
    this.dawnText = this.add.text(cx, 56, '', outlined(16, '#ffffff')).setOrigin(0.5, 0).setDepth(1001);

    this.scoreText = this.add.text(WIDTH - 48, 12, '', outlined(16, '#ffffff')).setOrigin(1, 0).setDepth(1001);
    this.add.text(WIDTH - 185, 150, '⏸', {
      fontFamily: FONT, fontSize: '18px', color: '#ffffff', backgroundColor: '#1c2b4a'
    }).setOrigin(0.5).setPadding(10, 4).setDepth(1001).setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.togglePause());
    this.soundButton = this.add.text(WIDTH - 10, 8, '🔊', { fontFamily: FONT, fontSize: '22px' }).setOrigin(1, 0).setDepth(1001)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => toggleSound(this));

    this.toolButtons = [];
    this.makeToolButton('snowman', 'snowman', SNOWMAN_PRICE, '1', WIDTH - 130, 0.38);
    this.makeToolButton('wall', 'snow_wall', WALL_PRICE, '2', WIDTH - 50, 0.5);
    this.createCartButton(WIDTH - 210);
    // в начале боя шутка звучит дважды: на 2-й и 10-й секунде
    this.cartTalk = this.mariBubble = null;
    for (const at of [2, 10]) this.time.delayedCall(at * 1000, () => { if (!this.gameOver) this.whereIsCart(); });
    this.toolHint = this.add.text(cx, 206, t('tool_hint'), outlined(14, '#dfe8ff')).setOrigin(0.5).setDepth(1001);

    this.hintBox = this.add.rectangle(cx, 150, 640, 64, 0x050f24, 0.45).setDepth(1000).setStrokeStyle(2, 0xffe7a8);
    this.hintText = this.add.text(cx, 150, '', {
      fontFamily: FONT, fontSize: '17px', color: '#ffffff', align: 'center', wordWrap: { width: 610 },
      stroke: '#0b1d3a', strokeThickness: 3
    }).setOrigin(0.5).setDepth(1001);

    this.bannerText = this.add.text(cx, 330, '', outlined(52, '#ffe7a8', { fontStyle: 'bold', strokeThickness: 6, align: 'center' }))
      .setOrigin(0.5).setDepth(1002).setAlpha(0);
  }

  makeToolButton(tool, image, price, key, x, scale) {
    const box = this.add.rectangle(x, 100, 70, 70, 0x050f24, 0.7).setDepth(1000).setInteractive({ useHandCursor: true });
    this.add.image(x, 92, image).setScale(scale).setDepth(1001);
    this.add.text(x - 30, 68, key, { fontFamily: FONT, fontSize: '13px', color: '#9fb8ff' }).setDepth(1001);
    const priceText = this.add.text(x, 122, price + ' ❄', outlined(14, '#ffffff')).setOrigin(0.5).setDepth(1001);
    box.on('pointerdown', () => this.selectTool(tool));
    this.toolButtons.push({ tool, box, price, priceText });
  }

  // кнопка вагонетки: как постройки, но поверх - шторка перезарядки с секундами
  createCartButton(x) {
    this.cartBox = this.add.rectangle(x, 100, 70, 70, 0x050f24, 0.7).setDepth(1000).setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.toggleCartMode());
    this.add.image(x, 94, 'cart').setScale(0.62).setDepth(1001);
    this.add.text(x - 30, 68, '3', { fontFamily: FONT, fontSize: '13px', color: '#9fb8ff' }).setDepth(1001);
    this.cartPrice = this.add.text(x, 122, CART_PRICE + ' ❄', outlined(14, '#ffffff')).setOrigin(0.5).setDepth(1001);
    this.cartShade = this.add.rectangle(x - 35, 65, 70, 0, 0x000000, 0.6).setOrigin(0, 0).setDepth(1002);
    this.cartTimer = this.add.text(x, 98, '', outlined(22, '#ffffff', { fontStyle: 'bold' })).setOrigin(0.5).setDepth(1003);
    // на время выбора ряда встаёт на место строки с клавишами
    this.cartLabel = this.add.text(WIDTH / 2, 206, '🛒 ' + t('cart_pick_row'), outlined(20, '#ffd34d', { fontStyle: 'bold', strokeThickness: 4 }))
      .setOrigin(0.5).setDepth(1003).setVisible(false);
  }

  selectTool(tool) {
    this.cartMode = false;
    this.selectedTool = tool;
    playSound(this, 'click');
  }

  updateHud() {
    this.snowText.setText(String(this.snow));
    this.hearts.forEach((heart, i) => heart.setAlpha(i < this.lives ? 1 : 0.2));

    let waveName = t(this.levelInfo.tutorial ? 'tutorial' : 'first_mice');
    if (this.waveIndex > 0) waveName = t('wave_n', this.waveIndex);
    if (this.bossIntroTime >= 0) waveName = t('wave_boss');
    if (this.gameOver && this.win) waveName = t('dawn');
    this.waveText.setText(`${t('level_n', this.level)}  ·  ${waveName}`);

    const { dawn } = this.levelInfo;
    const left = Math.max(0, (dawn - this.nightTime) / this.diff.speed);
    const sec = String(Math.floor(left % 60)).padStart(2, '0');
    this.dawnText.setText(`${t('hud_dawn')} ${Math.floor(left / 60)}:${sec}`);
    this.dawnBar.width = 200 * Math.min(1, this.nightTime / dawn);

    const ready = this.ultCharge >= ULT_CHARGE;
    this.ultBar.width = 220 * Math.min(1, this.ultCharge / ULT_CHARGE);
    this.ultBar.fillColor = ready ? 0xffd34d : 0xbfe3ff;
    this.ultText.setText('⚔ ' + t(ready ? 'ult_ready' : 'ult'));

    this.speedButton.setText(`⏩ ${this.gameSpeed}×`).setBackgroundColor(this.gameSpeed === 2 ? '#7a4ad8' : '#1c2b4a');
    this.scoreText.setText(`${t('hud_score')}: ${this.score}`);
    this.soundButton.setText(this.sound.mute ? '🔇' : '🔊');

    const busy = this.cart || this.cartCooldown > 0;
    this.cartBox.setStrokeStyle(this.cartMode ? 3 : 1, this.cartMode ? 0xffd34d : 0x4a6fd8);
    this.cartShade.height = this.cart ? 70 : 70 * this.cartCooldown / CART_COOLDOWN;
    this.cartTimer.setText(this.cart ? '…' : busy ? String(Math.ceil(this.cartCooldown)) : '');
    this.cartPrice.setColor(this.snow >= CART_PRICE ? '#ffffff' : '#ff8a8a');
    this.cartLabel.setVisible(this.cartMode);
    this.toolHint.setVisible(!this.cartMode);

    for (const { tool, box, price, priceText } of this.toolButtons) {
      if (tool === this.selectedTool && !this.cartMode) box.setStrokeStyle(3, 0xffe7a8);
      else box.setStrokeStyle(1, 0x4a6fd8);
      priceText.setColor(this.snow >= price ? '#ffffff' : '#ff8a8a');
    }
  }

  // scary - красная надпись влетает огромной и бьёт по экрану
  showBanner(text, seconds, scary = false) {
    const banner = this.bannerText;
    this.tweens.killTweensOf(banner);
    banner.setText(text).setAlpha(1).setScale(scary ? 3 : 1).setColor(scary ? '#ff3b3b' : '#ffe7a8');
    if (scary) this.tweens.add({ targets: banner, scale: 1, duration: 450, ease: 'Back.easeOut' });
    this.tweens.add({ targets: banner, alpha: 0, delay: seconds * 1000, duration: 500 });
  }

  // hold - сколько мс надпись висит на месте, прежде чем уплыть вверх и погаснуть
  floatText(x, y, text, color, hold = 0) {
    const label = this.add.text(x, y, text, outlined(16, color, { fontStyle: 'bold' })).setOrigin(0.5).setDepth(1003);
    this.tweens.add({ targets: label, y: y - 30, alpha: 0, delay: hold, duration: 800, onComplete: () => label.destroy() });
  }

  puff(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const dot = this.add.circle(x, y, Between(2, 4), color).setDepth(950);
      const angle = Math.random() * Math.PI * 2;
      const far = Between(10, 30);
      this.tweens.add({
        targets: dot, x: x + Math.cos(angle) * far, y: y + Math.sin(angle) * far - 10, alpha: 0, duration: 500,
        onComplete: () => dot.destroy()
      });
    }
  }

  // ---------- обучение ----------
  updateTutorial(dt) {
    // шаги 2 и 3 можно сделать в любом порядке
    const has = type => this.buildings.some(b => b.type === type);
    if (this.tutorialStep === 2 && has('snowman')) this.tutorialStep = 3;
    if (this.tutorialStep === 3 && has('wall')) this.tutorialStep = 4;

    const step = this.tutorialStep;
    if (step === 3 && this.nightTime > 30) this.tutorialStep = 4;
    if (step === 4 && this.nightTime > 42) this.tutorialStep = 5;
    if (step === 5 && this.nightTime > 75) this.tutorialStep = 6;
    if (step === 6 && (this.tutorialTimer += dt) > 7) this.tutorialStep = 7;
    if (this.nightTime > 90) this.tutorialStep = 7;

    const visible = this.tutorialStep >= 1 && this.tutorialStep <= 6;
    if (visible) this.hintText.setText(t('hint_' + this.tutorialStep));
    this.hintBox.setVisible(visible);
    this.hintText.setVisible(visible);

    // к каждому шагу - живой жест курсора; на уровнях без обучения ком показываем при первом шахтёре
    const gestures = { 1: 'flake', 2: 'snowman', 3: 'wall', 4: 'repair', 5: 'ball' };
    let gesture = gestures[this.tutorialStep] ?? null;
    if (!gesture && this.ballDemoTime > 0) {
      this.ballDemoTime -= dt;
      gesture = 'ball';
    }
    this.tutorialHand.show(this.gameOver ? null : gesture);
    this.tutorialHand.update(dt);
  }

  // ---------- снег ----------
  catchFlake() {
    if (this.gameOver) return;
    const { worldX, worldY } = this.input.activePointer;
    this.collectFlakeNear(worldX, worldY, FLAKE_CATCH_RADIUS);
  }

  collectFlakeNear(x, y, radius) {
    let best = null;
    let bestDist = radius;
    for (const f of this.flakes) {
      if (f.dead) continue;
      const d = Distance.Between(x, y, f.image.x, f.image.y);
      if (d < bestDist) [best, bestDist] = [f, d];
    }
    if (!best) return false;

    const { x: fx, y: fy } = best.image;
    this.snow += best.value;
    this.stats.flakes++;
    this.floatText(fx, fy, '+' + best.value, best.gold ? '#ffd34d' : '#ffffff');
    this.puff(fx, fy, 0xffffff, 6);
    playSound(this, best.gold ? 'gold' : 'collect');
    if (best.magic) this.startBlizzard();
    best.destroy();

    if (this.tutorialStep === 1) this.tutorialStep = 2;
    return true;
  }

  updateFlakes(dt, delta) {
    if (!this.gameOver) {
      this.flakeTimer -= dt;
      if (this.flakeTimer <= 0 && this.flakes.length < MAX_FLAKES) {
        this.flakes.push(new Snowflake(this));
        const [early, late] = NIGHT_FLAKES;
        this.flakeTimer = FLAKE_EVERY * (early + (late - early) * this.nightPart());
      }
    }
    for (const f of this.flakes) f.update(delta);
    this.flakes = this.flakes.filter(f => !f.dead);
  }

  // 0 - начало ночи, 1 - рассвет
  nightPart() {
    return Math.min(1, this.nightTime / this.levelInfo.dawn);
  }

  rowUnderPointer() {
    const row = Math.floor((this.input.activePointer.worldY - GRID_Y) / CELL);
    return row >= 0 && row < ROWS ? row : null;
  }

  // ---------- сетка и постройки ----------
  insideGrid(col, row) {
    return col >= 0 && col < COLS && row >= 0 && row < ROWS;
  }

  isIce(col, row) {
    return this.levelInfo.ice.some(c => c.col === col && c.row === row);
  }

  // BFS от ёлки: сколько шагов до неё из каждой клетки.
  // blockCol/blockRow - клетку считаем занятой, так проверяем "а не перекроем ли путь"
  countDistance(blockCol = -1, blockRow = -1) {
    const distance = Array.from({ length: ROWS }, () => Array(COLS).fill(NO_PATH));
    const queue = [];
    for (let row = 0; row < ROWS; row++) {
      distance[row][TREE_COL] = 0;
      queue.push({ col: TREE_COL, row });
    }
    for (let i = 0; i < queue.length; i++) {
      const { col, row } = queue[i];
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const c = col + dc, r = row + dr;
        if (!this.insideGrid(c, r) || this.grid[r][c] || (c === blockCol && r === blockRow)) continue;
        if (distance[r][c] !== NO_PATH) continue;
        distance[r][c] = distance[row][col] + 1;
        queue.push({ col: c, row: r });
      }
    }
    return distance;
  }

  // шевроны «‹» показывают, куда пойдут мыши от каждого входа
  showPath() {
    const arrows = this.pathArrows.clear().lineStyle(3, 0xffd38a, 0.5);
    for (let startRow = 0; startRow < ROWS; startRow++) {
      let col = SPAWN_COL, row = startRow;
      for (let guard = 0; col !== TREE_COL && guard < 100; guard++) {
        let next = null;
        let best = this.distance[row][col];
        for (const [dc, dr] of [[-1, 0], [0, -1], [0, 1], [1, 0]]) {
          const c = col + dc, r = row + dr;
          if (!this.insideGrid(c, r) || this.grid[r][c]) continue;
          if (this.distance[r][c] < best) {
            best = this.distance[r][c];
            next = { c, r };
          }
        }
        if (!next) break;
        // остриё смотрит на следующую клетку, усы назад под 45°
        const dx = next.c - col, dy = next.r - row;
        const tipX = cellX(col) + dx * 6, tipY = cellY(row) + dy * 6;
        arrows.lineBetween(tipX, tipY, tipX - dx * 8 - dy * 8, tipY - dy * 8 - dx * 8);
        arrows.lineBetween(tipX, tipY, tipX - dx * 8 + dy * 8, tipY - dy * 8 + dx * 8);
        [col, row] = [next.c, next.r];
      }
    }
  }

  // '' - строить можно, иначе ключ текста с причиной
  checkBuild(col, row) {
    if (this.isIce(col, row)) return 'on_ice';
    if (col <= TREE_COL || col >= SPAWN_COL || this.barrelAt(col, row)) return 'cant_build';
    if (this.grid[row][col] || (this.ball?.row === row && this.cellOfX(this.ball.x) === col)) return 'busy';

    const walking = this.mice.filter(m => !m.running);
    if (walking.some(m => (m.currentCol() === col && m.currentRow() === row) || (m.col === col && m.row === row))) return 'mouse_here';

    // путь к ёлке должен остаться от каждого входа и у каждой мыши
    const test = this.countDistance(col, row);
    if (test.some(line => line[SPAWN_COL] === NO_PATH)) return 'cant_block';
    if (walking.some(m => test[m.row][m.col] === NO_PATH)) return 'cant_block';
    return '';
  }

  build(type, col, row) {
    const price = PRICE[type] ?? SNOWMAN_PRICE;
    const x = cellX(col), y = cellY(row);
    const problem = this.snow < price ? 'need_snow' : this.checkBuild(col, row);
    if (problem) return this.refuse(col, row, problem);

    const building = new Building(this, type, col, row);
    this.grid[row][col] = building;
    this.buildings.push(building);
    this.snow -= price;
    this.stats.built++;
    this.distance = this.countDistance();
    this.showPath();
    this.puff(x, y + 10, 0xffffff, 10);
    playSound(this, 'build');
  }

  // нельзя: красная рамка на клетке и крупная причина, чтобы клик не пропадал молча
  refuse(col, row, reason) {
    const x = cellX(col), y = cellY(row);
    const frame = this.add.rectangle(x, y, CELL - 4, CELL - 4).setStrokeStyle(3, 0xff5a5a).setDepth(1002);
    this.tweens.add({ targets: frame, alpha: 0, duration: 900, delay: 300, onComplete: () => frame.destroy() });
    const label = this.add.text(x, y - 30, t(reason), outlined(20, reason === 'need_snow' ? '#9fd0ff' : '#ff9a9a', { fontStyle: 'bold', strokeThickness: 4 }))
      .setOrigin(0.5).setDepth(1003);
    label.x = Phaser.Math.Clamp(x, label.width / 2 + 8, WIDTH - label.width / 2 - 8);
    this.tweens.add({ targets: label, y: y - 50, alpha: 0, duration: 600, delay: 900, onComplete: () => label.destroy() });
    playSound(this, 'deny');
  }

  repair(building) {
    const { x, y } = building;
    if (building.hp >= building.maxHp) return this.floatText(x, y - 20, t('full_hp'), '#bfe3ff');
    if (this.snow < REPAIR_PRICE) return this.refuse(building.col, building.row, 'need_snow');
    this.snow -= REPAIR_PRICE;
    building.hp = Math.min(building.maxHp, building.hp + REPAIR_HP);
    this.floatText(x, y - 20, '+' + REPAIR_HP, '#bfe3ff');
    this.puff(x, y, 0xffffff, 6);
    playSound(this, 'repair');
    if (this.tutorialStep === 4) this.tutorialStep = 5;
  }

  removeBuilding(building) {
    this.grid[building.row][building.col] = null;
    this.puff(building.x, building.y + 10, 0xbcd6ee, 12);
    building.destroy();
    this.distance = this.countDistance();
    this.showPath();
    playSound(this, 'crumble');
  }

  updateBuildings(dt) {
    for (const b of this.buildings) {
      if (b.type === 'snowman' && (b.reload -= dt) <= 0) {
        const target = this.findTarget(b);
        if (target) {
          this.throwSnowball(b, target);
          // в золотую метель снеговики стреляют вдвое чаще
          b.reload = this.blizzardTime > 0 ? SNOWMAN_RELOAD / 2 : SNOWMAN_RELOAD;
        }
      }
      b.update();
    }
    for (const b of this.buildings) if (b.hp <= 0) this.removeBuilding(b);
    this.buildings = this.buildings.filter(b => !b.dead);
  }

  findTarget(snowman) {
    // мышь без каски всегда важнее: в шахтёра снежок всё равно отскочит
    let best = null;
    let bestScore = Infinity;
    for (const m of this.mice) {
      if (m.dead || m.running) continue;
      const d = Distance.Between(snowman.x, snowman.y, m.x, m.y);
      if (d >= SNOWMAN_RANGE) continue;
      const score = m.helmet ? d + 1000 : d;
      if (score < bestScore) [best, bestScore] = [m, score];
    }
    return best;
  }

  throwSnowball(snowman, target) {
    const image = this.add.image(snowman.x + 8, snowman.y - 30, 'snowball').setScale(0.18).setDepth(960);
    this.snowballs.push({ image, target, dead: false });
    playSound(this, 'throw', 0.4);
  }

  updateSnowballs(dt) {
    for (const s of this.snowballs) {
      const { image, target } = s;
      if (target.dead) {
        image.destroy();
        s.dead = true;
        continue;
      }
      const dx = target.x - image.x;
      const dy = target.y - 10 - image.y;
      const dist = Math.hypot(dx, dy);
      const step = SNOWBALL_SPEED * dt;
      if (dist > step + 6) {
        image.x += dx / dist * step;
        image.y += dy / dist * step;
        continue;
      }
      s.dead = true;
      if (target.helmet) {
        this.bounceOffHelmet(image, target);
        continue;
      }
      this.puff(image.x, image.y, 0xffffff, 4);
      image.destroy();
      playSound(this, 'hit', 0.4);
      this.damageMouse(target, SNOWMAN_DAMAGE);
    }
    this.snowballs = this.snowballs.filter(s => !s.dead);
  }

  // снежок звякает о каску и улетает дугой назад; надпись не чаще раза в 2 сек на шахтёра
  bounceOffHelmet(image, miner) {
    const back = image.x < miner.x ? -1 : 1;
    this.puff(image.x, image.y - 6, 0xffd34d, 4);
    playSound(this, 'repair', 0.25);
    this.tweens.add({ targets: image, x: image.x + back * 50, duration: 450, ease: 'Sine.easeOut' });
    this.tweens.add({
      targets: image, y: image.y - 40, duration: 220, yoyo: true, ease: 'Quad.easeOut',
      onComplete: () => image.destroy()
    });
    this.tweens.add({ targets: image, alpha: 0, delay: 250, duration: 200 });
    if (this.time.now - (miner.helmetSaid ?? -9999) > 3500) {
      miner.helmetSaid = this.time.now;
      this.floatText(miner.x, miner.y - 70, t('helmet'), '#ffd34d', 1800);
    }
  }

  // ---------- волны и мыши ----------
  updateWaves() {
    for (let i = this.waveIndex + 1; i < this.waves.length; i++) {
      const wave = this.waves[i];
      if (this.nightTime < wave.start) continue;
      this.waveIndex = i;
      if (wave.name === 'boss') this.startBossIntro();
      else if (i > 0) this.startWaveEffect(wave.name);
      this.magicTimer = Between(6, 14);
      if (wave.name !== 'boss') setMusicRate(1 + i * 0.06);
    }

    while (this.spawnList.length && this.spawnList[0].time <= this.nightTime) {
      // король ждёт, пока отгремит гром и уйдёт темнота
      if (this.spawnList[0].type === 'king' && this.bossIntroTime < 3.6) break;
      this.spawnMouse(this.spawnList.shift().type);
    }
  }

  spawnMouse(type) {
    const mouse = new Mouse(this, type, Between(0, ROWS - 1));
    this.mice.push(mouse);
    if (type === 'king') {
      mouse.hp = mouse.maxHp = Math.round(this.levelInfo.kingHp * this.diff.kingHp);
      this.king = mouse;
      this.kingAppears();
    } else {
      mouse.hp = mouse.maxHp = Math.max(1, Math.round(mouse.hp * this.diff.mouseHp));
      playSound(this, 'squeak', 0.3);
    }
    if (type === 'miner' && !this.minerHintShown) {
      this.minerHintShown = true;
      this.minerTalkAt = this.nightTime;
      this.time.delayedCall(1500, () => this.minerSay(mouse));
      this.ballDemoTime = 9;
      const hint = this.add.text(WIDTH / 2, 236, '⛑ ' + t('miner_hint'), outlined(20, '#ffd34d', { fontStyle: 'bold', strokeThickness: 4 }))
        .setOrigin(0.5).setDepth(1003);
      this.tweens.add({ targets: hint, alpha: 0, delay: 6000, duration: 600, onComplete: () => hint.destroy() });
    }
    mouse.speed *= this.diff.mouseSpeed;
  }

  updateMice(delta) {
    for (const m of this.mice) if (!m.dead) m.update(delta);
    this.mice = this.mice.filter(m => !m.dead);
  }

  damageMouse(mouse, damage) {
    if (!mouse.hit(damage)) return;
    if (mouse === this.king) return this.kingDefeated();
    this.score += mouse.score;
    this.snow += this.diff.killSnow;
    this.stats.kills++;
    this.floatText(mouse.x, mouse.y - 20, `+${mouse.score}  +${this.diff.killSnow}❄`, '#ffe7a8');
    this.puff(mouse.x, mouse.y, 0xdddddd, 8);
    playSound(this, 'squeak');
    mouse.destroy();
  }

  mouseReachedTree(mouse) {
    mouse.destroy();
    playSound(this, 'tree');
    // tween от текущего размера/угла копился бы при каждой мыши - сбрасываем к исходным
    this.tweens.killTweensOf([this.star, this.tree]);
    this.star.setScale(this.starScale);
    this.tree.setAngle(0);

    if (this.lives - mouse.damage <= 0 && this.diff.shield && this.levelInfo.tutorial) {
      // обучение: звезда не отдаёт последнее сердце
      this.lives = Math.max(this.lives, 1);
      this.puff(this.star.x, this.star.y, 0xffe08a, 10);
      this.tweens.add({ targets: this.star, scale: this.starScale * 1.3, duration: 200, yoyo: true });
      if (!this.shieldShown) this.showBanner(t('star_shield'), 2);
      this.shieldShown = true;
      return;
    }
    this.lives = Math.max(0, this.lives - mouse.damage);
    this.floatText(this.tree.x, this.tree.y - 140, '-' + mouse.damage, '#ff5a5a');
    this.flashRed(0.25);
    this.cameras.main.shake(200, 0.006);
    this.tweens.add({ targets: this.tree, angle: 4, duration: 60, yoyo: true, repeat: 2 });
    this.mari.scare();
  }

  // ---------- таяние ----------
  updateMelting(dt) {
    const near = (b, x, y) => Distance.Between(b.x, b.y, x, y) < CELL * 1.5;
    const heaters = this.mice.filter(m => !m.running && !m.dead && (m.type === 'candle' || m.type === 'king'));
    let somethingMelts = false;

    for (const b of this.buildings) {
      // снег тает всегда понемногу; свеча или король рядом - в разы быстрее
      let speed = MELT_SPEED;
      b.melting = heaters.some(m => near(b, m.x, m.y));
      if (b.melting) speed = MELT_SPEED * CANDLE_MELT;
      for (const f of this.fires) {
        if (!near(b, f.x, f.y)) continue;
        speed += FIRE_MELT;
        b.melting = true;
      }
      b.hp -= speed * (1 + DAWN_MELT * this.nightPart()) * dt;
      somethingMelts ||= b.melting;
      const low = b.hp < b.maxHp * 0.3;
      if (low && !b.warned && b.hp > 0) this.floatText(b.x, b.y - 50, t('melting'), '#ff9a6a');
      b.warned = low;
    }

    this.steamTimer -= dt;
    if (!somethingMelts || this.steamTimer > 0) return;
    this.steamTimer = 0.25;
    playSound(this, 'melt', 0.3);
    for (const b of this.buildings) {
      if (!b.melting) continue;
      const steam = this.add.circle(b.x + Between(-12, 12), b.y - 20, 5, 0xffffff, 0.5).setDepth(940);
      this.tweens.add({ targets: steam, y: steam.y - 30, alpha: 0, scale: 2, duration: 900, onComplete: () => steam.destroy() });
      const drop = this.add.ellipse(b.x + Between(-14, 14), b.y + 4, 4, 7, 0x6ec6ff, 0.9).setDepth(b.y + 1);
      this.tweens.add({ targets: drop, y: drop.y + 22, alpha: 0, duration: 600, ease: 'Quad.easeIn', onComplete: () => drop.destroy() });
    }
  }

  cellOfX(x) {
    return Math.floor((x - GRID_X) / CELL);
  }

  // ---------- снежный ком: зажми клетку и тяни вправо ----------
  startBall(col, row) {
    if (col <= TREE_COL || this.grid[row][col]) return;
    if (this.snow < 1) return this.refuse(col, row, 'need_snow');
    const x = cellX(col), y = cellY(row);
    const radius = BALL_START_RADIUS;
    this.ball = {
      x, y, row, radius, traveled: 0, unpaid: 0, dragging: true, hitList: [],
      image: this.add.image(x, y, 'snowball').setDepth(y + 2).setScale(radius * 2 / 64)
    };
    this.snow -= 1;
  }

  // впереди кома постройка или край поля?
  ballBlocked(newX) {
    const front = newX + this.ball.radius * 0.6;
    if (front > GRID_X + COLS * CELL) return true;
    const col = this.cellOfX(front);
    return this.insideGrid(col, this.ball.row) && this.grid[this.ball.row][col] !== null;
  }

  dragBall(pointerX) {
    const { ball } = this;
    // шагами по 4px, чтобы не проскочить сквозь стену; каждые BALL_PIXELS_PER_SNOW px - 1 снег
    while (ball.x + 4 <= pointerX && !this.ballBlocked(ball.x + 4)) {
      if (ball.unpaid + 4 >= BALL_PIXELS_PER_SNOW) {
        if (this.snow <= 0) break;
        this.snow -= 1;
        ball.unpaid += 4 - BALL_PIXELS_PER_SNOW;
      } else {
        ball.unpaid += 4;
      }
      ball.x += 4;
      ball.traveled += 4;
      ball.radius = Math.min(BALL_MAX_RADIUS, BALL_START_RADIUS + ball.traveled / 8);
      playSound(this, 'roll', 0.4);
    }
  }

  releaseBall() {
    this.ball.dragging = false;
    this.ballDemoTime = 0;
    if (this.tutorialStep === 5) this.tutorialStep = 6;
  }

  updateBall(dt) {
    const { ball } = this;
    if (!ball) return;

    if (!ball.dragging) {
      const newX = ball.x + BALL_SPEED * dt;
      if (this.ballBlocked(newX)) return this.breakBall();
      ball.x = newX;
    }

    // каждую мышь в ряду бьём один раз, несколько подряд - комбо
    for (const m of this.mice) {
      if (m.dead || m.running || ball.hitList.includes(m)) continue;
      if (Math.abs(m.y - ball.y) > 30 || Math.abs(m.x - ball.x) > ball.radius + 16) continue;

      ball.hitList.push(m);
      const damage = Math.max(1, Math.floor(ball.radius / 4));
      const combo = ball.hitList.length;
      this.floatText(m.x, m.y - 30, String(damage), '#ffffff');
      m.stun = Math.max(m.stun, 0.5);
      playSound(this, 'hit');
      this.puff(m.x, m.y - 10, 0xffffff, 12);
      this.cameras.main.shake(90, 0.002 + 0.001 * Math.min(combo, 5));
      if (combo >= 2) this.comboText(m.x, m.y - 55, combo);
      const wasKing = m === this.king;
      this.damageMouse(m, damage);
      // ком худеет с каждым ударом, о короля разбивается
      ball.radius -= 4;
      if (wasKing || ball.radius < 8) return this.breakBall();
    }

    for (const b of this.barrels) {
      if (!b.dead && b.row === ball.row && Math.abs(b.x - ball.x) < ball.radius + 20) this.explodeBarrel(b);
    }

    ball.image.x = ball.x;
    ball.image.setScale(ball.radius * 2 / 64);
    ball.image.rotation += dt * 6;
    if (ball.x > GRID_X + COLS * CELL) this.breakBall();
  }

  breakBall() {
    const { ball } = this;
    this.puff(ball.x, ball.y, 0xffffff, 14);
    playSound(this, 'smash', 0.5);
    ball.image.destroy();
    this.ball = null;
  }

  // ---------- эффекты ----------
  // новая волна: темнеет, три удара барабана, справа горят глаза
  startWaveEffect(name) {
    const cam = this.cameras.main;
    playSound(this, 'wave', 0.5);
    this.showBanner(t('wave_n', name), 2.2, true);

    this.tweens.killTweensOf(this.darkness);
    this.darkness.fillAlpha = 0;
    this.tweens.add({ targets: this.darkness, fillAlpha: 0.5, duration: 350, yoyo: true, hold: 1600 });

    [0, 380, 760, 1200].forEach((delay, i) => this.time.delayedCall(delay, () => {
      if (this.gameOver) return;
      if (i < 3) return cam.shake(150, 0.006);
      cam.shake(500, 0.012);
      this.flashRed(0.45);
    }));
    this.showEyes(2.6);
  }

  showEyes(seconds) {
    for (let row = 0; row < ROWS; row++) {
      const y = cellY(row) - 6 + Between(-6, 6);
      const x = WIDTH - 22 + Between(-10, 6);
      const eyes = this.add.container(x, y, [
        this.add.circle(-5, 0, 3.5, 0xff1a1a),
        this.add.circle(5, 0, 3.5, 0xff1a1a),
        this.add.circle(0, 0, 14, 0xff0000, 0.15)
      ]).setDepth(985).setAlpha(0);
      const delay = Between(0, 700);
      this.tweens.add({ targets: eyes, alpha: 1, delay, duration: 250 });
      this.tweens.add({ targets: eyes, scaleY: 0.1, delay: delay + 700 + Between(0, 400), duration: 70, yoyo: true });
      this.tweens.add({ targets: eyes, alpha: 0, delay: seconds * 1000, duration: 500, onComplete: () => eyes.destroy() });
    }
  }

  flashRed(power) {
    this.tweens.killTweensOf(this.redFlash);
    this.redFlash.fillAlpha = power;
    this.tweens.add({ targets: this.redFlash, fillAlpha: 0, duration: 700 });
  }

  // молния мигает дважды
  flashLightning() {
    const { lightning } = this;
    playSound(this, 'thunder', 0.9);
    this.tweens.killTweensOf(lightning);
    lightning.fillAlpha = 0.85;
    this.tweens.add({
      targets: lightning, fillAlpha: 0, duration: 90,
      onComplete: () => {
        lightning.fillAlpha = 0.6;
        this.tweens.add({ targets: lightning, fillAlpha: 0, duration: 400 });
      }
    });
    this.cameras.main.shake(300, 0.01);
  }

  comboText(x, y, combo) {
    const size = Math.min(26 + combo * 4, 46);
    const label = this.add.text(x, y, `×${combo}!`, outlined(size, '#ffd34d', { fontStyle: 'bold', strokeThickness: 5 }))
      .setOrigin(0.5).setDepth(1004).setScale(0.3);
    this.tweens.add({ targets: label, scale: 1, duration: 150, ease: 'Back.easeOut' });
    this.tweens.add({ targets: label, y: y - 40, alpha: 0, duration: 700, delay: 350, onComplete: () => label.destroy() });
    if (combo >= 3) playSound(this, 'gold', 0.5);
  }

  barrelAt(col, row) {
    return this.barrels.some(b => !b.dead && b.col === col && b.row === row);
  }

  // взрыв снега с углём - всё вокруг замерзает
  explodeBarrel(barrel) {
    const { x, y } = barrel;
    barrel.dead = true;
    barrel.image.destroy();
    playSound(this, 'boom', 0.8);
    playSound(this, 'smash', 0.6);
    this.cameras.main.shake(300, 0.012);
    this.puff(x, y, 0x333333, 14);
    this.puff(x, y, 0xbfe6ff, 20);
    const ring = this.add.circle(x, y, 10).setStrokeStyle(4, 0xbfe6ff, 1).setDepth(970);
    this.tweens.add({ targets: ring, scale: FREEZE_RADIUS / 10, alpha: 0, duration: 450, onComplete: () => ring.destroy() });
    this.floatText(x, y - 40, t('frozen'), '#bfe6ff');
    for (const m of this.mice) {
      if (m.dead || m.running || Distance.Between(x, y, m.x, m.y) > FREEZE_RADIUS) continue;
      m.frozen = true;
      // короля морозит ненадолго
      m.stun = Math.max(m.stun, m === this.king ? 1.5 : FREEZE_TIME);
    }
  }

  // ---------- золотая метель ----------
  startBlizzard() {
    this.blizzardTime = BLIZZARD_TIME;
    this.showBanner(t('blizzard'), 2);
    playSound(this, 'tree', 0.6);
    this.tweens.killTweensOf(this.blizzardLight);
    this.tweens.add({ targets: this.blizzardLight, fillAlpha: 0.14, duration: 300 });
  }

  updateBlizzard(dt) {
    // особая снежинка - раз в волну
    if (this.magicTimer > 0 && !this.gameOver && (this.magicTimer -= dt) <= 0) {
      this.magicTimer = -1;
      const flake = new Snowflake(this, true);
      this.flakes.push(flake);
      playSound(this, 'gold', 0.6);
      this.floatText(Phaser.Math.Clamp(flake.image.x, 120, WIDTH - 120), 235, t('magic_flake'), '#ffd34d');
    }

    if (this.blizzardTime <= 0) return;
    this.blizzardTime -= dt;
    for (let i = 0; i < 2; i++) {
      const x = Between(GRID_X, GRID_X + COLS * CELL);
      const flake = this.add.circle(x, GRID_Y - 20, Between(2, 4), 0xffffff, 0.9).setDepth(975);
      this.tweens.add({
        targets: flake, x: x - 60, y: GRID_Y + Between(60, ROWS * CELL), alpha: 0, duration: 800,
        onComplete: () => flake.destroy()
      });
    }
    if (this.blizzardTime <= 0) {
      this.tweens.killTweensOf(this.blizzardLight);
      this.tweens.add({ targets: this.blizzardLight, fillAlpha: 0, duration: 500 });
    }
  }

  // ---------- супер-удар: рывок по самому людному ряду ----------
  // row - ряд под курсором (клавиша Q); без него - самый людный ряд
  useUlt(aimRow = null) {
    const nut = this.nutcracker;
    if (this.gameOver || this.ultCharge < ULT_CHARGE || nut.dashing || nut.toy) return;

    let bestRow = aimRow ?? Math.floor((nut.y - 16 - GRID_Y) / CELL);
    if (aimRow === null) {
      let bestCount = 0;
      for (let row = 0; row < ROWS; row++) {
        const count = this.mice.filter(m => !m.dead && !m.running && m.currentRow() === row).length;
        if (count > bestCount) [bestCount, bestRow] = [count, row];
      }
    }
    bestRow = Phaser.Math.Clamp(bestRow, 0, ROWS - 1);

    this.ultCharge = 0;
    const rowY = cellY(bestRow);
    nut.superAttack(rowY);
    playSound(this, 'slash', 1);
    playSound(this, 'repair', 0.6); // звон стали
    this.cameras.main.shake(250, 0.008);
    this.showBanner(t('ult_go'), 1.2);

    const line = this.add.rectangle(GRID_X, rowY - 14, COLS * CELL, 6, 0xffffff, 0.9).setOrigin(0, 0.5).setDepth(1005);
    line.scaleX = 0;
    this.tweens.add({ targets: line, scaleX: 1, duration: 450, ease: 'Quad.easeOut' });
    this.tweens.add({ targets: line, alpha: 0, duration: 400, delay: 450, onComplete: () => line.destroy() });
  }

  toggleSpeed() {
    if (this.gameOver) return;
    this.gameSpeed = 3 - this.gameSpeed;
    playSound(this, 'click');
  }

  // ---------- король ----------
  kingIsHere() {
    return this.king && !this.king.dead && !this.king.running;
  }

  kingSay(key) {
    if (!this.kingIsHere()) return;
    this.kingBubble?.destroy();
    this.kingBubble = this.add.text(this.king.x, this.king.y - 105, t(key), {
      fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: '#5a0010', backgroundColor: '#fff4e0'
    }).setOrigin(0.5, 1).setPadding(10, 6).setDepth(1003);
    this.kingBubble.timeLeft = BUBBLE_TIME;
    this.placeBubble();
  }

  // облачко над королём, но в пределах экрана
  placeBubble() {
    const bubble = this.kingBubble;
    const half = bubble.width / 2 + 8;
    bubble.x = Phaser.Math.Clamp(this.king.x, half, WIDTH - half);
    bubble.y = Math.max(this.king.y - 105, bubble.height + 4);
  }

  updateKingTalk(dt) {
    if (this.kingBubble) {
      this.kingBubble.timeLeft -= dt;
      if (this.kingBubble.timeLeft <= 0 || !this.kingIsHere()) {
        this.kingBubble.destroy();
        this.kingBubble = null;
      } else {
        this.placeBubble();
      }
    }
    if (!this.king || this.king.running || this.gameOver) return;
    if ((this.kingTalkTimer -= dt) > 0) return;
    this.kingTalkTimer = 7;
    this.kingSay(Phaser.Utils.Array.GetRandom(['king_say_1', 'king_say_3', 'king_say_4']));
  }

  // выход босса: музыка стихает, сердце стучит, гром
  startBossIntro() {
    this.bossIntroTime = 0;
    stopMusic();
    playSound(this, 'boss_intro', 0.6);
    this.showBanner(t('boss_near'), 2.5);
    this.tweens.killTweensOf(this.darkness);
    this.tweens.add({ targets: this.darkness, fillAlpha: 0.7, duration: 1000 });
    this.time.delayedCall(1100, () => this.flashLightning());
    this.time.delayedCall(2300, () => this.flashLightning());
    this.showEyes(4);
  }

  updateBossIntro(dt) {
    if (this.bossIntroTime < 0 || this.king) return;
    this.bossIntroTime += dt;
    // земля дрожит всё сильнее
    if (this.bossIntroTime > 0.5) this.cameras.main.shake(100, 0.0015 * this.bossIntroTime);
  }

  kingAppears() {
    const { king } = this;
    const cam = this.cameras.main;
    playSound(this, 'roar', 1);
    this.time.delayedCall(700, () => playMusic(this, 'boss_music'));
    cam.shake(900, 0.02);
    this.flashRed(0.6);
    this.showBanner(t('wave_boss'), 3.5, true);

    // темнота уходит, остаётся пульсирующий красный свет, пока король жив
    this.tweens.killTweensOf(this.darkness);
    this.tweens.add({ targets: this.darkness, fillAlpha: 0.15, duration: 1200 });
    this.bossLight = this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0x8a0010, 0).setDepth(979);
    this.tweens.add({ targets: this.bossLight, fillAlpha: 0.12, duration: 1200 });
    this.tweens.add({ targets: this.bossLight, fillAlpha: 0.05, duration: 1100, delay: 1200, yoyo: true, repeat: -1 });

    const normalScale = king.image.scaleX;
    king.image.setScale(0.1);
    this.tweens.add({ targets: king.image, scale: normalScale * 1.25, duration: 600, ease: 'Back.easeOut' });
    this.tweens.add({ targets: king.image, scale: normalScale, duration: 300, delay: 700 });
    this.puff(king.x, king.y, 0x222222, 24);
    playSound(this, 'squeak', 0.6);

    // виньетка и три удара литавр
    this.tweens.add({ targets: this.vignette, alpha: 0.6, duration: 800 });
    this.tweens.add({ targets: this.vignette, alpha: 0.3, duration: 900, delay: 800, yoyo: true, repeat: -1 });
    for (let i = 0; i < 3; i++) this.time.delayedCall(1300 + i * 380, () => playSound(this, 'boom', 0.5));
    this.kingTalkTimer = 7;
    this.time.delayedCall(1500, () => this.kingSay('king_say_1'));
  }

  // король поджигает случайную постройку (или клетку, если строить нечего)
  updateKing(dt) {
    if (!this.king || this.king.running || this.gameOver) return;
    if ((this.kingFireTimer -= dt) > 0) return;
    this.kingFireTimer = KING_FIRE_EVERY;

    const target = this.buildings.length
      ? Phaser.Utils.Array.GetRandom(this.buildings)
      : { x: cellX(Between(1, COLS - 2)), y: cellY(Between(0, ROWS - 1)) };
    const { x, y } = target;
    const glow = this.add.circle(x, y, CELL * 1.5, 0xff6a1a, 0.25).setDepth(1);
    const flame = this.add.image(x, y - 10, 'candle').setScale(1.3).setDepth(y + 3);
    this.fires.push({ x, y, time: FIRE_TIME, glow, flame });
    this.mari.scare();
    this.kingSay('king_say_2');
    playSound(this, 'boom');
    this.cameras.main.shake(200, 0.005);
  }

  updateFires(dt) {
    for (const f of this.fires) {
      f.time -= dt;
      f.flame.setScale(1.2 + Math.sin(this.nightTime * 20) * 0.1);
      if (f.time > 0) continue;
      f.glow.destroy();
      f.flame.destroy();
    }
    this.fires = this.fires.filter(f => f.time > 0);
  }

  kingDefeated() {
    const { king } = this;
    this.score += king.score;
    this.floatText(king.x, king.y - 60, '+' + king.score, '#ffe7a8');
    for (const m of this.mice) m.running = true;
    this.spawnList = [];
    this.showBanner(t('king_runs'), 2.5);
    this.removeBossLight();
    playSound(this, 'smash');
    this.cameras.main.shake(400, 0.01);
    this.endGame(true);
  }

  removeBossLight() {
    this.tweens.killTweensOf(this.vignette);
    this.tweens.add({ targets: this.vignette, alpha: 0, duration: 1000 });
    const light = this.bossLight;
    if (!light) return;
    this.bossLight = null;
    this.tweens.killTweensOf(light);
    this.tweens.add({ targets: light, fillAlpha: 0, duration: 1000, onComplete: () => light.destroy() });
    this.tweens.killTweensOf(this.darkness);
    this.tweens.add({ targets: this.darkness, fillAlpha: 0, duration: 1000 });
  }

  // ---------- конец партии ----------
  endGame(win) {
    if (this.gameOver) return;
    Object.assign(this, { gameOver: true, gameSpeed: 1, win, endTimer: 0, cartMode: false });
    this.hintBox.setVisible(false);
    this.hintText.setVisible(false);

    if (!win) {
      this.showBanner(t('lose_title'), 3);
      stopMusic();
      playSound(this, 'lose');
      this.tweens.add({ targets: this.star, alpha: 0, y: this.star.y + 40, duration: 800 });
      this.nutcracker.fall();
      this.mari.lose();
      return;
    }

    // бонус за каждую жизнь ёлки и за остаток снега
    this.score += this.lives * 50 + Math.floor(this.snow / 5);
    if (!this.king?.running) this.showBanner(t('dawn'), 3);
    playSound(this, 'win');
    playMusic(this, 'win_music');
    for (const m of this.mice) m.running = true;
    // рассвет: небо теплеет, Щелкунчик снова игрушка, на ёлке снежинка
    this.removeBossLight();
    const sunrise = this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0xffb380, 0).setDepth(990);
    this.tweens.add({ targets: sunrise, fillAlpha: 0.25, duration: 2000 });
    this.nutcracker.becomeToy();
    this.star.setTexture('snowflake');
    this.mari.win();
  }

  // ---------- вагонетка Мари ----------
  toggleCartMode() {
    if (this.gameOver) return;
    const say = (text, color) => this.floatText(this.cartBox.x, 150, text, color);
    if (this.cartMode) {
      this.cartMode = false;
    } else if (this.cart || this.cartCooldown > 0) {
      say(t('cart_wait', Math.ceil(this.cartCooldown)), '#bfe3ff');
      this.whereIsCart();
      return playSound(this, 'deny');
    } else if (this.snow < CART_PRICE) {
      say(t('need_snow'), '#9fd0ff');
      return playSound(this, 'deny');
    } else {
      this.cartMode = true;
    }
    playSound(this, 'click');
  }

  // «Мари, где вагонетка?!» - «Где? Где? В Караганде!»; новый диалог, только когда старый закончился
  whereIsCart() {
    if (this.cartTalk?.some(b => b.active)) return;
    this.cartTalk = [
      this.speech(this.nutcracker.image, t('cart_where'), '#3a1a00', 0),
      this.speech(this.mari.image, t('cart_karaganda'), '#5a0040', 1.1)
    ];
  }

  // облачко над головой героя; едет за ним, пока висит
  speech(who, text, color, delay) {
    const bubble = this.add.text(0, 0, text, {
      fontFamily: FONT, fontSize: '17px', fontStyle: 'bold', color, backgroundColor: '#fff4e0'
    }).setOrigin(0.5, 1).setPadding(10, 6).setDepth(1003).setVisible(false);
    const half = bubble.width / 2 + 8;
    const follow = () => {
      if (!bubble.visible) return;
      if (!who.active) return bubble.destroy();   // мышь пропала - и реплика с ней
      bubble.setPosition(Phaser.Math.Clamp(who.x, half, WIDTH - half),
        Math.max(who.y - who.displayHeight * who.originY - 6, bubble.height + 4));
    };
    this.events.on('update', follow);
    bubble.once('destroy', () => this.events.off('update', follow));
    this.time.delayedCall(delay * 1000, () => {
      if (!bubble.active) return;
      bubble.setVisible(true).setScale(0.6);
      follow();
      this.tweens.add({ targets: bubble, scale: 1, duration: 180, ease: 'Back.Out' });
      playSound(this, 'click');
    });
    this.time.delayedCall((delay + BUBBLE_TIME) * 1000, () => bubble.destroy());
    return bubble;
  }

  // «Все тормозок взяли?» - шахтёрский обед с собой
  minerSay(mouse) {
    if (this.gameOver || mouse.dead || mouse.running) return;
    this.minerTalkAt = this.nightTime;
    this.speech(mouse.image, t('miner_lunch'), '#3a2a00', 0);
  }

  launchCart(row) {
    this.cartMode = false;
    this.snow -= CART_PRICE;
    const y = cellY(row);
    this.mari.push(y);
    this.cart = {
      x: GRID_X + CELL + 20, y, row, hits: [],
      wait: 0.3,          // Мари сначала встаёт за вагонетку, потом толкает
      rumble: 0,
      image: this.add.image(GRID_X + CELL + 20, y + 24, 'cart').setOrigin(0.5, 1).setScale(0.95).setDepth(y + 24)
    };
    playSound(this, 'build');
    // иногда, не каждый раз: Караганда - родина Головкина
    if (Math.random() < 0.4) this.time.delayedCall(400, () => this.mariSay('cart_uppercut'));
  }

  // реплика Мари; пока висит прошлая - молчит
  mariSay(key, delay = 0) {
    if (this.gameOver || this.cartTalk?.some(b => b.active) || this.mariBubble?.active) return;
    this.mariBubble = this.speech(this.mari.image, t(key), '#5a0040', delay);
  }

  updateCart(dt) {
    const { cart } = this;
    if (!cart) {
      this.cartCooldown = Math.max(0, this.cartCooldown - dt);
      return;
    }
    if ((cart.wait -= dt) > 0) return;

    cart.x += CART_SPEED * dt;
    // трясётся на шпалах; без поворота - в Phaser 4 повёрнутый спрайт с depth режется
    cart.image.setPosition(cart.x, cart.y + 24 + Between(-2, 1));
    if ((cart.rumble -= dt) <= 0) {
      cart.rumble = 0.12;
      playSound(this, 'roll', 0.6);
      this.puff(cart.x - 30, cart.y + 20, 0xffffff, 2);   // снег сыплется
      this.puff(cart.x - 22, cart.y + 24, 0xffd34d, 1);   // искры из-под колёс
    }

    // сбивает каждую мышь в ряду один раз; свои постройки не трогает
    for (const m of this.mice) {
      if (m.dead || m.running || cart.hits.includes(m)) continue;
      if (Math.abs(m.y - cart.y) > 30 || Math.abs(m.x - cart.x) > 44) continue;
      cart.hits.push(m);
      playSound(this, 'smash', 0.6);
      this.cameras.main.shake(120, 0.006);
      this.puff(m.x, m.y - 10, 0xffffff, 12);
      if (m === this.king) {
        m.stun = Math.max(m.stun, 1);
        this.floatText(m.x, m.y - 80, String(CART_KING_DAMAGE), '#ffe7a8');
        this.damageMouse(m, CART_KING_DAMAGE);
        // король хвастается, Мари ставит его на место
        if (!m.dead) {
          this.kingSay('king_champion');
          this.mariBubble?.destroy();
          // отвечает королю всегда, даже если ещё висит диалог про Караганду
          this.cartTalk?.[1]?.destroy();
          this.mariBubble = this.speech(this.mari.image, t(Math.random() < 0.5 ? 'mari_gena_1' : 'mari_gena_2'), '#5a0040', 0.9);
        }
      } else {
        this.damageMouse(m, m.hp);
      }
      if (cart.hits.length >= 2) this.comboText(m.x, m.y - 55, cart.hits.length);
    }

    if (cart.x > WIDTH + 60) {
      cart.image.destroy();
      this.cart = null;
      this.cartCooldown = CART_COOLDOWN;
    }
  }

  // ---------- пауза ----------
  // Esc сначала отменяет начатый ком/постройку и только потом ставит паузу
  onEsc() {
    if (this.pauseBox) return this.togglePause();
    if (this.cartMode) {
      this.cartMode = false;
      return;
    }
    if (this.ball?.dragging) return this.releaseBall();
    if (this.pressCell) {
      this.pressCell = null;
      return;
    }
    this.togglePause();
  }

  togglePause() {
    if (this.gameOver) return;
    this.paused = !this.paused;
    this.time.paused = this.paused;
    if (!this.paused) {
      this.tweens.resumeAll();
      this.pauseBox.destroy();
      this.pauseBox = null;
      return;
    }
    this.tweens.pauseAll();
    this.pressCell = null;
    const cx = WIDTH / 2, cy = HEIGHT / 2;
    const button = (y, text, color, onClick) => this.add.text(cx, y, text, {
      fontFamily: FONT, fontSize: '24px', color: '#ffffff', backgroundColor: color
    }).setOrigin(0.5).setPadding(24, 10).setInteractive({ useHandCursor: true }).on('pointerdown', () => {
      playSound(this, 'click');
      onClick();
    });
    this.pauseBox = this.add.container(0, 0, [
      this.add.rectangle(cx, cy, WIDTH, HEIGHT, 0x000000, 0.6).setInteractive(),
      this.add.text(cx, cy - 110, t('pause'), outlined(40, '#ffe7a8', { fontStyle: 'bold', strokeThickness: 5 })).setOrigin(0.5),
      button(cy - 20, t('resume'), '#2a7a4a', () => this.togglePause()),
      button(cy + 50, t('quit_menu'), '#8a2a3a', () => {
        stopMusic();
        this.scene.start('Menu');
      }),
      this.add.text(cx, cy + 105, t('quit_warn'), outlined(15, '#ffb3b3')).setOrigin(0.5)
    ]).setDepth(3000);
  }

  // ---------- мышь / палец ----------
  onPointerDown(pointer) {
    if (this.gameOver || this.paused) return;
    const { x, y } = pointer;
    const pointerRow = Math.floor((y - GRID_Y) / CELL);
    if (this.cartMode && y >= GRID_Y && pointerRow < ROWS) return this.launchCart(pointerRow);
    // в небе снежинку можно просто ткнуть - удобно на телефоне
    if (y < GRID_Y) return void this.collectFlakeNear(x, y, 24);

    const nut = this.nutcracker;
    const ultReady = this.ultCharge >= ULT_CHARGE && !nut.dashing && !nut.toy;
    if (ultReady && Distance.Between(x, y, nut.x, nut.y - 40) < 45) return this.useUlt();

    const col = this.cellOfX(x);
    const row = Math.floor((y - GRID_Y) / CELL);
    if (!this.insideGrid(col, row)) return;
    const building = this.grid[row][col];
    if (building) return this.repair(building);
    this.pressCell = { col, row, x };
  }

  onPointerMove(pointer) {
    if (this.gameOver || this.paused) return;
    // зажали клетку и потянули вправо - пошёл ком
    if (this.pressCell && !this.ball && pointer.isDown && pointer.x - this.pressCell.x > 16) {
      this.startBall(this.pressCell.col, this.pressCell.row);
      this.pressCell = null;
    }
    if (this.ball?.dragging) this.dragBall(pointer.x);
  }

  onPointerUp() {
    if (this.paused) return;
    if (this.ball?.dragging) this.releaseBall();
    else if (this.pressCell && !this.gameOver) this.build(this.selectedTool, this.pressCell.col, this.pressCell.row);
    this.pressCell = null;
  }

  drawHover() {
    const hover = this.hover.clear();
    if (this.gameOver || this.ball) return;
    const { worldX, worldY } = this.input.activePointer;
    const col = this.cellOfX(worldX);
    const row = Math.floor((worldY - GRID_Y) / CELL);
    if (this.cartMode) {
      // все ряды подсвечены слабо, ряд под курсором - ярко
      for (let r = 0; r < ROWS; r++) {
        const on = r === row && worldY >= GRID_Y;
        hover.fillStyle(0xffd34d, on ? 0.28 : 0.07).fillRect(GRID_X, GRID_Y + r * CELL + 3, COLS * CELL, CELL - 6);
      }
      return;
    }
    if (worldY < GRID_Y || !this.insideGrid(col, row)) return;

    const x = GRID_X + col * CELL;
    const y = GRID_Y + row * CELL;
    const building = this.grid[row][col];
    if (building) {
      hover.lineStyle(2, 0x6ec6ff, 1).strokeRect(x + 2, y + 2, CELL - 4, CELL - 4);
      if (building.type === 'snowman') hover.lineStyle(1, 0x6ec6ff, 0.5).strokeCircle(building.x, building.y, SNOWMAN_RANGE);
      return;
    }
    const price = PRICE[this.selectedTool] ?? SNOWMAN_PRICE;
    const bad = this.snow < price || col <= TREE_COL || col >= SPAWN_COL || this.isIce(col, row) || this.barrelAt(col, row);
    hover.fillStyle(bad ? 0xff5a5a : 0x4cd97b, 0.25).fillRect(x + 2, y + 2, CELL - 4, CELL - 4);
    if (this.selectedTool === 'snowman') hover.lineStyle(1, 0xffffff, 0.4).strokeCircle(x + CELL / 2, y + CELL / 2, SNOWMAN_RANGE);
  }

  // ---------- главный цикл ----------
  update(time, delta) {
    if (this.paused) return;
    // после подвисшей вкладки не прыгаем вперёд; 2× - просто два шага за кадр
    delta = Math.min(delta, 50);
    if (!this.gameOver) {
      const { worldX, worldY } = this.input.activePointer;
      this.collectFlakeNear(worldX, worldY, FLAKE_HOVER_RADIUS);
    }
    this.step(delta);
    if (this.gameSpeed === 2 && !this.gameOver) this.step(delta);
  }

  step(delta) {
    const dt = delta / 1000;

    if (!this.gameOver) {
      this.nightTime += dt * this.diff.speed;
      this.playTime += dt;
      this.updateWaves();
      if (!this.nutcracker.dashing) this.ultCharge = Math.min(ULT_CHARGE, this.ultCharge + dt);
    }
    this.updateBlizzard(dt);
    this.updateKingTalk(dt);
    this.updateFlakes(dt, delta);
    this.updateMelting(dt);
    this.updateMice(delta);
    this.nutcracker.update(dt);
    this.mari.update(dt);
    this.updateBossIntro(dt);
    this.updateKing(dt);
    this.updateFires(dt);
    this.updateBuildings(dt);
    this.updateSnowballs(dt);
    this.updateBall(dt);
    this.updateCart(dt);
    // обычные мыши болтают: каждая реплика раз за уровень, после диалога про вагонетку
    const line = MOUSE_LINES[this.mouseLine];
    if (line && this.nightTime > line.at) {
      const mouse = this.mice.find(m => m.type === 'mouse' && !m.dead && !m.running && m.x < WIDTH - 80);
      if (mouse) {
        this.mouseLine++;
        this.speech(mouse.image, t(line.key), '#3a2a00', 0);
      }
    }
    // второй раз - в середине ночи, но не сразу после первого
    if (!this.minerMidTalk && this.nightPart() >= 0.5 && this.nightTime - this.minerTalkAt > 15) {
      const miner = this.mice.find(m => m.type === 'miner' && !m.dead && !m.running && m.x < WIDTH - 60);
      if (miner) {
        this.minerMidTalk = true;
        this.minerSay(miner);
      }
    }
    this.updateTutorial(dt);
    this.updateHud();
    this.drawHover();

    if (!this.gameOver) {
      if (this.lives <= 0) this.endGame(false);
      else if (this.nightTime >= this.levelInfo.dawn) this.endGame(true);
      return;
    }
    if ((this.endTimer += dt) <= 3) return;
    const { win, score, lives, level, stats: { kills, flakes, built } } = this;
    this.scene.start('Result', { win, score, kills, flakes, built, lives, time: Math.floor(this.playTime), level });
  }
}

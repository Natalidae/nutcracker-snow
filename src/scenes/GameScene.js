import Phaser from 'phaser';
import { FONT, WIDTH, HEIGHT } from '../config.js';
import {
  CELL, COLS, ROWS, GRID_X, GRID_Y, TREE_COL, SPAWN_COL,
  FLAKE_EVERY, MAX_FLAKES, FLAKE_CATCH_RADIUS,
  SNOWMAN_PRICE, SNOWMAN_RANGE, SNOWMAN_RELOAD, SNOWMAN_DAMAGE, SNOWBALL_SPEED,
  WALL_PRICE, REPAIR_PRICE, REPAIR_HP,
  MELT_SPEED, CANDLE_MELT,
  BALL_PIXELS_PER_SNOW, BALL_START_RADIUS, BALL_MAX_RADIUS, BALL_SPEED,
  KING_FIRE_EVERY, FIRE_TIME, FIRE_MELT,
  LEVELS, DIFFICULTIES,
  ULT_CHARGE, BLIZZARD_TIME, FREEZE_TIME, FREEZE_RADIUS
} from '../config.js';
import { getDifficulty } from '../difficulty.js';
import { t } from '../i18n.js';
import { playSound, playMusic, stopMusic, toggleSound, setMusicRate } from '../sound.js';
import Snowflake from '../objects/Snowflake.js';
import Building from '../objects/Building.js';
import Mouse from '../objects/Mouse.js';
import Nutcracker from '../objects/Nutcracker.js';
import Mari from '../objects/Mari.js';

const NO_PATH = 999;

// ---------- Сцена 2: игра ----------
export default class GameScene extends Phaser.Scene {
  constructor() {
    super('Game');
  }

  // какой уровень играем (приходит из меню или с экрана результата)
  init(data) {
    this.level = 1;
    if (data && data.level) this.level = data.level;
  }

  create() {
    // настройки уровня: волны, лёд, снег на старте
    this.levelInfo = LEVELS[this.level - 1];
    this.waves = this.levelInfo.waves;
    // сложность из настроек
    this.diff = DIFFICULTIES[getDifficulty()];

    // состояние партии
    this.nightTime = 0;
    this.playTime = 0; // настоящие секунды игры (ночь может идти быстрее)
    this.snow = this.levelInfo.startSnow + this.diff.snow;
    this.lives = this.diff.lives;
    this.maxLives = this.diff.lives;
    this.score = 0;
    this.selectedTool = 'snowman';
    this.gameOver = false;
    this.endTimer = 0;
    this.win = false;
    this.stats = { flakes: 0, kills: 0, built: 0 };

    this.flakes = [];
    this.flakeTimer = 0.3;
    this.buildings = [];
    this.mice = [];
    this.snowballs = [];
    this.fires = [];
    this.ball = null;
    this.pressCell = null;
    this.king = null;
    this.kingFireTimer = KING_FIRE_EVERY;
    this.waveIndex = -1;
    this.tutorialStep = 1;
    if (!this.levelInfo.tutorial) this.tutorialStep = 7; // на 2 и 3 уровне без обучения
    this.tutorialTimer = 0;
    this.steamTimer = 0;
    this.bossIntroTime = -1; // сколько секунд идёт выход босса (-1 = ещё не начался)
    this.bossLight = null;   // красный свет на поле, пока жив король
    this.gameSpeed = 1;      // 1 - обычно, 2 - ускорение (кнопка 2×)
    this.ultCharge = 0;      // шкала супер-удара Щелкунчика
    this.blizzardTime = 0;   // сколько ещё идёт золотая метель
    this.magicTimer = -1;    // когда упадёт особая снежинка (-1 = в этой волне уже была)
    this.kingTalkTimer = 3;  // когда король снова что-то крикнет
    this.kingBubble = null;  // облачко с репликой короля

    // список всех мышей уровня по времени выхода
    // на лёгкой сложности часть мышей не выпускаем
    this.spawnList = [];
    let count = 0;
    for (let i = 0; i < this.waves.length; i++) {
      for (let j = 0; j < this.waves[i].mice.length; j++) {
        const m = this.waves[i].mice[j];
        if (m.type !== 'king') {
          count++;
          if (this.diff.skip > 0 && count % this.diff.skip === 0) continue;
        }
        this.spawnList.push(m);
      }
    }
    this.spawnList.sort(function (a, b) { return a.time - b.time; });

    // фон
    this.add.image(WIDTH / 2, HEIGHT / 2, 'bg').setDepth(-10);

    // сетка: grid[row][col] = постройка или null
    this.grid = [];
    this.tiles = [];
    for (let row = 0; row < ROWS; row++) {
      this.grid.push([]);
      this.tiles.push([]);
      for (let col = 0; col < COLS; col++) {
        this.grid[row].push(null);
        // подложки под клетками нет: всё стоит прямо на снегу фона.
        // Картинка только у льда
        let tile = null;
        if (this.isIce(col, row)) {
          tile = this.add.image(GRID_X + col * CELL + CELL / 2, GRID_Y + row * CELL + CELL / 2, 'tile_ice');
          tile.setDepth(-5);
        }
        this.tiles[row].push(tile);
      }
    }

    // сетка: тонкие, еле заметные белые линии
    const lines = this.add.graphics().setDepth(-6);
    lines.lineStyle(1, 0xffffff, 0.1);
    for (let col = 0; col <= COLS; col++) {
      lines.lineBetween(GRID_X + col * CELL, GRID_Y, GRID_X + col * CELL, GRID_Y + ROWS * CELL);
    }
    for (let row = 0; row <= ROWS; row++) {
      lines.lineBetween(GRID_X, GRID_Y + row * CELL, GRID_X + COLS * CELL, GRID_Y + row * CELL);
    }

    // лёд: голубая рамка, чтобы клетки льда было хорошо видно на снегу
    const iceFrame = this.add.graphics().setDepth(-4);
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        if (!this.isIce(col, row)) continue;
        iceFrame.lineStyle(2, 0xdff4ff, 0.85);
        iceFrame.strokeRect(GRID_X + col * CELL + 2, GRID_Y + row * CELL + 2, CELL - 4, CELL - 4);
      }
    }
    // бочки с углём (пасхалка к Караганде): ком в бочку - взрыв и заморозка
    this.barrels = [];
    for (let i = 0; i < this.levelInfo.barrels.length; i++) {
      const b = this.levelInfo.barrels[i];
      const x = GRID_X + b.col * CELL + CELL / 2;
      const y = GRID_Y + b.row * CELL + CELL / 2;
      const image = this.add.image(x, y + 24, 'barrel').setOrigin(0.5, 1).setScale(0.62).setDepth(y + 24);
      this.barrels.push({ col: b.col, row: b.row, x: x, y: y, image: image, dead: false });
    }

    this.pathDots = this.add.graphics().setDepth(-4);
    this.distance = this.countDistance(-1, -1);
    this.showPath();

    // ёлка со звездой и Щелкунчик
    const treeX = GRID_X + CELL / 2;
    const treeBottom = GRID_Y + 5 * CELL;
    const treeScale = 1.1;
    this.tree = this.add.image(treeX, treeBottom, 'tree_nostar').setOrigin(0.5, 1).setScale(treeScale).setDepth(treeBottom);
    // звезда: центр звезды на картинке ёлки - 16 пикселей от верха (высота 249)
    this.star = this.add.image(treeX, treeBottom - 249 * treeScale + 16 * treeScale, 'star').setScale(treeScale * 1.2).setDepth(treeBottom + 1);
    // Щелкунчик стоит рядом с ёлкой и сам бегает драться
    this.nutcracker = new Nutcracker(this, GRID_X + CELL * 1.6, GRID_Y + 3 * CELL + 50);
    // Мари стоит у основания ёлки слева, не на клетках для построек
    this.mari = new Mari(this, 36, treeBottom + 34);

    // слои для страшных эффектов (под интерфейсом)
    this.darkness = this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0x000000, 0).setDepth(980);
    this.redFlash = this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0xb00010, 0).setDepth(981);
    this.lightning = this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0xe8f0ff, 0).setDepth(982);
    this.blizzardLight = this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0xbfe6ff, 0).setDepth(978);

    // красная виньетка по краям экрана (когда выходит король).
    // Рисуем один раз на canvas: в середине прозрачно, к краям красное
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

    // подсветка клетки под мышкой
    this.hover = this.add.graphics().setDepth(2);

    this.createHud();

    // управление
    this.input.on('pointerdown', (pointer) => this.onPointerDown(pointer));
    this.input.on('pointermove', (pointer) => this.onPointerMove(pointer));
    this.input.on('pointerup', (pointer) => this.onPointerUp(pointer));
    this.input.keyboard.on('keydown-F', () => this.catchFlake());
    this.input.keyboard.on('keydown-ONE', () => this.selectTool('snowman'));
    this.input.keyboard.on('keydown-TWO', () => this.selectTool('wall'));
    this.input.keyboard.on('keydown-M', () => toggleSound(this));
    this.input.keyboard.on('keydown-Q', () => this.useUlt());
    this.input.keyboard.on('keydown-SPACE', () => this.toggleSpeed());
    this.input.keyboard.on('keydown-ESC', () => {
      stopMusic();
      this.scene.start('Menu');
    });

    playMusic(this, 'music');
  }

  // =====================================================
  //  ИНТЕРФЕЙС
  // =====================================================
  createHud() {
    const style = { fontFamily: FONT, fontSize: '16px', color: '#ffffff', stroke: '#0b1d3a', strokeThickness: 3 };

    // снег - главная валюта
    this.add.rectangle(8, 8, 236, 84, 0x050f24, 0.65).setOrigin(0, 0).setDepth(1000);
    this.add.image(32, 32, 'snowflake').setDepth(1001);
    this.snowText = this.add.text(54, 14, '0', { fontFamily: FONT, fontSize: '30px', fontStyle: 'bold', color: '#ffffff' }).setDepth(1001);
    this.add.text(54, 50, t('currency'), { fontFamily: FONT, fontSize: '14px', color: '#bfe3ff' }).setDepth(1001);
    this.add.text(54, 68, t('press_f'), { fontFamily: FONT, fontSize: '14px', color: '#ffe7a8' }).setDepth(1001);

    // жизни ёлки - сердечки
    this.hearts = [];
    let heartStep = 28;
    if (this.maxLives > 5) heartStep = 22; // много жизней - сердечки теснее
    for (let i = 0; i < this.maxLives; i++) {
      const heart = this.add.image(24 + i * heartStep, 112, 'heart').setScale(0.75).setDepth(1001);
      this.hearts.push(heart);
    }

    // шкала супер-удара Щелкунчика
    this.add.rectangle(8, 130, 236, 42, 0x050f24, 0.65).setOrigin(0, 0).setDepth(1000);
    this.ultText = this.add.text(16, 134, '', { fontFamily: FONT, fontSize: '13px', color: '#ffe7a8' }).setDepth(1001);
    this.add.rectangle(16, 155, 220, 9, 0x000000, 0.5).setOrigin(0, 0).setDepth(1000);
    this.ultBar = this.add.rectangle(16, 155, 0, 9, 0xbfe3ff).setOrigin(0, 0).setDepth(1001);

    // кнопка ускорения 1× / 2× (или пробел)
    this.speedButton = this.add.text(WIDTH - 90, 150, '', {
      fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: '#ffffff', backgroundColor: '#1c2b4a'
    }).setOrigin(0.5).setPadding(10, 4).setDepth(1001).setInteractive({ useHandCursor: true });
    this.speedButton.on('pointerdown', () => this.toggleSpeed());
    this.add.text(WIDTH - 90, 174, t('speed_key'), { fontFamily: FONT, fontSize: '11px', color: '#9fb8ff' }).setOrigin(0.5, 0).setDepth(1001);

    // волна и таймер до рассвета
    const cx = WIDTH / 2;
    this.waveText = this.add.text(cx, 12, '', { fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#ffe7a8', stroke: '#0b1d3a', strokeThickness: 4 })
      .setOrigin(0.5, 0).setDepth(1001);
    this.add.rectangle(cx - 100, 42, 200, 10, 0x000000, 0.5).setOrigin(0, 0).setDepth(1000);
    this.dawnBar = this.add.rectangle(cx - 100, 42, 0, 10, 0xffb347).setOrigin(0, 0).setDepth(1001);
    this.dawnText = this.add.text(cx, 56, '', style).setOrigin(0.5, 0).setDepth(1001);

    // счёт и звук
    this.scoreText = this.add.text(WIDTH - 48, 12, '', style).setOrigin(1, 0).setDepth(1001);
    const soundButton = this.add.text(WIDTH - 10, 8, '🔊', { fontFamily: FONT, fontSize: '22px' }).setOrigin(1, 0).setDepth(1001)
      .setInteractive({ useHandCursor: true });
    soundButton.on('pointerdown', () => toggleSound(this));
    this.soundButton = soundButton;

    // кнопки построек
    this.toolButtons = [];
    this.makeToolButton('snowman', 'snowman', SNOWMAN_PRICE, '1', WIDTH - 130, 0.38);
    this.makeToolButton('wall', 'snow_wall', WALL_PRICE, '2', WIDTH - 50, 0.5);
    this.add.text(cx, 206, t('tool_hint'), { fontFamily: FONT, fontSize: '12px', color: '#dfe8ff', stroke: '#0b1d3a', strokeThickness: 3 })
      .setOrigin(0.5).setDepth(1001);

    // подсказка обучения
    this.hintBox = this.add.rectangle(cx, 150, 640, 64, 0x050f24, 0.75).setDepth(1000).setStrokeStyle(2, 0xffe7a8);
    this.hintText = this.add.text(cx, 150, '', {
      fontFamily: FONT, fontSize: '17px', color: '#ffffff', align: 'center', wordWrap: { width: 610 }
    }).setOrigin(0.5).setDepth(1001);

    // большая надпись посередине
    this.bannerText = this.add.text(cx, 330, '', {
      fontFamily: FONT, fontSize: '52px', fontStyle: 'bold', color: '#ffe7a8', stroke: '#0b1d3a', strokeThickness: 6, align: 'center'
    }).setOrigin(0.5).setDepth(1002).setAlpha(0);
  }

  makeToolButton(tool, image, price, key, x, scale) {
    const box = this.add.rectangle(x, 100, 70, 70, 0x050f24, 0.7).setDepth(1000).setInteractive({ useHandCursor: true });
    this.add.image(x, 92, image).setScale(scale).setDepth(1001);
    this.add.text(x - 30, 68, key, { fontFamily: FONT, fontSize: '13px', color: '#9fb8ff' }).setDepth(1001);
    const priceText = this.add.text(x, 122, price + ' ❄', { fontFamily: FONT, fontSize: '14px', color: '#ffffff', stroke: '#0b1d3a', strokeThickness: 3 })
      .setOrigin(0.5).setDepth(1001);
    box.on('pointerdown', () => this.selectTool(tool));
    this.toolButtons.push({ tool: tool, box: box, price: price, priceText: priceText });
  }

  selectTool(tool) {
    this.selectedTool = tool;
    playSound(this, 'click');
  }

  updateHud() {
    this.snowText.setText(String(this.snow));
    for (let i = 0; i < this.hearts.length; i++) {
      this.hearts[i].setAlpha(i < this.lives ? 1 : 0.2);
    }

    let waveName = t('tutorial');
    if (!this.levelInfo.tutorial) waveName = t('first_mice'); // на 2 и 3 уровне обучения нет
    if (this.waveIndex > 0) waveName = t('wave_n', this.waveIndex);
    if (this.bossIntroTime >= 0) waveName = t('wave_boss');
    if (this.gameOver && this.win) waveName = t('dawn');
    this.waveText.setText(t('level_n', this.level) + '  ·  ' + waveName);

    const dawn = this.levelInfo.dawn;
    let left = (dawn - this.nightTime) / this.diff.speed; // в настоящих секундах
    if (left < 0) left = 0;
    const min = Math.floor(left / 60);
    let sec = Math.floor(left % 60);
    if (sec < 10) sec = '0' + sec;
    this.dawnText.setText(t('hud_dawn') + ' ' + min + ':' + sec);
    this.dawnBar.width = 200 * Math.min(1, this.nightTime / dawn);

    // супер-удар
    this.ultBar.width = 220 * Math.min(1, this.ultCharge / ULT_CHARGE);
    if (this.ultCharge >= ULT_CHARGE) {
      this.ultBar.fillColor = 0xffd34d;
      this.ultText.setText('⚔ ' + t('ult_ready'));
    } else {
      this.ultBar.fillColor = 0xbfe3ff;
      this.ultText.setText('⚔ ' + t('ult'));
    }
    this.speedButton.setText('⏩ ' + this.gameSpeed + '×');
    if (this.gameSpeed === 2) this.speedButton.setBackgroundColor('#7a4ad8');
    else this.speedButton.setBackgroundColor('#1c2b4a');

    this.scoreText.setText(t('hud_score') + ': ' + this.score);
    this.soundButton.setText(this.sound.mute ? '🔇' : '🔊');

    for (let i = 0; i < this.toolButtons.length; i++) {
      const b = this.toolButtons[i];
      if (b.tool === this.selectedTool) b.box.setStrokeStyle(3, 0xffe7a8);
      else b.box.setStrokeStyle(1, 0x4a6fd8);
      b.priceText.setColor(this.snow >= b.price ? '#ffffff' : '#ff8a8a');
    }
  }

  showBanner(text, seconds, scary) {
    this.tweens.killTweensOf(this.bannerText);
    this.bannerText.setText(text);
    this.bannerText.setAlpha(1);
    this.bannerText.setScale(1);
    this.bannerText.setColor('#ffe7a8');
    if (scary) {
      // страшная надпись: красная, влетает огромной и бьёт по экрану
      this.bannerText.setColor('#ff3b3b');
      this.bannerText.setScale(3);
      this.tweens.add({ targets: this.bannerText, scale: 1, duration: 450, ease: 'Back.easeOut' });
    }
    this.tweens.add({ targets: this.bannerText, alpha: 0, delay: seconds * 1000, duration: 500 });
  }

  floatText(x, y, text, color) {
    const label = this.add.text(x, y, text, { fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: color, stroke: '#0b1d3a', strokeThickness: 3 })
      .setOrigin(0.5).setDepth(1003);
    this.tweens.add({
      targets: label, y: y - 30, alpha: 0, duration: 800,
      onComplete: function () { label.destroy(); }
    });
  }

  puff(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const dot = this.add.circle(x, y, Phaser.Math.Between(2, 4), color).setDepth(950);
      const angle = Math.random() * Math.PI * 2;
      const far = Phaser.Math.Between(10, 30);
      this.tweens.add({
        targets: dot,
        x: x + Math.cos(angle) * far,
        y: y + Math.sin(angle) * far - 10,
        alpha: 0,
        duration: 500,
        onComplete: function () { dot.destroy(); }
      });
    }
  }

  // =====================================================
  //  ОБУЧЕНИЕ (первая волна)
  // =====================================================
  updateTutorial(dt) {
    // шаги можно сделать в любом порядке, поэтому проверяем, что уже построено
    let hasSnowman = false;
    let hasWall = false;
    for (let i = 0; i < this.buildings.length; i++) {
      if (this.buildings[i].type === 'snowman') hasSnowman = true;
      if (this.buildings[i].type === 'wall') hasWall = true;
    }
    if (this.tutorialStep === 2 && hasSnowman) this.tutorialStep = 3;
    if (this.tutorialStep === 3 && hasWall) this.tutorialStep = 4;

    const step = this.tutorialStep;
    if (step === 3 && this.nightTime > 30) this.tutorialStep = 4;
    if (step === 4 && this.nightTime > 42) this.tutorialStep = 5;
    if (step === 5 && this.nightTime > 55) this.tutorialStep = 6;
    if (step === 6) {
      this.tutorialTimer += dt;
      if (this.tutorialTimer > 7) this.tutorialStep = 7;
    }
    // к третьей волне обучение точно заканчиваем, чтобы не мешало
    if (this.nightTime > 90) this.tutorialStep = 7;

    if (this.tutorialStep >= 1 && this.tutorialStep <= 6) {
      this.hintText.setText(t('hint_' + this.tutorialStep));
      this.hintBox.setVisible(true);
      this.hintText.setVisible(true);
    } else {
      this.hintBox.setVisible(false);
      this.hintText.setVisible(false);
    }
  }

  // =====================================================
  //  ШАГ 2. СНЕГ - ВАЛЮТА
  // =====================================================
  catchFlake() {
    if (this.gameOver) return;
    const pointer = this.input.activePointer;
    this.collectFlakeNear(pointer.worldX, pointer.worldY, FLAKE_CATCH_RADIUS);
  }

  collectFlakeNear(x, y, radius) {
    let best = null;
    let bestDist = radius;
    for (let i = 0; i < this.flakes.length; i++) {
      const f = this.flakes[i];
      if (f.dead) continue;
      const d = Phaser.Math.Distance.Between(x, y, f.image.x, f.image.y);
      if (d < bestDist) {
        bestDist = d;
        best = f;
      }
    }
    if (best === null) return false;

    this.snow += best.value;
    this.stats.flakes++;
    let color = '#ffffff';
    if (best.gold) color = '#ffd34d';
    this.floatText(best.image.x, best.image.y, '+' + best.value, color);
    this.puff(best.image.x, best.image.y, 0xffffff, 6);
    if (best.gold) playSound(this, 'gold');
    else playSound(this, 'collect');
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
        this.flakeTimer = FLAKE_EVERY;
      }
    }
    for (let i = 0; i < this.flakes.length; i++) {
      this.flakes[i].update(delta);
    }
    this.flakes = this.flakes.filter(function (f) { return !f.dead; });
  }

  // =====================================================
  //  ШАГ 3. СЕТКА И ПОСТРОЙКА
  // =====================================================
  insideGrid(col, row) {
    return col >= 0 && col < COLS && row >= 0 && row < ROWS;
  }

  isIce(col, row) {
    const ice = this.levelInfo.ice;
    for (let i = 0; i < ice.length; i++) {
      if (ice[i].col === col && ice[i].row === row) return true;
    }
    return false;
  }

  // поиск в ширину: сколько шагов от каждой клетки до ёлки
  // blockCol/blockRow - клетка, которую считаем занятой (для проверки "а можно ли тут строить")
  countDistance(blockCol, blockRow) {
    const distance = [];
    for (let row = 0; row < ROWS; row++) {
      distance.push([]);
      for (let col = 0; col < COLS; col++) distance[row].push(NO_PATH);
    }

    const queue = [];
    for (let row = 0; row < ROWS; row++) {
      distance[row][TREE_COL] = 0;
      queue.push({ col: TREE_COL, row: row });
    }

    const steps = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    let i = 0;
    while (i < queue.length) {
      const cell = queue[i];
      i++;
      for (let k = 0; k < 4; k++) {
        const c = cell.col + steps[k][0];
        const r = cell.row + steps[k][1];
        if (!this.insideGrid(c, r)) continue;
        if (this.grid[r][c] !== null) continue;
        if (c === blockCol && r === blockRow) continue;
        if (distance[r][c] !== NO_PATH) continue;
        distance[r][c] = distance[cell.row][cell.col] + 1;
        queue.push({ col: c, row: r });
      }
    }
    return distance;
  }

  // рисуем дорожку точками: по каким клеткам пойдут мыши от каждого входа
  showPath() {
    this.pathDots.clear();
    this.pathDots.fillStyle(0x8a6a4a, 0.4);
    for (let startRow = 0; startRow < ROWS; startRow++) {
      let col = SPAWN_COL;
      let row = startRow;
      let guard = 0;
      while (col !== TREE_COL && guard < 100) {
        guard++;
        // ищем соседа ближе к ёлке
        let nextCol = -1;
        let nextRow = -1;
        let best = this.distance[row][col];
        const steps = [[-1, 0], [0, -1], [0, 1], [1, 0]];
        for (let k = 0; k < 4; k++) {
          const c = col + steps[k][0];
          const r = row + steps[k][1];
          if (!this.insideGrid(c, r) || this.grid[r][c] !== null) continue;
          if (this.distance[r][c] < best) {
            best = this.distance[r][c];
            nextCol = c;
            nextRow = r;
          }
        }
        if (nextCol === -1) break;
        // точка в клетке и точка между клетками
        const x1 = GRID_X + col * CELL + CELL / 2;
        const y1 = GRID_Y + row * CELL + CELL / 2;
        const x2 = GRID_X + nextCol * CELL + CELL / 2;
        const y2 = GRID_Y + nextRow * CELL + CELL / 2;
        this.pathDots.fillCircle(x1, y1, 3.5);
        this.pathDots.fillCircle((x1 + x2) / 2, (y1 + y2) / 2, 2.5);
        col = nextCol;
        row = nextRow;
      }
    }
  }

  // возвращает '' если строить можно, иначе ключ текста с причиной
  checkBuild(col, row) {
    if (col <= TREE_COL || col >= SPAWN_COL) return 'cant_build';
    if (this.isIce(col, row)) return 'cant_build';
    if (this.barrelAt(col, row)) return 'cant_build';
    if (this.grid[row][col] !== null) return 'busy';
    if (this.ball !== null && this.ball.row === row && this.cellOfX(this.ball.x) === col) return 'busy';

    for (let i = 0; i < this.mice.length; i++) {
      const m = this.mice[i];
      if (m.running) continue;
      if ((m.currentCol() === col && m.currentRow() === row) || (m.col === col && m.row === row)) return 'mouse_here';
    }

    // проверяем, что путь к ёлке останется от каждого входа и у каждой мыши
    const test = this.countDistance(col, row);
    for (let r = 0; r < ROWS; r++) {
      if (test[r][SPAWN_COL] === NO_PATH) return 'cant_block';
    }
    for (let i = 0; i < this.mice.length; i++) {
      const m = this.mice[i];
      if (!m.running && test[m.row][m.col] === NO_PATH) return 'cant_block';
    }
    return '';
  }

  build(type, col, row) {
    let price = SNOWMAN_PRICE;
    if (type === 'wall') price = WALL_PRICE;
    const x = GRID_X + col * CELL + CELL / 2;
    const y = GRID_Y + row * CELL + CELL / 2;

    if (this.snow < price) {
      this.floatText(x, y, t('need_snow'), '#9fd0ff');
      playSound(this, 'deny');
      return;
    }
    const problem = this.checkBuild(col, row);
    if (problem !== '') {
      this.floatText(x, y, t(problem), '#ff9a9a');
      playSound(this, 'deny');
      return;
    }

    const building = new Building(this, type, col, row);
    this.grid[row][col] = building;
    this.buildings.push(building);
    this.snow -= price;
    this.stats.built++;
    this.distance = this.countDistance(-1, -1);
    this.showPath();
    this.puff(x, y + 10, 0xffffff, 10);
    playSound(this, 'build');

  }

  repair(building) {
    if (building.hp >= building.maxHp) {
      this.floatText(building.x, building.y - 20, t('full_hp'), '#bfe3ff');
      return;
    }
    if (this.snow < REPAIR_PRICE) {
      this.floatText(building.x, building.y - 20, t('need_snow'), '#9fd0ff');
      playSound(this, 'deny');
      return;
    }
    this.snow -= REPAIR_PRICE;
    building.hp = Math.min(building.maxHp, building.hp + REPAIR_HP);
    this.floatText(building.x, building.y - 20, '+' + REPAIR_HP, '#bfe3ff');
    this.puff(building.x, building.y, 0xffffff, 6);
    playSound(this, 'repair');
    if (this.tutorialStep === 4) this.tutorialStep = 5;
  }

  removeBuilding(building) {
    this.grid[building.row][building.col] = null;
    this.puff(building.x, building.y + 10, 0xbcd6ee, 12);
    building.destroy();
    this.distance = this.countDistance(-1, -1);
    this.showPath();
    playSound(this, 'crumble');
  }

  updateBuildings(dt) {
    for (let i = 0; i < this.buildings.length; i++) {
      const b = this.buildings[i];
      if (b.type === 'snowman') {
        b.reload -= dt;
        if (b.reload <= 0) {
          const target = this.findTarget(b);
          if (target !== null) {
            this.throwSnowball(b, target);
            b.reload = SNOWMAN_RELOAD;
            if (this.blizzardTime > 0) b.reload = SNOWMAN_RELOAD / 2; // золотая метель
          }
        }
      }
      b.update();
    }

    // растаявшие постройки убираем
    for (let i = 0; i < this.buildings.length; i++) {
      if (this.buildings[i].hp <= 0) this.removeBuilding(this.buildings[i]);
    }
    this.buildings = this.buildings.filter(function (b) { return !b.dead; });
  }

  // ближайшая мышь в радиусе
  findTarget(snowman) {
    let best = null;
    let bestDist = SNOWMAN_RANGE;
    for (let i = 0; i < this.mice.length; i++) {
      const m = this.mice[i];
      if (m.dead || m.running) continue;
      const d = Phaser.Math.Distance.Between(snowman.x, snowman.y, m.x, m.y);
      if (d < bestDist) {
        bestDist = d;
        best = m;
      }
    }
    return best;
  }

  throwSnowball(snowman, target) {
    const image = this.add.image(snowman.x + 8, snowman.y - 30, 'snowball').setScale(0.18).setDepth(960);
    this.snowballs.push({ image: image, target: target, dead: false });
    playSound(this, 'throw', 0.4);
  }

  updateSnowballs(dt) {
    for (let i = 0; i < this.snowballs.length; i++) {
      const s = this.snowballs[i];
      if (s.target.dead) {
        s.image.destroy();
        s.dead = true;
        continue;
      }
      const dx = s.target.x - s.image.x;
      const dy = (s.target.y - 10) - s.image.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const step = SNOWBALL_SPEED * dt;
      if (dist <= step + 6) {
        // попал
        this.puff(s.image.x, s.image.y, 0xffffff, 4);
        s.image.destroy();
        s.dead = true;
        playSound(this, 'hit', 0.4);
        this.damageMouse(s.target, SNOWMAN_DAMAGE);
      } else {
        s.image.x += dx / dist * step;
        s.image.y += dy / dist * step;
      }
    }
    this.snowballs = this.snowballs.filter(function (s) { return !s.dead; });
  }

  // =====================================================
  //  ШАГ 4. МЫШИ, ВОЛНЫ, ЖИЗНИ ЁЛКИ
  // =====================================================
  updateWaves() {
    // новая волна началась?
    for (let i = this.waveIndex + 1; i < this.waves.length; i++) {
      if (this.nightTime >= this.waves[i].start) {
        this.waveIndex = i;
        if (this.waves[i].name === 'boss') this.startBossIntro();
        else if (i > 0) this.startWaveEffect(this.waves[i].name);
        // в каждой волне один раз падает особая снежинка
        this.magicTimer = Phaser.Math.Between(6, 14);
        // музыка с каждой волной чуть быстрее
        if (this.waves[i].name !== 'boss') setMusicRate(1 + i * 0.06);
      }
    }

    // выпускаем мышей по расписанию
    while (this.spawnList.length > 0 && this.spawnList[0].time <= this.nightTime) {
      // король выходит только когда закончится гром и темнота
      if (this.spawnList[0].type === 'king' && this.bossIntroTime < 3.6) break;
      const next = this.spawnList.shift();
      this.spawnMouse(next.type);
    }
  }

  spawnMouse(type) {
    const row = Phaser.Math.Between(0, ROWS - 1);
    const mouse = new Mouse(this, type, row);
    this.mice.push(mouse);
    if (type === 'king') {
      // на каждом уровне у короля своё здоровье
      mouse.hp = Math.round(this.levelInfo.kingHp * this.diff.kingHp);
      mouse.maxHp = mouse.hp;
      this.king = mouse;
      this.kingAppears();
    } else {
      mouse.hp = Math.max(1, Math.round(mouse.hp * this.diff.mouseHp));
      mouse.maxHp = mouse.hp;
      playSound(this, 'squeak', 0.3);
    }
    mouse.speed = mouse.speed * this.diff.mouseSpeed;
  }

  updateMice(delta) {
    for (let i = 0; i < this.mice.length; i++) {
      if (!this.mice[i].dead) this.mice[i].update(delta);
    }
    this.mice = this.mice.filter(function (m) { return !m.dead; });
  }

  damageMouse(mouse, damage) {
    const defeated = mouse.hit(damage);
    if (!defeated) return;
    if (mouse === this.king) {
      this.kingDefeated();
      return;
    }
    this.score += mouse.score;
    this.stats.kills++;
    this.floatText(mouse.x, mouse.y - 20, '+' + mouse.score, '#ffe7a8');
    this.puff(mouse.x, mouse.y, 0xdddddd, 8);
    playSound(this, 'squeak');
    mouse.destroy();
  }

  mouseReachedTree(mouse) {
    this.lives -= mouse.damage;
    if (this.lives < 0) this.lives = 0;
    this.floatText(this.tree.x, this.tree.y - 140, '-' + mouse.damage, '#ff5a5a');
    this.flashRed(0.25);
    mouse.destroy();
    playSound(this, 'tree');
    this.cameras.main.shake(200, 0.006);
    this.tweens.add({ targets: this.tree, angle: 4, duration: 60, yoyo: true, repeat: 2 });
    this.mari.scare();
  }

  // =====================================================
  //  ШАГ 5. ТАЯНИЕ, СНЕЖНЫЙ КОМ, БОСС
  // =====================================================
  updateMelting(dt) {
    let somethingMelts = false;
    for (let i = 0; i < this.buildings.length; i++) {
      const b = this.buildings[i];
      let speed = MELT_SPEED; // снег тает всегда, понемногу
      b.melting = false;

      // мышь со свечой или король рядом - тает в 3 раза быстрее
      for (let j = 0; j < this.mice.length; j++) {
        const m = this.mice[j];
        if (m.running || m.dead) continue;
        if (m.type !== 'candle' && m.type !== 'king') continue;
        if (Phaser.Math.Distance.Between(b.x, b.y, m.x, m.y) < CELL * 1.5) {
          speed = MELT_SPEED * CANDLE_MELT;
          b.melting = true;
        }
      }
      // огонь короля
      for (let j = 0; j < this.fires.length; j++) {
        if (Phaser.Math.Distance.Between(b.x, b.y, this.fires[j].x, this.fires[j].y) < CELL * 1.5) {
          speed += FIRE_MELT;
          b.melting = true;
        }
      }
      b.hp -= speed * dt;
      if (b.melting) somethingMelts = true;
    }

    // пар над тающими постройками
    this.steamTimer -= dt;
    if (somethingMelts && this.steamTimer <= 0) {
      this.steamTimer = 0.25;
      playSound(this, 'melt', 0.3);
      for (let i = 0; i < this.buildings.length; i++) {
        const b = this.buildings[i];
        if (!b.melting) continue;
        const steam = this.add.circle(b.x + Phaser.Math.Between(-12, 12), b.y - 20, 5, 0xffffff, 0.5).setDepth(940);
        this.tweens.add({
          targets: steam, y: steam.y - 30, alpha: 0, scale: 2, duration: 900,
          onComplete: function () { steam.destroy(); }
        });
      }
    }
  }

  cellOfX(x) {
    return Math.floor((x - GRID_X) / CELL);
  }

  // --- снежный ком: зажми клетку и тяни вправо ---
  startBall(col, row) {
    if (col <= TREE_COL || this.grid[row][col] !== null) return;
    if (this.snow < 1) {
      this.floatText(GRID_X + col * CELL + 32, GRID_Y + row * CELL, t('need_snow'), '#9fd0ff');
      playSound(this, 'deny');
      return;
    }
    const x = GRID_X + col * CELL + CELL / 2;
    const y = GRID_Y + row * CELL + CELL / 2;
    this.ball = {
      x: x,
      y: y,
      row: row,
      radius: BALL_START_RADIUS,
      traveled: 0,
      unpaid: 0,
      dragging: true,
      hitList: [],
      image: this.add.image(x, y, 'snowball').setDepth(y + 2)
    };
    this.snow -= 1;
    this.ball.image.setScale(this.ball.radius * 2 / 64);
  }

  // клетка впереди кома занята постройкой или кончилось поле?
  ballBlocked(newX) {
    const front = newX + this.ball.radius * 0.6;
    if (front > GRID_X + COLS * CELL) return true;
    const col = this.cellOfX(front);
    if (this.insideGrid(col, this.ball.row) && this.grid[this.ball.row][col] !== null) return true;
    return false;
  }

  dragBall(pointerX) {
    const ball = this.ball;
    // катим маленькими шажками, чтобы не проскочить через стену
    while (ball.x + 4 <= pointerX) {
      if (this.ballBlocked(ball.x + 4)) break;
      // каждые 16 пикселей стоят 1 снег
      if (ball.unpaid + 4 >= BALL_PIXELS_PER_SNOW) {
        if (this.snow <= 0) break;
        this.snow -= 1;
        ball.unpaid = ball.unpaid + 4 - BALL_PIXELS_PER_SNOW;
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
    if (this.tutorialStep === 5) this.tutorialStep = 6;
  }

  updateBall(dt) {
    const ball = this.ball;
    if (ball === null) return;

    if (!ball.dragging) {
      const newX = ball.x + BALL_SPEED * dt;
      if (this.ballBlocked(newX)) {
        this.breakBall();
        return;
      }
      ball.x = newX;
    }

    // бьём каждую мышь в ряду один раз
    for (let i = 0; i < this.mice.length; i++) {
      const m = this.mice[i];
      if (m.dead || m.running) continue;
      if (ball.hitList.indexOf(m) !== -1) continue;
      if (Math.abs(m.y - ball.y) > 30) continue;
      if (Math.abs(m.x - ball.x) > ball.radius + 16) continue;

      ball.hitList.push(m);
      const damage = Math.max(1, Math.floor(ball.radius / 4));
      this.floatText(m.x, m.y - 30, String(damage), '#ffffff');
      m.stun = Math.max(m.stun, 0.5);
      playSound(this, 'hit');
      // снег разлетается, экран вздрагивает, а за несколько мышей подряд - комбо
      const combo = ball.hitList.length;
      this.puff(m.x, m.y - 10, 0xffffff, 12);
      this.cameras.main.shake(90, 0.002 + 0.001 * Math.min(combo, 5));
      if (combo >= 2) this.comboText(m.x, m.y - 55, combo);
      const wasKing = m === this.king;
      this.damageMouse(m, damage);
      // после удара ком уменьшается, о короля разбивается
      ball.radius -= 4;
      if (wasKing || ball.radius < 8) {
        this.breakBall();
        return;
      }
    }

    // ком докатился до бочки с углём - взрыв
    for (let i = 0; i < this.barrels.length; i++) {
      const b = this.barrels[i];
      if (b.dead || b.row !== ball.row) continue;
      if (Math.abs(b.x - ball.x) < ball.radius + 20) this.explodeBarrel(b);
    }

    ball.image.x = ball.x;
    ball.image.setScale(ball.radius * 2 / 64);
    ball.image.rotation += dt * 6;
    if (ball.x > GRID_X + COLS * CELL) this.breakBall();
  }

  breakBall() {
    this.puff(this.ball.x, this.ball.y, 0xffffff, 14);
    playSound(this, 'smash', 0.5);
    this.ball.image.destroy();
    this.ball = null;
  }

  // --- начало новой волны: темнеет, бьют барабаны, справа горят красные глаза ---
  startWaveEffect(name) {
    playSound(this, 'wave', 0.5);
    this.showBanner(t('wave_n', name), 2.2, true);

    // темнота наползает и уходит
    this.tweens.killTweensOf(this.darkness);
    this.darkness.fillAlpha = 0;
    this.tweens.add({ targets: this.darkness, fillAlpha: 0.5, duration: 350, yoyo: true, hold: 1600 });

    // три удара барабана - три толчка экрана, на последнем красная вспышка
    const beats = [0, 380, 760, 1200];
    for (let i = 0; i < beats.length; i++) {
      this.time.delayedCall(beats[i], () => {
        if (this.gameOver) return;
        if (i < 3) {
          this.cameras.main.shake(150, 0.006);
        } else {
          this.cameras.main.shake(500, 0.012);
          this.flashRed(0.45);
        }
      });
    }
    this.showEyes(2.6);
  }

  // красные глаза мышей в темноте у правого края поля
  showEyes(seconds) {
    for (let row = 0; row < ROWS; row++) {
      const y = GRID_Y + row * CELL + CELL / 2 - 6 + Phaser.Math.Between(-6, 6);
      const x = WIDTH - 22 + Phaser.Math.Between(-10, 6);
      const eyes = this.add.container(x, y).setDepth(985).setAlpha(0);
      eyes.add(this.add.circle(-5, 0, 3.5, 0xff1a1a));
      eyes.add(this.add.circle(5, 0, 3.5, 0xff1a1a));
      eyes.add(this.add.circle(0, 0, 14, 0xff0000, 0.15));
      const delay = Phaser.Math.Between(0, 700);
      // загораются, моргают, гаснут
      this.tweens.add({ targets: eyes, alpha: 1, delay: delay, duration: 250 });
      this.tweens.add({ targets: eyes, scaleY: 0.1, delay: delay + 700 + Phaser.Math.Between(0, 400), duration: 70, yoyo: true });
      this.tweens.add({
        targets: eyes, alpha: 0, delay: seconds * 1000, duration: 500,
        onComplete: function () { eyes.destroy(); }
      });
    }
  }

  flashRed(power) {
    this.tweens.killTweensOf(this.redFlash);
    this.redFlash.fillAlpha = power;
    this.tweens.add({ targets: this.redFlash, fillAlpha: 0, duration: 700 });
  }

  flashLightning() {
    playSound(this, 'thunder', 0.9);
    this.tweens.killTweensOf(this.lightning);
    this.lightning.fillAlpha = 0.85;
    // молния мигает два раза
    this.tweens.add({
      targets: this.lightning, fillAlpha: 0, duration: 90,
      onComplete: () => {
        this.lightning.fillAlpha = 0.6;
        this.tweens.add({ targets: this.lightning, fillAlpha: 0, duration: 400 });
      }
    });
    this.cameras.main.shake(300, 0.01);
  }

  // надпись комбо: ×2! ×3! ... чем больше, тем крупнее
  comboText(x, y, combo) {
    const size = Math.min(26 + combo * 4, 46);
    const label = this.add.text(x, y, '×' + combo + '!', {
      fontFamily: FONT, fontSize: size + 'px', fontStyle: 'bold', color: '#ffd34d', stroke: '#0b1d3a', strokeThickness: 5
    }).setOrigin(0.5).setDepth(1004).setScale(0.3);
    this.tweens.add({ targets: label, scale: 1, duration: 150, ease: 'Back.easeOut' });
    this.tweens.add({ targets: label, y: y - 40, alpha: 0, duration: 700, delay: 350, onComplete: function () { label.destroy(); } });
    if (combo >= 3) playSound(this, 'gold', 0.5);
  }

  barrelAt(col, row) {
    for (let i = 0; i < this.barrels.length; i++) {
      const b = this.barrels[i];
      if (!b.dead && b.col === col && b.row === row) return true;
    }
    return false;
  }

  // бочка взрывается снегом и углём: все мыши рядом замерзают
  explodeBarrel(barrel) {
    barrel.dead = true;
    barrel.image.destroy();
    playSound(this, 'boom', 0.8);
    playSound(this, 'smash', 0.6);
    this.cameras.main.shake(300, 0.012);
    this.puff(barrel.x, barrel.y, 0x333333, 14);  // уголь
    this.puff(barrel.x, barrel.y, 0xbfe6ff, 20);  // лёд
    // ледяное кольцо
    const ring = this.add.circle(barrel.x, barrel.y, 10).setStrokeStyle(4, 0xbfe6ff, 1).setDepth(970);
    this.tweens.add({
      targets: ring, scale: FREEZE_RADIUS / 10, alpha: 0, duration: 450,
      onComplete: function () { ring.destroy(); }
    });
    this.floatText(barrel.x, barrel.y - 40, t('frozen'), '#bfe6ff');
    for (let i = 0; i < this.mice.length; i++) {
      const m = this.mice[i];
      if (m.dead || m.running) continue;
      if (Phaser.Math.Distance.Between(barrel.x, barrel.y, m.x, m.y) > FREEZE_RADIUS) continue;
      m.frozen = true;
      if (m === this.king) m.stun = Math.max(m.stun, 1.5); // короля морозит ненадолго
      else m.stun = Math.max(m.stun, FREEZE_TIME);
    }
  }

  // --- золотая метель: 5 секунд снеговики стреляют в 2 раза быстрее ---
  startBlizzard() {
    this.blizzardTime = BLIZZARD_TIME;
    this.showBanner(t('blizzard'), 2);
    playSound(this, 'tree', 0.6);
    this.tweens.killTweensOf(this.blizzardLight);
    this.tweens.add({ targets: this.blizzardLight, fillAlpha: 0.14, duration: 300 });
  }

  updateBlizzard(dt) {
    // особая снежинка падает раз в волну
    if (this.magicTimer > 0 && !this.gameOver) {
      this.magicTimer -= dt;
      if (this.magicTimer <= 0) {
        this.magicTimer = -1;
        const flake = new Snowflake(this, true);
        this.flakes.push(flake);
        playSound(this, 'gold', 0.6);
        this.floatText(Math.min(Math.max(flake.image.x, 120), WIDTH - 120), 235, t('magic_flake'), '#ffd34d');
      }
    }

    if (this.blizzardTime <= 0) return;
    this.blizzardTime -= dt;
    // снегопад над полем
    for (let i = 0; i < 2; i++) {
      const x = Phaser.Math.Between(GRID_X, GRID_X + COLS * CELL);
      const flake = this.add.circle(x, GRID_Y - 20, Phaser.Math.Between(2, 4), 0xffffff, 0.9).setDepth(975);
      this.tweens.add({
        targets: flake, x: x - 60, y: GRID_Y + Phaser.Math.Between(60, ROWS * CELL), alpha: 0, duration: 800,
        onComplete: function () { flake.destroy(); }
      });
    }
    if (this.blizzardTime <= 0) {
      this.tweens.killTweensOf(this.blizzardLight);
      this.tweens.add({ targets: this.blizzardLight, fillAlpha: 0, duration: 500 });
    }
  }

  // --- супер-удар Щелкунчика: рывок по ряду, где больше всего мышей ---
  useUlt() {
    if (this.gameOver || this.ultCharge < ULT_CHARGE) return;
    if (this.nutcracker.dashing || this.nutcracker.toy) return;

    // считаем мышей в каждом ряду
    let bestRow = Math.floor((this.nutcracker.y - 16 - GRID_Y) / CELL);
    let bestCount = 0;
    for (let row = 0; row < ROWS; row++) {
      let count = 0;
      for (let i = 0; i < this.mice.length; i++) {
        const m = this.mice[i];
        if (!m.dead && !m.running && m.currentRow() === row) count++;
      }
      if (count > bestCount) {
        bestCount = count;
        bestRow = row;
      }
    }
    if (bestRow < 0) bestRow = 0;
    if (bestRow > ROWS - 1) bestRow = ROWS - 1;

    this.ultCharge = 0;
    const rowY = GRID_Y + bestRow * CELL + CELL / 2;
    this.nutcracker.superAttack(rowY);
    playSound(this, 'slash', 1);
    playSound(this, 'repair', 0.6); // звон стали
    this.cameras.main.shake(250, 0.008);
    this.showBanner(t('ult_go'), 1.2);

    // белый след сабли через весь ряд
    const line = this.add.rectangle(GRID_X, rowY - 14, COLS * CELL, 6, 0xffffff, 0.9).setOrigin(0, 0.5).setDepth(1005);
    line.scaleX = 0;
    this.tweens.add({ targets: line, scaleX: 1, duration: 450, ease: 'Quad.easeOut' });
    this.tweens.add({ targets: line, alpha: 0, duration: 400, delay: 450, onComplete: function () { line.destroy(); } });
  }

  toggleSpeed() {
    if (this.gameOver) return;
    if (this.gameSpeed === 1) this.gameSpeed = 2;
    else this.gameSpeed = 1;
    playSound(this, 'click');
  }

  // --- король кричит: облачко над головой ---
  kingSay(key) {
    if (this.king === null || this.king.dead || this.king.running) return;
    if (this.kingBubble !== null) this.kingBubble.destroy();
    this.kingBubble = this.add.text(this.king.x, this.king.y - 105, t(key), {
      fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: '#5a0010', backgroundColor: '#fff4e0'
    }).setOrigin(0.5, 1).setPadding(10, 6).setDepth(1003);
    this.kingBubble.timeLeft = 2.4;
    this.placeBubble();
  }

  // облачко над королём, но не дальше краёв экрана
  placeBubble() {
    const half = this.kingBubble.width / 2 + 8;
    let x = this.king.x;
    if (x > WIDTH - half) x = WIDTH - half;
    if (x < half) x = half;
    this.kingBubble.x = x;
    this.kingBubble.y = Math.max(this.king.y - 105, this.kingBubble.height + 4);
  }

  updateKingTalk(dt) {
    if (this.kingBubble !== null) {
      this.kingBubble.timeLeft -= dt;
      const kingGone = this.king === null || this.king.dead || this.king.running;
      if (this.kingBubble.timeLeft <= 0 || kingGone) {
        this.kingBubble.destroy();
        this.kingBubble = null;
      } else {
        this.placeBubble();
      }
    }
    if (this.king === null || this.king.running || this.gameOver) return;
    this.kingTalkTimer -= dt;
    if (this.kingTalkTimer <= 0) {
      this.kingTalkTimer = 7;
      const phrases = ['king_say_1', 'king_say_3', 'king_say_4'];
      this.kingSay(phrases[Phaser.Math.Between(0, phrases.length - 1)]);
    }
  }

  // --- выход босса: музыка замолкает, сердце стучит, гром, всё краснеет ---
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
    if (this.bossIntroTime < 0 || this.king !== null) return;
    this.bossIntroTime += dt;
    // земля дрожит всё сильнее
    if (this.bossIntroTime > 0.5) {
      this.cameras.main.shake(100, 0.0015 * this.bossIntroTime);
    }
  }

  kingAppears() {
    const king = this.king;
    playSound(this, 'roar', 1);
    this.time.delayedCall(700, () => playMusic(this, 'boss_music'));
    this.cameras.main.shake(900, 0.02);
    this.flashRed(0.6);
    this.showBanner(t('wave_boss'), 3.5, true);

    // темнота уходит, но остаётся красный свет, пока король жив
    this.tweens.killTweensOf(this.darkness);
    this.tweens.add({ targets: this.darkness, fillAlpha: 0.15, duration: 1200 });
    this.bossLight = this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0x8a0010, 0).setDepth(979);
    this.tweens.add({ targets: this.bossLight, fillAlpha: 0.22, duration: 1200 });
    this.tweens.add({ targets: this.bossLight, fillAlpha: 0.12, duration: 1100, delay: 1200, yoyo: true, repeat: -1 });

    // король вырастает из темноты
    const normalScale = king.image.scaleX;
    king.image.setScale(0.1);
    this.tweens.add({ targets: king.image, scale: normalScale * 1.25, duration: 600, ease: 'Back.easeOut' });
    this.tweens.add({ targets: king.image, scale: normalScale, duration: 300, delay: 700 });
    this.puff(king.x, king.y, 0x222222, 24);

    // все мыши на поле пищат от радости
    playSound(this, 'squeak', 0.6);

    // красная виньетка по краям экрана, тяжёлые удары литавр
    this.tweens.add({ targets: this.vignette, alpha: 0.85, duration: 800 });
    this.tweens.add({ targets: this.vignette, alpha: 0.5, duration: 900, delay: 800, yoyo: true, repeat: -1 });
    for (let i = 0; i < 3; i++) {
      this.time.delayedCall(1300 + i * 380, () => playSound(this, 'boom', 0.5));
    }
    this.kingTalkTimer = 7;
    this.time.delayedCall(1500, () => this.kingSay('king_say_1'));
  }

  // --- босс ---
  updateKing(dt) {
    if (this.king === null || this.king.running || this.gameOver) return;
    this.kingFireTimer -= dt;
    if (this.kingFireTimer > 0) return;
    this.kingFireTimer = KING_FIRE_EVERY;

    // поджигаем случайную постройку (если нет построек - случайную клетку)
    let x;
    let y;
    if (this.buildings.length > 0) {
      const b = this.buildings[Phaser.Math.Between(0, this.buildings.length - 1)];
      x = b.x;
      y = b.y;
    } else {
      x = GRID_X + Phaser.Math.Between(1, COLS - 2) * CELL + CELL / 2;
      y = GRID_Y + Phaser.Math.Between(0, ROWS - 1) * CELL + CELL / 2;
    }
    const glow = this.add.circle(x, y, CELL * 1.5, 0xff6a1a, 0.25).setDepth(1);
    const flame = this.add.image(x, y - 10, 'candle').setScale(1.3).setDepth(y + 3);
    this.fires.push({ x: x, y: y, time: FIRE_TIME, glow: glow, flame: flame });
    this.mari.scare(); // король поджёг постройку - Мари пугается
    this.kingSay('king_say_2');
    playSound(this, 'boom');
    this.cameras.main.shake(200, 0.005);
  }

  updateFires(dt) {
    for (let i = 0; i < this.fires.length; i++) {
      const f = this.fires[i];
      f.time -= dt;
      f.flame.setScale(1.2 + Math.sin(this.nightTime * 20) * 0.1);
      if (f.time <= 0) {
        f.glow.destroy();
        f.flame.destroy();
      }
    }
    this.fires = this.fires.filter(function (f) { return f.time > 0; });
  }

  kingDefeated() {
    this.score += this.king.score;
    this.floatText(this.king.x, this.king.y - 60, '+' + this.king.score, '#ffe7a8');
    // король и все мыши убегают в шахту
    for (let i = 0; i < this.mice.length; i++) {
      this.mice[i].running = true;
    }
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
    if (this.bossLight === null) return;
    const light = this.bossLight;
    this.bossLight = null;
    this.tweens.killTweensOf(light);
    this.tweens.add({ targets: light, fillAlpha: 0, duration: 1000, onComplete: function () { light.destroy(); } });
    this.tweens.killTweensOf(this.darkness);
    this.tweens.add({ targets: this.darkness, fillAlpha: 0, duration: 1000 });
  }

  // =====================================================
  //  ШАГ 1. КОНЕЦ ИГРЫ -> Result
  // =====================================================
  endGame(win) {
    if (this.gameOver) return;
    this.gameOver = true;
    this.gameSpeed = 1;
    this.win = win;
    this.endTimer = 0;
    this.hintBox.setVisible(false);
    this.hintText.setVisible(false);

    if (win) {
      // бонусы: за каждую жизнь ёлки и за остаток снега
      this.score += this.lives * 50 + Math.floor(this.snow / 5);
      if (this.king === null || !this.king.running) this.showBanner(t('dawn'), 3);
      playSound(this, 'win');
      playMusic(this, 'music');
      for (let i = 0; i < this.mice.length; i++) this.mice[i].running = true;
      // рассвет: небо светлеет, Щелкунчик снова игрушка, на ёлке снежинка
      this.removeBossLight();
      const sunrise = this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0xffb380, 0).setDepth(990);
      this.tweens.add({ targets: sunrise, fillAlpha: 0.25, duration: 2000 });
      this.nutcracker.becomeToy();
      this.star.setTexture('snowflake');
      this.mari.win();
    } else {
      this.showBanner(t('lose_title'), 3);
      stopMusic();
      playSound(this, 'lose');
      this.tweens.add({ targets: this.star, alpha: 0, y: this.star.y + 40, duration: 800 });
      this.nutcracker.fall();
      this.mari.lose();
    }
  }

  // =====================================================
  //  МЫШКА
  // =====================================================
  onPointerDown(pointer) {
    if (this.gameOver) return;
    // в небе: можно и кликнуть по снежинке (удобно на телефоне)
    if (pointer.y < GRID_Y) {
      this.collectFlakeNear(pointer.x, pointer.y, 24);
      return;
    }
    // клик по Щелкунчику, когда шкала полная - супер-удар
    const nut = this.nutcracker;
    if (this.ultCharge >= ULT_CHARGE && Phaser.Math.Distance.Between(pointer.x, pointer.y, nut.x, nut.y - 40) < 45) {
      this.useUlt();
      return;
    }

    const col = this.cellOfX(pointer.x);
    const row = Math.floor((pointer.y - GRID_Y) / CELL);
    if (!this.insideGrid(col, row)) return;

    // клик по постройке - подсыпать снег
    if (this.grid[row][col] !== null) {
      this.repair(this.grid[row][col]);
      return;
    }
    this.pressCell = { col: col, row: row, x: pointer.x };
  }

  onPointerMove(pointer) {
    if (this.gameOver) return;
    // зажали клетку и тянем вправо - начинаем катить ком
    if (this.pressCell !== null && this.ball === null && pointer.isDown) {
      if (pointer.x - this.pressCell.x > 16) {
        this.startBall(this.pressCell.col, this.pressCell.row);
        this.pressCell = null;
      }
    }
    if (this.ball !== null && this.ball.dragging) {
      this.dragBall(pointer.x);
    }
  }

  onPointerUp() {
    if (this.ball !== null && this.ball.dragging) {
      this.releaseBall();
    } else if (this.pressCell !== null && !this.gameOver) {
      this.build(this.selectedTool, this.pressCell.col, this.pressCell.row);
    }
    this.pressCell = null;
  }

  drawHover() {
    this.hover.clear();
    if (this.gameOver) return;
    const pointer = this.input.activePointer;
    const col = this.cellOfX(pointer.worldX);
    const row = Math.floor((pointer.worldY - GRID_Y) / CELL);
    if (pointer.worldY < GRID_Y || !this.insideGrid(col, row)) return;
    if (this.ball !== null) return;

    const x = GRID_X + col * CELL;
    const y = GRID_Y + row * CELL;
    const building = this.grid[row][col];
    if (building !== null) {
      this.hover.lineStyle(2, 0x6ec6ff, 1);
      this.hover.strokeRect(x + 2, y + 2, CELL - 4, CELL - 4);
      if (building.type === 'snowman') {
        this.hover.lineStyle(1, 0x6ec6ff, 0.5);
        this.hover.strokeCircle(building.x, building.y, SNOWMAN_RANGE);
      }
      return;
    }
    let price = SNOWMAN_PRICE;
    if (this.selectedTool === 'wall') price = WALL_PRICE;
    let color = 0x4cd97b;
    if (this.snow < price || col <= TREE_COL || col >= SPAWN_COL || this.isIce(col, row) || this.barrelAt(col, row)) color = 0xff5a5a;
    this.hover.fillStyle(color, 0.25);
    this.hover.fillRect(x + 2, y + 2, CELL - 4, CELL - 4);
    if (this.selectedTool === 'snowman') {
      this.hover.lineStyle(1, 0xffffff, 0.4);
      this.hover.strokeCircle(x + CELL / 2, y + CELL / 2, SNOWMAN_RANGE);
    }
  }

  // =====================================================
  //  ГЛАВНЫЙ ЦИКЛ
  // =====================================================
  update(time, delta) {
    if (delta > 50) delta = 50; // если вкладка тормозила - не прыгаем
    // кнопка 2×: просто считаем игру два раза за кадр
    this.step(delta);
    if (this.gameSpeed === 2 && !this.gameOver) this.step(delta);
  }

  // один шаг игры
  step(delta) {
    const dt = delta / 1000;

    if (!this.gameOver) {
      this.nightTime += dt * this.diff.speed;
      this.playTime += dt;
      this.updateWaves();
      // шкала супер-удара копится, пока Щелкунчик не в рывке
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
    this.updateTutorial(dt);
    this.updateHud();
    this.drawHover();

    if (!this.gameOver) {
      if (this.lives <= 0) this.endGame(false);
      else if (this.nightTime >= this.levelInfo.dawn) this.endGame(true);
    } else {
      this.endTimer += dt;
      if (this.endTimer > 3) {
        this.scene.start('Result', {
          win: this.win,
          score: this.score,
          kills: this.stats.kills,
          flakes: this.stats.flakes,
          built: this.stats.built,
          lives: this.lives,
          time: Math.floor(this.playTime),
          level: this.level
        });
      }
    }
  }
}

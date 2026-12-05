import Phaser from 'phaser';
import { FONT, WIDTH, HEIGHT } from '../config.js';
import { t } from '../i18n.js';
import { playSound, playMusic, stopMusic } from '../sound.js';

// ---------- Пролог: 3 слайда по 2 секунды ----------
// Это одна большая картинка (ночная Караганда), а камера переезжает по ней,
// как по страницам комикса:
// 1) Мари вешает звезду на ёлку
// 2) из шахты вырывается огонь и выходят мыши с королём
// 3) Щелкунчик оживает, вокруг метель
// Подписи рисует вторая камера, чтобы они не увеличивались вместе с картинкой.

const SLIDE_TIME = 2;   // секунд на слайд
const ZOOM = 1.35;      // насколько крупно показываем картинку

export default class IntroScene extends Phaser.Scene {
  constructor() {
    super('Intro');
  }

  create() {
    this.time0 = 0;        // сколько секунд идёт пролог
    this.slide = 0;        // какой слайд сейчас (1, 2, 3)
    this.finished = false;
    this.worldItems = [];  // всё, что на картинке (их не видит камера подписей)
    this.uiItems = [];     // подписи и рамка (их не видит главная камера)
    this.fire = [];        // искры огня из шахты
    this.swirl = [];       // снежинки метели

    // главная камера ездит по картинке
    const cam = this.cameras.main;
    cam.setBounds(0, 0, WIDTH, HEIGHT);
    cam.setZoom(ZOOM);
    cam.centerOn(380, 400);
    cam.fadeIn(300);

    // фон: ночная Караганда, на ёлке ещё нет звезды
    this.addWorld(this.add.image(WIDTH / 2, HEIGHT / 2, 'menu_nostar'));

    // огоньки на ёлке тихо мигают
    this.treeLights = [];
    const lightColors = [0xffe08a, 0xff9a6a, 0x9ad8ff, 0xffffff];
    for (let i = 0; i < 18; i++) {
      const y = Phaser.Math.Between(240, 470);
      const half = (y - 220) * 0.38;
      const x = 270 + Phaser.Math.Between(-half, half);
      const light = this.addWorld(this.add.circle(x, y, 2.5, lightColors[i % 4], 0));
      this.treeLights.push(light);
    }

    // Мари перед ёлкой, руки подняты - держит звезду
    this.mari = this.addWorld(this.add.image(390, 600, 'mari_cheer_big').setOrigin(0.5, 1).setScale(1.5));
    this.tweens.add({ targets: this.mari, angle: 3, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    // звезда в руке у Мари
    this.starGlow = this.addWorld(this.softGlow(445, 470, 34, 0xffe08a, 0.6));
    this.star = this.addWorld(this.add.image(445, 470, 'star').setScale(1.6));

    // мыши и король пока спрятаны в шахте
    this.miners = [];
    for (let i = 0; i < 3; i++) {
      const miner = this.addWorld(this.add.image(1165, 500, 'miner1_big').setFlipX(true).setOrigin(0.5, 1).setScale(0.2).setVisible(false));
      this.miners.push(miner);
    }
    this.king = this.addWorld(this.add.image(1165, 500, 'king_front_big').setOrigin(0.5, 1).setScale(0.3).setVisible(false));

    // Щелкунчик: сначала деревянная игрушка у ёлки
    this.nut = this.addWorld(this.add.image(560, 615, 'nut_idle_big').setOrigin(0.5, 1).setScale(1.7, 1.0).setTint(0x9a7050).setVisible(false));
    this.ball = this.addWorld(this.add.image(505, 530, 'snowball').setScale(0).setVisible(false));

    // ---- подписи (вторая камера, без увеличения) ----
    this.uiCam = this.cameras.add(0, 0, WIDTH, HEIGHT);
    // полосы сверху и снизу, как в кино
    this.addUi(this.add.rectangle(WIDTH / 2, 15, WIDTH, 30, 0x000000, 0.85));
    this.addUi(this.add.rectangle(WIDTH / 2, 686, WIDTH, 68, 0x000000, 0.8));
    this.caption = this.addUi(this.add.text(WIDTH / 2, 686, '', {
      fontFamily: FONT, fontSize: '24px', color: '#ffffff', align: 'center', wordWrap: { width: 1180 }
    }).setOrigin(0.5));
    this.addUi(this.add.text(WIDTH - 16, 15, t('skip'), {
      fontFamily: FONT, fontSize: '15px', color: '#b8a8e8'
    }).setOrigin(1, 0.5));
    // белая вспышка в конце (переход в бой)
    this.white = this.addUi(this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0xffffff, 0));

    // каждая камера видит только своё
    cam.ignore(this.uiItems);
    this.uiCam.ignore(this.worldItems);

    // музыкальная шкатулка
    stopMusic();
    playSound(this, 'musicbox', 0.7);

    // пропустить пролог: клик или пробел / Enter / Esc
    this.input.on('pointerdown', () => this.finish());
    this.input.keyboard.on('keydown-SPACE', () => this.finish());
    this.input.keyboard.on('keydown-ENTER', () => this.finish());
    this.input.keyboard.on('keydown-ESC', () => this.finish());

    this.startSlide1();
  }

  // объект на картинке
  addWorld(obj) {
    this.worldItems.push(obj);
    if (this.uiCam) this.uiCam.ignore(obj); // если камера подписей уже есть
    return obj;
  }

  // объект подписи
  addUi(obj) {
    this.uiItems.push(obj);
    return obj;
  }

  showCaption(key) {
    this.caption.setText(t(key));
    this.caption.setAlpha(0);
    this.tweens.add({ targets: this.caption, alpha: 1, duration: 300 });
  }

  // ---------- слайд 1: Мари вешает звезду ----------
  startSlide1() {
    this.slide = 1;
    this.showCaption('prologue_1');

    // звезда взлетает из рук Мари на верхушку ёлки
    this.tweens.add({
      targets: [this.star, this.starGlow], x: 270, duration: 900, delay: 350, ease: 'Sine.easeInOut'
    });
    this.tweens.add({
      targets: [this.star, this.starGlow], y: 198, duration: 900, delay: 350, ease: 'Quad.easeOut',
      onComplete: () => {
        // звезда на месте: вспышка, ёлка загорается
        playSound(this, 'tree', 0.6);
        this.tweens.add({ targets: this.starGlow, scale: 1.6, duration: 450, yoyo: true, repeat: -1 });
        this.tweens.add({ targets: this.star, angle: 8, duration: 600, yoyo: true, repeat: -1 });
        for (let i = 0; i < this.treeLights.length; i++) {
          const light = this.treeLights[i];
          this.tweens.add({
            targets: light, fillAlpha: 1, duration: 300 + i * 40, yoyo: true, repeat: -1, hold: Phaser.Math.Between(100, 600)
          });
        }
      }
    });
  }

  // ---------- слайд 2: нашествие из шахты ----------
  startSlide2() {
    this.slide = 2;
    this.showCaption('prologue_2');
    this.cameras.main.pan(1000, 430, 500, 'Sine.easeInOut');

    // огонь из ствола шахты
    this.time.delayedCall(350, () => {
      playSound(this, 'fireball', 0.7);
      this.cameras.main.shake(400, 0.006);
    });

    // мыши-шахтёры выбегают и становятся ближе (больше)
    for (let i = 0; i < this.miners.length; i++) {
      const miner = this.miners[i];
      this.time.delayedCall(500 + i * 220, () => {
        miner.setVisible(true);
        playSound(this, 'squeak', 0.3);
        this.tweens.add({
          targets: miner, x: 1090 - i * 55, y: 590 + i * 25, scale: 1.0 + i * 0.1, duration: 700, ease: 'Quad.easeOut'
        });
      });
    }

    // король выходит последним и тянется к ёлке (наклон влево)
    this.time.delayedCall(550, () => {
      this.king.setVisible(true);
      playSound(this, 'roar', 0.7);
      this.tweens.add({ targets: this.king, x: 950, y: 650, scale: 1.5, duration: 800, ease: 'Quad.easeOut' });
      this.tweens.add({ targets: this.king, angle: -8, duration: 500, delay: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    });
  }

  // ---------- слайд 3: Щелкунчик оживает ----------
  startSlide3() {
    this.slide = 3;
    this.showCaption('prologue_3');
    this.cameras.main.pan(560, 430, 500, 'Sine.easeInOut');

    // Щелкунчик встаёт (растёт вверх) и перестаёт быть деревянным
    this.nut.setVisible(true);
    this.tweens.add({
      targets: this.nut, scaleY: 1.7, duration: 450, delay: 300, ease: 'Back.easeOut',
      onComplete: () => {
        // удар барабана - и в бой
        playSound(this, 'boom', 0.8);
        this.cameras.main.shake(300, 0.01);
        this.nut.clearTint();
        this.ball.setVisible(true);
        this.tweens.add({ targets: this.ball, scale: 0.45, duration: 400, ease: 'Back.easeOut' });
      }
    });

    // метель вокруг Щелкунчика
    for (let i = 0; i < 70; i++) {
      const flake = this.addWorld(this.add.image(560, 500, 'snowflake').setScale(Phaser.Math.FloatBetween(0.25, 0.6)).setAlpha(0));
      flake.angleNow = Phaser.Math.FloatBetween(0, Math.PI * 2);
      flake.radius = Phaser.Math.Between(40, 300);
      flake.speed = Phaser.Math.FloatBetween(1.5, 3.5);
      this.swirl.push(flake);
      this.tweens.add({ targets: flake, alpha: 0.9, duration: 400, delay: i * 8 });
    }
  }

  // мягкое свечение: много кругов с маленькой прозрачностью (как на экране результата)
  softGlow(x, y, radius, color, alpha) {
    const g = this.add.graphics();
    const steps = 12;
    for (let i = steps; i > 0; i--) {
      g.fillStyle(color, alpha / steps);
      g.fillCircle(0, 0, radius * i / steps);
    }
    g.x = x;
    g.y = y;
    return g;
  }

  // конец пролога: белая вспышка и игра
  finish() {
    if (this.finished) return;
    this.finished = true;
    this.tweens.add({
      targets: this.white, fillAlpha: 1, duration: 350,
      onComplete: () => {
        playMusic(this, 'music');
        this.scene.start('Game', { level: 1 });
      }
    });
  }

  update(time, delta) {
    const dt = delta / 1000;
    this.time0 += dt;

    // переключаем слайды по времени
    if (this.slide === 1 && this.time0 >= SLIDE_TIME) this.startSlide2();
    if (this.slide === 2 && this.time0 >= SLIDE_TIME * 2) this.startSlide3();
    if (this.slide === 3 && this.time0 >= SLIDE_TIME * 3) this.finish();

    // искры огня летят из ствола шахты вверх
    if (this.slide === 2 && this.time0 > 2.3) {
      for (let i = 0; i < 3; i++) {
        const colors = [0xffd34d, 0xff8a3d, 0xff4a2a];
        const spark = this.addWorld(this.add.circle(1165 + Phaser.Math.Between(-18, 18), 480, Phaser.Math.Between(2, 5), colors[i], 0.9));
        spark.vx = Phaser.Math.Between(-60, 30);
        spark.vy = Phaser.Math.Between(-220, -120);
        spark.life = 0.7;
        this.fire.push(spark);
      }
    }
    for (let i = 0; i < this.fire.length; i++) {
      const spark = this.fire[i];
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      spark.life -= dt;
      spark.setAlpha(Math.max(0, spark.life / 0.7));
      if (spark.life <= 0) spark.destroy();
    }
    this.fire = this.fire.filter(function (s) { return s.life > 0; });

    // метель крутится и сужается к Щелкунчику
    for (let i = 0; i < this.swirl.length; i++) {
      const flake = this.swirl[i];
      flake.angleNow += flake.speed * dt;
      if (flake.radius > 50) flake.radius -= 40 * dt;
      flake.x = 560 + Math.cos(flake.angleNow) * flake.radius;
      flake.y = 500 + Math.sin(flake.angleNow) * flake.radius * 0.45;
      flake.angle += 120 * dt;
    }
  }
}

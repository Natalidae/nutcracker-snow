import Phaser from 'phaser';
import { FONT, WIDTH, HEIGHT } from '../config.js';
import { t } from '../i18n.js';
import { playSound, playMusic, stopMusic } from '../sound.js';

// ---------- Пролог: 3 слайда, всего 15 секунд ----------
// Это одна большая картинка (ночная Караганда), а камера переезжает по ней,
// как по страницам комикса:
// 1) Мари подходит к ёлке и вешает волшебную звезду
// 2) в шахте загораются глаза, вырывается огонь, выходят мыши и Мышиный король
// 3) звезда оживляет игрушечного Щелкунчика, вокруг него метель
// Подписи рисует вторая камера, чтобы они не увеличивались вместе с картинкой.

const SLIDE_TIME = 5;      // секунд на слайд (3 слайда = 15 секунд)
const ZOOM = 1.35;         // насколько крупно показываем картинку
const STAR_X = 270;        // где верхушка ёлки на картинке
const STAR_Y = 198;
const NUT_X = 640;         // где стоит Щелкунчик
const NUT_Y = 615;

export default class IntroScene extends Phaser.Scene {
  constructor() {
    super('Intro');
  }

  create() {
    this.time0 = 0;          // сколько секунд идёт пролог
    this.slide = 0;          // какой слайд сейчас (1, 2, 3)
    this.finished = false;
    this.worldItems = [];    // всё, что на картинке (их не видит камера подписей)
    this.uiItems = [];       // подписи и рамка (их не видит главная камера)
    this.particles = [];     // искры, дым, блёстки
    this.swirl = [];         // снежинки метели
    this.snow = [];          // обычный падающий снег
    this.starFlying = false; // звезда летит - за ней хвост из блёсток
    this.fireOn = false;     // из шахты идёт огонь
    this.beamOn = false;     // от звезды к Щелкунчику летит волшебство

    // главная камера ездит по картинке
    const cam = this.cameras.main;
    cam.setBounds(0, 0, WIDTH, HEIGHT);
    cam.setZoom(1.2);
    cam.centerOn(420, 390);
    cam.fadeIn(400);

    // фон: ночная Караганда, на ёлке ещё нет звезды
    this.addWorld(this.add.image(WIDTH / 2, HEIGHT / 2, 'menu_nostar'));

    // красное небо на втором слайде (сначала прозрачное)
    this.redSky = this.addWorld(this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0x8a1020, 0));

    // огоньки на ёлке (сначала погашены)
    this.treeLights = [];
    const lightColors = [0xffe08a, 0xff9a6a, 0x9ad8ff, 0xffffff, 0xff6a9a];
    for (let i = 0; i < 26; i++) {
      const y = Phaser.Math.Between(235, 480);
      const half = (y - 215) * 0.38;
      const x = STAR_X + Phaser.Math.Between(-half, half);
      const light = this.addWorld(this.add.circle(x, y, 2.5, lightColors[i % 5], 0));
      this.treeLights.push(light);
    }

    // свечение у двери шахты (на втором слайде)
    this.doorGlow = this.addWorld(this.softGlow(1165, 480, 70, 0xff7a2a, 0.7));
    this.doorGlow.setAlpha(0);

    // красные глаза в темноте шахты
    this.eyes = [];
    const eyePlaces = [[1145, 478], [1180, 470], [1160, 505], [1192, 500], [1135, 512]];
    for (let i = 0; i < eyePlaces.length; i++) {
      const ex = eyePlaces[i][0];
      const ey = eyePlaces[i][1];
      const left = this.addWorld(this.add.circle(ex - 3, ey, 1.6, 0xff2a2a, 0));
      const right = this.addWorld(this.add.circle(ex + 3, ey, 1.6, 0xff2a2a, 0));
      this.eyes.push(left, right);
    }

    // игрушечный Щелкунчик лежит в снегу у ёлки (деревянный, без цвета)
    this.nutGlow = this.addWorld(this.softGlow(NUT_X, NUT_Y - 120, 110, 0xfff0b0, 0.6));
    this.nutGlow.setAlpha(0);
    // пока игрушка - маленький, когда оживёт - вырастет
    this.nut = this.addWorld(this.add.image(NUT_X, NUT_Y, 'nut_idle_big').setOrigin(0.5, 1).setScale(0.8).setAngle(90).setTint(0x8a6a4a));
    this.ball = this.addWorld(this.add.image(NUT_X - 58, NUT_Y - 85, 'snowball').setScale(0));

    // Мари приходит справа
    this.mari = this.addWorld(this.add.image(540, 600, 'mari_idle1_big').setOrigin(0.5, 1).setScale(1.5).setFlipX(true));
    this.mariShadow = this.addWorld(this.add.ellipse(540, 598, 90, 16, 0x000000, 0.3));

    // звезда (появится у Мари в руках)
    this.starGlow = this.addWorld(this.softGlow(452, 470, 34, 0xffe08a, 0.7));
    this.starGlow.setScale(0);
    this.star = this.addWorld(this.add.image(452, 470, 'star').setScale(0));

    // мыши и король пока спрятаны в шахте
    this.army = [];
    const armyList = [
      // картинка, куда бежит, размер
      ['miner1_big', 1095, 590, 1.0],
      ['mouse7_big', 1040, 640, 1.1],
      ['miner1_big', 1010, 575, 0.9],
      ['mouse7_big', 1120, 660, 1.2],
      ['miner1_big', 1180, 625, 1.1],
      ['mouse7_big', 980, 610, 1.0]
    ];
    for (let i = 0; i < armyList.length; i++) {
      const info = armyList[i];
      const mouse = this.addWorld(this.add.image(1165, 505, info[0]).setFlipX(true).setOrigin(0.5, 1).setScale(0.15).setVisible(false));
      mouse.goX = info[1];
      mouse.goY = info[2];
      mouse.size = info[3];
      this.army.push(mouse);
    }
    this.kingGlow = this.addWorld(this.softGlow(950, 560, 120, 0xff2a3a, 0.45));
    this.kingGlow.setAlpha(0);
    this.king = this.addWorld(this.add.image(1165, 505, 'king_front_big').setOrigin(0.5, 1).setScale(0.25).setVisible(false));

    // падающий снег по всей картинке
    for (let i = 0; i < 90; i++) {
      const flake = this.addWorld(this.add.circle(Phaser.Math.Between(0, WIDTH), Phaser.Math.Between(0, HEIGHT), Phaser.Math.FloatBetween(0.8, 2), 0xffffff, 0.8));
      flake.speed = Phaser.Math.Between(20, 55);
      flake.wind = Phaser.Math.Between(-12, 6);
      this.snow.push(flake);
    }

    // ---- подписи (вторая камера, без увеличения) ----
    this.uiCam = this.cameras.add(0, 0, WIDTH, HEIGHT);
    // полосы сверху и снизу, как в кино
    this.addUi(this.add.rectangle(WIDTH / 2, 15, WIDTH, 30, 0x000000, 0.85));
    this.addUi(this.add.rectangle(WIDTH / 2, 686, WIDTH, 68, 0x000000, 0.8));
    this.caption = this.addUi(this.add.text(WIDTH / 2, 686, '', {
      fontFamily: FONT, fontSize: '24px', color: '#ffffff', align: 'center', wordWrap: { width: 1180 }
    }).setOrigin(0.5));
    // номер слайда, как страница комикса
    this.pageText = this.addUi(this.add.text(16, 15, '', {
      fontFamily: FONT, fontSize: '15px', color: '#b8a8e8'
    }).setOrigin(0, 0.5));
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

  // одна искорка / блёстка / клуб дыма
  // grow - насколько вырастет к концу жизни (для дыма)
  addParticle(x, y, size, color, vx, vy, life, grow) {
    const p = this.addWorld(this.add.circle(x, y, size, color, 1));
    p.vx = vx;
    p.vy = vy;
    p.life = life;
    p.maxLife = life;
    p.grow = grow || 0;
    p.startAlpha = 1;
    this.particles.push(p);
    return p;
  }

  // мягкое свечение: много кругов с маленькой прозрачностью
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

  // много блёсток разлетаются из одной точки
  burst(x, y, count, color, speed) {
    for (let i = 0; i < count; i++) {
      const a = Math.PI * 2 * i / count;
      const s = Phaser.Math.Between(speed / 2, speed);
      this.addParticle(x, y, Phaser.Math.FloatBetween(1.5, 3), color, Math.cos(a) * s, Math.sin(a) * s, Phaser.Math.FloatBetween(0.5, 0.9));
    }
  }

  showCaption(key, page) {
    this.caption.setText(t(key));
    this.caption.setAlpha(0);
    this.tweens.add({ targets: this.caption, alpha: 1, duration: 400 });
    this.pageText.setText(page + ' / 3');
  }

  // ---------- слайд 1: Мари вешает звезду ----------
  startSlide1() {
    this.slide = 1;
    this.showCaption('prologue_1', 1);
    // камера медленно приближается к ёлке
    this.cameras.main.zoomTo(ZOOM, SLIDE_TIME * 1000, 'Sine.easeInOut');
    this.cameras.main.pan(380, 400, SLIDE_TIME * 1000, 'Sine.easeInOut');

    // Мари идёт к ёлке, чуть подпрыгивая
    this.tweens.add({ targets: [this.mari, this.mariShadow], x: 420, duration: 1400, ease: 'Sine.easeOut' });
    this.tweens.add({ targets: this.mari, y: 592, duration: 160, yoyo: true, repeat: 3 });

    // остановилась, подняла руки - в руках загорается звезда
    this.time.delayedCall(1500, () => {
      this.mari.setFlipX(false);
      this.mari.setTexture('mari_cheer_big');
      this.tweens.add({ targets: this.mari, angle: 3, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.star.setPosition(472, 470);
      this.starGlow.setPosition(472, 470);
      this.tweens.add({ targets: this.star, scale: 1.6, duration: 300, ease: 'Back.easeOut' });
      this.tweens.add({ targets: this.starGlow, scale: 1, duration: 300 });
      this.burst(472, 470, 12, 0xffe08a, 60);
      playSound(this, 'gold', 0.5);
    });

    // звезда взлетает на верхушку ёлки, за ней хвост из блёсток
    this.time.delayedCall(2200, () => {
      this.starFlying = true;
      this.tweens.add({ targets: [this.star, this.starGlow], x: STAR_X, duration: 1500, ease: 'Sine.easeInOut' });
      this.tweens.add({ targets: this.star, angle: 720, duration: 1500 });
      this.tweens.add({
        targets: [this.star, this.starGlow], y: STAR_Y, duration: 1500, ease: 'Quad.easeOut',
        onComplete: () => this.starOnTree()
      });
    });
  }

  // звезда на месте: вспышка, ёлка загорается снизу вверх
  starOnTree() {
    this.starFlying = false;
    this.star.setAngle(0);
    playSound(this, 'tree', 0.6);
    this.burst(STAR_X, STAR_Y, 28, 0xfff0b0, 140);
    this.tweens.add({ targets: this.starGlow, scale: 1.7, duration: 450, yoyo: true, repeat: -1 });
    this.tweens.add({ targets: this.star, angle: 8, duration: 600, yoyo: true, repeat: -1 });
    for (let i = 0; i < this.treeLights.length; i++) {
      const light = this.treeLights[i];
      this.tweens.add({
        targets: light, fillAlpha: 1, duration: 250, delay: (480 - light.y) * 4,
        onComplete: () => {
          this.tweens.add({ targets: light, fillAlpha: 0.3, duration: Phaser.Math.Between(300, 700), yoyo: true, repeat: -1 });
        }
      });
    }
    // Мари радуется - сердечки
    for (let i = 0; i < 3; i++) {
      const heart = this.addWorld(this.add.image(410 + i * 25, 470, 'heart').setScale(0.4).setAlpha(0));
      this.tweens.add({ targets: heart, y: 410, alpha: 1, duration: 600, delay: 300 + i * 220, yoyo: true, hold: 300 });
    }
  }

  // ---------- слайд 2: нашествие из шахты ----------
  startSlide2() {
    this.slide = 2;
    this.showCaption('prologue_2', 2);
    const cam = this.cameras.main;
    cam.pan(1000, 420, 1000, 'Sine.easeInOut');
    cam.zoomTo(1.45, SLIDE_TIME * 1000, 'Sine.easeIn');

    // небо краснеет, земля дрожит
    this.tweens.add({ targets: this.redSky, fillAlpha: 0.22, duration: 1200 });
    this.time.delayedCall(500, () => {
      playSound(this, 'thunder', 0.5);
      cam.shake(600, 0.004);
    });

    // в темноте шахты загораются глаза
    for (let i = 0; i < this.eyes.length; i++) {
      this.tweens.add({ targets: this.eyes[i], fillAlpha: 1, duration: 200, delay: 900 + Math.floor(i / 2) * 180 });
    }

    // огонь и дым из ствола шахты
    this.time.delayedCall(1900, () => {
      this.fireOn = true;
      playSound(this, 'fireball', 0.7);
      cam.shake(400, 0.007);
      this.tweens.add({ targets: this.doorGlow, alpha: 1, duration: 300 });
      this.tweens.add({ targets: this.doorGlow, scale: 1.2, duration: 250, yoyo: true, repeat: -1 });
    });

    // мыши-шахтёры выбегают по одной и становятся ближе (больше)
    for (let i = 0; i < this.army.length; i++) {
      const mouse = this.army[i];
      this.time.delayedCall(2300 + i * 230, () => {
        if (i === 0) {
          for (let j = 0; j < this.eyes.length; j++) this.eyes[j].setVisible(false);
        }
        mouse.setVisible(true);
        playSound(this, 'squeak', 0.3);
        this.tweens.add({ targets: mouse, x: mouse.goX, y: mouse.goY, scale: mouse.size, duration: 700, ease: 'Quad.easeOut' });
        // бегут, подпрыгивая
        this.tweens.add({ targets: mouse, angle: -6, duration: 120, yoyo: true, repeat: -1 });
      });
    }

    // король выходит последним, за ним красное свечение, тянется к ёлке
    this.time.delayedCall(3500, () => {
      this.king.setVisible(true);
      playSound(this, 'roar', 0.8);
      cam.shake(500, 0.01);
      this.tweens.add({ targets: this.king, x: 950, y: 650, scale: 1.5, duration: 800, ease: 'Quad.easeOut' });
      this.tweens.add({ targets: this.kingGlow, alpha: 1, duration: 600, delay: 400 });
      this.tweens.add({ targets: this.king, angle: -9, duration: 450, delay: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    });
  }

  // ---------- слайд 3: Щелкунчик оживает ----------
  startSlide3() {
    this.slide = 3;
    this.showCaption('prologue_3', 3);
    this.fireOn = false;
    const cam = this.cameras.main;
    cam.pan(520, 410, 1000, 'Sine.easeInOut');
    cam.zoomTo(ZOOM, 1000, 'Sine.easeInOut');
    this.tweens.add({ targets: this.redSky, fillAlpha: 0.08, duration: 800 });

    // волшебство летит от звезды к игрушке
    this.time.delayedCall(1000, () => {
      this.beamOn = true;
      playSound(this, 'gold', 0.5);
    });

    // Щелкунчик светится и встаёт
    this.time.delayedCall(2300, () => {
      this.beamOn = false;
      this.tweens.add({ targets: this.nutGlow, alpha: 1, duration: 300 });
      this.tweens.add({
        targets: this.nut, angle: 0, scale: 1.7, duration: 700, ease: 'Back.easeOut',
        onComplete: () => this.nutAlive()
      });
    });
  }

  // ожил! удар барабана, сабля блестит, метель
  nutAlive() {
    const cam = this.cameras.main;
    playSound(this, 'boom', 0.8);
    cam.shake(350, 0.012);
    cam.flash(200, 255, 255, 255);
    this.nut.clearTint();
    this.burst(NUT_X, NUT_Y - 130, 30, 0xffffff, 170);
    this.tweens.add({ targets: this.nutGlow, alpha: 0.35, duration: 600 });

    // блеск на кончике сабли
    const shine = this.addWorld(this.add.image(NUT_X + 55, NUT_Y - 230, 'star').setScale(0).setTint(0xffffff));
    this.tweens.add({ targets: shine, scale: 1.2, angle: 90, duration: 250, yoyo: true, delay: 250 });

    // Мари радуется и подпрыгивает
    this.tweens.add({ targets: this.mari, y: 580, duration: 180, yoyo: true, repeat: 2 });

    // метель закручивается вокруг Щелкунчика, а в руке растёт снежный ком
    for (let i = 0; i < 80; i++) {
      const flake = this.addWorld(this.add.image(NUT_X, NUT_Y - 110, 'snowflake').setScale(Phaser.Math.FloatBetween(0.2, 0.55)).setAlpha(0));
      flake.angleNow = Phaser.Math.FloatBetween(0, Math.PI * 2);
      flake.radius = Phaser.Math.Between(60, 320);
      flake.speed = Phaser.Math.FloatBetween(1.8, 3.8);
      this.swirl.push(flake);
      this.tweens.add({ targets: flake, alpha: 0.9, duration: 300, delay: i * 6 });
    }
    this.tweens.add({ targets: this.ball, scale: 0.45, duration: 1300, delay: 400, ease: 'Sine.easeOut' });
  }

  // конец пролога: белая вспышка и игра
  finish() {
    if (this.finished) return;
    this.finished = true;
    this.tweens.add({
      targets: this.white, fillAlpha: 1, duration: 400,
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

    // падающий снег
    for (let i = 0; i < this.snow.length; i++) {
      const flake = this.snow[i];
      flake.y += flake.speed * dt;
      flake.x += flake.wind * dt;
      if (flake.y > HEIGHT) {
        flake.y = 0;
        flake.x = Phaser.Math.Between(0, WIDTH);
      }
    }

    // хвост из блёсток за летящей звездой
    if (this.starFlying) {
      this.addParticle(this.star.x + Phaser.Math.Between(-6, 6), this.star.y + Phaser.Math.Between(-6, 6),
        Phaser.Math.FloatBetween(1, 2.5), 0xffe08a, Phaser.Math.Between(-20, 20), Phaser.Math.Between(10, 40), 0.6);
    }

    // огонь (искры вверх) и дым из ствола шахты
    if (this.fireOn) {
      const colors = [0xffd34d, 0xff8a3d, 0xff4a2a];
      for (let i = 0; i < 3; i++) {
        this.addParticle(1165 + Phaser.Math.Between(-18, 18), 482, Phaser.Math.FloatBetween(1.5, 4), colors[i],
          Phaser.Math.Between(-60, 30), Phaser.Math.Between(-230, -120), 0.7);
      }
      if (Math.random() < 0.35) {
        const smoke = this.addParticle(1165 + Phaser.Math.Between(-15, 15), 440, 7, 0x3a3048,
          Phaser.Math.Between(-25, 5), Phaser.Math.Between(-70, -40), 1.4, 2.5);
        smoke.startAlpha = 0.6;
      }
    }

    // волшебные блёстки летят от звезды к Щелкунчику
    if (this.beamOn) {
      for (let i = 0; i < 2; i++) {
        const fly = 0.6;
        this.addParticle(STAR_X, STAR_Y, Phaser.Math.FloatBetween(1.5, 3), 0xfff0b0,
          (NUT_X - STAR_X) / fly + Phaser.Math.Between(-30, 30), (NUT_Y - 40 - STAR_Y) / fly + Phaser.Math.Between(-30, 30), fly);
      }
    }

    // двигаем и гасим все частицы
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      const left = Math.max(0, p.life / p.maxLife);
      p.setAlpha(left * p.startAlpha);
      if (p.grow > 0) p.setScale(1 + p.grow * (1 - left));
      if (p.life <= 0) p.destroy();
    }
    this.particles = this.particles.filter(function (p) { return p.life > 0; });

    // метель крутится и сужается к руке Щелкунчика
    for (let i = 0; i < this.swirl.length; i++) {
      const flake = this.swirl[i];
      flake.angleNow += flake.speed * dt;
      if (flake.radius > 45) flake.radius -= 70 * dt;
      flake.x = NUT_X + Math.cos(flake.angleNow) * flake.radius;
      flake.y = NUT_Y - 110 + Math.sin(flake.angleNow) * flake.radius * 0.45;
      flake.angle += 120 * dt;
    }
  }
}

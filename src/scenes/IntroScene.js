import Phaser from 'phaser';
import { FONT, WIDTH, HEIGHT } from '../config.js';
import { t } from '../i18n.js';
import { playSound, playMusic, stopMusic } from '../sound.js';

// Пролог: одна большая картинка ночной Караганды, камера ездит по ней как по комиксу.
// Подписи живут на второй камере, чтобы не увеличивались вместе с миром.
const SLIDE_TIME = 5;
const ZOOM = 1.35;
const STAR = { x: 270, y: 198 };   // верхушка ёлки на картинке
const NUT = { x: 640, y: 615 };
const MINE = { x: 1165, y: 505 };
const { Between, FloatBetween } = Phaser.Math;

const LIGHT_COLORS = [0xffe08a, 0xff9a6a, 0x9ad8ff, 0xffffff, 0xff6a9a];
const EYE_SPOTS = [[1145, 478], [1180, 470], [1160, 505], [1192, 500], [1135, 512]];
const ARMY = [
  ['miner1_big', 1095, 590, 1.0],
  ['mouse7_big', 1040, 640, 1.1],
  ['miner1_big', 1010, 575, 0.9],
  ['mouse7_big', 1120, 660, 1.2],
  ['miner1_big', 1180, 625, 1.1],
  ['mouse7_big', 980, 610, 1.0]
];
const FIRE_COLORS = [0xffd34d, 0xff8a3d, 0xff4a2a];

export default class IntroScene extends Phaser.Scene {
  constructor() {
    super('Intro');
  }

  create() {
    Object.assign(this, {
      time0: 0, slide: 0, finished: false,
      worldItems: [], uiItems: [], particles: [], swirl: [], snow: [],
      starFlying: false, fireOn: false, beamOn: false
    });
    this.uiCam = null;

    const cam = this.cameras.main;
    cam.setBounds(0, 0, WIDTH, HEIGHT).setZoom(1.2).centerOn(420, 390);
    cam.fadeIn(400);

    this.addWorld(this.add.image(WIDTH / 2, HEIGHT / 2, 'menu_nostar'));
    this.redSky = this.addWorld(this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0x8a1020, 0));

    // огоньки по конусу ёлки, пока погашены
    this.treeLights = Array.from({ length: 26 }, (_, i) => {
      const y = Between(235, 480);
      const half = (y - 215) * 0.38;
      return this.addWorld(this.add.circle(STAR.x + Between(-half, half), y, 2.5, LIGHT_COLORS[i % 5], 0));
    });

    this.doorGlow = this.addWorld(this.softGlow(MINE.x, 480, 70, 0xff7a2a, 0.7)).setAlpha(0);
    this.eyes = EYE_SPOTS.flatMap(([ex, ey]) => [-3, 3].map(dx =>
      this.addWorld(this.add.circle(ex + dx, ey, 1.6, 0xff2a2a, 0))));

    // Щелкунчик пока деревянная игрушка, лежит на боку
    this.nutGlow = this.addWorld(this.softGlow(NUT.x, NUT.y - 120, 110, 0xfff0b0, 0.6)).setAlpha(0);
    this.nut = this.addWorld(this.add.image(NUT.x, NUT.y, 'nut_idle_big')
      .setOrigin(0.5, 1).setScale(0.8).setAngle(90).setTint(0x8a6a4a));
    this.ball = this.addWorld(this.add.image(NUT.x - 58, NUT.y - 85, 'snowball').setScale(0));

    this.mari = this.addWorld(this.add.image(540, 600, 'mari_idle1_big').setOrigin(0.5, 1).setScale(1.5).setFlipX(true));
    this.mariShadow = this.addWorld(this.add.ellipse(540, 598, 90, 16, 0x000000, 0.3));

    this.starGlow = this.addWorld(this.softGlow(452, 470, 34, 0xffe08a, 0.7)).setScale(0);
    this.star = this.addWorld(this.add.image(452, 470, 'star').setScale(0));

    this.army = ARMY.map(([texture, goX, goY, size]) => Object.assign(
      this.addWorld(this.add.image(MINE.x, MINE.y, texture).setFlipX(true).setOrigin(0.5, 1).setScale(0.15).setVisible(false)),
      { goX, goY, size }));
    this.kingGlow = this.addWorld(this.softGlow(950, 560, 120, 0xff2a3a, 0.45)).setAlpha(0);
    this.king = this.addWorld(this.add.image(MINE.x, MINE.y, 'king_front_big').setOrigin(0.5, 1).setScale(0.25).setVisible(false));

    for (let i = 0; i < 90; i++) {
      const flake = this.addWorld(this.add.circle(Between(0, WIDTH), Between(0, HEIGHT), FloatBetween(0.8, 2), 0xffffff, 0.8));
      flake.speed = Between(20, 55);
      flake.wind = Between(-12, 6);
      this.snow.push(flake);
    }

    // ---- слой подписей ----
    this.uiCam = this.cameras.add(0, 0, WIDTH, HEIGHT);
    const small = { fontFamily: FONT, fontSize: '15px', color: '#b8a8e8' };
    this.addUi(this.add.rectangle(WIDTH / 2, 15, WIDTH, 30, 0x000000, 0.85));
    this.addUi(this.add.rectangle(WIDTH / 2, 686, WIDTH, 68, 0x000000, 0.8));
    this.caption = this.addUi(this.add.text(WIDTH / 2, 686, '', {
      fontFamily: FONT, fontSize: '24px', color: '#ffffff', align: 'center', wordWrap: { width: 1180 }
    }).setOrigin(0.5));
    this.pageText = this.addUi(this.add.text(16, 15, '', small).setOrigin(0, 0.5));
    this.addUi(this.add.text(WIDTH - 16, 15, t('skip'), small).setOrigin(1, 0.5));
    this.white = this.addUi(this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0xffffff, 0));

    cam.ignore(this.uiItems);
    this.uiCam.ignore(this.worldItems);

    stopMusic();
    playSound(this, 'musicbox', 0.7);

    const skip = () => this.finish();
    this.input.on('pointerdown', skip);
    for (const key of ['SPACE', 'ENTER', 'ESC']) this.input.keyboard.on('keydown-' + key, skip);

    this.startSlide1();
  }

  addWorld(obj) {
    this.worldItems.push(obj);
    this.uiCam?.ignore(obj);
    return obj;
  }

  addUi(obj) {
    this.uiItems.push(obj);
    return obj;
  }

  // grow > 0 - частица раздувается к концу жизни (дым)
  addParticle(x, y, size, color, vx, vy, life, grow = 0) {
    const p = this.addWorld(this.add.circle(x, y, size, color, 1));
    this.particles.push(Object.assign(p, { vx, vy, life, maxLife: life, grow, startAlpha: 1 }));
    return p;
  }

  softGlow(x, y, radius, color, alpha) {
    const g = this.add.graphics({ x, y });
    for (let i = 12; i > 0; i--) g.fillStyle(color, alpha / 12).fillCircle(0, 0, radius * i / 12);
    return g;
  }

  burst(x, y, count, color, speed) {
    for (let i = 0; i < count; i++) {
      const a = Math.PI * 2 * i / count;
      const s = Between(speed / 2, speed);
      this.addParticle(x, y, FloatBetween(1.5, 3), color, Math.cos(a) * s, Math.sin(a) * s, FloatBetween(0.5, 0.9));
    }
  }

  showCaption(key, page) {
    this.caption.setText(t(key)).setAlpha(0);
    this.tweens.add({ targets: this.caption, alpha: 1, duration: 400 });
    this.pageText.setText(`${page} / 3`);
  }

  // 1) Мари вешает звезду
  startSlide1() {
    this.slide = 1;
    this.showCaption('prologue_1', 1);
    const cam = this.cameras.main;
    cam.zoomTo(ZOOM, SLIDE_TIME * 1000, 'Sine.easeInOut');
    cam.pan(380, 400, SLIDE_TIME * 1000, 'Sine.easeInOut');

    this.tweens.add({ targets: [this.mari, this.mariShadow], x: 420, duration: 1400, ease: 'Sine.easeOut' });
    this.tweens.add({ targets: this.mari, y: 592, duration: 160, yoyo: true, repeat: 3 });

    this.time.delayedCall(1500, () => {
      this.mari.setFlipX(false).setTexture('mari_cheer_big');
      this.tweens.add({ targets: this.mari, angle: 3, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.star.setPosition(472, 470);
      this.starGlow.setPosition(472, 470);
      this.tweens.add({ targets: this.star, scale: 1.6, duration: 300, ease: 'Back.easeOut' });
      this.tweens.add({ targets: this.starGlow, scale: 1, duration: 300 });
      this.burst(472, 470, 12, 0xffe08a, 60);
      playSound(this, 'gold', 0.5);
    });

    this.time.delayedCall(2200, () => {
      this.starFlying = true;
      const both = [this.star, this.starGlow];
      this.tweens.add({ targets: both, x: STAR.x, duration: 1500, ease: 'Sine.easeInOut' });
      this.tweens.add({ targets: this.star, angle: 720, duration: 1500 });
      this.tweens.add({ targets: both, y: STAR.y, duration: 1500, ease: 'Quad.easeOut', onComplete: () => this.starOnTree() });
    });
  }

  starOnTree() {
    this.starFlying = false;
    this.star.setAngle(0);
    playSound(this, 'tree', 0.6);
    this.burst(STAR.x, STAR.y, 28, 0xfff0b0, 140);
    this.tweens.add({ targets: this.starGlow, scale: 1.7, duration: 450, yoyo: true, repeat: -1 });
    this.tweens.add({ targets: this.star, angle: 8, duration: 600, yoyo: true, repeat: -1 });
    // ёлка загорается снизу вверх
    for (const light of this.treeLights) {
      this.tweens.add({
        targets: light, fillAlpha: 1, duration: 250, delay: (480 - light.y) * 4,
        onComplete: () => this.tweens.add({ targets: light, fillAlpha: 0.3, duration: Between(300, 700), yoyo: true, repeat: -1 })
      });
    }
    for (let i = 0; i < 3; i++) {
      const heart = this.addWorld(this.add.image(410 + i * 25, 470, 'heart').setScale(0.4).setAlpha(0));
      this.tweens.add({ targets: heart, y: 410, alpha: 1, duration: 600, delay: 300 + i * 220, yoyo: true, hold: 300 });
    }
  }

  // 2) нашествие из шахты
  startSlide2() {
    this.slide = 2;
    this.showCaption('prologue_2', 2);
    const cam = this.cameras.main;
    cam.pan(1000, 420, 1000, 'Sine.easeInOut');
    cam.zoomTo(1.45, SLIDE_TIME * 1000, 'Sine.easeIn');

    this.tweens.add({ targets: this.redSky, fillAlpha: 0.22, duration: 1200 });
    this.time.delayedCall(500, () => {
      playSound(this, 'thunder', 0.5);
      cam.shake(600, 0.004);
    });

    this.eyes.forEach((eye, i) =>
      this.tweens.add({ targets: eye, fillAlpha: 1, duration: 200, delay: 900 + Math.floor(i / 2) * 180 }));

    this.time.delayedCall(1900, () => {
      this.fireOn = true;
      playSound(this, 'fireball', 0.7);
      cam.shake(400, 0.007);
      this.tweens.add({ targets: this.doorGlow, alpha: 1, duration: 300 });
      this.tweens.add({ targets: this.doorGlow, scale: 1.2, duration: 250, yoyo: true, repeat: -1 });
    });

    this.army.forEach((mouse, i) => this.time.delayedCall(2300 + i * 230, () => {
      if (i === 0) this.eyes.forEach(eye => eye.setVisible(false));
      mouse.setVisible(true);
      playSound(this, 'squeak', 0.3);
      this.tweens.add({ targets: mouse, x: mouse.goX, y: mouse.goY, scale: mouse.size, duration: 700, ease: 'Quad.easeOut' });
      this.tweens.add({ targets: mouse, angle: -6, duration: 120, yoyo: true, repeat: -1 });
    }));

    this.time.delayedCall(3500, () => {
      this.king.setVisible(true);
      playSound(this, 'roar', 0.8);
      cam.shake(500, 0.01);
      this.tweens.add({ targets: this.king, x: 950, y: 650, scale: 1.5, duration: 800, ease: 'Quad.easeOut' });
      this.tweens.add({ targets: this.kingGlow, alpha: 1, duration: 600, delay: 400 });
      this.tweens.add({ targets: this.king, angle: -9, duration: 450, delay: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    });
  }

  // 3) Щелкунчик оживает
  startSlide3() {
    this.slide = 3;
    this.showCaption('prologue_3', 3);
    this.fireOn = false;
    const cam = this.cameras.main;
    cam.pan(520, 410, 1000, 'Sine.easeInOut');
    cam.zoomTo(ZOOM, 1000, 'Sine.easeInOut');
    this.tweens.add({ targets: this.redSky, fillAlpha: 0.08, duration: 800 });

    this.time.delayedCall(1000, () => {
      this.beamOn = true;
      playSound(this, 'gold', 0.5);
    });
    this.time.delayedCall(2300, () => {
      this.beamOn = false;
      this.tweens.add({ targets: this.nutGlow, alpha: 1, duration: 300 });
      this.tweens.add({ targets: this.nut, angle: 0, scale: 1.7, duration: 700, ease: 'Back.easeOut', onComplete: () => this.nutAlive() });
    });
  }

  nutAlive() {
    const cam = this.cameras.main;
    playSound(this, 'boom', 0.8);
    cam.shake(350, 0.012);
    cam.flash(200, 255, 255, 255);
    this.nut.clearTint();
    this.burst(NUT.x, NUT.y - 130, 30, 0xffffff, 170);
    this.tweens.add({ targets: this.nutGlow, alpha: 0.35, duration: 600 });

    const shine = this.addWorld(this.add.image(NUT.x + 55, NUT.y - 230, 'star').setScale(0).setTint(0xffffff));
    this.tweens.add({ targets: shine, scale: 1.2, angle: 90, duration: 250, yoyo: true, delay: 250 });
    this.tweens.add({ targets: this.mari, y: 580, duration: 180, yoyo: true, repeat: 2 });

    // метель вокруг Щелкунчика, в руке растёт снежок
    for (let i = 0; i < 80; i++) {
      const flake = this.addWorld(this.add.image(NUT.x, NUT.y - 110, 'snowflake').setScale(FloatBetween(0.2, 0.55)).setAlpha(0));
      Object.assign(flake, { angleNow: FloatBetween(0, Math.PI * 2), radius: Between(60, 320), speed: FloatBetween(1.8, 3.8) });
      this.swirl.push(flake);
      this.tweens.add({ targets: flake, alpha: 0.9, duration: 300, delay: i * 6 });
    }
    this.tweens.add({ targets: this.ball, scale: 0.45, duration: 1300, delay: 400, ease: 'Sine.easeOut' });
  }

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

    if (this.slide === 1 && this.time0 >= SLIDE_TIME) this.startSlide2();
    if (this.slide === 2 && this.time0 >= SLIDE_TIME * 2) this.startSlide3();
    if (this.slide === 3 && this.time0 >= SLIDE_TIME * 3) this.finish();

    for (const flake of this.snow) {
      flake.y += flake.speed * dt;
      flake.x += flake.wind * dt;
      if (flake.y > HEIGHT) {
        flake.y = 0;
        flake.x = Between(0, WIDTH);
      }
    }

    if (this.starFlying) {
      this.addParticle(this.star.x + Between(-6, 6), this.star.y + Between(-6, 6),
        FloatBetween(1, 2.5), 0xffe08a, Between(-20, 20), Between(10, 40), 0.6);
    }

    if (this.fireOn) {
      for (const color of FIRE_COLORS) {
        this.addParticle(MINE.x + Between(-18, 18), 482, FloatBetween(1.5, 4), color, Between(-60, 30), Between(-230, -120), 0.7);
      }
      if (Math.random() < 0.35) {
        this.addParticle(MINE.x + Between(-15, 15), 440, 7, 0x3a3048, Between(-25, 5), Between(-70, -40), 1.4, 2.5).startAlpha = 0.6;
      }
    }

    if (this.beamOn) {
      const fly = 0.6;
      for (let i = 0; i < 2; i++) {
        this.addParticle(STAR.x, STAR.y, FloatBetween(1.5, 3), 0xfff0b0,
          (NUT.x - STAR.x) / fly + Between(-30, 30), (NUT.y - 40 - STAR.y) / fly + Between(-30, 30), fly);
      }
    }

    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      const left = Math.max(0, p.life / p.maxLife);
      p.setAlpha(left * p.startAlpha);
      if (p.grow > 0) p.setScale(1 + p.grow * (1 - left));
      if (p.life <= 0) p.destroy();
    }
    this.particles = this.particles.filter(p => p.life > 0);

    // метель сужается к руке Щелкунчика
    for (const flake of this.swirl) {
      flake.angleNow += flake.speed * dt;
      if (flake.radius > 45) flake.radius -= 70 * dt;
      flake.x = NUT.x + Math.cos(flake.angleNow) * flake.radius;
      flake.y = NUT.y - 110 + Math.sin(flake.angleNow) * flake.radius * 0.45;
      flake.angle += 120 * dt;
    }
  }
}

import Phaser from 'phaser';
import { FONT, WIDTH, HEIGHT } from '../config.js';
import { t } from '../i18n.js';
import { playSound, playMusic, stopMusic } from '../sound.js';
import { load, save } from '../storage.js';

const CX = WIDTH / 2;

// мягкое свечение: стопка кругов с маленькой прозрачностью
function softGlow(scene, x, y, radius, color, alpha, steps = 14) {
  const g = scene.add.graphics();
  for (let i = steps; i > 0; i--) g.fillStyle(color, alpha / steps).fillCircle(0, 0, radius * i / steps);
  return g.setPosition(x, y);
}

// data из GameScene: { win, score, kills, flakes, built, lives, time, level }
export default class ResultScene extends Phaser.Scene {
  constructor() {
    super('Result');
  }

  create(data) {
    const { win, score, level = 1 } = data;
    this.add.image(CX, HEIGHT / 2, 'bg');
    playMusic(this, win ? 'win_music' : 'lose_music');

    // NB: тут нельзя setDepth на повёрнутых/твинящихся спрайтах -
    // в Phaser 4 они тогда рисуются обрезанными по диагонали
    if (win) {
      // рассвет: тёплая заливка + розовое небо полосами
      this.add.rectangle(CX, HEIGHT / 2, WIDTH, HEIGHT, 0xffb380, 0.24);
      for (let i = 0; i < 12; i++) this.add.rectangle(CX, i * 20 + 10, WIDTH, 20, 0xff9ec4, 0.2 * (1 - i / 12));

      const glow = softGlow(this, 200, 500, 190, 0xfff0b0, 0.35);
      this.tweens.add({ targets: glow, alpha: 0.6, duration: 1200, yoyo: true, repeat: -1 });
      this.add.image(200, 680, 'tree_nostar_big').setOrigin(0.5, 1).setScale(1.7);
      // верхушка ёлки: 248px высоты, звезда в 15px от верха (в пикселях картинки)
      this.add.image(200, 680 - 248 * 1.7 + 15 * 1.7, 'snowflake').setScale(1.6);

      this.add.ellipse(1040, 704, 240, 30, 0x000000, 0.25);
      this.add.image(1095, 708, 'nut_idle_big').setOrigin(0.5, 1).setScale(1.6).setTint(0xf3dcc0);
      const mari = this.add.image(1000, 712, 'mari_e4_big').setOrigin(0.5, 1).setScale(2);
      this.tweens.add({ targets: mari, angle: 3, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.time.addEvent({
        delay: 650, loop: true, callback: () => {
          const heart = this.add.image(1045 + Phaser.Math.Between(-50, 50), 470, 'heart').setScale(0.8);
          this.tweens.add({ targets: heart, y: 380, alpha: 0, duration: 1600, onComplete: () => heart.destroy() });
        }
      });
    } else {
      this.add.rectangle(CX, HEIGHT / 2, WIDTH, HEIGHT, 0x0a0420, 0.45);
      this.add.image(200, 680, 'tree_nostar_big').setOrigin(0.5, 1).setScale(1.7).setTint(0x4a4560);

      // сугроб рисуем первым, чтобы он не закрыл Мари
      this.add.image(270, 712, 'drift_mid_big').setOrigin(0.5, 1).setScale(1.9).setTint(0xb8b0d8);
      this.add.image(300, 704, 'mari_sad_big').setOrigin(0.5, 1).setScale(1.6).setTint(0xc8c0e0);

      this.add.image(925, 704, 'mouse7_big').setFlipX(true).setOrigin(0.5, 1).setScale(1.45);
      this.add.image(1215, 712, 'miner1_big').setFlipX(true).setOrigin(0.5, 1).setScale(1.35);
      const king = this.add.image(1075, 712, 'king_front_big').setOrigin(0.5, 1).setScale(1.6);
      this.tweens.add({ targets: king, y: 704, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      const starGlow = softGlow(this, 1000, 385, 70, 0xffd34d, 0.5);
      const star = this.add.image(1000, 385, 'star').setScale(2.8);
      this.tweens.add({ targets: [star, starGlow], y: 370, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.tweens.add({ targets: star, angle: 12, duration: 900, yoyo: true, repeat: -1 });
    }

    this.add.text(CX, 80, t(win ? 'win_title' : 'lose_title'), {
      fontFamily: FONT, fontSize: '40px', fontStyle: 'bold', color: win ? '#ffe7a8' : '#ff9a9a', stroke: '#0b1d3a', strokeThickness: 6
    }).setOrigin(0.5);
    this.add.text(CX, 145, t(win ? 'win_text' : 'lose_text'), {
      fontFamily: FONT, fontSize: '18px', color: '#ffffff', align: 'center', wordWrap: { width: 520 }, stroke: '#0b1d3a', strokeThickness: 4
    }).setOrigin(0.5);
    this.add.text(CX, 200, t('level_n', level), { fontFamily: FONT, fontSize: '18px', color: '#dcd0ff', stroke: '#0b1d3a', strokeThickness: 3 }).setOrigin(0.5);

    this.add.rectangle(CX, 300, 380, 156, 0x050f24, 0.7);
    const sec = String(data.time % 60).padStart(2, '0');
    const stats = [
      [t('stat_flakes'), data.flakes],
      [t('stat_kills'), data.kills],
      [t('stat_built'), data.built],
      [t('stat_lives'), data.lives],
      [t('stat_time'), `${Math.floor(data.time / 60)}:${sec}`]
    ];
    stats.forEach(([label, value], i) => {
      this.add.text(CX - 170, 242 + i * 28, label, { fontFamily: FONT, fontSize: '17px', color: '#bfe3ff' });
      this.add.text(CX + 170, 242 + i * 28, String(value), { fontFamily: FONT, fontSize: '17px', color: '#ffffff' }).setOrigin(1, 0);
    });

    // рекорд у каждого уровня свой, в меню показываем сумму
    const bestKey = 'nutcracker-best-' + level;
    let best = Number(load(bestKey)) || 0;
    const newBest = score > best;
    if (newBest) {
      best = score;
      save(bestKey, best);
    }
    this.add.text(CX, 440, `${t('hud_score')}: ${score}`, {
      fontFamily: FONT, fontSize: '28px', fontStyle: 'bold', color: '#ffe7a8', stroke: '#0b1d3a', strokeThickness: 4
    }).setOrigin(0.5);
    let bestLine = '';
    if (best > 0) bestLine = newBest ? t('new_best') : `${t('hud_best')}: ${best}`;
    this.add.text(CX, 476, bestLine, { fontFamily: FONT, fontSize: '18px', color: '#ffffff' }).setOrigin(0.5);

    const startLevel = (n) => {
      playMusic(this, 'music');
      this.scene.start('Game', { level: n });
    };
    const button = (x, text, color, onClick) => this.add.text(x, 570, text, { fontFamily: FONT, fontSize: '26px', color: '#ffffff', backgroundColor: color })
      .setOrigin(0.5).setPadding(24, 10).setInteractive({ useHandCursor: true })
      .on('pointerdown', () => {
        playSound(this, 'click');
        onClick();
      });

    // после победы на 1-2 уровне в середине кнопка "Дальше", остальные раздвигаем
    const hasNext = win && level < 3;
    const spread = hasNext ? 190 : 110;
    if (hasNext) {
      button(CX, t('next_level'), '#7a4ad8', () => {
        save('nutcracker-level', level + 1);
        startLevel(level + 1);
      });
    }
    button(CX - spread, t('restart'), '#2a7a4a', () => startLevel(level));
    button(CX + spread, t('menu'), '#1c2b4a', () => {
      stopMusic();
      this.scene.start('Menu');
    });
    this.input.keyboard.on('keydown-ENTER', () => startLevel(level));
  }
}

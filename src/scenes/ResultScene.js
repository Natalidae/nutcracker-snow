import Phaser from 'phaser';
import { FONT, WIDTH, HEIGHT } from '../config.js';
import { t } from '../i18n.js';
import { playSound, playMusic, stopMusic } from '../sound.js';

// ---------- Сцена 3: результат ----------
export default class ResultScene extends Phaser.Scene {
  constructor() {
    super('Result');
  }

  // data приходит из GameScene: win, score, kills, flakes, built, lives, time
  create(data) {
    // фон - та же Караганда, что и в игре
    this.add.image(WIDTH / 2, HEIGHT / 2, 'bg');
    const cx = WIDTH / 2;

    if (data.win) {
      // рассвет: тёплый свет поверх ночи, сверху розовее
      this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0xffb380, 0.24);
      // небо сверху розовеет (полосы с убывающей прозрачностью)
      for (let i = 0; i < 12; i++) {
        this.add.rectangle(WIDTH / 2, i * 20 + 10, WIDTH, 20, 0xff9ec4, 0.2 * (1 - i / 12));
      }

      // сияющая ёлка
      const glow = this.softGlow(200, 500, 190, 0xfff0b0, 0.35);
      this.tweens.add({ targets: glow, alpha: 0.6, duration: 1200, yoyo: true, repeat: -1 });
      this.add.image(200, 680, 'tree_nostar_big').setOrigin(0.5, 1).setScale(1.7);
      this.add.image(200, 680 - 248 * 1.7 + 15 * 1.7, 'snowflake').setScale(1.6); // на ёлке снежинка

      // Мари обнимает Щелкунчика (он снова деревянная игрушка)
      this.add.ellipse(1040, 704, 240, 30, 0x000000, 0.25);
      this.add.image(1095, 708, 'nut_idle_big').setOrigin(0.5, 1).setScale(1.6).setTint(0xf3dcc0);
      const mari = this.add.image(1000, 712, 'mari_e4_big').setOrigin(0.5, 1).setScale(2);
      this.tweens.add({ targets: mari, angle: 3, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      // сердечки над ними
      this.time.addEvent({
        delay: 650, loop: true, callback: () => {
          const heart = this.add.image(1045 + Phaser.Math.Between(-50, 50), 470, 'heart').setScale(0.8);
          this.tweens.add({
            targets: heart, y: 380, alpha: 0, duration: 1600,
            onComplete: function () { heart.destroy(); }
          });
        }
      });
    } else {
      // ночь стала темнее, ёлка погасла
      this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0x0a0420, 0.45);
      this.add.image(200, 680, 'tree_nostar_big').setOrigin(0.5, 1).setScale(1.7).setTint(0x4a4560);   // звезду утащили

      // Мари со сломанным Щелкунчиком сидит в сугробе
      // сугроб сзади, чтобы не закрывать Мари и сломанного Щелкунчика рядом с ней
      this.add.image(270, 712, 'drift_mid_big').setOrigin(0.5, 1).setScale(1.9).setTint(0xb8b0d8);
      this.add.image(300, 704, 'mari_sad_big').setOrigin(0.5, 1).setScale(1.6).setTint(0xc8c0e0);

      // Мышиный король торжествует с похищенной звездой
      this.add.image(925, 704, 'mouse7_big').setFlipX(true).setOrigin(0.5, 1).setScale(1.45);
      this.add.image(1215, 712, 'miner1_big').setFlipX(true).setOrigin(0.5, 1).setScale(1.35);
      const king = this.add.image(1075, 712, 'king_front_big').setOrigin(0.5, 1).setScale(1.6);
      this.tweens.add({ targets: king, y: 704, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      const starGlow = this.softGlow(1000, 385, 70, 0xffd34d, 0.5);
      const star = this.add.image(1000, 385, 'star').setScale(2.8);
      this.tweens.add({ targets: [star, starGlow], y: 370, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.tweens.add({ targets: star, angle: 12, duration: 900, yoyo: true, repeat: -1 });
    }

    let title = t('lose_title');
    let text = t('lose_text');
    let color = '#ff9a9a';
    if (data.win) {
      title = t('win_title');
      text = t('win_text');
      color = '#ffe7a8';
    }

    this.add.text(cx, 80, title, {
      fontFamily: FONT, fontSize: '40px', fontStyle: 'bold', color: color, stroke: '#0b1d3a', strokeThickness: 6
    }).setOrigin(0.5);
    this.add.text(cx, 145, text, {
      fontFamily: FONT, fontSize: '18px', color: '#ffffff', align: 'center', wordWrap: { width: 520 }, stroke: '#0b1d3a', strokeThickness: 4
    }).setOrigin(0.5);

    // статистика
    this.add.rectangle(cx, 300, 380, 156, 0x050f24, 0.7);
    let sec = data.time % 60;
    if (sec < 10) sec = '0' + sec;
    const lines = [
      [t('stat_flakes'), data.flakes],
      [t('stat_kills'), data.kills],
      [t('stat_built'), data.built],
      [t('stat_lives'), data.lives],
      [t('stat_time'), Math.floor(data.time / 60) + ':' + sec]
    ];
    for (let i = 0; i < lines.length; i++) {
      this.add.text(cx - 170, 242 + i * 28, lines[i][0], { fontFamily: FONT, fontSize: '17px', color: '#bfe3ff' });
      this.add.text(cx + 170, 242 + i * 28, String(lines[i][1]), { fontFamily: FONT, fontSize: '17px', color: '#ffffff' }).setOrigin(1, 0);
    }

    // счёт и рекорд (localStorage может не работать, поэтому try)
    // у каждого уровня свой рекорд
    const bestKey = 'nutcracker-best-' + (data.level || 1);
    let best = 0;
    try {
      best = Number(localStorage.getItem(bestKey)) || 0;
    } catch (e) {
      best = 0;
    }
    let newBest = false;
    if (data.score > best) {
      best = data.score;
      newBest = true;
      try {
        localStorage.setItem(bestKey, String(best));
      } catch (e) {
        // ничего
      }
    }
    this.add.text(cx, 440, t('hud_score') + ': ' + data.score, {
      fontFamily: FONT, fontSize: '28px', fontStyle: 'bold', color: '#ffe7a8', stroke: '#0b1d3a', strokeThickness: 4
    }).setOrigin(0.5);
    let bestLine = t('hud_best') + ': ' + best;
    if (newBest && best > 0) bestLine = t('new_best');
    if (best === 0) bestLine = '';
    this.add.text(cx, 476, bestLine, { fontFamily: FONT, fontSize: '18px', color: '#ffffff' }).setOrigin(0.5);

    // кнопки
    const level = data.level || 1;
    this.add.text(cx, 200, t('level_n', level), { fontFamily: FONT, fontSize: '18px', color: '#dcd0ff', stroke: '#0b1d3a', strokeThickness: 3 }).setOrigin(0.5);

    // если победили и есть следующий уровень - три кнопки, иначе две
    let againX = cx - 110;
    let menuX = cx + 110;
    if (data.win && level < 3) {
      againX = cx - 190;
      menuX = cx + 190;
      const next = this.makeButton(cx, 570, t('next_level'), '#7a4ad8');
      next.on('pointerdown', () => {
        playSound(this, 'click');
        try {
          localStorage.setItem('nutcracker-level', String(level + 1));
        } catch (e) {
          // ничего
        }
        playMusic(this, 'music');
        this.scene.start('Game', { level: level + 1 });
      });
    }

    const again = this.makeButton(againX, 570, t('restart'), '#2a7a4a');
    again.on('pointerdown', () => {
      playSound(this, 'click');
      playMusic(this, 'music');
      this.scene.start('Game', { level: level }); // перезапуск того же уровня
    });
    const menu = this.makeButton(menuX, 570, t('menu'), '#1c2b4a');
    menu.on('pointerdown', () => {
      playSound(this, 'click');
      stopMusic();
      this.scene.start('Menu');
    });

    this.input.keyboard.on('keydown-ENTER', () => {
      playMusic(this, 'music');
      this.scene.start('Game', { level: level });
    });
  }

  // мягкое свечение: много кругов с маленькой прозрачностью
  softGlow(x, y, radius, color, alpha) {
    const g = this.add.graphics();
    const steps = 14;
    for (let i = steps; i > 0; i--) {
      g.fillStyle(color, alpha / steps);
      g.fillCircle(0, 0, radius * i / steps);
    }
    g.x = x;
    g.y = y;
    return g;
  }

  makeButton(x, y, text, color) {
    const button = this.add.text(x, y, text, { fontFamily: FONT, fontSize: '26px', color: '#ffffff', backgroundColor: color })
      .setOrigin(0.5).setPadding(24, 10).setInteractive({ useHandCursor: true });
    return button;
  }
}

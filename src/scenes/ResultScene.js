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
    this.add.image(WIDTH / 2, HEIGHT / 2, 'bg');
    const cx = WIDTH / 2;

    if (data.win) {
      // утро: тёплый свет поверх ночи
      this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0xffb380, 0.25);
      this.add.image(170, 560, 'tree_nostar').setScale(1.3);
      this.add.image(170, 478, 'snowflake').setScale(2.2);       // на ёлке снежинка
      this.add.image(1080, 560, 'nutcracker').setScale(1.4).setTint(0xc8955a);   // снова деревянная игрушка
    } else {
      this.add.image(170, 560, 'tree_nostar').setScale(1.3);   // звезду утащили
      this.add.image(1060, 620, 'mouse').setScale(1.1);
      this.add.image(960, 640, 'mouse_miner').setScale(0.9);
      this.add.image(1150, 600, 'mouse_king').setScale(0.6);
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
    let best = 0;
    try {
      best = Number(localStorage.getItem('nutcracker-best')) || 0;
    } catch (e) {
      best = 0;
    }
    let newBest = false;
    if (data.score > best) {
      best = data.score;
      newBest = true;
      try {
        localStorage.setItem('nutcracker-best', String(best));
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
    const again = this.makeButton(cx - 110, 570, t('restart'), '#2a7a4a');
    again.on('pointerdown', () => {
      playSound(this, 'click');
      playMusic(this, 'music');
      this.scene.start('Game'); // перезапуск
    });
    const menu = this.makeButton(cx + 110, 570, t('menu'), '#1c2b4a');
    menu.on('pointerdown', () => {
      playSound(this, 'click');
      stopMusic();
      this.scene.start('Menu');
    });

    this.input.keyboard.on('keydown-ENTER', () => {
      playMusic(this, 'music');
      this.scene.start('Game');
    });
  }

  makeButton(x, y, text, color) {
    const button = this.add.text(x, y, text, { fontFamily: FONT, fontSize: '26px', color: '#ffffff', backgroundColor: color })
      .setOrigin(0.5).setPadding(24, 10).setInteractive({ useHandCursor: true });
    return button;
  }
}

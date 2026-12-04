import Phaser from 'phaser';
import { FONT, WIDTH, HEIGHT } from '../config.js';
import { t, setLanguage, getLanguage } from '../i18n.js';
import { playSound, playMusic, toggleSound, loadSoundSetting } from '../sound.js';

// ---------- Сцена 1: меню ----------
export default class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu');
  }

  create() {
    loadSoundSetting(this);

    // фон
    this.add.image(WIDTH / 2, HEIGHT / 2, 'bg');

    // падающий снег (как было в первом main.js)
    this.flakes = [];
    for (let i = 0; i < 100; i++) {
      const x = Phaser.Math.Between(0, WIDTH);
      const y = Phaser.Math.Between(0, HEIGHT);
      const r = Phaser.Math.Between(2, 4);
      const flake = this.add.circle(x, y, r, 0xffffff, 0.8);
      flake.speed = Phaser.Math.Between(30, 80);
      this.flakes.push(flake);
    }

    // ёлка и Щелкунчик для красоты
    this.add.image(170, 560, 'tree').setScale(1.3);
    this.add.image(1080, 560, 'nutcracker').setScale(1.4);
    this.add.image(1120, 520, 'saber').setScale(1.4).setAngle(30);
    this.add.image(880, 650, 'mouse').setFlipX(true).setScale(0.9);
    this.add.image(960, 640, 'mouse_king').setFlipX(true).setScale(0.5).setAlpha(0.85);

    // название
    this.add.text(WIDTH / 2, 90, t('title'), {
      fontFamily: FONT, fontSize: '56px', fontStyle: 'bold', color: '#ffe7a8', stroke: '#0b1d3a', strokeThickness: 6
    }).setOrigin(0.5);

    // коротко о сюжете
    this.add.text(WIDTH / 2, 170, t('intro'), {
      fontFamily: FONT, fontSize: '18px', color: '#ffffff', align: 'center', wordWrap: { width: 760 },
      stroke: '#0b1d3a', strokeThickness: 4
    }).setOrigin(0.5);

    // главная подсказка про валюту
    this.add.text(WIDTH / 2, 214, '❄ ' + t('currency') + ' ❄', {
      fontFamily: FONT, fontSize: '22px', color: '#bfe3ff', fontStyle: 'bold', stroke: '#0b1d3a', strokeThickness: 4
    }).setOrigin(0.5);

    // кнопка "Играть"
    const playButton = this.add.text(WIDTH / 2, 340, t('play'), {
      fontFamily: FONT, fontSize: '36px', color: '#ffffff', backgroundColor: '#2a7a4a'
    }).setOrigin(0.5).setPadding(32, 12).setInteractive({ useHandCursor: true });

    playButton.on('pointerover', function () { playButton.setBackgroundColor('#3a9a5e'); });
    playButton.on('pointerout', function () { playButton.setBackgroundColor('#2a7a4a'); });
    playButton.on('pointerdown', () => {
      playSound(this, 'click');
      playMusic(this, 'music'); // музыка только после клика, так требует браузер
      this.scene.start('Game');
    });

    // Enter тоже запускает игру
    this.input.keyboard.on('keydown-ENTER', () => {
      playMusic(this, 'music');
      this.scene.start('Game');
    });

    // выбор языка
    this.add.text(WIDTH / 2, 420, t('language') + ':', { fontFamily: FONT, fontSize: '18px', color: '#ffffff' }).setOrigin(0.5);
    const langs = ['ru', 'kk', 'en'];
    for (let i = 0; i < langs.length; i++) {
      const lang = langs[i];
      let color = '#1c2b4a';
      if (lang === getLanguage()) color = '#4a6fd8';
      const button = this.add.text(WIDTH / 2 - 70 + i * 70, 458, lang.toUpperCase(), {
        fontFamily: FONT, fontSize: '20px', color: '#ffffff', backgroundColor: color
      }).setOrigin(0.5).setPadding(12, 6).setInteractive({ useHandCursor: true });
      button.on('pointerdown', () => {
        setLanguage(lang);
        this.scene.restart(); // перерисовать меню на новом языке
      });
    }

    // рекорд
    let best = 0;
    try {
      best = Number(localStorage.getItem('nutcracker-best')) || 0;
    } catch (e) {
      best = 0;
    }
    if (best > 0) {
      this.add.text(WIDTH / 2, 510, t('hud_best') + ': ' + best, { fontFamily: FONT, fontSize: '20px', color: '#ffe7a8' }).setOrigin(0.5);
    }

    // звук
    const soundButton = this.add.text(WIDTH - 20, 20, this.sound.mute ? '🔇' : '🔊', { fontFamily: FONT, fontSize: '26px' })
      .setOrigin(1, 0).setInteractive({ useHandCursor: true });
    soundButton.on('pointerdown', () => {
      toggleSound(this);
      soundButton.setText(this.sound.mute ? '🔇' : '🔊');
    });

    this.add.text(WIDTH / 2, HEIGHT - 20, t('easter_1'), { fontFamily: FONT, fontSize: '14px', color: '#5a7aa8' }).setOrigin(0.5);
  }

  update(time, delta) {
    for (const f of this.flakes) {
      f.y += f.speed * delta / 1000;
      if (f.y > HEIGHT + 10) {
        f.y = -10;
        f.x = Phaser.Math.Between(0, WIDTH);
      }
    }
  }
}

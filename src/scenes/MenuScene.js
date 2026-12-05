import Phaser from 'phaser';
import { FONT, WIDTH, HEIGHT } from '../config.js';
import { t, setLanguage, getLanguage } from '../i18n.js';
import { playSound, playMusic, toggleSound, loadSoundSetting } from '../sound.js';
import Mari from '../objects/Mari.js';
import { getDifficulty, setDifficulty } from '../difficulty.js';

// ---------- Сцена 1: меню ----------
export default class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu');
  }

  create() {
    loadSoundSetting(this);

    // фон: ночная Караганда с ёлкой и шахтой (menu.jpg)
    this.add.image(WIDTH / 2, HEIGHT / 2, 'menu_bg');

    // падающий снег (как было в первом main.js)
    this.flakes = [];
    for (let i = 0; i < 100; i++) {
      const x = Phaser.Math.Between(0, WIDTH);
      const y = Phaser.Math.Between(0, HEIGHT);
      const r = Phaser.Math.Between(1, 3);
      const flake = this.add.circle(x, y, r, 0xffffff, 0.8).setDepth(50);
      flake.speed = Phaser.Math.Between(30, 80);
      this.flakes.push(flake);
    }

    // наши герои: Мари и Щелкунчик у ёлки, Мышиный король у шахты
    // герои крупно и на переднем плане (depth выше панели и снега)
    const mari = Mari.pose(this, 300, 700, 'mari_idle1_big', 1.6, 60);
    this.tweens.add({ targets: mari, angle: 3, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.time.addEvent({
      delay: 2600, loop: true, callback: () => {
        mari.setTexture('mari_cheer_big'); // машет Щелкунчику
        this.time.delayedCall(700, () => mari.setTexture('mari_idle1_big'));
      }
    });
    this.add.ellipse(400, 706, 110, 20, 0x000000, 0.3).setDepth(59);
    this.add.image(400, 710, 'nut_idle_big').setOrigin(0.5, 1).setScale(1.5).setDepth(61);
    this.add.ellipse(1015, 700, 170, 26, 0x000000, 0.3).setDepth(59);
    const king = this.add.image(1015, 704, 'king_front_big').setOrigin(0.5, 1).setScale(1.4).setDepth(60);
    this.tweens.add({ targets: king, scaleY: 1.44, duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.add.image(880, 704, 'mouse7_big').setFlipX(true).setOrigin(0.5, 1).setScale(1.3).setDepth(61);
    this.add.image(1165, 708, 'miner1_big').setFlipX(true).setOrigin(0.5, 1).setScale(1.15).setDepth(61);

    // название
    const titleStyle = {
      fontFamily: FONT, fontSize: '60px', fontStyle: 'bold', color: '#efe6ff', align: 'center',
      stroke: '#2a1650', strokeThickness: 8, lineSpacing: -6
    };
    this.add.text(WIDTH / 2, 150, t('title').replace(': ', ':\n'), titleStyle)
      .setOrigin(0.5).setShadow(0, 4, '#8a5cff', 10, true, true);

    // линия с молотками
    const line = this.add.graphics();
    line.lineStyle(2, 0xcbb8ff, 0.7);
    line.lineBetween(WIDTH / 2 - 300, 252, WIDTH / 2 - 40, 252);
    line.lineBetween(WIDTH / 2 + 40, 252, WIDTH / 2 + 300, 252);
    this.add.text(WIDTH / 2, 252, '⚒', { fontFamily: FONT, fontSize: '30px', color: '#efe6ff' }).setOrigin(0.5);

    // коротко о сюжете
    this.add.text(WIDTH / 2, 298, t('intro'), {
      fontFamily: FONT, fontSize: '19px', color: '#ffffff', align: 'center', wordWrap: { width: 560 },
      stroke: '#1a0f38', strokeThickness: 4
    }).setOrigin(0.5);

    // главная подсказка про валюту
    this.add.text(WIDTH / 2, 348, '❄ ' + t('currency') + ' ❄', {
      fontFamily: FONT, fontSize: '22px', color: '#cfe6ff', fontStyle: 'bold', stroke: '#1a0f38', strokeThickness: 4
    }).setOrigin(0.5);

    // стеклянная панель под кнопками
    const panel = this.add.graphics();
    panel.fillStyle(0x140c2e, 0.6);
    panel.fillRoundedRect(WIDTH / 2 - 170, 418, 340, 280, 22);
    panel.lineStyle(1, 0xcbb8ff, 0.35);
    panel.strokeRoundedRect(WIDTH / 2 - 170, 418, 340, 280, 22);

    // кнопка "Играть"
    const btn = this.add.graphics();
    const drawButton = function (hover) {
      btn.clear();
      btn.fillStyle(hover ? 0x3d2a75 : 0x2a1d4f, 0.95);
      btn.fillRoundedRect(WIDTH / 2 - 125, 440, 250, 70, 20);
      btn.lineStyle(3, hover ? 0xffffff : 0xcbb8ff, 1);
      btn.strokeRoundedRect(WIDTH / 2 - 125, 440, 250, 70, 20);
    };
    drawButton(false);
    const playButton = this.add.text(WIDTH / 2, 475, '▶  ' + t('play'), {
      fontFamily: FONT, fontSize: '34px', fontStyle: 'bold', color: '#ffffff'
    }).setOrigin(0.5);
    const zone = this.add.zone(WIDTH / 2, 475, 250, 70).setInteractive({ useHandCursor: true });

    zone.on('pointerover', function () { drawButton(true); });
    zone.on('pointerout', function () { drawButton(false); });
    zone.on('pointerdown', () => {
      playSound(this, 'click');
      playMusic(this, 'music'); // музыка только после клика, так требует браузер
      this.scene.start('Game', { level: 1 }); // игра всегда с первого уровня
    });
    this.playButton = playButton;

    // Enter тоже запускает игру
    this.input.keyboard.on('keydown-ENTER', () => {
      if (this.settingsItems.length > 0) return; // открыты настройки
      playMusic(this, 'music');
      this.scene.start('Game', { level: 1 });
    });

    // кнопка настроек (там сложность)
    this.settingsItems = [];
    const settingsButton = this.add.text(WIDTH / 2, 540, '⚙ ' + t('settings') + ': ' + t('diff_' + getDifficulty()), {
      fontFamily: FONT, fontSize: '20px', color: '#ffffff', backgroundColor: '#1c1438'
    }).setOrigin(0.5).setPadding(14, 6).setInteractive({ useHandCursor: true });
    settingsButton.on('pointerdown', () => {
      playSound(this, 'click');
      this.openSettings();
    });
    this.settingsButton = settingsButton;

    // выбор языка
    this.add.text(WIDTH / 2 - 75, 595, t('language') + ':', { fontFamily: FONT, fontSize: '18px', color: '#dcd0ff' }).setOrigin(1, 0.5);
    const langs = ['ru', 'kk', 'en'];
    for (let i = 0; i < langs.length; i++) {
      const lang = langs[i];
      let color = '#1c1438';
      if (lang === getLanguage()) color = '#5a43b0';
      const button = this.add.text(WIDTH / 2 - 40 + i * 55, 595, lang.toUpperCase(), {
        fontFamily: FONT, fontSize: '20px', color: '#ffffff', backgroundColor: color
      }).setOrigin(0.5).setPadding(8, 5).setInteractive({ useHandCursor: true });
      button.on('pointerdown', () => {
        setLanguage(lang);
        this.scene.restart(); // перерисовать меню на новом языке
      });
    }

    // рекорд: складываем рекорды всех трёх уровней
    let best = 0;
    try {
      for (let i = 1; i <= 3; i++) {
        best += Number(localStorage.getItem('nutcracker-best-' + i)) || 0;
      }
    } catch (e) {
      best = 0;
    }
    if (best > 0) {
      this.add.text(WIDTH / 2, 648, '🏆 ' + t('hud_best') + ': ' + best, { fontFamily: FONT, fontSize: '20px', color: '#ffe7a8' }).setOrigin(0.5);
    }

    // звук
    const soundButton = this.add.text(WIDTH - 20, 20, this.sound.mute ? '🔇' : '🔊', { fontFamily: FONT, fontSize: '26px' })
      .setOrigin(1, 0).setInteractive({ useHandCursor: true });
    soundButton.on('pointerdown', () => {
      toggleSound(this);
      soundButton.setText(this.sound.mute ? '🔇' : '🔊');
    });

    this.add.text(WIDTH / 2, 680, t('easter_1') + ' ❄', { fontFamily: FONT, fontSize: '14px', color: '#b8a8e8' }).setOrigin(0.5);
  }

  // окно настроек: выбор сложности
  openSettings() {
    this.closeSettings();
    const items = this.settingsItems;
    const cx = WIDTH / 2;

    // тёмный фон на весь экран, чтобы нельзя было нажать кнопки меню под окном
    const back = this.add.rectangle(cx, HEIGHT / 2, WIDTH, HEIGHT, 0x000000, 0.55).setDepth(200).setInteractive();
    items.push(back);

    const box = this.add.graphics().setDepth(201);
    box.fillStyle(0x140c2e, 0.95);
    box.fillRoundedRect(cx - 220, 200, 440, 360, 22);
    box.lineStyle(2, 0xcbb8ff, 0.7);
    box.strokeRoundedRect(cx - 220, 200, 440, 360, 22);
    items.push(box);

    items.push(this.add.text(cx, 240, '⚙ ' + t('settings'), {
      fontFamily: FONT, fontSize: '30px', fontStyle: 'bold', color: '#efe6ff'
    }).setOrigin(0.5).setDepth(202));
    items.push(this.add.text(cx, 285, t('difficulty') + ':', {
      fontFamily: FONT, fontSize: '18px', color: '#dcd0ff'
    }).setOrigin(0.5).setDepth(202));

    const names = ['easy', 'normal', 'hard', 'super'];
    for (let i = 0; i < names.length; i++) {
      const name = names[i];
      let color = '#2a1d4f';
      let text = t('diff_' + name);
      if (name === getDifficulty()) {
        color = '#5a43b0';
        text = '✔ ' + text;
      }
      const button = this.add.text(cx, 330 + i * 46, text, {
        fontFamily: FONT, fontSize: '22px', color: '#ffffff', backgroundColor: color, fixedWidth: 240, align: 'center'
      }).setOrigin(0.5).setPadding(0, 6).setDepth(202).setInteractive({ useHandCursor: true });
      button.on('pointerdown', () => {
        playSound(this, 'click');
        setDifficulty(name);
        this.settingsButton.setText('⚙ ' + t('settings') + ': ' + t('diff_' + name));
        this.openSettings(); // перерисовать окно с новой галочкой
      });
      items.push(button);
    }

    const close = this.add.text(cx, 520, t('close'), {
      fontFamily: FONT, fontSize: '20px', color: '#ffffff', backgroundColor: '#1c2b4a'
    }).setOrigin(0.5).setPadding(20, 6).setDepth(202).setInteractive({ useHandCursor: true });
    close.on('pointerdown', () => {
      playSound(this, 'click');
      this.closeSettings();
    });
    items.push(close);
  }

  closeSettings() {
    for (let i = 0; i < this.settingsItems.length; i++) {
      this.settingsItems[i].destroy();
    }
    this.settingsItems = [];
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

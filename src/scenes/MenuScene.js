import Phaser from 'phaser';
import { FONT, WIDTH, HEIGHT } from '../config.js';
import { t, setLanguage, getLanguage } from '../i18n.js';
import { playSound, playMusic, toggleSound, loadSoundSetting } from '../sound.js';
import { load } from '../storage.js';
import Mari from '../objects/Mari.js';
import { getDifficulty, setDifficulty } from '../difficulty.js';

const CX = WIDTH / 2;
const DIFFS = ['easy', 'normal', 'hard', 'super'];

export default class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu');
  }

  create() {
    loadSoundSetting(this);
    // до первого клика браузер молчит - тогда ждём разблокировки
    if (this.sound.locked) this.sound.once('unlocked', () => playMusic(this, 'menu'));
    else playMusic(this, 'menu');
    this.settings = null;

    this.add.image(CX, HEIGHT / 2, 'menu_bg');

    this.flakes = Array.from({ length: 100 }, () => {
      const flake = this.add.circle(Phaser.Math.Between(0, WIDTH), Phaser.Math.Between(0, HEIGHT), Phaser.Math.Between(1, 3), 0xffffff, 0.8).setDepth(50);
      flake.speed = Phaser.Math.Between(30, 80);
      return flake;
    });

    // герои стоят поверх панели и снега (depth 60+), иначе их почти не видно
    const mari = Mari.pose(this, 300, 700, 'mari_idle1_big', 1.6, 60);
    this.tweens.add({ targets: mari, angle: 3, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.time.addEvent({
      delay: 2600, loop: true, callback: () => {
        mari.setTexture('mari_cheer_big');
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

    this.add.text(CX, 150, t('title').replace(': ', ':\n'), {
      fontFamily: FONT, fontSize: '60px', fontStyle: 'bold', color: '#efe6ff', align: 'center',
      stroke: '#2a1650', strokeThickness: 8, lineSpacing: -6
    }).setOrigin(0.5).setShadow(0, 4, '#8a5cff', 10, true, true);

    this.add.graphics()
      .lineStyle(2, 0xcbb8ff, 0.7)
      .lineBetween(CX - 300, 252, CX - 40, 252)
      .lineBetween(CX + 40, 252, CX + 300, 252);
    this.add.text(CX, 252, '⚒', { fontFamily: FONT, fontSize: '30px', color: '#efe6ff' }).setOrigin(0.5);

    this.add.text(CX, 298, t('intro'), {
      fontFamily: FONT, fontSize: '19px', color: '#ffffff', align: 'center', wordWrap: { width: 560 },
      stroke: '#1a0f38', strokeThickness: 4
    }).setOrigin(0.5);
    this.add.text(CX, 348, `❄ ${t('currency')} ❄`, {
      fontFamily: FONT, fontSize: '22px', color: '#cfe6ff', fontStyle: 'bold', stroke: '#1a0f38', strokeThickness: 4
    }).setOrigin(0.5);

    this.add.graphics()
      .fillStyle(0x140c2e, 0.6).fillRoundedRect(CX - 170, 418, 340, 280, 22)
      .lineStyle(1, 0xcbb8ff, 0.35).strokeRoundedRect(CX - 170, 418, 340, 280, 22);

    // "Играть": рамка рисуется графикой, клики ловит zone поверх
    const btn = this.add.graphics();
    const drawPlay = (hover) => btn.clear()
      .fillStyle(hover ? 0x3d2a75 : 0x2a1d4f, 0.95).fillRoundedRect(CX - 125, 440, 250, 70, 20)
      .lineStyle(3, hover ? 0xffffff : 0xcbb8ff, 1).strokeRoundedRect(CX - 125, 440, 250, 70, 20);
    drawPlay(false);
    this.playButton = this.add.text(CX, 475, '▶  ' + t('play'), { fontFamily: FONT, fontSize: '34px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5);
    this.add.zone(CX, 475, 250, 70).setInteractive({ useHandCursor: true })
      .on('pointerover', () => drawPlay(true))
      .on('pointerout', () => drawPlay(false))
      .on('pointerdown', () => {
        playSound(this, 'click');
        this.startGame();
      });
    this.input.keyboard.on('keydown-ENTER', () => {
      if (!this.settings) this.startGame();
    });

    this.settingsButton = this.add.text(CX, 532, this.settingsLabel(), {
      fontFamily: FONT, fontSize: '20px', color: '#ffffff', backgroundColor: '#1c1438'
    }).setOrigin(0.5).setPadding(14, 6).setInteractive({ useHandCursor: true });
    this.settingsButton.on('pointerdown', () => {
      playSound(this, 'click');
      this.openSettings();
    });

    // выбор уровня: можно сразу перейти, например, на 3-й
    this.add.text(CX - 75, 577, t('level') + ':', { fontFamily: FONT, fontSize: '18px', color: '#dcd0ff' }).setOrigin(1, 0.5);
    const levelButtons = [1, 2, 3].map((n, i) => this.add.text(CX - 40 + i * 55, 577, String(n), {
      fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#ffffff'
    }).setOrigin(0.5).setPadding(12, 5).setInteractive({ useHandCursor: true })
      .on('pointerdown', () => {
        if (this.settings) return;
        playSound(this, 'click');
        this.registry.set('menuLevel', n);
        paintLevels();
      }));
    const paintLevels = () => levelButtons.forEach((b, i) =>
      b.setBackgroundColor(i + 1 === this.selectedLevel() ? '#5a43b0' : '#1c1438'));
    paintLevels();

    this.add.text(CX - 75, 622, t('language') + ':', { fontFamily: FONT, fontSize: '18px', color: '#dcd0ff' }).setOrigin(1, 0.5);
    ['ru', 'kk', 'en'].forEach((lang, i) => {
      this.add.text(CX - 40 + i * 55, 622, lang.toUpperCase(), {
        fontFamily: FONT, fontSize: '20px', color: '#ffffff', backgroundColor: lang === getLanguage() ? '#5a43b0' : '#1c1438'
      }).setOrigin(0.5).setPadding(8, 5).setInteractive({ useHandCursor: true })
        .on('pointerdown', () => {
          setLanguage(lang);
          this.scene.restart();
        });
    });

    // общий рекорд = сумма рекордов трёх уровней
    const best = [1, 2, 3].reduce((sum, n) => sum + (Number(load('nutcracker-best-' + n)) || 0), 0);
    if (best > 0) {
      this.add.text(CX, 664, `🏆 ${t('hud_best')}: ${best}`, { fontFamily: FONT, fontSize: '18px', color: '#ffe7a8' }).setOrigin(0.5);
    }

    this.add.text(20, 20, '★ ' + t('credits'), {
      fontFamily: FONT, fontSize: '20px', color: '#ffffff', backgroundColor: '#1c1438'
    }).setPadding(14, 6).setInteractive({ useHandCursor: true }).on('pointerdown', () => {
      if (this.settings) return;
      playSound(this, 'click');
      this.scene.start('Credits');
    });

    const soundButton = this.add.text(WIDTH - 20, 20, this.sound.mute ? '🔇' : '🔊', { fontFamily: FONT, fontSize: '26px' })
      .setOrigin(1, 0).setInteractive({ useHandCursor: true });
    soundButton.on('pointerdown', () => {
      toggleSound(this);
      soundButton.setText(this.sound.mute ? '🔇' : '🔊');
    });

    this.add.text(CX, 711, t('easter_1') + ' ❄', { fontFamily: FONT, fontSize: '14px', color: '#b8a8e8' }).setOrigin(0.5);
  }

  selectedLevel() {
    return this.registry.get('menuLevel') || 1;
  }

  // 1-й уровень начинается с пролога, 2-й и 3-й сразу с боя
  startGame() {
    const level = this.selectedLevel();
    if (level === 1) return this.scene.start('Intro');
    playMusic(this, 'music');
    this.scene.start('Game', { level });
  }

  settingsLabel() {
    return `⚙ ${t('settings')}: ${t('diff_' + getDifficulty())}`;
  }

  // окно настроек целиком в контейнере - закрыть = destroy()
  openSettings() {
    this.settings?.destroy();
    const win = this.add.container(0, 0).setDepth(200);
    this.settings = win;

    // затемнение на весь экран глотает клики по меню под окном
    win.add(this.add.rectangle(CX, HEIGHT / 2, WIDTH, HEIGHT, 0x000000, 0.55).setInteractive());
    win.add(this.add.graphics()
      .fillStyle(0x140c2e, 0.95).fillRoundedRect(CX - 220, 200, 440, 360, 22)
      .lineStyle(2, 0xcbb8ff, 0.7).strokeRoundedRect(CX - 220, 200, 440, 360, 22));
    win.add(this.add.text(CX, 240, '⚙ ' + t('settings'), { fontFamily: FONT, fontSize: '30px', fontStyle: 'bold', color: '#efe6ff' }).setOrigin(0.5));
    win.add(this.add.text(CX, 285, t('difficulty') + ':', { fontFamily: FONT, fontSize: '18px', color: '#dcd0ff' }).setOrigin(0.5));

    DIFFS.forEach((name, i) => {
      const current = name === getDifficulty();
      const button = this.add.text(CX, 330 + i * 46, (current ? '✔ ' : '') + t('diff_' + name), {
        fontFamily: FONT, fontSize: '22px', color: '#ffffff', backgroundColor: current ? '#5a43b0' : '#2a1d4f', fixedWidth: 240, align: 'center'
      }).setOrigin(0.5).setPadding(0, 6).setInteractive({ useHandCursor: true });
      button.on('pointerdown', () => {
        playSound(this, 'click');
        setDifficulty(name);
        this.settingsButton.setText(this.settingsLabel());
        this.openSettings();
      });
      win.add(button);
    });

    const close = this.add.text(CX, 520, t('close'), {
      fontFamily: FONT, fontSize: '20px', color: '#ffffff', backgroundColor: '#1c2b4a'
    }).setOrigin(0.5).setPadding(20, 6).setInteractive({ useHandCursor: true });
    close.on('pointerdown', () => {
      playSound(this, 'click');
      win.destroy();
      this.settings = null;
    });
    win.add(close);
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

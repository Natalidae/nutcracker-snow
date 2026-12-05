import Phaser from 'phaser';
import { FONT, WIDTH, HEIGHT } from '../config.js';
import { t } from '../i18n.js';
import { playSound, playMusic } from '../sound.js';

const CX = WIDTH / 2;

// [заголовок, строки]; имена и названия не переводим
const BLOCKS = [
  ['credits_team', ['Сағынбек Әсел', 'Оразахун Наз']],
  ['credits_music', [
    'П. И. Чайковский, «Щелкунчик»',
    'Kevin MacLeod (incompetech.com) — Dance of the Sugar Plum Fairy · CC BY 3.0',
    'Philip Milman, Lud and Schlatts Musical Emporium — Russian Dance (Трепак) · CC BY 3.0',
    'Вальс цветов — Wikimedia Commons · public domain',
    'Gregor Quendel — «Декабрь. Святки» для музыкальной шкатулки · CC BY-SA 4.0',
    'SubspaceAudio (Juhani Junkala) — Boss Battle Music · CC0'
  ]],
  ['credits_sounds', ['Mixkit Sound Effects · OpenGameArt: Victory Fanfare (ARoachIFoundOnMyPillow)']],
  ['credits_engine', ['Phaser · Vite']]
];

export default class CreditsScene extends Phaser.Scene {
  constructor() {
    super('Credits');
  }

  create() {
    playMusic(this, 'menu');
    this.add.image(CX, HEIGHT / 2, 'menu_bg');
    this.add.rectangle(CX, HEIGHT / 2, WIDTH, HEIGHT, 0x0a0620, 0.72);

    // снег медленно падает, как в меню
    const flakes = Array.from({ length: 70 }, () => Object.assign(
      this.add.circle(Phaser.Math.Between(0, WIDTH), Phaser.Math.Between(0, HEIGHT), Phaser.Math.Between(1, 3), 0xffffff, 0.7),
      { speed: Phaser.Math.Between(20, 60) }));
    this.events.on('update', (time, delta) => {
      for (const f of flakes) {
        f.y += f.speed * delta / 1000;
        if (f.y > HEIGHT) f.y = 0;
      }
    });

    this.add.text(CX, 60, '★ ' + t('credits') + ' ★', {
      fontFamily: FONT, fontSize: '44px', fontStyle: 'bold', color: '#efe6ff', stroke: '#2a1650', strokeThickness: 7
    }).setOrigin(0.5);

    let y = 125;
    for (const [title, lines] of BLOCKS) {
      this.add.text(CX, y, t(title), { fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#ffe7a8' }).setOrigin(0.5);
      y += 34;
      // команду пишем крупно, остальное мельче
      const big = title === 'credits_team';
      for (const line of lines) {
        this.add.text(CX, y, line, {
          fontFamily: FONT, fontSize: big ? '30px' : '16px', color: '#ffffff', align: 'center', wordWrap: { width: 1100 }
        }).setOrigin(0.5);
        y += big ? 40 : 24;
      }
      y += 18;
    }

    // герои провожают взглядом
    this.add.image(120, HEIGHT, 'nut_idle_big').setOrigin(0.5, 1).setScale(1.1);
    this.add.image(WIDTH - 120, HEIGHT, 'miner1_big').setOrigin(0.5, 1).setScale(1).setFlipX(true);

    const back = () => {
      playSound(this, 'click');
      this.scene.start('Menu');
    };
    this.add.text(CX, HEIGHT - 45, '← ' + t('credits_back'), {
      fontFamily: FONT, fontSize: '24px', color: '#ffffff', backgroundColor: '#5a43b0'
    }).setOrigin(0.5).setPadding(20, 8).setInteractive({ useHandCursor: true }).on('pointerdown', back);
    this.input.keyboard.on('keydown-ESC', back);
    this.input.keyboard.on('keydown-ENTER', back);
  }
}

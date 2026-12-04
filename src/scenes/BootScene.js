import Phaser from 'phaser';
import { FONT, WIDTH, HEIGHT } from '../config.js';
import { setTexts, loadSavedLanguage } from '../i18n.js';

// Сцена загрузки: грузим все картинки, звуки и тексты, показываем полоску
export default class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload() {
    // полоска загрузки
    this.add.rectangle(WIDTH / 2, HEIGHT / 2, 400, 20, 0x223355);
    const bar = this.add.rectangle(WIDTH / 2 - 200, HEIGHT / 2, 0, 20, 0xffffff).setOrigin(0, 0.5);
    this.add.text(WIDTH / 2, HEIGHT / 2 - 40, 'Загрузка...', { fontFamily: FONT, fontSize: '22px', color: '#ffffff' }).setOrigin(0.5);

    this.load.on('progress', function (value) {
      bar.width = 400 * value;
    });

    // картинки: для SVG обязательно размер из viewBox
    this.load.svg('bg', 'assets/bg_wide.svg', { width: 1280, height: 720 });
    this.load.svg('nutcracker', 'assets/nutcracker.svg', { width: 96, height: 160 });
    this.load.svg('nut_run1', 'assets/nut_run1.svg', { width: 96, height: 160 }); // кадры бега
    this.load.svg('nut_run2', 'assets/nut_run2.svg', { width: 96, height: 160 });
    this.load.svg('saber', 'assets/saber.svg', { width: 24, height: 80 });
    this.load.svg('mouse', 'assets/mouse.svg', { width: 100, height: 70 });
    this.load.svg('mouse_miner', 'assets/mouse_miner.svg', { width: 100, height: 80 });
    this.load.svg('mouse_king', 'assets/mouse_king.svg', { width: 200, height: 200 });
    this.load.svg('snowman', 'assets/snowman.svg', { width: 96, height: 128 });
    this.load.svg('snow_wall', 'assets/snow_wall.svg', { width: 96, height: 64 });
    this.load.svg('snowball', 'assets/snowball.svg', { width: 64, height: 64 });
    this.load.svg('tree', 'assets/tree.svg', { width: 160, height: 240 });
    this.load.svg('tree_nostar', 'assets/tree_nostar.svg', { width: 160, height: 240 }); // ёлка без звезды, звезду рисуем отдельно
    this.load.svg('star', 'assets/star.svg', { width: 48, height: 48 });
    this.load.svg('snowflake', 'assets/snowflake.svg', { width: 32, height: 32 });
    this.load.svg('heart', 'assets/heart.svg', { width: 32, height: 32 });
    this.load.svg('candle', 'assets/candle.svg', { width: 32, height: 56 });
    this.load.svg('tile_ground', 'assets/tile_ground.svg', { width: 64, height: 64 });
    this.load.svg('tile_path', 'assets/tile_path.svg', { width: 64, height: 64 });
    this.load.svg('tile_ice', 'assets/tile_ice.svg', { width: 64, height: 64 });

    // звуки
    const sounds = ['collect', 'gold', 'build', 'repair', 'throw', 'hit', 'squeak', 'tree', 'melt',
      'crumble', 'roll', 'smash', 'fireball', 'boom', 'roar', 'wave', 'win', 'lose', 'click', 'deny',
      'boss_intro', 'thunder', 'slash'];
    for (let i = 0; i < sounds.length; i++) {
      this.load.audio(sounds[i], 'assets/audio/' + sounds[i] + '.wav');
    }
    this.load.audio('music', 'assets/audio/music.mp3'); // барабанная дробь + Марш + финальные удары
    this.load.audio('boss_music', 'assets/audio/boss_music.wav');

    // тексты на трёх языках
    this.load.json('texts', 'locales/i18n.json');
  }

  create() {
    setTexts(this.cache.json.get('texts'));
    loadSavedLanguage();
    this.scene.start('Menu');
  }
}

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

    // фоны: Караганда ночью (игра) и меню
    this.load.image('bg', 'assets/bg_karaganda.png');
    this.load.image('menu_bg', 'assets/menu.jpg');

    // новые спрайты (PNG, вырезаны из sprayt.jpg и sprayt mari.jpg)
    const sprites = [
      // Щелкунчик
      'nut_idle', 'nut_walk1', 'nut_walk2', 'nut_run1', 'nut_run2', 'nut_attack', 'nut_fallen',
      // Мышиный король и мыши
      'king_front', 'king_side', 'king_back',
      'miner1', 'miner2', 'miner3', 'miner_cart', 'candle1', 'candle2', 'candle3',
      'mouse1', 'mouse2', 'mouse5', 'mouse6', 'mouse7',
      // снеговики, сугробы, декор
      'snowman1', 'snowman2', 'snowman3', 'snowman4',
      'drift_mid', 'drift_big', 'bush1', 'bush2', 'rocks1', 'sign', 'lamp', 'mine', 'crate', 'barrel',
      // Мари
      'mari_idle1', 'mari_idle2', 'mari_walk1', 'mari_walk2', 'mari_walk3', 'mari_scared', 'mari_cheer',
      'mari_sad', 'mari_faint', 'mari_e1', 'mari_e2', 'mari_e3', 'mari_e4', 'mari_e5', 'mari_e6'
    ];
    for (let i = 0; i < sprites.length; i++) {
      this.load.image(sprites[i], 'assets/sprites/' + sprites[i] + '.png');
    }

    // старые ключи теперь смотрят на новые картинки (код игры не меняется)
    this.load.image('nutcracker', 'assets/sprites/nut_idle.png');
    this.load.image('nut_run1', 'assets/sprites/nut_run1.png'); // кадры бега
    this.load.image('nut_run2', 'assets/sprites/nut_run2.png');
    this.load.image('mouse', 'assets/sprites/mouse7.png');
    this.load.image('mouse_miner', 'assets/sprites/miner1.png');
    this.load.image('mouse_candle', 'assets/sprites/candle1.png');
    this.load.image('mouse_king', 'assets/sprites/king_side.png');
    this.load.image('snowman', 'assets/sprites/snowman2.png');
    this.load.image('snow_wall', 'assets/sprites/drift_mid.png');
    this.load.image('tree', 'assets/sprites/tree.png');
    this.load.image('tree_nostar', 'assets/sprites/tree_nostar.png'); // ёлка без звезды, звезду рисуем отдельно
    this.load.image('star', 'assets/sprites/star.png');
    this.load.image('tile_ground', 'assets/sprites/tile_ground.png'); // полупрозрачные, чтобы был виден фон
    this.load.image('tile_ice', 'assets/sprites/tile_ice.png');

    // SVG, которые остались как были: для SVG обязательно размер из viewBox
    this.load.svg('saber', 'assets/saber.svg', { width: 24, height: 80 });
    this.load.svg('snowball', 'assets/snowball.svg', { width: 64, height: 64 });
    this.load.svg('snowflake', 'assets/snowflake.svg', { width: 32, height: 32 });
    this.load.svg('heart', 'assets/heart.svg', { width: 32, height: 32 });
    this.load.svg('candle', 'assets/candle.svg', { width: 32, height: 56 });
    this.load.svg('tile_path', 'assets/tile_path.svg', { width: 64, height: 64 });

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

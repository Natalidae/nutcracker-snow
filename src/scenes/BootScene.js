import Phaser from 'phaser';
import { FONT, WIDTH, HEIGHT } from '../config.js';
import { setTexts, loadSavedLanguage } from '../i18n.js';
import { loadDifficulty } from '../difficulty.js';

const SPRITES = [
  'nut_idle', 'nut_walk1', 'nut_walk2', 'nut_run1', 'nut_run2', 'nut_attack', 'nut_fallen',
  'king_front', 'king_side', 'king_back',
  'miner1', 'miner2', 'miner3', 'miner_cart', 'candle1', 'candle2', 'candle3',
  'mouse1', 'mouse2', 'mouse5', 'mouse6', 'mouse7',
  'snowman1', 'snowman2', 'snowman3', 'snowman4',
  'drift_mid', 'drift_big', 'bush1', 'bush2', 'rocks1', 'sign', 'lamp', 'mine', 'crate', 'barrel',
  'mari_idle1', 'mari_idle2', 'mari_walk1', 'mari_walk2', 'mari_walk3', 'mari_scared', 'mari_cheer',
  'mari_sad', 'mari_faint', 'mari_e1', 'mari_e2', 'mari_e3', 'mari_e4', 'mari_e5', 'mari_e6',
  'tree', 'tree_nostar', 'star', 'cart', 'tile_ice', 'snowball', 'snowflake', 'heart', 'candle'
];

// _big нарезаны с пикселем в 2 раза мельче - для крупных героев в меню и на финале
const BIG = ['mari_idle1', 'mari_cheer', 'mari_e4', 'mari_sad', 'nut_idle', 'king_front', 'mouse7', 'miner1',
  'drift_mid', 'tree', 'tree_nostar'];

// старые имена из первой версии игры -> новые картинки
const ALIASES = {
  nutcracker: 'nut_idle',
  mouse: 'mouse7',
  mouse_miner: 'miner1',
  mouse_candle: 'candle1',
  mouse_king: 'king_side',
  snowman: 'snowman2',
  snow_wall: 'drift_mid'
};

const SOUNDS = ['collect', 'gold', 'build', 'repair', 'throw', 'hit', 'squeak', 'tree', 'melt',
  'crumble', 'roll', 'smash', 'fireball', 'boom', 'roar', 'wave', 'win', 'lose', 'click', 'deny',
  'boss_intro', 'thunder', 'slash'];

export default class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload() {
    this.add.rectangle(WIDTH / 2, HEIGHT / 2, 400, 20, 0x223355);
    const bar = this.add.rectangle(WIDTH / 2 - 200, HEIGHT / 2, 0, 20, 0xffffff).setOrigin(0, 0.5);
    this.add.text(WIDTH / 2, HEIGHT / 2 - 40, 'Загрузка...', { fontFamily: FONT, fontSize: '22px', color: '#ffffff' }).setOrigin(0.5);
    this.load.on('progress', (value) => { bar.width = 400 * value; });

    this.load.image('bg', 'assets/bg_karaganda.png');
    this.load.image('menu_bg', 'assets/menu_px.png');
    this.load.image('menu_nostar', 'assets/menu_nostar.png');  // для пролога: звезду вешает Мари

    for (const name of SPRITES) this.load.image(name, `assets/sprites/${name}.png`);
    for (const name of BIG) this.load.image(`${name}_big`, `assets/sprites/${name}_big.png`);
    for (const [key, file] of Object.entries(ALIASES)) this.load.image(key, `assets/sprites/${file}.png`);

    for (const name of SOUNDS) this.load.audio(name, `assets/audio/${name}.wav`);
    // «Щелкунчик»: бой - Трепак, меню - Фея Драже, победа - Вальс цветов
    for (const name of ['music', 'menu', 'win_music', 'lose_music']) this.load.audio(name, `assets/audio/${name}.mp3`);
    this.load.audio('boss_music', 'assets/audio/boss_music.wav');
    this.load.audio('musicbox', 'assets/audio/musicbox.mp3');  // Чайковский, «Декабрь», для шкатулки

    this.load.json('texts', 'locales/i18n.json');
  }

  create() {
    // пиксель-арт: при Scale.FIT без этого всё мылится
    for (const key of this.textures.getTextureKeys()) {
      this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
    }
    setTexts(this.cache.json.get('texts'));
    loadSavedLanguage();
    loadDifficulty();
    this.scene.start('Menu');
  }
}

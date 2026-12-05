import Phaser from 'phaser';
import BootScene from './scenes/BootScene.js';
import MenuScene from './scenes/MenuScene.js';
import IntroScene from './scenes/IntroScene.js';
import GameScene from './scenes/GameScene.js';
import ResultScene from './scenes/ResultScene.js';
import { WIDTH, HEIGHT } from './config.js';

// Сцены идут по порядку: Boot (загрузка) -> Menu -> Game -> Result -> снова Game или Menu
const config = {
  type: Phaser.AUTO,
  width: WIDTH,
  height: HEIGHT,
  parent: 'game',
  backgroundColor: '#050f24',
  scale: {
    mode: Phaser.Scale.FIT,          // растягиваем под окно, но без искажений
    autoCenter: Phaser.Scale.CENTER_BOTH
  },
  scene: [BootScene, MenuScene, IntroScene, GameScene, ResultScene]
};

const game = new Phaser.Game(config);

// чтобы можно было смотреть игру из консоли браузера
window.game = game;

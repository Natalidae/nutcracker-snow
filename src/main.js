import Phaser from 'phaser';
import BootScene from './scenes/BootScene.js';
import MenuScene from './scenes/MenuScene.js';
import IntroScene from './scenes/IntroScene.js';
import GameScene from './scenes/GameScene.js';
import ResultScene from './scenes/ResultScene.js';
import CreditsScene from './scenes/CreditsScene.js';
import { WIDTH, HEIGHT } from './config.js';

// Boot -> Menu -> Intro -> Game -> Result -> Game / Menu; из меню ещё Credits
const game = new Phaser.Game({
  type: Phaser.AUTO,
  width: WIDTH,
  height: HEIGHT,
  parent: 'game',
  backgroundColor: '#050f24',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [BootScene, MenuScene, IntroScene, GameScene, ResultScene, CreditsScene]
});

// для отладки из консоли (и для бота-тестера)
window.game = game;

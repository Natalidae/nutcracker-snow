import Phaser from 'phaser';
import { WIDTH, CELL, GRID_X, GRID_Y } from '../config.js';

const cellX = col => GRID_X + col * CELL + CELL / 2;
const cellY = row => GRID_Y + row * CELL + CELL / 2;
const SNOWMAN_BUTTON = { x: WIDTH - 130, y: 100 };
const WALL_BUTTON = { x: WIDTH - 50, y: 100 };

// Призрачный курсор показывает жест: куда навести, где нажать, куда тянуть.
// Сценарий шага - ключевые кадры { at: сек, x, y, down, ghost }; между ними курсор плывёт.
export default class TutorialHand {
  constructor(scene) {
    this.scene = scene;
    if (!scene.textures.exists('tut_hand')) {
      // стрелка-курсор, белая с тёмной обводкой
      const g = scene.make.graphics({ add: false });
      const arrow = [2, 2, 2, 30, 9, 24, 14, 35, 20, 33, 15, 22, 25, 22];
      g.fillStyle(0xffffff, 1).fillPoints(toPoints(arrow), true);
      g.lineStyle(2, 0x0b1d3a, 1).strokePoints(toPoints(arrow), true);
      g.generateTexture('tut_hand', 28, 38);
      g.destroy();
    }
    this.ring = scene.add.circle(0, 0, 18).setStrokeStyle(3, 0xffe7a8, 1).setDepth(1006).setVisible(false);
    this.ghost = scene.add.image(0, 0, 'snowball').setDepth(1005).setAlpha(0.6).setVisible(false);
    this.trail = scene.add.graphics().setDepth(1004);
    this.hand = scene.add.image(0, 0, 'tut_hand').setOrigin(0.1, 0.05).setScale(1.3).setDepth(1007).setVisible(false);
    this.script = null;
    this.clock = 0;
  }

  // какой жест показывать; null - спрятать
  show(name) {
    if (name === this.name) return;
    this.name = name;
    this.clock = 0;
    this.script = name ? this.makeScript(name) : null;
    const on = !!this.script;
    this.hand.setVisible(on);
    if (!on) {
      this.ring.setVisible(false);
      this.ghost.setVisible(false);
      this.trail.clear();
    }
  }

  makeScript(name) {
    const { scene } = this;
    switch (name) {
      case 'flake': {
        // ведём к живой снежинке, если она есть в небе
        const flake = scene.flakes.find(f => !f.dead && f.image.y > 40 && f.image.y < 220);
        const x = flake?.image.x ?? 640, y = flake?.image.y ?? 120;
        return [
          { at: 0, x: x + 120, y: y + 90 },
          { at: 1, x, y, pulse: true },
          { at: 2.2, x, y }
        ];
      }
      case 'snowman':
      case 'wall': {
        const button = name === 'snowman' ? SNOWMAN_BUTTON : WALL_BUTTON;
        const [col, row] = name === 'snowman' ? [3, 3] : [6, 2];
        const ghost = { key: name === 'snowman' ? 'snowman' : 'snow_wall', x: cellX(col), y: cellY(row) + 24, scale: name === 'snowman' ? 0.78 : 0.86 };
        return [
          { at: 0, x: button.x - 60, y: button.y + 80 },
          { at: 0.8, x: button.x, y: button.y },
          { at: 1.0, x: button.x, y: button.y, down: true },
          { at: 1.2, x: button.x, y: button.y },
          { at: 2.3, x: cellX(col), y: cellY(row) },
          { at: 2.5, x: cellX(col), y: cellY(row), down: true, ghost },
          { at: 2.7, x: cellX(col), y: cellY(row), ghost },
          { at: 3.8, x: cellX(col), y: cellY(row), ghost }
        ];
      }
      case 'repair': {
        const b = scene.buildings.find(b => !b.dead);
        if (!b) return null;
        return [
          { at: 0, x: b.x + 80, y: b.y + 60 },
          { at: 0.9, x: b.x, y: b.y },
          { at: 1.1, x: b.x, y: b.y, down: true, pulse: true },
          { at: 1.4, x: b.x, y: b.y },
          { at: 2.4, x: b.x, y: b.y }
        ];
      }
      case 'ball': {
        // зажали клетку, тянем вправо - ком растёт под курсором; отпустили - покатился сам (bx - где ком)
        const row = 4, x0 = cellX(2), y = cellY(row);
        return [
          { at: 0, x: x0 - 40, y: y + 70 },
          { at: 0.8, x: x0, y },
          { at: 1.0, x: x0, y, down: true, ball: 10, bx: x0 },
          { at: 2.6, x: x0 + 240, y, down: true, ball: 38, bx: x0 + 240 },
          { at: 2.8, x: x0 + 240, y, ball: 38, bx: x0 + 240 },
          { at: 3.8, x: x0 + 250, y: y + 40, ball: 38, bx: x0 + 560 },
          { at: 4.4, x: x0 + 250, y: y + 40 }
        ];
      }
    }
    return null;
  }

  update(dt) {
    const script = this.script;
    if (!script) return;
    const length = script[script.length - 1].at;
    this.clock = (this.clock + dt) % length;
    if (this.clock < dt && this.name === 'flake') this.script = this.makeScript('flake');  // новый круг - новая снежинка

    let i = 0;
    while (i < script.length - 2 && script[i + 1].at <= this.clock) i++;
    const a = script[i], b = script[i + 1];
    const k = Phaser.Math.Easing.Sine.InOut(Phaser.Math.Clamp((this.clock - a.at) / (b.at - a.at), 0, 1));
    const x = Phaser.Math.Linear(a.x, b.x, k);
    const y = Phaser.Math.Linear(a.y, b.y, k);

    this.hand.setPosition(x, y).setScale(a.down ? 1.3 : 1.6);
    // кольцо там, где жмём
    const press = a.down || a.pulse;
    this.ring.setVisible(press).setPosition(x, y);
    if (press) this.ring.setScale(1 + (this.clock - a.at) * 2).setAlpha(Math.max(0, 1 - (this.clock - a.at) * 2));

    // пунктирная стрелка «тяни вправо», пока палец зажат на коме
    this.trail.clear();
    if (a.ball && a.down) {
      const from = script.find(f => f.ball).bx;
      this.trail.lineStyle(4, 0xffe7a8, 0.9);
      for (let dx = 0; dx < x - from - 12; dx += 16) this.trail.lineBetween(from + dx, a.y + 34, from + dx + 9, a.y + 34);
      this.trail.lineBetween(x, a.y + 34, x - 12, a.y + 26).lineBetween(x, a.y + 34, x - 12, a.y + 42);
    }

    const ghost = this.ghost;
    if (a.ball) {
      // ком: пока тянем - едет под пальцем и растёт, потом катится сам
      const radius = Phaser.Math.Linear(a.ball, b.ball ?? a.ball, k);
      const ballX = Phaser.Math.Linear(a.bx, b.bx ?? a.bx, k);
      ghost.setTexture('snowball').setOrigin(0.5).setVisible(true).setPosition(ballX, a.y)
        .setScale(radius * 2 / 64).setAlpha(0.75);
    } else if (a.ghost) {
      ghost.setTexture(a.ghost.key).setVisible(true).setPosition(a.ghost.x, a.ghost.y)
        .setOrigin(0.5, 0.95).setScale(a.ghost.scale).setAlpha(0.55).setRotation(0);
    } else {
      ghost.setVisible(false).setOrigin(0.5);
    }
  }

  destroy() {
    this.hand.destroy();
    this.ring.destroy();
    this.ghost.destroy();
    this.trail.destroy();
  }
}

function toPoints(flat) {
  const points = [];
  for (let i = 0; i < flat.length; i += 2) points.push({ x: flat[i], y: flat[i + 1] });
  return points;
}

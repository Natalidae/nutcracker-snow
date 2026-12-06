import { CELL, GRID_X, GRID_Y, SNOWMAN_HP, WALL_HP } from '../config.js';

// снеговик стреляет, стена меняет путь мышей
export default class Building {
  constructor(scene, type, col, row) {
    Object.assign(this, { scene, type, col, row });
    this.x = GRID_X + col * CELL + CELL / 2;
    this.y = GRID_Y + row * CELL + CELL / 2;
    this.reload = 0.5;
    this.dead = false;
    this.melting = false;

    const isSnowman = type === 'snowman';
    this.hp = this.maxHp = isSnowman ? SNOWMAN_HP : WALL_HP;
    this.normalScale = isSnowman ? 0.78 : 0.86;
    this.image = isSnowman
      ? scene.add.image(this.x, this.y + 28, 'snowman').setOrigin(0.5, 0.97)
      : scene.add.image(this.x, this.y + 22, 'snow_wall').setOrigin(0.5, 0.95);
    this.image.setScale(this.normalScale).setDepth(this.y);
    this.bar = scene.add.graphics().setDepth(900);
  }

  update() {
    // тает - уменьшается, но не меньше 55% размера, чтобы было видно
    const part = this.hp / this.maxHp;
    this.image.setScale(this.normalScale * (0.55 + 0.45 * part));
    // почти растаяла - мигает, чтобы игрок успел подсыпать снега
    this.image.setAlpha(part < 0.3 ? 0.65 + 0.35 * Math.sin(this.scene.time.now / 90) : 1);

    this.bar.clear();
    if (this.hp >= this.maxHp) return;
    const top = this.type === 'wall' ? this.y - 20 : this.y - 36;
    this.bar.fillStyle(0x000000, 0.5).fillRect(this.x - 20, top, 40, 6);
    this.bar.fillStyle(this.melting ? 0xff8a3a : 0x6ec6ff, 1).fillRect(this.x - 19, top + 1, 38 * part, 4);
  }

  destroy() {
    this.dead = true;
    this.image.destroy();
    this.bar.destroy();
  }
}

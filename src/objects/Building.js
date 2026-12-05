import { CELL, GRID_X, GRID_Y, SNOWMAN_HP, WALL_HP } from '../config.js';

// Постройка из снега: снеговик (стреляет) или стена (меняет путь мышей)
export default class Building {
  constructor(scene, type, col, row) {
    this.scene = scene;
    this.type = type;
    this.col = col;
    this.row = row;
    this.x = GRID_X + col * CELL + CELL / 2;
    this.y = GRID_Y + row * CELL + CELL / 2;
    this.reload = 0.5;
    this.dead = false;

    if (type === 'snowman') {
      this.hp = SNOWMAN_HP;
      this.maxHp = SNOWMAN_HP;
      this.image = scene.add.image(this.x, this.y + 28, 'snowman').setOrigin(0.5, 0.97);
      this.normalScale = 0.55;
    } else {
      this.hp = WALL_HP;
      this.maxHp = WALL_HP;
      this.image = scene.add.image(this.x, this.y + 22, 'snow_wall').setOrigin(0.5, 0.95);
      this.normalScale = 0.72;
    }
    this.image.setScale(this.normalScale);
    this.image.setDepth(this.y);

    // полоска здоровья
    this.bar = scene.add.graphics().setDepth(900);
    this.melting = false; // тает быстро (огонь рядом) - полоска оранжевая
  }

  update() {
    // чем меньше hp, тем меньше постройка (она тает)
    const part = this.hp / this.maxHp;
    this.image.setScale(this.normalScale * (0.55 + 0.45 * part));

    this.bar.clear();
    if (this.hp < this.maxHp) {
      let top = this.y - 36;
      if (this.type === 'wall') top = this.y - 20;
      this.bar.fillStyle(0x000000, 0.5);
      this.bar.fillRect(this.x - 20, top, 40, 6);
      if (this.melting) this.bar.fillStyle(0xff8a3a, 1);
      else this.bar.fillStyle(0x6ec6ff, 1);
      this.bar.fillRect(this.x - 19, top + 1, 38 * part, 4);
    }
  }

  destroy() {
    this.dead = true;
    this.image.destroy();
    this.bar.destroy();
  }
}

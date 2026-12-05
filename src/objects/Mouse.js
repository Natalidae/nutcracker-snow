import { CELL, COLS, GRID_X, GRID_Y, TREE_COL, SPAWN_COL, MOUSE_TYPES, WIDTH } from '../config.js';

// Мышь. Идёт по клеткам к ёлке по кратчайшему пути (карта scene.distance).
export default class Mouse {
  constructor(scene, type, row) {
    this.scene = scene;
    this.type = type;
    const info = MOUSE_TYPES[type];

    this.hp = info.hp;
    this.maxHp = info.hp;
    this.speed = info.speed;
    this.damage = info.damage;
    this.score = info.score;
    this.dead = false;
    this.running = false; // убегает (когда короля победили)
    this.stun = 0;
    this.frozen = false;  // заморожена (бочка взорвалась рядом)

    // появляется справа за краем поля
    this.x = GRID_X + COLS * CELL + 30;
    this.y = GRID_Y + row * CELL + CELL / 2;
    // клетка, в которую мышь сейчас идёт
    this.col = SPAWN_COL;
    this.row = row;

    this.image = scene.add.image(this.x, this.y, info.image);
    this.image.setScale(info.scale);
    this.image.setFlipX(true); // нарисованы лицом вправо, а идут влево
    // у новых картинок лапы внизу, поэтому origin ближе к низу
    if (type === 'king') this.image.setOrigin(0.5, 0.9);
    else this.image.setOrigin(0.5, 0.85);
    this.frames = info.frames || [info.image];
    this.frame = 0;
    this.frameTimer = 0;

    // мышь со свечой: свеча и тёплое пятно вокруг (там снег тает быстрее)
    this.candle = null;
    this.glow = null;
    if (type === 'candle' || type === 'king') {
      let size = CELL * 1.5;
      if (type === 'king') size = CELL * 1.6;
      this.glow = scene.add.circle(this.x, this.y, size, 0xff9d2e, 0.13);
    }
    if (type === 'candle') {
      // свеча уже нарисована в руке у новой мыши, отдельную картинку прячем
      this.candle = scene.add.image(this.x, this.y, 'candle').setScale(0.55).setVisible(false);
    }

    this.bar = scene.add.graphics().setDepth(900);
    this.wobble = Math.random() * 10;
  }

  update(delta) {
    const dt = delta / 1000;
    this.wobble += dt;

    if (this.running) {
      // убегает вправо, обратно в шахту
      this.x += 110 * dt;
      this.image.setFlipX(false);
      if (this.x > WIDTH + 60) this.destroy();
      this.draw();
      return;
    }

    if (this.stun > 0) {
      this.stun -= dt;
      // замёрзла от взрыва бочки - голубая, пока не оттает
      if (this.frozen) {
        this.image.setTint(0x9ad8ff);
        if (this.stun <= 0) {
          this.frozen = false;
          this.image.clearTint();
        }
      }
      this.draw();
      return;
    }

    let speed = this.speed;
    if (this.scene.isIce(this.currentCol(), this.currentRow())) speed = speed * 2; // скользит по льду

    const targetX = GRID_X + this.col * CELL + CELL / 2;
    const targetY = GRID_Y + this.row * CELL + CELL / 2;
    const dx = targetX - this.x;
    const dy = targetY - this.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const step = speed * dt;

    if (dx < -1) this.image.setFlipX(true);
    if (dx > 1) this.image.setFlipX(false);

    if (dist > step) {
      this.x += dx / dist * step;
      this.y += dy / dist * step;
    } else {
      // дошли до клетки
      this.x = targetX;
      this.y = targetY;
      if (this.col === TREE_COL) {
        this.scene.mouseReachedTree(this);
        return;
      }
      this.chooseNextCell();
    }
    this.draw();
  }

  // идём в соседнюю клетку, где число шагов до ёлки меньше
  chooseNextCell() {
    const distance = this.scene.distance;
    let bestCol = -1;
    let bestRow = -1;
    let best = distance[this.row][this.col];
    const steps = [[-1, 0], [0, -1], [0, 1], [1, 0]];
    for (let i = 0; i < steps.length; i++) {
      const c = this.col + steps[i][0];
      const r = this.row + steps[i][1];
      if (!this.scene.insideGrid(c, r)) continue;
      if (this.scene.grid[r][c] !== null) continue;
      if (distance[r][c] < best) {
        best = distance[r][c];
        bestCol = c;
        bestRow = r;
      }
    }
    if (bestCol !== -1) {
      this.col = bestCol;
      this.row = bestRow;
    } else if (this.col > TREE_COL) {
      // на всякий случай: если путь не нашли, идём просто влево
      this.col = this.col - 1;
    }
  }

  currentCol() {
    return Math.floor((this.x - GRID_X) / CELL);
  }

  currentRow() {
    return Math.floor((this.y - GRID_Y) / CELL);
  }

  draw() {
    // лёгкое покачивание при ходьбе
    let bounce = Math.abs(Math.sin(this.wobble * 10)) * 2;
    if (this.stun > 0 || this.type === 'king') bounce = 0;

    // кадры ходьбы
    if (this.stun <= 0 && this.frames.length > 1) {
      this.frameTimer += this.scene.game.loop.delta / 1000;
      if (this.frameTimer > 0.18) {
        this.frameTimer = 0;
        this.frame = (this.frame + 1) % this.frames.length;
        this.image.setTexture(this.frames[this.frame]);
      }
    }
    this.image.x = this.x;
    this.image.y = this.y - bounce;
    this.image.setDepth(this.y);

    if (this.glow !== null) {
      this.glow.x = this.x;
      this.glow.y = this.y;
      this.glow.setDepth(1);
    }
    if (this.candle !== null) {
      let side = -14;
      if (!this.image.flipX) side = 14;
      this.candle.x = this.x + side;
      this.candle.y = this.y - 20;
      this.candle.setDepth(this.y + 1);
    }

    // полоска здоровья
    this.bar.clear();
    if (this.hp < this.maxHp && !this.running) {
      let width = 30;
      let top = this.y - 34;
      if (this.type === 'king') {
        width = 70;
        top = this.y - 70;
      }
      this.bar.fillStyle(0x000000, 0.5);
      this.bar.fillRect(this.x - width / 2, top, width, 6);
      this.bar.fillStyle(0xff4d4d, 1);
      this.bar.fillRect(this.x - width / 2 + 1, top + 1, (width - 2) * (this.hp / this.maxHp), 4);
    }
  }

  // удар по мыши, возвращает true если мышь побеждена
  hit(damage) {
    if (this.running || this.dead) return false;
    this.hp -= damage;
    this.image.setTint(0xff8888);
    this.scene.time.delayedCall(100, () => {
      if (!this.dead) this.image.clearTint();
    });
    return this.hp <= 0;
  }

  destroy() {
    this.dead = true;
    this.image.destroy();
    this.bar.destroy();
    if (this.candle !== null) this.candle.destroy();
    if (this.glow !== null) this.glow.destroy();
  }
}

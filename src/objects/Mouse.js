import { CELL, COLS, GRID_X, GRID_Y, TREE_COL, SPAWN_COL, MOUSE_TYPES, WIDTH } from '../config.js';

// порядок важен: при равном числе шагов мышь сначала пробует идти влево
const STEPS = [[-1, 0], [0, -1], [0, 1], [1, 0]];

// Идёт к ёлке по карте шагов scene.distance (BFS в GameScene)
export default class Mouse {
  constructor(scene, type, row) {
    const info = MOUSE_TYPES[type];
    this.scene = scene;
    this.type = type;
    this.hp = this.maxHp = info.hp;
    this.speed = info.speed;
    this.damage = info.damage;
    this.score = info.score;
    this.dead = false;
    this.running = false;    // король побеждён - бегут обратно в шахту
    this.stun = 0;
    this.frozen = false;
    this.helmet = type === 'miner';  // от каски снежки отскакивают: шахтёра берут ком, супер-удар и сабля Щелкунчика

    // появляется за правым краем поля и идёт в клетку SPAWN_COL
    this.x = GRID_X + COLS * CELL + 30;
    this.y = GRID_Y + row * CELL + CELL / 2;
    this.col = SPAWN_COL;
    this.row = row;

    // спрайты нарисованы лицом вправо, лапы почти у нижнего края
    this.image = scene.add.image(this.x, this.y, info.image)
      .setScale(info.scale)
      .setFlipX(true)
      .setOrigin(0.5, type === 'king' ? 0.9 : 0.85);
    this.frames = info.frames ?? [info.image];
    this.frame = 0;
    this.frameTimer = 0;

    // тёплое пятно = зона, где снег тает быстрее
    this.glow = null;
    if (type === 'candle' || type === 'king') {
      this.glow = scene.add.circle(this.x, this.y, type === 'king' ? CELL * 1.6 : CELL * 1.5, 0xff9d2e, 0.13);
    }

    // фонарик на каске шахтёра
    this.lamp = null;
    if (this.helmet) {
      this.lamp = scene.add.container(0, 0, [
        scene.add.circle(0, 0, 14, 0xffe08a, 0.18),
        scene.add.circle(0, 0, 4, 0xfff4c0, 0.95)
      ]);
    }

    this.bar = scene.add.graphics().setDepth(900);
    this.wobble = Math.random() * 10;
  }

  update(delta) {
    const dt = delta / 1000;
    this.wobble += dt;

    if (this.running) {
      this.x += 110 * dt;
      this.image.setFlipX(false);
      if (this.x > WIDTH + 60) this.destroy();
      else this.draw();
      return;
    }

    if (this.stun > 0) {
      this.stun -= dt;
      if (this.frozen) {
        // hit() через 100 мс снимает tint, поэтому красим каждый кадр
        this.image.setTint(0x9ad8ff);
        if (this.stun <= 0) {
          this.frozen = false;
          this.image.clearTint();
        }
      }
      this.draw();
      return;
    }

    const speed = this.scene.isIce(this.currentCol(), this.currentRow()) ? this.speed * 2 : this.speed;
    const targetX = GRID_X + this.col * CELL + CELL / 2;
    const targetY = GRID_Y + this.row * CELL + CELL / 2;
    const dx = targetX - this.x;
    const dy = targetY - this.y;
    const dist = Math.hypot(dx, dy);
    const step = speed * dt;

    if (dx < -1) this.image.setFlipX(true);
    if (dx > 1) this.image.setFlipX(false);

    if (dist > step) {
      this.x += dx / dist * step;
      this.y += dy / dist * step;
    } else {
      this.x = targetX;
      this.y = targetY;
      if (this.col === TREE_COL) return this.scene.mouseReachedTree(this);
      this.chooseNextCell();
    }
    this.draw();
  }

  chooseNextCell() {
    const { distance, grid } = this.scene;
    let best = distance[this.row][this.col];
    let next = null;
    for (const [dc, dr] of STEPS) {
      const c = this.col + dc;
      const r = this.row + dr;
      if (!this.scene.insideGrid(c, r) || grid[r][c] !== null) continue;
      if (distance[r][c] < best) {
        best = distance[r][c];
        next = [c, r];
      }
    }
    if (next) [this.col, this.row] = next;
    else if (this.col > TREE_COL) this.col--;  // пути нет (не должно быть) - просто влево
  }

  currentCol() {
    return Math.floor((this.x - GRID_X) / CELL);
  }

  currentRow() {
    return Math.floor((this.y - GRID_Y) / CELL);
  }

  draw() {
    const still = this.stun > 0;
    const bounce = still || this.type === 'king' ? 0 : Math.abs(Math.sin(this.wobble * 10)) * 2;

    if (!still && this.frames.length > 1) {
      this.frameTimer += this.scene.game.loop.delta / 1000;
      if (this.frameTimer > 0.18) {
        this.frameTimer = 0;
        this.frame = (this.frame + 1) % this.frames.length;
        this.image.setTexture(this.frames[this.frame]);
      }
    }
    this.image.setPosition(this.x, this.y - bounce).setDepth(this.y);
    this.glow?.setPosition(this.x, this.y).setDepth(1);
    // фонарик спереди каски: спрайт смотрит влево, когда flipX
    const ahead = this.image.flipX ? -1 : 1;
    this.lamp?.setPosition(this.x + ahead * 12, this.y - bounce - 61).setDepth(this.y + 1);

    this.bar.clear();
    if (this.hp < this.maxHp && !this.running) {
      const isKing = this.type === 'king';
      const width = isKing ? 70 : 30;
      const top = this.y - (isKing ? 70 : 34);
      this.bar.fillStyle(0x000000, 0.5).fillRect(this.x - width / 2, top, width, 6);
      this.bar.fillStyle(0xff4d4d, 1).fillRect(this.x - width / 2 + 1, top + 1, (width - 2) * (this.hp / this.maxHp), 4);
    }
  }

  // true = мышь побеждена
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
    this.glow?.destroy();
    this.lamp?.destroy();
  }
}

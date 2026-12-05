import Phaser from 'phaser';
import { NUT_SPEED, NUT_DAMAGE, NUT_RELOAD, NUT_REACH, NUT_GUARD, GRID_X, GRID_Y, ROWS, COLS, CELL, ULT_DAMAGE } from '../config.js';
import { playSound } from '../sound.js';

const SCALE = 0.8;
const DASH_SPEED = 900;

// Бегает сам: к мыши, которая ближе всех к ёлке (по карте шагов), без мышей - домой
export default class Nutcracker {
  constructor(scene, x, y) {
    this.scene = scene;
    this.homeX = this.x = x;
    this.homeY = this.y = y;
    this.reload = 0;
    this.dizzy = 0;          // король отбросил
    this.target = null;
    this.frameTimer = 0;
    this.runFrame = 1;
    this.lookLeft = false;
    this.swinging = false;
    this.toy = false;        // утром снова игрушка
    this.fallen = false;
    this.dashing = false;    // супер-удар
    this.dashHits = [];

    this.image = scene.add.image(x, y, 'nutcracker').setOrigin(0.5, 1).setScale(SCALE);
    this.shadow = scene.add.ellipse(x, y, 40, 10, 0x000000, 0.25);
  }

  update(dt) {
    if (this.toy) return this.draw(false);
    this.reload -= dt;

    if (this.dashing) {
      this.x += DASH_SPEED * dt;
      this.lookLeft = false;
      this.swinging = true;
      const { scene } = this;
      for (const m of scene.mice) {
        if (m.dead || m.running || this.dashHits.includes(m)) continue;
        // y Щелкунчика - это ноги, мышь стоит на 16px выше
        if (Math.abs(m.y - (this.y - 16)) > 36 || Math.abs(m.x - this.x) > 40) continue;
        this.dashHits.push(m);
        scene.puff(m.x, m.y - 10, 0xffffff, 12);
        scene.floatText(m.x, m.y - 40, String(ULT_DAMAGE), '#ffe7a8');
        playSound(scene, 'hit', 0.7);
        scene.damageMouse(m, ULT_DAMAGE);
      }
      scene.puff(this.x - 20, this.y - 30, 0xffe7a8, 2);
      if (this.x > GRID_X + COLS * CELL - 30) this.dashing = this.swinging = false;
      return this.draw(true);
    }

    if (this.dizzy > 0) {
      this.dizzy -= dt;
      this.image.angle = this.dizzy > 0 ? Math.sin(this.dizzy * 20) * 8 : 0;
      return this.draw(false);
    }

    this.target = this.findTarget();
    const target = this.target;

    // встаём слева от мыши, чтобы бить её лицом к правому краю
    const goX = target ? target.x - 30 : this.homeX;
    const goY = target ? target.y + 16 : this.homeY;
    const dx = goX - this.x;
    const dy = goY - this.y;
    const dist = Math.hypot(dx, dy);
    const step = NUT_SPEED * dt;
    const moving = dist > 4;
    if (moving) {
      if (dist < step) {
        this.x = goX;
        this.y = goY;
      } else {
        this.x += dx / dist * step;
        this.y += dy / dist * step;
      }
    }

    if (target) this.lookLeft = target.x < this.x;
    else if (Math.abs(dx) > 2) this.lookLeft = dx < 0;

    if (target && this.reload <= 0 && Phaser.Math.Distance.Between(this.x, this.y - 16, target.x, target.y) < NUT_REACH) {
      this.attack(target);
    }
    this.draw(moving);
  }

  findTarget() {
    const { scene } = this;
    let best = null;
    let bestSteps = 9999;
    for (const m of scene.mice) {
      if (m.dead || m.running || m.helmet || m.x - this.homeX > NUT_GUARD) continue;
      const col = m.currentCol();
      const row = m.currentRow();
      // мышь ещё за краем поля - считаем, что до ёлки далеко
      const steps = scene.insideGrid(col, row) ? scene.distance[row][col] : 500;
      if (steps < bestSteps) {
        bestSteps = steps;
        best = m;
      }
    }
    return best;
  }

  attack(mouse) {
    const { scene } = this;
    this.reload = NUT_RELOAD;
    playSound(scene, 'slash', 0.5);
    this.swinging = true;
    scene.time.delayedCall(180, () => { this.swinging = false; });

    scene.damageMouse(mouse, NUT_DAMAGE);
    // короля бить можно, но он отшвыривает и оглушает
    if (mouse === scene.king) {
      this.dizzy = 1.6;
      this.x -= 70;
      scene.puff(this.x + 30, this.y - 30, 0xffd34d, 8);
      scene.floatText(this.x, this.y - 90, '★', '#ffd34d');
      scene.cameras.main.shake(120, 0.004);
    }
  }

  draw(moving) {
    let texture = 'nutcracker';
    if (this.fallen) texture = 'nut_fallen';
    else if (this.swinging) texture = 'nut_attack';
    else if (moving) {
      this.frameTimer += this.scene.game.loop.delta / 1000;
      if (this.frameTimer > 0.13) {
        this.frameTimer = 0;
        this.runFrame = 3 - this.runFrame;
      }
      texture = 'nut_run' + this.runFrame;
    }
    this.image.setTexture(texture);

    this.y = Phaser.Math.Clamp(this.y, GRID_Y + 30, GRID_Y + ROWS * CELL);
    this.image.setPosition(this.x, this.y).setFlipX(this.lookLeft).setDepth(this.y);
    this.shadow.setPosition(this.x, this.y - 2).setDepth(this.y - 1);
  }

  // супер-удар: прыжок в начало ряда, дальше update() тащит его вправо
  superAttack(rowY) {
    this.dashing = true;
    this.dashHits = [];
    this.dizzy = 0;
    this.image.angle = 0;
    this.x = GRID_X + CELL * 1.2;
    this.y = rowY + 16;
    this.scene.puff(this.x, this.y - 30, 0xffd34d, 16);
  }

  fall() {
    this.toy = this.fallen = true;
    this.dashing = false;
    this.image.angle = 0;
  }

  becomeToy() {
    this.toy = true;
    this.dashing = false;
    this.image.angle = 0;
    this.image.setTint(0xc8955a);
  }
}

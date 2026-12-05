import Phaser from 'phaser';
import { NUT_SPEED, NUT_DAMAGE, NUT_RELOAD, NUT_REACH, NUT_GUARD, GRID_X, GRID_Y, ROWS, COLS, CELL, ULT_DAMAGE } from '../config.js';
import { playSound } from '../sound.js';

// Щелкунчик. Сам бегает по полю и бьёт мышей саблей.
// Сначала бежит к мыши, которая ближе всех к ёлке. Если мышей нет - идёт домой к ёлке.
// Бьёт слабо (1 урон), главная защита - снеговики.
const SCALE = 0.8;

export default class Nutcracker {
  constructor(scene, x, y) {
    this.scene = scene;
    this.homeX = x;
    this.homeY = y;
    this.x = x;
    this.y = y;
    this.reload = 0;
    this.dizzy = 0;        // оглушён (король отбросил)
    this.target = null;
    this.frameTimer = 0;
    this.runFrame = 1;
    this.lookLeft = false;
    this.swinging = false;
    this.toy = false;      // утром снова игрушка и не двигается
    this.fallen = false;   // при поражении лежит в снегу
    this.dashing = false;  // супер-удар: летит по ряду и рубит всех
    this.dashHits = [];    // кого уже ударил за этот рывок

    // картинка: ноги внизу, поэтому origin (0.5, 1)
    this.image = scene.add.image(x, y, 'nutcracker').setOrigin(0.5, 1).setScale(SCALE);
    // сабля отдельно, чтобы ей можно было махать. Держим за рукоять
    // у нового Щелкунчика сабля уже в руке, поэтому отдельную саблю не показываем
    this.saber = scene.add.image(x, y, 'saber').setOrigin(0.5, 0.875).setScale(SCALE * 1.1).setVisible(false);
    this.saberAngle = 25;
    this.shadow = scene.add.ellipse(x, y, 40, 10, 0x000000, 0.25);
  }

  update(dt) {
    if (this.toy) {
      this.draw(false);
      return;
    }
    this.reload -= dt;

    // супер-удар: быстро летит вправо по ряду и рубит всех мышей на пути
    if (this.dashing) {
      this.x += 900 * dt;
      this.lookLeft = false;
      this.swinging = true;
      const mice = this.scene.mice;
      for (let i = 0; i < mice.length; i++) {
        const m = mice[i];
        if (m.dead || m.running) continue;
        if (this.dashHits.indexOf(m) !== -1) continue;
        if (Math.abs(m.y - (this.y - 16)) > 36) continue;
        if (Math.abs(m.x - this.x) > 40) continue;
        this.dashHits.push(m);
        this.scene.puff(m.x, m.y - 10, 0xffffff, 12);
        this.scene.floatText(m.x, m.y - 40, String(ULT_DAMAGE), '#ffe7a8');
        playSound(this.scene, 'hit', 0.7);
        this.scene.damageMouse(m, ULT_DAMAGE);
      }
      // след за Щелкунчиком
      this.scene.puff(this.x - 20, this.y - 30, 0xffe7a8, 2);
      if (this.x > GRID_X + COLS * CELL - 30) {
        this.dashing = false;
        this.swinging = false;
      }
      this.draw(true);
      return;
    }

    // оглушён: качается на месте
    if (this.dizzy > 0) {
      this.dizzy -= dt;
      this.image.angle = Math.sin(this.dizzy * 20) * 8;
      if (this.dizzy <= 0) this.image.angle = 0;
      this.draw(false);
      return;
    }

    this.target = this.findTarget();

    // куда бежим: к мыши (встаём слева от неё) или домой
    let goX = this.homeX;
    let goY = this.homeY;
    if (this.target !== null) {
      goX = this.target.x - 30;
      goY = this.target.y + 16;
    }
    const dx = goX - this.x;
    const dy = goY - this.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const step = NUT_SPEED * dt;
    let moving = false;
    if (dist > 4) {
      moving = true;
      if (dist < step) {
        this.x = goX;
        this.y = goY;
      } else {
        this.x += dx / dist * step;
        this.y += dy / dist * step;
      }
    }

    // смотрим на мышь, а если её нет - туда, куда бежим
    if (this.target !== null) this.lookLeft = this.target.x < this.x;
    else if (Math.abs(dx) > 2) this.lookLeft = dx < 0;

    // бьём, если мышь рядом
    if (this.target !== null && this.reload <= 0) {
      const d = Phaser.Math.Distance.Between(this.x, this.y - 16, this.target.x, this.target.y);
      if (d < NUT_REACH) this.attack(this.target);
    }

    this.draw(moving);
  }

  // мышь, которая ближе всех к ёлке (меньше всего шагов по карте distance)
  findTarget() {
    const mice = this.scene.mice;
    let best = null;
    let bestSteps = 9999;
    for (let i = 0; i < mice.length; i++) {
      const m = mice[i];
      if (m.dead || m.running) continue;
      if (m.x - this.homeX > NUT_GUARD) continue; // далеко от ёлки не убегает
      const col = m.currentCol();
      const row = m.currentRow();
      let steps = 500;
      if (this.scene.insideGrid(col, row)) steps = this.scene.distance[row][col];
      if (steps < bestSteps) {
        bestSteps = steps;
        best = m;
      }
    }
    return best;
  }

  attack(mouse) {
    this.reload = NUT_RELOAD;
    playSound(this.scene, 'slash', 0.5);

    // взмах саблей туда и обратно
    this.swinging = true;
    this.scene.tweens.add({
      targets: this,
      saberAngle: 115,
      duration: 90,
      yoyo: true,
      onComplete: () => { this.swinging = false; }
    });

    // король не даёт себя бить: отбрасывает Щелкунчика
    if (mouse === this.scene.king) {
      this.scene.damageMouse(mouse, NUT_DAMAGE);
      this.dizzy = 1.6;
      this.x -= 70;
      this.scene.puff(this.x + 30, this.y - 30, 0xffd34d, 8);
      this.scene.floatText(this.x, this.y - 90, '★', '#ffd34d');
      this.scene.cameras.main.shake(120, 0.004);
      return;
    }
    this.scene.damageMouse(mouse, NUT_DAMAGE);
  }

  draw(moving) {
    // бег: меняем два кадра ног
    if (this.fallen) {
      this.image.setTexture('nut_fallen');
    } else if (this.swinging) {
      // удар: кадр выпада с саблей
      this.image.setTexture('nut_attack');
    } else if (moving) {
      this.frameTimer += this.scene.game.loop.delta / 1000;
      if (this.frameTimer > 0.13) {
        this.frameTimer = 0;
        this.runFrame = this.runFrame === 1 ? 2 : 1;
      }
      this.image.setTexture('nut_run' + this.runFrame);
    } else {
      this.image.setTexture('nutcracker');
    }

    // нельзя уходить за поле
    const top = GRID_Y + 30;
    const bottom = GRID_Y + ROWS * CELL;
    if (this.y < top) this.y = top;
    if (this.y > bottom) this.y = bottom;

    this.image.x = this.x;
    this.image.y = this.y;
    this.image.setFlipX(this.lookLeft);
    this.image.setDepth(this.y);
    this.shadow.x = this.x;
    this.shadow.y = this.y - 2;
    this.shadow.setDepth(this.y - 1);

    // сабля в правой руке (если смотрит влево - в зеркале)
    let side = 1;
    if (this.lookLeft) side = -1;
    this.saber.x = this.x + 18 * side;
    this.saber.y = this.y - 31;
    this.saber.setFlipX(this.lookLeft);
    this.saber.angle = this.saberAngle * side;
    this.saber.setDepth(this.y + 1);
  }

  // супер-удар: прыгает в начало ряда и летит по нему вправо
  superAttack(rowY) {
    this.dashing = true;
    this.dashHits = [];
    this.dizzy = 0;
    this.image.angle = 0;
    this.x = GRID_X + CELL * 1.2;
    this.y = rowY + 16;
    this.scene.puff(this.x, this.y - 30, 0xffd34d, 16);
  }

  // поражение: Щелкунчик падает в снег
  fall() {
    this.toy = true;
    this.dashing = false;
    this.image.angle = 0;
    this.fallen = true;
  }

  // утро: снова деревянная игрушка
  becomeToy() {
    this.toy = true;
    this.dashing = false;
    this.saberAngle = 25;
    this.image.angle = 0;
    this.image.setTint(0xc8955a);
    this.saber.setTint(0xc8955a);
  }
}

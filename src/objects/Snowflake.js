import Phaser from 'phaser';
import { SKY_BOTTOM, FLAKE_SNOW, WIDTH } from '../config.js';

// снежинка в небе: навёл мышку + F (или клик) = снег.
// magic - большая с колокольчиком, запускает золотую метель
export default class Snowflake {
  constructor(scene, magic = false) {
    this.scene = scene;
    const x = Phaser.Math.Between(40, WIDTH - 40);
    this.image = scene.add.image(x, -20, 'snowflake').setDepth(500);
    this.speed = Phaser.Math.Between(24, 40);
    this.swing = Math.random() * 6;
    this.dead = false;
    this.magic = magic;
    this.halo = null;

    // каждая десятая золотая, x3 снега
    this.gold = magic || Math.random() < 0.1;
    this.value = this.gold ? FLAKE_SNOW * 3 : FLAKE_SNOW;

    if (magic) {
      this.speed = 22;
      this.image.setTint(0xfff2a0).setScale(1.7);
      this.halo = scene.add.circle(x, -20, 30, 0xffe08a, 0.3).setDepth(499);
      scene.tweens.add({ targets: this.halo, scale: 1.4, alpha: 0.12, duration: 400, yoyo: true, repeat: -1 });
    } else if (this.gold) {
      this.image.setTint(0xffd34d).setScale(1.3);
    }
  }

  update(delta) {
    const dt = delta / 1000;
    const img = this.image;
    img.y += this.speed * dt;
    img.x += Math.sin(this.scene.nightTime * 1.5 + this.swing) * 20 * dt;
    img.rotation += dt;
    if (this.halo) {
      this.halo.setPosition(img.x, img.y);
      this.halo.alpha = Math.min(this.halo.alpha, img.alpha);
    }

    if (img.y > SKY_BOTTOM) {
      img.alpha -= dt * 2;
      if (img.alpha <= 0) this.destroy();
    }
  }

  destroy() {
    this.dead = true;
    this.image.destroy();
    this.halo?.destroy();
  }
}

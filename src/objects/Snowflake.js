import Phaser from 'phaser';
import { SKY_BOTTOM, FLAKE_SNOW, WIDTH } from '../config.js';

// Снежинка падает в небе. Наведи мышку и нажми F - получишь снег.
export default class Snowflake {
  constructor(scene) {
    this.scene = scene;
    const x = Phaser.Math.Between(40, WIDTH - 40);
    this.image = scene.add.image(x, -20, 'snowflake').setDepth(500);
    this.speed = Phaser.Math.Between(24, 40);
    this.swing = Math.random() * 6; // чтобы снежинки качались по-разному
    this.dead = false;

    // каждая десятая снежинка золотая и даёт в 3 раза больше
    this.gold = Math.random() < 0.1;
    this.value = FLAKE_SNOW;
    if (this.gold) {
      this.value = FLAKE_SNOW * 3;
      this.image.setTint(0xffd34d);
      this.image.setScale(1.3);
    }
  }

  update(delta) {
    const dt = delta / 1000;
    this.image.y += this.speed * dt;
    this.image.x += Math.sin(this.scene.nightTime * 1.5 + this.swing) * 20 * dt;
    this.image.rotation += dt;

    // упала в сугроб - тает
    if (this.image.y > SKY_BOTTOM) {
      this.image.alpha -= dt * 2;
      if (this.image.alpha <= 0) this.destroy();
    }
  }

  destroy() {
    this.dead = true;
    this.image.destroy();
  }
}

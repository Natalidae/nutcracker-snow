import Phaser from 'phaser';
import { SKY_BOTTOM, FLAKE_SNOW, WIDTH } from '../config.js';

// Снежинка падает в небе. Наведи мышку и нажми F - получишь снег.
export default class Snowflake {
  // magic = true - особая снежинка с колокольчиком (золотая метель)
  constructor(scene, magic) {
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

    // особая снежинка: большая, медленная, со свечением вокруг
    this.magic = false;
    this.halo = null;
    if (magic) {
      this.magic = true;
      this.gold = true;
      this.value = FLAKE_SNOW * 3;
      this.speed = 22;
      this.image.setTint(0xfff2a0);
      this.image.setScale(1.7);
      this.halo = scene.add.circle(x, -20, 30, 0xffe08a, 0.3).setDepth(499);
      scene.tweens.add({ targets: this.halo, scale: 1.4, alpha: 0.12, duration: 400, yoyo: true, repeat: -1 });
    }
  }

  update(delta) {
    const dt = delta / 1000;
    this.image.y += this.speed * dt;
    this.image.x += Math.sin(this.scene.nightTime * 1.5 + this.swing) * 20 * dt;
    this.image.rotation += dt;
    if (this.halo !== null) {
      this.halo.x = this.image.x;
      this.halo.y = this.image.y;
      this.halo.alpha = Math.min(this.halo.alpha, this.image.alpha);
    }

    // упала в сугроб - тает
    if (this.image.y > SKY_BOTTOM) {
      this.image.alpha -= dt * 2;
      if (this.image.alpha <= 0) this.destroy();
    }
  }

  destroy() {
    this.dead = true;
    this.image.destroy();
    if (this.halo !== null) this.halo.destroy();
  }
}

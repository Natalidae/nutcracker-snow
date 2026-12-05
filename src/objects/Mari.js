// Мари стоит у ёлки слева, за пределами клеток, и реагирует на бой:
// покачивается и машет Щелкунчику, пугается мышей у ёлки и огня короля
const SCALE = 0.8;
const DANGER_COLS = 3;
const SCARED_TIME = 1.3;
const WAVE_EVERY = 7;

export default class Mari {
  constructor(scene, x, y) {
    Object.assign(this, { scene, x, y });
    this.state = 'idle';   // idle | wave | scared | win | lose
    this.timer = 0;
    this.frameTimer = 0;
    this.frame = 1;
    this.waveTimer = 3;
    this.time = 0;

    this.shadow = scene.add.ellipse(x, y - 2, 40, 9, 0x000000, 0.25).setDepth(y - 1);
    this.image = scene.add.image(x, y, 'mari_idle1').setOrigin(0.5, 1).setScale(SCALE).setDepth(y);
  }

  update(dt) {
    this.time += dt;
    if (this.state === 'win' || this.state === 'lose') return;

    const danger = this.scene.mice.some((m) => !m.dead && !m.running && m.currentCol() <= DANGER_COLS);
    if (danger) this.scare();

    if (this.state === 'scared' || this.state === 'wave') {
      this.timer -= dt;
      if (this.timer <= 0) this.setState('idle');
    }

    const img = this.image;
    switch (this.state) {
      case 'idle':
        this.frameTimer += dt;
        if (this.frameTimer > 0.7) {
          this.frameTimer = 0;
          this.frame = 3 - this.frame;
          img.setTexture('mari_idle' + this.frame);
        }
        img.angle = Math.sin(this.time * 2.2) * 3;
        this.waveTimer -= dt;
        if (this.waveTimer <= 0) {
          this.waveTimer = WAVE_EVERY;
          this.setState('wave');
        }
        break;
      case 'scared':
        img.angle = Math.sin(this.time * 40) * 4;  // дрожит
        break;
      default:
        img.angle = Math.sin(this.time * 6) * 6;
    }
  }

  scare() {
    if (this.state === 'win' || this.state === 'lose') return;
    if (this.state !== 'scared') {
      this.setState('scared');
      this.jump(14, 1);
    }
    this.timer = SCARED_TIME;
  }

  setState(state) {
    this.state = state;
    this.image.angle = 0;
    if (state === 'idle') this.image.setTexture('mari_idle1');
    if (state === 'wave') {
      this.timer = 0.8;
      this.image.setTexture('mari_cheer');
    }
    if (state === 'scared') {
      this.timer = SCARED_TIME;
      this.image.setTexture('mari_scared');
    }
  }

  jump(height, times) {
    this.scene.tweens.killTweensOf(this.image);
    this.image.y = this.y;
    this.scene.tweens.add({
      targets: this.image, y: this.y - height, duration: 160, yoyo: true, repeat: times - 1, ease: 'Quad.easeOut'
    });
  }

  win() {
    this.state = 'win';
    this.image.angle = 0;
    this.image.setTexture('mari_cheer');
    this.jump(18, -1);
  }

  lose() {
    this.state = 'lose';
    this.scene.tweens.killTweensOf(this.image);
    this.image.y = this.y;
    this.image.angle = 0;
    this.image.setTexture('mari_scared').setTint(0xb0a8c8);
  }

  // статичная Мари с тенью - для меню и экрана результата
  static pose(scene, x, y, texture, scale = SCALE, depth = 0) {
    scene.add.ellipse(x, y - 2, 60 * scale, 12 * scale, 0x000000, 0.25).setDepth(depth - 1);
    return scene.add.image(x, y, texture).setOrigin(0.5, 1).setScale(scale).setDepth(depth);
  }
}

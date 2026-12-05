// Мари. Стоит у ёлки слева (не на игровых клетках) и показывает, что происходит:
// спокойно - покачивается и иногда машет Щелкунчику,
// мыши близко к ёлке или король поджёг постройку - пугается и подпрыгивает,
// рассвет - радуется, поражение - плачет.
const SCALE = 0.8;
const DANGER_COLS = 3;      // мышь ближе этого числа клеток к ёлке - страшно
const SCARED_TIME = 1.3;    // сколько секунд пугается
const WAVE_EVERY = 7;       // раз в сколько секунд машет Щелкунчику

export default class Mari {
  constructor(scene, x, y) {
    this.scene = scene;
    this.x = x;
    this.y = y;
    this.state = 'idle';    // idle, wave, scared, win, lose
    this.timer = 0;         // сколько ещё длится wave / scared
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

    // мыши подошли к ёлке - страшно
    if (this.dangerNear()) this.scare();

    if (this.state === 'scared' || this.state === 'wave') {
      this.timer -= dt;
      if (this.timer <= 0) this.setState('idle');
    }

    if (this.state === 'idle') {
      // два кадра стойки и лёгкое покачивание
      this.frameTimer += dt;
      if (this.frameTimer > 0.7) {
        this.frameTimer = 0;
        this.frame = this.frame === 1 ? 2 : 1;
        this.image.setTexture('mari_idle' + this.frame);
      }
      this.image.angle = Math.sin(this.time * 2.2) * 3;

      // иногда машет Щелкунчику
      this.waveTimer -= dt;
      if (this.waveTimer <= 0) {
        this.waveTimer = WAVE_EVERY;
        this.setState('wave');
      }
    } else if (this.state === 'scared') {
      // дрожит
      this.image.angle = Math.sin(this.time * 40) * 4;
    } else {
      this.image.angle = Math.sin(this.time * 6) * 6;
    }
  }

  dangerNear() {
    const mice = this.scene.mice;
    for (let i = 0; i < mice.length; i++) {
      const m = mice[i];
      if (m.dead || m.running) continue;
      if (m.currentCol() <= DANGER_COLS) return true;
    }
    return false;
  }

  // испугаться: закрывает лицо руками и подпрыгивает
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
    if (state === 'idle') {
      this.image.setTexture('mari_idle1');
    } else if (state === 'wave') {
      this.timer = 0.8;
      this.image.setTexture('mari_cheer');
    } else if (state === 'scared') {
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

  // рассвет: радуется и прыгает
  win() {
    this.state = 'win';
    this.image.angle = 0;
    this.image.setTexture('mari_cheer');
    this.jump(18, -1);
  }

  // поражение: плачет, закрыв лицо руками
  lose() {
    this.state = 'lose';
    this.scene.tweens.killTweensOf(this.image);
    this.image.y = this.y;
    this.image.angle = 0;
    this.image.setTexture('mari_scared');
    this.image.setTint(0xb0a8c8);
  }

  // для меню и экрана результата: картинка Мари без логики
  static pose(scene, x, y, texture, scale, depth) {
    const size = scale || SCALE;
    const shadow = scene.add.ellipse(x, y - 2, 60 * size, 12 * size, 0x000000, 0.25).setDepth((depth || 0) - 1);
    return scene.add.image(x, y, texture).setOrigin(0.5, 1).setScale(size).setDepth(depth || 0);
  }
}

import { load, save } from './storage.js';

// один и тот же звук не чаще раза в 70 мс - иначе 10 снежков разом дают хрип
const lastPlayed = {};
let music = null;

export function playSound(scene, key, volume = 0.6) {
  const now = Date.now();
  if (now - (lastPlayed[key] ?? 0) < 70) return;
  lastPlayed[key] = now;
  scene.sound.play(key, { volume });
}

// браузер не даёт играть звук до первого клика, поэтому музыку стартуем из обработчиков
export function playMusic(scene, key) {
  if (music?.key === key && music.isPlaying) return;
  music?.stop();
  music = scene.sound.add(key, { loop: true, volume: 0.35 });
  music.play();
}

export const stopMusic = () => music?.stop();

// темп растёт от волны к волне (rate меняет и высоту, но на 6% это не слышно)
export function setMusicRate(rate) {
  if (music?.isPlaying) music.setRate(rate);
}

export function toggleSound(scene) {
  scene.sound.mute = !scene.sound.mute;
  save('nutcracker-mute', scene.sound.mute ? '1' : '0');
}

export function loadSoundSetting(scene) {
  if (load('nutcracker-mute') === '1') scene.sound.mute = true;
}

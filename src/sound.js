// Звуки. Один и тот же звук не чаще чем раз в 70 мс, иначе в бою будет каша.

const lastTime = {};

export function playSound(scene, key, volume) {
  if (volume === undefined) volume = 0.6;
  const now = Date.now();
  if (lastTime[key] && now - lastTime[key] < 70) return;
  lastTime[key] = now;
  scene.sound.play(key, { volume: volume });
}

let music = null;

export function playMusic(scene, key) {
  if (music !== null) {
    if (music.key === key && music.isPlaying) return;
    music.stop();
  }
  music = scene.sound.add(key, { loop: true, volume: 0.35 });
  music.play();
}

// музыка играет быстрее (с каждой волной темп растёт)
export function setMusicRate(rate) {
  if (music !== null && music.isPlaying) music.setRate(rate);
}

export function stopMusic() {
  if (music !== null) music.stop();
}

// звук вкл/выкл для всей игры сразу
export function toggleSound(scene) {
  scene.sound.mute = !scene.sound.mute;
  try {
    localStorage.setItem('nutcracker-mute', scene.sound.mute ? '1' : '0');
  } catch (e) {
    // ничего
  }
}

export function loadSoundSetting(scene) {
  try {
    if (localStorage.getItem('nutcracker-mute') === '1') scene.sound.mute = true;
  } catch (e) {
    // ничего
  }
}

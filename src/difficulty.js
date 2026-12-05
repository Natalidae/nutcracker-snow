// Сложность игры. Запоминаем в localStorage, как язык.
// По умолчанию - легко.

let difficulty = 'easy';

export function loadDifficulty() {
  try {
    const saved = localStorage.getItem('nutcracker-difficulty');
    if (saved === 'easy' || saved === 'normal' || saved === 'hard' || saved === 'super') difficulty = saved;
  } catch (e) {
    // ничего
  }
}

export function getDifficulty() {
  return difficulty;
}

export function setDifficulty(name) {
  difficulty = name;
  try {
    localStorage.setItem('nutcracker-difficulty', name);
  } catch (e) {
    // не получилось запомнить - не страшно
  }
}

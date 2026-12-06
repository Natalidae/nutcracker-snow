import { load, save } from './storage.js';

const NAMES = ['easy', 'normal', 'hard', 'super'];
let difficulty = 'easy';

export function loadDifficulty() {
  const saved = load('nutcracker-difficulty');
  if (NAMES.includes(saved)) difficulty = saved;
}

export const getDifficulty = () => difficulty;

export function setDifficulty(name) {
  difficulty = name;
  save('nutcracker-difficulty', name);
}

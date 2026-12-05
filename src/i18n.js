// Тексты лежат в public/locales/i18n.json, BootScene грузит их и отдаёт сюда
import { load, save } from './storage.js';

const LANGS = ['ru', 'kk', 'en'];
let texts = {};
let language = 'ru';

export const setTexts = (json) => { texts = json; };
export const getLanguage = () => language;

export function setLanguage(lang) {
  language = lang;
  save('nutcracker-lang', lang);
}

export function loadSavedLanguage() {
  const saved = load('nutcracker-lang');
  if (LANGS.includes(saved)) language = saved;
}

// t('wave_n', 2) -> "Волна 2". Нет перевода - берём русский, нет и его - сам ключ
export function t(key, n) {
  const text = texts[language]?.[key] || texts.ru?.[key] || key;
  return n === undefined ? text : text.replace('{n}', n);
}

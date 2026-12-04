// Переводы. Тексты лежат в public/locales/i18n.json, загружаются в BootScene.

let allTexts = {};
let language = 'ru';

export function setTexts(json) {
  allTexts = json;
}

export function setLanguage(lang) {
  language = lang;
  try {
    localStorage.setItem('nutcracker-lang', lang);
  } catch (e) {
    // localStorage может быть выключен, тогда просто не запоминаем
  }
}

export function getLanguage() {
  return language;
}

export function loadSavedLanguage() {
  try {
    const saved = localStorage.getItem('nutcracker-lang');
    if (saved === 'ru' || saved === 'kk' || saved === 'en') language = saved;
  } catch (e) {
    // ничего
  }
}

// t('wave_n', 2) -> "Волна 2"
export function t(key, n) {
  let text = key;
  if (allTexts[language] && allTexts[language][key]) {
    text = allTexts[language][key];
  } else if (allTexts.ru && allTexts.ru[key]) {
    text = allTexts.ru[key];
  }
  if (n !== undefined) text = text.replace('{n}', n);
  return text;
}

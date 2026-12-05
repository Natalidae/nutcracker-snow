// localStorage бывает выключен (приватный режим, file://), поэтому всё через try
export const load = (key, fallback = null) => {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
};

export const save = (key, value) => {
  try {
    localStorage.setItem(key, String(value));
  } catch {}
};

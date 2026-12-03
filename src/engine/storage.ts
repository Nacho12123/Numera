import type { Progress } from './types';

const KEY = 'saintbit-mate:progress';

export const emptyProgress = (): Progress => ({
  version: 1,
  name: '',
  ratings: {},
  sessions: [],
  medals: [],
  points: 0,
  bestStreak: 0,
});

/** El almacenamiento local puede no existir o fallar (modo privado, iframes): nunca rompe la app. */
export function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyProgress();
    const data = JSON.parse(raw) as Progress;
    return data.version === 1 ? { ...emptyProgress(), ...data } : emptyProgress();
  } catch {
    return emptyProgress();
  }
}

export function saveProgress(progress: Progress) {
  try {
    localStorage.setItem(KEY, JSON.stringify(progress));
  } catch {
    /* sin almacenamiento: el progreso vive solo en esta visita */
  }
}

export function clearProgress() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nada que limpiar */
  }
}

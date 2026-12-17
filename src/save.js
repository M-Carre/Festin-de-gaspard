const KEY = 'festin-de-gaspard-v1';

const DEFAULTS = () => ({
  coins: 0,
  unlocked: 1,
  stars: {},
  heroes: ['gaspard'],
  hero: 'gaspard',
  up: {},
  muted: false,
  musicMuted: false,
  bonusBest: 0,
});

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULTS();
    const data = JSON.parse(raw);
    return { ...DEFAULTS(), ...data };
  } catch {
    return DEFAULTS();
  }
}

export function writeSave(s) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* stockage indisponible (navigation privée) : on continue sans sauvegarde */
  }
}

export function resetSave() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  return DEFAULTS();
}

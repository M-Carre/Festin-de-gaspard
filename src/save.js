const KEY = 'festin-de-gaspard-v1';

const DEFAULTS = () => ({
  coins: 0,
  unlocked: 1,
  stars: {},
  heroes: ['gaspard'],
  hero: 'gaspard',
  up: {},
  items: { soin: 0, etoile: 0, panier: 0 },
  loadout: ['tarte'],
  ver: 2,
  muted: false,
  musicMuted: false,
  bonusBest: 0,
});

// Anciennes sauvegardes (avant l'atelier à catégories) : on convertit les améliorations sans rien faire perdre.
function migrate(save, raw) {
  if (raw.ver >= 2) return save;
  const old = raw.up || {};
  const up = {};
  for (const [k, v] of Object.entries(old)) {
    const m = /^ally_(\w+)$/.exec(k);
    if (k === 'heroDmg') up.weapon = Math.min(3, Math.ceil(v / 2));
    else if (m) { up[`ally_${m[1]}_hp`] = v; up[`ally_${m[1]}_dmg`] = v; } else up[k] = v;
  }
  up.unlock_blizzard = 1;
  up.unlock_cadeaux = 1;
  up.slots = 2;
  save.up = up;
  save.loadout = ['tarte', 'blizzard', 'cadeaux'];
  save.items = { soin: 0, etoile: 0, panier: 0 };
  save.ver = 2;
  return save;
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULTS();
    const data = JSON.parse(raw);
    return migrate({ ...DEFAULTS(), ...data }, data);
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

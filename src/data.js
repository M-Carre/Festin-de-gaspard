// Multiplicateur de vitesse de déplacement appliqué au héros et aux alliés (+25 %).
export const SPEED_BOOST = 1.25;

export const WORLD_W = 2880;
export const BONUS_W = 960;
export const VIEW_H = 540;
export const WORKSHOP_EDGE = 150;
export const SAUCER_X = WORLD_W - 80;
export const SAUCER_HW = 76;
export const SAUCER_BASE_Y = 430;
export const SPAWN_X = SAUCER_X - SAUCER_HW - 6;
export const ADVANCE_LIMIT = SAUCER_X - SAUCER_HW - 14;
export const LANE_MIN = 398;
export const LANE_MAX = 440;
export const BASE_MAX_BISCUITS = 300;
export const START_BISCUITS = 70;
export const BASE_REGEN = 5.5;
export const WORKSHOP_BASE_HP = 600;
export const MAX_ALLIES = 22;

// Zones d'ambiance le long du terrain (abscisse de début, de fin et identifiant du décor).
export const ZONES = [
  { id: 'atelier', nom: "Atelier du Père Noël", from: 0, to: 600 },
  { id: 'village', nom: 'Village enneigé', from: 600, to: 1200 },
  { id: 'foret', nom: 'Forêt de sapins', from: 1200, to: 1780 },
  { id: 'pont', nom: 'Le pont gelé', from: 1780, to: 2130 },
  { id: 'lac', nom: 'Lac gelé', from: 2130, to: 2560 },
  { id: 'soucoupe', nom: 'Abords de la soucoupe', from: 2560, to: WORLD_W },
];

export const HEROES = {
  gaspard: {
    id: 'gaspard',
    nom: 'Gaspard',
    titre: 'Le gros chat roux gourmand',
    desc: "Costaud et équilibré. Ses armes de cuisine font des dégâts à la chaîne et sa Tarte de Noël fait des ravages (+15 % aux compétences).",
    perk: 'Compétences +15 %',
    hp: 320,
    speed: 150 * SPEED_BOOST,
    hw: 22,
    melee: { dmg: 26, cd: 0.65, range: 22 },
    ranged: { dmg: 15, cd: 0.8, range: 330, speed: 560 },
    specialMul: 1.15,
    biscuitMul: 1,
    cost: 0,
  },
  praline: {
    id: 'praline',
    nom: 'Praline',
    titre: 'La petite chienne fouineuse',
    desc: "Rapide comme l'éclair et un peu fragile. Elle déniche des biscuits partout (+25 % de biscuits gagnés).",
    perk: 'Biscuits gagnés +25 %',
    hp: 215,
    speed: 245 * SPEED_BOOST,
    hw: 18,
    melee: { dmg: 15, cd: 0.38, range: 20 },
    ranged: { dmg: 10, cd: 0.45, range: 290, speed: 600 },
    specialMul: 1,
    biscuitMul: 1.25,
    cost: 220,
  },
};
export const HERO_ORDER = ['gaspard', 'praline'];

// Armes du héros : chaque arme remplace la précédente et augmente l'attaque (corps-à-corps en plein, lancer à moitié).
export const WEAPONS = [
  { id: 'cuillere', nom: 'Cuillère en bois', mul: 1, desc: "L'arme de départ." },
  { id: 'rouleau', nom: 'Rouleau à pâtisserie', mul: 1.35, desc: 'Attaque +35 %.', cost: 55 },
  { id: 'poele', nom: 'Poêle en fonte', mul: 1.8, desc: 'Attaque +80 %.', cost: 140 },
  { id: 'louche', nom: 'Louche dorée', mul: 2.4, desc: 'Attaque +140 %.', cost: 300 },
];

export const ALLIES = {
  lutin: {
    id: 'lutin', nom: 'Lutin Pitou', court: 'Lutin', role: 'Mêlée rapide',
    cost: 25, cd: 2.2, hp: 65, speed: 105 * SPEED_BOOST, dmg: 9, atkCd: 0.55, range: 14, hw: 12,
  },
  canard: {
    id: 'canard', nom: 'Canard Flocon', court: 'Canard', role: 'Tireur de boules de neige',
    cost: 45, cd: 4, hp: 45, speed: 55 * SPEED_BOOST, dmg: 11, atkCd: 1.0, range: 240, projSpeed: 380, hw: 14,
  },
  renne: {
    id: 'renne', nom: 'Renne Rempart', court: 'Renne', role: 'Tank blindé',
    cost: 85, cd: 10, hp: 380, speed: 48 * SPEED_BOOST, dmg: 15, atkCd: 1.2, range: 16, hw: 26,
  },
  cochon: {
    id: 'cochon', nom: 'Cochon Cuistot', court: 'Cuistot', role: 'Soutien et gros coup de poêle',
    cost: 120, cd: 14, hp: 150, speed: 52 * SPEED_BOOST, dmg: 48, atkCd: 2.2, range: 16, hw: 20,
    heal: { amount: 14, every: 2.5, radius: 170 },
  },
};
export const ALLY_ORDER = ['lutin', 'canard', 'renne', 'cochon'];

export const ENEMIES = {
  radis: {
    id: 'radis', nom: 'Mini-Radis', hp: 32, speed: 78, dmg: 6, atkCd: 0.8, range: 12, hw: 12, reward: 4, coins: 1,
  },
  brocoli: {
    id: 'brocoli', nom: 'Soldat Brocoli', hp: 95, speed: 40, dmg: 10, atkCd: 1.0, range: 14, hw: 16, reward: 8, coins: 2,
  },
  tomate: {
    id: 'tomate', nom: 'Tireur Tomate', hp: 64, speed: 34, dmg: 9, atkCd: 1.7, range: 250, projSpeed: 340, hw: 16, reward: 12, coins: 3,
  },
  chou: {
    id: 'chou', nom: 'Chou Colosse', hp: 440, speed: 23, dmg: 30, atkCd: 1.6, range: 18, hw: 30, reward: 30, coins: 8,
  },
  boss: {
    id: 'boss', nom: 'Roi Camembot', hp: 2000, speed: 17, dmg: 42, atkCd: 1.7, range: 24, hw: 58, reward: 200, coins: 80,
    lob: { dmg: 24, cd: 3.4, range: 390, speed: 300 },
    summon: { type: 'radis', n: 2, every: 8 },
  },
};

// Compétences du héros. Les touches suivent l'emplacement (1er, 2e, 3e), pas la compétence.
export const SKILLS = [
  {
    id: 'tarte', nom: 'Tarte de Noël', court: 'Tarte', cd: 10, cost: 0,
    desc: 'Lance une énorme tarte qui explose en zone.',
  },
  {
    id: 'blizzard', nom: 'Blizzard du Pôle Nord', court: 'Blizzard', cd: 18, cost: 70,
    desc: 'Gèle puis ralentit tous les aliens.',
  },
  {
    id: 'cadeaux', nom: 'Pluie de cadeaux', court: 'Cadeaux', cd: 26, cost: 110,
    desc: 'Une pluie de cadeaux piégés écrase le champ de bataille.',
  },
  {
    id: 'chant', nom: 'Chant de Noël', court: 'Chant', cd: 24, cost: 80,
    desc: 'Un cantique réconfortant soigne le héros, les amis et un peu l\'atelier.',
  },
];
export const SKILL_BY_ID = Object.fromEntries(SKILLS.map((s) => [s.id, s]));
export const SLOT_KEYS = ['a', 'z', 'e'];
export const MAX_SLOTS = 3;

// Défenses fixes : des bonshommes de neige qui n'apparaissent QUE s'ils ont été achetés à l'atelier.
export const SENTINEL = {
  id: 'sentinelle', nom: 'Bonhomme sentinelle', slots: [340, 700, 1060, 1420],
  dmg: 10, cd: 0.95, range: 300, projSpeed: 520,
};
export const GARDIEN = {
  id: 'gardien', nom: 'Gardien de glace', x: 880,
  dmg: 24, cd: 1.5, range: 340, projSpeed: 480, slow: 0.55, slowT: 2.2,
};

// Objets consommables (stock conservé entre les parties, utilisés pendant un combat).
export const ITEMS = {
  soin: { id: 'soin', nom: 'Chocolat chaud', court: 'Chocolat', cost: 24, cd: 20, desc: 'Soigne 45 % des PV du héros et des amis, un peu de l\'atelier.' },
  etoile: { id: 'etoile', nom: 'Étoile protectrice', court: 'Étoile', cost: 34, cd: 25, desc: 'Héros et amis invincibles pendant 6 secondes.' },
  panier: { id: 'panier', nom: 'Panier de biscuits', court: 'Biscuits', cost: 20, cd: 15, desc: 'Remplit tout de suite 120 biscuits.' },
};
export const ITEM_ORDER = ['soin', 'etoile', 'panier'];
export const ITEM_MAX = 9;
export const ITEM_KEYS = ['5', '6', '7'];

export const UPGRADE_CATS = [
  { id: 'heros', nom: 'Héros', icon: 'poele' },
  { id: 'amis', nom: 'Amis', icon: 'lutin' },
  { id: 'defenses', nom: 'Défenses', icon: 'sentinelle' },
  { id: 'atelier', nom: 'Atelier', icon: 'atelier' },
  { id: 'competences', nom: 'Compétences', icon: 'tarte' },
  { id: 'objets', nom: 'Objets', icon: 'soin' },
];

const ALLY_UPG = (id, base) => [
  { id: `ally_${id}_hp`, cat: 'amis', groupe: ALLIES[id].nom, nom: 'Solidité', desc: '+14 % de PV', max: 5, base, icon: id },
  { id: `ally_${id}_dmg`, cat: 'amis', groupe: ALLIES[id].nom, nom: 'Force', desc: id === 'cochon' ? '+14 % de dégâts et de soins' : '+14 % de dégâts', max: 5, base, icon: id },
];

export const UPGRADES = [
  { id: 'weapon', cat: 'heros', groupe: 'Arme', nom: 'Arme du héros', max: 3, costs: WEAPONS.slice(1).map((w) => w.cost), tiers: WEAPONS.slice(1), icon: 'poele' },
  { id: 'heroHp', cat: 'heros', groupe: 'Corps', nom: 'Pelage douillet', desc: '+15 % de PV du héros', max: 6, base: 30, icon: 'heart' },
  { id: 'heroThrow', cat: 'heros', groupe: 'Corps', nom: 'Boules de Noël dorées', desc: '+15 % de dégâts du lancer', max: 5, base: 28, icon: 'bauble' },
  ...ALLY_UPG('lutin', 22),
  ...ALLY_UPG('canard', 25),
  ...ALLY_UPG('renne', 30),
  ...ALLY_UPG('cochon', 32),
  { id: 'ally_discount', cat: 'amis', groupe: 'Économies', nom: 'Livre de recettes festif', desc: 'Les amis coûtent 20 % de biscuits en moins', max: 1, costs: [150], icon: 'livre' },
  { id: 'sent_slots', cat: 'defenses', groupe: 'Bonhommes sentinelles', nom: 'Emplacements de sentinelles', desc: 'Un bonhomme sentinelle de plus sur le terrain : il lance des boules de neige, sans jamais être blessé', max: 4, costs: [70, 120, 190, 280], icon: 'sentinelle' },
  { id: 'sent_dmg', cat: 'defenses', groupe: 'Bonhommes sentinelles', nom: 'Boules de neige durcies', desc: '+22 % de dégâts des sentinelles', max: 4, base: 40, icon: 'bauble' },
  { id: 'gardien', cat: 'defenses', groupe: 'Gardien de glace', nom: 'Gardien de glace', max: 3, costs: [130, 210, 330], tiers: [
    { nom: 'Gardien de glace', desc: 'Un seul emplacement, mais de gros éclats de glace qui ralentissent les aliens.' },
    { nom: 'Gardien de glace renforcé', desc: '+40 % de dégâts et ralentit davantage.' },
    { nom: 'Gardien de glace royal', desc: '+80 % de dégâts, tire plus vite et gèle plus longtemps.' },
  ], icon: 'gardien' },
  { id: 'atelier', cat: 'atelier', groupe: 'Atelier et festin', nom: 'Murs de l\'atelier', desc: "+20 % de PV de l'atelier", max: 6, base: 30, icon: 'atelier' },
  { id: 'biscuit', cat: 'atelier', groupe: 'Four à biscuits', nom: 'Four plus rapide', desc: '+15 % de biscuits par seconde', max: 6, base: 30, icon: 'biscuit' },
  { id: 'panier', cat: 'atelier', groupe: 'Four à biscuits', nom: 'Grand panier', desc: '+50 de capacité maximale de biscuits', max: 5, base: 26, icon: 'panier' },
  { id: 'slots', cat: 'competences', groupe: 'Emplacements', nom: 'Emplacements de compétence', max: 2, costs: [60, 140], tiers: [
    { nom: '2e emplacement', desc: 'Prépare une deuxième compétence en combat.' },
    { nom: '3e emplacement', desc: 'Prépare une troisième compétence en combat.' },
  ], icon: 'slot' },
  { id: 'unlock_blizzard', cat: 'competences', groupe: 'Nouvelles compétences', nom: 'Blizzard du Pôle Nord', desc: 'Gèle puis ralentit tous les aliens.', max: 1, costs: [SKILLS[1].cost], icon: 'blizzard', skill: 'blizzard' },
  { id: 'unlock_cadeaux', cat: 'competences', groupe: 'Nouvelles compétences', nom: 'Pluie de cadeaux', desc: 'Des cadeaux piégés écrasent les aliens.', max: 1, costs: [SKILLS[2].cost], icon: 'cadeaux', skill: 'cadeaux' },
  { id: 'unlock_chant', cat: 'competences', groupe: 'Nouvelles compétences', nom: 'Chant de Noël', desc: 'Soigne le héros et les amis.', max: 1, costs: [SKILLS[3].cost], icon: 'chant', skill: 'chant' },
  { id: 'sp_tarte', cat: 'competences', groupe: 'Améliorer les compétences', nom: 'Tarte Noël XXL', desc: '+18 % de dégâts et -5 % de recharge', max: 5, base: 38, icon: 'tarte', skill: 'tarte' },
  { id: 'sp_blizzard', cat: 'competences', groupe: 'Améliorer les compétences', nom: 'Blizzard polaire', desc: '+18 % de puissance et -5 % de recharge', max: 5, base: 38, icon: 'blizzard', skill: 'blizzard' },
  { id: 'sp_cadeaux', cat: 'competences', groupe: 'Améliorer les compétences', nom: 'Cadeaux explosifs', desc: '+18 % de dégâts et -5 % de recharge', max: 5, base: 42, icon: 'cadeaux', skill: 'cadeaux' },
  { id: 'sp_chant', cat: 'competences', groupe: 'Améliorer les compétences', nom: 'Chorale géante', desc: '+18 % de soins et -5 % de recharge', max: 5, base: 38, icon: 'chant', skill: 'chant' },
  { id: 'cd_cut', cat: 'competences', groupe: 'Bonus', nom: 'Sablier du Père Noël', desc: 'Toutes les compétences se rechargent 20 % plus vite', max: 1, costs: [130], icon: 'sablier' },
];
export const UPGRADE_BY_ID = Object.fromEntries(UPGRADES.map((u) => [u.id, u]));

export function upgradeCost(def, level) {
  if (def.costs) return def.costs[level];
  return Math.round(def.base * Math.pow(1.55, level));
}

export function emptyLoadout() {
  return ['tarte'];
}

// Compétences possédées (la Tarte de Noël est offerte).
export function ownedSkills(up) {
  return SKILLS.filter((s) => s.id === 'tarte' || (up[`unlock_${s.id}`] || 0) > 0).map((s) => s.id);
}

export function slotCount(up) {
  return 1 + Math.min(2, up.slots || 0);
}

// Nettoie un équipement de compétences : une compétence possédée par emplacement, sans doublon.
export function sanitizeLoadout(loadout, up) {
  const owned = ownedSkills(up);
  const n = slotCount(up);
  const out = [];
  for (const id of Array.isArray(loadout) ? loadout : []) {
    if (out.length >= n) break;
    if (owned.includes(id) && !out.includes(id)) out.push(id);
  }
  for (const id of owned) {
    if (out.length >= n) break;
    if (!out.includes(id)) out.push(id);
  }
  return out;
}

// Chaque niveau fixe : la robustesse (hp), la force (dmg), la vitesse (speed) et la cadence d'apparition
// (rate, plus petit = plus rapide) des aliens, ainsi que les PV de la soucoupe-mère (saucerHp) et la
// puissance de son rayon de défense (zap).
export const LEVELS = [
  {
    id: 1, nom: 'Premiers flocons', reward: 70,
    hp: 1, dmg: 1, speed: 1, rate: 1, saucerHp: 6000, zap: 14,
    waves: [
      { groups: [['radis', 5, 2.4]] },
      { groups: [['radis', 4, 2.0], ['brocoli', 3, 3.2, 2]] },
      { groups: [['brocoli', 4, 2.6], ['radis', 6, 1.8, 1]] },
      { groups: [['radis', 8, 1.5], ['brocoli', 4, 2.8, 2]] },
    ],
  },
  {
    id: 2, nom: 'La forêt des sapins', reward: 90,
    hp: 3.3, dmg: 2.2, speed: 1, rate: 0.84, saucerHp: 7500, zap: 20,
    waves: [
      { groups: [['brocoli', 5, 2.4], ['radis', 5, 1.6, 1]] },
      { groups: [['radis', 8, 1.1], ['tomate', 2, 4.5, 2]] },
      { groups: [['brocoli', 4, 2.2], ['tomate', 3, 3.5, 2], ['radis', 6, 1.3, 3]] },
      { groups: [['brocoli', 5, 2.0], ['tomate', 3, 3.2, 1], ['radis', 8, 1.2, 2]] },
    ],
  },
  {
    id: 3, nom: 'Le lac gelé', reward: 115,
    hp: 5.5, dmg: 2.7, speed: 1.05, rate: 0.78, saucerHp: 9000, zap: 28,
    waves: [
      { groups: [['radis', 9, 1.1], ['brocoli', 5, 2.4, 1]] },
      { groups: [['tomate', 4, 2.8], ['brocoli', 6, 2.0]] },
      { groups: [['chou', 1, 1], ['brocoli', 5, 2.0, 3], ['radis', 10, 1, 2]] },
      { groups: [['tomate', 5, 2.8], ['brocoli', 7, 1.9], ['chou', 1, 1, 8]] },
    ],
  },
  {
    id: 4, nom: 'Le col des rennes', reward: 140,
    hp: 5.8, dmg: 3.0, speed: 1.1, rate: 0.7, saucerHp: 11000, zap: 36,
    waves: [
      { groups: [['radis', 14, 0.9], ['tomate', 4, 3.0, 2]] },
      { groups: [['chou', 1, 1], ['brocoli', 7, 1.9, 1], ['tomate', 3, 3.8, 2]] },
      { groups: [['brocoli', 9, 1.7], ['tomate', 5, 2.6], ['radis', 10, 1, 2]] },
      { groups: [['chou', 2, 7], ['brocoli', 7, 2.0], ['tomate', 4, 3.2, 1]] },
    ],
  },
  {
    id: 5, nom: "L'aurore boréale", reward: 175,
    hp: 6.6, dmg: 3.5, speed: 1.15, rate: 0.64, saucerHp: 13500, zap: 46,
    waves: [
      { groups: [['radis', 16, 0.8], ['brocoli', 6, 2, 1]] },
      { groups: [['tomate', 6, 2.4], ['brocoli', 7, 1.9]] },
      { groups: [['chou', 2, 6], ['radis', 12, 0.9, 2], ['tomate', 3, 3.8, 3]] },
      { groups: [['brocoli', 11, 1.5], ['tomate', 6, 2.2], ['chou', 1, 1, 6]] },
      { groups: [['chou', 3, 6], ['tomate', 6, 2.3], ['radis', 14, 0.8, 2], ['brocoli', 7, 1.9, 1]] },
    ],
  },
  {
    id: 6, nom: 'La Soucoupe-Mère', reward: 300, boss: true,
    hp: 7.2, dmg: 3.8, speed: 1.2, rate: 0.6, saucerHp: 16500, zap: 58,
    waves: [
      { groups: [['radis', 12, 0.85], ['brocoli', 7, 1.7, 1]] },
      { groups: [['tomate', 6, 2.3], ['chou', 1, 1, 2], ['brocoli', 7, 1.7, 3]] },
      { groups: [['chou', 2, 6], ['tomate', 5, 2.8], ['radis', 12, 0.8, 2]] },
      { groups: [['brocoli', 11, 1.3], ['tomate', 5, 3.0], ['chou', 2, 7, 3]] },
      { groups: [['boss', 1, 1, 2], ['radis', 8, 2.4, 6], ['tomate', 4, 4.5, 8]] },
    ],
  },
];

export const BONUS_LEVEL = { id: 'bonus', nom: 'Bonus : la pluie de cadeaux', unlockAfter: 2, duration: 40 };

// Renforts appelés par la soucoupe-mère quand ses PV tombent sous ces seuils.
export const SAUCER_REINFORCE_AT = [0.85, 0.7, 0.55, 0.4, 0.25, 0.12];
export const SAUCER_ZAP_RANGE = 230;
export const SAUCER_ZAP_EVERY = 3.2;
export function saucerBonusCoins(levelId) {
  return 50 + 30 * levelId;
}

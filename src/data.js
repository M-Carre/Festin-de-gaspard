export const WORLD_W = 960;
export const VIEW_H = 540;
export const WORKSHOP_EDGE = 150;
export const SPAWN_X = 900;
export const ADVANCE_LIMIT = 850;
export const LANE_MIN = 398;
export const LANE_MAX = 440;
export const MAX_BISCUITS = 300;
export const START_BISCUITS = 70;
export const BASE_REGEN = 5.5;
export const WORKSHOP_BASE_HP = 600;
export const MAX_ALLIES = 22;

export const HEROES = {
  gaspard: {
    id: 'gaspard',
    nom: 'Gaspard',
    titre: 'Le gros chat roux gourmand',
    desc: "Costaud et équilibré. Sa poêle fait des dégâts à la chaîne et sa Tarte de Noël fait des ravages (+15 % aux attaques spéciales).",
    perk: 'Attaques spéciales +15 %',
    hp: 320,
    speed: 150,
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
    speed: 245,
    hw: 18,
    melee: { dmg: 15, cd: 0.38, range: 20 },
    ranged: { dmg: 10, cd: 0.45, range: 290, speed: 600 },
    specialMul: 1,
    biscuitMul: 1.25,
    cost: 220,
  },
};
export const HERO_ORDER = ['gaspard', 'praline'];

export const ALLIES = {
  lutin: {
    id: 'lutin', nom: 'Lutin Pitou', court: 'Lutin', role: 'Mêlée rapide',
    cost: 25, cd: 2.2, hp: 65, speed: 105, dmg: 9, atkCd: 0.55, range: 14, hw: 12,
  },
  canard: {
    id: 'canard', nom: 'Canard Flocon', court: 'Canard', role: 'Tireur de boules de neige',
    cost: 45, cd: 4, hp: 45, speed: 55, dmg: 11, atkCd: 1.0, range: 240, projSpeed: 380, hw: 14,
  },
  renne: {
    id: 'renne', nom: 'Renne Rempart', court: 'Renne', role: 'Tank blindé',
    cost: 85, cd: 10, hp: 380, speed: 48, dmg: 15, atkCd: 1.2, range: 16, hw: 26,
  },
  cochon: {
    id: 'cochon', nom: 'Cochon Cuistot', court: 'Cuistot', role: 'Soutien et gros coup de poêle',
    cost: 120, cd: 14, hp: 150, speed: 52, dmg: 48, atkCd: 2.2, range: 16, hw: 20,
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
    id: 'boss', nom: 'Roi Camembot', hp: 5500, speed: 17, dmg: 42, atkCd: 1.7, range: 24, hw: 58, reward: 200, coins: 80,
    lob: { dmg: 24, cd: 3.4, range: 390, speed: 300 },
    summon: { type: 'radis', n: 2, every: 8 },
  },
};

export const SPECIALS = [
  {
    id: 'tarte', nom: 'Tarte de Noël', court: 'Tarte', cd: 10, key: 'a',
    desc: 'Lance une énorme tarte qui explose en zone.',
  },
  {
    id: 'blizzard', nom: 'Blizzard du Pôle Nord', court: 'Blizzard', cd: 18, key: 'z',
    desc: 'Gèle puis ralentit tous les aliens.',
  },
  {
    id: 'cadeaux', nom: 'Pluie de cadeaux', court: 'Cadeaux', cd: 26, key: 'e',
    desc: 'Une pluie de cadeaux piégés écrase le champ de bataille.',
  },
];

export const UPGRADES = [
  { id: 'heroHp', groupe: 'Héros', nom: 'Pelage douillet', desc: '+15 % de PV du héros', max: 6, base: 30, icon: 'heart' },
  { id: 'heroDmg', groupe: 'Héros', nom: 'Poêle en fonte', desc: '+15 % de dégâts du héros', max: 6, base: 35, icon: 'fist' },
  { id: 'ally_lutin', groupe: 'Alliés', nom: 'Lutins affûtés', desc: '+14 % de PV et dégâts des lutins', max: 5, base: 25, icon: 'lutin' },
  { id: 'ally_canard', groupe: 'Alliés', nom: 'Canards sportifs', desc: '+14 % de PV et dégâts des canards', max: 5, base: 28, icon: 'canard' },
  { id: 'ally_renne', groupe: 'Alliés', nom: 'Rennes cuirassés', desc: '+14 % de PV et dégâts des rennes', max: 5, base: 32, icon: 'renne' },
  { id: 'ally_cochon', groupe: 'Alliés', nom: 'Cuistots gourmets', desc: '+14 % de PV, dégâts et soins des cuistots', max: 5, base: 35, icon: 'cochon' },
  { id: 'sp_tarte', groupe: 'Attaques spéciales', nom: 'Tarte Noël XXL', desc: '+18 % de dégâts et -5 % de recharge', max: 5, base: 40, icon: 'tarte' },
  { id: 'sp_blizzard', groupe: 'Attaques spéciales', nom: 'Blizzard polaire', desc: '+18 % de puissance et -5 % de recharge', max: 5, base: 40, icon: 'blizzard' },
  { id: 'sp_cadeaux', groupe: 'Attaques spéciales', nom: 'Cadeaux explosifs', desc: '+18 % de dégâts et -5 % de recharge', max: 5, base: 45, icon: 'cadeaux' },
  { id: 'biscuit', groupe: 'Atelier et économie', nom: 'Four à biscuits', desc: '+15 % de biscuits par seconde', max: 6, base: 30, icon: 'biscuit' },
  { id: 'atelier', groupe: 'Atelier et économie', nom: 'Atelier renforcé', desc: "+20 % de PV de l'atelier", max: 6, base: 30, icon: 'atelier' },
];

export function upgradeCost(def, level) {
  return Math.round(def.base * Math.pow(1.55, level));
}

export const LEVELS = [
  {
    id: 1, nom: 'Premiers flocons', reward: 60,
    waves: [
      { groups: [['radis', 5, 2.4]] },
      { groups: [['radis', 4, 2.0], ['brocoli', 3, 3.2, 2]] },
      { groups: [['brocoli', 4, 2.6], ['radis', 6, 1.8, 1]] },
    ],
  },
  {
    id: 2, nom: 'La forêt des sapins', reward: 80,
    waves: [
      { groups: [['brocoli', 5, 2.4], ['radis', 5, 1.6, 1]] },
      { groups: [['radis', 8, 1.1], ['tomate', 2, 4.5, 2]] },
      { groups: [['brocoli', 4, 2.2], ['tomate', 3, 3.5, 2], ['radis', 6, 1.3, 3]] },
    ],
  },
  {
    id: 3, nom: 'Le lac gelé', reward: 100,
    waves: [
      { groups: [['radis', 8, 1.1], ['brocoli', 4, 2.5, 1]] },
      { groups: [['tomate', 3, 3], ['brocoli', 5, 2.2]] },
      { groups: [['chou', 1, 1], ['brocoli', 4, 2.2, 3], ['radis', 8, 1, 2]] },
      { groups: [['tomate', 4, 3], ['brocoli', 6, 2], ['chou', 1, 1, 8]] },
    ],
  },
  {
    id: 4, nom: 'Le col des rennes', reward: 125,
    waves: [
      { groups: [['radis', 12, 0.9], ['tomate', 3, 3.2, 2]] },
      { groups: [['chou', 1, 1], ['brocoli', 6, 2, 1], ['tomate', 2, 4, 2]] },
      { groups: [['brocoli', 8, 1.8], ['tomate', 4, 2.8], ['radis', 8, 1, 2]] },
      { groups: [['chou', 2, 7], ['brocoli', 6, 2.2], ['tomate', 3, 3.5, 1]] },
    ],
  },
  {
    id: 5, nom: "L'aurore boréale", reward: 150,
    waves: [
      { groups: [['radis', 14, 0.8], ['brocoli', 5, 2, 1]] },
      { groups: [['tomate', 5, 2.6], ['brocoli', 6, 2]] },
      { groups: [['chou', 2, 6], ['radis', 10, 0.9, 2], ['tomate', 2, 4, 3]] },
      { groups: [['brocoli', 10, 1.6], ['tomate', 5, 2.4], ['chou', 1, 1, 6]] },
      { groups: [['chou', 3, 6], ['tomate', 5, 2.5], ['radis', 12, 0.8, 2], ['brocoli', 6, 2, 1]] },
    ],
  },
  {
    id: 6, nom: 'La Soucoupe-Mère', reward: 250, boss: true,
    waves: [
      { groups: [['radis', 10, 0.9], ['brocoli', 6, 1.8, 1]] },
      { groups: [['tomate', 5, 2.4], ['chou', 1, 1, 2], ['brocoli', 6, 1.8, 3]] },
      { groups: [['chou', 2, 6], ['tomate', 4, 3], ['radis', 10, 0.8, 2]] },
      { groups: [['brocoli', 10, 1.4], ['tomate', 4, 3.2], ['chou', 2, 7, 3]] },
      { groups: [['boss', 1, 1, 2], ['radis', 6, 2.5, 6], ['tomate', 3, 5, 8]] },
    ],
  },
];

export const BONUS_LEVEL = { id: 'bonus', nom: 'Bonus : la pluie de cadeaux', unlockAfter: 2, duration: 40 };

export function levelHpMul(levelId) {
  return 1 + 0.12 * (levelId - 1);
}

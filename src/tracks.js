// Petits jingles originaux du jeu (victoire et défaite), doux et sans percussions.
// Une mesure = 16 pas (doubles croches). Notation des mélodies : « E5:4 » = mi 5 pendant 4 pas, « r:2 » = silence de 2 pas.

const BAR = 16;

export const JINGLES = {
  victory: {
    id: 'victory', titre: 'Victoire !', bpm: 104, loop: false, steps: 40,
    melody: [
      { voice: 'bell', vol: 0.15, notes: 'G4:2 C5:2 E5:2 G5:4 E5:2 G5:2 C6:10 r:16' },
      { voice: 'softbell', vol: 0.09, notes: 'E4:2 G4:2 C5:2 E5:4 C5:2 E5:2 G5:10 r:16' },
      { voice: 'bell', vol: 0.12, notes: 'r:24 E6:2 G6:2 C7:6 G6:2 E6:2 C7:2' },
      { voice: 'pad', vol: 0.06, notes: 'C3:16 G3:8 C3:16' },
    ],
  },
  defeat: {
    id: 'defeat', titre: 'Courage !', bpm: 90, loop: false, steps: 36,
    melody: [
      { voice: 'softbell', vol: 0.14, notes: 'D5:3 C5:3 Bb4:3 A4:3 G4:12 r:12' },
      { voice: 'pad', vol: 0.06, notes: 'Bb4:3 A4:3 G4:3 F4:3 D4:12 r:12' },
      { voice: 'pad', vol: 0.05, notes: 'G3:12 D3:12 G2:12' },
    ],
  },
};

export function trackLengthSteps(def) {
  return def.steps || def.chords.length * BAR;
}

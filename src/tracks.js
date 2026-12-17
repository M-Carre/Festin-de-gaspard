// Partitions originales du jeu (composées pour « Le Festin de Gaspard », aucun emprunt).
// Une mesure = 16 pas (doubles croches). Notation des mélodies : « E5:4 » = mi 5 pendant 4 pas, « r:2 » = silence de 2 pas.
// Motifs de basse : R racine, T tierce, 5 quinte, O octave. Arpèges : 1 racine, 2 tierce, 3 quinte, 4 octave.
// Batterie : x coup normal, o coup léger (fantôme), . silence.

const BAR = 16;

export const TRACKS = {
  // Thème du menu et de l'atelier : boîte à musique, coussin chaleureux et grelots (do majeur, 92 pulsations par minute).
  menu: {
    id: 'menu', titre: 'Veillée à l\'atelier', bpm: 92, loop: true,
    chords: ['C', 'Am', 'F', 'G', 'C', 'Em', 'F', 'G', 'F', 'G', 'Em', 'Am', 'F', 'C', 'Dm', 'G'],
    melody: [
      {
        voice: 'bell', vol: 0.2,
        notes: [
          'E5:4 G5:4 E5:2 D5:2 C5:4',
          'C5:4 E5:4 D5:2 C5:2 A4:4',
          'A4:4 C5:4 F5:4 E5:2 D5:2',
          'D5:6 B4:2 G4:4 r:4',
          'E5:4 G5:4 C6:4 B5:2 A5:2',
          'G5:4 E5:4 B4:4 E5:4',
          'A5:4 G5:2 F5:2 E5:4 C5:4',
          'D5:4 G5:4 F5:2 D5:2 B4:4',
          'C6:4 A5:4 F5:4 A5:4',
          'B5:4 G5:4 D5:4 G5:4',
          'G5:6 E5:2 B4:4 G4:4',
          'A4:4 C5:4 E5:4 A5:4',
          'A5:4 C6:4 A5:2 G5:2 F5:4',
          'E5:4 G5:4 E5:4 C5:4',
          'D5:4 F5:4 A5:4 F5:2 D5:2',
          'G5:4 B5:4 D6:4 B5:2 G5:2',
        ].join(' '),
      },
    ],
    pad: { vol: 0.05 },
    bass: { voice: 'bass', vol: 0.16, pat: 'R.......5.......', max: 6 },
    arp: { voice: 'bellsoft', vol: 0.06, oct: 4, pat: '..1...2...3...2.' },
    drums: { kick: 'o.......o.......', bell: '..x...x...x...x.', hat: '' },
  },

  // Thème de combat : entraînant et lumineux, basse pulsée, batterie légère (la mineur, 128 pulsations par minute).
  battle: {
    id: 'battle', titre: 'Charge des lutins', bpm: 128, loop: true,
    chords: ['Am', 'F', 'C', 'G', 'Am', 'F', 'G', 'E', 'F', 'G', 'Am', 'C', 'F', 'G', 'E', 'Am'],
    melody: [
      {
        voice: 'pulse', vol: 0.085, duty: 0.25,
        notes: [
          'A4:2 C5:2 E5:2 A5:2 G5:4 E5:4',
          'F5:2 A5:2 C6:2 A5:2 G5:2 F5:2 E5:4',
          'E5:2 G5:2 C6:4 B5:2 G5:2 E5:4',
          'D5:2 G5:2 B5:4 A5:2 G5:2 D5:2 r:2',
          'A4:2 C5:2 E5:2 A5:2 B5:4 C6:4',
          'A5:2 F5:2 C5:2 F5:2 A5:4 G5:4',
          'B5:2 D6:2 B5:2 G5:2 D5:4 B4:4',
          'G#5:2 B5:2 E6:4 D6:2 B5:2 G#5:2 r:2',
          'C6:4 A5:2 F5:2 A5:4 C6:4',
          'D6:4 B5:2 G5:2 B5:4 D6:4',
          'E6:4 C6:2 A5:2 C6:4 E6:4',
          'G5:2 C6:2 E6:4 D6:2 C6:2 G5:4',
          'A5:2 C6:2 F6:4 E6:2 C6:2 A5:4',
          'B5:2 D6:2 G6:4 F6:2 D6:2 B5:4',
          'G#5:4 B5:4 E6:4 G#5:2 B5:2',
          'A5:4 E5:4 C5:4 r:4',
        ].join(' '),
      },
    ],
    pad: { vol: 0.035 },
    bass: { voice: 'bass', vol: 0.15, pat: 'R.R.O.R.R.R.O.R.', max: 2 },
    arp: { voice: 'pluck', vol: 0.045, oct: 5, pat: '1.3.2.4.1.3.2.4.' },
    drums: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', bell: '..x...x...x...x.' },
  },

  // Thème du boss : héroïque et plus intense, cuivres et batterie nerveuse (ré mineur, 144 pulsations par minute).
  boss: {
    id: 'boss', titre: 'Le Roi Camembot', bpm: 144, loop: true,
    chords: ['Dm', 'Bb', 'C', 'A', 'Dm', 'Bb', 'C', 'A', 'Gm', 'Dm', 'Bb', 'C', 'Gm', 'Bb', 'A', 'A'],
    melody: [
      {
        voice: 'brass', vol: 0.075,
        notes: [
          'D5:4 D5:2 F5:2 A5:6 G5:2',
          'Bb5:4 A5:2 G5:2 F5:4 D5:4',
          'E5:4 G5:4 C6:6 B5:2',
          'A5:4 E5:2 A5:2 C#6:4 E6:4',
          'D6:6 C6:2 A5:4 F5:4',
          'D6:4 C6:2 Bb5:2 A5:4 F5:4',
          'G5:2 C6:2 E6:6 D6:2 C6:4',
          'C#6:4 E6:4 A6:6 G6:2',
          'G5:4 Bb5:4 D6:4 C6:2 Bb5:2',
          'A5:4 F5:4 D5:4 F5:4',
          'D6:4 F6:4 D6:4 Bb5:4',
          'E6:4 G6:4 E6:4 C6:4',
          'Bb5:4 D6:4 G6:4 F6:2 D6:2',
          'F6:4 D6:4 Bb5:4 D6:4',
          'E6:4 C#6:4 A5:4 C#6:2 E6:2',
          'A5:8 E5:4 r:4',
        ].join(' '),
      },
      {
        voice: 'pulse', vol: 0.035, duty: 0.125,
        notes: [
          'r:16', 'r:16', 'r:16', 'r:16',
          'F5:2 F5:2 F5:2 F5:2 E5:2 E5:2 D5:4',
          'F5:2 F5:2 F5:2 F5:2 D5:2 D5:2 C5:4',
          'E5:2 E5:2 E5:2 E5:2 G5:2 G5:2 E5:4',
          'E5:2 E5:2 E5:2 E5:2 C#6:2 C#6:2 A5:4',
          'r:16', 'r:16', 'r:16', 'r:16', 'r:16', 'r:16', 'r:16', 'r:16',
        ].join(' '),
      },
    ],
    pad: { vol: 0.05 },
    bass: { voice: 'bass', vol: 0.17, pat: 'R.R.RRO.R.R.RRO.', max: 2 },
    arp: { voice: 'pluck', vol: 0.04, oct: 4, pat: '1.2.3.2.1.2.3.4.' },
    drums: { kick: 'x..x..x.x..x..x.', snare: '....x.......x..x', hat: 'xoxoxoxoxoxoxoxo', bell: 'x...x...x...x...' },
  },

  // Thème du niveau bonus : joyeux et sautillant, notes piquées (sol majeur, 148 pulsations par minute).
  bonus: {
    id: 'bonus', titre: 'Pluie de cadeaux', bpm: 148, loop: true,
    chords: ['G', 'C', 'G', 'D', 'G', 'Em', 'C', 'D', 'G', 'C', 'Am', 'D', 'G', 'Em', 'C', 'D'],
    melody: [
      {
        voice: 'pluck', vol: 0.11,
        notes: [
          'B4:2 D5:2 G5:2 D5:2 B4:2 D5:2 G5:4',
          'C5:2 E5:2 G5:2 E5:2 C5:2 E5:2 G5:4',
          'B4:2 D5:2 G5:2 B5:2 A5:2 G5:2 D5:4',
          'F#5:2 A5:2 D6:2 A5:2 F#5:2 A5:2 D6:4',
          'G5:2 B5:2 D6:4 B5:2 G5:2 D5:4',
          'E5:2 G5:2 B5:4 G5:2 E5:2 B4:4',
          'E5:2 G5:2 C6:4 G5:2 E5:2 C5:4',
          'A4:2 D5:2 F#5:4 A5:4 D6:4',
          'D6:2 B5:2 G5:2 B5:2 D6:4 B5:4',
          'E6:2 C6:2 G5:2 C6:2 E6:4 C6:4',
          'C6:2 A5:2 E5:2 A5:2 C6:4 E6:4',
          'D6:2 A5:2 F#5:2 A5:2 D6:4 F#6:4',
          'G5:2 B5:2 D6:2 G6:2 F#6:2 D6:2 B5:4',
          'G5:2 B5:2 E6:4 D6:2 B5:2 G5:4',
          'C6:2 G5:2 E5:2 G5:2 C6:4 E6:4',
          'D6:4 A5:4 F#5:4 A5:2 r:2',
        ].join(' '),
      },
    ],
    pad: { vol: 0.03 },
    bass: { voice: 'bass', vol: 0.15, pat: 'R.O.R.O.R.O.R.5.', max: 2 },
    arp: { voice: 'bellsoft', vol: 0.05, oct: 5, pat: '..1...3...1...3.' },
    drums: { kick: 'x.......x.......', snare: '....x.......x...', hat: '..x...x...x...x.', bell: 'x.x.x.x.x.x.x.x.' },
  },
};

// Jingles courts : un seul passage, sans boucle.
export const JINGLES = {
  victory: {
    id: 'victory', titre: 'Victoire !', bpm: 150, loop: false, steps: 40,
    melody: [
      { voice: 'pulse', vol: 0.11, duty: 0.25, notes: 'G4:2 C5:2 E5:2 G5:4 E5:2 G5:2 C6:10 r:16' },
      { voice: 'pulse', vol: 0.06, duty: 0.5, notes: 'E4:2 G4:2 C5:2 E5:4 C5:2 E5:2 G5:10 r:16' },
      { voice: 'bell', vol: 0.12, notes: 'r:24 E6:2 G6:2 C7:4 G6:2 E6:2 C7:4' },
      { voice: 'bass', vol: 0.15, notes: 'C3:8 G2:4 C3:12 C2:16' },
    ],
    drums: { once: [[0, 'kick'], [8, 'kick'], [12, 'snare'], [14, 'snare'], [16, 'kick'], [18, 'bell'], [20, 'bell']] },
  },
  defeat: {
    id: 'defeat', titre: 'Courage !', bpm: 90, loop: false, steps: 36,
    melody: [
      { voice: 'softbell', vol: 0.14, notes: 'D5:3 C5:3 Bb4:3 A4:3 G4:12 r:12' },
      { voice: 'pad', vol: 0.06, notes: 'Bb4:3 A4:3 G4:3 F4:3 D4:12 r:12' },
      { voice: 'pad', vol: 0.05, notes: 'G3:12 D3:12 G2:12' },
    ],
    drums: { once: [] },
  },
};

export function trackLengthSteps(def) {
  return def.steps || def.chords.length * BAR;
}

'use strict';
// Example characters, so a new player can see what the app does before making their own.
// SRD 5.1 classes and features only. Rolls are preset names (js/presets.js) or saved rolls
// written out in full (see normalizeRoll in store.js).

const SAMPLES = [
  {
    blurb: 'Level 3 fighter: sword, axes, Second Wind',
    name: 'Brakka, fighter', level: 3,
    abilities: { str: 16, dex: 12, con: 15, int: 10, wis: 13, cha: 8 },
    saves: ['str', 'con'], skills: { athletics: 1, intimidation: 1, perception: 1 },
    rolls: ['Longsword', 'Handaxe', 'Light crossbow', {
      name: 'Second Wind', hit: 'none', dice: [{ count: 1, die: 10, type: 'healing' }], bonus: { level: true },
      note: 'Bonus action, once per short or long rest: regain 1d10 + your fighter level in hit points.',
    }],
  },
  {
    blurb: 'Level 3 rogue: quick blades, Sneak Attack',
    name: 'Wren, rogue', level: 3,
    abilities: { str: 8, dex: 17, con: 14, int: 12, wis: 13, cha: 10 },
    saves: ['dex', 'int'],
    skills: { stealth: 2, sleightOfHand: 2, acrobatics: 1, perception: 1, deception: 1, investigation: 1 },
    rolls: ['Shortsword', 'Dagger', 'Shortbow', {
      name: 'Sneak Attack', hit: 'none', dice: [{ count: 2, die: 6, type: '' }],
      note: 'Once per turn, add this to one hit with a finesse or ranged weapon, if you have advantage or an ' +
        'ally is next to the target (and you don\'t have disadvantage). Same damage type as the weapon.',
    }],
  },
  {
    blurb: 'Level 3 cleric: healing and holy light',
    name: 'Sister Elowen, cleric', level: 3, spellAbility: 'wis',
    abilities: { str: 14, dex: 10, con: 14, int: 10, wis: 16, cha: 12 },
    saves: ['wis', 'cha'], skills: { insight: 1, medicine: 1, religion: 1 },
    rolls: ['Mace', 'Sacred Flame', 'Guiding Bolt', 'Cure Wounds', 'Healing Word', 'Spiritual Weapon'],
  },
  {
    blurb: 'Level 3 wizard: fire, frost and magic missiles',
    name: 'Fennick, wizard', level: 3, spellAbility: 'int',
    abilities: { str: 8, dex: 14, con: 13, int: 16, wis: 12, cha: 10 },
    saves: ['int', 'wis'], skills: { arcana: 1, history: 1, investigation: 1 },
    rolls: ['Fire Bolt', 'Ray of Frost', 'Magic Missile', 'Burning Hands', 'Scorching Ray', 'Quarterstaff'],
  },
];

// A fresh copy of an example, with its own ids, ready to save.
function sampleCharacter(i) {
  const { blurb, rolls, ...rest } = SAMPLES[i];
  return normalizeCharacter({
    ...structuredClone(rest),
    id: uid(),
    rolls: rolls.map(r => ({
      ...(typeof r === 'string' ? rollFromPreset(PRESETS.find(p => p.name === r)) : structuredClone(r)),
      id: uid(),
    })),
  });
}

'use strict';
// Common weapons and spells an attack can start from.
// SRD 5.1 content only (CC-BY-4.0, credited in Settings). Don't add anything from other books.
//
// Preset fields (all optional except group, name, damage):
//   ability        weapons: 'str' | 'dex' | 'finesse'; spells always use the spellcasting ability
//   spell          true for spells: proficiency to hit, no ability modifier added to the dice
//   save           ability the target saves with, instead of an attack roll; onSave: 'none' | 'half'
//   hit: 'none'    no attack roll and no save (Magic Missile, healing)
//   addMod         add the ability modifier to the dice total (weapons do by default, spells don't)
//   cantrip, versatileDie, damageBonus: see normalizeRoll in store.js
//   damage         [count, die, type]: type is a damage type or 'healing'
// The order of `group` values is the order of the groups in the picker.

const SIMPLE = 'Simple weapons';
const MARTIAL = 'Martial weapons';
const CANTRIPS = 'Cantrips';
const LEVEL1 = '1st-level spells';
const LEVEL2 = '2nd-level spells';
const LEVEL3 = '3rd-level and higher';

const PRESETS = [
  // ---------- Simple weapons ----------
  { group: SIMPLE, name: 'Club', ability: 'str', damage: [[1, 4, 'bludgeoning']], note: 'Light.' },
  { group: SIMPLE, name: 'Dagger', ability: 'finesse', damage: [[1, 4, 'piercing']],
    note: 'Finesse, light. Can be thrown (range 20/60 ft).' },
  { group: SIMPLE, name: 'Handaxe', ability: 'str', damage: [[1, 6, 'slashing']],
    note: 'Light. Can be thrown (range 20/60 ft).' },
  { group: SIMPLE, name: 'Javelin', ability: 'str', damage: [[1, 6, 'piercing']],
    note: 'Can be thrown (range 30/120 ft).' },
  { group: SIMPLE, name: 'Mace', ability: 'str', damage: [[1, 6, 'bludgeoning']], note: '' },
  { group: SIMPLE, name: 'Quarterstaff', ability: 'str', damage: [[1, 6, 'bludgeoning']], versatileDie: 8,
    note: 'Versatile: 1d8 when held in two hands (choose it when you roll damage).' },
  { group: SIMPLE, name: 'Spear', ability: 'str', damage: [[1, 6, 'piercing']], versatileDie: 8,
    note: 'Versatile (1d8 in two hands). Can be thrown (range 20/60 ft).' },
  { group: SIMPLE, name: 'Light crossbow', ability: 'dex', damage: [[1, 8, 'piercing']],
    note: 'Two-handed, loading (one shot per action), needs bolts. Range 80/320 ft.' },
  { group: SIMPLE, name: 'Shortbow', ability: 'dex', damage: [[1, 6, 'piercing']],
    note: 'Two-handed, needs arrows. Range 80/320 ft.' },
  { group: SIMPLE, name: 'Sling', ability: 'dex', damage: [[1, 4, 'bludgeoning']],
    note: 'Needs sling bullets. Range 30/120 ft.' },

  // ---------- Martial weapons ----------
  { group: MARTIAL, name: 'Battleaxe', ability: 'str', damage: [[1, 8, 'slashing']], versatileDie: 10,
    note: 'Versatile: 1d10 when held in two hands.' },
  { group: MARTIAL, name: 'Flail', ability: 'str', damage: [[1, 8, 'bludgeoning']], note: '' },
  { group: MARTIAL, name: 'Glaive', ability: 'str', damage: [[1, 10, 'slashing']],
    note: 'Heavy, two-handed, reach (10 ft).' },
  { group: MARTIAL, name: 'Greataxe', ability: 'str', damage: [[1, 12, 'slashing']], note: 'Heavy, two-handed.' },
  { group: MARTIAL, name: 'Greatsword', ability: 'str', damage: [[2, 6, 'slashing']], note: 'Heavy, two-handed.' },
  { group: MARTIAL, name: 'Halberd', ability: 'str', damage: [[1, 10, 'slashing']],
    note: 'Heavy, two-handed, reach (10 ft).' },
  { group: MARTIAL, name: 'Longsword', ability: 'str', damage: [[1, 8, 'slashing']], versatileDie: 10,
    note: 'Versatile: 1d10 when held in two hands (choose it when you roll damage).' },
  { group: MARTIAL, name: 'Maul', ability: 'str', damage: [[2, 6, 'bludgeoning']], note: 'Heavy, two-handed.' },
  { group: MARTIAL, name: 'Morningstar', ability: 'str', damage: [[1, 8, 'piercing']], note: '' },
  { group: MARTIAL, name: 'Rapier', ability: 'finesse', damage: [[1, 8, 'piercing']], note: 'Finesse.' },
  { group: MARTIAL, name: 'Scimitar', ability: 'finesse', damage: [[1, 6, 'slashing']], note: 'Finesse, light.' },
  { group: MARTIAL, name: 'Shortsword', ability: 'finesse', damage: [[1, 6, 'piercing']], note: 'Finesse, light.' },
  { group: MARTIAL, name: 'Warhammer', ability: 'str', damage: [[1, 8, 'bludgeoning']], versatileDie: 10,
    note: 'Versatile: 1d10 when held in two hands.' },
  { group: MARTIAL, name: 'Whip', ability: 'finesse', damage: [[1, 4, 'slashing']], note: 'Finesse, reach (10 ft).' },
  { group: MARTIAL, name: 'Hand crossbow', ability: 'dex', damage: [[1, 6, 'piercing']],
    note: 'Light, loading, needs bolts. Range 30/120 ft.' },
  { group: MARTIAL, name: 'Heavy crossbow', ability: 'dex', damage: [[1, 10, 'piercing']],
    note: 'Heavy, two-handed, loading, needs bolts. Range 100/400 ft.' },
  { group: MARTIAL, name: 'Longbow', ability: 'dex', damage: [[1, 8, 'piercing']],
    note: 'Heavy, two-handed, needs arrows. Range 150/600 ft.' },

  // ---------- Cantrips ----------
  { group: CANTRIPS, name: 'Acid Splash', spell: true, cantrip: true, save: 'dex', onSave: 'none',
    damage: [[1, 6, 'acid']], note: '60 ft. One creature, or two within 5 ft of each other.' },
  { group: CANTRIPS, name: 'Chill Touch', spell: true, cantrip: true, damage: [[1, 8, 'necrotic']],
    note: 'Ranged spell attack, 120 ft. On a hit, the target can\'t regain hit points until the start of your ' +
      'next turn (undead also have disadvantage on attacks against you).' },
  { group: CANTRIPS, name: 'Eldritch Blast', spell: true, damage: [[1, 10, 'force']],
    note: 'Ranged spell attack, 120 ft. More beams as you level: 2 at level 5, 3 at 11, 4 at 17. ' +
      'Each beam is its own attack: roll this once per beam.' },
  { group: CANTRIPS, name: 'Fire Bolt', spell: true, cantrip: true, damage: [[1, 10, 'fire']],
    note: 'Ranged spell attack, 120 ft.' },
  { group: CANTRIPS, name: 'Poison Spray', spell: true, cantrip: true, save: 'con', onSave: 'none',
    damage: [[1, 12, 'poison']], note: '10 ft.' },
  { group: CANTRIPS, name: 'Produce Flame', spell: true, cantrip: true, damage: [[1, 8, 'fire']],
    note: 'Ranged spell attack: throw the flame up to 30 ft.' },
  { group: CANTRIPS, name: 'Ray of Frost', spell: true, cantrip: true, damage: [[1, 8, 'cold']],
    note: 'Ranged spell attack, 60 ft. On a hit, the target\'s speed drops by 10 ft until the start of your next turn.' },
  { group: CANTRIPS, name: 'Sacred Flame', spell: true, cantrip: true, save: 'dex', onSave: 'none',
    damage: [[1, 8, 'radiant']], note: '60 ft. The target gets no benefit from cover for this save.' },
  { group: CANTRIPS, name: 'Shocking Grasp', spell: true, cantrip: true, damage: [[1, 8, 'lightning']],
    note: 'Melee spell attack. Advantage if the target wears metal armour. On a hit, it can\'t take reactions ' +
      'until its next turn.' },
  { group: CANTRIPS, name: 'Vicious Mockery', spell: true, cantrip: true, save: 'wis', onSave: 'none',
    damage: [[1, 4, 'psychic']], note: '60 ft. On a failed save, it has disadvantage on its next attack roll.' },

  // ---------- 1st level ----------
  { group: LEVEL1, name: 'Burning Hands', spell: true, save: 'dex', onSave: 'half', damage: [[3, 6, 'fire']],
    note: '15-foot cone. Higher slot: +1d6 for each slot level above 1st.' },
  { group: LEVEL1, name: 'Cure Wounds', spell: true, hit: 'none', addMod: true, damage: [[1, 8, 'healing']],
    note: 'Touch. No effect on undead or constructs. Higher slot: +1d8 for each slot level above 1st.' },
  { group: LEVEL1, name: 'Guiding Bolt', spell: true, damage: [[4, 6, 'radiant']],
    note: 'Ranged spell attack, 120 ft. On a hit, the next attack against the target before the end of ' +
      'your next turn has advantage. Higher slot: +1d6 for each slot level above 1st.' },
  { group: LEVEL1, name: 'Healing Word', spell: true, hit: 'none', addMod: true, damage: [[1, 4, 'healing']],
    note: 'Bonus action, 60 ft. No effect on undead or constructs. Higher slot: +1d4 for each slot level above 1st.' },
  { group: LEVEL1, name: 'Hellish Rebuke', spell: true, save: 'dex', onSave: 'half', damage: [[2, 10, 'fire']],
    note: 'Reaction when a creature within 60 ft damages you. Higher slot: +1d10 for each slot level above 1st.' },
  { group: LEVEL1, name: 'Inflict Wounds', spell: true, damage: [[3, 10, 'necrotic']],
    note: 'Melee spell attack. Higher slot: +1d10 for each slot level above 1st.' },
  { group: LEVEL1, name: 'Magic Missile', spell: true, hit: 'none', damage: [[3, 4, 'force']],
    damageBonus: 3,
    note: '120 ft. Each dart hits automatically for 1d4 + 1. All darts on one target: roll 3d4 + 3 here. ' +
      'Split between targets: roll 1d4 + 1 for each dart. Higher slot: one more dart for each slot level above 1st.' },
  { group: LEVEL1, name: 'Thunderwave', spell: true, save: 'con', onSave: 'half', damage: [[2, 8, 'thunder']],
    note: '15-foot cube from you. On a failed save, the creature is also pushed 10 ft away. ' +
      'Higher slot: +1d8 for each slot level above 1st.' },

  // ---------- 2nd level ----------
  { group: LEVEL2, name: 'Acid Arrow', spell: true, damage: [[4, 4, 'acid']],
    note: 'Ranged spell attack, 90 ft. On a hit, 2d4 more acid damage at the end of its next turn. ' +
      'On a miss, half the first damage and nothing later. Higher slot: +1d4 to both for each slot level above 2nd.' },
  { group: LEVEL2, name: 'Moonbeam', spell: true, save: 'con', onSave: 'half', damage: [[2, 10, 'radiant']],
    note: 'Concentration. 5-foot-radius beam: a creature saves when it first enters it on a turn or starts its ' +
      'turn there. Higher slot: +1d10 for each slot level above 2nd.' },
  { group: LEVEL2, name: 'Scorching Ray', spell: true, damage: [[2, 6, 'fire']],
    note: 'Three rays, 120 ft. Each ray is its own ranged spell attack: roll this once per ray. ' +
      'Higher slot: one more ray for each slot level above 2nd.' },
  { group: LEVEL2, name: 'Shatter', spell: true, save: 'con', onSave: 'half', damage: [[3, 8, 'thunder']],
    note: '60 ft, 10-foot-radius sphere. Higher slot: +1d8 for each slot level above 2nd.' },
  { group: LEVEL2, name: 'Spiritual Weapon', spell: true, addMod: true, damage: [[1, 8, 'force']],
    note: 'Bonus action, melee spell attack. Lasts 1 minute: on later turns, move it 20 ft and attack again as a ' +
      'bonus action. Higher slot: +1d8 for every two slot levels above 2nd.' },

  // ---------- 3rd level and higher ----------
  { group: LEVEL3, name: 'Fireball', spell: true, save: 'dex', onSave: 'half', damage: [[8, 6, 'fire']],
    note: '3rd level. 150 ft, 20-foot-radius sphere. Roll damage once for everyone caught in it. ' +
      'Higher slot: +1d6 for each slot level above 3rd.' },
  { group: LEVEL3, name: 'Lightning Bolt', spell: true, save: 'dex', onSave: 'half', damage: [[8, 6, 'lightning']],
    note: '3rd level. 100-foot line, 5 ft wide. Higher slot: +1d6 for each slot level above 3rd.' },
  { group: LEVEL3, name: 'Mass Healing Word', spell: true, hit: 'none', addMod: true, damage: [[1, 4, 'healing']],
    note: '3rd level. Bonus action, up to six creatures within 60 ft. Higher slot: +1d4 for each slot level above 3rd.' },
  { group: LEVEL3, name: 'Spirit Guardians', spell: true, save: 'wis', onSave: 'half', damage: [[3, 8, 'radiant']],
    note: '3rd level. Concentration, 15 ft around you. Necrotic instead of radiant if you are evil. ' +
      'A creature saves when it first enters on a turn or starts its turn there. ' +
      'Higher slot: +1d8 for each slot level above 3rd.' },
  { group: LEVEL3, name: 'Ice Storm', spell: true, save: 'dex', onSave: 'half',
    damage: [[2, 8, 'bludgeoning'], [4, 6, 'cold']],
    note: '4th level. 300 ft, 20-foot-radius cylinder. Higher slot: +1d8 bludgeoning for each slot level above 4th.' },
  { group: LEVEL3, name: 'Cone of Cold', spell: true, save: 'con', onSave: 'half', damage: [[8, 8, 'cold']],
    note: '5th level. 60-foot cone. Higher slot: +1d8 for each slot level above 5th.' },
];

// Picker groups, in the order they first appear above.
const PRESET_GROUPS = [...new Set(PRESETS.map(p => p.group))];

// How many times a cantrip's dice are multiplied at this character level.
const cantripDice = level => 1 + (level >= 5) + (level >= 11) + (level >= 17);

// Build a saved roll (before normalizeRoll) from a preset.
function rollFromPreset(p) {
  const ab = p.spell ? 'spell' : p.ability;
  return {
    name: p.name,
    hit: p.save ? 'save' : p.hit || 'attack',
    toHit: { ab: [ab], prof: true },
    save: { ability: p.save || 'dex', dc: ab, onSave: p.onSave || 'none' },
    dice: p.damage.map(([count, die, type]) => ({ count, die, type })),
    bonus: { ab: (p.addMod ?? !p.spell) ? [ab] : [], flat: p.damageBonus || 0 },
    cantrip: !!p.cantrip,
    versatileDie: p.versatileDie || 0,
    note: p.note,
  };
}

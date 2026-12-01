'use strict';
// Common weapons and spells an attack can start from.
// Stats from the SRD 5.1 (CC-BY-4.0), see the credit in Settings.
//
// Preset fields (all optional except group, name, damage):
//   ability        weapons: 'str' | 'dex' | 'finesse'; spells always use the spellcasting ability
//   spell          true for spells
//   cantrip        dice grow at levels 5, 11 and 17 (worked out when rolling, so it never goes stale)
//   save           ability the target saves with, instead of an attack roll
//   onSave         'none' or 'half': damage when the target succeeds on the save
//   autoHit        no attack roll and no save (Magic Missile)
//   versatileDie   damage die when held in two hands
//   damageBonus, damageBonusLabel

const PRESETS = [
  { group: 'Weapons', name: 'Dagger', ability: 'finesse', damage: [[1, 4, 'piercing']],
    note: 'Finesse, light. Can be thrown (range 20/60 ft).' },
  { group: 'Weapons', name: 'Shortsword', ability: 'finesse', damage: [[1, 6, 'piercing']],
    note: 'Finesse, light.' },
  { group: 'Weapons', name: 'Longsword', ability: 'str', damage: [[1, 8, 'slashing']], versatileDie: 10,
    note: 'Versatile: 1d10 when held in two hands (choose it when you roll damage).' },
  { group: 'Weapons', name: 'Rapier', ability: 'finesse', damage: [[1, 8, 'piercing']],
    note: 'Finesse.' },
  { group: 'Weapons', name: 'Greataxe', ability: 'str', damage: [[1, 12, 'slashing']],
    note: 'Heavy, two-handed.' },
  { group: 'Weapons', name: 'Shortbow', ability: 'dex', damage: [[1, 6, 'piercing']],
    note: 'Two-handed, needs arrows (ammunition). Range 80/320 ft.' },
  { group: 'Weapons', name: 'Longbow', ability: 'dex', damage: [[1, 8, 'piercing']],
    note: 'Heavy, two-handed, needs arrows (ammunition). Range 150/600 ft.' },

  { group: 'Spells', name: 'Fire Bolt', spell: true, cantrip: true, damage: [[1, 10, 'fire']],
    note: 'Cantrip. Ranged spell attack, 120 ft.' },
  { group: 'Spells', name: 'Ray of Frost', spell: true, cantrip: true, damage: [[1, 8, 'cold']],
    note: 'Cantrip. Ranged spell attack, 60 ft. On a hit, the target\'s speed drops by 10 ft until the start of your next turn.' },
  { group: 'Spells', name: 'Sacred Flame', spell: true, cantrip: true, save: 'dex', onSave: 'none',
    damage: [[1, 8, 'radiant']],
    note: 'Cantrip, 60 ft. The target gets no benefit from cover for this save.' },
  { group: 'Spells', name: 'Guiding Bolt', spell: true, damage: [[4, 6, 'radiant']],
    note: '1st-level spell. Ranged spell attack, 120 ft. On a hit, the next attack against the target before the end of ' +
      'your next turn has advantage. Higher slot: +1d6 for each slot level above 1st.' },
  { group: 'Spells', name: 'Magic Missile', spell: true, autoHit: true, damage: [[3, 4, 'force']],
    damageBonus: 3, damageBonusLabel: '+1 for each of the 3 darts',
    note: '1st-level spell, 120 ft. Each dart hits automatically for 1d4 + 1. All darts on one target: roll 3d4 + 3 ' +
      'here. Split between targets: roll 1d4 + 1 for each dart. Higher slot: one more dart for each slot level above 1st.' },
  { group: 'Spells', name: 'Fireball', spell: true, save: 'dex', onSave: 'half', damage: [[8, 6, 'fire']],
    note: '3rd-level spell, 150 ft, 20-foot-radius sphere. Roll damage once for everyone caught in it. ' +
      'Higher slot: +1d6 for each slot level above 3rd.' },
];

// How many times a cantrip's dice are multiplied at this character level.
const cantripDice = level => 1 + (level >= 5) + (level >= 11) + (level >= 17);

// Build an attack (before normalizeAttack) from a preset.
function attackFromPreset(p) {
  return {
    name: p.name,
    hasAttackRoll: !p.save && !p.autoHit,
    save: p.save || '',
    onSave: p.onSave || 'none',
    ability: p.spell ? 'spell' : p.ability,
    proficient: true,
    toHitBonus: 0,
    addAbilityMod: !p.spell,
    damageBonus: p.damageBonus || 0,
    damageBonusLabel: p.damageBonusLabel || '',
    cantrip: !!p.cantrip,
    versatileDie: p.versatileDie || 0,
    note: p.note,
    damage: p.damage.map(([count, die, type]) => ({ count, die, type })),
  };
}

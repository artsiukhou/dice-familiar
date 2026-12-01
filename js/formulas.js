'use strict';
// Roll formulas: build a roll "spec" that says what to roll and why.

// A roll "spec" describes what to roll and why, so we can explain it.
// d20 spec:    { kind: 'd20', title, mods: [{label, value}], hint?, attackId?, death? }
// damage spec: { kind: 'damage', title, dice: [{count, die, type}], mods, crit,
//                canCrit?, attackId?, twoHanded?, versatileDie?, hint?, note?, tellDM?, onSave? }
// Both may have badge: a short word for the kind of roll (Check, Save, Attack, Damage).
// Each mod: { label (full, for the steps), short (a word or two, for the sum under the result), value }

const abilityTerm = (c, key, note = '') =>
  ({ label: `${AB[key].abbr} modifier${note}`, short: AB[key].abbr, value: mod(c.abilities[key]) });
const profTerm = c => ({ label: 'Proficiency bonus', short: 'prof', value: profBonus(c.level) });
// Jack of All Trades: half proficiency (rounded down) on ability checks you are not proficient in.
const jackTerm = c => ({ label: 'Jack of All Trades (half proficiency)', short: 'jack', value: Math.floor(profBonus(c.level) / 2) });

function initiativeSpec(c) {
  const mods = [abilityTerm(c, 'dex')];
  if (c.jackOfAllTrades) mods.push(jackTerm(c));
  if (c.initiativeBonus) mods.push({ label: 'Extra initiative bonus (e.g. Alert feat)', short: 'bonus', value: c.initiativeBonus });
  return {
    kind: 'd20', title: 'Initiative', badge: 'Check', mods,
    hint: 'Initiative is a Dexterity check. Tell the DM your total. Higher goes first.',
  };
}

function checkSpec(c, key) {
  const mods = [abilityTerm(c, key)];
  if (c.jackOfAllTrades) mods.push(jackTerm(c));
  return {
    kind: 'd20', title: `${AB[key].name} check`, badge: 'Check', mods,
    hint: 'A plain ability check. If the DM names a skill, use the skill instead.',
  };
}

function saveSpec(c, key) {
  const proficient = c.saves.includes(key);
  const mods = [abilityTerm(c, key)];
  if (proficient) mods.push(profTerm(c));
  return {
    kind: 'd20', title: `${AB[key].name} saving throw`, badge: 'Save', mods,
    hint: proficient
      ? 'You are proficient in this saving throw, so you add your proficiency bonus.'
      : 'You are not proficient in this saving throw, so no proficiency bonus.',
  };
}

function skillSpec(c, skill) {
  const level = c.skills[skill.key] || 0;
  const mods = [abilityTerm(c, skill.ability)];
  if (level === 1) mods.push(profTerm(c));
  if (level === 2) mods.push({ label: 'Expertise (2 × proficiency)', short: 'expertise', value: 2 * profBonus(c.level) });
  if (!level && c.jackOfAllTrades) mods.push(jackTerm(c));
  return {
    kind: 'd20', title: `${skill.name} check`, badge: 'Check', mods,
    hint: `${skill.name} is based on ${AB[skill.ability].name}.` +
      (level ? '' : c.jackOfAllTrades
        ? ' You are not proficient, so you add half your proficiency bonus (Jack of All Trades).'
        : ' You are not proficient, so no proficiency bonus.'),
  };
}

function spellAttackSpec(c) {
  const key = c.spellAbility || 'int';
  return {
    kind: 'd20', title: 'Spell attack', badge: 'Attack', mods: [abilityTerm(c, key), profTerm(c)],
    hint: 'Use this when a spell says "make a ranged/melee spell attack".',
  };
}

function deathSaveSpec() {
  return {
    kind: 'd20', title: 'Death saving throw', badge: 'Save', mods: [], death: true,
    hint: '10 or higher is a success, 9 or lower is a failure. ' +
      'A natural 1 counts as two failures. A natural 20 brings you back with 1 hit point. ' +
      'Three successes: you are stable. Three failures: you die. ' +
      'If something gives you a bonus to saving throws (like Bless), add it.',
  };
}

function attackAbility(c, a) {
  if (a.ability === 'finesse') return mod(c.abilities.dex) >= mod(c.abilities.str) ? 'dex' : 'str';
  if (a.ability === 'spell') return c.spellAbility || 'int';
  return AB[a.ability] ? a.ability : 'str';
}

function abilityNote(c, a) {
  if (a.ability === 'finesse') return ', finesse uses the higher of STR/DEX';
  if (a.ability === 'spell') return c.spellAbility ? ', your spellcasting ability' : ', set a spellcasting ability in Edit';
  return '';
}

// A spell attack when the character has no spellcasting ability set: the numbers would be guesses.
const missingSpellAbility = (c, a) => a.ability === 'spell' && !c.spellAbility;

// Save DC for an attack that makes the target save: 8 + proficiency + the attack's ability.
// For spells this is the spell save DC.
const attackSaveDC = (c, a) => 8 + profBonus(c.level) + mod(c.abilities[attackAbility(c, a)]);

function attackMods(c, a) {
  const mods = [abilityTerm(c, attackAbility(c, a), abilityNote(c, a))];
  if (a.proficient || a.ability === 'spell') mods.push(profTerm(c)); // spell attacks always add it
  if (a.toHitBonus) mods.push({ label: 'Weapon / magic bonus', short: 'magic', value: a.toHitBonus });
  return mods;
}

function damageMods(c, a) {
  const mods = [];
  if (a.addAbilityMod) mods.push(abilityTerm(c, attackAbility(c, a), abilityNote(c, a)));
  if (a.damageBonus) {
    mods.push({ label: a.damageBonusLabel || 'Weapon / magic bonus', short: a.damageBonusLabel ? 'bonus' : 'magic', value: a.damageBonus });
  }
  return mods;
}

// The dice actually rolled: cantrips grow with level, versatile weapons can use a bigger die.
function attackDice(c, a, twoHanded = false) {
  const times = a.cantrip ? cantripDice(c.level) : 1;
  return a.damage.map((p, i) => ({
    count: p.count * times,
    die: twoHanded && i === 0 && a.versatileDie ? a.versatileDie : p.die,
    type: p.type,
  }));
}

// For an attack that makes the target save: what to say to the DM before rolling damage.
function attackTellDM(c, a) {
  if (a.hasAttackRoll || !a.save) return '';
  const dc = missingSpellAbility(c, a) ? 'DC ? (set your spellcasting ability in Edit)' : `DC ${attackSaveDC(c, a)}`;
  return `${dc} ${AB[a.save].name} saving throw`;
}

// The rule for how it hits, in one sentence.
function attackHowItHits(c, a) {
  if (a.hasAttackRoll) return '';
  if (a.save) {
    return 'No attack roll: the targets make a saving throw. ' +
      (a.onSave === 'half' ? 'Targets that succeed take half damage (round down).' : 'Targets that succeed take no damage.');
  }
  return 'No attack roll and no saving throw: it just deals damage.';
}

function attackSpec(c, a) {
  return {
    kind: 'd20', title: `${a.name || 'Attack'}: to hit`, badge: 'Attack', mods: attackMods(c, a), attackId: a.id,
    hasDamage: a.damage.length > 0, note: a.note,
    hint: 'If your total is equal to or higher than the target\'s Armor Class (AC), you hit.',
  };
}

function damageSpec(c, a, { crit = false, twoHanded = false } = {}) {
  return {
    kind: 'damage', title: `${a.name || 'Attack'}: damage`, badge: 'Damage',
    tellDM: attackTellDM(c, a), onSave: a.save ? a.onSave : '',
    canCrit: a.hasAttackRoll, crit: a.hasAttackRoll && crit,
    attackId: a.id, versatileDie: a.versatileDie, twoHanded: !!(twoHanded && a.versatileDie),
    dice: attackDice(c, a, twoHanded), mods: damageMods(c, a),
    hint: attackHowItHits(c, a), note: a.note,
  };
}

function damageSummary(c, a) {
  if (!a.damage.length) return 'no damage dice';
  const flat = sum(damageMods(c, a).map(m => m.value));
  return attackDice(c, a).map((p, i) =>
    `${p.count}d${p.die}${i === 0 && flat ? ' ' + spaced(flat) : ''}${p.type ? ' ' + p.type : ''}`
  ).join(' + ');
}

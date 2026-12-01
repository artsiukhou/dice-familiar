'use strict';
// Roll formulas: build a roll "spec" that says what to roll and why.

// A roll "spec" describes what to roll and why, so we can explain it.
// d20 spec:    { kind: 'd20', title, mods: [{label, value}], hint?, death? }
// damage spec: { kind: 'damage', title, dice: [{count, die, type}], mods, crit,
//                canCrit?, rollId?, twoHanded?, versatileDie?, hint?, note?, tellDM?, onSave?, resultLabel? }
// d20 specs for a saved roll's attack also have rollId and hasDamage.
// Both may have badge: a short word for the kind of roll (Check, Save, Attack, Damage, Healing).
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

// ---------- Saved rolls (weapons, spells, heals, anything the player builds) ----------

// Which ability a bonus entry means for this character ('spell' and 'finesse' depend on it).
function resolveAbility(c, k) {
  if (k === 'finesse') return mod(c.abilities.dex) >= mod(c.abilities.str) ? 'dex' : 'str';
  if (k === 'spell') return c.spellAbility || 'int';
  return k;
}

function abilityNote(c, k) {
  if (k === 'finesse') return ', finesse uses the higher of STR/DEX';
  if (k === 'spell') return c.spellAbility ? ', your spellcasting ability' : ', set a spellcasting ability in Edit';
  return '';
}

// The modifiers a bonus adds, each labelled so the popup can say what it is.
function bonusMods(c, b) {
  const mods = b.ab.map(k => abilityTerm(c, resolveAbility(c, k), abilityNote(c, k)));
  if (b.prof) mods.push(profTerm(c));
  if (b.level) mods.push({ label: 'Character level', short: 'level', value: c.level });
  if (b.flat) mods.push({ label: 'Extra bonus (e.g. a magic weapon)', short: 'bonus', value: b.flat });
  return mods;
}

// The parts of a roll that are actually used (an unused to-hit bonus doesn't count).
function usedBonuses(r) {
  return [r.bonus, ...(r.hit === 'attack' ? [r.toHit] : [])];
}

// It uses the spellcasting ability, but the character has none: the numbers would be guesses.
const missingSpellAbility = (c, r) => !c.spellAbility &&
  (usedBonuses(r).some(b => b.ab.includes('spell')) || (r.hit === 'save' && r.save.dc === 'spell'));

// Save DC: 8 + proficiency + the chosen ability (for spells, the spell save DC).
const rollSaveDC = (c, r) => 8 + profBonus(c.level) + mod(c.abilities[resolveAbility(c, r.save.dc)]);

// The dice actually rolled: cantrips grow with level, versatile weapons can use a bigger die.
function rollDice(c, r, twoHanded = false) {
  const times = r.cantrip ? cantripDice(c.level) : 1;
  return r.dice.map((p, i) => ({
    count: p.count * times,
    die: twoHanded && i === 0 && r.versatileDie ? r.versatileDie : p.die,
    type: p.type,
  }));
}

// What the dice total is: hit points healed, damage, or just a number.
// [what it is, badge, word under the total]
function effectWords(r) {
  const types = r.dice.map(p => p.type).filter(Boolean);
  if (types.length && types.every(t => t === HEALING)) return ['healing', 'Healing', 'hit points'];
  if (types.length || r.hit !== 'none') return ['damage', 'Damage', 'damage'];
  return ['roll', 'Roll', 'total'];
}

// For a roll that makes the target save: what to say to the DM before rolling.
function rollTellDM(c, r) {
  if (r.hit !== 'save') return '';
  const dc = missingSpellAbility(c, r) ? 'DC ? (set your spellcasting ability in Edit)' : `DC ${rollSaveDC(c, r)}`;
  return `${dc} ${AB[r.save.ability].name} saving throw`;
}

// The rule for how it works, in one sentence.
function rollHowItWorks(r) {
  if (r.hit === 'attack') return '';
  if (r.hit === 'save') {
    return 'No attack roll: the targets make a saving throw. ' +
      (r.save.onSave === 'half' ? 'Targets that succeed take half damage (round down).' : 'Targets that succeed take no damage.');
  }
  const [what] = effectWords(r);
  if (what === 'healing') return 'The creature regains this many hit points.';
  if (what === 'damage') return 'No attack roll and no saving throw: it just deals damage.';
  return '';
}

function toHitSpec(c, r) {
  return {
    kind: 'd20', title: `${r.name || 'Attack'}: to hit`, badge: 'Attack', mods: bonusMods(c, r.toHit), rollId: r.id,
    hasDamage: r.dice.length > 0, note: r.note,
    hint: 'If your total is equal to or higher than the target\'s Armor Class (AC), you hit.',
  };
}

function effectSpec(c, r, { crit = false, twoHanded = false } = {}) {
  const [what, badge, resultLabel] = effectWords(r);
  const canCrit = r.hit === 'attack';
  return {
    kind: 'damage', title: `${r.name || 'Roll'}: ${what}`, badge, resultLabel,
    tellDM: rollTellDM(c, r), onSave: r.hit === 'save' ? r.save.onSave : '',
    canCrit, crit: canCrit && crit,
    rollId: r.id, versatileDie: r.versatileDie, twoHanded: !!(twoHanded && r.versatileDie),
    dice: rollDice(c, r, twoHanded), mods: bonusMods(c, r.bonus),
    hint: rollHowItWorks(r), note: r.note,
  };
}

// The spec a tap on a saved roll opens: the attack roll first, if it has one.
const savedRollSpec = (c, r) => (r.hit === 'attack' ? toHitSpec(c, r) : effectSpec(c, r));

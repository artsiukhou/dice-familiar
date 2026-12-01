'use strict';
// Rolling dice for a spec and adding up the result.

// Damage dice remember which damage row they belong to (part) and whether they are
// the extra dice of a critical hit (crit), so a crit can be added or taken back later.
// New dice are marked fresh: the popup shows them rolling for a moment (see sheet.js).
function rollPart(p, part, count, crit) {
  return Array.from({ length: count }, () => ({ die: p.die, type: p.type, part, crit, value: rollDie(p.die), fresh: true }));
}
const newD20 = () => ({ die: 20, value: rollDie(20), fresh: true });

const byPart = dice => dice.sort((a, b) => a.part - b.part); // stable: keeps the order within a row

function rollSpec(spec) {
  if (spec.kind === 'd20') {
    const n = (spec.mode || 'normal') === 'normal' ? 1 : 2;
    return { dice: Array.from({ length: n }, newD20) };
  }
  const dice = [];
  spec.dice.forEach((p, i) => {
    dice.push(...rollPart(p, i, p.count, false));
    if (spec.crit) dice.push(...rollPart(p, i, p.count, true));
  });
  return { dice };
}

// Advantage / disadvantage after the roll: only the missing second d20 is rolled.
// Switching between advantage and disadvantage keeps both dice; back to normal keeps the first.
function setD20Mode(spec, roll, mode) {
  spec.mode = mode;
  const want = mode === 'normal' ? 1 : 2;
  while (roll.dice.length < want) roll.dice.push(newD20());
  roll.dice.length = want;
}

// Critical hit after the roll: roll just the extra dice (or take them away again).
function setCrit(spec, roll, crit) {
  if (!!spec.crit === crit) return;
  spec.crit = crit;
  if (crit) spec.dice.forEach((p, i) => roll.dice.push(...rollPart(p, i, p.count, true)));
  else roll.dice = roll.dice.filter(d => !d.crit);
  byPart(roll.dice);
}

// Replace one damage row's dice (e.g. a versatile weapon switching to its two-handed die).
function rerollPart(spec, roll, part) {
  const p = spec.dice[part];
  roll.dice = roll.dice.filter(d => d.part !== part);
  roll.dice.push(...rollPart(p, part, p.count, false));
  if (spec.crit) roll.dice.push(...rollPart(p, part, p.count, true));
  byPart(roll.dice);
}

function scoreRoll(spec, roll) {
  const modTotal = sum(spec.mods.map(m => m.value));
  if (spec.kind === 'd20') {
    const values = roll.dice.map(d => d.value);
    let kept = 0;
    if (spec.mode === 'advantage') kept = values.indexOf(Math.max(...values));
    if (spec.mode === 'disadvantage') kept = values.indexOf(Math.min(...values));
    const natural = values[kept];
    return { kept, natural, total: natural + modTotal };
  }

  // Damage: total can't go below 0.
  const total = Math.max(0, sum(roll.dice.map(d => d.value)) + modTotal);

  // Split it by damage type ('' = no type). Modifiers belong to the first damage row
  // (the weapon's own damage). If that makes a type negative, the rest comes off the
  // other types, so the parts always add up to the total.
  const byType = {};
  for (const p of spec.dice) byType[p.type || ''] = 0;
  for (const d of roll.dice) byType[d.type || ''] = (byType[d.type || ''] || 0) + d.value;
  const firstType = spec.dice[0]?.type || '';
  byType[firstType] = (byType[firstType] || 0) + modTotal;
  let debt = 0;
  for (const t in byType) if (byType[t] < 0) { debt -= byType[t]; byType[t] = 0; }
  for (const t in byType) {
    const take = Math.min(debt, byType[t]);
    byType[t] -= take;
    debt -= take;
  }
  return { byType, total };
}

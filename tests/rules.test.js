'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app');

const app = loadApp();
const total = spec => app.get(`(${spec}).mods.reduce((s, m) => s + m.value, 0)`);
// A character to roll with. Level and other fields can be overridden.
const char = (extra = '') => `normalizeCharacter({ level: 5, abilities: { str: 16, dex: 14, int: 18, wis: 12 },
  saves: ['str'], skills: { stealth: 1, arcana: 2 }, spellAbility: 'int' ${extra} })`;

test('proficiency bonus by level', () => {
  const expected = { 1: 2, 4: 2, 5: 3, 8: 3, 9: 4, 12: 4, 13: 5, 16: 5, 17: 6, 20: 6 };
  for (const [level, pb] of Object.entries(expected)) assert.equal(app.run(`profBonus(${level})`), pb, `level ${level}`);
});

test('saves, skills and expertise', () => {
  assert.equal(total(`saveSpec(${char()}, 'str')`), 3 + 3);
  assert.equal(total(`saveSpec(${char()}, 'dex')`), 2);
  assert.equal(total(`skillSpec(${char()}, SKILLS.find(s => s.key === 'stealth'))`), 2 + 3);
  assert.equal(total(`skillSpec(${char()}, SKILLS.find(s => s.key === 'arcana'))`), 4 + 6);
  assert.equal(total(`skillSpec(${char()}, SKILLS.find(s => s.key === 'history'))`), 4);
});

test('Jack of All Trades: half proficiency on checks without proficiency only', () => {
  const bard = char(', jackOfAllTrades: true');
  assert.equal(total(`skillSpec(${bard}, SKILLS.find(s => s.key === 'history'))`), 4 + 1);
  assert.equal(total(`skillSpec(${bard}, SKILLS.find(s => s.key === 'stealth'))`), 2 + 3, 'not added on top of proficiency');
  assert.equal(total(`checkSpec(${bard}, 'str')`), 3 + 1);
  assert.equal(total(`initiativeSpec(${bard})`), 2 + 1);
  assert.equal(total(`saveSpec(${bard}, 'dex')`), 2, 'saving throws are not ability checks');
});

test('extra initiative bonus', () => {
  assert.equal(total(`initiativeSpec(${char(', initiativeBonus: 5')})`), 2 + 5);
});

test('cantrip dice grow with level when rolled, not when saved', () => {
  for (const [level, dice] of [[1, 1], [4, 1], [5, 2], [10, 2], [11, 3], [16, 3], [17, 4], [20, 4]]) {
    const spec = app.get(`damageSpec(normalizeCharacter({ level: ${level}, spellAbility: 'int' }),
      normalizeAttack(attackFromPreset(PRESETS.find(p => p.name === 'Fire Bolt'))))`);
    assert.deepEqual(spec.dice, [{ count: dice, die: 10, type: 'fire' }], `level ${level}`);
  }
});

test('versatile weapon uses the bigger die only in two hands', () => {
  const longsword = `normalizeAttack(attackFromPreset(PRESETS.find(p => p.name === 'Longsword')))`;
  assert.equal(app.get(`damageSpec(${char()}, ${longsword}).dice[0].die`), 8);
  assert.equal(app.get(`damageSpec(${char()}, ${longsword}, { twoHanded: true }).dice[0].die`), 10);
  const dagger = `normalizeAttack(attackFromPreset(PRESETS.find(p => p.name === 'Dagger')))`;
  assert.equal(app.get(`damageSpec(${char()}, ${dagger}, { twoHanded: true }).dice[0].die`), 4);
});

test('only attacks with an attack roll can crit', () => {
  for (const name of ['Fireball', 'Sacred Flame', 'Magic Missile']) {
    const spec = app.get(`damageSpec(${char()}, normalizeAttack(attackFromPreset(PRESETS.find(p => p.name === '${name}'))), { crit: true })`);
    assert.equal(spec.canCrit, false, name);
    assert.equal(spec.crit, false, name);
  }
  const bolt = app.get(`damageSpec(${char()}, normalizeAttack(attackFromPreset(PRESETS[7])), { crit: true })`);
  assert.equal(bolt.canCrit, true);
  assert.equal(bolt.crit, true);
});

test('save spells tell the player the DC and what a success does', () => {
  // Spell save DC: 8 + 3 (proficiency at level 5) + 4 (INT 18) = 15
  const fireball = app.get(`damageSpec(${char()}, normalizeAttack(attackFromPreset(PRESETS.find(p => p.name === 'Fireball'))))`);
  assert.equal(fireball.tellDM, 'DC 15 Dexterity saving throw');
  assert.equal(fireball.onSave, 'half');
  assert.match(fireball.hint, /half damage/);
  const flame = app.get(`damageSpec(${char()}, normalizeAttack(attackFromPreset(PRESETS.find(p => p.name === 'Sacred Flame'))))`);
  assert.match(flame.hint, /no damage/);
  const missile = app.get(`damageSpec(${char()}, normalizeAttack(attackFromPreset(PRESETS.find(p => p.name === 'Magic Missile'))))`);
  assert.match(missile.hint, /no saving throw/);
  assert.equal(missile.mods[0].label, '+1 for each of the 3 darts');
});

test('a spell without a spellcasting ability is flagged, not silently guessed', () => {
  const noCaster = `normalizeCharacter({ level: 1 })`;
  const bolt = `normalizeAttack(attackFromPreset(PRESETS[7]))`;
  assert.equal(app.run(`missingSpellAbility(${noCaster}, ${bolt})`), true);
  assert.equal(app.run(`missingSpellAbility(${char()}, ${bolt})`), false);
  const fireball = `normalizeAttack(attackFromPreset(PRESETS.find(p => p.name === 'Fireball')))`;
  assert.match(app.get(`damageSpec(${noCaster}, ${fireball}).tellDM`), /set your spellcasting ability/);
});

test('every preset is a valid attack and matches its kind', () => {
  const presets = app.get('PRESETS');
  for (const [i, p] of presets.entries()) {
    const raw = app.get(`attackFromPreset(PRESETS[${i}])`);
    const clean = app.get(`normalizeAttack(attackFromPreset(PRESETS[${i}]))`);
    delete clean.id;
    assert.deepEqual(clean, { ...raw }, `${p.name} survives normalizing unchanged`);
    assert.equal(clean.hasAttackRoll, !p.save && !p.autoHit, p.name);
    assert.equal(clean.addAbilityMod, !p.spell, `${p.name}: spells don't add the modifier to damage`);
  }
});

test('custom attacks: "damage only" with the default STR does not add STR', () => {
  const app2 = loadApp();
  app2.run(`store.characters.push(${char().replace('normalizeCharacter({', "normalizeCharacter({ id: 'c',")})`);
  app2.go('#/c/c/attack/new');
  assert.equal(app2.get('draft.addAbilityMod'), true);
  // "How does it hit?" → Target saves
  const radio = { dataset: { hit: '' }, type: 'radio', checked: true, value: 'save' };
  app2.fire('input', radio);
  app2.fire('change', radio);
  assert.equal(app2.get('draft.addAbilityMod'), false);
  assert.equal(app2.get('draft.hasAttackRoll'), false);
  assert.equal(app2.get('draft.save'), 'dex');
  assert.match(app2.html(), /Target saves with/);
  // → Always hits
  app2.fire('change', { ...radio, value: 'auto' });
  assert.equal(app2.get('draft.save'), '');
  // → back to Attack roll with a weapon ability: the modifier comes back
  app2.fire('change', { ...radio, value: 'roll' });
  assert.equal(app2.get('draft.hasAttackRoll'), true);
  assert.equal(app2.get('draft.addAbilityMod'), true);
});

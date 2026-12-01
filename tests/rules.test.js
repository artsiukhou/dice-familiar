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
    const spec = app.get(`effectSpec(normalizeCharacter({ level: ${level}, spellAbility: 'int' }),
      normalizeRoll(rollFromPreset(PRESETS.find(p => p.name === 'Fire Bolt'))))`);
    assert.deepEqual(spec.dice, [{ count: dice, die: 10, type: 'fire' }], `level ${level}`);
  }
});

test('versatile weapon uses the bigger die only in two hands', () => {
  const longsword = `normalizeRoll(rollFromPreset(PRESETS.find(p => p.name === 'Longsword')))`;
  assert.equal(app.get(`effectSpec(${char()}, ${longsword}).dice[0].die`), 8);
  assert.equal(app.get(`effectSpec(${char()}, ${longsword}, { twoHanded: true }).dice[0].die`), 10);
  const dagger = `normalizeRoll(rollFromPreset(PRESETS.find(p => p.name === 'Dagger')))`;
  assert.equal(app.get(`effectSpec(${char()}, ${dagger}, { twoHanded: true }).dice[0].die`), 4);
});

test('only attacks with an attack roll can crit', () => {
  for (const name of ['Fireball', 'Sacred Flame', 'Magic Missile']) {
    const spec = app.get(`effectSpec(${char()}, normalizeRoll(rollFromPreset(PRESETS.find(p => p.name === '${name}'))), { crit: true })`);
    assert.equal(spec.canCrit, false, name);
    assert.equal(spec.crit, false, name);
  }
  const bolt = app.get(`effectSpec(${char()}, normalizeRoll(rollFromPreset(PRESETS.find(p => p.name === 'Fire Bolt'))), { crit: true })`);
  assert.equal(bolt.canCrit, true);
  assert.equal(bolt.crit, true);
});

test('save spells tell the player the DC and what a success does', () => {
  // Spell save DC: 8 + 3 (proficiency at level 5) + 4 (INT 18) = 15
  const fireball = app.get(`effectSpec(${char()}, normalizeRoll(rollFromPreset(PRESETS.find(p => p.name === 'Fireball'))))`);
  assert.equal(fireball.tellDM, 'DC 15 Dexterity saving throw');
  assert.equal(fireball.onSave, 'half');
  assert.match(fireball.hint, /half damage/);
  const flame = app.get(`effectSpec(${char()}, normalizeRoll(rollFromPreset(PRESETS.find(p => p.name === 'Sacred Flame'))))`);
  assert.match(flame.hint, /no damage/);
  const missile = app.get(`effectSpec(${char()}, normalizeRoll(rollFromPreset(PRESETS.find(p => p.name === 'Magic Missile'))))`);
  assert.match(missile.hint, /no saving throw/);
  assert.deepEqual(missile.mods.map(m => m.value), [3], 'the +1 of each of the 3 darts');
});

test('a spell without a spellcasting ability is flagged, not silently guessed', () => {
  const noCaster = `normalizeCharacter({ level: 1 })`;
  const bolt = `normalizeRoll(rollFromPreset(PRESETS.find(p => p.name === 'Fire Bolt')))`;
  assert.equal(app.run(`missingSpellAbility(${noCaster}, ${bolt})`), true);
  assert.equal(app.run(`missingSpellAbility(${char()}, ${bolt})`), false);
  const fireball = `normalizeRoll(rollFromPreset(PRESETS.find(p => p.name === 'Fireball')))`;
  assert.match(app.get(`effectSpec(${noCaster}, ${fireball}).tellDM`), /set your spellcasting ability/);
});

test('every preset is a valid saved roll and matches its kind', () => {
  const presets = app.get('PRESETS');
  for (const [i, p] of presets.entries()) {
    const raw = app.get(`rollFromPreset(PRESETS[${i}])`);
    const clean = app.get(`normalizeRoll(rollFromPreset(PRESETS[${i}]))`);
    // Normalizing only fills in defaults: everything the preset sets survives.
    assert.equal(clean.name, raw.name);
    assert.equal(clean.hit, raw.hit, p.name);
    assert.deepEqual(clean.dice, raw.dice, `${p.name}: dice`);
    assert.deepEqual(clean.bonus.ab, raw.bonus.ab, `${p.name}: bonus`);
    assert.equal(clean.hit, p.save ? 'save' : p.hit || 'attack', p.name);
    const ab = p.spell ? 'spell' : p.ability;
    assert.ok(['str', 'dex', 'finesse', 'spell'].includes(ab), `${p.name}: ability ${ab}`);
    assert.deepEqual(clean.bonus.ab, (p.addMod ?? !p.spell) ? [ab] : [], `${p.name}: only weapons and healing add the modifier`);
    if (clean.hit === 'attack') assert.deepEqual(clean.toHit, { ab: [ab], prof: true, level: false, flat: 0 }, p.name);
    assert.ok(app.get('PRESET_GROUPS').includes(p.group), `${p.name}: known group`);
    for (const d of p.damage) {
      assert.ok(app.get('DIE_SIZES').includes(d[1]), `${p.name}: d${d[1]} is a die size`);
      assert.ok(app.get('DICE_KINDS').includes(d[2]), `${p.name}: damage type ${d[2]}`);
    }
  }
  const names = presets.map(p => p.name);
  assert.equal(new Set(names).size, names.length, 'no duplicate names');
});

test('healing spells: no attack roll, no save, no crit, add the spellcasting modifier', () => {
  const c = `normalizeCharacter({ level: 5, abilities: { wis: 16 }, spellAbility: 'wis' })`;
  const cure = `normalizeRoll(rollFromPreset(PRESETS.find(p => p.name === 'Cure Wounds')))`;
  const spec = app.get(`effectSpec(${c}, ${cure}, { crit: true })`);
  assert.equal(spec.badge, 'Healing');
  assert.equal(spec.resultLabel, 'hit points');
  assert.equal(spec.crit, false);
  assert.equal(spec.canCrit, false);
  assert.equal(spec.tellDM, '');
  assert.deepEqual(spec.mods.map(m => [m.short, m.value]), [['WIS', 3]]);
  assert.deepEqual(app.get(`rollValue(${c}, ${cure})`), ['heal', 'hit points']);
});

test('bonus chips: any ability, proficiency, level and a number, each labelled', () => {
  const c = `normalizeCharacter({ level: 7, abilities: { wis: 16, str: 8 }, spellAbility: 'wis' })`;
  const r = `normalizeRoll({ hit: 'none', dice: [{ count: 2, die: 4, type: 'healing' }],
    bonus: { ab: ['wis'], prof: true, level: true, flat: 2 } })`;
  const spec = app.get(`effectSpec(${c}, ${r})`);
  assert.deepEqual(spec.mods.map(m => [m.short, m.value]), [['WIS', 3], ['prof', 3], ['level', 7], ['bonus', 2]]);
  assert.equal(spec.title, 'Roll: healing');
  // A negative modifier stays negative (STR 8).
  assert.deepEqual(app.get(`bonusMods(${c}, { ab: ['str'], prof: false, level: false, flat: 0 })`).map(m => m.value), [-1]);
});

test('what a roll is called follows its dice: healing, damage, or just a total', () => {
  const words = r => app.get(`effectWords(normalizeRoll(${JSON.stringify(r)}))`);
  assert.deepEqual(words({ hit: 'none', dice: [{ count: 1, die: 4, type: 'healing' }] }), ['healing', 'Healing', 'hit points']);
  assert.deepEqual(words({ hit: 'none', dice: [{ count: 1, die: 4, type: 'fire' }] }), ['damage', 'Damage', 'damage']);
  assert.deepEqual(words({ hit: 'attack', dice: [{ count: 1, die: 4, type: '' }] }), ['damage', 'Damage', 'damage']);
  assert.deepEqual(words({ hit: 'none', dice: [{ count: 1, die: 4, type: '' }] }), ['roll', 'Roll', 'total']);
});

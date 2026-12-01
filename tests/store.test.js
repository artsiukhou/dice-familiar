'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app');

const KEY = 'dice-familiar:v1';
const saved = data => ({ [KEY]: JSON.stringify(data) });

test('bad entries are dropped instead of wiping every character', () => {
  const app = loadApp({ storage: saved({ characters: [{ id: 'a', name: 'Kept' }, null, 5, 'x', [1]] }) });
  assert.deepEqual(app.get('store.characters.map(c => c.name)'), ['Kept']);
});

test('unreadable saved data is copied aside before anything can overwrite it', () => {
  const app = loadApp({ storage: { [KEY]: '{not json' } });
  assert.equal(app.get('store.characters.length'), 0);
  const backups = Object.keys(app.storage).filter(k => k.startsWith(`${KEY}:unreadable-`));
  assert.equal(backups.length, 1);
  assert.equal(app.storage[backups[0]], '{not json');
  assert.equal(app.alerts.length, 1, 'the player is told once at start-up');
  // A later save writes the main key, but the copy stays.
  app.run(`upsertChar(newCharacter())`);
  assert.equal(app.storage[backups[0]], '{not json');
});

test('no saved data at all is a normal first start, not an error', () => {
  const app = loadApp();
  assert.equal(app.get('store.characters.length'), 0);
  assert.equal(app.alerts.length, 0);
});

test('ids become unique non-empty strings', () => {
  const app = loadApp({ storage: saved({ characters: [
    { id: 5, attacks: [{ id: 'x' }, { id: 'x' }, { id: '' }, null] },
    { id: 5 }, {},
  ] }) });
  const chars = app.get('store.characters');
  assert.equal(chars[0].id, '5');
  const ids = chars.map(c => c.id);
  assert.equal(new Set(ids).size, 3);
  assert.ok(ids.every(id => typeof id === 'string' && id));
  const rollIds = chars[0].rolls.map(r => r.id);
  assert.equal(rollIds.length, 3);
  assert.equal(new Set(rollIds).size, 3);
  assert.ok(app.run(`getChar('5')`), 'a numeric id can still be opened');
});

test('numbers are kept in range', () => {
  const app = loadApp();
  const c = app.get(`normalizeCharacter({ level: 500, abilities: { str: 99, dex: -4, con: 'abc' },
    initiativeBonus: 1000, rolls: [{ hit: 'attack', dice: [{ count: 1e8, die: 0, type: 'banana' }, { count: 0, die: 7 }],
    toHit: { flat: 999, ab: ['str', 'nope', 'str'], prof: 'yes' }, save: { ability: 'luck', dc: 'luck', onSave: 'all' } }] })`);
  assert.equal(c.level, 20);
  assert.deepEqual([c.abilities.str, c.abilities.dex, c.abilities.con], [30, 1, 10]);
  assert.equal(c.initiativeBonus, 20);
  const r = c.rolls[0];
  assert.deepEqual(r.dice, [{ count: 40, die: 6, type: '' }, { count: 1, die: 6, type: '' }]);
  assert.deepEqual(r.toHit, { ab: ['str'], prof: false, level: false, flat: 50 });
  assert.deepEqual(r.save, { ability: 'dex', dc: 'spell', onSave: 'none' });
  assert.equal(app.get(`normalizeRoll({ hit: 'fly' }).hit`), 'none');
});

test('skill levels only keep known skills at 1 or 2, numbers or strings', () => {
  const app = loadApp();
  const c = app.get(`normalizeCharacter({ skills: { stealth: '2', arcana: 1, athletics: 3, made_up: 1, history: 0 } })`);
  assert.deepEqual(c.skills, { stealth: 2, arcana: 1 });
});

test('a roll with no dice stays that way after a reload', () => {
  const app = loadApp({ storage: saved({ characters: [{ id: 'c', rolls: [{ id: 'a', hit: 'attack', dice: [] }] }] }) });
  assert.deepEqual(app.get(`getChar('c').rolls[0].dice`), []);
  // An old attack with no damage list (very old data) still gets the default.
  assert.equal(app.get(`normalizeRoll({ hasAttackRoll: true }).dice.length`), 1);
});

test('attacks saved by older versions become saved rolls with the same numbers', () => {
  const app = loadApp({ storage: saved({ characters: [{ id: 'c', level: 5, abilities: { str: 16, dex: 14, int: 18 },
    spellAbility: 'int', attacks: [
      { id: 'w', name: 'Magic rapier', ability: 'finesse', toHitBonus: 1, damageBonus: 1, versatileDie: 0,
        damage: [{ count: 1, die: 8, type: 'piercing' }] },
      { id: 'u', name: 'Club', ability: 'str', proficient: false, damage: [{ count: 1, die: 4, type: 'bludgeoning' }] },
      { id: 'f', name: 'Fireball', hasAttackRoll: false, save: 'dex', onSave: 'half', ability: 'spell',
        addAbilityMod: false, damage: [{ count: 8, die: 6, type: 'fire' }] },
      { id: 'm', name: 'Missile', hasAttackRoll: false, ability: 'spell', addAbilityMod: false, damageBonus: 3,
        damage: [{ count: 3, die: 4, type: 'force' }] },
      { id: 'h', name: 'Cure', heal: true, ability: 'spell', damage: [{ count: 1, die: 8, type: 'slashing' }] },
    ] }] }) });
  const c = `getChar('c')`;
  const r = id => `${c}.rolls.find(r => r.id === '${id}')`;
  const total = spec => app.get(`${spec}.mods.reduce((s, m) => s + m.value, 0)`);
  assert.equal(app.get(`${c}.attacks`), undefined, 'renamed to rolls');
  // Finesse rapier +1 (finesse picks STR +3 over DEX +2): 3 + prof 3 + 1 to hit; 3 + 1 damage.
  assert.equal(app.get(`${r('w')}.hit`), 'attack');
  assert.equal(total(`toHitSpec(${c}, ${r('w')})`), 3 + 3 + 1);
  assert.equal(total(`effectSpec(${c}, ${r('w')})`), 3 + 1);
  assert.equal(total(`toHitSpec(${c}, ${r('u')})`), 3, 'not proficient: no prof');
  assert.equal(app.get(`${r('f')}.hit`), 'save');
  assert.equal(app.get(`rollSaveDC(${c}, ${r('f')})`), 8 + 3 + 4);
  assert.equal(app.get(`${r('f')}.save.onSave`), 'half');
  assert.equal(total(`effectSpec(${c}, ${r('f')})`), 0);
  assert.equal(app.get(`${r('m')}.hit`), 'none');
  assert.equal(total(`effectSpec(${c}, ${r('m')})`), 3);
  assert.equal(app.get(`${r('h')}.dice[0].type`), 'healing');
  assert.equal(total(`effectSpec(${c}, ${r('h')})`), 4, 'healing adds INT');
});

test('a failed save tells the player and reports failure', () => {
  const app = loadApp({ failSave: true });
  assert.equal(app.run(`upsertChar(newCharacter())`), false);
  assert.match(app.alerts[0], /Could not save/);
});

test('import: rejects files that are not backups', () => {
  const app = loadApp();
  for (const bad of ['null', '5', '"text"', '{"foo":1}']) {
    assert.throws(() => app.run(`planImport(${bad})`), /Not a Dice Familiar backup/);
  }
});

test('import: replace overwrites characters with the same id', () => {
  const app = loadApp({ storage: saved({ characters: [{ id: 'a', name: 'Old' }] }) });
  app.run(`var plan = planImport({ characters: [{ id: 'a', name: 'New' }, { id: 'b', name: 'Other' }] })`);
  assert.deepEqual(app.get('plan.existing.map(c => c.name)'), ['New']);
  app.run('applyImport(plan.incoming, true)');
  assert.deepEqual(app.get('store.characters.map(c => c.name)'), ['New', 'Other']);
});

test('import: keep both imports a copy with a new id', () => {
  const app = loadApp({ storage: saved({ characters: [{ id: 'a', name: 'Old' }] }) });
  app.run(`var plan = planImport([{ id: 'a', name: 'New' }]); applyImport(plan.incoming, false)`);
  const chars = app.get('store.characters');
  assert.deepEqual(chars.map(c => c.name), ['Old', 'New']);
  assert.notEqual(chars[1].id, 'a');
});

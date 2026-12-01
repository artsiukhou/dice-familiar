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
  const attackIds = chars[0].attacks.map(a => a.id);
  assert.equal(attackIds.length, 3);
  assert.equal(new Set(attackIds).size, 3);
  assert.ok(app.run(`getChar('5')`), 'a numeric id can still be opened');
});

test('numbers are kept in range', () => {
  const app = loadApp();
  const c = app.get(`normalizeCharacter({ level: 500, abilities: { str: 99, dex: -4, con: 'abc' },
    initiativeBonus: 1000, attacks: [{ damage: [{ count: 1e8, die: 0, type: 'banana' }, { count: 0, die: 7 }],
    toHitBonus: 999 }] })`);
  assert.equal(c.level, 20);
  assert.deepEqual([c.abilities.str, c.abilities.dex, c.abilities.con], [30, 1, 10]);
  assert.equal(c.initiativeBonus, 20);
  const [p1, p2] = c.attacks[0].damage;
  assert.deepEqual(p1, { count: 40, die: 6, type: '' });
  assert.deepEqual(p2, { count: 1, die: 6, type: '' });
  assert.equal(c.attacks[0].toHitBonus, 20);
});

test('skill levels only keep known skills at 1 or 2, numbers or strings', () => {
  const app = loadApp();
  const c = app.get(`normalizeCharacter({ skills: { stealth: '2', arcana: 1, athletics: 3, made_up: 1, history: 0 } })`);
  assert.deepEqual(c.skills, { stealth: 2, arcana: 1 });
});

test('an attack with no damage dice stays that way after a reload', () => {
  const app = loadApp({ storage: saved({ characters: [{ id: 'c', attacks: [{ id: 'a', damage: [] }] }] }) });
  assert.deepEqual(app.get(`getChar('c').attacks[0].damage`), []);
  // Missing damage (very old data) still gets the default.
  assert.equal(app.get(`normalizeAttack({}).damage.length`), 1);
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

'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app');

const app = loadApp();

test('rollDie stays in range and hits every face', () => {
  for (const sides of [4, 6, 8, 10, 12, 20, 100]) {
    const seen = new Set();
    for (let i = 0; i < sides * 60; i++) {
      const v = app.run(`rollDie(${sides})`);
      assert.ok(Number.isInteger(v) && v >= 1 && v <= sides, `d${sides} gave ${v}`);
      seen.add(v);
    }
    assert.equal(seen.size, sides, `d${sides} should show every face`);
  }
});

test('advantage keeps the higher die, disadvantage the lower', () => {
  const roll = `{ dice: [{ die: 20, value: 4 }, { die: 20, value: 17 }] }`;
  const score = mode => app.get(`scoreRoll({ kind: 'd20', mode: '${mode}', mods: [{ value: 2 }] }, ${roll})`);
  assert.deepEqual(score('advantage'), { kept: 1, natural: 17, total: 19 });
  assert.deepEqual(score('disadvantage'), { kept: 0, natural: 4, total: 6 });
});

test('a critical hit doubles the dice, not the modifiers', () => {
  const spec = `{ kind: 'damage', crit: true, dice: [{ count: 2, die: 6, type: 'slashing' }, { count: 1, die: 4, type: 'poison' }],
    mods: [{ value: 3 }] }`;
  const roll = app.get(`rollSpec(${spec})`);
  assert.equal(roll.dice.filter(d => d.die === 6).length, 4);
  assert.equal(roll.dice.filter(d => d.die === 4).length, 2);
  const score = app.get(`scoreRoll(${spec}, ${JSON.stringify(roll)})`);
  assert.equal(score.total, roll.dice.reduce((s, d) => s + d.value, 0) + 3);
});

test('damage by type always adds up to the total (reviewer example)', () => {
  // 1d4 fire + 1d6 cold, -3: rolled 1 and 5. Total 3, and the split must agree.
  const score = app.get(`scoreRoll({ kind: 'damage', dice: [{ count: 1, die: 4, type: 'fire' }, { count: 1, die: 6, type: 'cold' }],
    mods: [{ value: -3 }] }, { dice: [{ die: 4, type: 'fire', value: 1 }, { die: 6, type: 'cold', value: 5 }] })`);
  assert.equal(score.total, 3);
  assert.deepEqual(score.byType, { fire: 0, cold: 3 });
});

test('untyped damage is kept in the split', () => {
  const score = app.get(`scoreRoll({ kind: 'damage', dice: [{ count: 1, die: 6, type: '' }, { count: 1, die: 4, type: 'fire' }],
    mods: [{ value: 3 }] }, { dice: [{ die: 6, type: '', value: 4 }, { die: 4, type: 'fire', value: 2 }] })`);
  assert.equal(score.total, 9);
  assert.deepEqual(score.byType, { '': 7, fire: 2 });
});

test('damage split matches the total for many random rolls and modifiers', () => {
  const types = ['fire', 'cold', '', 'fire'];
  for (let i = 0; i < 500; i++) {
    const dice = types.slice(0, 1 + (i % 4)).map((type, j) => ({ count: 1 + (j % 2), die: [4, 6, 8][j % 3], type }));
    const modTotal = (i % 21) - 12;
    const spec = { kind: 'damage', dice, mods: [{ value: modTotal }] };
    const roll = app.get(`rollSpec(${JSON.stringify(spec)})`);
    const score = app.get(`scoreRoll(${JSON.stringify(spec)}, ${JSON.stringify(roll)})`);
    const parts = Object.values(score.byType);
    assert.ok(parts.every(v => v >= 0), 'no negative parts');
    assert.equal(parts.reduce((s, v) => s + v, 0), score.total);
    assert.equal(score.total, Math.max(0, roll.dice.reduce((s, d) => s + d.value, 0) + modTotal));
  }
});

test('no damage dice: just the modifier, never negative', () => {
  assert.equal(app.get(`scoreRoll({ kind: 'damage', dice: [], mods: [{ value: 3 }] }, { dice: [] }).total`), 3);
  assert.equal(app.get(`scoreRoll({ kind: 'damage', dice: [], mods: [{ value: -3 }] }, { dice: [] }).total`), 0);
});

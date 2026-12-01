'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app');

const KEY = 'dice-familiar:v1';
const CHAR = { id: 'c', name: 'Tilda', level: 5, abilities: { str: 16, dex: 14, int: 18 }, spellAbility: 'int',
  attacks: [{ id: 'sw:ord', name: 'Sword', damage: [{ count: 1, die: 8, type: 'slashing' }], versatileDie: 10 }] };
const withChar = (c = CHAR) => loadApp({ storage: { [KEY]: JSON.stringify({ characters: [c] }) } });

test('every screen renders', () => {
  const app = withChar();
  for (const hash of ['', '#/settings', '#/c/c/quick', '#/new', '#/c/c', '#/c/c/edit', '#/c/c/roll/new',
    `#/c/c/roll/${encodeURIComponent('sw:ord')}`, '#/c/missing', '#/nowhere']) {
    app.go(hash);
    assert.ok(app.html().length > 100, `screen ${hash || 'home'} rendered`);
  }
});

test('a broken link shows the home screen instead of crashing', () => {
  const app = withChar();
  app.go('#/c/%E0');
  assert.match(app.html(), /Dice Familiar/);
});

test('a saved roll whose id contains ":" can still be rolled', () => {
  const app = withChar();
  app.go('#/c/c');
  app.click('roll', { roll: 'saved:sw:ord' });
  assert.match(app.sheetHtml(), /Sword: to hit/);
});

test('sheet buttons do nothing (no crash) when the popup is already closed', () => {
  const app = withChar();
  for (const a of ['roll-sheet', 'mode', 'crit', 'two-handed', 'reroll', 'to-damage']) app.click(a, { index: '0' });
});

test('after a natural 1 the damage button is disabled; otherwise it is ready', () => {
  const app = withChar();
  app.go('#/c/c');
  app.click('roll', { roll: 'saved:sw:ord' });
  const showRoll = value => {
    app.run(`sheet.roll = { dice: [{ die: 20, value: ${value} }] }; renderSheet()`);
    return app.sheetHtml();
  };
  assert.match(showRoll(1), /data-action="to-damage" data-crit="false" disabled>/);
  assert.doesNotMatch(showRoll(12), /data-action="to-damage" data-crit="false" disabled/);
  assert.match(showRoll(1), /automatic miss/);
  assert.match(showRoll(12), /Hit\? Roll damage/);
  assert.match(showRoll(20), /Critical hit! Roll damage/);
});

test('damage popup: crit option only for attack rolls, two-handed option for versatile weapons', () => {
  const app = withChar({ ...CHAR, attacks: [...CHAR.attacks,
    { id: 'fb', name: 'Fireball', hasAttackRoll: false, save: 'dex', onSave: 'half', ability: 'spell',
      addAbilityMod: false, damage: [{ count: 8, die: 6, type: 'fire' }] }] });
  app.go('#/c/c');
  app.click('roll', { roll: 'saved:fb' });
  assert.doesNotMatch(app.sheetHtml(), /data-action="crit"/);
  assert.doesNotMatch(app.sheetHtml(), /data-action="mode"/, 'no advantage on damage');
  assert.match(app.sheetHtml(), /Tell the DM: <b>DC 15 Dexterity saving throw/);
  app.run(`sheet.roll = { dice: [{ die: 6, type: 'fire', value: 5 }] }; renderSheet()`);
  assert.match(app.sheetHtml(), /take <b>2<\/b> \(half, rounded down\)/, '5 + 0 → half is 2');

  app.click('roll', { roll: 'saved:sw:ord' });
  app.click('to-damage', { crit: 'false' });
  assert.match(app.sheetHtml(), /data-action="crit"/);
  assert.match(app.sheetHtml(), /Two hands \(d10\)/);
  assert.match(app.sheetHtml(), /1d8 \+ 3/);
  app.click('two-handed', { on: 'true' });
  assert.match(app.sheetHtml(), /1d10 \+ 3/);
});

test('death saves can be rolled with advantage', () => {
  const app = withChar();
  app.go('#/c/c');
  app.click('roll', { roll: 'death' });
  assert.match(app.sheetHtml(), /data-mode="advantage"/);
});

test('character screen shows save DCs and flags missing spellcasting ability', () => {
  const fireball = { id: 'fb', name: 'Fireball', hasAttackRoll: false, save: 'dex', ability: 'spell', damage: [] };
  let app = withChar({ ...CHAR, attacks: [fireball] });
  app.go('#/c/c');
  assert.match(app.html(), /DC 15/);
  app = withChar({ ...CHAR, spellAbility: '', attacks: [fireball] });
  app.go('#/c/c');
  assert.match(app.html(), /set spell ability/);
});

test('saving a roll fixes bad numbers, and a quick second tap does not crash', () => {
  const app = withChar();
  app.go('#/c/c/roll/new');
  app.input('name', 'Club');
  app.input('dice.0.count', '', { int: true }); // field cleared
  app.click('add-part');
  app.input('dice.1.count', '100000000', { int: true });
  app.click('save-roll');
  app.click('save-roll'); // second tap before the screen changes
  const club = app.get(`getChar('c').rolls.find(a => a.name === 'Club')`);
  assert.deepEqual(club.dice.map(p => p.count), [1, 40]);
  assert.equal(app.get(`getChar('c').rolls.length`), 2);
});

test('removing every dice row is kept after saving', () => {
  const app = withChar();
  app.go('#/c/c/roll/new');
  app.click('remove-part', { index: '0' });
  app.click('save-roll');
  assert.deepEqual(app.get(`getChar('c').rolls[1].dice`), []);
});

test('preset picker: choosing Custom again keeps a name the player typed', () => {
  const app = withChar();
  app.go('#/c/c/roll/new');
  const pick = value => app.fire('change', { id: 'preset', value: String(value), dataset: {} });
  const longsword = app.get(`PRESETS.findIndex(p => p.name === 'Longsword')`);
  pick(longsword);
  assert.equal(app.get('draft.name'), 'Longsword');
  pick('');
  assert.equal(app.get('draft.name'), '', 'the preset name goes away');
  pick(longsword);
  app.input('name', 'Grandpa\'s blade');
  pick('');
  assert.equal(app.get('draft.name'), 'Grandpa\'s blade');
});

test('a cantrip saved at level 1 rolls more dice after levelling up', () => {
  const app = withChar({ ...CHAR, level: 1 });
  app.go('#/c/c/roll/new');
  app.fire('change', { id: 'preset', value: String(app.get(`PRESETS.findIndex(p => p.name === 'Fire Bolt')`)), dataset: {} });
  app.click('save-roll');
  app.run(`getChar('c').level = 11`);
  app.go('#/c/c');
  assert.match(app.html(), /3d10 <span class="dmg dmg-fire">/);
});

test('character edit: Jack of All Trades and initiative bonus are saved and used', () => {
  const app = withChar();
  app.go('#/c/c/edit');
  app.input('jackOfAllTrades', true, { checkbox: true });
  app.input('initiativeBonus', '5', { int: true });
  app.click('save-character');
  const c = app.get(`getChar('c')`);
  assert.equal(c.jackOfAllTrades, true);
  assert.equal(c.initiativeBonus, 5);
  // DEX 14 (+2) + half of +3 (1) + 5
  assert.equal(app.get(`initiativeSpec(getChar('c')).mods.reduce((s, m) => s + m.value, 0)`), 8);
});

test('import asks before replacing, and can keep both', async () => {
  const app = withChar();
  const file = { text: async () => JSON.stringify({ characters: [{ id: 'c', name: 'Tilda v2' }, { id: 'n', name: 'New' }] }) };
  const app2 = loadApp({ storage: { [KEY]: JSON.stringify({ characters: [CHAR] }) }, confirm: false });
  for (const [a, replaced] of [[app, true], [app2, false]]) {
    const input = { id: 'import-file', files: [file], value: 'x', dataset: {} };
    a.fire('change', input);
    await new Promise(r => setImmediate(r));
    assert.match(a.confirms[0], /Tilda v2/);
    const names = a.get('store.characters.map(c => c.name)');
    assert.deepEqual(names, replaced ? ['Tilda v2', 'New'] : ['Tilda', 'Tilda v2', 'New']);
    assert.equal(input.value, '', 'the file input is reset so the same file can be picked again');
  }
});

test('import of a broken file says so and changes nothing', async () => {
  const app = withChar();
  app.fire('change', { id: 'import-file', files: [{ text: async () => '{"nope":true}' }], value: 'x', dataset: {} });
  await new Promise(r => setImmediate(r));
  assert.match(app.alerts.at(-1), /does not look like a Dice Familiar backup/);
  assert.equal(app.get('store.characters.length'), 1);
});

test('character screen: abilities with saves under them, then rolls, then skills; damage chips; skills marked', () => {
  const app = withChar({ ...CHAR, saves: ['int'], skills: { stealth: 1, arcana: 2 } });
  app.go('#/c/c');
  const html = app.html();
  assert.match(html, /🪓<\/span> slashing/);
  assert.ok(html.indexOf('id="sec-abilities"') < html.indexOf('id="sec-rolls"') &&
    html.indexOf('id="sec-rolls"') < html.indexOf('id="sec-skills"'), 'abilities, then rolls, then skills');
  // Each ability: the check tile, with its save right under it.
  assert.match(html, /data-roll="check:int"[\s\S]*?<small>18<\/small><\/button>\s*<button class="ab-save prof" data-action="roll" data-roll="save:int"/);
  assert.match(html, /class="ab-save" data-action="roll" data-roll="save:str"/);
  assert.match(html, /Stealth <span class="skill-ab">\(DEX\)<\/span> <span class="mark" aria-label="proficient">/);
  assert.match(html, /Arcana <span class="skill-ab">\(INT\)<\/span> <span class="mark" aria-label="expertise">/);
  assert.match(html, /Animal Handling <span class="skill-ab">\(WIS\)/);
  assert.match(html, /Spell DC 15/);
  assert.doesNotMatch(html, />Edit<\/a>\s*<\/div>\s*<button class="roll-row saved/, 'no Edit buttons inside attack rows');
});

test('roll popup: rolls on tap, result first, explanation folded, Hit / Missed, link to edit the attack', () => {
  const app = withChar();
  app.go('#/c/c');
  app.click('roll', { roll: 'saved:sw:ord' });
  assert.match(app.sheetHtml(), /<span class="badge">Attack<\/span>/);
  assert.match(app.sheetHtml(), /class="total"/, 'tapping the attack already rolled it');
  // Header: edit (pencil) next to the close cross.
  assert.match(app.sheetHtml(), /<a class="icon-btn" href="#\/c\/c\/roll\/sw%3Aord"[^>]*aria-label="Edit this roll"[\s\S]*?data-action="close-sheet" aria-label="Close"[^>]*>✕/);
  app.run(`sheet.roll = { dice: [{ die: 20, value: 12 }] }; renderSheet()`);
  const html = app.sheetHtml();
  assert.ok(html.indexOf('class="total"') < html.indexOf('<details class="howto"'), 'result above the folded steps');
  assert.match(html, /data-action="to-damage"[\s\S]*data-action="close-sheet">Missed/);
});

test('advantage: the kept die is labelled, not only coloured', () => {
  const app = withChar();
  app.go('#/c/c');
  app.click('roll', { roll: 'skill:stealth' });
  app.click('mode', { mode: 'advantage' });
  app.run(`sheet.roll = { dice: [{ die: 20, value: 3 }, { die: 20, value: 15 }] }; renderSheet()`);
  assert.match(app.sheetHtml(), /15<\/span><small>d20<\/small>\s*<small class="kept-label">kept/);
});

test('character editor: skills are one-tap choices', () => {
  const app = withChar();
  app.go('#/c/c/edit');
  assert.match(app.html(), /type="radio" name="skill-stealth" value="2"/);
  const pick = (value, checked = true) => {
    const el = { dataset: { skill: 'stealth' }, type: 'radio', checked, value: String(value) };
    app.fire('input', el); app.fire('change', el);
  };
  pick(2);
  pick(0, false); // the radio being unchecked fires too on some browsers: ignored
  assert.equal(app.get('draft.skills.stealth'), 2);
  pick(0);
  assert.equal(app.get('draft.skills.stealth'), undefined);
});

test('roll editor: "More options" opens by itself only when something in it is set', () => {
  const app = withChar(); // the Sword is versatile
  app.go('#/c/c/roll/new');
  assert.match(app.html(), /<details class="more" id="more" >/);
  app.go(`#/c/c/roll/${encodeURIComponent('sw:ord')}`);
  assert.match(app.html(), /<details class="more" id="more" open>/);
  assert.match(app.html(), /Delete this roll/);
  assert.match(app.html(), /id="roll-preview"/);
});

test('character screen: Rolls and Skills tabs under the abilities, which are always shown', () => {
  const app = withChar();
  app.go('#/c/c');
  assert.match(app.html(), /class="char-grid" data-tab="rolls"/);
  assert.match(app.html(), /aria-selected="true"\s+class="on" data-action="tab" data-tab="rolls"/);
  app.click('tab', { tab: 'skills' });
  const html = app.html();
  assert.match(html, /class="char-grid" data-tab="skills"/);
  assert.ok(html.indexOf('class="ab-grid"') < html.indexOf('role="tablist"'), 'abilities above the tabs');
  // The chosen tab survives leaving and coming back (e.g. after a roll or an edit).
  app.go('#/');
  app.go('#/c/c');
  assert.match(app.html(), /data-tab="skills"/);
});

test('one tap rolls: skills, saves, attacks, damage and quick dice all open with a result', () => {
  const app = withChar();
  app.go('#/c/c');
  for (const roll of ['skill:stealth', 'save:dex', 'check:str', 'initiative', 'death', 'saved:sw:ord']) {
    app.click('roll', { roll });
    assert.equal(app.get('sheet.roll.dice.length'), 1, roll);
    assert.match(app.sheetHtml(), /class="total"/, roll);
  }
  app.click('to-damage', { crit: 'false' });
  assert.equal(app.get('sheet.spec.kind'), 'damage');
  assert.equal(app.get('sheet.roll.dice.length'), 1, '1d8, already rolled');
  app.go('#/c/c/quick');
  app.click('add-die', { die: '6' });
  app.click('add-die', { die: '6' });
  app.click('quick-roll');
  assert.equal(app.get('sheet.roll.dice.length'), 2);
});

test('advantage after the roll only adds the second d20; switching keeps both', () => {
  const app = withChar();
  app.go('#/c/c');
  app.click('roll', { roll: 'skill:stealth' });
  app.run(`sheet.roll.dice[0].value = 7`);
  app.click('mode', { mode: 'advantage' });
  let dice = app.get('sheet.roll.dice.map(d => d.value)');
  assert.equal(dice.length, 2);
  assert.equal(dice[0], 7, 'the first die stays');
  app.run(`sheet.roll.dice[1].value = 15`);
  assert.equal(app.get('scoreRoll(sheet.spec, sheet.roll).natural'), 15);
  app.click('mode', { mode: 'disadvantage' });
  assert.deepEqual(app.get('sheet.roll.dice.map(d => d.value)'), [7, 15], 'same two dice, nothing rerolled');
  assert.equal(app.get('scoreRoll(sheet.spec, sheet.roll).natural'), 7);
  app.click('mode', { mode: 'normal' });
  assert.deepEqual(app.get('sheet.roll.dice.map(d => d.value)'), [7]);
});

test('critical hit after the damage roll adds only the extra dice, and can be taken back', () => {
  const app = withChar({ ...CHAR, attacks: [{ id: 'd', name: 'Dagger', ability: 'finesse',
    damage: [{ count: 2, die: 6, type: 'slashing' }, { count: 1, die: 4, type: 'poison' }] }] });
  app.go('#/c/c');
  app.click('roll', { roll: 'saved:d' });
  app.click('to-damage', { crit: 'false' });
  const before = app.get('sheet.roll.dice.map(d => d.value)');
  assert.equal(before.length, 3);
  app.click('crit', { on: 'true' });
  const after = app.get('sheet.roll.dice');
  assert.equal(after.length, 6);
  assert.deepEqual(after.map(d => d.die), [6, 6, 6, 6, 4, 4], 'extra dice sit with their damage row');
  assert.deepEqual(after.filter(d => !d.crit).map(d => d.value), before, 'the original dice are unchanged');
  app.click('crit', { on: 'false' });
  assert.deepEqual(app.get('sheet.roll.dice.map(d => d.value)'), before);
});

test('two-handed rerolls only the weapon die, not the other damage', () => {
  const app = withChar({ ...CHAR, attacks: [{ id: 'v', name: 'Flame sword', versatileDie: 10,
    damage: [{ count: 1, die: 8, type: 'slashing' }, { count: 1, die: 6, type: 'fire' }] }] });
  app.go('#/c/c');
  app.click('roll', { roll: 'saved:v' });
  app.click('to-damage', { crit: 'false' });
  const fire = app.get('sheet.roll.dice.find(d => d.type === "fire").value');
  app.click('two-handed', { on: 'true' });
  const dice = app.get('sheet.roll.dice');
  assert.deepEqual(dice.map(d => d.die), [10, 6]);
  assert.equal(dice[1].value, fire);
});

test('the sum under the result says where each number comes from', () => {
  const app = withChar({ ...CHAR, saves: ['str'] });
  app.go('#/c/c');
  app.click('roll', { roll: 'save:str' });
  app.run(`sheet.roll.dice[0].value = 5; renderSheet()`);
  assert.match(app.sheetHtml(), /5 \+ 3 <span class="why">\(STR\)<\/span> \+ 3 <span class="why">\(prof\)<\/span> = 11/);
  app.click('roll', { roll: 'saved:sw:ord' });
  app.click('to-damage', { crit: 'false' });
  app.run(`sheet.roll.dice[0].value = 6; renderSheet()`);
  assert.match(app.sheetHtml(), /6 <span class="why">\(dice\)<\/span> \+ 3 <span class="why">\(STR\)<\/span> = 9/);
});

test('home is just the character list with a + button; quick roll lives on the character screen', () => {
  const app = withChar();
  app.go('');
  assert.match(app.html(), /<h2>Characters<\/h2>\s*<a class="button small add-btn" href="#\/new"/);
  assert.doesNotMatch(app.html(), /Quick/);
  assert.match(app.html(), /href="#\/settings"/, 'import / export stay one tap away (gear)');
  app.go('#/c/c');
  assert.match(app.html(), /href="#\/c\/c\/quick">🎲 Quick roll/);
  app.go('#/c/c/quick');
  assert.match(app.html(), /<h1>Quick roll<\/h1>/);
  assert.match(app.html(), /href="#\/c\/c">‹ Tilda/, 'back goes to the character');
  app.go('#/dice');
  assert.match(app.html(), /<h2>Characters<\/h2>/, 'the old address just shows home');
});

test('advantage pill: tap to add the second die, tap again to go back', () => {
  const app = withChar();
  app.go('#/c/c');
  app.click('roll', { roll: 'skill:stealth' });
  assert.doesNotMatch(app.sheetHtml(), /Edit this roll/, 'only attacks can be edited from the popup');
  assert.match(app.sheetHtml(), /class="pill" data-action="mode" data-mode="advantage"/);
  app.click('mode', { mode: 'advantage' });
  assert.match(app.sheetHtml(), /class="pill on" data-action="mode" data-mode="normal"[\s\S]*?Advantage/, 'tapping it again means normal');
  app.click('mode', { mode: 'normal' });
  assert.equal(app.get('sheet.roll.dice.length'), 1);
});

test('quick roll: picked dice are marked', () => {
  const app = withChar();
  app.go('#/c/c/quick');
  app.click('add-die', { die: '8' });
  assert.match(app.html(), /class="on" data-action="add-die" data-die="8"/);
  assert.match(app.html(), /class="" data-action="add-die" data-die="6"/);
});

test('dice show a short rolling effect before the result appears', () => {
  const app = loadApp({ storage: { [KEY]: JSON.stringify({ characters: [CHAR] }) }, holdTimers: true });
  app.go('#/c/c');
  app.click('roll', { roll: 'saved:sw:ord' });
  let html = app.sheetHtml();
  assert.match(html, /class="die rolling"[^>]*>\s*<span class="face" data-die="20">\?<\/span>/);
  assert.match(html, /<div class="total">…<\/div>/);
  assert.match(html, /<section class="result is-rolling">/, 'the sum and Hit / Missed are hidden until the die lands');
  app.run('sheet.roll.dice[0].value = 12'); // not a natural 1, so there is a Hit button
  app.flushTimers();
  html = app.sheetHtml();
  assert.doesNotMatch(html, /rolling/);
  assert.match(html, /<div class="total">\d+<\/div>/);
  assert.match(html, /data-action="to-damage"/);

  // Advantage: only the new die rolls, the first one stays as it was.
  app.click('mode', { mode: 'advantage' });
  html = app.sheetHtml();
  assert.equal((html.match(/class="die rolling"/g) || []).length, 1);
  assert.match(html, /class="die "[^>]*>\s*<span class="face" data-die="20">\d+<\/span>/);
  app.flushTimers();
  assert.doesNotMatch(app.sheetHtml(), /rolling/);
});

// The popup's layout with every number and word taken out: it must not depend on what was rolled,
// or players could tell a natural 1 / 20 from the size of the popup before the dice land.
function layoutOf(html) {
  return html
    .replace(/>[^<]*</g, '><')                 // all text
    .replace(/ (good|bad|kept|dropped)(?=[ "])/g, '') // result colours / kept die
    .replace(/data-crit="\w+"/g, '')
    .replace(/ disabled/g, '')
    .replace(/ is-rolling| rolling/g, '')            // the rolling state itself
    .replace(/class="([^"]*)"/g, (m, c) => `class="${c.trim().replace(/\s+/g, ' ')}"`)
    .replace(/\s+>/g, '>');
}

test('the popup keeps the same layout whatever the d20 shows (no hint of a natural 1 or 20)', () => {
  const app = loadApp({ storage: { [KEY]: JSON.stringify({ characters: [CHAR] }) }, holdTimers: true });
  app.go('#/c/c');
  for (const [roll, modes] of [['saved:sw:ord', ['normal', 'advantage']], ['skill:stealth', ['normal', 'disadvantage']],
    ['death', ['normal']]]) {
    app.click('roll', { roll });
    for (const mode of modes) {
      if (mode !== 'normal') app.click('mode', { mode });
      const layouts = new Set();
      for (const values of [[1, 7], [20, 7], [12, 7], [9, 7], [7, 20], [7, 1]]) {
        for (const rolling of [true, false]) {
          app.run(`sheet.roll.dice.forEach((d, i) => { d.value = ${JSON.stringify(values)}[i]; d.fresh = ${rolling} }); renderSheet()`);
          layouts.add(layoutOf(app.sheetHtml()));
        }
      }
      assert.equal(layouts.size, 1, `${roll} (${mode}): ${layouts.size} different layouts`);
    }
  }
});

test('a healing spell from the picker rolls hit points, with no hit/miss or crit', () => {
  const app = withChar();
  app.go('#/c/c/roll/new');
  app.fire('change', { id: 'preset', value: String(app.get(`PRESETS.findIndex(p => p.name === 'Cure Wounds')`)), dataset: {} });
  assert.match(app.html(), /value="none" data-hit checked/);
  assert.match(app.html(), /<h2>Add to the healing<\/h2>/);
  app.click('save-roll');
  app.go('#/c/c');
  assert.match(app.html(), /💚<\/span> healing/);
  const id = app.get(`getChar('c').rolls.at(-1).id`);
  app.click('roll', { roll: `saved:${id}` });
  const html = app.sheetHtml();
  assert.match(html, /Healing<\/span>Cure Wounds: healing/);
  assert.match(html, /hit points/);
  assert.match(html, /\(INT\)/);
  assert.doesNotMatch(html, /Critical hit|Hit\? Roll damage|STR/);
});

test('build a roll from scratch: dice, what they are for, and tap-to-add bonuses', () => {
  const app = withChar();
  app.go('#/c/c/roll/new');
  // A new roll starts plain: no attack roll, one die, nothing added (no surprise +STR).
  assert.deepEqual(app.get('[draft.hit, draft.dice, draft.bonus]'),
    ['none', [{ count: 1, die: 6, type: '' }], { ab: [], prof: false, level: false, flat: 0 }]);
  app.input('name', 'Lay on hands-ish');
  app.input('dice.0.count', '2', { int: true });
  app.input('dice.0.die', '4', { int: true });
  app.fire('change', { dataset: { path: 'dice.0.type', rerender: '' }, value: 'healing' });
  app.click('term', { target: 'bonus', term: 'wis' });
  app.click('term', { target: 'bonus', term: 'prof' });
  app.click('term', { target: 'bonus', term: 'level' });
  app.click('term', { target: 'bonus', term: 'level' }); // tap again: off
  assert.match(app.html(), /data-term="wis" aria-pressed="true"/);
  assert.match(app.html(), /data-term="level" aria-pressed="false"/);
  app.click('save-roll');
  const r = app.get(`getChar('c').rolls.at(-1)`);
  assert.deepEqual(r.bonus, { ab: ['wis'], prof: true, level: false, flat: 0 });
  app.click('roll', { roll: `saved:${r.id}` });
  assert.match(app.sheetHtml(), /\(WIS\)[\s\S]*\(prof\)/);
  assert.equal(app.get('sheet.spec.resultLabel'), 'hit points');

  // An attack roll first: its own chips, separate from what's added to the damage.
  app.go('#/c/c/roll/new');
  app.fire('change', { dataset: { hit: '' }, type: 'radio', checked: true, value: 'attack' });
  assert.match(app.html(), /data-target="toHit" data-term="str"/);
  app.click('term', { target: 'toHit', term: 'dex' });
  assert.deepEqual(app.get('draft.toHit.ab'), ['dex']);
  assert.deepEqual(app.get('draft.bonus.ab'), []);
});

test('example characters: shown to a new player, each adds a working copy with valid rolls', () => {
  const app = loadApp();
  app.go('#/');
  assert.match(app.html(), /Try an example/);
  const n = app.get('SAMPLES.length');
  for (let i = 0; i < n; i++) {
    app.click('add-sample', { index: String(i) });
    const c = app.get(`store.characters.at(-1)`);
    const sample = app.get(`SAMPLES[${i}]`);
    assert.equal(c.name, sample.name);
    assert.equal(c.rolls.length, sample.rolls.length, `${c.name}: every preset name was found`);
    assert.ok(c.rolls.every(r => r.name && (r.dice.length || r.hit === 'attack')), `${c.name}: rolls are complete`);
    assert.equal(app.get('location.hash'), `#/c/${c.id}`, 'opens the new character');
    app.go(`#/c/${c.id}`);
    for (const r of c.rolls) {
      app.click('roll', { roll: `saved:${r.id}` });
      assert.match(app.sheetHtml(), /class="total"/, `${c.name}: ${r.name} rolls`);
      assert.doesNotMatch(app.sheetHtml(), /DC \?|NaN|undefined/, `${c.name}: ${r.name} has real numbers`);
      app.click('close-sheet');
    }
  }
  // Adding one again makes a separate copy, so editing it never changes the other.
  app.click('add-sample', { index: '0' });
  const ids = app.get('store.characters.map(c => c.id)');
  assert.equal(new Set(ids).size, n + 1);
  app.go('#/');
  assert.match(app.html(), /<summary>Add an example character<\/summary>/, 'folded away once there are characters');
});

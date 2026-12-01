'use strict';
// Storage: characters saved in localStorage, and data clean-up.

const STORE_KEY = 'dice-familiar:v1';
let storeProblem = ''; // set when saved data could not be read; shown once at start-up

function loadStore() {
  let raw = null;
  try {
    raw = localStorage.getItem(STORE_KEY);
    if (raw === null) return { characters: [] };
    const data = JSON.parse(raw);
    if (isObject(data) && Array.isArray(data.characters)) {
      return { ...data, characters: normalizeCharacterList(data.characters) };
    }
  } catch { /* handled below */ }
  // Never let the next save overwrite data we could not read: keep a copy of it first.
  if (raw !== null) {
    const backupKey = `${STORE_KEY}:unreadable-${new Date().toISOString()}`;
    try { localStorage.setItem(backupKey, raw); } catch { /* nothing more we can do */ }
    storeProblem = 'Your saved characters could not be read, so the app started empty. ' +
      `A copy of the old data was kept in this browser under "${backupKey}".`;
  }
  return { characters: [] };
}

// Returns true when saved. Storage can be full or blocked (e.g. private browsing settings).
function saveStore() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(store));
    return true;
  } catch {
    alert('Could not save on this device (storage is full or blocked). ' +
      'Your change works until you close the app, but export a backup now.');
    return false;
  }
}

const getChar = id => store.characters.find(c => c.id === id);

function upsertChar(c) {
  const i = store.characters.findIndex(x => x.id === c.id);
  if (i >= 0) store.characters[i] = c; else store.characters.push(c);
  return saveStore();
}

function newCharacter() {
  return normalizeCharacter({ id: uid(), name: '' });
}

// A new custom roll: no first step, one plain die, nothing added. The player builds it up.
function newRoll() {
  return normalizeRoll({ id: uid(), hit: 'none', dice: [{ count: 1, die: 6, type: '' }] });
}

// ---------- Clean-up ----------
// Fill in anything missing and fix anything out of range,
// so old, hand-edited or imported data never breaks the app.

// Abilities a bonus can use: the six, plus the spellcasting ability and
// "finesse" (the higher of STR and DEX), which depend on the character.
const BONUS_ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha', 'spell', 'finesse'];
const MAX_DICE = 40;

// Ids are strings, never empty, and unique within the list.
function uniqueIds(items) {
  const seen = new Set();
  for (const x of items) {
    if (!x.id || seen.has(x.id)) x.id = uid();
    seen.add(x.id);
  }
  return items;
}

function normalizeCharacterList(list) {
  return uniqueIds(list.filter(isObject).map(normalizeCharacter));
}

function normalizeCharacter(c) {
  if (!isObject(c)) c = {};
  const abilities = {};
  for (const a of ABILITIES) abilities[a.key] = clamp(toInt(c.abilities?.[a.key], 10), 1, 30);
  const skills = {};
  for (const s of SKILLS) {
    const lvl = toInt(c.skills?.[s.key]);
    if (lvl === 1 || lvl === 2) skills[s.key] = lvl;
  }
  return {
    id: c.id == null ? '' : String(c.id),
    name: String(c.name ?? ''),
    level: clamp(toInt(c.level, 1), 1, 20),
    abilities,
    saves: Array.isArray(c.saves) ? [...new Set(c.saves.filter(k => AB[k]))] : [],
    skills,
    spellAbility: AB[c.spellAbility] ? c.spellAbility : '',
    jackOfAllTrades: c.jackOfAllTrades === true,
    initiativeBonus: clamp(toInt(c.initiativeBonus), -20, 20),
    // Saved rolls (weapons, spells, heals...). Older versions called them attacks.
    rolls: uniqueIds((Array.isArray(c.rolls) ? c.rolls : Array.isArray(c.attacks) ? c.attacks : [])
      .filter(isObject).map(normalizeRoll)),
  };
}

function normalizeDice(p) {
  const die = toInt(p.die, 6);
  return {
    count: clamp(toInt(p.count, 1), 1, MAX_DICE),
    die: DIE_SIZES.includes(die) ? die : 6,
    type: DICE_KINDS.includes(p.type) ? p.type : '',
  };
}

// What gets added to a roll: abilities, proficiency bonus, character level, a fixed number.
function normalizeBonus(b) {
  if (!isObject(b)) b = {};
  const ab = Array.isArray(b.ab) ? b.ab : [];
  return {
    ab: BONUS_ABILITIES.filter(k => ab.includes(k)),
    prof: b.prof === true,
    level: b.level === true,
    flat: clamp(toInt(b.flat), -50, 50),
  };
}

// A saved roll:
//   hit      what happens first: 'attack' (d20 + toHit), 'save' (the target saves) or 'none'
//   toHit    bonus added to the d20 for an attack roll
//   save     { ability the target saves with, dc: ability the DC uses (8 + prof + its modifier), onSave }
//   dice     [{ count, die, type }]: type is a damage type, 'healing' or ''
//   bonus    added to the dice total
//   cantrip  dice grow at levels 5, 11, 17; versatileDie: first row's die in two hands (0 = not versatile)
function normalizeRoll(r) {
  if (!isObject(r)) r = {};
  if (!('hit' in r) && ('hasAttackRoll' in r || 'damage' in r)) r = rollFromOldAttack(r);
  const versatileDie = toInt(r.versatileDie);
  const save = isObject(r.save) ? r.save : {};
  return {
    id: r.id == null ? '' : String(r.id),
    name: String(r.name ?? ''),
    hit: ['attack', 'save', 'none'].includes(r.hit) ? r.hit : 'none',
    toHit: normalizeBonus(r.toHit),
    save: {
      ability: AB[save.ability] ? save.ability : 'dex',
      dc: BONUS_ABILITIES.includes(save.dc) ? save.dc : 'spell',
      onSave: save.onSave === 'half' ? 'half' : 'none',
    },
    // An empty list is allowed (an attack that only rolls to hit).
    dice: Array.isArray(r.dice) ? r.dice.filter(isObject).map(normalizeDice) : [],
    bonus: normalizeBonus(r.bonus),
    cantrip: r.cantrip === true,
    versatileDie: DIE_SIZES.includes(versatileDie) ? versatileDie : 0,
    note: String(r.note ?? ''),
  };
}

// Backups and saved data from before saved rolls: one attack with fixed fields.
function rollFromOldAttack(a) {
  const ability = BONUS_ABILITIES.includes(a.ability) ? a.ability : 'str';
  const heal = a.heal === true;
  return {
    id: a.id, name: a.name, note: a.note, cantrip: a.cantrip, versatileDie: a.versatileDie,
    hit: heal ? 'none' : a.hasAttackRoll !== false ? 'attack' : AB[a.save] ? 'save' : 'none',
    // Spell attacks always added proficiency.
    toHit: { ab: [ability], prof: a.proficient !== false || ability === 'spell', flat: a.toHitBonus },
    save: { ability: a.save, dc: ability, onSave: a.onSave },
    dice: (Array.isArray(a.damage) ? a.damage : [{ count: 1, die: 8, type: 'slashing' }])
      .map(p => (isObject(p) && heal ? { ...p, type: HEALING } : p)),
    bonus: { ab: a.addAbilityMod !== false ? [ability] : [], flat: a.damageBonus },
  };
}

// ---------- Backup import ----------

// Read a backup file's contents. Throws if it is not a backup.
// Returns the cleaned characters and the names of those that already exist on this device.
function planImport(data) {
  const list = Array.isArray(data) ? data : isObject(data) && Array.isArray(data.characters) ? data.characters : null;
  if (!list) throw new Error('Not a Dice Familiar backup');
  const incoming = normalizeCharacterList(list);
  const existing = incoming.filter(c => getChar(c.id));
  return { incoming, existing };
}

// replace = true overwrites characters with the same id; false imports them as copies.
function applyImport(incoming, replace) {
  for (const c of incoming) {
    if (!replace && getChar(c.id)) c.id = uid();
    const i = store.characters.findIndex(x => x.id === c.id);
    if (i >= 0) store.characters[i] = c; else store.characters.push(c);
  }
  return saveStore();
}

// Load last: loading uses the constants and functions above.
let store = loadStore();

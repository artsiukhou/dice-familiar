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

function newAttack() {
  return normalizeAttack({ id: uid() });
}

// ---------- Clean-up ----------
// Fill in anything missing and fix anything out of range,
// so old, hand-edited or imported data never breaks the app.

const ATTACK_ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha', 'finesse', 'spell'];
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
    attacks: Array.isArray(c.attacks) ? uniqueIds(c.attacks.filter(isObject).map(normalizeAttack)) : [],
  };
}

function normalizeDamagePart(p) {
  const die = toInt(p.die, 6);
  return {
    count: clamp(toInt(p.count, 1), 1, MAX_DICE),
    die: DIE_SIZES.includes(die) ? die : 6,
    type: DAMAGE_TYPES.includes(p.type) ? p.type : '',
  };
}

function normalizeAttack(a) {
  if (!isObject(a)) a = {};
  const versatileDie = toInt(a.versatileDie);
  return {
    id: a.id == null ? '' : String(a.id),
    name: String(a.name ?? ''),
    hasAttackRoll: a.hasAttackRoll !== false,
    save: AB[a.save] ? a.save : '',
    onSave: a.onSave === 'half' ? 'half' : 'none',
    ability: ATTACK_ABILITIES.includes(a.ability) ? a.ability : 'str',
    proficient: a.proficient !== false,
    toHitBonus: clamp(toInt(a.toHitBonus), -20, 20),
    addAbilityMod: a.addAbilityMod !== false,
    damageBonus: clamp(toInt(a.damageBonus), -50, 50),
    damageBonusLabel: String(a.damageBonusLabel ?? ''),
    cantrip: a.cantrip === true,
    versatileDie: DIE_SIZES.includes(versatileDie) ? versatileDie : 0,
    note: String(a.note ?? ''),
    // An empty list is allowed (an attack that only rolls to hit).
    damage: Array.isArray(a.damage)
      ? a.damage.filter(isObject).map(normalizeDamagePart)
      : [{ count: 1, die: 8, type: 'slashing' }],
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

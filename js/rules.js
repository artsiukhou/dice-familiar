'use strict';
// Rules data: abilities, skills, dice and damage types (5e SRD).

const ABILITIES = [
  { key: 'str', name: 'Strength', abbr: 'STR' },
  { key: 'dex', name: 'Dexterity', abbr: 'DEX' },
  { key: 'con', name: 'Constitution', abbr: 'CON' },
  { key: 'int', name: 'Intelligence', abbr: 'INT' },
  { key: 'wis', name: 'Wisdom', abbr: 'WIS' },
  { key: 'cha', name: 'Charisma', abbr: 'CHA' },
];
const AB = Object.fromEntries(ABILITIES.map(a => [a.key, a]));

const SKILLS = [
  { key: 'acrobatics', name: 'Acrobatics', ability: 'dex' },
  { key: 'animalHandling', name: 'Animal Handling', ability: 'wis' },
  { key: 'arcana', name: 'Arcana', ability: 'int' },
  { key: 'athletics', name: 'Athletics', ability: 'str' },
  { key: 'deception', name: 'Deception', ability: 'cha' },
  { key: 'history', name: 'History', ability: 'int' },
  { key: 'insight', name: 'Insight', ability: 'wis' },
  { key: 'intimidation', name: 'Intimidation', ability: 'cha' },
  { key: 'investigation', name: 'Investigation', ability: 'int' },
  { key: 'medicine', name: 'Medicine', ability: 'wis' },
  { key: 'nature', name: 'Nature', ability: 'int' },
  { key: 'perception', name: 'Perception', ability: 'wis' },
  { key: 'performance', name: 'Performance', ability: 'cha' },
  { key: 'persuasion', name: 'Persuasion', ability: 'cha' },
  { key: 'religion', name: 'Religion', ability: 'int' },
  { key: 'sleightOfHand', name: 'Sleight of Hand', ability: 'dex' },
  { key: 'stealth', name: 'Stealth', ability: 'dex' },
  { key: 'survival', name: 'Survival', ability: 'wis' },
];

const DIE_SIZES = [4, 6, 8, 10, 12, 20];
const QUICK_DICE = [4, 6, 8, 10, 12, 20, 100];
const DAMAGE_TYPES = [
  'acid', 'bludgeoning', 'cold', 'fire', 'force', 'lightning', 'necrotic',
  'piercing', 'poison', 'psychic', 'radiant', 'slashing', 'thunder',
];

// An emoji for each damage type (and healing). Always shown next to the word, never instead of it.
// Colours are in style.css (.dmg-<type>); the three weapon types share one calm grey.
const DAMAGE_EMOJI = {
  acid: '🧪', bludgeoning: '🔨', cold: '❄\uFE0F', fire: '🔥', force: '✨', lightning: '⚡\uFE0F',
  necrotic: '🥀', piercing: '🏹', poison: '☠\uFE0F', psychic: '🧠', radiant: '☀\uFE0F', slashing: '🪓',
  thunder: '💥', healing: '💚',
};

// What a row of dice is for: a damage type, healing, or nothing ('').
const HEALING = 'healing';
const DICE_KINDS = [...DAMAGE_TYPES, HEALING];

'use strict';
// Small helpers: modifiers, formatting, ids, fair dice.

const mod = score => Math.floor((score - 10) / 2);
const profBonus = level => Math.floor((Math.min(20, Math.max(1, level)) - 1) / 4) + 2;
const sign = n => (n < 0 ? '−' : '+') + Math.abs(n);
const spaced = n => (n < 0 ? '− ' : '+ ') + Math.abs(n);
const sum = arr => arr.reduce((s, x) => s + x, 0);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => crypto.randomUUID?.() ??
  Date.now().toString(36) + Math.random().toString(36).slice(2);
const toInt = (v, fallback = 0) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : fallback;
};
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const isObject = x => typeof x === 'object' && x !== null && !Array.isArray(x);

// Fair die roll using the browser's crypto random generator.
function rollDie(sides) {
  const buf = new Uint32Array(1);
  const limit = Math.floor(0x100000000 / sides) * sides;
  do { crypto.getRandomValues(buf); } while (buf[0] >= limit);
  return (buf[0] % sides) + 1;
}

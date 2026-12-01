'use strict';
// Small pieces of HTML shared by the screens and the roll popup.

// "🔥 fire" as a coloured chip. The word is always there, so colour is never the only signal.
function dmgChip(type) {
  if (!type) return '';
  return `<span class="dmg dmg-${esc(type)}"><span aria-hidden="true">${DAMAGE_EMOJI[type] || ''}</span> ${esc(type)}</span>`;
}

// Option text for the damage type picker (options can't be coloured, but emoji work).
const dmgOptionText = type => `${DAMAGE_EMOJI[type] || ''} ${type}`;

// "1d6 + 3 🏹 piercing + 1d4 ☠️ poison" with chips. The fixed bonus goes with the first row.
function diceSummaryHtml(c, r) {
  if (!r.dice.length) return '<span class="muted">no dice</span>';
  const flat = sum(bonusMods(c, r.bonus).map(m => m.value));
  return rollDice(c, r).map((p, i) =>
    `<span class="dmg-part">${p.count}d${p.die}${i === 0 && flat ? ' ' + spaced(flat) : ''} ${dmgChip(p.type)}</span>`
  ).join(' <span class="muted">+</span> ');
}

// The big number on a saved roll's row, and the small word under it.
function rollValue(c, r) {
  if (missingSpellAbility(c, r)) return ['?', 'set spell ability'];
  if (r.hit === 'attack') return [sign(sum(bonusMods(c, r.toHit).map(m => m.value))), 'to hit'];
  if (r.hit === 'save') return [`DC ${rollSaveDC(c, r)}`, `${AB[r.save.ability].abbr} save`];
  const [what] = effectWords(r);
  if (what === 'healing') return ['heal', 'hit points'];
  if (what === 'damage') return ['auto', 'always hits'];
  return ['🎲', 'roll'];
}

// One saved roll as a row: name, dice with chips, value. `tag` is 'button' on the character screen
// and 'div' for the preview in the editor.
function rollRowHtml(c, r, tag = 'button') {
  const [value, label] = rollValue(c, r);
  const tags = [
    r.cantrip ? '<span class="tag">cantrip</span>' : '',
    r.versatileDie ? `<span class="tag">versatile d${r.versatileDie}</span>` : '',
    r.hit === 'save' && r.save.onSave === 'half' ? '<span class="tag">half on save</span>' : '',
  ].join('');
  const attrs = tag === 'button' ? ` data-action="roll" data-roll="${esc(`saved:${r.id}`)}"` : '';
  return `<${tag} class="roll-row saved"${attrs}>
    <span class="name"><b>${esc(r.name || 'Unnamed')}</b>${tags}
      <span class="sub">${diceSummaryHtml(c, r)}</span></span>
    <span class="value">${value}<small>${label}</small></span></${tag}>`;
}

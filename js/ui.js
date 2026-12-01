'use strict';
// Small pieces of HTML shared by the screens and the roll popup.

// "🔥 fire" as a coloured chip. The word is always there, so colour is never the only signal.
function dmgChip(type) {
  if (!type) return '';
  return `<span class="dmg dmg-${esc(type)}"><span aria-hidden="true">${DAMAGE_EMOJI[type] || ''}</span> ${esc(type)}</span>`;
}

// Option text for the damage type picker (options can't be coloured, but emoji work).
const dmgOptionText = type => `${DAMAGE_EMOJI[type] || ''} ${type}`;

// "1d6 + 3 🏹 piercing + 1d4 ☠️ poison" with chips.
function damageSummaryHtml(c, a) {
  if (!a.damage.length) return '<span class="muted">no damage dice</span>';
  const flat = sum(damageMods(c, a).map(m => m.value));
  return attackDice(c, a).map((p, i) =>
    `<span class="dmg-part">${p.count}d${p.die}${i === 0 && flat ? ' ' + spaced(flat) : ''} ${dmgChip(p.type)}</span>`
  ).join(' <span class="muted">+</span> ');
}

// The big number on an attack row, and the small word under it.
function attackValue(c, a) {
  if (missingSpellAbility(c, a)) return ['?', 'set spell ability'];
  if (a.hasAttackRoll) return [sign(sum(attackMods(c, a).map(m => m.value))), 'to hit'];
  if (a.save) return [`DC ${attackSaveDC(c, a)}`, `${AB[a.save].abbr} save`];
  return ['auto', 'always hits'];
}

// One attack as a row: name, damage chips, value. `tag` is 'button' on the character screen
// and 'div' for the preview in the attack editor.
function attackRowHtml(c, a, tag = 'button') {
  const [value, label] = attackValue(c, a);
  const tags = [
    a.cantrip ? '<span class="tag">cantrip</span>' : '',
    a.versatileDie ? `<span class="tag">versatile d${a.versatileDie}</span>` : '',
    a.save && a.onSave === 'half' ? '<span class="tag">half on save</span>' : '',
  ].join('');
  const attrs = tag === 'button' ? ` data-action="roll" data-roll="${esc(`attack:${a.id}`)}"` : '';
  return `<${tag} class="roll-row attack"${attrs}>
    <span class="name"><b>${esc(a.name || 'Unnamed')}</b>${tags}
      <span class="sub">${damageSummaryHtml(c, a)}</span></span>
    <span class="value">${value}<small>${label}</small></span></${tag}>`;
}

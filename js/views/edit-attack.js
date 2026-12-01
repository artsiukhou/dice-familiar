'use strict';
// Create or edit an attack (or start from a common one).
// Most players pick a preset and only touch the name, so rarely used options sit under "More options".

const hitKind = d => (d.hasAttackRoll ? 'roll' : d.save ? 'save' : 'auto');

// The usual "add ability modifier to damage" setting: weapons do, spells and damage-only effects don't.
const usualAddMod = d => d.hasAttackRoll && d.ability !== 'spell';

// Live preview: the attack as it will look on the character screen.
function attackPreviewHtml(c, d) {
  return attackRowHtml(c, normalizeAttack(d), 'div');
}

function attackEditView(c, attackId) {
  const existing = c.attacks.find(a => a.id === attackId);
  if (!draft) draft = existing ? structuredClone(existing) : newAttack();
  const d = draft;
  const cid = encodeURIComponent(c.id);
  const sel = (cond) => (cond ? 'selected' : '');

  const abilityOptions = [
    ['str', 'Strength (most melee weapons)'],
    ['dex', 'Dexterity (ranged weapons)'],
    ['finesse', 'Finesse (higher of STR or DEX)'],
    ['spell', 'Spellcasting ability'],
    ['con', 'Constitution'], ['int', 'Intelligence'], ['wis', 'Wisdom'], ['cha', 'Charisma'],
  ].map(([k, label]) => `<option value="${k}" ${sel(d.ability === k)}>${label}</option>`).join('');

  const hitOptions = [['roll', 'Attack roll'], ['save', 'Target saves'], ['auto', 'Always hits']]
    .map(([k, label]) => `<label class="${hitKind(d) === k ? 'on' : ''}">
      <input type="radio" name="hit" value="${k}" data-hit ${hitKind(d) === k ? 'checked' : ''}>${label}</label>`).join('');

  const preset = pickedPreset === null ? null : PRESETS[pickedPreset];
  const presetHint = !preset ? '' : [
    preset.note,
    preset.cantrip ? `Cantrip: the damage dice grow by themselves at levels 5, 11 and 17 ` +
      `(${damageSummary(c, normalizeAttack(d))} at level ${c.level}).` : '',
    preset.spell ? '' : 'Untick "Proficient" under More options if your class isn\'t trained with this weapon.',
    'You can still change anything below.',
  ].filter(Boolean).join(' ');

  const parts = d.damage.map((p, i) => `
    <div class="part-row">
      <input type="number" inputmode="numeric" min="1" max="40" value="${p.count}"
        data-path="damage.${i}.count" data-int aria-label="Number of dice">
      <select data-path="damage.${i}.die" data-int aria-label="Die">
        ${DIE_SIZES.map(s => `<option value="${s}" ${sel(p.die === s)}>d${s}</option>`).join('')}
      </select>
      <select data-path="damage.${i}.type" aria-label="Damage type">
        <option value="">(no type)</option>
        ${DAMAGE_TYPES.map(t => `<option value="${t}" ${sel(p.type === t)}>${dmgOptionText(t)}</option>`).join('')}
      </select>
      <button data-action="remove-part" data-index="${i}" aria-label="Remove">✕</button>
    </div>`).join('');

  // Open "More options" when something in it is set to an unusual value, so nothing set is ever hidden.
  const isSpell = d.ability === 'spell';
  const unusual = d.toHitBonus || d.damageBonus || (!d.proficient && !isSpell && d.hasAttackRoll) ||
    d.addAbilityMod !== usualAddMod(d);

  return `
    <div class="top">
      <a class="back" href="#/c/${cid}">‹ Cancel</a>
    </div>
    <h1>${existing ? 'Edit attack' : 'New attack'}</h1>

    ${existing ? '' : `
    <label for="preset">Start from a common weapon or spell</label>
    <select id="preset">
      <option value="">Custom (fill in below)</option>
      ${['Weapons', 'Spells'].map(g => `<optgroup label="${g}">${PRESETS.map((p, i) => p.group === g
        ? `<option value="${i}" ${sel(pickedPreset === i)}>${esc(p.name)}</option>` : '').join('')}</optgroup>`).join('')}
    </select>
    ${presetHint ? `<div class="hint" style="margin-top:8px">${esc(presetHint)}</div>` : `
    <div class="hint" style="margin-top:8px">Example: a +3 blade that deals 2d6 slashing and 1d4 poison.
      Add two damage rows (2d6 slashing, 1d4 poison) and put 3 in both bonus fields under More options.</div>`}`}

    <label for="aname">Name</label>
    <input id="aname" type="text" value="${esc(d.name)}" data-path="name" placeholder="e.g. Longsword, Fire Bolt">

    <label>How does it hit?</label>
    <div class="segmented radios">${hitOptions}</div>

    <label for="aability">Ability used</label>
    <select id="aability" data-path="ability" data-rerender>${abilityOptions}</select>
    ${missingSpellAbility(c, d) ? `<div class="hint warn" style="margin-top:8px">${esc(c.name || 'This character')}
      has no spellcasting ability yet, so the numbers would be wrong. Set it with Edit on the character screen.</div>` : ''}

    ${hitKind(d) === 'save' ? `
    <div class="grid-2">
      <div>
        <label for="asave">Target saves with</label>
        <select id="asave" data-path="save" data-rerender>
          ${ABILITIES.map(a => `<option value="${a.key}" ${sel(d.save === a.key)}>${a.name}</option>`).join('')}
        </select>
      </div>
      <div>
        <label for="onsave">On a successful save</label>
        <select id="onsave" data-path="onSave">
          <option value="none" ${sel(d.onSave === 'none')}>No damage</option>
          <option value="half" ${sel(d.onSave === 'half')}>Half damage</option>
        </select>
      </div>
    </div>
    <p class="muted small">The DC is 8 + your proficiency bonus + the ability modifier above.</p>` : ''}

    <h2>Damage</h2>
    ${d.damage.length ? '<div class="part-row part-head"><span>Count</span><span>Die</span><span>Type</span><span></span></div>' : ''}
    ${parts || '<p class="muted">No damage dice.</p>'}
    ${d.damage.length > 1 ? '<p class="muted small">Put the main damage (the weapon\'s own) in the first row: your modifiers are added to it.</p>' : ''}
    <button class="small" data-action="add-part">+ Add damage dice</button>

    <details class="more" id="more" ${moreOpen || unusual ? 'open' : ''}>
      <summary>More options</summary>
      ${d.hasAttackRoll && !isSpell ? `
      <label class="inline"><input type="checkbox" data-path="proficient" ${d.proficient ? 'checked' : ''}>
        Proficient with this weapon (adds proficiency bonus to hit)</label>` : ''}
      ${d.hasAttackRoll ? `
      <label for="tohit">Extra to-hit bonus</label>
      <input id="tohit" type="number" value="${d.toHitBonus}" data-path="toHitBonus" data-int>
      <p class="muted small">For a +1/+2/+3 magic weapon, enter that number.</p>` : ''}
      <label class="inline"><input type="checkbox" data-path="addAbilityMod" ${d.addAbilityMod ? 'checked' : ''}>
        Add ability modifier to damage (usual for weapons, not for most spells)</label>
      <label for="dmgbonus">Extra damage bonus</label>
      <input id="dmgbonus" type="number" value="${d.damageBonus}" data-path="damageBonus" data-int>
      <label class="inline"><input type="checkbox" data-path="cantrip" ${d.cantrip ? 'checked' : ''}>
        Cantrip: the dice grow by themselves at levels 5, 11 and 17 (enter the level 1 dice above)</label>
      <label for="versatile">Versatile weapon: damage die in two hands</label>
      <select id="versatile" data-path="versatileDie" data-int>
        <option value="0" ${sel(!d.versatileDie)}>Not versatile</option>
        ${DIE_SIZES.map(s => `<option value="${s}" ${sel(d.versatileDie === s)}>d${s}</option>`).join('')}
      </select>
    </details>

    <label for="anote">Notes (shown when you roll)</label>
    <textarea id="anote" rows="2" data-path="note" placeholder="e.g. range, special effects">${esc(d.note)}</textarea>

    <h2>Preview</h2>
    <div class="list" id="attack-preview">${attackPreviewHtml(c, d)}</div>

    <div class="actions sticky">
      <button class="primary" data-action="save-attack">Save</button>
    </div>
    ${existing ? '<div class="danger-zone"><button class="danger" data-action="delete-attack">Delete this attack</button></div>' : ''}`;
}

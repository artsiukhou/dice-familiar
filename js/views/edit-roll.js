'use strict';
// Create or edit a saved roll: a weapon, a spell, a heal, anything the player wants one tap away.
// Built like a constructor: what happens first (attack roll, target saves, or nothing),
// which dice, and what to add (tap STR, prof, level... to add them).
// Most players pick a common weapon or spell instead and only touch the name.

// Live preview: the roll as it will look on the character screen.
function rollPreviewHtml(c, d) {
  return rollRowHtml(c, normalizeRoll(d), 'div');
}

// Tap-to-add chips for one bonus (`target` is 'toHit' or 'bonus'), each showing its value for this character.
function bonusPickerHtml(c, b, target) {
  const chip = (term, label, value, on) => `<button class="chip${on ? ' on' : ''}" data-action="term"
    data-target="${target}" data-term="${term}" aria-pressed="${on}">${label}<small>${value}</small></button>`;
  const abValue = k => sign(mod(c.abilities[resolveAbility(c, k)]));
  const chips = [
    ...ABILITIES.map(a => chip(a.key, a.abbr, abValue(a.key), b.ab.includes(a.key))),
    chip('spell', c.spellAbility ? `Spell (${AB[c.spellAbility].abbr})` : 'Spell ability',
      c.spellAbility ? abValue('spell') : '?', b.ab.includes('spell')),
    chip('finesse', 'Best of STR/DEX', abValue('finesse'), b.ab.includes('finesse')),
    chip('prof', 'Proficiency', sign(profBonus(c.level)), b.prof),
    chip('level', 'Level', sign(c.level), b.level),
  ].join('');
  return `<div class="chips">${chips}</div>
    <div class="flat-row">
      <label for="${target}-flat">Extra number</label>
      <input id="${target}-flat" type="number" inputmode="numeric" value="${b.flat}" data-path="${target}.flat" data-int>
      <span class="muted small">e.g. +1 for a magic weapon</span>
    </div>`;
}

function rollEditView(c, rollId) {
  const existing = c.rolls.find(r => r.id === rollId);
  if (!draft) draft = existing ? structuredClone(existing) : newRoll();
  const d = draft;
  const cid = encodeURIComponent(c.id);
  const sel = (cond) => (cond ? 'selected' : '');
  const [what] = effectWords(normalizeRoll(d));

  const hitOptions = [['attack', 'Attack roll'], ['save', 'Target saves'], ['none', 'Nothing']]
    .map(([k, label]) => `<label class="${d.hit === k ? 'on' : ''}">
      <input type="radio" name="hit" value="${k}" data-hit ${d.hit === k ? 'checked' : ''}>${label}</label>`).join('');

  const preset = pickedPreset === null ? null : PRESETS[pickedPreset];
  const presetHint = !preset ? '' : [
    preset.note,
    preset.cantrip ? `Cantrip: the dice grow by themselves at levels 5, 11 and 17.` : '',
    preset.spell ? '' : 'Untap Proficiency under the attack roll if your class isn\'t trained with this weapon.',
    'You can still change anything below.',
  ].filter(Boolean).join(' ');

  const rows = d.dice.map((p, i) => `
    <div class="part-row">
      <input type="number" inputmode="numeric" min="1" max="40" value="${p.count}"
        data-path="dice.${i}.count" data-int aria-label="Number of dice">
      <select data-path="dice.${i}.die" data-int aria-label="Die">
        ${DIE_SIZES.map(s => `<option value="${s}" ${sel(p.die === s)}>d${s}</option>`).join('')}
      </select>
      <select data-path="dice.${i}.type" data-rerender aria-label="What it is">
        <option value="">(nothing)</option>
        <option value="${HEALING}" ${sel(p.type === HEALING)}>${dmgOptionText(HEALING)}</option>
        <optgroup label="Damage">
        ${DAMAGE_TYPES.map(t => `<option value="${t}" ${sel(p.type === t)}>${dmgOptionText(t)}</option>`).join('')}
        </optgroup>
      </select>
      <button data-action="remove-part" data-index="${i}" aria-label="Remove">✕</button>
    </div>`).join('');

  const spellWarning = missingSpellAbility(c, normalizeRoll(d))
    ? `<div class="hint warn">${esc(c.name || 'This character')} has no spellcasting ability yet, so the numbers
      would be wrong. Set it with Edit on the character screen.</div>` : '';

  return `
    <div class="top">
      <a class="back" href="#/c/${cid}">‹ Cancel</a>
    </div>
    <h1>${existing ? 'Edit roll' : 'New roll'}</h1>

    ${existing ? '' : `
    <label for="preset">Start from a common weapon or spell</label>
    <select id="preset">
      <option value="">Build your own (below)</option>
      ${PRESET_GROUPS.map(g => `<optgroup label="${g}">${PRESETS.map((p, i) => p.group === g
        ? `<option value="${i}" ${sel(pickedPreset === i)}>${esc(p.name)}</option>` : '').join('')}</optgroup>`).join('')}
    </select>
    <div class="hint" style="margin-top:8px">${presetHint ? esc(presetHint) : `Build any roll: for example
      2d4 healing + WIS + Proficiency, or 1d8 slashing + STR with an attack roll first.`}</div>`}

    <label for="aname">Name</label>
    <input id="aname" type="text" value="${esc(d.name)}" data-path="name" placeholder="e.g. Longsword, Cure Wounds">

    <h2>What happens first</h2>
    <div class="segmented radios">${hitOptions}</div>
    ${d.hit === 'attack' ? `
    <p class="muted small">Roll a d20 to hit, adding (usually the weapon's ability and Proficiency;
      for spells, Spell and Proficiency):</p>
    ${bonusPickerHtml(c, d.toHit, 'toHit')}` : ''}
    ${d.hit === 'save' ? `
    <div class="grid-2">
      <div>
        <label for="asave">Target saves with</label>
        <select id="asave" data-path="save.ability" data-rerender>
          ${ABILITIES.map(a => `<option value="${a.key}" ${sel(d.save.ability === a.key)}>${a.name}</option>`).join('')}
        </select>
      </div>
      <div>
        <label for="onsave">If it succeeds</label>
        <select id="onsave" data-path="save.onSave" data-rerender>
          <option value="none" ${sel(d.save.onSave === 'none')}>Nothing happens</option>
          <option value="half" ${sel(d.save.onSave === 'half')}>Half damage</option>
        </select>
      </div>
    </div>
    <label for="dcab">Your DC uses</label>
    <select id="dcab" data-path="save.dc" data-rerender>
      ${BONUS_ABILITIES.map(k => `<option value="${k}" ${sel(d.save.dc === k)}>${k === 'spell' ? 'Spellcasting ability'
        : k === 'finesse' ? 'Best of STR/DEX' : AB[k].name}</option>`).join('')}
    </select>
    <p class="muted small">DC ${rollSaveDC(c, normalizeRoll(d))}: 8 + proficiency bonus + that ability's modifier.</p>` : ''}
    ${d.hit === 'none' ? '<p class="muted small">No attack roll and no save: tapping it rolls the dice below.</p>' : ''}

    <h2>Dice</h2>
    ${d.dice.length ? '<div class="part-row part-head"><span>Count</span><span>Die</span><span>What for</span><span></span></div>' : ''}
    ${rows || '<p class="muted">No dice.</p>'}
    <button class="small" data-action="add-part">+ Add dice</button>

    <h2>Add to the ${what === 'roll' ? 'total' : what}</h2>
    ${bonusPickerHtml(c, d.bonus, 'bonus')}
    ${spellWarning}

    <details class="more" id="more" ${moreOpen || d.cantrip || d.versatileDie ? 'open' : ''}>
      <summary>More options</summary>
      <label class="inline"><input type="checkbox" data-path="cantrip" ${d.cantrip ? 'checked' : ''}>
        Cantrip: the dice grow by themselves at levels 5, 11 and 17 (enter the level 1 dice above)</label>
      <label for="versatile">Versatile weapon: first row's die in two hands</label>
      <select id="versatile" data-path="versatileDie" data-int>
        <option value="0" ${sel(!d.versatileDie)}>Not versatile</option>
        ${DIE_SIZES.map(s => `<option value="${s}" ${sel(d.versatileDie === s)}>d${s}</option>`).join('')}
      </select>
    </details>

    <label for="anote">Notes (shown when you roll)</label>
    <textarea id="anote" rows="2" data-path="note" placeholder="e.g. range, special effects">${esc(d.note)}</textarea>

    <h2>Preview</h2>
    <div class="list" id="roll-preview">${rollPreviewHtml(c, d)}</div>

    <div class="actions sticky">
      <button class="primary" data-action="save-roll">Save</button>
    </div>
    ${existing ? '<div class="danger-zone"><button class="danger" data-action="delete-roll">Delete this roll</button></div>' : ''}`;
}

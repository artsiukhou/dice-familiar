'use strict';
// Create or edit a character.

function editView(c) {
  if (!draft) draft = c ? structuredClone(c) : newCharacter();
  const d = draft;
  const isNew = !c;

  const abilityInputs = ABILITIES.map(a => `
    <div>
      <label for="ab-${a.key}">${a.abbr} <span class="muted">${sign(mod(d.abilities[a.key]))}</span></label>
      <input id="ab-${a.key}" type="number" inputmode="numeric" min="1" max="30"
        value="${d.abilities[a.key]}" data-path="abilities.${a.key}" data-int>
    </div>`).join('');

  const saveChecks = ABILITIES.map(a => `
    <label class="inline"><input type="checkbox" data-save="${a.key}" ${d.saves.includes(a.key) ? 'checked' : ''}>
      ${a.name}</label>`).join('');

  // One tap per skill: — / Prof / Exp (radio buttons, no dropdown).
  const skillRows = SKILLS.map(s => {
    const lvl = d.skills[s.key] || 0;
    const opt = (v, label, title) => `<label class="${lvl === v ? 'on' : ''}" title="${title}">
      <input type="radio" name="skill-${s.key}" value="${v}" data-skill="${s.key}" ${lvl === v ? 'checked' : ''}>${label}</label>`;
    return `<div class="skill-row">
      <span>${s.name} <span class="muted small">${AB[s.ability].abbr}</span></span>
      <span class="seg3" role="radiogroup" aria-label="${s.name}">
        ${opt(0, '—', 'Not proficient')}${opt(1, 'Prof', 'Proficient')}${opt(2, 'Exp', 'Expertise')}
      </span></div>`;
  }).join('');

  return `
    <div class="top">
      <a class="back" href="${isNew ? '#/' : `#/c/${encodeURIComponent(d.id)}`}">‹ Cancel</a>
    </div>
    <h1>${isNew ? 'New character' : 'Edit character'}</h1>

    <label for="name">Name</label>
    <input id="name" type="text" value="${esc(d.name)}" data-path="name" placeholder="e.g. Tilda Brightwood">

    <label for="level">Level</label>
    <input id="level" type="number" inputmode="numeric" min="1" max="20" value="${d.level}" data-path="level" data-int>
    <p class="muted small">Your proficiency bonus is worked out from your level.</p>

    <h2>Ability scores</h2>
    <div class="grid-3">${abilityInputs}</div>

    <h2>Saving throw proficiencies</h2>
    <p class="muted small">Your class gives you two. Check your character sheet.</p>
    <div class="check-grid">${saveChecks}</div>

    <h2>Skills</h2>
    <div class="list skill-list">${skillRows}</div>

    <h2>Spellcasting</h2>
    <label for="spell">Spellcasting ability</label>
    <select id="spell" data-path="spellAbility">
      <option value="">None (not a spellcaster)</option>
      ${ABILITIES.map(a => `<option value="${a.key}" ${d.spellAbility === a.key ? 'selected' : ''}>${a.name}</option>`).join('')}
    </select>
    <p class="muted small">Wizards use Intelligence. Clerics, druids and rangers use Wisdom. Bards, paladins, sorcerers and warlocks use Charisma.</p>

    <h2>Extras</h2>
    <label class="inline"><input type="checkbox" data-path="jackOfAllTrades" ${d.jackOfAllTrades ? 'checked' : ''}>
      Jack of All Trades (bards from level 2): add half your proficiency bonus to ability checks you are not proficient in, including initiative</label>
    <label for="initbonus">Extra initiative bonus</label>
    <input id="initbonus" type="number" value="${d.initiativeBonus}" data-path="initiativeBonus" data-int>
    <p class="muted small">For example +5 from the Alert feat. Leave 0 if you don't have one.</p>

    <div class="actions sticky">
      <button class="primary" data-action="save-character">Save</button>
    </div>
    ${isNew ? '' : '<div class="danger-zone"><button class="danger" data-action="delete-character">Delete this character</button></div>'}`;
}

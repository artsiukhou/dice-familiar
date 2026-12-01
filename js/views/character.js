'use strict';
// Character screen: every roll as a button.
// Abilities (each check with its save under it, like a paper sheet) always on top,
// then two tabs: Rolls (combat basics and saved rolls) and Skills.
// Wide screens show both panels side by side instead of tabs.

const specTotal = spec => sign(sum(spec.mods.map(m => m.value)));

// "Level 5 · Prof +3 · Spell DC 14"
function statLine(c) {
  const parts = [`Level ${c.level}`, `Prof ${sign(profBonus(c.level))}`];
  if (c.spellAbility) parts.push(`Spell DC ${8 + profBonus(c.level) + mod(c.abilities[c.spellAbility])}`);
  return parts.join(' · ');
}

function rollTile(rollKey, label, value) {
  return `<button class="tile" data-action="roll" data-roll="${esc(rollKey)}">
    <span class="abbr">${label}</span><strong>${value}</strong></button>`;
}

const PROF_MARK = {
  1: '<span class="mark" aria-label="proficient">●</span>',
  2: '<span class="mark" aria-label="expertise">●●</span>',
};

function characterView(c) {
  const cid = encodeURIComponent(c.id);

  const basicTiles = [
    rollTile('initiative', 'Initiative', specTotal(initiativeSpec(c))),
    c.spellAbility ? rollTile('spell', 'Spell attack', specTotal(spellAttackSpec(c))) : '',
    rollTile('death', 'Death save', 'd20'),
  ].join('');

  const saved = c.rolls.map(r => rollRowHtml(c, r)).join('');

  // Row 1: ability tiles (tap = ability check). Row 2: the matching saving throw.
  const abilityCols = ABILITIES.map(a => {
    const prof = c.saves.includes(a.key);
    return `<div class="ab-col">
      <button class="ab-check" data-action="roll" data-roll="check:${a.key}" aria-label="${a.name} check">
        <span class="abbr">${a.abbr}</span>
        <strong>${specTotal(checkSpec(c, a.key))}</strong>
        <small>${c.abilities[a.key]}</small></button>
      <button class="ab-save${prof ? ' prof' : ''}" data-action="roll" data-roll="save:${a.key}"
        aria-label="${a.name} saving throw${prof ? ', proficient' : ''}">
        <span class="abbr">Save</span>
        <span class="value">${prof ? '<span class="mark" aria-hidden="true">●</span>' : ''}${specTotal(saveSpec(c, a.key))}</span></button>
    </div>`;
  }).join('');

  const skills = SKILLS.map(s => {
    const lvl = c.skills[s.key] || 0;
    return `<button class="roll-row${lvl ? ' prof' : ''}" data-action="roll" data-roll="skill:${s.key}">
      <span class="name">${s.name} <span class="skill-ab">(${AB[s.ability].abbr})</span> ${PROF_MARK[lvl] || ''}</span>
      <span class="value">${specTotal(skillSpec(c, s))}</span></button>`;
  }).join('');

  return `
    <div class="top">
      <a class="back" href="#/">‹ Characters</a>
      <span class="top-actions">
        <a class="button small" href="#/c/${cid}/quick">🎲 Quick roll</a>
        <a class="button small" href="#/c/${cid}/edit">Edit</a>
      </span>
    </div>
    <h1>${esc(c.name || 'Unnamed')}</h1>
    <p class="muted">${statLine(c)}</p>

    <h2 id="sec-abilities">Abilities</h2>
    <div class="ab-grid">${abilityCols}</div>
    <p class="muted small">Tap an ability for a check, or the save under it.
      ${PROF_MARK[1]} proficient save.${c.jackOfAllTrades ? ' Checks include Jack of All Trades.' : ''}</p>

    <div class="tabs" role="tablist" aria-label="Rolls">
      ${[['rolls', 'Rolls'], ['skills', 'Skills']].map(([k, label]) => `
        <button role="tab" id="tab-${k}" aria-controls="panel-${k}" aria-selected="${charTab === k}"
          class="${charTab === k ? 'on' : ''}" data-action="tab" data-tab="${k}">${label}</button>`).join('')}
    </div>

    <div class="char-grid" data-tab="${charTab}">
      <div class="panel" id="panel-rolls" role="tabpanel" aria-labelledby="tab-rolls">
        <h2 id="sec-rolls">Rolls</h2>
        <div class="tiles">${basicTiles}</div>
        <div class="list saved-rolls">${saved}
          <a class="add-row" href="#/c/${cid}/roll/new">+ Add a weapon, spell or other roll</a>
        </div>
        ${c.rolls.length ? '<p class="muted small">Tap one to roll it. To change it, tap the pencil in its popup.</p>' : ''}
      </div>
      <div class="panel" id="panel-skills" role="tabpanel" aria-labelledby="tab-skills">
        <h2 id="sec-skills">Skills</h2>
        <div class="skills">${skills}</div>
        <p class="muted small">${PROF_MARK[1]} proficient · ${PROF_MARK[2]} expertise</p>
      </div>
    </div>`;
}

'use strict';
// Home (pick or create a character), Settings, and Quick roll (opened from a character).

function homeView() {
  const chars = store.characters;
  const list = chars.length
    ? `<div class="list">${chars.map(c => `
        <a class="card-link" href="#/c/${encodeURIComponent(c.id)}">
          <span><b>${esc(c.name || 'Unnamed')}</b></span>
          <span class="muted">${statLine(c)} ›</span>
        </a>`).join('')}</div>`
    : '<p class="muted">No characters yet. Tap + to create your own, or try an example below.</p>';

  // Example characters: shown up front for a new player, folded away once they have characters.
  const samples = SAMPLES.map((s, i) => `
    <button class="card-link" data-action="add-sample" data-index="${i}">
      <span><b>${esc(s.name)}</b><span class="muted small">${esc(s.blurb)}</span></span><span class="muted">›</span>
    </button>`).join('');
  const examples = chars.length
    ? `<details class="more examples"><summary>Add an example character</summary>
        <div class="list">${samples}</div></details>`
    : `<h2>Try an example</h2>
      <p class="muted small">Ready-made characters with their weapons and spells. Tap one, then tap any roll.</p>
      <div class="list">${samples}</div>`;

  return `
    <div class="title-row">
      <h1>Dice Familiar</h1>
      <a class="icon-link" href="#/settings" aria-label="Settings" title="Settings">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
      </a>
    </div>
    <p class="muted">Every roll your character makes, one tap away.</p>
    <div class="section-head">
      <h2>Characters</h2>
      <a class="button small add-btn" href="#/new" aria-label="New character" title="New character">+</a>
    </div>
    ${list}
    ${examples}`;
}

function settingsView() {
  return `
    <div class="top"><a class="back" href="#/">‹ Back</a></div>
    <h1>Settings</h1>
    <h2>Backup</h2>
    <p class="muted small">Characters are saved on this device only. Export a backup now and then.</p>
    <div class="row">
      <button data-action="export">Export</button>
      <button data-action="import">Import</button>
    </div>
    <input type="file" id="import-file" accept="application/json,.json" hidden>

    <h2>Credits</h2>
    <p class="muted small">This work includes material taken from the System Reference Document 5.1
      ("SRD 5.1") by Wizards of the Coast LLC and available at
      <a href="https://dnd.wizards.com/resources/systems-reference-document">dnd.wizards.com/resources/systems-reference-document</a>.
      The SRD 5.1 is licensed under the
      <a href="https://creativecommons.org/licenses/by/4.0/legalcode">Creative Commons Attribution 4.0 International License</a>.</p>`;
}

function quickRollView(c) {
  const total = sum(Object.values(quick.pool));
  const buttons = QUICK_DICE.map(s => `
    <button class="${quick.pool[s] ? 'on' : ''}" data-action="add-die" data-die="${s}">
      <b>d${s}</b><span class="count">${quick.pool[s] ? '×' + quick.pool[s] : ''}</span>
    </button>`).join('');
  const desc = QUICK_DICE.filter(s => quick.pool[s]).map(s => `${quick.pool[s]}d${s}`).join(' + ') +
    (quick.bonus ? ' ' + spaced(quick.bonus) : '');

  return `
    <div class="top"><a class="back" href="#/c/${encodeURIComponent(c.id)}">‹ ${esc(c.name || 'Back')}</a></div>
    <h1>Quick roll</h1>
    <h2>d20 roll</h2>
    <button class="big" data-action="quick-d20">Roll a d20</button>

    <h2>Pick dice</h2>
    <div class="dice-grid">${buttons}</div>
    <h2>Modifier</h2>
    <div class="stepper">
      <button data-action="bonus" data-delta="-1">−</button>
      <strong>${sign(quick.bonus)}</strong>
      <button data-action="bonus" data-delta="1">+</button>
    </div>
    <div class="actions">
      <button class="primary" data-action="quick-roll" ${total ? '' : 'disabled'}>
        ${total ? `Roll ${esc(desc)}` : 'Pick some dice'}</button>
      <button data-action="quick-clear">Clear</button>
    </div>`;
}

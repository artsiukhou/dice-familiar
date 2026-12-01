'use strict';
// The roll popup. Tapping a roll rolls it straight away: the popup opens with the result
// (the number to tell the DM). Advantage, disadvantage and critical hits adjust that roll
// in place. How the roll works is one tap away, folded under the result.

const dialog = document.getElementById('sheet');
let sheet = null;        // { spec, roll, character }
let howToOpen = false;   // keep "How to roll" open for players who like to follow along

function openSheet(spec, character = null) {
  spec.mode = spec.mode || 'normal';
  sheet = { spec, roll: rollSpec(spec), character };
  renderSheet();
  if (!dialog.open) dialog.showModal();
}

dialog.addEventListener('close', () => { sheet = null; });
dialog.addEventListener('toggle', e => { if (e.target.id === 'howto') howToOpen = e.target.open; }, true);
dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });

const diceCount = (spec, p) => p.count * (spec.crit ? 2 : 1);

function formulaText(spec) {
  const modTotal = sum(spec.mods.map(m => m.value));
  const base = spec.kind === 'd20' ? 'd20' : spec.dice.map(p => `${diceCount(spec, p)}d${p.die}`).join(' + ');
  return base ? base + (modTotal ? ' ' + spaced(modTotal) : '') : String(Math.max(0, modTotal));
}

function stepsHtml(spec) {
  const steps = [];
  if (spec.kind === 'd20') {
    if (spec.mode === 'advantage') steps.push('Roll <b>two d20s</b> and keep the <b>higher</b> one (advantage).');
    else if (spec.mode === 'disadvantage') steps.push('Roll <b>two d20s</b> and keep the <b>lower</b> one (disadvantage).');
    else steps.push('Roll <b>one d20</b>.');
  } else {
    if (!spec.dice.length) steps.push('There are no dice to roll. Tap the pencil to add some.');
    for (const p of spec.dice) {
      const what = !p.type ? '' : p.type === HEALING ? ` for ${dmgChip(p.type)}` : ` for ${dmgChip(p.type)} damage`;
      steps.push(`Roll <b>${diceCount(spec, p)}d${p.die}</b>${what}` +
        (spec.crit ? ' (dice doubled for a critical hit)' : '') + '.');
    }
  }
  for (const m of spec.mods) steps.push(`Add <b>${sign(m.value)}</b> (${esc(m.label)}).`);
  if (spec.kind === 'd20' && !spec.mods.length) steps.push('Don\'t add anything.');
  if (spec.kind === 'damage') steps.push('Add it all up.');

  return `
    <ol>${steps.map(s => `<li>${s}</li>`).join('')}</ol>
    ${spec.hint ? `<p class="muted small">${esc(spec.hint)}</p>` : ''}
    ${spec.note ? `<p class="muted small">${esc(spec.note)}</p>` : ''}`;
}

function resultHtml(spec, roll, optionsHtml = '') {
  const score = scoreRoll(spec, roll);
  // While new dice are still rolling, hide everything that would give the result away.
  const rolling = roll.dice.some(d => d.fresh);
  const diceHtml = roll.dice.map((d, i) => {
    let cls = '';
    if (d.fresh) cls = 'rolling';
    else if (!rolling && spec.kind === 'd20' && roll.dice.length > 1) cls = i === score.kept ? 'kept' : 'dropped';
    return `<button class="die ${cls}" data-action="reroll" data-index="${i}">
      <span class="face" data-die="${d.die}">${d.fresh ? '?' : d.value}</span><small>d${d.die}</small>${d.type ? `<small class="die-type dmg-${esc(d.type)}" title="${esc(d.type)}">${DAMAGE_EMOJI[d.type] || ''}</small>` : ''}
      ${d.die === 20 && spec.kind === 'd20' ? `<small class="kept-label">${cls === 'kept' ? 'kept' : ''}</small>` : ''}</button>`;
  }).join('');

  // The sum under the result, with what each number is: "5 + 0 (STR) + 2 (prof) = 7".
  const modsText = spec.mods.map(m => `${spaced(m.value)}${m.short ? ` <span class="why">(${esc(m.short)})</span>` : ''}`);
  const notes = [];
  let math = '';
  let split = '';
  if (spec.kind === 'd20') {
    math = [score.natural, ...modsText].join(' ') + ` = ${score.total}`;
    if (spec.death) {
      if (score.natural === 20) notes.push(['good', 'Natural 20! You regain 1 hit point.']);
      else if (score.natural === 1) notes.push(['bad', 'Natural 1: two failures.']);
      else if (score.natural >= 10) notes.push(['good', 'Success.']);
      else notes.push(['bad', 'Failure.']);
    } else if (score.natural === 20) {
      notes.push(['good', spec.rollId ? 'Natural 20: critical hit!' : 'Natural 20!']);
    } else if (score.natural === 1) {
      notes.push(['bad', spec.rollId ? 'Natural 1: automatic miss.' : 'Natural 1.']);
    }
  } else {
    const diceSum = sum(roll.dice.map(d => d.value));
    if (spec.mods.length) math = [`${diceSum} <span class="why">(dice)</span>`, ...modsText].join(' ') + ` = ${score.total}`;
    // The total by damage type (or healing), when there are types.
    const parts = Object.entries(score.byType);
    if (parts.some(([t]) => t)) split = parts.map(([t, v]) => `${v} ${t ? dmgChip(t) : 'untyped'}`).join(' · ');
  }

  const label = spec.kind === 'damage' ? spec.resultLabel || 'total' : spec.rollId ? 'to hit' : spec.death ? '' : 'total';
  const halfLine = spec.onSave === 'half'
    ? `<p class="half">Targets that succeed on the save take <b>${Math.floor(score.total / 2)}</b> (half, rounded down).</p>`
    : '';

  // After an attack roll: hit or miss? A natural 1 always misses, so Hit is disabled then.
  // Same buttons every time, so the popup never changes size between rolls.
  let buttons = '';
  if (spec.kind === 'd20' && spec.rollId && spec.hasDamage) {
    const nat1 = score.natural === 1;
    buttons = `<div class="hit-miss">
        <button class="primary" data-action="to-damage" data-crit="${score.natural === 20}" ${nat1 ? 'disabled' : ''}>
          ${score.natural === 20 ? 'Critical hit! Roll damage' : 'Hit? Roll damage'}</button>
        <button data-action="close-sheet">Missed</button>
      </div>`;
  }

  return `
    <section class="result${rolling ? ' is-rolling' : ''}">
      <div class="settled">
        <div class="total">${rolling ? '…' : score.total}</div>
        ${label ? `<div class="total-label">${label}</div>` : ''}
        ${math ? `<p class="math">${math}</p>` : ''}
        ${split ? `<p class="math">${split}</p>` : ''}
        ${halfLine}
        <p class="note ${notes[0]?.[0] || ''}">${notes[0]?.[1] || ''}</p>
      </div>
      <div class="dice">${diceHtml}</div>
      ${optionsHtml}
      <div class="settled">${buttons}</div>
    </section>`;
}

function renderSheet() {
  if (!sheet) return;
  const { spec, roll, character } = sheet;
  // Small toggle pills under the dice: quiet until needed. Tapping one adjusts the roll in place
  // (advantage adds only the second d20, a crit only the extra dice); tapping it again undoes it.
  const pill = (action, key, on, label, title) =>
    `<button class="pill${on ? ' on' : ''}" data-action="${action}" ${key}="${on ? 'false' : 'true'}"
      aria-pressed="${on}" title="${title}">${label}</button>`;
  const options = [];
  if (spec.kind === 'd20') {
    for (const [k, label, title] of [
      ['advantage', '▲ Advantage', 'Roll a second d20 and keep the higher'],
      ['disadvantage', '▼ Disadvantage', 'Roll a second d20 and keep the lower'],
    ]) {
      const on = spec.mode === k;
      options.push(`<button class="pill${on ? ' on' : ''}" data-action="mode" data-mode="${on ? 'normal' : k}"
        aria-pressed="${on}" title="${title}">${label}</button>`);
    }
  }
  // Only attacks that roll to hit can crit (not Fireball, Magic Missile and the like).
  if (spec.kind === 'damage' && spec.canCrit) {
    options.push(pill('crit', 'data-on', !!spec.crit, '💥 Critical hit', 'Roll all damage dice twice'));
  }
  if (spec.kind === 'damage' && spec.versatileDie) {
    options.push(pill('two-handed', 'data-on', !!spec.twoHanded, `✋ Two hands (d${spec.versatileDie})`,
      'Versatile weapon held in two hands'));
  }
  const optionsHtml = options.length ? `<div class="pills">${options.join('')}</div>` : '';
  const tellDM = spec.tellDM
    ? `<div class="tell-dm">Tell the DM: <b>${esc(spec.tellDM)}</b></div>` : '';
  // Header icons: edit (saved rolls only) and close.
  const PENCIL = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/>' +
    '<path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>';
  const editLink = spec.rollId && character
    ? `<a class="icon-btn" href="#/c/${encodeURIComponent(character.id)}/roll/${encodeURIComponent(spec.rollId)}"
        aria-label="Edit this roll" title="Edit this roll">${PENCIL}</a>`
    : '';

  dialog.innerHTML = `<div class="sheet-body">
    <div class="sheet-head">
      <h2 tabindex="-1" autofocus>${spec.badge ? `<span class="badge">${spec.badge}</span>` : ''}${esc(spec.title)}</h2>
      <span class="head-icons">${editLink}
        <button class="icon-btn" data-action="close-sheet" aria-label="Close" title="Close">✕</button></span>
    </div>
    ${tellDM}
    ${roll ? resultHtml(spec, roll, optionsHtml) : ''}
    <button class="secondary-wide" data-action="roll-sheet">Roll again</button>
    <details class="howto" id="howto" ${howToOpen ? 'open' : ''}>
      <summary>How to roll: ${formulaText(spec)}</summary>${stepsHtml(spec)}
      <p class="muted small">Tap a die to reroll just that die (for example, Halfling Lucky).</p>
    </details>
  </div>`;
  animateFreshDice();
}

// ---------- Rolling effect ----------
// New dice flicker through random faces for a moment before showing their real value,
// so it's clear they were just rolled. The real value was already decided by rollDie.
const ROLL_MS = 700;
let rollTimer = null;
let spinTimer = null;

function animateFreshDice() {
  clearTimeout(rollTimer);
  clearInterval(spinTimer);
  const current = sheet;
  if (!current?.roll?.dice.some(d => d.fresh)) return;
  spinTimer = setInterval(() => {
    for (const face of dialog.querySelectorAll?.('.die.rolling .face') || []) {
      face.textContent = 1 + Math.floor(Math.random() * Number(face.dataset.die)); // just for show
    }
  }, 70);
  rollTimer = setTimeout(() => {
    clearInterval(spinTimer);
    if (sheet !== current) return; // the popup was closed or replaced meanwhile
    for (const d of current.roll.dice) delete d.fresh;
    renderSheet();
  }, ROLL_MS);
}

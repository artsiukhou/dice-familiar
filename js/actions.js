'use strict';
// Button actions and form events.

// Roll keys look like "skill:stealth" or "saved:<id>". Ids may contain ':' themselves.
function splitRollKey(key) {
  const i = key.indexOf(':');
  return i < 0 ? [key, ''] : [key.slice(0, i), key.slice(i + 1)];
}

const actions = {
  roll(el) {
    const c = currentChar();
    if (!c) return;
    const [what, arg] = splitRollKey(el.dataset.roll);
    if (what === 'initiative') openSheet(initiativeSpec(c), c);
    if (what === 'death') openSheet(deathSaveSpec(), c);
    if (what === 'spell') openSheet(spellAttackSpec(c), c);
    if (what === 'check' && AB[arg]) openSheet(checkSpec(c, arg), c);
    if (what === 'save' && AB[arg]) openSheet(saveSpec(c, arg), c);
    if (what === 'skill') {
      const skill = SKILLS.find(s => s.key === arg);
      if (skill) openSheet(skillSpec(c, skill), c);
    }
    if (what === 'saved') {
      const r = c.rolls.find(x => x.id === arg);
      if (r) openSheet(savedRollSpec(c, r), c);
    }
  },
  'close-sheet'() { dialog.close(); },
  'roll-sheet'() {
    if (!sheet) return;
    sheet.roll = rollSpec(sheet.spec);
    renderSheet();
  },
  // These change the roll that is already on screen instead of starting over.
  mode(el) {
    if (!sheet?.roll || sheet.spec.kind !== 'd20') return;
    setD20Mode(sheet.spec, sheet.roll, el.dataset.mode);
    renderSheet();
  },
  crit(el) {
    if (!sheet?.roll || sheet.spec.kind !== 'damage') return;
    setCrit(sheet.spec, sheet.roll, el.dataset.on === 'true');
    renderSheet();
  },
  'two-handed'(el) {
    const r = sheetRoll();
    if (!r || !sheet.roll || sheet.spec.kind !== 'damage') return;
    const spec = effectSpec(sheet.character, r, { crit: sheet.spec.crit, twoHanded: el.dataset.on === 'true' });
    sheet.spec = spec;
    rerollPart(spec, sheet.roll, 0);
    renderSheet();
  },
  reroll(el) {
    const d = sheet?.roll?.dice[toInt(el.dataset.index)];
    if (!d) return;
    d.value = rollDie(d.die);
    d.fresh = true;
    renderSheet();
  },
  'to-damage'(el) {
    const r = sheetRoll();
    if (!r) return;
    openSheet(effectSpec(sheet.character, r, { crit: el.dataset.crit === 'true' }), sheet.character);
  },

  // Every draft action checks the draft first: a quick second tap on Save
  // can arrive after the draft is gone but before the screen changes.
  'save-character'() {
    if (!draft) return;
    const c = normalizeCharacter({ ...draft, name: draft.name.trim() });
    draft = null;
    upsertChar(c);
    goTo(`#/c/${encodeURIComponent(c.id)}`);
  },
  'delete-character'() {
    if (!draft) return;
    if (!confirm(`Delete ${draft.name || 'this character'}? This cannot be undone.`)) return;
    store.characters = store.characters.filter(c => c.id !== draft.id);
    saveStore();
    draft = null;
    goTo('#/');
  },
  // Roll editor.
  'add-part'() {
    if (!draft) return;
    // A new row is usually more of the same kind (e.g. a second damage type, or more healing).
    draft.dice.push({ count: 1, die: 6, type: draft.dice[0]?.type === HEALING ? HEALING : '' });
    render();
  },
  'remove-part'(el) {
    if (!draft) return;
    draft.dice.splice(toInt(el.dataset.index), 1);
    render();
  },
  // Tap a bonus chip (STR, prof, level...) to add it to a roll; tap again to take it off.
  term(el) {
    const b = draft?.[el.dataset.target];
    const t = el.dataset.term;
    if (!b) return;
    if (t === 'prof' || t === 'level') b[t] = !b[t];
    else if (BONUS_ABILITIES.includes(t)) b.ab = b.ab.includes(t) ? b.ab.filter(k => k !== t) : [...b.ab, t];
    render();
  },
  'save-roll'() {
    const c = currentChar();
    if (!draft || !c) return;
    const r = normalizeRoll({ ...draft, name: draft.name.trim() });
    draft = null;
    const i = c.rolls.findIndex(x => x.id === r.id);
    if (i >= 0) c.rolls[i] = r; else c.rolls.push(r);
    upsertChar(c);
    goTo(`#/c/${encodeURIComponent(c.id)}`);
  },
  'delete-roll'() {
    const c = currentChar();
    if (!draft || !c) return;
    if (!confirm(`Delete ${draft.name || 'this roll'}?`)) return;
    c.rolls = c.rolls.filter(r => r.id !== draft.id);
    draft = null;
    upsertChar(c);
    goTo(`#/c/${encodeURIComponent(c.id)}`);
  },

  // Add a copy of an example character and open it.
  'add-sample'(el) {
    if (!SAMPLES[toInt(el.dataset.index)]) return;
    const c = sampleCharacter(toInt(el.dataset.index));
    upsertChar(c);
    goTo(`#/c/${encodeURIComponent(c.id)}`);
  },

  'add-die'(el) {
    const s = el.dataset.die;
    quick.pool[s] = Math.min(MAX_DICE, (quick.pool[s] || 0) + 1);
    render();
  },
  bonus(el) {
    quick.bonus = clamp(quick.bonus + toInt(el.dataset.delta), -50, 50);
    render();
  },
  'quick-clear'() {
    quick.pool = {};
    quick.bonus = 0;
    render();
  },
  'quick-roll'() {
    const dice = QUICK_DICE.filter(s => quick.pool[s]).map(s => ({ count: quick.pool[s], die: s, type: '' }));
    const mods = quick.bonus ? [{ label: 'Modifier', short: 'mod', value: quick.bonus }] : [];
    openSheet({ kind: 'damage', title: 'Quick roll', dice, mods, crit: false });
  },
  tab(el) {
    charTab = el.dataset.tab === 'skills' ? 'skills' : 'rolls';
    render();
  },
  'quick-d20'() {
    openSheet({ kind: 'd20', title: 'd20 roll', mods: [] });
  },

  async export() {
    const name = `dice-familiar-backup-${new Date().toISOString().slice(0, 10)}.json`;
    const json = JSON.stringify(store, null, 2);
    // From the home screen (iPhone), a download link can open a viewer with no way back,
    // so use the Share sheet there ("Save to Files", AirDrop, mail...).
    const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
    const file = new File([json], name, { type: 'application/json' });
    if (standalone && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: name }); return; } catch (err) {
        if (err.name === 'AbortError') return; // the player closed the Share sheet
      }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  },
  import() {
    document.getElementById('import-file').click();
  },
};

// The saved roll the popup is showing, if any.
function sheetRoll() {
  return sheet?.character?.rolls.find(x => x.id === sheet.spec.rollId) || null;
}

document.addEventListener('click', e => {
  const el = e.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const fn = actions[el.dataset.action];
  if (!fn) return;
  if (el.type !== 'checkbox') e.preventDefault();
  fn(el);
});

// Keep the draft in sync with form fields.
// Listens to both 'input' and 'change': older iPhones only send 'change' for checkboxes and selects.
function syncDraft(e) {
  const el = e.target;
  if (!draft) return;
  if (el.dataset.save) {
    const key = el.dataset.save;
    draft.saves = draft.saves.filter(k => k !== key);
    if (el.checked) draft.saves.push(key);
  } else if ('hit' in el.dataset) {
    // "First": attack roll, the target saves, or nothing.
    if (!el.checked || el.value === draft.hit) return;
    draft.hit = el.value;
    return render();
  } else if (el.dataset.skill) {
    if (el.type === 'radio' && !el.checked) return;
    const lvl = toInt(el.value);
    if (lvl) draft.skills[el.dataset.skill] = lvl; else delete draft.skills[el.dataset.skill];
    // Move the highlight to the chosen button.
    el.closest?.('.seg3')?.querySelectorAll('label').forEach(l => l.classList.toggle('on', l.contains(el)));
  } else if (el.dataset.path) {
    let value = el.type === 'checkbox' ? el.checked : el.value;
    if ('int' in el.dataset) value = toInt(value);
    if (getPath(draft, el.dataset.path) === value) return; // already handled by the other event
    setPath(draft, el.dataset.path, value);

    // Some fields show or hide other parts of the form.
    if ('rerender' in el.dataset) return render();

    // Keep the preview up to date without redrawing the form (that would lose focus while typing).
    const preview = document.getElementById('roll-preview');
    const c = currentChar();
    if (preview && c && draft.dice) preview.innerHTML = rollPreviewHtml(c, draft);

    // Update the little modifier shown next to ability scores.
    const m = el.dataset.path.match(/^abilities\.(\w+)$/);
    if (m) {
      const span = document.querySelector(`label[for="ab-${m[1]}"] .muted`);
      if (span) span.textContent = sign(mod(value));
    }
  }
}
document.addEventListener('input', syncDraft);
document.addEventListener('change', syncDraft);

// Remember whether "More options" is open, so redrawing the form keeps it as the player left it.
// ('toggle' doesn't bubble, so listen in the capture phase.)
document.addEventListener('toggle', e => { if (e.target.id === 'more') moreOpen = e.target.open; }, true);

function getPath(obj, path) {
  for (const k of path.split('.')) obj = obj?.[k];
  return obj;
}

function setPath(obj, path, value) {
  const keys = path.split('.');
  const last = keys.pop();
  for (const k of keys) obj = obj[k];
  obj[last] = value;
}

// Pick a common weapon or spell on the new roll screen.
document.addEventListener('change', e => {
  if (e.target.id !== 'preset' || !draft) return;
  const previous = pickedPreset === null ? null : PRESETS[pickedPreset];
  const i = e.target.value === '' ? null : toInt(e.target.value);
  pickedPreset = i;
  if (i !== null) {
    draft = { ...draft, ...normalizeRoll(rollFromPreset(PRESETS[i])), id: draft.id };
  } else {
    // Back to custom: start over, but keep a name the player typed themselves.
    const name = previous && draft.name === previous.name ? '' : draft.name;
    draft = { ...newRoll(), id: draft.id, name };
  }
  render();
});

// Import a backup file.
document.addEventListener('change', async e => {
  if (e.target.id !== 'import-file' || !e.target.files[0]) return;
  const input = e.target;
  try {
    const { incoming, existing } = planImport(JSON.parse(await input.files[0].text()));
    let replace = false;
    if (existing.length) {
      replace = confirm(
        `${existing.length} character(s) in this file are already on this device: ` +
        `${existing.map(c => c.name || 'Unnamed').join(', ')}.\n\n` +
        'OK: replace them with the versions from the file.\nCancel: keep both.');
    }
    applyImport(incoming, replace);
    const replaced = replace ? existing.length : 0;
    alert(`Imported ${incoming.length} character(s)` + (replaced ? `, ${replaced} of them replaced.` : '.'));
    render();
  } catch {
    alert('That file does not look like a Dice Familiar backup.');
  }
  input.value = '';
});

'use strict';
// Screen state and hash routing.

const app = document.getElementById('app');
let draft = null;      // unsaved copy of whatever is being edited
let draftKey = null;   // which screen the draft belongs to
let pickedPreset = null; // preset chosen on the new attack screen
let moreOpen = false;    // "More options" opened on the attack editor
let charTab = 'combat';  // character screen tab: 'combat' or 'skills' (kept while the app is open)
const quick = { pool: {}, bonus: 0 };

function parseRoute() {
  try {
    return location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  } catch {
    return []; // a broken link (bad % escape): show the home screen
  }
}

function render() {
  const r = parseRoute();
  const key = r.join('/');
  if (key !== draftKey) { draft = null; draftKey = null; pickedPreset = null; moreOpen = false; }

  let html;
  if (r[0] === 'new') html = editView(null);
  else if (r[0] === 'settings') html = settingsView();
  else if (r[0] === 'c' && getChar(r[1])) {
    const c = getChar(r[1]);
    if (r[2] === 'edit') html = editView(c);
    else if (r[2] === 'attack') html = attackEditView(c, r[3]);
    else if (r[2] === 'quick') html = quickRollView(c);
    else html = characterView(c);
  } else html = homeView();

  if (draft && !draftKey) draftKey = key;
  // The character screen uses two columns on wide screens.
  app.className = r[0] === 'c' && !r[2] && getChar(r[1]) ? 'wide' : '';
  app.innerHTML = html;
}

function currentChar() {
  const r = parseRoute();
  return r[0] === 'c' ? getChar(r[1]) : null;
}

function goTo(hash) {
  if (location.hash === hash) render(); else location.hash = hash;
}

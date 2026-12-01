// Loads the app's real script files, in index.html order, into one shared scope
// (like browser <script> tags), with just enough of a fake browser to run them.
'use strict';
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const SCRIPTS = [...fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').matchAll(/<script src="([^"]+)"/g)]
  .map(m => m[1]);

function fakeElement(id) {
  const listeners = {};
  return {
    id, innerHTML: '', open: false, value: '',
    addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
    showModal() { this.open = true; },
    close() { this.open = false; (listeners.close || []).forEach(fn => fn()); },
    click() {},
  };
}

// options.storage: initial localStorage contents, e.g. { 'dice-familiar:v1': '...' }
// options.confirm: answer for confirm() (default true)
// options.failSave: make localStorage.setItem throw
function loadApp(options = {}) {
  const storage = { ...(options.storage || {}) };
  const elements = { app: fakeElement('app'), sheet: fakeElement('sheet'), 'import-file': fakeElement('import-file') };
  const docListeners = {};
  const alerts = [];
  const confirms = [];
  const timers = [];

  const context = {
    console, structuredClone, URL, Blob, File: globalThis.File,
    crypto: globalThis.crypto,
    // Timers run at once, so the dice-rolling effect finishes immediately in tests,
    // unless options.holdTimers: then they wait for flushTimers().
    setTimeout: fn => { if (options.holdTimers) timers.push(fn); else fn(); },
    clearTimeout: () => {},
    setInterval: () => 0,
    clearInterval: () => {},
    alert: msg => alerts.push(String(msg)),
    confirm: msg => { confirms.push(String(msg)); return options.confirm ?? true; },
    matchMedia: () => ({ matches: false }),
    navigator: {},
    localStorage: {
      getItem: k => (k in storage ? storage[k] : null),
      setItem: (k, v) => { if (options.failSave) throw new Error('QuotaExceededError'); storage[k] = String(v); },
    },
    location: { hash: '' },
    window: { addEventListener() {}, scrollTo() {} },
    document: {
      getElementById: id => elements[id] || null,
      querySelector: () => null,
      createElement: () => fakeElement('a'),
      addEventListener(type, fn) { (docListeners[type] ||= []).push(fn); },
    },
  };
  vm.createContext(context);
  for (const src of SCRIPTS) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, src), 'utf8'), context, { filename: src });
  }

  const run = code => vm.runInContext(code, context);
  return {
    run,
    // Evaluate an expression in the app and copy the result out (plain data, safe to deepEqual).
    get: code => { const v = run(`JSON.stringify(${code})`); return v === undefined ? undefined : JSON.parse(v); },
    storage, alerts, confirms, elements,
    html: () => elements.app.innerHTML,
    flushTimers() { while (timers.length) timers.shift()(); },
    sheetHtml: () => elements.sheet.innerHTML,
    go(hash) { context.location.hash = hash; run('render()'); },
    // Fire a document-level event at a fake target, like the browser would.
    fire(type, target) {
      for (const fn of docListeners[type] || []) fn({ type, target, preventDefault() {} });
    },
    // Click an element that has data-action (and optional extra dataset values).
    click(action, dataset = {}, extra = {}) {
      const el = { dataset: { action, ...dataset }, type: 'button', disabled: false, ...extra };
      el.closest = () => el;
      this.fire('click', el);
    },
    // Change a draft field the way a form input would.
    input(pathName, value, { int = false, checkbox = false, rerender = false } = {}) {
      const dataset = { path: pathName };
      if (int) dataset.int = '';
      if (rerender) dataset.rerender = '';
      const el = checkbox ? { dataset, type: 'checkbox', checked: value } : { dataset, type: 'text', value: String(value) };
      this.fire('input', el);
      this.fire('change', el);
    },
  };
}

module.exports = { loadApp };

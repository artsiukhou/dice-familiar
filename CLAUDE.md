# Dice Familiar: notes for working on this project

See README.md for what the app is. Rules that aren't obvious from the code:

## Constraints
- Plain HTML/CSS/JS only. No framework, no build step, no dependencies, no backend.
- Scripts are classic `<script>` tags, not ES modules (modules don't load from `file://`). They share one global
  scope and load in the order listed in `index.html`: a new file must be added there, after what it uses.
  Top-level code may only use things defined earlier; anything run at load (like `loadStore()`) goes at the
  end of its file.
- Rules content must come from the SRD 5.1 only (e.g. no spells from later books in `js/presets.js`).
- Never write "D&D" or "Dungeons & Dragons" in the app or README (this file is the only place that names
  them). The SRD credit in Settings is the one required exception (its URL).
- Saved and imported data goes through `normalizeCharacter` / `normalizeAttack` (`js/store.js`).
  A new field needs a default and range check there, or old backups will break.

## Roll popup behaviour (`js/sheet.js`, `js/rolling.js`)
- Tapping a roll rolls at once. Advantage, crit and two-handed change the existing roll in place
  (`setD20Mode`, `setCrit`, `rerollPart`); they never reroll dice that are already showing.
- New dice are marked `fresh` and roll visibly for 0.7 s. The total, notes and buttons stay hidden until
  then.
- The popup layout must not depend on the result (a natural 1 or 20 must not change its size). The test
  "keeps the same layout whatever the d20 shows" checks this.

## Checking changes
- `node --test tests/`. The tests load the real scripts via `tests/load-app.js`. Use `app.click(...)`,
  `app.input(...)` and `app.get(...)` there; `holdTimers: true` freezes the rolling effect.
- For layout, screenshot with headless Chrome. It can't go narrower than 500 px. Use the same
  `--user-data-dir` for a page that seeds `localStorage['dice-familiar:v1']` and for the screenshots.
  Add `--blink-settings=preferredColorScheme=1` for light mode.

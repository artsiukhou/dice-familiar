# Dice Familiar

A phone-friendly dice roller for fifth-edition (2014 rules) tabletop players.
Set your character up once, and every check, save, attack and damage roll is one tap away,
with the maths shown under the result.

## Features
- **One tap rolls.** Advantage/disadvantage adds just the second d20; a critical hit adds just the extra dice.
  Tap any die to reroll it.
- **Your character:** abilities with their saves, skills (proficiency/expertise), spellcasting,
  Jack of All Trades, extra initiative bonus.
- **Attacks and spells:** start from common SRD weapons and spells, or build your own: attack roll,
  saving throw (shows the DC and half/no damage) or always hits; several damage dice and types,
  magic bonuses, finesse, versatile, cantrips that scale with level.
- **Quick roll** for any other dice, from the character screen.
- **Backups:** export/import a file (⚙ on the home screen). Data stays on the device.

## Run it
Open `index.html` in a browser. No install, no build.

To use it on phones, publish it with GitHub Pages (**Settings → Pages → Deploy from branch: main, root**),
then open the link and choose **Share → Add to Home Screen** (iPhone) or **Install app** (Android).
Characters live in each browser's own storage, so a local copy and the online copy don't share them.

## Tests
Node 22 or newer, nothing to install:

```
node --test tests/
```

## How it's built
Plain HTML, CSS and JavaScript: no framework, no build step, no backend, no accounts.
The scripts are classic `<script>` tags (not modules, so the app also runs from a local file) loaded in order
from `index.html`, sharing one global scope.

| File | What it does |
|---|---|
| `js/rules.js`, `js/presets.js` | Rules data (abilities, skills, damage types) and the common weapons/spells |
| `js/util.js`, `js/store.js` | Helpers and fair dice; saving on the device and cleaning up old or imported data |
| `js/formulas.js`, `js/rolling.js` | What to roll for each roll and why; rolling and adding up |
| `js/ui.js`, `js/sheet.js` | Shared HTML pieces; the roll popup |
| `js/router.js`, `js/views/`, `js/actions.js`, `js/main.js` | Screens, navigation, buttons and forms, start-up |
| `style.css` | All styling, light and dark |
| `tests/` | Tests that run the real scripts in a fake browser |

## Content and naming
Rules content comes only from the System Reference Document 5.1 (CC-BY-4.0); the required credit is in
Settings → Credits. The app doesn't use the game's trademarked product names.

## License
The code is MIT (see `LICENSE`). Rules content taken from the SRD 5.1 (weapon and spell stats in `js/presets.js`,
rules data in `js/rules.js`) stays under CC-BY-4.0, with the credit shown in the app.

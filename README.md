# WuWa Calculator

Damage calculator and build helper for Wuthering Waves.
Live: https://nfekted.github.io/wutheringCalculator/

## Features

- **Characters**: base attributes at level 90, skill levels 1-10 and Resonance Chain (S0-S6).
- **Rotation**: build the hit sequence of a character (states, counters, modes) and see the damage of each hit and the total. Every character has a default rotation.
- **Teams**: three characters with their Outro, Intro and passive buffs, simulated over the team rotation.
- **Echos and Sonatas**: main and sub attributes of each Echo, Echo Skill damage and Sonata bonuses by piece count.
- **Weapons**: weapon, rank and passive for each weapon type.
- **Comparators**: compare attributes, and compare Echos against the recommended stats of the character.
- English and Portuguese, light and dark themes.

## Stack

- Angular 22 (standalone components, signals, lazy routes)
- Tailwind CSS v4; every color and font is a token in `src/theme.css` (light and dark themes)
- `@angular/cdk` dialogs, `@jsverse/transloco` (English and Portuguese)
- Data stays in the browser (IndexedDB, via `idb`); there is no backend

## Commands

| Command | What it does |
| --- | --- |
| `npm start` | Dev server at http://localhost:4200 |
| `npm run build` | Production build into `dist/` |
| `npm run buildPages` | Production build into `docs/` (GitHub Pages) |

Run `npm run buildPages` and commit `docs/` to publish. Routes use the hash (`/#/faq`), so reloading works on GitHub Pages.

## Structure

- `src/app/core/`: pure TypeScript, no Angular
  - `damage-engine.ts`: hit damage (bonus, amplification, crit, enemy mitigation)
  - `stat-engine.ts`: final attributes from base, weapon, Echos and Sonatas
  - `rotation-rules.ts`: which hit can come next (sequence, states, counters)
  - `team-engine.ts`, `negative-status.ts`: team rotation with buffs and Negative Statuses
  - `resonance-chain.ts`: what each Resonance Chain node changes
- `src/app/data/`: game data as JSON
  - `characters/<id>.json`: one file per character (hits, buffs, states, chains, default rotation, recommendations), registered in `characters/index.ts`
  - `echos/`: Echos, Sonatas and Echo attribute values
  - `weapons/<type>.json`: one file per weapon type
- `src/app/shared/`: models, services (storage, settings, theme) and UI primitives
- `src/assets/i18n/`: translations, split by scope (root, `home`, `faq`, `char`)

## Adding a character

1. Add `src/app/data/characters/<id>.json` following `character-data.model.ts` (hits, buffs, `chains`, `rotationBuild`, recommendations).
2. Register it in `src/app/data/characters/index.ts`.
3. Add the portrait at `src/assets/img/characters/<icon>.webp` and the skill icons at `src/assets/img/icons/<iconSkill>/<section>.webp`.
4. Add the texts in `src/assets/i18n/char/en.json` and `pt.json`: the description under `characters.<id>` and the recommended stats explanation under `echo.<id>`. There is no fallback language, so a text missing in one file shows its key on screen.

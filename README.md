# makefun-ember-court-20261218

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/Sompong1933/makefun-ember-court-20261218/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/Sompong1933/makefun-ember-court-20261218/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**EMBER COURT** — an original lane-duel card game. Three courtiers hold the Ember Court; you challenge them one by one across a three-lane table, playing creatures and spells from four suits (Ember ◆, Tide ●, Thorn ▲, Star ✦) until one hero's life runs out.

## How it plays

- **Three lanes, open strikes.** A creature strikes the foe across its lane — or the hero directly when that lane is empty. Guard creatures must be answered first; Swift attacks at once; Drain sips life back; Spark singes the rival when played.
- **Court Harmony.** Play a second card of the same suit in one turn to refund 1 energy; a third also draws a card. Suit-chaining is the engine of every comeback.
- **A ladder of courtiers.** Sister Brume (patient Tide/Thorn), Captain Vasko (burning Ember/Star), then the Ashen Queen herself — bigger life totals, sharper decks, greedier AI that trades up, answers guards and takes lethal when it sees it.
- **24 original cards**, each with its own shape-drawn emblem; every sound is synthesized with WebAudio. No images, no libraries, no network requests — plain canvas and system fonts.
- **Mouse and keyboard:** click a card then a lane/target, or keys 1–7, ←/→, Enter, E to end your turn, H for help, M to mute. Title screen, live table with both hands, life/energy/score always visible, victory and defeat screens with full duel stats.

## Layout

- `game/src/cards.js` — the four suits, 24 cards, the three courtiers, deck building
- `game/src/engine.js` — pure rules: lanes, harmony, keywords, the rival AI
- `game/src/render.js` — the whole hall, table and cards drawn on one canvas
- `game/src/audio.js` — synthesized plucks, thuds and fanfares
- `game/src/main.js` — input, animation, turn replay, screenshot scenes (`?shot=cover|title|victory|defeat`)
- `main.ts` — hands the game in: copies `game/` + `screenshots/` out and writes `dossier.json`
- `serve.ts` — tiny static server for local play

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=qinoy-cow&utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>

# Emberfall Banner

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/jibulbulish/tactics-20261214/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/jibulbulish/tactics-20261214/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A complete, original turn-based tactics game for desktop Chrome. The
ashbound warlord stole the banner that kept the valley warm; lead Ser
Branna's five — banner knight, longbow archer, ember mage, lantern healer,
thorn scout — across three stages (Ember Ford, Ashenwood, Bannerfall Keep)
to take it back.

Every unit moves on blue tiles priced by terrain and strikes on red ones.
Click a foe and the forecast card shows damage, hit, crit, the counter, and
*why* — woods guard, hills extend bows, the fort mends its holder, the
knight's aura shields neighbours, archers fell wyverns, the mage's
Emberburst splashes crowds. The turn-order panel tracks everyone by speed;
enemy AI hunts your healer, finishes the wounded and respects counters.
Rout the raiders, fell Captain Rusk, then Warlord Vex Morrow — the party
heals and grows stronger between stages, and each clear is starred against
par.

Static files under `game/`, no build step, no network request, no assets:
every tile, unit and banner is drawn in code, every sound synthesised.

Play it locally:

```sh
node serve.ts   # then open http://localhost:8080
```

Controls: click a unit, click a blue tile to move, click a foe to preview,
click again to strike; **Arrows/WASD** + **Enter** play by keyboard,
**Tab** next ready unit, **1–5** select, **E** end turn, **Q** wait,
**Esc** undo move / cancel, **R** restart stage, **H** help, **M** mute.

Hand in / verify the dossier:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Entry for the [make.fun competition](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).
Licensed under the MIT License; see [LICENSE](LICENSE).

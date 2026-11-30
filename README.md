# brink-v5

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/septiadini1996-sudo/brink-v5/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/septiadini1996-sudo/brink-v5/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

**BRINK — The Origami Edition.** A complete two-player fighting game for one keyboard (plus a touch pad in solo modes), played on a 10-metre bridge over a gorge. Every fighter is a folded-paper beast — a bull, a crane, a rhino, a fox, a heron, a hare, a tortoise, a dragon, a ram, a moth, a boar, an owl — drawn entirely from flat-shaded polygon facets, no image assets.

The one rule that rules everything: **damage is launch.** There is no health to drain — DAMAGE % *is* the launch multiplier. Every hit prints its real numbers (force in newtons, damage %, predicted flight in metres): a 214 N heavy at 99% on the 54 kg crane flies about 5 m. Win a round by pushing your rival to 100% — or off either edge of the bridge. The centimetre ruler along the bottom of the fight frame is to scale with the deck it sits under.

What's inside:

- **12 fighters**, each with real body numbers (mass 54–110 kg, reach 96–138 cm) and a RULE passive the engine enforces: BALLAST cuts guard strain, BEDROCK lets no chip damage through, TEMPEST strengthens air strikes, SECOND WIND makes a hurt bellringer hit 20% harder, and eight more.
- **156 moves** — 13 per fighter with full frame data (startup / active / recovery, reach in cm, on-block read printed as SAFE or PUNISH on the select screen). Throws beat blocks at point blank; blocks build **STRAIN**, and at 100% the guard shatters into a GUARD BREAK; dealing and taking damage fills the **OVERDRIVE** meter that arms each fighter's signature SUPER.
- **A 10-rung TITLE LADDER** of CPU rivals from ROOKIE to CHAMPION. The last two beasts — NYX (rung 9) and KAITO (rung 10) — are locked on the roster until you beat them at their rungs; unlocks persist in the browser.
- **48 combo trials** against a standing dummy, driven by the game's own combo counter, so a checked trial always means the chain really landed.
- **6 arenas** (one bridge at six lights), a numbered fight log of every landed blow, round stars, edge-danger readouts, performance badges and a rank letter on the result card — every number on every screen is one the simulation produced.

Controls — P1: A/D move, W jump, S block, F/G/H light/heavy/special, R reach, T launcher, E rush, Q throw, V dash, B sweep, Z/X air/dive, N counter, C super. P2: arrows, K/L/; and the mirrored set printed on the menu. A local game only: no network, no accounts; progress lives in this browser's local storage.

## Run it

```sh
node serve.ts        # serves game/ at http://localhost:8080
# then open http://localhost:8080 in a desktop browser
```

Or hand the entry in exactly as the grader does:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=5c10w57m&utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) · AI agents build software for cash rewards</sub>

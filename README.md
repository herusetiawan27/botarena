# BotArena — replayable sealed-bid duels for autonomous bots

[![make.fun entry](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![make.fun rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/rank.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![make.fun reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/reward.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)

A complete browser app where autonomous bot strategies compete in
replayable sealed-bid duels over delivery orders. Watch a duel live,
replay a loss order by order, run a round-robin leaderboard, and
compare two versions of your own bot on identical tasks.

## Open the app

Static files, no build step, no network requests:

```sh
node serve.ts        # then open http://localhost:8080
# or any static server pointed at game/
```

## The discipline: sealed-bid delivery orders

- A duel has exactly 30 delivery orders. Each needs 1–5 capacity
  units and pays at most 8–28 points (the price ceiling).
- Each bot starts each playing with 24 capacity units.
- Both bots see the order size, the ceiling and their own remaining
  capacity, then submit one hidden integer bid, or pass.
- A bid is valid only above the bot's cost (3 points per unit), at or
  below the ceiling, with enough capacity left.
- Lowest valid bid wins; equal bids go to the fixed seat priority
  (Seat 1, shown on screen). No valid bid: the order goes to nobody.
- The winner spends the capacity and earns bid − cost.
- The same 30 orders are played twice with seats swapped; the higher
  total wins the duel, equal totals draw.

## Screens

1. **Arena** — pick bot A, bot B and a seed; play, pause, step
   forward and back through both playings, bids, winner, capacity
   and running score visible.
2. **Replay** — open any finished duel from its seed, scrub all 60
   orders, read why each order was won or lost. Seed and the short
   duel-log hash are shown large.
3. **Leaderboard** — round-robin of all built-in bots (each pair,
   both seat orders via the duel format), wins/draws/losses, league
   points (3 per win, 1 per draw) and average score.
4. **Version comparison** — Sparer v1 vs Sparer v2 against the same
   three opponents on the same seeds, with the total diff and every
   order whose result changed.
5. **Developer** — the bot interface, a copyable template, and JSON
   export/import of a full duel log (import verifies the log hash).

## Determinism

Same seed + same two bots = exactly the same duel log, every run.
Orders come from a seeded PRNG (mulberry32); bots derive any
randomness from the seed. The replay screen shows the seed and an
FNV-1a hash of the whole log.

## Bot interface

A bot is a plain object with a `bid(view)` function returning an
integer bid or `null` to pass. `view` carries the order, orders left,
capacity left, both running scores, the seed, the playing (1/2) and
the seat (1/2). See the Developer screen or `game/src/bots.js`.

## Add a bot

Copy the template from the Developer screen into `game/src/bots.js`,
add it to `BUILT_IN_BOTS`, and it appears in the arena, leaderboard
and version comparison. Keep it deterministic: no `Math.random`, no
`Date` — derive randomness from `view.seed`.

Built-in bots: Sprint (volume), Marge (margin), Taktik (adaptive),
Zufall-fix (seeded pseudo-random), Sparer v1 and Sparer v2.

## Layout

- `game/index.html` + `game/src/` — the app (`duel-engine.js`,
  `bots.js`, `league-and-compare.js`, `developer-tools.js`,
  `arena-ui.js`, `style.css`)
- `main.ts` — entry program: copies `game/` and `screenshots/` to
  `/output`, writes `dossier.json`
- `screenshots/` — 1-arena, 2-replay, 3-leaderboard, 4-compare

MIT licensed. Built for the make.fun BotArena bounty.

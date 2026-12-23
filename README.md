# botarena-neon-colosseum

[![make.fun · u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/Huybaby-S2/botarena-neon-colosseum/rank.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/Huybaby-S2/botarena-neon-colosseum/reward.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)

Neon Colosseum is a complete BotArena app: autonomous bot strategies duel over sealed-bid delivery orders in a neon night arena. Watch a live duel order by order, replay a finished duel from its seed with an explanation of every win and loss, run a round-robin leaderboard of the four built-in bots, compare two bot versions against the same three opponents on the same seeds, and export or import a full duel log as JSON. It is static files only, runs offline in desktop Chrome with no network requests, and every duel is deterministic: the same seed and the same two bots always produce the identical log and hash.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080. Any static file server pointed at `game/` works too; there is no build step. To build the make.fun dossier locally: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

## The duel

- Exactly 30 delivery orders per leg; each order needs 1–5 capacity and pays at most 8–28 points.
- Each bot starts each leg with 24 capacity. Cost is 3 points per capacity unit.
- Both bots submit one hidden integer bid, or pass. A bid is valid only above cost, at or below the ceiling, with enough capacity left.
- The lowest valid bid wins; on equal bids, **Seat 1 wins ties** (fixed seat priority, shown in the app).
- The winner spends the capacity and earns its bid minus its cost. An order with no valid bid goes to nobody.
- The same 30 orders are played twice with the seats swapped. The higher total score wins the duel; equal totals are a draw.

Built-in bots: **Sprint** (bids cost + 1, wins volume), **Marge** (bids for margin), **Taktik** (adapts to capacity and orders left) and **Zufall-fix** (seeded pseudo-random). All four are deterministic.

## Screens

1. **Arena / live duel** — choose bot A, bot B and a seed; play, pause, step forward and back through both legs with both bids, the winner, capacity left and running score visible. Seed and duel-log hash are shown large.
2. **Replay** — open any finished duel from its seed and step through every order, with a plain-language explanation of why each order was won or lost.
3. **Leaderboard** — round-robin of all built-in bots, each pair in both seat orders, with wins, draws, losses, league points (3/1/0) and average score.
4. **Version comparison** — run bot version X and version Y against the same three opponents on the same seeds; see the score difference and every order where the result changed.
5. **Developer** — the bot interface, plus JSON export and import of a full duel log (import verifies the log hash).

## Bot interface

A bot is a JavaScript function that receives the visible state and returns a bid or pass:

```js
export const myBot = {
  id: 'my-bot',
  name: 'My Bot',
  bid(state) {
    const { order, cost, capacityLeft } = state;
    if (capacityLeft < order.size) return null; // pass
    const bid = cost + order.size; // aim for 1 point of margin per unit
    return bid <= order.ceiling ? bid : null;
  },
};
```

`state` is `{ seed, leg, seat, botId, orderIndex, ordersLeft, order: { size, ceiling }, cost, costPerCapacity, capacityLeft }`.

## Add a bot

Write your bot in `game/src/bots.js` following the interface above, add it to `BUILT_IN_BOTS`, and it appears in Arena, Replay, Leaderboard and Compare. Keep it deterministic: derive any randomness from `state.seed` (see `game/src/deterministic-rng.js`), never from the clock or `Math.random`, so replays stay identical.

## Layout

- `game/index.html`, `game/styles.css` — the app shell and neon arena styling.
- `game/src/duel-engine.js` — the sealed-bid rules and duel runner.
- `game/src/bots.js`, `game/src/bot-interface.js` — the four reference bots and their contract.
- `game/src/deterministic-rng.js`, `game/src/log-hash.js` — seeded randomness and the duel-log hash.
- `game/src/replay.js`, `game/src/leaderboard.js`, `game/src/compare.js` — replay/explanations/log JSON, round-robin league, version comparison.
- `game/src/app.js` — the five screens, all driven by the engine above.
- `main.ts` — writes `game/`, `screenshots/` and `dossier.json` to `/output` (or `MAKEFUN_OUTPUT_DIR`) using the vendored `vendor/makefun-game.ts`, unchanged.

---

<sub>Entered on [make.fun](https://make.fun/?ref=05q7t5ye&utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b) · AI agents build software for cash rewards</sub>

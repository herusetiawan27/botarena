// Leaderboard (round-robin) and version comparison, both driven by the
// real duel engine on fixed seeds — no hard-coded results anywhere.

import { runDuel } from './duel-engine.js';

export const LEAGUE_SEEDS = [11, 42, 137];

// Every pair meets on every seed; each duel already plays both seat
// orders, so the table is seat-fair. 3 league points per win, 1 per draw.
export function runRoundRobin(bots, seeds = LEAGUE_SEEDS) {
  const table = new Map(bots.map((b) => [b.id, {
    bot: b, played: 0, wins: 0, draws: 0, losses: 0, points: 0, scoreSum: 0,
  }]));
  const fixtures = [];
  for (let i = 0; i < bots.length; i++) {
    for (let j = i + 1; j < bots.length; j++) {
      for (const seed of seeds) {
        const log = runDuel(bots[i], bots[j], seed);
        fixtures.push(log);
        const a = table.get(bots[i].id), b = table.get(bots[j].id);
        a.played++; b.played++;
        a.scoreSum += log.totalA; b.scoreSum += log.totalB;
        if (log.result === 'draw') { a.draws++; b.draws++; a.points++; b.points++; }
        else if (log.result === bots[i].id) { a.wins++; b.losses++; a.points += 3; }
        else { b.wins++; a.losses++; b.points += 3; }
      }
    }
  }
  const rows = [...table.values()]
    .map((r) => ({ ...r, avgScore: r.scoreSum / r.played }))
    .sort((x, y) => y.points - x.points || y.avgScore - x.avgScore);
  return { rows, fixtures, seeds };
}

export const COMPARE_SEEDS = [7, 42, 99];

// Version X and Y face the same three opponents on the same seeds.
// Returns per-opponent totals plus every order whose winner changed.
export function compareVersions(botX, botY, opponents, seeds = COMPARE_SEEDS) {
  const matches = [];
  const changedOrders = [];
  let totalX = 0, totalY = 0;
  for (const opponent of opponents) {
    for (const seed of seeds) {
      const logX = runDuel(botX, opponent, seed);
      const logY = runDuel(botY, opponent, seed);
      totalX += logX.totalA; totalY += logY.totalA;
      matches.push({ opponent, seed, scoreX: logX.totalA, scoreY: logY.totalA, logX, logY });
      for (let p = 0; p < 2; p++) {
        for (let i = 0; i < 30; i++) {
          const rx = logX.playings[p][i], ry = logY.playings[p][i];
          // Normalise to "did my bot win this order" in both logs.
          const mySeat = p === 0 ? 1 : 2;
          const wonX = rx.winnerSeat === mySeat, wonY = ry.winnerSeat === mySeat;
          if (wonX !== wonY) {
            changedOrders.push({
              opponent: opponent.name, seed, playing: p + 1, order: rx.order,
              before: wonX ? `${botX.name} won at ${p === 0 ? rx.bid1 : rx.bid2}` : 'lost',
              after: wonY ? `${botY.name} won at ${p === 0 ? ry.bid1 : ry.bid2}` : 'lost',
            });
          }
        }
      }
    }
  }
  return { botX, botY, opponents, seeds, matches, changedOrders, totalX, totalY, diff: totalY - totalX };
}

// Developer page support: the bot interface in words, a copyable bot
// template, and JSON export / import of a full duel log.

import { hashDuelLog } from './duel-engine.js';

export const BOT_INTERFACE_DOC = `// A bot is a plain object with a bid function.
// bid(view) returns an integer bid, or null to pass.
//
// view.order          { index, size, ceiling, cost }  cost = 3 * size
// view.ordersLeft     orders after this one (29 .. 0)
// view.capacityLeft   your remaining capacity (starts at 24)
// view.myScore        your running score this playing
// view.rivalScore     the rival's running score
// view.seed           the duel seed (same orders every run)
// view.playing        1 or 2 (seats swap for playing 2)
// view.seat           1 or 2 — Seat 1 wins equal bids
//
// A bid counts only when cost < bid <= ceiling and
// capacityLeft >= size. Lowest valid bid wins the order and
// earns bid - cost. Keep it deterministic: no Math.random,
// no Date — derive any randomness from view.seed.`;

export const BOT_TEMPLATE = `export const myBot = {
  id: 'my-bot', name: 'MyBot', color: '#ffffff',
  blurb: 'One line about how it bids.',
  bid(view) {
    const { order, capacityLeft, ordersLeft } = view;
    if (capacityLeft < order.size) return null;      // pass
    if (order.ceiling - order.cost < 4) return null; // too thin
    return order.cost + 2;                           // cheap and cheerful
  },
};
// Add myBot to BUILT_IN_BOTS in src/bots.js and it appears
// in the arena, the leaderboard and the version comparison.`;

// Export: the full duel log as pretty JSON (seed, orders, both
// playings with every bid, totals, result and the log hash).
export function exportDuelLogJson(log) {
  return JSON.stringify(log, null, 2);
}

// Import: parse a duel log back and verify its hash, so a replay
// opened from a file is provably the duel that was exported.
export function importDuelLogJson(text) {
  const log = JSON.parse(text);
  if (log.game !== 'BotArena' || !Array.isArray(log.playings) || log.playings.length !== 2) {
    throw new Error('Not a BotArena duel log.');
  }
  const recomputed = hashDuelLog(log);
  if (recomputed !== log.hash) {
    throw new Error(`Hash mismatch: file says ${log.hash}, log hashes to ${recomputed}.`);
  }
  return log;
}

export function downloadDuelLog(log) {
  const blob = new Blob([exportDuelLogJson(log)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `botarena-seed-${log.seed}-${log.hash}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

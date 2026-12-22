// BotArena duel engine — sealed-bid delivery orders, fully deterministic.
// Rules: 30 orders, size 1-5, ceiling 8-28, each bot starts a playing with
// 24 capacity, cost is 3 points per unit, a valid bid is an integer above
// cost and at or below the ceiling with enough capacity left. Lowest valid
// bid wins; equal bids go to the fixed seat priority (Seat 1). The winner
// spends the capacity and earns bid - cost. The same 30 orders are played
// twice with seats swapped; higher total wins, equal totals draw.

export const ORDERS_PER_DUEL = 30;
export const START_CAPACITY = 24;
export const COST_PER_UNIT = 3;
export const TIE_PRIORITY = 'Seat 1 wins equal bids (fixed)';

// mulberry32: tiny seeded PRNG so a seed always deals the same orders.
export function seededRandom(seed) {
  let a = (seed >>> 0) || 1;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function dealOrders(seed) {
  const rand = seededRandom(seed);
  const orders = [];
  for (let i = 0; i < ORDERS_PER_DUEL; i++) {
    const size = 1 + Math.floor(rand() * 5);            // 1..5 units
    const ceiling = 8 + Math.floor(rand() * 21);        // 8..28 points
    orders.push({ index: i + 1, size, ceiling, cost: size * COST_PER_UNIT });
  }
  return orders;
}

export function isValidBid(bid, order, capacityLeft) {
  return Number.isInteger(bid) && bid > order.cost && bid <= order.ceiling
    && capacityLeft >= order.size;
}

// Why an order ended the way it did — shown verbatim on the replay screen.
export function explainOrder(row, nameSeat1, nameSeat2) {
  const { order, bid1, bid2, winnerSeat } = row;
  if (winnerSeat === 0) {
    return `No valid bid: cost ${order.cost}, ceiling ${order.ceiling} — order goes to nobody.`;
  }
  const winner = winnerSeat === 1 ? nameSeat1 : nameSeat2;
  const winBid = winnerSeat === 1 ? bid1 : bid2;
  const loseBid = winnerSeat === 1 ? bid2 : bid1;
  if (loseBid === null) return `${winner} wins unopposed at ${winBid} (rival passed or bid invalid).`;
  if (winBid === loseBid) return `Equal bids ${winBid} — fixed seat priority gives it to ${winner} (Seat 1).`;
  return `${winner} underbids ${loseBid} with ${winBid} and earns ${winBid - order.cost}.`;
}

// One playing of the 30 orders. seat1Bot/seat2Bot are bot objects (bots.js).
export function playSequence(orders, seat1Bot, seat2Bot, seed, playing) {
  const state = [
    { bot: seat1Bot, capacity: START_CAPACITY, score: 0, won: 0 },
    { bot: seat2Bot, capacity: START_CAPACITY, score: 0, won: 0 },
  ];
  const rows = [];
  for (const order of orders) {
    const bids = state.map((s, seat) => {
      const view = {
        order, ordersLeft: ORDERS_PER_DUEL - order.index,
        capacityLeft: s.capacity, myScore: s.score,
        rivalScore: state[1 - seat].score, seed, playing, seat: seat + 1,
      };
      const raw = s.bot.bid(view);
      return isValidBid(raw, order, s.capacity) ? raw : null;
    });
    let winnerSeat = 0;
    if (bids[0] !== null && bids[1] !== null) winnerSeat = bids[0] <= bids[1] ? 1 : 2;
    else if (bids[0] !== null) winnerSeat = 1;
    else if (bids[1] !== null) winnerSeat = 2;
    let earned = 0;
    if (winnerSeat > 0) {
      const w = state[winnerSeat - 1];
      earned = bids[winnerSeat - 1] - order.cost;
      w.capacity -= order.size; w.score += earned; w.won += 1;
    }
    rows.push({
      playing, order, bid1: bids[0], bid2: bids[1], winnerSeat, earned,
      cap1: state[0].capacity, cap2: state[1].capacity,
      score1: state[0].score, score2: state[1].score,
    });
  }
  return { rows, totals: [state[0].score, state[1].score], won: [state[0].won, state[1].won] };
}

// A full duel: same orders twice, seats swapped, totals added per bot.
export function runDuel(botA, botB, seed) {
  const orders = dealOrders(seed);
  const first = playSequence(orders, botA, botB, seed, 1);
  const second = playSequence(orders, botB, botA, seed, 2);
  const totalA = first.totals[0] + second.totals[1];
  const totalB = first.totals[1] + second.totals[0];
  const log = {
    game: 'BotArena', version: 1, seed, botA: botA.id, botB: botB.id,
    tiePriority: TIE_PRIORITY, orders,
    playings: [first.rows, second.rows], totalA, totalB,
    result: totalA > totalB ? botA.id : totalB > totalA ? botB.id : 'draw',
  };
  log.hash = hashDuelLog(log);
  return log;
}

// Short stable hash of the whole log (FNV-1a over its canonical JSON).
export function hashDuelLog(log) {
  const { hash, ...rest } = log;
  const text = JSON.stringify(rest);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

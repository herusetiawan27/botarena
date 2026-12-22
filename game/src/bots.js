// Built-in bots. Bot interface: bid(view) -> integer bid, or null to pass.
// view = { order {index,size,ceiling,cost}, ordersLeft, capacityLeft,
//          myScore, rivalScore, seed, playing, seat }
// A bid only counts when cost < bid <= ceiling and capacityLeft >= size.
// Every bot here is deterministic: same view, same bid, every run.

import { seededRandom } from './duel-engine.js';

const clampBid = (want, view) => {
  const { order, capacityLeft } = view;
  if (capacityLeft < order.size) return null;
  const bid = Math.min(Math.max(Math.round(want), order.cost + 1), order.ceiling);
  return bid > order.cost ? bid : null;
};

// Sprint: bids cost+1, wins volume, tiny margin per order.
export const sprintBot = {
  id: 'sprint', name: 'Sprint', color: '#ffb020',
  blurb: 'Bids cost+1 to win volume. Fast, thin margin.',
  bid: (view) => clampBid(view.order.cost + 1, view),
};

// Marge: bids near the ceiling, only plays fat orders.
export const margeBot = {
  id: 'marge', name: 'Marge', color: '#ff5d8f',
  blurb: 'Bids for margin near the ceiling; passes thin orders.',
  bid(view) {
    const { order } = view;
    if (order.ceiling - order.cost < 6) return null;
    return clampBid(order.ceiling - 2, view);
  },
};

// Taktik: adapts to remaining capacity and orders left.
export const taktikBot = {
  id: 'taktik', name: 'Taktik', color: '#37d67a',
  blurb: 'Adapts: guards capacity early, spends it late.',
  bid(view) {
    const { order, capacityLeft, ordersLeft } = view;
    const pressure = capacityLeft / Math.max(1, ordersLeft + 1); // units per order left
    const marginShare = pressure > 1.6 ? 0.25 : pressure > 0.9 ? 0.45 : 0.7;
    return clampBid(order.cost + (order.ceiling - order.cost) * marginShare, view);
  },
};

// Zufall-fix: seeded pseudo-random, fixed for a given seed and order.
export const zufallBot = {
  id: 'zufall', name: 'Zufall-fix', color: '#4cc3ff',
  blurb: 'Seeded pseudo-random bids — wild but reproducible.',
  bid(view) {
    const rand = seededRandom(view.seed * 7919 + view.playing * 104729 + view.order.index * 31 + view.seat);
    if (rand() < 0.15) return null;
    const span = view.order.ceiling - view.order.cost;
    return clampBid(view.order.cost + 1 + rand() * Math.max(0, span - 1), view);
  },
};

// Sparer v1 / v2: the version-comparison pair. v2 learned to stop
// overpaying for small orders and to dump capacity in the last five.
export const sparerV1Bot = {
  id: 'sparer-v1', name: 'Sparer v1', color: '#b18cff',
  blurb: 'Your bot, last week: flat mid bids on everything.',
  bid: (view) => clampBid(view.order.cost + (view.order.ceiling - view.order.cost) * 0.5, view),
};
export const sparerV2Bot = {
  id: 'sparer-v2', name: 'Sparer v2', color: '#8c5cff',
  blurb: 'Your bot, today: cheap on small orders, dumps capacity late.',
  bid(view) {
    const { order, ordersLeft } = view;
    if (order.ceiling - order.cost < 5) return null;   // learned: skip thin orders
    if (ordersLeft <= 4) return clampBid(order.cost + 2, view); // dump capacity late
    return clampBid(order.cost + (order.ceiling - order.cost) * 0.45, view);
  },
};

export const BUILT_IN_BOTS = [sprintBot, margeBot, taktikBot, zufallBot, sparerV1Bot, sparerV2Bot];
export const botById = (id) => BUILT_IN_BOTS.find((b) => b.id === id) || sprintBot;

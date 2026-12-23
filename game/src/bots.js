// bots.js — the four built-in deterministic reference bots.
// Sprint wins volume, Marge protects margin, Taktik adapts to capacity,
// and Zufall-fix bids from a seeded pseudo-random stream.

import { seededUnitInterval } from './deterministic-rng.js';

function canBid(state) {
  return state.capacityLeft >= state.order.size && state.order.ceiling > state.cost;
}

export const sprintBot = {
  id: 'sprint',
  name: 'Sprint',
  tagline: 'Bids cost + 1 and wins on volume',
  color: '#22d3ee',
  bid(state) {
    if (!canBid(state)) return null;
    return state.cost + 1;
  },
};

export const margeBot = {
  id: 'marge',
  name: 'Marge',
  tagline: 'Only plays for a healthy margin',
  color: '#f472b6',
  bid(state) {
    if (!canBid(state)) return null;
    const headroom = state.order.ceiling - state.cost;
    if (headroom < 2) return null;
    const wantedMargin = Math.max(2, Math.round(state.order.size * 2));
    return Math.min(state.order.ceiling, state.cost + wantedMargin);
  },
};

export const taktikBot = {
  id: 'taktik',
  name: 'Taktik',
  tagline: 'Adapts to capacity left and orders left',
  color: '#facc15',
  bid(state) {
    if (!canBid(state)) return null;
    const { order, cost, capacityLeft, ordersLeft } = state;
    const headroom = order.ceiling - cost;
    const endgame = ordersLeft <= 3;
    const capacityIsPlentiful = capacityLeft >= ordersLeft;
    const capacityIsScarce = capacityLeft < ordersLeft * 0.55;
    if (endgame || capacityIsPlentiful) return cost + 1;
    if (capacityIsScarce) {
      if (order.size >= 4 && headroom < order.size * 2) return null;
      if (headroom < 3) return null;
      return Math.min(order.ceiling, cost + Math.max(2, Math.ceil(headroom * 0.55)));
    }
    return Math.min(order.ceiling, cost + Math.max(1, Math.ceil(headroom * 0.3)));
  },
};

export const zufallFixBot = {
  id: 'zufall-fix',
  name: 'Zufall-fix',
  tagline: 'Seeded pseudo-random bids, replayable',
  color: '#a78bfa',
  bid(state) {
    if (!canBid(state)) return null;
    const roll = seededUnitInterval(state.seed, state.leg, state.orderIndex, state.botId, state.seat);
    if (roll < 0.14) return null;
    const spread = seededUnitInterval('spread', state.seed, state.leg, state.orderIndex, state.botId);
    const headroom = state.order.ceiling - state.cost;
    return state.cost + 1 + Math.floor(spread * headroom);
  },
};

export const BUILT_IN_BOTS = [sprintBot, margeBot, taktikBot, zufallFixBot];

export function getBotById(botId) {
  const bot = BUILT_IN_BOTS.find((candidate) => candidate.id === botId);
  if (!bot) throw new Error(`Unknown bot: ${botId}`);
  return bot;
}

export function listBotIds() {
  return BUILT_IN_BOTS.map((bot) => bot.id);
}

// duel-engine.js — the sealed-bid delivery duel, exactly as briefed.
// 30 orders, size 1-5, ceiling 8-28, 24 starting capacity, cost 3 per unit,
// lowest valid bid wins, Seat 1 wins ties, two legs with seats swapped.

import { getBotById } from './bots.js';
import { validateBid } from './bot-interface.js';
import { createDeterministicRng, rngIntegerInRange } from './deterministic-rng.js';
import { hashDuelLog } from './log-hash.js';

export const DUEL_RULES = {
  ordersPerLeg: 30,
  legs: 2,
  startingCapacity: 24,
  costPerCapacity: 3,
  minimumOrderSize: 1,
  maximumOrderSize: 5,
  minimumCeiling: 8,
  maximumCeiling: 28,
  tiePrioritySeat: 1,
};

export function generateOrderSequence(seed) {
  const rng = createDeterministicRng(seed);
  const orders = [];
  for (let index = 0; index < DUEL_RULES.ordersPerLeg; index += 1) {
    orders.push({
      index,
      size: rngIntegerInRange(rng, DUEL_RULES.minimumOrderSize, DUEL_RULES.maximumOrderSize),
      ceiling: rngIntegerInRange(rng, DUEL_RULES.minimumCeiling, DUEL_RULES.maximumCeiling),
    });
  }
  return orders;
}

function visibleStateForBot({ seed, leg, seat, bot, order, capacityLeft }) {
  return {
    seed,
    leg,
    seat,
    botId: bot.id,
    orderIndex: order.index,
    ordersLeft: DUEL_RULES.ordersPerLeg - order.index,
    order: { size: order.size, ceiling: order.ceiling },
    cost: order.size * DUEL_RULES.costPerCapacity,
    costPerCapacity: DUEL_RULES.costPerCapacity,
    capacityLeft,
  };
}

export function decideOrderWinner(seat1, seat2) {
  if (seat1.valid && seat2.valid) {
    if (seat1.bid < seat2.bid) return { winnerSeat: 1, reason: 'lowest-valid-bid' };
    if (seat2.bid < seat1.bid) return { winnerSeat: 2, reason: 'lowest-valid-bid' };
    return { winnerSeat: DUEL_RULES.tiePrioritySeat, reason: 'tie-seat-1-priority' };
  }
  if (seat1.valid) return { winnerSeat: 1, reason: 'only-valid-bid' };
  if (seat2.valid) return { winnerSeat: 2, reason: 'only-valid-bid' };
  return { winnerSeat: null, reason: 'no-valid-bid' };
}

export function runLeg({ seed, leg, orders, seat1Bot, seat2Bot }) {
  const capacity = { 1: DUEL_RULES.startingCapacity, 2: DUEL_RULES.startingCapacity };
  const score = { 1: 0, 2: 0 };
  const entries = [];
  for (const order of orders) {
    const cost = order.size * DUEL_RULES.costPerCapacity;
    const seats = [seat1Bot, seat2Bot].map((bot, offset) => {
      const seat = offset + 1;
      const state = visibleStateForBot({ seed, leg, seat, bot, order, capacityLeft: capacity[seat] });
      const bid = bot.bid(state);
      const verdict = validateBid(bid, { order, cost, capacityLeft: capacity[seat] });
      return {
        seat,
        botId: bot.id,
        bid: bid ?? null,
        valid: verdict.valid,
        passed: verdict.passed,
        invalidReason: verdict.valid ? null : verdict.reason,
        capacityBefore: capacity[seat],
        scoreBefore: score[seat],
      };
    });
    const { winnerSeat, reason } = decideOrderWinner(seats[0], seats[1]);
    let earned = 0;
    if (winnerSeat !== null) {
      const winner = seats[winnerSeat - 1];
      earned = winner.bid - cost;
      capacity[winnerSeat] -= order.size;
      score[winnerSeat] += earned;
    }
    for (const seatEntry of seats) {
      seatEntry.capacityAfter = capacity[seatEntry.seat];
      seatEntry.scoreAfter = score[seatEntry.seat];
    }
    entries.push({
      leg,
      index: order.index,
      orderNumber: order.index + 1,
      size: order.size,
      ceiling: order.ceiling,
      cost,
      seat1: seats[0],
      seat2: seats[1],
      winnerSeat,
      winnerBotId: winnerSeat === null ? null : seats[winnerSeat - 1].botId,
      earned,
      reason,
    });
  }
  const legScore = {};
  legScore[seat1Bot.id] = (legScore[seat1Bot.id] ?? 0) + score[1];
  legScore[seat2Bot.id] = (legScore[seat2Bot.id] ?? 0) + score[2];
  return {
    leg,
    seat1BotId: seat1Bot.id,
    seat2BotId: seat2Bot.id,
    entries,
    legScore,
    seatScore: { seat1: score[1], seat2: score[2] },
    capacityLeft: { seat1: capacity[1], seat2: capacity[2] },
  };
}

export function runDuel({ seed, botAId, botBId }) {
  const numericSeed = Number(seed);
  const botA = getBotById(botAId);
  const botB = getBotById(botBId);
  const orders = generateOrderSequence(numericSeed);
  const legs = [
    runLeg({ seed: numericSeed, leg: 1, orders, seat1Bot: botA, seat2Bot: botB }),
    runLeg({ seed: numericSeed, leg: 2, orders, seat1Bot: botB, seat2Bot: botA }),
  ];
  const totals = { [botAId]: 0, [botBId]: 0 };
  for (const leg of legs) {
    totals[botAId] += leg.legScore[botAId] ?? 0;
    totals[botBId] += leg.legScore[botBId] ?? 0;
  }
  const winnerBotId =
    totals[botAId] === totals[botBId] ? null : totals[botAId] > totals[botBId] ? botAId : botBId;
  const log = {
    format: 'neon-colosseum/duel-log/v1',
    seed: numericSeed,
    botAId,
    botBId,
    seatPriority: 'Seat 1 wins ties',
    rules: { ...DUEL_RULES },
    orders,
    legs,
    totals,
    winnerBotId,
    result: winnerBotId === null ? 'draw' : `${winnerBotId} wins`,
  };
  log.hash = hashDuelLog(log);
  return log;
}

export function flattenDuelEntries(log) {
  return log.legs.flatMap((leg) => leg.entries);
}

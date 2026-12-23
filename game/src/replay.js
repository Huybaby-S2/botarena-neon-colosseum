// replay.js — reopen a finished duel from its seed, step order by order,
// explain every win and loss, and export or import the full duel log as JSON.

import { describeInvalidBid } from './bot-interface.js';
import { flattenDuelEntries, runDuel } from './duel-engine.js';
import { verifyDuelLogHash } from './log-hash.js';

export function rebuildDuelFromSeed(seed, botAId, botBId) {
  return runDuel({ seed, botAId, botBId });
}

export function createReplay(log) {
  const entries = flattenDuelEntries(log);
  return { log, entries, stepCount: entries.length };
}

export function replayStateAtStep(log, step) {
  const entries = flattenDuelEntries(log);
  const clampedStep = Math.max(0, Math.min(step, entries.length));
  const played = entries.slice(0, clampedStep);
  const currentEntry = clampedStep > 0 ? entries[clampedStep - 1] : null;
  const nextEntry = clampedStep < entries.length ? entries[clampedStep] : null;
  const leg = currentEntry?.leg ?? 1;
  const scoreByBot = { [log.botAId]: 0, [log.botBId]: 0 };
  for (const entry of played) {
    if (entry.winnerBotId) scoreByBot[entry.winnerBotId] += entry.earned;
  }
  const legEntries = played.filter((entry) => entry.leg === leg);
  const lastLegEntry = legEntries[legEntries.length - 1] ?? null;
  const capacityByBot = { [log.botAId]: 24, [log.botBId]: 24 };
  if (lastLegEntry) {
    capacityByBot[lastLegEntry.seat1.botId] = lastLegEntry.seat1.capacityAfter;
    if (lastLegEntry.seat2.botId !== lastLegEntry.seat1.botId) {
      capacityByBot[lastLegEntry.seat2.botId] = lastLegEntry.seat2.capacityAfter;
    }
  }
  return {
    step: clampedStep,
    leg,
    currentEntry,
    nextEntry,
    scoreByBot,
    capacityByBot,
    finished: clampedStep === entries.length,
  };
}

export function explainWhyOrderWasWon(entry, nameOfBot) {
  const seat1Name = nameOfBot(entry.seat1.botId);
  const seat2Name = nameOfBot(entry.seat2.botId);
  const bidText = (seat) => (seat.bid === null ? 'pass' : `bid ${seat.bid}`);
  const opening =
    `Order ${entry.orderNumber} (leg ${entry.leg}): size ${entry.size}, ceiling ${entry.ceiling}, ` +
    `cost ${entry.cost}. ${seat1Name} in Seat 1 ${bidText(entry.seat1)}; ` +
    `${seat2Name} in Seat 2 ${bidText(entry.seat2)}.`;
  if (entry.reason === 'no-valid-bid') {
    return `${opening} No valid bid, so nobody wins it: Seat 1 ${describeInvalidBid(entry.seat1.invalidReason)}, Seat 2 ${describeInvalidBid(entry.seat2.invalidReason)}.`;
  }
  const winnerName = nameOfBot(entry.winnerBotId);
  if (entry.reason === 'tie-seat-1-priority') {
    return `${opening} Equal valid bids, so fixed seat priority decides: Seat 1 wins ties. ${winnerName} spends ${entry.size} capacity and earns ${entry.earned}.`;
  }
  if (entry.reason === 'only-valid-bid') {
    const loser = entry.winnerSeat === 1 ? entry.seat2 : entry.seat1;
    return `${opening} Only one valid bid (the other ${describeInvalidBid(loser.invalidReason)}), so ${winnerName} wins, spends ${entry.size} capacity and earns ${entry.earned}.`;
  }
  return `${opening} The lowest valid bid wins, so ${winnerName} takes it, spends ${entry.size} capacity and earns bid minus cost = ${entry.earned}.`;
}

export function exportDuelLogJson(log) {
  return JSON.stringify(log, null, 2);
}

export function importDuelLogJson(text) {
  const log = JSON.parse(text);
  if (log?.format !== 'neon-colosseum/duel-log/v1') {
    throw new Error('Not a Neon Colosseum duel log (format field mismatch).');
  }
  if (!Array.isArray(log.legs) || log.legs.length !== 2 || !Array.isArray(log.orders)) {
    throw new Error('Duel log is missing its legs or orders.');
  }
  return { log, hashVerified: verifyDuelLogHash(log) };
}

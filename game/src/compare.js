// compare.js — version comparison on identical tasks.
// Bot version X and bot version Y face the same three opponents on the
// same seeds; the orders where the result changed are listed one by one.

import { flattenDuelEntries, runDuel } from './duel-engine.js';

function outcomeForVersion(entry, versionBotId) {
  if (entry.winnerBotId === null) return 'nobody';
  return entry.winnerBotId === versionBotId ? 'version won' : 'opponent won';
}

function bidOfBot(entry, botId) {
  if (entry.seat1.botId === botId && entry.seat2.botId === botId) {
    return `${entry.seat1.bid ?? 'pass'} / ${entry.seat2.bid ?? 'pass'}`;
  }
  const seat = entry.seat1.botId === botId ? entry.seat1 : entry.seat2;
  return seat.bid ?? 'pass';
}

export function listChangedOrders(logX, logY, versionXId, versionYId, opponentId) {
  const entriesX = flattenDuelEntries(logX);
  const entriesY = flattenDuelEntries(logY);
  const changed = [];
  for (let i = 0; i < entriesX.length; i += 1) {
    const entryX = entriesX[i];
    const entryY = entriesY[i];
    const outcomeX = outcomeForVersion(entryX, versionXId);
    const outcomeY = outcomeForVersion(entryY, versionYId);
    const earnedX = entryX.winnerBotId === versionXId ? entryX.earned : 0;
    const earnedY = entryY.winnerBotId === versionYId ? entryY.earned : 0;
    if (outcomeX !== outcomeY || earnedX !== earnedY) {
      changed.push({
        opponentId,
        leg: entryX.leg,
        orderNumber: entryX.orderNumber,
        size: entryX.size,
        ceiling: entryX.ceiling,
        cost: entryX.cost,
        outcomeX,
        outcomeY,
        bidX: bidOfBot(entryX, versionXId),
        bidY: bidOfBot(entryY, versionYId),
        earnedX,
        earnedY,
      });
    }
  }
  return changed;
}

export function compareBotVersions({ versionXId, versionYId, opponentIds, seed }) {
  const baseSeed = Number(seed);
  const rows = [];
  const changedOrders = [];
  opponentIds.forEach((opponentId, index) => {
    const matchSeed = baseSeed + index * 101;
    const logX = runDuel({ seed: matchSeed, botAId: versionXId, botBId: opponentId });
    const logY = runDuel({ seed: matchSeed, botAId: versionYId, botBId: opponentId });
    const scoreX = logX.totals[versionXId];
    const scoreY = logY.totals[versionYId];
    rows.push({
      opponentId,
      seed: matchSeed,
      scoreX,
      scoreY,
      opponentScoreVsX: logX.totals[opponentId],
      opponentScoreVsY: logY.totals[opponentId],
      delta: scoreX - scoreY,
      hashX: logX.hash,
      hashY: logY.hash,
    });
    changedOrders.push(...listChangedOrders(logX, logY, versionXId, versionYId, opponentId));
  });
  const totalX = rows.reduce((sum, row) => sum + row.scoreX, 0);
  const totalY = rows.reduce((sum, row) => sum + row.scoreY, 0);
  return {
    versionXId,
    versionYId,
    opponentIds,
    seed: baseSeed,
    rows,
    changedOrders,
    totalX,
    totalY,
    totalDelta: totalX - totalY,
  };
}

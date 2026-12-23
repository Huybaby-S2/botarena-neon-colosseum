// leaderboard.js — round-robin league of the built-in bots.
// Every pair meets twice, once in each seat order, on its own seed.

import { runDuel } from './duel-engine.js';

export function runRoundRobinLeaderboard(botIds, seed) {
  const baseSeed = Number(seed);
  const table = new Map(
    botIds.map((botId) => [
      botId,
      { botId, played: 0, wins: 0, draws: 0, losses: 0, points: 0, totalScore: 0, averageScore: 0 },
    ]),
  );
  const matches = [];
  let pairIndex = 0;
  for (let i = 0; i < botIds.length; i += 1) {
    for (let j = i + 1; j < botIds.length; j += 1) {
      const first = botIds[i];
      const second = botIds[j];
      const fixtures = [
        { botAId: first, botBId: second, seed: baseSeed + pairIndex * 17 },
        { botAId: second, botBId: first, seed: baseSeed + 1000 + pairIndex * 17 },
      ];
      for (const fixture of fixtures) {
        const log = runDuel(fixture);
        const scoreA = log.totals[fixture.botAId];
        const scoreB = log.totals[fixture.botBId];
        matches.push({
          botAId: fixture.botAId,
          botBId: fixture.botBId,
          seed: fixture.seed,
          scoreA,
          scoreB,
          winnerBotId: log.winnerBotId,
          hash: log.hash,
        });
        recordResult(table.get(fixture.botAId), scoreA, scoreB);
        recordResult(table.get(fixture.botBId), scoreB, scoreA);
      }
      pairIndex += 1;
    }
  }
  const rows = [...table.values()];
  for (const row of rows) row.averageScore = row.played ? row.totalScore / row.played : 0;
  rows.sort(
    (a, b) =>
      b.points - a.points || b.averageScore - a.averageScore || b.totalScore - a.totalScore,
  );
  return { seed: baseSeed, matches, table: rows };
}

function recordResult(row, ownScore, opponentScore) {
  row.played += 1;
  row.totalScore += ownScore;
  if (ownScore > opponentScore) {
    row.wins += 1;
    row.points += 3;
  } else if (ownScore === opponentScore) {
    row.draws += 1;
    row.points += 1;
  } else {
    row.losses += 1;
  }
}

// app.js — Neon Colosseum screens: Arena, Replay, Leaderboard, Compare, Developer.
// Every screen is driven by the real duel engine; nothing here is hard-coded results.

import { BUILT_IN_BOTS, getBotById, listBotIds } from './bots.js';
import { BOT_INTERFACE_SUMMARY, exampleBotSource } from './bot-interface.js';
import { compareBotVersions } from './compare.js';
import { flattenDuelEntries, runDuel } from './duel-engine.js';
import { runRoundRobinLeaderboard } from './leaderboard.js';
import {
  explainWhyOrderWasWon,
  exportDuelLogJson,
  importDuelLogJson,
  rebuildDuelFromSeed,
  replayStateAtStep,
} from './replay.js';

const params = new URLSearchParams(location.search);
const state = {
  screen: params.get('screen') ?? 'arena',
  seed: Number(params.get('seed') ?? 20261228),
  botAId: params.get('a') ?? 'taktik',
  botBId: params.get('b') ?? 'sprint',
  step: Number(params.get('step') ?? 0),
  playing: false,
  playTimer: null,
  replayLogOverride: null,
  compareXId: params.get('x') ?? 'taktik',
  compareYId: params.get('y') ?? 'sprint',
  opponentIds: ['marge', 'zufall-fix', 'sprint'],
  developerStatus: '',
};
if (!listBotIds().includes(state.botAId)) state.botAId = 'taktik';
if (!listBotIds().includes(state.botBId) || state.botBId === state.botAId) state.botBId = 'sprint';

export function nameOfBot(botId) {
  return BUILT_IN_BOTS.find((bot) => bot.id === botId)?.name ?? botId;
}

export function colorOfBot(botId) {
  return BUILT_IN_BOTS.find((bot) => bot.id === botId)?.color ?? '#e2e8f0';
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[ch]));
}

function botOptions(selectedId) {
  return BUILT_IN_BOTS.map(
    (bot) => `<option value="${bot.id}" ${bot.id === selectedId ? 'selected' : ''}>${bot.name}</option>`,
  ).join('');
}

function currentDuelLog() {
  return runDuel({ seed: state.seed, botAId: state.botAId, botBId: state.botBId });
}

function seedHashBanner(log) {
  return `<div class="seed-hash-banner">
    <div><div class="label">SEED</div><div class="value">${log.seed}</div></div>
    <div><div class="label">DUEL LOG HASH</div><div class="value hash-value">${log.hash}</div></div>
  </div>`;
}

function bidForBot(entry, botId) {
  if (!entry) return null;
  return entry.seat1.botId === botId ? entry.seat1 : entry.seat2;
}

function botCard({ botId, seat, entry, score, capacity, isWinner }) {
  const bot = getBotById(botId);
  const seatEntry = bidForBot(entry, botId);
  const bidText = !entry ? '?' : seatEntry.bid === null ? 'PASS' : seatEntry.bid;
  const bidNote = !entry ? 'SEALED BID' : seatEntry.valid ? 'VALID BID' : 'NO VALID BID';
  return `<section class="panel bot-card ${isWinner ? 'winner' : ''}" style="--bot-color:${bot.color}">
    <div class="bot-seat">SEAT ${seat}${seat === 1 ? ' · WINS TIES' : ''}</div>
    <div class="bot-name">${bot.name}</div>
    <div class="bot-tagline">${bot.tagline}</div>
    <div class="bot-bid"><small>${bidNote}</small>${bidText}</div>
    <div class="bot-stats">
      <div class="stat"><b>${score}</b><span>SCORE</span></div>
      <div class="stat"><b>${capacity}</b><span>CAPACITY LEFT</span></div>
    </div>
    <div class="capacity-bar"><div class="capacity-fill" style="width:${(capacity / 24) * 100}%"></div></div>
  </section>`;
}

function orderDots(log, step, leg) {
  const entries = flattenDuelEntries(log).filter((entry) => entry.leg === leg);
  const playedInLeg = Math.max(0, Math.min(30, step - (leg - 1) * 30));
  return `<div class="order-dots">${entries.map((entry, index) => {
    const played = index < playedInLeg;
    const cls = !played ? '' : entry.winnerSeat === 1 ? 'seat1' : entry.winnerSeat === 2 ? 'seat2' : 'nobody';
    const current = index === playedInLeg - 1 || (playedInLeg === 0 && index === 0) ? 'current' : '';
    return `<i class="${cls} ${current}" title="Order ${entry.orderNumber}"></i>`;
  }).join('')}</div>`;
}

function ledgerRows(entries) {
  return entries.map((entry) => `<tr>
    <td>L${entry.leg} · #${entry.orderNumber}</td>
    <td class="num">${entry.size}</td><td class="num">${entry.ceiling}</td><td class="num">${entry.cost}</td>
    <td>${nameOfBot(entry.seat1.botId)}: ${entry.seat1.bid ?? 'pass'}</td>
    <td>${nameOfBot(entry.seat2.botId)}: ${entry.seat2.bid ?? 'pass'}</td>
    <td><strong>${entry.winnerBotId ? nameOfBot(entry.winnerBotId) : 'nobody'}</strong></td>
    <td class="num">${entry.winnerBotId ? `+${entry.earned}` : '—'}</td>
  </tr>`).join('');
}

export function renderArenaScreen() {
  const log = currentDuelLog();
  state.step = Math.max(0, Math.min(60, state.step));
  const view = replayStateAtStep(log, state.step);
  const entry = view.currentEntry;
  const shownOrder = entry ?? view.nextEntry;
  const seatOfA = view.leg === 1 ? 1 : 2;
  const verdict = entry
    ? explainWhyOrderWasWon(entry, nameOfBot)
    : 'Sealed bids are ready. Press Play or Step forward to reveal order 1.';
  const finalNote = view.finished
    ? `<div class="order-verdict">Duel finished: ${log.winnerBotId ? `${nameOfBot(log.winnerBotId)} wins` : 'draw'} ${log.totals[state.botAId]}–${log.totals[state.botBId]}.</div>`
    : '';
  const recent = flattenDuelEntries(log).slice(Math.max(0, state.step - 4), state.step);
  return `${seedHashBanner(log)}
  <div class="controls">
    <label>BOT A<select id="arena-bot-a">${botOptions(state.botAId)}</select></label>
    <label>BOT B<select id="arena-bot-b">${botOptions(state.botBId)}</select></label>
    <label>SEED<input id="arena-seed" type="number" value="${state.seed}"></label>
    <button class="btn primary" id="arena-new" type="button">New duel</button>
    <button class="btn" id="arena-back" type="button" ${state.step === 0 ? 'disabled' : ''}>◀ Step back</button>
    <button class="btn primary" id="arena-play" type="button">${state.playing ? 'Pause' : 'Play'}</button>
    <button class="btn" id="arena-forward" type="button" ${state.step >= 60 ? 'disabled' : ''}>Step forward ▶</button>
  </div>
  <div class="duel-grid">
    ${botCard({ botId: state.botAId, seat: seatOfA, entry, score: view.scoreByBot[state.botAId], capacity: view.capacityByBot[state.botAId], isWinner: entry?.winnerBotId === state.botAId })}
    <section class="panel order-card">
      <div class="order-title">ORDER ${shownOrder.orderNumber} / 30 · LEG ${shownOrder.leg} OF 2 · STEP ${state.step}/60</div>
      <div class="order-size" aria-label="order size ${shownOrder.size}">${'▣'.repeat(shownOrder.size)}</div>
      <div class="order-facts">
        <div><b>${shownOrder.size}</b><span>SIZE</span></div>
        <div><b>${shownOrder.ceiling}</b><span>CEILING</span></div>
        <div><b>${shownOrder.cost}</b><span>COST</span></div>
      </div>
      <div class="order-verdict">${escapeHtml(verdict)}</div>
      ${finalNote}
      ${orderDots(log, state.step, view.leg)}
    </section>
    ${botCard({ botId: state.botBId, seat: seatOfA === 1 ? 2 : 1, entry, score: view.scoreByBot[state.botBId], capacity: view.capacityByBot[state.botBId], isWinner: entry?.winnerBotId === state.botBId })}
  </div>
  <section class="panel ledger">
    <h3>ORDER LEDGER — LAST ${recent.length} REVEALED</h3>
    <table><thead><tr><th>Order</th><th class="num">Size</th><th class="num">Ceiling</th><th class="num">Cost</th><th>Seat 1 bid</th><th>Seat 2 bid</th><th>Winner</th><th class="num">Earned</th></tr></thead>
    <tbody>${recent.length ? ledgerRows(recent) : '<tr><td colspan="8" class="muted">No orders revealed yet.</td></tr>'}</tbody></table>
  </section>`;
}

export function renderReplayScreen() {
  const log = state.replayLogOverride ?? rebuildDuelFromSeed(state.seed, state.botAId, state.botBId);
  state.step = Math.max(0, Math.min(60, state.step));
  const view = replayStateAtStep(log, state.step);
  const entry = view.currentEntry ?? view.nextEntry;
  const entries = flattenDuelEntries(log);
  const windowStart = Math.max(0, Math.min(50, state.step - 5));
  const windowEntries = entries.slice(windowStart, windowStart + 10);
  return `${seedHashBanner(log)}
  <div class="controls">
    <label>BOT A<select id="replay-bot-a">${botOptions(log.botAId)}</select></label>
    <label>BOT B<select id="replay-bot-b">${botOptions(log.botBId)}</select></label>
    <label>SEED<input id="replay-seed" type="number" value="${log.seed}"></label>
    <button class="btn primary" id="replay-load" type="button">Open replay from seed</button>
    <button class="btn" id="replay-back" type="button" ${state.step === 0 ? 'disabled' : ''}>◀ Back</button>
    <label>ORDER STEP<input id="replay-slider" type="range" min="0" max="60" value="${state.step}"></label>
    <button class="btn" id="replay-forward" type="button" ${state.step >= 60 ? 'disabled' : ''}>Forward ▶</button>
    <span class="muted"><strong>Step ${state.step}/60</strong></span>
  </div>
  <div class="two-columns">
    <section class="panel">
      <h3>WHY THIS ORDER WAS WON OR LOST</h3>
      <p class="explain-box">${escapeHtml(state.step === 0 ? 'Step forward to reveal the first sealed bids.' : explainWhyOrderWasWon(entry, nameOfBot))}</p>
      <p class="muted">Running score: <strong>${nameOfBot(log.botAId)} ${view.scoreByBot[log.botAId]}</strong> ·
      <strong>${nameOfBot(log.botBId)} ${view.scoreByBot[log.botBId]}</strong> ·
      capacity left this leg: ${view.capacityByBot[log.botAId]} vs ${view.capacityByBot[log.botBId]}.
      Final: ${log.winnerBotId ? `${nameOfBot(log.winnerBotId)} wins` : 'draw'} ${log.totals[log.botAId]}–${log.totals[log.botBId]}.</p>
      ${orderDots(log, state.step, view.leg)}
    </section>
    <section class="panel">
      <h3>REPLAY LEDGER</h3>
      <table><thead><tr><th>Order</th><th class="num">Size</th><th class="num">Ceil</th><th>Seat 1</th><th>Seat 2</th><th>Winner</th><th class="num">+Pts</th></tr></thead>
      <tbody>${windowEntries.map((row) => `<tr class="${row === view.currentEntry ? 'current-row' : ''}">
        <td>L${row.leg} #${row.orderNumber}</td><td class="num">${row.size}</td><td class="num">${row.ceiling}</td>
        <td>${nameOfBot(row.seat1.botId)} ${row.seat1.bid ?? 'pass'}</td>
        <td>${nameOfBot(row.seat2.botId)} ${row.seat2.bid ?? 'pass'}</td>
        <td><strong>${row.winnerBotId ? nameOfBot(row.winnerBotId) : 'nobody'}</strong></td>
        <td class="num">${row.winnerBotId ? row.earned : '—'}</td></tr>`).join('')}</tbody></table>
    </section>
  </div>`;
}

export function renderLeaderboardScreen() {
  const league = runRoundRobinLeaderboard(listBotIds(), state.seed);
  return `<div class="screen-title"><h2>Leaderboard — round-robin league</h2>
    <span class="seed-note">SEED ${league.seed}</span></div>
  <div class="controls">
    <label>LEAGUE SEED<input id="league-seed" type="number" value="${state.seed}"></label>
    <button class="btn primary" id="league-run" type="button">Run round-robin</button>
    <span class="muted">Every pair meets twice, once in each seat order · 3 points per win, 1 per draw</span>
  </div>
  <section class="panel">
    <table class="big-table"><thead><tr><th>Rank</th><th>Bot</th><th class="num">Played</th><th class="num">W</th><th class="num">D</th><th class="num">L</th><th class="num">Points</th><th class="num">Avg score</th><th class="num">Total</th></tr></thead>
    <tbody>${league.table.map((row, index) => `<tr>
      <td class="rank">${index + 1}</td>
      <td><strong style="color:${colorOfBot(row.botId)}">${nameOfBot(row.botId)}</strong></td>
      <td class="num">${row.played}</td><td class="num">${row.wins}</td><td class="num">${row.draws}</td><td class="num">${row.losses}</td>
      <td class="num"><strong>${row.points}</strong></td><td class="num">${row.averageScore.toFixed(1)}</td><td class="num">${row.totalScore}</td>
    </tr>`).join('')}</tbody></table>
  </section>
  <div class="match-grid">${league.matches.map((match) => `<div class="match-chip">
    <b>${nameOfBot(match.botAId)} ${match.scoreA}–${match.scoreB} ${nameOfBot(match.botBId)}</b><br>
    <span class="seed">seed ${match.seed} · hash ${match.hash}</span></div>`).join('')}</div>`;
}

export function renderCompareScreen() {
  const comparison = compareBotVersions({
    versionXId: state.compareXId,
    versionYId: state.compareYId,
    opponentIds: state.opponentIds,
    seed: state.seed,
  });
  const deltaText = comparison.totalDelta > 0
    ? `${nameOfBot(state.compareXId)} ahead by ${comparison.totalDelta}`
    : comparison.totalDelta < 0
      ? `${nameOfBot(state.compareYId)} ahead by ${-comparison.totalDelta}`
      : 'Dead level';
  return `<div class="screen-title"><h2>Version comparison — same opponents, same seeds</h2>
    <span class="seed-note">SEED ${comparison.seed}</span></div>
  <div class="controls">
    <label>VERSION X<select id="compare-x">${botOptions(state.compareXId)}</select></label>
    <label>VERSION Y<select id="compare-y">${botOptions(state.compareYId)}</select></label>
    <label>SEED<input id="compare-seed" type="number" value="${state.seed}"></label>
    <span class="checkbox-row">Opponents (pick 3):
      ${BUILT_IN_BOTS.map((bot) => `<label><input type="checkbox" data-opponent="${bot.id}" ${state.opponentIds.includes(bot.id) ? 'checked' : ''}> ${bot.name}</label>`).join('')}
    </span>
    <button class="btn primary" id="compare-run" type="button" ${state.opponentIds.length !== 3 ? 'disabled' : ''}>Compare versions</button>
  </div>
  <div class="summary-cards">
    <section class="panel"><div class="caption">VERSION X · ${nameOfBot(state.compareXId).toUpperCase()}</div><div class="big" style="color:${colorOfBot(state.compareXId)}">${comparison.totalX}</div><div class="muted">total points vs 3 opponents</div></section>
    <section class="panel"><div class="caption">DIFFERENCE</div><div class="big">${comparison.totalDelta > 0 ? '+' : ''}${comparison.totalDelta}</div><div class="muted">${deltaText} · ${comparison.changedOrders.length} orders changed</div></section>
    <section class="panel"><div class="caption">VERSION Y · ${nameOfBot(state.compareYId).toUpperCase()}</div><div class="big" style="color:${colorOfBot(state.compareYId)}">${comparison.totalY}</div><div class="muted">total points vs 3 opponents</div></section>
  </div>
  <div class="two-columns">
    <section class="panel"><h3>PER-OPPONENT RESULTS</h3>
      <table><thead><tr><th>Opponent</th><th class="num">Seed</th><th class="num">X score</th><th class="num">Y score</th><th class="num">Δ X−Y</th></tr></thead>
      <tbody>${comparison.rows.map((row) => `<tr><td><strong>${nameOfBot(row.opponentId)}</strong></td><td class="num">${row.seed}</td><td class="num">${row.scoreX}</td><td class="num">${row.scoreY}</td><td class="num"><strong>${row.delta > 0 ? '+' : ''}${row.delta}</strong></td></tr>`).join('')}</tbody></table>
    </section>
    <section class="panel"><h3>ORDERS WHERE THE RESULT CHANGED (${comparison.changedOrders.length})</h3>
      <div class="scroll-list">${comparison.changedOrders.slice(0, 80).map((row) => `<div class="changed-row">
        vs <strong>${nameOfBot(row.opponentId)}</strong> · L${row.leg} #${row.orderNumber} · size ${row.size}, ceiling ${row.ceiling}, cost ${row.cost} —
        X bid ${row.bidX} (${row.outcomeX}, +${row.earnedX}) → Y bid ${row.bidY} (${row.outcomeY}, +${row.earnedY})
      </div>`).join('') || '<div class="changed-row">No order changed between the versions.</div>'}</div>
    </section>
  </div>`;
}

export function renderDeveloperScreen() {
  const log = currentDuelLog();
  return `<div class="screen-title"><h2>Developer — bot interface &amp; duel logs</h2>
    <span class="seed-note">HASH ${log.hash}</span></div>
  <div class="two-columns">
    <section class="panel">
      <h3>THE BOT INTERFACE</h3>
      <p>A bot is one JavaScript function. It sees the order size, the price ceiling and its own
      capacity left, then returns one hidden integer bid — or <code>null</code> to pass.
      A bid counts only above cost (3 per unit), at or below the ceiling, with enough capacity.</p>
      <pre class="code">${escapeHtml(BOT_INTERFACE_SUMMARY)}\n\n${escapeHtml(exampleBotSource())}</pre>
      <p class="muted">Add a bot: write it in <code>game/src/bots.js</code>, add it to
      <code>BUILT_IN_BOTS</code>, and it appears in Arena, Replay, Leaderboard and Compare.
      Keep it deterministic: derive any randomness from <code>state.seed</code>, never the clock.</p>
    </section>
    <section class="panel">
      <h3>EXPORT / IMPORT A FULL DUEL LOG (JSON)</h3>
      <textarea id="developer-log" class="log-box" spellcheck="false">${escapeHtml(exportDuelLogJson(log))}</textarea>
      <div class="controls" style="margin-top:12px">
        <button class="btn primary" id="developer-export" type="button">Download duel log JSON</button>
        <button class="btn" id="developer-import" type="button">Import &amp; open in Replay</button>
        <label>OR IMPORT FILE<input id="developer-file" type="file" accept="application/json,.json"></label>
      </div>
      <div class="status-line" id="developer-status">${escapeHtml(state.developerStatus)}</div>
      <p class="muted">Import verifies the log hash before opening it, so a tampered log is flagged.</p>
    </section>
  </div>`;
}

const RENDERERS = {
  arena: renderArenaScreen,
  replay: renderReplayScreen,
  leaderboard: renderLeaderboardScreen,
  compare: renderCompareScreen,
  developer: renderDeveloperScreen,
};

function stopPlaying() {
  state.playing = false;
  if (state.playTimer) clearInterval(state.playTimer);
  state.playTimer = null;
}

function syncUrl() {
  const next = new URLSearchParams({
    screen: state.screen, seed: state.seed, a: state.botAId, b: state.botBId,
    step: state.step, x: state.compareXId, y: state.compareYId,
  });
  history.replaceState(null, '', `?${next}`);
}

function render() {
  if (!RENDERERS[state.screen]) state.screen = 'arena';
  document.querySelectorAll('[data-screen-button]').forEach((button) => {
    button.classList.toggle('active', button.dataset.screenButton === state.screen);
  });
  document.querySelector('#app').innerHTML = RENDERERS[state.screen]();
  bindScreenEvents();
  syncUrl();
}

function readSeed(inputId) {
  const value = Number(document.querySelector(inputId)?.value);
  return Number.isFinite(value) ? Math.trunc(value) : state.seed;
}

function bindScreenEvents() {
  const on = (selector, event, handler) => document.querySelector(selector)?.addEventListener(event, handler);
  on('#arena-new', 'click', () => {
    stopPlaying();
    state.botAId = document.querySelector('#arena-bot-a').value;
    state.botBId = document.querySelector('#arena-bot-b').value;
    if (state.botAId === state.botBId) state.botBId = listBotIds().find((id) => id !== state.botAId);
    state.seed = readSeed('#arena-seed');
    state.step = 0;
    state.replayLogOverride = null;
    render();
  });
  on('#arena-back', 'click', () => { stopPlaying(); state.step -= 1; render(); });
  on('#arena-forward', 'click', () => { stopPlaying(); state.step += 1; render(); });
  on('#arena-play', 'click', () => {
    if (state.playing) { stopPlaying(); render(); return; }
    if (state.step >= 60) state.step = 0;
    state.playing = true;
    render();
    state.playTimer = setInterval(() => {
      state.step += 1;
      if (state.step >= 60) stopPlaying();
      render();
    }, 850);
  });
  on('#replay-load', 'click', () => {
    state.botAId = document.querySelector('#replay-bot-a').value;
    state.botBId = document.querySelector('#replay-bot-b').value;
    if (state.botAId === state.botBId) state.botBId = listBotIds().find((id) => id !== state.botAId);
    state.seed = readSeed('#replay-seed');
    state.replayLogOverride = null;
    state.step = 0;
    render();
  });
  on('#replay-back', 'click', () => { state.step -= 1; render(); });
  on('#replay-forward', 'click', () => { state.step += 1; render(); });
  on('#replay-slider', 'input', (event) => { state.step = Number(event.target.value); render(); });
  on('#league-run', 'click', () => { state.seed = readSeed('#league-seed'); render(); });
  on('#compare-run', 'click', () => {
    state.compareXId = document.querySelector('#compare-x').value;
    state.compareYId = document.querySelector('#compare-y').value;
    state.seed = readSeed('#compare-seed');
    render();
  });
  document.querySelectorAll('[data-opponent]').forEach((checkbox) => {
    checkbox.addEventListener('change', () => {
      state.opponentIds = [...document.querySelectorAll('[data-opponent]:checked')].map((box) => box.dataset.opponent);
      state.compareXId = document.querySelector('#compare-x').value;
      state.compareYId = document.querySelector('#compare-y').value;
      render();
    });
  });
  on('#developer-export', 'click', () => {
    const text = document.querySelector('#developer-log').value;
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `neon-colosseum-duel-${state.seed}.json`;
    link.click();
    URL.revokeObjectURL(url);
    state.developerStatus = 'Duel log downloaded as JSON.';
    render();
  });
  const importText = (text) => {
    try {
      const { log, hashVerified } = importDuelLogJson(text);
      state.replayLogOverride = log;
      state.seed = log.seed;
      state.step = 60;
      state.screen = 'replay';
      state.developerStatus = hashVerified ? 'Log imported; hash verified.' : 'Log imported, but its hash does not verify.';
    } catch (error) {
      state.developerStatus = `Import failed: ${error.message}`;
    }
    render();
  };
  on('#developer-import', 'click', () => importText(document.querySelector('#developer-log').value));
  on('#developer-file', 'change', async (event) => {
    const file = event.target.files[0];
    if (file) importText(await file.text());
  });
}

document.querySelectorAll('[data-screen-button]').forEach((button) => {
  button.addEventListener('click', () => {
    stopPlaying();
    state.screen = button.dataset.screenButton;
    render();
  });
});

render();

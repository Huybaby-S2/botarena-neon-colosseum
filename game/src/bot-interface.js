// bot-interface.js — the contract every BotArena bot implements.
// A bot is a plain function: it receives the visible state and returns
// one hidden integer bid, or null to pass. Nothing else is required.

export const BOT_INTERFACE_SUMMARY =
  'bid(state) -> integer bid | null (pass). state = { seed, leg, seat, botId, orderIndex, ordersLeft, order: { size, ceiling }, cost, costPerCapacity, capacityLeft }';

export function isPassBid(bid) {
  return bid === null || bid === undefined;
}

export function validateBid(bid, { order, cost, capacityLeft }) {
  if (isPassBid(bid)) return { valid: false, passed: true, reason: 'pass' };
  if (!Number.isInteger(bid)) return { valid: false, passed: false, reason: 'not-an-integer' };
  if (capacityLeft < order.size) return { valid: false, passed: false, reason: 'not-enough-capacity' };
  if (bid <= cost) return { valid: false, passed: false, reason: 'at-or-below-cost' };
  if (bid > order.ceiling) return { valid: false, passed: false, reason: 'above-ceiling' };
  return { valid: true, passed: false, reason: 'valid' };
}

export function describeInvalidBid(reason) {
  const descriptions = {
    pass: 'passed',
    'not-an-integer': 'bid was not a whole number',
    'not-enough-capacity': 'not enough capacity left for this order',
    'at-or-below-cost': 'bid was not above cost',
    'above-ceiling': 'bid was above the price ceiling',
    valid: 'valid bid',
  };
  return descriptions[reason] ?? reason;
}

export function exampleBotSource() {
  return [
    'export const myBot = {',
    "  id: 'my-bot',",
    "  name: 'My Bot',",
    '  bid(state) {',
    '    const { order, cost, capacityLeft } = state;',
    '    if (capacityLeft < order.size) return null; // pass',
    '    const bid = cost + order.size; // aim for 1 point of margin per unit',
    '    return bid <= order.ceiling ? bid : null;',
    '  },',
    '};',
  ].join('\n');
}

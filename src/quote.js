// Price sheet: what a clip costs us at list price, and the margin at a given markup.
//
// Usage:
//   npm run quote              (30% markup)
//   npm run quote -- 40        (40% markup)

import { config } from './config.js';
import { estimateTokens, tokensToUsd, margin, usdToAed } from './cost.js';

const markupPct = Number(process.argv[2] || 30);
const rows = [];

for (const resolution of ['480p', '720p', '1080p']) {
  for (const seconds of [5, 10]) {
    const tokens = estimateTokens(resolution, seconds);
    const cost = tokensToUsd(tokens, config.pricePerMillionTokens);
    const m = margin(cost, cost * (1 + markupPct / 100));
    rows.push({
      Clip: `${seconds}s ${resolution}`,
      Tokens: tokens.toLocaleString(),
      'Our cost (AED)': usdToAed(m.costUsd).toFixed(2),
      'Customer price (AED)': usdToAed(m.sellPriceUsd).toFixed(2),
      'Profit (AED)': usdToAed(m.profitUsd).toFixed(2),
      'Margin %': m.marginPct.toFixed(1),
    });
  }
}

console.log(`List price: $${config.pricePerMillionTokens} per million tokens. Markup: ${markupPct}%.`);
console.log('Estimates only. Real usage comes back in usage.total_tokens; partner discounts are not included.\n');
console.table(rows);

// Cost helpers.
//
// ModelArk bills video by tokens, not by seconds. A good rule of thumb:
//   tokens ≈ width × height × frames per second × seconds ÷ 1024
// Example: 5 s of 720p (1280×720) at 24 fps ≈ 108,000 tokens.
// At $10.70 per million tokens that is about $1.16.
//
// This is only an estimate for quoting. The real number comes back in the
// task result as usage.total_tokens, and that is what gets billed.

const FPS = 24;
const USD_TO_AED = 3.6725; // AED is pegged to the US dollar

// Approximate frame size for each resolution (16:9 shown; other ratios have a similar pixel count).
export const PIXELS = {
  '480p': 854 * 480,
  '720p': 1280 * 720,
  '1080p': 1920 * 1080,
  '4k': 3840 * 2160,
};

export function estimateTokens(resolution, seconds) {
  const pixels = PIXELS[resolution];
  if (!pixels) throw new Error(`Unknown resolution "${resolution}". Use one of: ${Object.keys(PIXELS).join(', ')}`);
  if (!(seconds > 0)) throw new Error('Duration must be a positive number of seconds');
  return Math.round((pixels * FPS * seconds) / 1024);
}

export function tokensToUsd(tokens, pricePerMillionTokens) {
  return (tokens / 1_000_000) * pricePerMillionTokens;
}

export function usdToAed(usd) {
  return usd * USD_TO_AED;
}

// What a reseller earns on one clip: our cost vs the price we charge the customer.
export function margin(costUsd, sellPriceUsd) {
  const profit = sellPriceUsd - costUsd;
  return {
    costUsd,
    sellPriceUsd,
    profitUsd: profit,
    marginPct: sellPriceUsd > 0 ? (profit / sellPriceUsd) * 100 : 0,
  };
}

export function formatMoney(usd) {
  return `$${usd.toFixed(3)} (AED ${usdToAed(usd).toFixed(2)})`;
}

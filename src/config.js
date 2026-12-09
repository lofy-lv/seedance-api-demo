// Reads settings from .env so no key or price is hard-coded.
import 'dotenv/config';

export const config = {
  apiKey: process.env.ARK_API_KEY || '',
  baseUrl: (process.env.ARK_BASE_URL || 'https://ark.ap-southeast.bytepluses.com/api/v3').replace(/\/$/, ''),
  model: process.env.ARK_MODEL || 'dreamina-seedance-2-5-260628',
  pricePerMillionTokens: Number(process.env.PRICE_PER_M_TOKENS || 10.7),
  publicBaseUrl: (process.env.PUBLIC_BASE_URL || '').replace(/\/$/, ''),
  port: Number(process.env.PORT || 3000),
  mock: process.env.MOCK === '1',
};

// Fail early with a clear message instead of a confusing 401 later.
export function checkConfig() {
  if (!config.mock && !config.apiKey) {
    throw new Error('ARK_API_KEY is missing. Add it to .env, or set MOCK=1 to try the demo without a key.');
  }
}

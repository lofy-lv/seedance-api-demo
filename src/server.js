// Local server: npm start
import app from './app.js';
import { config } from './config.js';

const publicBase = config.publicBaseUrl || (config.mock ? `http://localhost:${config.port}` : '');

app.listen(config.port, () => {
  console.log(`Demo running on http://localhost:${config.port}${config.mock ? '  (MOCK mode)' : ''}`);
  console.log(publicBase ? `Webhooks: ${publicBase}/webhooks/ark` : 'Webhooks off (no PUBLIC_BASE_URL); using polling');
});

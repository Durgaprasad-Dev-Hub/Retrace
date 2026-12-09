import { createApp } from './app.js';
import { config, assertConfig } from './config.js';
import { connectDb } from './db.js';

assertConfig();
const app = createApp();
connectDb()
  .then(() => console.log('[db] connected'))
  .catch((e) => { console.error('[db] connection failed:', e.message); process.exit(1); });
const server = app.listen(config.port, '0.0.0.0', () => console.log(`[retrace] listening on 0.0.0.0:${config.port}`));
process.on('SIGTERM', () => server.close(() => process.exit(0)));

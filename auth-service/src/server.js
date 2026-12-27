import app from './app.js';
import { config } from './config.js';
import { pool, query } from './db/pool.js';
import { migrate } from './db/migrate.js';
import { seedAdmin } from './controllers/auth.controller.js';

await migrate();
await seedAdmin();

const server = app.listen(config.port, () => console.log(`[auth-service] http://0.0.0.0:${config.port}`));

const stop = () => server.close(() => pool.end().then(() => process.exit(0)));
process.on('SIGTERM', stop);
process.on('SIGINT', stop);

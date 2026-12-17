import { createApp } from './app';
import { connectDb } from './config/db';
import { env } from './config/env';
import { startScheduler } from './services/notification.service';

async function main() {
  await connectDb();
  const app = createApp();
  // Render provides PORT; bind to all interfaces.
  const server = app.listen(env.PORT, '0.0.0.0', () => console.log(`Nemo AI API listening on port ${env.PORT}`));
  startScheduler();
  const shutdown = () => server.close(() => process.exit(0));
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

main().catch((e) => {
  console.error('Failed to start server:', e?.message);
  process.exit(1);
});

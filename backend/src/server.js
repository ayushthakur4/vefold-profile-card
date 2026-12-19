import { env } from './config/env.js';
import { createApp } from './app.js';

const app = createApp();
const server = app.listen(env.port, env.host, () => {
  console.log(`Server listening on http://${env.host}:${env.port} (${env.nodeEnv})`);
});

function shutdown(signal) {
  console.log(`Received ${signal}, shutting down gracefully...`);
  server.close(() => {
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 5000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

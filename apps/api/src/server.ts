import { createApp } from './app.js';
import { env } from './config/env.js';
import { prisma } from './config/prisma.js';

const app = createApp();

const server = app.listen(env.PORT, () => {
  console.log(
    JSON.stringify({
      level: 'info',
      event: 'SERVER_STARTED',
      port: env.PORT,
      environment: env.NODE_ENV,
      timestamp: new Date().toISOString(),
    }),
  );
});

let isShuttingDown = false;

async function shutdown(signal: string) {
  if (isShuttingDown) return;
  isShuttingDown = true;

  console.log(
    JSON.stringify({
      level: 'info',
      event: 'SERVER_SHUTDOWN_STARTED',
      signal,
      timestamp: new Date().toISOString(),
    }),
  );

  const forceTimer = setTimeout(() => {
    console.error(
      JSON.stringify({
        level: 'error',
        event: 'SERVER_SHUTDOWN_FORCED',
        timestamp: new Date().toISOString(),
      }),
    );
    process.exit(1);
  }, 10000);
  forceTimer.unref();

  server.close(async () => {
    await prisma.$disconnect();
    clearTimeout(forceTimer);
    console.log(
      JSON.stringify({
        level: 'info',
        event: 'SERVER_SHUTDOWN_COMPLETE',
        timestamp: new Date().toISOString(),
      }),
    );
    process.exit(0);
  });
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('unhandledRejection', (reason) => {
  console.error(
    JSON.stringify({
      level: 'error',
      event: 'UNHANDLED_REJECTION',
      reason: reason instanceof Error ? reason.message : String(reason),
      timestamp: new Date().toISOString(),
    }),
  );
});

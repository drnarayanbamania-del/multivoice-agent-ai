import { app, config } from './app.js';

const server = app.listen(config.port, config.host, () => {
  console.log(`Narayan AI API listening on ${config.host}:${config.port}`);
});

function shutdown(signal) {
  console.log(`[api] ${signal} received; closing HTTP server.`);
  server.close((error) => {
    if (error) {
      console.error('[api] Error while closing server:', error);
      process.exitCode = 1;
    }
  });
}

process.once('SIGTERM', () => shutdown('SIGTERM'));
process.once('SIGINT', () => shutdown('SIGINT'));

import { buildApp } from './app';
import { openDb } from './db';

const app = buildApp(openDb(), { logger: true });

const host = '127.0.0.1';
const port = Number(process.env['PORT'] ?? 3000);

await app.listen({ host, port });

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    void app.close().then(() => process.exit(0));
  });
}

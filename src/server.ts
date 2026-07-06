import 'dotenv/config';
import { buildApp } from './app.js';
import { env } from './config/env.js';

async function main(): Promise<void> {
  const app = await buildApp();
  await app.listen({ port: env.port, host: env.host });
  console.log(`Business data API listening on http://${env.host}:${env.port}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

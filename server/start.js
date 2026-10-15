import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { connect, disconnect } from './database.js';
import { api } from './api.js';
import { seed } from './seed.js';
import { credentials } from './validation.js';

const app = express();
const server = http.createServer(app);
const port = Number(process.env.PORT || 5173);
let vite;
let stopping = false;

async function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  server.close();
  await vite?.close();
  await disconnect();
  process.exit(code);
}
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => stop());

async function start() {
  mkdirSync('.data', { recursive: true });
  const file = '.data/local.json';
  if (!existsSync(file)) {
    writeFileSync(
      file,
      JSON.stringify(
        {
          secret: randomBytes(48).toString('hex'),
          adminPassword: randomBytes(12).toString('base64url'),
        },
        null,
        2,
      ),
      { flag: 'wx', mode: 0o600 },
    );
  }
  const local = JSON.parse(readFileSync(file, 'utf8'));
  const secret = process.env.JWT_SECRET || local.secret;
  if (secret.length < 32) throw new Error('JWT_SECRET must be at least 32 characters.');
  const { email, password } = credentials({
    email: process.env.ADMIN_EMAIL || 'admin@shopkart.local',
    password: process.env.ADMIN_PASSWORD || local.adminPassword,
  });
  await connect(process.env.MONGO_URI);
  await seed(email, password);
  app.disable('x-powered-by');
  app.use('/api', api(secret));
  if (process.argv.includes('--built')) {
    if (!existsSync('client/dist/index.html')) throw new Error('Run npm run build first.');
    app.use(express.static('client/dist'));
  } else {
    const { createServer } = await import('vite');
    vite = await createServer({
      root: path.resolve('client'),
      server: {
        middlewareMode: true,
        hmr: { server },
        fs: { allow: [path.resolve('client'), path.resolve('node_modules')] },
      },
    });
    app.use(vite.middlewares);
  }
  server.once('error', (err) => {
    console.error('Could not open port', port, err.code);
    stop(1);
  });
  server.listen(port, '127.0.0.1', () => {
    console.log('\nShopKart is ready at http://127.0.0.1:' + port);
    console.log('Admin email:', email);
    console.log(
      process.env.ADMIN_PASSWORD
        ? 'Admin password set via .env'
        : 'Initial local admin password: ' + password,
    );
    console.log('Customer: select Sign in → Create account. Press Ctrl+C to stop.\n');
  });
}

start().catch(async (err) => {
  console.error('Startup failed:', err.message);
  console.error('See README.md for MongoDB and port troubleshooting.');
  await stop(1);
});

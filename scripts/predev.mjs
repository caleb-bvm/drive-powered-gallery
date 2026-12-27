/*
 * Runs before `npm run dev`. On a computer that shares its content with the site
 * in Docker (DOCKER_DB_PORT in .env.local), it starts the database and closes the
 * Docker site, so localhost:3000 and 127.0.0.1:3000 both show the development site.
 * Without that setting it does nothing.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { parseEnv } from 'node:util';

const local = fs.existsSync('.env.local') ? parseEnv(fs.readFileSync('.env.local', 'utf8')) : {};
if (local.DOCKER_DB_PORT && !local.DATABASE_URL) {
  const compose = (...args) => spawnSync('docker', ['compose', ...args], { cwd: 'deploy', encoding: 'utf8' });
  const db = compose('up', '-d', '--wait', 'db');
  if (db.status !== 0) {
    console.error(`${db.stderr || db.error?.message || ''}\nThe database did not start. Open Docker Desktop, wait until it is ready and run npm run dev again.\n`);
    process.exit(1);
  }
  const app = compose('stop', 'app');
  if (app.status !== 0) {
    console.error(`${app.stderr}\nThe site in Docker could not be closed.\n`);
    process.exit(1);
  }
  console.log('The site in Docker is closed while you work here. To open it again: docker compose up -d --build, in deploy/.');
}

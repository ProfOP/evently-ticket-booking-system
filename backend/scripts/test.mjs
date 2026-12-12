import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { rmSync } from 'node:fs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = { ...process.env, NODE_ENV: 'test', DATABASE_URL: 'file:./test.db', JWT_SECRET: 'test-only-secret-that-is-long-enough-123456' };
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

rmSync(path.join(root, 'prisma', 'test.db'), { force: true });
const initialize = spawnSync(process.platform === 'win32' ? 'python' : 'python3', ['scripts/initialize-database.py'], { cwd: root, env, stdio: 'inherit' });
if (initialize.status !== 0) process.exit(initialize.status ?? 1);
const args = ['exec', 'vitest', '--', 'run', ...process.argv.slice(2)];
const tests = spawnSync(npm, args, { cwd: root, env, stdio: 'inherit', shell: process.platform === 'win32' });
process.exit(tests.status ?? 1);

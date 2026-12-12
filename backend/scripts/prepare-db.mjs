import 'dotenv/config';
import { closeSync, existsSync, mkdirSync, openSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const databaseUrl = process.env.DATABASE_URL ?? 'file:./dev.db';
if (!databaseUrl.startsWith('file:')) {
  throw new Error('This local setup expects DATABASE_URL to use a SQLite file: URL.');
}

const schemaDirectory = path.dirname(fileURLToPath(new URL('../prisma/schema.prisma', import.meta.url)));
const databaseFile = path.resolve(schemaDirectory, databaseUrl.slice('file:'.length).split('?')[0]);
mkdirSync(path.dirname(databaseFile), { recursive: true });
if (!existsSync(databaseFile)) closeSync(openSync(databaseFile, 'a'));

import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import eventCodes from '../src/seed/demo-event-codes.json' with { type: 'json' };

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)) });

const prisma = new PrismaClient();

export async function getSeedStatus(client = prisma) {
  const admin = await client.user.findFirst({ where: { role: 'ADMIN' }, select: { id: true } });
  const events = await client.event.count({ where: { eventCode: { in: eventCodes } } });
  if (!admin) return 'SEED_ADMIN_REQUIRED';
  if (events !== eventCodes.length) return 'SEED_EVENTS_REQUIRED';
  return 'SEED_READY';
}

async function main() {
  try {
    console.log(await getSeedStatus());
  } finally {
    await prisma.$disconnect();
  }
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  await main();
}

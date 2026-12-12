import { PrismaClient } from '@prisma/client';
import { env } from '../src/config/env.js';
import { seedEvently } from '../src/seed/catalogue.js';

const prisma = new PrismaClient();
const result = await seedEvently(prisma, env);
console.info(`Administrator account ${result.administrator}; verified ${result.eventCount} demonstration event definitions.`);
await prisma.$disconnect();

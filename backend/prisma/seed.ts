import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { env } from '../src/config/env.js';

if (!env.ADMIN_NAME || !env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) {
  throw new Error('ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD must be set before seeding an administrator.');
}
if (env.ADMIN_PASSWORD.length < 12) throw new Error('ADMIN_PASSWORD must contain at least 12 characters.');

const prisma = new PrismaClient();
const adminEmail = env.ADMIN_EMAIL.toLowerCase();
const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, 12);
await prisma.user.upsert({ where: { email: adminEmail }, update: { name: env.ADMIN_NAME, role: 'ADMIN' }, create: { name: env.ADMIN_NAME, email: adminEmail, passwordHash, role: 'ADMIN' } });

const events = [
  { eventCode: 'EVT-CONCERT-01', name: 'Bengaluru Sound Sessions', venue: 'Palace Grounds, Bengaluru', category: 'Concert', days: 20, price: 799, seatsAvailable: 850, description: 'An open-air evening of indie artists, warm lights, and loud choruses.' },
  { eventCode: 'EVT-CONF-01', name: 'The Future, Together', venue: 'NIMHANS Convention Centre, Bengaluru', category: 'Conference', days: 32, price: 1499, seatsAvailable: 320, description: 'A day for curious minds to explore what comes next.' },
  { eventCode: 'EVT-SPORT-01', name: 'Bengaluru City Derby', venue: 'Sree Kanteerava Stadium', category: 'Sports', days: 45, price: 499, seatsAvailable: 1200, description: 'Bring your colours. Bring your voice. Be part of the roar.' },
  { eventCode: 'EVT-THEATRE-01', name: 'The Glass Garden', venue: 'Ranga Shankara, Bengaluru', category: 'Theatre', days: 17, price: 650, seatsAvailable: 180, description: 'A tender new play about the stories we inherit.' },
  { eventCode: 'EVT-FEST-01', name: 'Evening of Small Wonders', venue: 'Jayamahal Palace, Bengaluru', category: 'Festival', days: 61, price: 325, seatsAvailable: 560, description: 'Food, craft, local makers, and live music beneath the trees.' },
].map(({ days, price, ...event }) => ({ ...event, dateTime: new Date(Date.now() + days * 24 * 60 * 60 * 1000), ticketPricePaise: Math.round(price * 100) }));

for (const event of events) await prisma.event.upsert({ where: { eventCode: event.eventCode }, update: {}, create: event });
console.info(`Seeded administrator ${adminEmail} and ${events.length} demonstration events.`);
await prisma.$disconnect();

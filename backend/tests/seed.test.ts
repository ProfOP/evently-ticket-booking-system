import bcrypt from 'bcryptjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/config/database.js';
import { DEMO_EVENT_CODES, getSeedStatus, seedEvently } from '../src/seed/catalogue.js';

const adminEnv = {
  ADMIN_NAME: 'Evently Administrator',
  ADMIN_EMAIL: 'organizer@example.local',
  ADMIN_PASSWORD: 'LocalOrganizerPass!',
};

describe('administrator and demonstration seed safety', () => {
  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
  });

  it('creates an administrator and all demonstration events on a fresh database', async () => {
    expect(await getSeedStatus(prisma)).toBe('SEED_ADMIN_REQUIRED');
    const result = await seedEvently(prisma, adminEnv);
    expect(result.administrator).toBe('created');
    expect(result.eventCount).toBe(DEMO_EVENT_CODES.length);
    expect(await getSeedStatus(prisma)).toBe('SEED_READY');
    const admin = await prisma.user.findUniqueOrThrow({ where: { email: adminEnv.ADMIN_EMAIL } });
    expect(admin.role).toBe('ADMIN');
    expect(admin.passwordHash).not.toBe(adminEnv.ADMIN_PASSWORD);
    expect(await bcrypt.compare(adminEnv.ADMIN_PASSWORD, admin.passwordHash)).toBe(true);
  });

  it('preserves an existing administrator when credentials are omitted', async () => {
    await seedEvently(prisma, adminEnv);
    const before = await prisma.user.findUniqueOrThrow({ where: { email: adminEnv.ADMIN_EMAIL } });
    const result = await seedEvently(prisma, {});
    expect(result.administrator).toBe('preserved');
    const after = await prisma.user.findUniqueOrThrow({ where: { email: adminEnv.ADMIN_EMAIL } });
    expect(after.passwordHash).toBe(before.passwordHash);
    expect(after.role).toBe('ADMIN');
    expect(await prisma.user.count({ where: { role: 'ADMIN' } })).toBe(1);
  });

  it('does not promote or overwrite an ordinary user who owns the configured admin email', async () => {
    const passwordHash = await bcrypt.hash('UserKeptPassword!', 12);
    await prisma.user.create({
      data: { name: 'Asha Rao', email: adminEnv.ADMIN_EMAIL, passwordHash, role: 'USER' },
    });
    await expect(seedEvently(prisma, adminEnv)).rejects.toThrow(/non-administrator account/);
    const user = await prisma.user.findUniqueOrThrow({ where: { email: adminEnv.ADMIN_EMAIL } });
    expect(user.role).toBe('USER');
    expect(user.passwordHash).toBe(passwordHash);
    expect(await prisma.user.count({ where: { role: 'ADMIN' } })).toBe(0);
  });

  it('does not reset existing demonstration inventory, prices, or bookings', async () => {
    await seedEvently(prisma, adminEnv);
    const concert = await prisma.event.findUniqueOrThrow({ where: { eventCode: 'EVT-CONCERT-01' } });
    const user = await prisma.user.create({
      data: { name: 'Asha Rao', email: 'asha@example.com', passwordHash: await bcrypt.hash('StrongPassword123!', 12) },
    });
    await prisma.booking.create({
      data: {
        userId: user.id,
        eventId: concert.id,
        tickets: 2,
        unitPricePaise: concert.ticketPricePaise,
        totalPricePaise: concert.ticketPricePaise * 2,
      },
    });
    await prisma.event.update({
      where: { id: concert.id },
      data: { seatsAvailable: concert.seatsAvailable - 2, ticketPricePaise: 99900 },
    });
    await prisma.event.delete({ where: { eventCode: 'EVT-EXPO-01' } });
    expect(await getSeedStatus(prisma)).toBe('SEED_EVENTS_REQUIRED');

    await seedEvently(prisma, adminEnv);
    const afterConcert = await prisma.event.findUniqueOrThrow({ where: { eventCode: 'EVT-CONCERT-01' } });
    expect(afterConcert.seatsAvailable).toBe(concert.seatsAvailable - 2);
    expect(afterConcert.ticketPricePaise).toBe(99900);
    expect(await prisma.booking.count()).toBe(1);
    expect(await prisma.event.findUnique({ where: { eventCode: 'EVT-EXPO-01' } })).not.toBeNull();
    expect(await getSeedStatus(prisma)).toBe('SEED_READY');
  });
});

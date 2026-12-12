import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { prisma } from '../src/config/database.js';

const inTwoDays = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();

async function register(name: string, email: string) {
  const response = await request(app).post('/api/auth/register').send({
    name,
    email,
    password: 'StrongPassword123!',
    role: 'ADMIN',
  });
  return response;
}

async function login(email: string) {
  const response = await request(app).post('/api/auth/login').send({
    email,
    password: 'StrongPassword123!',
  });
  return response.body.data.token as string;
}

async function createEvent(token: string, seatsAvailable = 5) {
  return request(app)
    .post('/api/events')
    .set('Authorization', `Bearer ${token}`)
    .send({
      eventCode: 'MUSIC001',
      name: 'Bengaluru Music Festival',
      venue: 'Palace Grounds',
      category: 'Concert',
      dateTime: inTwoDays,
      ticketPrice: 499,
      seatsAvailable,
    });
}

describe('Evently REST API', () => {
  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
  });

  it('requires authentication for event discovery', async () => {
    const response = await request(app).get('/api/events');
    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
  });

  it('registers ordinary users and prevents privilege escalation', async () => {
    const response = await register('Asha Rao', 'ASHA@example.com');
    expect(response.status).toBe(201);
    expect(response.body.data.user).not.toHaveProperty('passwordHash');
    expect(response.body.data.user.role).toBe('USER');
    const persisted = await prisma.user.findUniqueOrThrow({ where: { email: 'asha@example.com' } });
    expect(persisted.passwordHash).not.toBe('StrongPassword123!');
  });

  it('rejects duplicate event codes at creation and update', async () => {
    const adminResponse = await register('Admin', 'admin@example.com');
    const adminId = adminResponse.body.data.user.id as string;
    await prisma.user.update({ where: { id: adminId }, data: { role: 'ADMIN' } });
    const adminToken = await login('admin@example.com');
    const first = await createEvent(adminToken);
    expect(first.status).toBe(201);
    expect((await createEvent(adminToken, 10)).status).toBe(409);
    const second = await request(app).post('/api/events').set('Authorization', `Bearer ${adminToken}`).send({
      eventCode: 'SPORTS002', name: 'City Match', venue: 'Arena', category: 'Sports',
      dateTime: inTwoDays, ticketPrice: 200, seatsAvailable: 20,
    });
    expect(second.status).toBe(201);
    expect((await request(app).put(`/api/events/${second.body.data.id}`).set('Authorization', `Bearer ${adminToken}`).send({ eventCode: 'MUSIC001' })).status).toBe(409);
    expect((await request(app).put(`/api/events/${first.body.data.id}`).set('Authorization', `Bearer ${adminToken}`).send({ eventCode: 'MUSIC001' })).status).toBe(200);
  });

  it('books atomically at the current price and preserves booking history after a price change', async () => {
    const admin = await register('Admin', 'admin@example.com');
    await prisma.user.update({ where: { id: admin.body.data.user.id }, data: { role: 'ADMIN' } });
    const adminToken = await login('admin@example.com');
    const event = await createEvent(adminToken, 5);
    const user = await register('Asha Rao', 'asha@example.com');
    const userToken = user.body.data.token as string;
    const booking = await request(app).post(`/api/events/${event.body.data.id}/book`).set('Authorization', `Bearer ${userToken}`).send({ tickets: 2 });
    expect(booking.status).toBe(201);
    expect(booking.body.data.totalPrice).toBe(998);
    expect(booking.body.data.event.seatsAvailable).toBe(3);
    await request(app).put(`/api/events/${event.body.data.id}`).set('Authorization', `Bearer ${adminToken}`).send({ ticketPrice: 599 });
    const history = await request(app).get('/api/bookings/me').set('Authorization', `Bearer ${userToken}`);
    expect(history.body.data[0].totalPrice).toBe(998);
  });

  it('rejects invalid quantities without changing inventory', async () => {
    const admin = await register('Admin', 'admin@example.com');
    await prisma.user.update({ where: { id: admin.body.data.user.id }, data: { role: 'ADMIN' } });
    const event = await createEvent(await login('admin@example.com'), 3);
    const user = await register('Asha Rao', 'asha@example.com');
    for (const tickets of [0, -1, 1.5, 4, 'two', null]) {
      const result = await request(app).post(`/api/events/${event.body.data.id}/book`).set('Authorization', `Bearer ${user.body.data.token}`).send({ tickets });
      expect(result.status).toBe(400);
    }
    expect((await prisma.event.findUniqueOrThrow({ where: { id: event.body.data.id } })).seatsAvailable).toBe(3);
    expect(await prisma.booking.count()).toBe(0);
  });

  it('allows only the owner to cancel and restores inventory exactly once', async () => {
    const admin = await register('Admin', 'admin@example.com');
    await prisma.user.update({ where: { id: admin.body.data.user.id }, data: { role: 'ADMIN' } });
    const event = await createEvent(await login('admin@example.com'), 5);
    const owner = await register('Asha Rao', 'asha@example.com');
    const other = await register('Bala Sen', 'bala@example.com');
    const booking = await request(app).post(`/api/events/${event.body.data.id}/book`).set('Authorization', `Bearer ${owner.body.data.token}`).send({ tickets: 2 });
    const path = `/api/bookings/${booking.body.data.id}/cancel`;
    expect((await request(app).post(path).set('Authorization', `Bearer ${other.body.data.token}`)).status).toBe(403);
    expect((await request(app).post(path).set('Authorization', `Bearer ${owner.body.data.token}`)).status).toBe(200);
    expect((await request(app).post(path).set('Authorization', `Bearer ${owner.body.data.token}`)).status).toBe(409);
    expect((await prisma.event.findUniqueOrThrow({ where: { id: event.body.data.id } })).seatsAvailable).toBe(5);
  });

  it('prevents overselling when users race to book the remaining seats', async () => {
    const admin = await register('Admin', 'admin@example.com');
    await prisma.user.update({ where: { id: admin.body.data.user.id }, data: { role: 'ADMIN' } });
    const event = await createEvent(await login('admin@example.com'), 5);
    const first = await register('Asha Rao', 'asha@example.com');
    const second = await register('Bala Sen', 'bala@example.com');
    const results = await Promise.all([
      request(app).post(`/api/events/${event.body.data.id}/book`).set('Authorization', `Bearer ${first.body.data.token}`).send({ tickets: 4 }),
      request(app).post(`/api/events/${event.body.data.id}/book`).set('Authorization', `Bearer ${second.body.data.token}`).send({ tickets: 4 }),
    ]);
    expect(results.map((result) => result.status).sort()).toEqual([201, 409]);
    expect((await prisma.event.findUniqueOrThrow({ where: { id: event.body.data.id } })).seatsAvailable).toBe(1);
    expect(await prisma.booking.count()).toBe(1);
  });
});

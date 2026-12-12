import request from 'supertest';
import jwt from 'jsonwebtoken';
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

  it('rejects malformed and expired bearer tokens', async () => {
    const expired = jwt.sign({ role: 'USER' }, process.env.JWT_SECRET!, { subject: 'missing-user', expiresIn: -1 });
    for (const token of ['not-a-jwt', expired]) {
      const response = await request(app).get('/api/events').set('Authorization', `Bearer ${token}`);
      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('UNAUTHENTICATED');
    }
  });

  it('returns basic process health without authentication', async () => {
    const response = await request(app).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe('ok');
  });

  it('registers ordinary users and prevents privilege escalation', async () => {
    const response = await register('Asha Rao', 'ASHA@example.com');
    expect(response.status).toBe(201);
    expect(response.body.data.user).not.toHaveProperty('passwordHash');
    expect(response.body.data.user.role).toBe('USER');
    const persisted = await prisma.user.findUniqueOrThrow({ where: { email: 'asha@example.com' } });
    expect(persisted.passwordHash).not.toBe('StrongPassword123!');
  });

  it('normalizes duplicate registrations and returns a generic login failure', async () => {
    expect((await register('Asha Rao', 'ASHA@example.com')).status).toBe(201);
    expect((await register('Another Asha', 'asha@example.com')).status).toBe(409);
    const failed = await request(app).post('/api/auth/login').send({ email: 'asha@example.com', password: 'not-the-password' });
    expect(failed.status).toBe(401);
    expect(failed.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('uses independent event search filters and restricts inventory changes to admins', async () => {
    const admin = await register('Admin', 'admin@example.com');
    await prisma.user.update({ where: { id: admin.body.data.user.id }, data: { role: 'ADMIN' } });
    const adminToken = await login('admin@example.com');
    const first = await createEvent(adminToken, 5);
    const second = await request(app).post('/api/events').set('Authorization', `Bearer ${adminToken}`).send({ eventCode: 'THEATRE002', name: 'Evening Play', venue: 'Ranga Shankara', category: 'Theatre', dateTime: inTwoDays, ticketPrice: 250, seatsAvailable: 12 });
    expect((await request(app).get('/api/events/search?category=Concert').set('Authorization', `Bearer ${adminToken}`)).body.data.map((event: { id: string }) => event.id)).toEqual([first.body.data.id]);
    expect((await request(app).get('/api/events/search?venue=Ranga').set('Authorization', `Bearer ${adminToken}`)).body.data.map((event: { id: string }) => event.id)).toEqual([second.body.data.id]);
    expect((await request(app).get('/api/events/search?minPrice=300&maxPrice=700').set('Authorization', `Bearer ${adminToken}`)).body.data.map((event: { id: string }) => event.id)).toEqual([first.body.data.id]);
    const user = await register('Asha Rao', 'asha@example.com');
    expect((await request(app).post(`/api/events/${first.body.data.id}/add-seats`).set('Authorization', `Bearer ${user.body.data.token}`).send({ seats: 3 })).status).toBe(403);
    for (const seats of [0, -1, 1.5, '2', 100001]) {
      expect((await request(app).post(`/api/events/${first.body.data.id}/add-seats`).set('Authorization', `Bearer ${adminToken}`).send({ seats })).status).toBe(400);
    }
    const updated = await request(app).post(`/api/events/${first.body.data.id}/add-seats`).set('Authorization', `Bearer ${adminToken}`).send({ seats: 3 });
    expect(updated.body.data.seatsAvailable).toBe(8);
  });

  it('combines case-insensitive name and venue search with inclusive IST date and price boundaries', async () => {
    const admin = await register('Admin', 'admin@example.com');
    await prisma.user.update({ where: { id: admin.body.data.user.id }, data: { role: 'ADMIN' } });
    const adminToken = await login('admin@example.com');
    const target = await createEvent(adminToken, 5);
    await request(app).post('/api/events').set('Authorization', `Bearer ${adminToken}`).send({
      eventCode: 'OTHER002', name: 'Sounding Board', venue: 'Ranga Shankara', category: 'Theatre',
      dateTime: inTwoDays, ticketPrice: 499, seatsAvailable: 10,
    });
    const date = new Date(inTwoDays).toISOString();
    const found = await request(app).get(`/api/events/search?name=BENGALURU&venue=PALACE&category=Concert&startDate=${encodeURIComponent(date)}&endDate=${encodeURIComponent(date)}&minPrice=499&maxPrice=499`).set('Authorization', `Bearer ${adminToken}`);
    expect(found.status).toBe(200);
    expect(found.body.data.map((event: { id: string }) => event.id)).toEqual([target.body.data.id]);
    expect((await request(app).get(`/api/events/search?startDate=${encodeURIComponent(date)}&endDate=${encodeURIComponent(date)}&minPrice=499.01&maxPrice=499`).set('Authorization', `Bearer ${adminToken}`)).status).toBe(400);
    expect((await request(app).get(`/api/events/search?startDate=${encodeURIComponent(new Date(Date.now() + 3 * 86400000).toISOString())}&endDate=${encodeURIComponent(date)}`).set('Authorization', `Bearer ${adminToken}`)).status).toBe(400);
  });

  it('keeps sold-out upcoming events visible while excluding past events', async () => {
    const admin = await register('Admin', 'admin@example.com');
    await prisma.user.update({ where: { id: admin.body.data.user.id }, data: { role: 'ADMIN' } });
    const adminToken = await login('admin@example.com');
    const soldOut = await request(app).post('/api/events').set('Authorization', `Bearer ${adminToken}`).send({
      eventCode: 'SOLDOUT1', name: 'Sold Out Show', venue: 'Main Hall', category: 'Concert',
      dateTime: inTwoDays, ticketPrice: 250, seatsAvailable: 0,
    });
    const past = await request(app).post('/api/events').set('Authorization', `Bearer ${adminToken}`).send({
      eventCode: 'PAST0001', name: 'Yesterday Show', venue: 'Main Hall', category: 'Concert',
      dateTime: new Date(Date.now() - 86400000).toISOString(), ticketPrice: 250, seatsAvailable: 10,
    });
    const user = await register('Asha Rao', 'asha@example.com');
    const token = user.body.data.token as string;
    const listed = await request(app).get('/api/events').set('Authorization', `Bearer ${token}`);
    expect(listed.body.data.map((event: { id: string }) => event.id)).toContain(soldOut.body.data.id);
    expect(listed.body.data.map((event: { id: string }) => event.id)).not.toContain(past.body.data.id);
    expect((await request(app).post(`/api/events/${soldOut.body.data.id}/book`).set('Authorization', `Bearer ${token}`).send({ tickets: 1 })).status).toBe(409);
  });

  it('rejects bookings after event start and protects event history from deletion', async () => {
    const admin = await register('Admin', 'admin@example.com');
    await prisma.user.update({ where: { id: admin.body.data.user.id }, data: { role: 'ADMIN' } });
    const adminToken = await login('admin@example.com');
    const event = await request(app).post('/api/events').set('Authorization', `Bearer ${adminToken}`).send({ eventCode: 'PAST001', name: 'Earlier Event', venue: 'Hall', category: 'Theatre', dateTime: new Date(Date.now() - 1000).toISOString(), ticketPrice: 200, seatsAvailable: 5 });
    const user = await register('Asha Rao', 'asha@example.com');
    expect((await request(app).post(`/api/events/${event.body.data.id}/book`).set('Authorization', `Bearer ${user.body.data.token}`).send({ tickets: 1 })).status).toBe(409);
    const upcoming = await createEvent(adminToken, 5);
    const booking = await request(app).post(`/api/events/${upcoming.body.data.id}/book`).set('Authorization', `Bearer ${user.body.data.token}`).send({ tickets: 1 });
    expect((await request(app).delete(`/api/events/${upcoming.body.data.id}`).set('Authorization', `Bearer ${adminToken}`)).status).toBe(409);
    expect((await request(app).get('/api/events/search?category=Concert').set('Authorization', `Bearer ${adminToken}`)).body.data.map((entry: { id: string }) => entry.id)).not.toContain(event.body.data.id);
    expect(booking.status).toBe(201);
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
    const repriced = await request(app).put(`/api/events/${event.body.data.id}`).set('Authorization', `Bearer ${adminToken}`).send({ ticketPrice: 599 });
    expect(repriced.body.data.ticketPrice).toBe(599);
    const history = await request(app).get('/api/bookings/me').set('Authorization', `Bearer ${userToken}`);
    expect(history.body.data[0].totalPrice).toBe(998);
  });

  it('rejects invalid quantities without changing inventory', async () => {
    const admin = await register('Admin', 'admin@example.com');
    await prisma.user.update({ where: { id: admin.body.data.user.id }, data: { role: 'ADMIN' } });
    const event = await createEvent(await login('admin@example.com'), 3);
    const user = await register('Asha Rao', 'asha@example.com');
    for (const tickets of [0, -1, 1.5, '1', 'two', null, 10001]) {
      const result = await request(app).post(`/api/events/${event.body.data.id}/book`).set('Authorization', `Bearer ${user.body.data.token}`).send({ tickets });
      expect(result.status).toBe(400);
    }
    const oversold = await request(app).post(`/api/events/${event.body.data.id}/book`).set('Authorization', `Bearer ${user.body.data.token}`).send({ tickets: 4 });
    expect(oversold.status).toBe(409);
    expect((await prisma.event.findUniqueOrThrow({ where: { id: event.body.data.id } })).seatsAvailable).toBe(3);
    expect(await prisma.booking.count()).toBe(0);
    expect((await request(app).post(`/api/events/${event.body.data.id}/book`).set('Authorization', `Bearer ${user.body.data.token}`).send({ tickets: 3 })).status).toBe(201);
    expect((await prisma.event.findUniqueOrThrow({ where: { id: event.body.data.id } })).seatsAvailable).toBe(0);
    expect((await request(app).post('/api/events/not-an-event/book').set('Authorization', `Bearer ${user.body.data.token}`).send({ tickets: 1 })).status).toBe(404);
  });

  it('does not allow cancelling after event start or alter the confirmed booking', async () => {
    const user = await register('Asha Rao', 'asha@example.com');
    const event = await prisma.event.create({ data: {
      eventCode: 'PAST-CANCEL', name: 'Already Started', venue: 'Hall', category: 'Concert',
      dateTime: new Date(Date.now() - 1000), ticketPricePaise: 30000, seatsAvailable: 3,
    } });
    const booking = await prisma.booking.create({ data: { userId: user.body.data.user.id, eventId: event.id, tickets: 2, unitPricePaise: 30000, totalPricePaise: 60000 } });
    const response = await request(app).post(`/api/bookings/${booking.id}/cancel`).set('Authorization', `Bearer ${user.body.data.token}`);
    expect(response.status).toBe(409);
    expect((await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } })).status).toBe('CONFIRMED');
    expect((await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).seatsAvailable).toBe(3);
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
    const simultaneous = await Promise.all([
      request(app).post(path).set('Authorization', `Bearer ${owner.body.data.token}`),
      request(app).post(path).set('Authorization', `Bearer ${owner.body.data.token}`),
    ]);
    expect(simultaneous.map((result) => result.status).sort()).toEqual([200, 409]);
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

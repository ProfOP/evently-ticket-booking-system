import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/database.js';
import { AppError } from '../errors/app-error.js';
import { authenticate, requireAdmin, type AuthenticatedRequest } from '../middleware/authenticate.js';
import { asyncHandler } from '../utils/async-handler.js';
import { paiseToRupees } from '../utils/money.js';
import { eventDto } from './events.js';

export const bookingRouter = Router();
bookingRouter.use(authenticate);

async function transactionWithRetry<T>(work: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt += 1) {
    try { return await work(); }
    catch (error) {
      const message = error instanceof Error ? error.message : '';
      const retryable = /SQLITE_BUSY|database is locked|timed out|P2034|P1008/i.test(message);
      if (!retryable || attempt >= 4) throw error;
      await new Promise((resolve) => setTimeout(resolve, 20 * (attempt + 1)));
    }
  }
}

const bookingIdSchema = z.string().trim().min(1).max(64);
const ticketsSchema = z.object({ tickets: z.number().int().min(1).max(10000) });
const seatsSchema = z.object({ seats: z.number().int().min(1).max(100000) });

bookingRouter.post('/events/:id/book', asyncHandler(async (request, response) => {
  const eventId = bookingIdSchema.parse(String(request.params.id ?? ''));
  const { tickets } = ticketsSchema.parse(request.body);
  const userId = (request as AuthenticatedRequest).auth!.userId;
  const booking = await transactionWithRetry(() => prisma.$transaction(async (tx) => {
    const event = await tx.event.findUnique({ where: { id: eventId } });
    if (!event) throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found.');
    const now = new Date();
    if (event.dateTime <= now) throw new AppError(409, 'EVENT_STARTED', 'Tickets cannot be booked after the event starts.');
    if (event.seatsAvailable < tickets) throw new AppError(409, 'INSUFFICIENT_SEATS', `Only ${event.seatsAvailable} seats are currently available.`);
    const totalPricePaise = event.ticketPricePaise * tickets;
    if (!Number.isSafeInteger(totalPricePaise) || totalPricePaise > 2147483647) throw new AppError(400, 'TOTAL_PRICE_LIMIT', 'The booking total exceeds the supported range.');
    const changed = await tx.event.updateMany({
      where: { id: eventId, dateTime: { gt: now }, seatsAvailable: { gte: tickets }, ticketPricePaise: event.ticketPricePaise },
      data: { seatsAvailable: { decrement: tickets } },
    });
    if (changed.count !== 1) throw new AppError(409, 'INVENTORY_CHANGED', 'Event availability changed. Please refresh and try again.');
    const created = await tx.booking.create({ data: { userId, eventId, tickets, unitPricePaise: event.ticketPricePaise, totalPricePaise } });
    const updatedEvent = await tx.event.findUniqueOrThrow({ where: { id: eventId } });
    return { ...created, event: updatedEvent };
  }));
  response.status(201).json({ success: true, data: { id: booking.id, tickets: booking.tickets, totalPrice: paiseToRupees(booking.totalPricePaise), unitPrice: paiseToRupees(booking.unitPricePaise), currency: 'INR', bookedAt: booking.bookedAt.toISOString(), status: booking.status, event: eventDto(booking.event) } });
}));

bookingRouter.post('/events/:id/add-seats', requireAdmin, asyncHandler(async (request, response) => {
  const eventId = bookingIdSchema.parse(String(request.params.id ?? ''));
  const { seats } = seatsSchema.parse(request.body);
  const updated = await transactionWithRetry(() => prisma.$transaction(async (tx) => {
    const exists = await tx.event.findUnique({ where: { id: eventId } });
    if (!exists) throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found.');
    if (exists.seatsAvailable > 2147483647 - seats) throw new AppError(409, 'INVENTORY_LIMIT', 'The available seat count has reached the supported limit.');
    await tx.event.update({ where: { id: eventId }, data: { seatsAvailable: { increment: seats } } });
    return tx.event.findUniqueOrThrow({ where: { id: eventId } });
  }));
  response.json({ success: true, data: eventDto(updated) });
}));

bookingRouter.get('/bookings/me', asyncHandler(async (request, response) => {
  const userId = (request as AuthenticatedRequest).auth!.userId;
  const bookings = await prisma.booking.findMany({ where: { userId }, include: { event: true }, orderBy: { bookedAt: 'desc' } });
  response.json({ success: true, data: bookings.map((booking) => ({
    id: booking.id, tickets: booking.tickets, totalPrice: paiseToRupees(booking.totalPricePaise), unitPrice: paiseToRupees(booking.unitPricePaise), currency: 'INR', bookedAt: booking.bookedAt.toISOString(), status: booking.status, cancelledAt: booking.cancelledAt?.toISOString() ?? null, canCancel: booking.status === 'CONFIRMED' && booking.event.dateTime > new Date(), event: eventDto(booking.event),
  })) });
}));

bookingRouter.post('/bookings/:id/cancel', asyncHandler(async (request, response) => {
  const bookingId = bookingIdSchema.parse(String(request.params.id ?? ''));
  const userId = (request as AuthenticatedRequest).auth!.userId;
  const result = await transactionWithRetry(() => prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({ where: { id: bookingId }, include: { event: true } });
    if (!booking) throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found.');
    if (booking.userId !== userId) throw new AppError(403, 'BOOKING_NOT_OWNED', 'You can only cancel your own bookings.');
    if (booking.status !== 'CONFIRMED') throw new AppError(409, 'BOOKING_NOT_CONFIRMED', 'This booking has already been cancelled.');
    const now = new Date();
    if (booking.event.dateTime <= now) throw new AppError(409, 'EVENT_STARTED', 'Bookings cannot be cancelled after the event starts.');
    const changed = await tx.booking.updateMany({ where: { id: bookingId, userId, status: 'CONFIRMED' }, data: { status: 'CANCELLED', cancelledAt: now } });
    if (changed.count !== 1) throw new AppError(409, 'BOOKING_NOT_CONFIRMED', 'This booking has already been cancelled.');
    const inventory = await tx.event.updateMany({ where: { id: booking.eventId, dateTime: { gt: now } }, data: { seatsAvailable: { increment: booking.tickets } } });
    if (inventory.count !== 1) throw new AppError(409, 'EVENT_STARTED', 'Bookings cannot be cancelled after the event starts.');
    const updated = await tx.booking.findUniqueOrThrow({ where: { id: bookingId }, include: { event: true } });
    return updated;
  }));
  response.json({ success: true, data: { id: result.id, tickets: result.tickets, totalPrice: paiseToRupees(result.totalPricePaise), unitPrice: paiseToRupees(result.unitPricePaise), currency: 'INR', bookedAt: result.bookedAt.toISOString(), status: result.status, cancelledAt: result.cancelledAt?.toISOString() ?? null, event: eventDto(result.event) } });
}));

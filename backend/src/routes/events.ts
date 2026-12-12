import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../config/database.js';
import { AppError } from '../errors/app-error.js';
import { authenticate, requireAdmin } from '../middleware/authenticate.js';
import { asyncHandler } from '../utils/async-handler.js';
import { dollarsToPaise, paiseToRupees } from '../utils/money.js';

export const eventRouter = Router();
eventRouter.use(authenticate);

const dateTimeSchema = z.string().datetime({ offset: true }).transform((value) => new Date(value));
const priceSchema = z.number().finite().nonnegative().max(21474836.47).refine((value) => Number.isSafeInteger(Math.round(value * 100)) && Math.abs(value * 100 - Math.round(value * 100)) < 1e-7, 'Ticket price must fit the supported paise range and use at most two decimal places.');
const eventFields = {
  eventCode: z.string().trim().min(1).max(32),
  name: z.string().trim().min(1).max(160),
  venue: z.string().trim().min(1).max(160),
  category: z.enum(['Concert', 'Conference', 'Sports', 'Theatre', 'Comedy', 'Festival', 'Other']),
  dateTime: dateTimeSchema,
  ticketPrice: priceSchema,
  seatsAvailable: z.number().int().min(0).max(2147483647),
  description: z.string().trim().max(2000).optional(),
};
const createEventSchema = z.object(eventFields);
const updateEventSchema = z.object({
  eventCode: eventFields.eventCode.optional(), name: eventFields.name.optional(), venue: eventFields.venue.optional(),
  category: eventFields.category.optional(), dateTime: dateTimeSchema.optional(), ticketPrice: priceSchema.optional(),
  seatsAvailable: eventFields.seatsAvailable.optional(), description: eventFields.description,
}).refine((value) => Object.keys(value).length > 0, 'At least one event field is required.');

export function eventDto(event: { id: string; eventCode: string; name: string; venue: string; category: string; dateTime: Date; ticketPricePaise: number; seatsAvailable: number; description: string; createdAt: Date; updatedAt: Date }) {
  return { id: event.id, eventCode: event.eventCode, name: event.name, venue: event.venue, category: event.category, dateTime: event.dateTime.toISOString(), ticketPrice: paiseToRupees(event.ticketPricePaise), currency: 'INR', seatsAvailable: event.seatsAvailable, description: event.description, createdAt: event.createdAt.toISOString(), updatedAt: event.updatedAt.toISOString() };
}

function parseEventId(id: string) {
  const value = z.string().trim().min(1).max(64).safeParse(id);
  if (!value.success) throw new AppError(400, 'INVALID_EVENT_ID', 'The event identifier is invalid.');
  return value.data;
}

function eventData(input: z.infer<typeof createEventSchema>) {
  const { ticketPrice, ...rest } = input;
  return { ...rest, ticketPricePaise: dollarsToPaise(ticketPrice) };
}

function conflict(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    throw new AppError(409, 'DUPLICATE_EVENT_CODE', 'An event with this event code already exists.');
  }
  throw error;
}

eventRouter.post('/', requireAdmin, asyncHandler(async (request, response) => {
  const input = createEventSchema.parse(request.body);
  const duplicate = await prisma.event.findUnique({ where: { eventCode: input.eventCode } });
  if (duplicate) throw new AppError(409, 'DUPLICATE_EVENT_CODE', 'An event with this event code already exists.');
  try {
    const event = await prisma.event.create({ data: eventData(input) });
    response.status(201).json({ success: true, data: eventDto(event) });
  } catch (error) { conflict(error); }
}));

eventRouter.get('/search', asyncHandler(async (request, response) => {
  const querySchema = z.object({
    name: z.string().trim().optional(), venue: z.string().trim().optional(),
    category: z.enum(['Concert', 'Conference', 'Sports', 'Theatre', 'Comedy', 'Festival', 'Other']).optional(),
    startDate: z.string().datetime({ offset: true }).optional(), endDate: z.string().datetime({ offset: true }).optional(),
    minPrice: z.coerce.number().finite().nonnegative().optional(), maxPrice: z.coerce.number().finite().nonnegative().optional(),
  }).refine((value) => !value.startDate || !value.endDate || new Date(value.startDate) <= new Date(value.endDate), { message: 'startDate must be before or equal to endDate.' })
    .refine((value) => value.minPrice === undefined || value.maxPrice === undefined || value.minPrice <= value.maxPrice, { message: 'minPrice must be less than or equal to maxPrice.' });
  const query = querySchema.parse(request.query);
  const events = await prisma.event.findMany({
    where: {
      dateTime: { gt: new Date(), ...(query.startDate ? { gte: new Date(query.startDate) } : {}), ...(query.endDate ? { lte: new Date(query.endDate) } : {}) },
      ...(query.name ? { name: { contains: query.name } } : {}),
      ...(query.venue ? { venue: { contains: query.venue } } : {}),
      ...(query.category ? { category: query.category } : {}),
      ...((query.minPrice !== undefined || query.maxPrice !== undefined) ? { ticketPricePaise: { ...(query.minPrice !== undefined ? { gte: dollarsToPaise(query.minPrice) } : {}), ...(query.maxPrice !== undefined ? { lte: dollarsToPaise(query.maxPrice) } : {}) } } : {}),
    }, orderBy: { dateTime: 'asc' },
  });
  response.json({ success: true, data: events.map(eventDto) });
}));

eventRouter.get('/manage', requireAdmin, asyncHandler(async (_request, response) => {
  const events = await prisma.event.findMany({ orderBy: { dateTime: 'asc' } });
  response.json({ success: true, data: events.map(eventDto) });
}));

eventRouter.get('/', asyncHandler(async (_request, response) => {
  const events = await prisma.event.findMany({ where: { dateTime: { gt: new Date() } }, orderBy: { dateTime: 'asc' } });
  response.json({ success: true, data: events.map(eventDto) });
}));

eventRouter.put('/:id', requireAdmin, asyncHandler(async (request, response) => {
  const id = parseEventId(String(request.params.id ?? ''));
  const input = updateEventSchema.parse(request.body);
  if (!(await prisma.event.findUnique({ where: { id } }))) throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found.');
  const { ticketPrice, ...eventChanges } = input;
  try {
    const event = await prisma.event.update({ where: { id }, data: { ...eventChanges, ...(ticketPrice !== undefined ? { ticketPricePaise: dollarsToPaise(ticketPrice) } : {}) } });
    response.json({ success: true, data: eventDto(event) });
  } catch (error) { conflict(error); }
}));

eventRouter.delete('/:id', requireAdmin, asyncHandler(async (request, response) => {
  const id = parseEventId(String(request.params.id ?? ''));
  await prisma.$transaction(async (tx) => {
    const event = await tx.event.findUnique({ where: { id }, include: { _count: { select: { bookings: true } } } });
    if (!event) throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found.');
    if (event._count.bookings > 0) throw new AppError(409, 'EVENT_HAS_BOOKINGS', 'This event has booking history and cannot be deleted.');
    try { await tx.event.delete({ where: { id } }); }
    catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
        throw new AppError(409, 'EVENT_HAS_BOOKINGS', 'This event gained booking history and cannot be deleted.');
      }
      throw error;
    }
  });
  response.status(204).end();
}));

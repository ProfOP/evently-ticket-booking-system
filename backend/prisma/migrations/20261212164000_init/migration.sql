-- Initial Evently schema. All prices are integer paise.
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL CHECK (length(trim("email")) > 0),
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'USER',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

CREATE TABLE "Event" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "eventCode" TEXT NOT NULL,
    "name" TEXT NOT NULL CHECK (length(trim("name")) > 0),
    "venue" TEXT NOT NULL CHECK (length(trim("venue")) > 0),
    "category" TEXT NOT NULL,
    "dateTime" DATETIME NOT NULL,
    "ticketPricePaise" INTEGER NOT NULL CHECK ("ticketPricePaise" >= 0),
    "seatsAvailable" INTEGER NOT NULL CHECK ("seatsAvailable" >= 0),
    "description" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

CREATE TABLE "Booking" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "tickets" INTEGER NOT NULL CHECK ("tickets" >= 1),
    "totalPricePaise" INTEGER NOT NULL CHECK ("totalPricePaise" >= 0),
    "unitPricePaise" INTEGER NOT NULL CHECK ("unitPricePaise" >= 0),
    "bookedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" TEXT NOT NULL DEFAULT 'CONFIRMED',
    "cancelledAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Booking_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Booking_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE INDEX "User_createdAt_idx" ON "User"("createdAt");
CREATE UNIQUE INDEX "Event_eventCode_key" ON "Event"("eventCode");
CREATE INDEX "Event_dateTime_idx" ON "Event"("dateTime");
CREATE INDEX "Event_category_dateTime_idx" ON "Event"("category", "dateTime");
CREATE INDEX "Booking_userId_bookedAt_idx" ON "Booking"("userId", "bookedAt");
CREATE INDEX "Booking_eventId_status_idx" ON "Booking"("eventId", "status");

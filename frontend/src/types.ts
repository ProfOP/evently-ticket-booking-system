export type Role = 'USER' | 'ADMIN';
export interface User { id: string; name: string; email: string; role: Role; createdAt?: string }
export interface Event { id: string; eventCode: string; name: string; venue: string; category: string; dateTime: string; ticketPrice: number; currency: 'INR'; seatsAvailable: number; description: string }
export interface Booking { id: string; tickets: number; totalPrice: number; unitPrice: number; bookedAt: string; status: 'CONFIRMED' | 'CANCELLED'; cancelledAt: string | null; canCancel: boolean; event: Event }
export interface ApiEnvelope<T> { success: boolean; data: T; error?: { code: string; message: string; details?: { field: string; message: string }[] } }

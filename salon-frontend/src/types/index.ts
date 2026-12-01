export interface Booking {
  id: number;
  customerId: number;
  staffId: number;
  serviceId: number;
  bookingDate: string;   // ISO date
  startTime: string;     // "09:30:00"
  endTime: string;
  totalPrice: number;
  status: string;        // Pending | Confirmed | Completed | Cancelled
  notes: string | null;
}

export interface BookingPayload {
  customerId: number;
  staffId: number;
  serviceId: number;
  bookingDate: string;   // "2026-12-10"
  startTime: string;     // "09:30:00"
  notes?: string;
}

export interface Customer {
  id: number;
  firstName: string;
  lastName: string;
  fullName: string;
  phone: string;
  email: string | null;
  dateOfBirth: string | null;
  notes: string | null;
  lastVisitAt: string | null;
  isDeleted: boolean;
}

export interface StaffMember {
  id: number;
  firstName: string;
  lastName: string;
  fullName: string;
  phone: string;
  email: string | null;
  role: string;
  status: string;
}

export interface Service {
  id: number;
  name: string;
  description: string;
  durationMinutes: number;
  basePrice: number;
  status: string;        // Active | Inactive
}
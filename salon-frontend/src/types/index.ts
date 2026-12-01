// ── Bookings ──────────────────────────────────────────────────────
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

// ── Customers ─────────────────────────────────────────────────────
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

export interface CustomerPayload {
  firstName: string;
  lastName: string;
  phone: string;
  email?: string;
  dateOfBirth?: string;
  notes?: string;
}

export interface BookingHistory {
  bookingId: number;
  bookingDate: string;
  startTime: string;
  serviceId: number;
  staffId: number;
  totalPrice: number;
  status: string;
}

export interface CustomerProfile {
  customer: Customer;
  totalVisits: number;
  totalSpent: number;
  lastVisitAt: string | null;
  daysSinceLastVisit: number | null;
  recentBookings: BookingHistory[];
}

// ── Staff ─────────────────────────────────────────────────────────
export type SalonRole = "Stylist" | "Colourist" | "Therapist" | "Manager" | "Receptionist";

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

export interface StaffPayload {
  firstName: string;
  lastName: string;
  phone: string;
  email?: string;
  role: SalonRole;
  status: string;
  specialisations: number[];
}

export interface WorkingHoursRow {
  id: number;
  staffId: number;
  dayOfWeek: number;
  dayName: string;
  startTime: string;
  endTime: string;
}

export interface WeeklyWorkingHours {
  staffId: number;
  staffName: string;
  workingDays: WorkingHoursRow[];
}

export interface WorkingDayPayload {
  dayOfWeek: number;
  startTime: string;   // "09:00:00"
  endTime: string;
}

// ── Services ──────────────────────────────────────────────────────
export interface Service {
  id: number;
  name: string;
  description: string;
  durationMinutes: number;
  basePrice: number;
  status: string;        // Active | Inactive
}

export interface ServicePayload {
  name: string;
  description: string;
  durationMinutes: number;
  basePrice: number;
  status?: string;       // only sent when editing
}
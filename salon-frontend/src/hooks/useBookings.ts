import { useCallback, useEffect, useState } from "react";
import { bookingService } from "../api/bookingService";
import { customerService } from "../api/customerService";
import { staffService } from "../api/staffService";
import { serviceService } from "../api/serviceService";
import { apiError } from "../utils/format";
import type { Booking, BookingPayload, Customer, Service, StaffMember } from "../types";

export function useBookings() {
  const [bookings,  setBookings]  = useState<Booking[]>([]);
  const [staff,     setStaff]     = useState<StaffMember[]>([]);
  const [services,  setServices]  = useState<Service[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Quiet reload: only the first load shows the loading state,
  // so the page doesn't flash after every action.
  const reload = useCallback(async () => {
    try {
      const [b, s, sv, c] = await Promise.all([
        bookingService.getAll(),
        staffService.getAll(),
        serviceService.getAll(),
        customerService.getAll(),
      ]);
      setBookings(b);
      setStaff(s);
      setServices(sv);
      setCustomers(c);
      setLoadError(null);
    } catch (err) {
      setLoadError(apiError(err, "Could not load bookings."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { reload(); }, [reload]);

  // Actions: call the service, then refresh. Errors are thrown to the page.
  const saveBooking = async (id: number | null, payload: BookingPayload) => {
    if (id) await bookingService.update(id, payload);
    else    await bookingService.create(payload);
    await reload();
  };
  const confirmBooking  = async (id: number) => { await bookingService.confirm(id);  await reload(); };
  const completeBooking = async (id: number) => { await bookingService.complete(id); await reload(); };
  const cancelBooking   = async (id: number) => { await bookingService.cancel(id);   await reload(); };
  const deleteBooking   = async (id: number) => { await bookingService.remove(id);   await reload(); };

  // Lookups
  const customerName = (id: number) => customers.find(c => c.id === id)?.fullName ?? `Customer #${id}`;
  const staffName    = (id: number) => staff.find(s => s.id === id)?.fullName ?? `Staff #${id}`;
  const serviceName  = (id: number) => services.find(s => s.id === id)?.name ?? `Service #${id}`;

  return {
    bookings, staff, services, customers,
    loading, loadError,
    customerName, staffName, serviceName,
    saveBooking, confirmBooking, completeBooking, cancelBooking, deleteBooking,
  };
}
import api from "./axios";
import type { Booking, BookingPayload } from "../types";

export const bookingService = {
  getAll:   () => api.get<Booking[]>("/bookings").then(r => r.data),
  create:   (payload: BookingPayload) => api.post("/bookings", payload),
  update:   (id: number, payload: BookingPayload) => api.put(`/bookings/${id}`, payload),
  confirm:  (id: number) => api.post(`/bookings/${id}/confirm`),
  complete: (id: number) => api.post(`/bookings/${id}/complete`),
  cancel:   (id: number) => api.post(`/bookings/${id}/cancel`),
  remove:   (id: number) => api.delete(`/bookings/${id}`),
};
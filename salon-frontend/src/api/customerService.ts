import api from "./axios";
import type { Customer, CustomerPayload, CustomerProfile } from "../types";

export const customerService = {
  getAll:      () => api.get<Customer[]>("/customers").then(r => r.data),
  search:      (q: string) => api.get<Customer[]>("/customers/search", { params: { q } }).then(r => r.data),
  getProfile:  (id: number) => api.get<CustomerProfile>(`/customers/${id}/profile`).then(r => r.data),
  create:      (payload: CustomerPayload) => api.post("/customers", payload),
  update:      (id: number, payload: CustomerPayload) => api.put(`/customers/${id}`, payload),
  remove:      (id: number) => api.delete(`/customers/${id}`),
  updateNotes: (id: number, notes: string | null) => api.patch(`/customers/${id}/notes`, { notes }),
};
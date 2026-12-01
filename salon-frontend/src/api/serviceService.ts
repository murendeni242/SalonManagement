import api from "./axios";
import type { Service, ServicePayload } from "../types";

export const serviceService = {
  getAll: () => api.get<Service[]>("/services").then(r => r.data),
  create: (payload: ServicePayload) => api.post("/services", payload),
  update: (id: number, payload: ServicePayload) => api.put(`/services/${id}`, payload),
  remove: (id: number) => api.delete(`/services/${id}`),
};
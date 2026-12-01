import api from "./axios";
import type { Service } from "../types";

export const serviceService = {
  getAll: () => api.get<Service[]>("/services").then(r => r.data),
};
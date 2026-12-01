import api from "./axios";
import type { Customer } from "../types";

export const customerService = {
  getAll: () => api.get<Customer[]>("/customers").then(r => r.data),
};
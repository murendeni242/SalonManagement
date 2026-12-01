import api from "./axios";
import type { StaffMember } from "../types";

export const staffService = {
  getAll: () => api.get<StaffMember[]>("/staff").then(r => r.data),
};
import api from "./axios";
import type { StaffMember, StaffPayload, WeeklyWorkingHours, WorkingDayPayload } from "../types";

export const staffService = {
  getAll: () => api.get<StaffMember[]>("/staff").then(r => r.data),
  create: (payload: StaffPayload) => api.post("/staff", payload),
  update: (id: number, payload: StaffPayload) => api.put(`/staff/${id}`, payload),
  remove: (id: number) => api.delete(`/staff/${id}`),

  getWorkingHours:  (id: number) =>
    api.get<WeeklyWorkingHours>(`/staff/${id}/working-hours`).then(r => r.data),
  saveWorkingDay:   (id: number, payload: WorkingDayPayload) =>
    api.put(`/staff/${id}/working-hours`, payload),
  removeWorkingDay: (id: number, day: number) =>
    api.delete(`/staff/${id}/working-hours/${day}`),
};
import { useCallback, useEffect, useState } from "react";
import { staffService } from "../api/staffService";
import { apiError } from "../utils/format";
import type { StaffMember, StaffPayload, WeeklyWorkingHours, WorkingHoursRow } from "../types";

export function useStaff() {
  const [staff,     setStaff]     = useState<StaffMember[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      setStaff(await staffService.getAll());
      setLoadError(null);
    } catch (err) {
      setLoadError(apiError(err, "Could not load staff."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { reload(); }, [reload]);

  const saveStaff = async (id: number | null, payload: StaffPayload) => {
    if (id) await staffService.update(id, payload);
    else    await staffService.create(payload);
    await reload();
  };

  const deleteStaff = async (id: number) => {
    await staffService.remove(id);
    await reload();
  };

  return { staff, loading, loadError, saveStaff, deleteStaff };
}

/** Weekly working hours of one staff member (null id = panel closed). */
export function useWorkingHours(staffId: number | null) {
  const [weekly,    setWeekly]    = useState<WeeklyWorkingHours | null>(null);
  const [loading,   setLoading]   = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (staffId === null) { setWeekly(null); setLoadError(null); return; }

    let cancelled = false;
    setWeekly(null);
    setLoadError(null);
    setLoading(true);
    staffService.getWorkingHours(staffId)
      .then(data => { if (!cancelled) setWeekly(data); })
      .catch(() => { if (!cancelled) setLoadError("Failed to load working hours."); })
      .finally(() => { if (!cancelled) setLoading(false); });

    return () => { cancelled = true; };
  }, [staffId]);

  const rowForDay = (day: number): WorkingHoursRow | undefined =>
    weekly?.workingDays.find(d => d.dayOfWeek === day);

  // Errors are thrown to the page so it can show them
  const saveDay = async (day: number, start: string, end: string) => {
    if (staffId === null) return;
    await staffService.saveWorkingDay(staffId, {
      dayOfWeek: day,
      startTime: `${start}:00`,
      endTime:   `${end}:00`,
    });
    setWeekly(await staffService.getWorkingHours(staffId));
  };

  const removeDay = async (day: number) => {
    if (staffId === null) return;
    await staffService.removeWorkingDay(staffId, day);
    setWeekly(await staffService.getWorkingHours(staffId));
  };

  return { weekly, loading, loadError, rowForDay, saveDay, removeDay };
}
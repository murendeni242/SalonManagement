import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import api from "../api/axios";
import { usePagination } from "../hooks/usePagination";
import Pagination from "../components/Pagination";
import Button from "../components/Button";
import Badge from "../components/Badge";
import Modal from "../components/Modal";
import ActionMenu from "../components/ActionMenu";
import { useConfirm } from "../components/useConfirm";

// ── Types ─────────────────────────────────────────────────────────────────────

interface StaffMember {
  id: number;
  firstName: string;
  lastName: string;
  fullName: string;
  phone: string;
  email: string | null;
  role: string;
  status: string;
}

interface WorkingHoursRow {
  id: number;
  staffId: number;
  dayOfWeek: number;
  dayName: string;
  startTime: string;
  endTime: string;
}

interface WeeklyWorkingHours {
  staffId: number;
  staffName: string;
  workingDays: WorkingHoursRow[];
}

type SalonRole = "Stylist" | "Colourist" | "Therapist" | "Manager" | "Receptionist";

// ── Constants ─────────────────────────────────────────────────────────────────

const SALON_ROLES: SalonRole[] = [
  "Stylist", "Colourist", "Therapist", "Manager", "Receptionist",
];

const DAYS_OF_WEEK = [
  { label: "Monday",    value: 1 },
  { label: "Tuesday",   value: 2 },
  { label: "Wednesday", value: 3 },
  { label: "Thursday",  value: 4 },
  { label: "Friday",    value: 5 },
  { label: "Saturday",  value: 6 },
  { label: "Sunday",    value: 0 },
];

const apiError = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? fallback;

// ── Main component ────────────────────────────────────────────────────────────

export default function Staff() {
  const confirm = useConfirm();

  const [staff,     setStaff]     = useState<StaffMember[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [error,     setError]     = useState<string | null>(null);

  const [search,       setSearch]       = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  // Working hours panel state
  const [hoursStaff,   setHoursStaff]   = useState<StaffMember | null>(null);
  const [weeklyHours,  setWeeklyHours]  = useState<WeeklyWorkingHours | null>(null);
  const [hoursLoading, setHoursLoading] = useState(false);
  const [hoursError,   setHoursError]   = useState<string | null>(null);

  // Inline edit state for a single day row
  const [editingDay,    setEditingDay]    = useState<number | null>(null);
  const [dayStartTime,  setDayStartTime]  = useState("09:00");
  const [dayEndTime,    setDayEndTime]    = useState("17:00");
  const [savingDay,     setSavingDay]     = useState(false);

  const [form, setForm] = useState({
    firstName: "",
    lastName:  "",
    phone:     "",
    email:     "",
    role:      "Stylist" as SalonRole,
    status:    "Active",
  });

  // Search + filter first, then pagination (must stay above "if (loading) return")
  const filtered = staff.filter(m => {
    if (statusFilter !== "All" && m.status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${m.fullName} ${m.phone} ${m.role}`.toLowerCase().includes(q);
  });
  const pager = usePagination(filtered, 10);

  useEffect(() => { fetchStaff(); }, []);

  // ── Staff CRUD ──────────────────────────────────────────────────

  const fetchStaff = async () => {
    setLoading(true);
    try {
      const res = await api.get<StaffMember[]>("/staff");
      setStaff(res.data);
    } finally {
      setLoading(false);
    }
  };

  const openAdd = () => {
    setEditingId(null);
    setError(null);
    setForm({ firstName: "", lastName: "", phone: "", email: "", role: "Stylist", status: "Active" });
    setModalOpen(true);
  };

  const openEdit = (member: StaffMember) => {
    setEditingId(member.id);
    setError(null);
    setForm({
      firstName: member.firstName,
      lastName:  member.lastName,
      phone:     member.phone,
      email:     member.email ?? "",
      role:      member.role as SalonRole,
      status:    member.status,
    });
    setModalOpen(true);
  };

  const handleDelete = async (member: StaffMember) => {
    const ok = await confirm({
      title: "Delete staff member",
      message: `Delete ${member.fullName}? Their booking history will be kept.`,
      confirmLabel: "Delete",
      danger: true,
    });
    if (!ok) return;
    try {
      await api.delete(`/staff/${member.id}`);
      toast.success("Staff member deleted");
      fetchStaff();
      if (hoursStaff?.id === member.id) closeWorkingHours();
    } catch (err: unknown) {
      toast.error(apiError(err, "Delete failed"));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const payload = {
      firstName: form.firstName, lastName: form.lastName,
      phone: form.phone, email: form.email || undefined,
      role: form.role, status: form.status, specialisations: [] as number[],
    };
    try {
      if (editingId) {
        await api.put(`/staff/${editingId}`, payload);
      } else {
        await api.post("/staff", payload);
      }
      setModalOpen(false);
      toast.success(editingId ? "Staff member updated" : "Staff member added");
      fetchStaff();
    } catch (err: unknown) {
      setError(apiError(err, "Operation failed"));
    }
  };

  // ── Working hours ───────────────────────────────────────────────

  const openWorkingHours = async (member: StaffMember) => {
    setHoursStaff(member);
    setEditingDay(null);
    setHoursError(null);
    setWeeklyHours(null);
    setHoursLoading(true);
    try {
      const res = await api.get<WeeklyWorkingHours>(`/staff/${member.id}/working-hours`);
      setWeeklyHours(res.data);
    } catch {
      setHoursError("Failed to load working hours.");
    } finally {
      setHoursLoading(false);
    }
  };

  const closeWorkingHours = () => {
    setHoursStaff(null);
    setWeeklyHours(null);
    setEditingDay(null);
    setHoursError(null);
  };

  const getRowForDay = (dayValue: number): WorkingHoursRow | undefined =>
    weeklyHours?.workingDays.find(d => d.dayOfWeek === dayValue);

  const startEditDay = (dayValue: number) => {
    const existing = getRowForDay(dayValue);
    setDayStartTime(existing?.startTime ?? "09:00");
    setDayEndTime(existing?.endTime   ?? "17:00");
    setEditingDay(dayValue);
    setHoursError(null);
  };

  const cancelEditDay = () => setEditingDay(null);

  const saveDay = async (dayValue: number) => {
    if (!hoursStaff) return;
    setSavingDay(true);
    setHoursError(null);
    try {
      await api.put(`/staff/${hoursStaff.id}/working-hours`, {
        dayOfWeek: dayValue,
        startTime: `${dayStartTime}:00`,
        endTime:   `${dayEndTime}:00`,
      });
      const res = await api.get<WeeklyWorkingHours>(`/staff/${hoursStaff.id}/working-hours`);
      setWeeklyHours(res.data);
      setEditingDay(null);
      toast.success("Working hours saved");
    } catch (err: unknown) {
      setHoursError(apiError(err, "Failed to save working hours."));
    } finally {
      setSavingDay(false);
    }
  };

  const deleteDay = async (dayValue: number) => {
    if (!hoursStaff) return;
    const ok = await confirm({
      title: "Remove working day",
      message: "Remove this working day? The staff member will be unavailable on it.",
      confirmLabel: "Remove",
      danger: true,
    });
    if (!ok) return;
    setHoursError(null);
    try {
      await api.delete(`/staff/${hoursStaff.id}/working-hours/${dayValue}`);
      const res = await api.get<WeeklyWorkingHours>(`/staff/${hoursStaff.id}/working-hours`);
      setWeeklyHours(res.data);
      setEditingDay(null);
      toast.success("Working day removed");
    } catch (err: unknown) {
      setHoursError(apiError(err, "Failed to remove day."));
    }
  };

  if (loading) return <div className="p-4 md:p-6 text-gray-500">Loading staff…</div>;

  // ── Render ──────────────────────────────────────────────────────

  return (
    <div className="p-4 md:p-6 flex flex-col md:flex-row gap-6">

      {/* ── Left: staff table ───────────────────────────────────── */}
      <div className={hoursStaff ? "flex-1 min-w-0" : "w-full"}>
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold">Staff Management</h1>
          <Button onClick={openAdd}>Add Staff</Button>
        </div>

        {/* Search + status filter */}
        <div className="mb-4 flex flex-col gap-3 sm:flex-row">
          <input
            type="search"
            className="w-full sm:max-w-sm border border-gray-300 p-2 rounded text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            placeholder="Search name, phone or role…"
            value={search}
            onChange={e => { setSearch(e.target.value); pager.setPage(1); }}
          />
          <select
            className="border border-gray-300 p-2 rounded text-sm bg-white"
            value={statusFilter}
            onChange={e => { setStatusFilter(e.target.value); pager.setPage(1); }}
          >
            <option value="All">All statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
        </div>

        <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-x-auto">
          <table className="w-full min-w-[620px]">
            <thead>
              <tr className="bg-brand-50 border-b text-left text-sm text-gray-700">
                <th className="py-3 px-4 font-semibold">Name</th>
                <th className="py-3 px-4 font-semibold">Phone</th>
                <th className="py-3 px-4 font-semibold">Job Role</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {pager.pageItems.map(member => (
                <tr
                  key={member.id}
                  className={`border-b border-gray-100 text-sm hover:bg-gray-50 ${
                    hoursStaff?.id === member.id ? "bg-brand-50" : ""
                  }`}
                >
                  <td className="py-3 px-4 font-medium text-gray-900">{member.fullName}</td>
                  <td className="py-3 px-4 text-gray-600 whitespace-nowrap">{member.phone}</td>
                  <td className="py-3 px-4 text-gray-600">{member.role}</td>
                  <td className="py-3 px-4">
                    <Badge tone={member.status === "Active" ? "green" : "gray"}>{member.status}</Badge>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-end gap-2">
                      <Button
                        size="sm"
                        variant={hoursStaff?.id === member.id ? "primary" : "secondary"}
                        className="min-w-[96px]"
                        onClick={() =>
                          hoursStaff?.id === member.id
                            ? closeWorkingHours()
                            : openWorkingHours(member)
                        }
                      >
                        {hoursStaff?.id === member.id ? "Close Hours" : "Hours"}
                      </Button>
                      <ActionMenu
                        items={[
                          { label: "Edit staff member", onClick: () => openEdit(member) },
                          { label: "Delete",            onClick: () => handleDelete(member), danger: true },
                        ]}
                      />
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-gray-400 text-sm">
                    {staff.length === 0
                      ? 'No staff members yet. Click "Add Staff" to get started.'
                      : "No staff match your search."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <Pagination pager={pager} />
      </div>

      {/* ── Right: working hours panel (full-screen sheet on phones) ── */}
      {hoursStaff && (
        <div className="fixed inset-0 z-40 overflow-y-auto bg-gray-100 p-4 md:static md:z-auto md:p-0 md:w-[400px] md:flex-shrink-0">
          <div className="bg-white rounded-lg border border-gray-200 shadow-sm">

            {/* Panel header */}
            <div className="flex items-center justify-between px-5 py-4 border-b">
              <div>
                <h2 className="font-bold text-gray-800">Working Hours</h2>
                <p className="text-sm text-brand-700 font-medium">{hoursStaff.fullName}</p>
              </div>
              <button
                onClick={closeWorkingHours}
                aria-label="Close working hours"
                className="text-gray-400 hover:text-gray-600 text-2xl leading-none px-2"
              >
                ×
              </button>
            </div>

            {hoursError && (
              <div className="mx-5 mt-4 bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2 rounded">
                {hoursError}
              </div>
            )}

            {hoursLoading && (
              <div className="px-5 py-8 text-center text-gray-400 text-sm">Loading…</div>
            )}

            {!hoursLoading && weeklyHours && (
              <div className="divide-y">
                {DAYS_OF_WEEK.map(day => {
                  const existing  = getRowForDay(day.value);
                  const isEditing = editingDay === day.value;
                  const hasHours  = !!existing;

                  return (
                    <div key={day.value} className="px-5 py-3">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-semibold text-gray-700 w-24">{day.label}</span>

                        {!isEditing && (
                          <div className="flex items-center gap-2">
                            {hasHours ? (
                              <>
                                <span className="text-sm text-gray-600">
                                  {existing.startTime} – {existing.endTime}
                                </span>
                                <button
                                  onClick={() => startEditDay(day.value)}
                                  className="text-xs text-brand-700 hover:underline"
                                >
                                  Edit
                                </button>
                                <button
                                  onClick={() => deleteDay(day.value)}
                                  className="text-xs text-red-600 hover:underline"
                                >
                                  Remove
                                </button>
                              </>
                            ) : (
                              <>
                                <span className="text-xs text-gray-400 italic">Not working</span>
                                <button
                                  onClick={() => startEditDay(day.value)}
                                  className="text-xs text-brand-700 hover:underline"
                                >
                                  + Add
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </div>

                      {isEditing && (
                        <div className="mt-2 bg-gray-50 rounded p-3 space-y-2">
                          <div className="flex gap-3 items-center">
                            <div className="flex-1">
                              <label className="block text-xs text-gray-500 mb-1">Start</label>
                              <input
                                type="time"
                                className="w-full border rounded px-2 py-1 text-sm"
                                value={dayStartTime}
                                onChange={e => setDayStartTime(e.target.value)}
                              />
                            </div>
                            <div className="flex-1">
                              <label className="block text-xs text-gray-500 mb-1">End</label>
                              <input
                                type="time"
                                className="w-full border rounded px-2 py-1 text-sm"
                                value={dayEndTime}
                                onChange={e => setDayEndTime(e.target.value)}
                              />
                            </div>
                          </div>
                          <div className="flex gap-2 justify-end pt-1">
                            <Button size="sm" variant="secondary" onClick={cancelEditDay}>Cancel</Button>
                            <Button size="sm" onClick={() => saveDay(day.value)} disabled={savingDay}>
                              {savingDay ? "Saving…" : "Save"}
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {!hoursLoading && weeklyHours && (
              <div className="px-5 py-3 border-t bg-gray-50 rounded-b-lg">
                <p className="text-xs text-gray-400">
                  Days with no hours set are treated as unavailable.
                  Bookings outside these hours will be rejected.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Add / Edit staff modal ──────────────────────────────── */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit Staff Member" : "Add Staff Member"}
        maxWidth={420}
      >
        {error && (
          <div className="mb-4 bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2 rounded">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium mb-1">First Name *</label>
              <input
                className="w-full border p-2 rounded"
                value={form.firstName}
                onChange={e => setForm({ ...form, firstName: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Last Name *</label>
              <input
                className="w-full border p-2 rounded"
                value={form.lastName}
                onChange={e => setForm({ ...form, lastName: e.target.value })}
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Phone *</label>
            <input
              className="w-full border p-2 rounded"
              value={form.phone}
              onChange={e => setForm({ ...form, phone: e.target.value })}
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Email (optional)</label>
            <input
              type="email"
              className="w-full border p-2 rounded"
              value={form.email}
              onChange={e => setForm({ ...form, email: e.target.value })}
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Job Role *</label>
            <select
              className="w-full border p-2 rounded"
              value={form.role}
              onChange={e => setForm({ ...form, role: e.target.value as SalonRole })}
            >
              {SALON_ROLES.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
            <p className="text-xs text-gray-400 mt-1">
              This is the salon job title, not the system login role.
            </p>
          </div>

          {editingId && (
            <div>
              <label className="block text-sm font-medium mb-1">Status</label>
              <select
                className="w-full border p-2 rounded"
                value={form.status}
                onChange={e => setForm({ ...form, status: e.target.value })}
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">{editingId ? "Update" : "Add Staff"}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
import { useState } from "react";
import toast from "react-hot-toast";
import { useStaff, useWorkingHours } from "../hooks/useStaff";
import { usePagination } from "../hooks/usePagination";
import { apiError, formatTime } from "../utils/format";
import type { SalonRole, StaffMember } from "../types";
import Pagination from "../components/Pagination";
import Button from "../components/Button";
import Badge from "../components/Badge";
import Modal from "../components/Modal";
import ActionMenu from "../components/ActionMenu";
import { useConfirm } from "../components/useConfirm";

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

const EMPTY_FORM = {
  firstName: "",
  lastName:  "",
  phone:     "",
  email:     "",
  role:      "Stylist" as SalonRole,
  status:    "Active",
};

export default function Staff() {
  const confirm = useConfirm();

  const { staff, loading, loadError, saveStaff, deleteStaff } = useStaff();

  // Staff list UI state
  const [modalOpen,    setModalOpen]    = useState(false);
  const [editingId,    setEditingId]    = useState<number | null>(null);
  const [error,        setError]        = useState<string | null>(null);
  const [search,       setSearch]       = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [form,         setForm]         = useState(EMPTY_FORM);

  // Working-hours panel
  const [hoursStaff,   setHoursStaff]   = useState<StaffMember | null>(null);
  const [hoursError,   setHoursError]   = useState<string | null>(null);
  const [editingDay,   setEditingDay]   = useState<number | null>(null);
  const [dayStartTime, setDayStartTime] = useState("09:00");
  const [dayEndTime,   setDayEndTime]   = useState("17:00");
  const [savingDay,    setSavingDay]    = useState(false);

  const hours = useWorkingHours(hoursStaff?.id ?? null);
  const hoursMessage = hoursError ?? hours.loadError;

  // Search + filter first, then pagination (must stay above the early returns)
  const filtered = staff.filter(m => {
    if (statusFilter !== "All" && m.status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${m.fullName} ${m.phone} ${m.role}`.toLowerCase().includes(q);
  });
  const pager = usePagination(filtered, 10);

  // ── Staff form ───────────────────────────────────────────────────

  const openAdd = () => {
    setEditingId(null);
    setError(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (m: StaffMember) => {
    setEditingId(m.id);
    setError(null);
    setForm({
      firstName: m.firstName,
      lastName:  m.lastName,
      phone:     m.phone,
      email:     m.email ?? "",
      role:      m.role as SalonRole,
      status:    m.status,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    try {
      await saveStaff(editingId, {
        firstName:       form.firstName,
        lastName:        form.lastName,
        phone:           form.phone,
        email:           form.email || undefined,
        role:            form.role,
        status:          form.status,
        specialisations: [],
      });
      setModalOpen(false);
      toast.success(editingId ? "Staff member updated" : "Staff member added");
    } catch (err) {
      setError(apiError(err, "Operation failed"));
    }
  };

  const handleDelete = async (m: StaffMember) => {
    const ok = await confirm({
      title: "Delete staff member",
      message: `Delete ${m.fullName}? Their booking history will be kept.`,
      confirmLabel: "Delete",
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteStaff(m.id);
      toast.success("Staff member deleted");
      if (hoursStaff?.id === m.id) closeWorkingHours();
    } catch (err) {
      toast.error(apiError(err, "Delete failed"));
    }
  };

  // ── Working hours ────────────────────────────────────────────────

  const openWorkingHours = (m: StaffMember) => {
    setHoursStaff(m);
    setEditingDay(null);
    setHoursError(null);
  };

  const closeWorkingHours = () => {
    setHoursStaff(null);
    setEditingDay(null);
    setHoursError(null);
  };

  const startEditDay = (day: number) => {
    const existing = hours.rowForDay(day);
    setDayStartTime(existing ? formatTime(existing.startTime) : "09:00");
    setDayEndTime(existing ? formatTime(existing.endTime) : "17:00");
    setEditingDay(day);
    setHoursError(null);
  };

  const saveDay = async (day: number) => {
    setSavingDay(true);
    setHoursError(null);
    try {
      await hours.saveDay(day, dayStartTime, dayEndTime);
      setEditingDay(null);
      toast.success("Working hours saved");
    } catch (err) {
      setHoursError(apiError(err, "Failed to save working hours."));
    } finally {
      setSavingDay(false);
    }
  };

  const deleteDay = async (day: number) => {
    const ok = await confirm({
      title: "Remove working day",
      message: "Remove this working day? The staff member will be unavailable on it.",
      confirmLabel: "Remove",
      danger: true,
    });
    if (!ok) return;
    setHoursError(null);
    try {
      await hours.removeDay(day);
      setEditingDay(null);
      toast.success("Working day removed");
    } catch (err) {
      setHoursError(apiError(err, "Failed to remove day."));
    }
  };

  // ── Render ───────────────────────────────────────────────────────

  if (loading) return <div className="p-4 md:p-6 text-gray-500">Loading staff…</div>;

  if (loadError) {
    return (
      <div className="p-4 md:p-6">
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 text-sm">{loadError}</div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 flex flex-col md:flex-row gap-6">

      {/* Left: staff table */}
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
              {pager.pageItems.map(m => (
                <tr
                  key={m.id}
                  className={`border-b border-gray-100 text-sm hover:bg-gray-50 ${
                    hoursStaff?.id === m.id ? "bg-brand-50" : ""
                  }`}
                >
                  <td className="py-3 px-4 font-medium text-gray-900">{m.fullName}</td>
                  <td className="py-3 px-4 text-gray-600 whitespace-nowrap">{m.phone}</td>
                  <td className="py-3 px-4 text-gray-600">{m.role}</td>
                  <td className="py-3 px-4">
                    <Badge tone={m.status === "Active" ? "green" : "gray"}>{m.status}</Badge>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-end gap-2">
                      <Button
                        size="sm"
                        variant={hoursStaff?.id === m.id ? "primary" : "secondary"}
                        className="min-w-[96px]"
                        onClick={() => (hoursStaff?.id === m.id ? closeWorkingHours() : openWorkingHours(m))}
                      >
                        {hoursStaff?.id === m.id ? "Close Hours" : "Hours"}
                      </Button>
                      <ActionMenu
                        items={[
                          { label: "Edit staff member", onClick: () => openEdit(m) },
                          { label: "Delete",            onClick: () => handleDelete(m), danger: true },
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

      {/* Right: working hours panel (full-screen sheet on phones) */}
      {hoursStaff && (
        <div className="fixed inset-0 z-40 overflow-y-auto bg-gray-100 p-4 md:static md:z-auto md:p-0 md:w-[400px] md:flex-shrink-0">
          <div className="bg-white rounded-lg border border-gray-200 shadow-sm">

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

            {hoursMessage && (
              <div className="mx-5 mt-4 bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2 rounded">
                {hoursMessage}
              </div>
            )}

            {hours.loading && (
              <div className="px-5 py-8 text-center text-gray-400 text-sm">Loading…</div>
            )}

            {!hours.loading && hours.weekly && (
              <div className="divide-y">
                {DAYS_OF_WEEK.map(day => {
                  const existing  = hours.rowForDay(day.value);
                  const isEditing = editingDay === day.value;

                  return (
                    <div key={day.value} className="px-5 py-3">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-semibold text-gray-700 w-24">{day.label}</span>

                        {!isEditing && (
                          <div className="flex items-center gap-2">
                            {existing ? (
                              <>
                                <span className="text-sm text-gray-600">
                                  {formatTime(existing.startTime)} – {formatTime(existing.endTime)}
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
                            <Button size="sm" variant="secondary" onClick={() => setEditingDay(null)}>Cancel</Button>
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

            {!hours.loading && hours.weekly && (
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

      {/* Add / edit staff modal */}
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
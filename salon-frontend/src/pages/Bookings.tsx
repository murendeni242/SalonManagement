import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import api from "../api/axios";
import { getUserRole } from "../auth/authUtils";
import { usePagination } from "../hooks/usePagination";
import Pagination from "../components/Pagination";
import Button from "../components/Button";
import Badge from "../components/Badge";
import type { BadgeTone } from "../components/Badge";
import Modal from "../components/Modal";
import ActionMenu from "../components/ActionMenu";
import SearchSelect from "../components/SearchSelect";
import { useConfirm } from "../components/useConfirm";

interface Booking {
  id: number;
  customerId: number;
  staffId: number;
  serviceId: number;
  bookingDate: string;
  startTime: string;
  endTime: string;
  totalPrice: number;
  status: string;
  notes: string | null;
}

interface StaffMember { id: number; fullName: string; }
interface Service     { id: number; name: string; durationMinutes: number; }
interface Customer    { id: number; fullName: string; phone: string; }

const STATUS_TONE: Record<string, BadgeTone> = {
  Pending:   "yellow",
  Confirmed: "blue",
  Completed: "green",
  Cancelled: "red",
};

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-ZA", { day: "numeric", month: "short", year: "numeric" });

const apiError = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? fallback;

export default function Bookings() {
  const role = getUserRole();
  const confirm = useConfirm();

  const [bookings,     setBookings]     = useState<Booking[]>([]);
  const [staffList,    setStaffList]    = useState<StaffMember[]>([]);
  const [servicesList, setServicesList] = useState<Service[]>([]);
  const [customers,    setCustomers]    = useState<Customer[]>([]);
  const [loading,      setLoading]      = useState(true);
  const [modalOpen,    setModalOpen]    = useState(false);
  const [editingId,    setEditingId]    = useState<number | null>(null);
  const [error,        setError]        = useState<string | null>(null);

  const [search,       setSearch]       = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  const [form, setForm] = useState({
    customerId:  0,
    staffId:     0,
    serviceId:   0,
    bookingDate: "",
    startTime:   "09:00",
    notes:       "",
  });

  // Search + status filter first, then pagination splits the result into pages of 10.
  // Must stay above the early "if (loading) return" below.
  const filtered = bookings.filter(b => {
    if (statusFilter !== "All" && b.status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    const text = [
      customers.find(c => c.id === b.customerId)?.fullName,
      staffList.find(s => s.id === b.staffId)?.fullName,
      servicesList.find(s => s.id === b.serviceId)?.name,
    ].join(" ").toLowerCase();
    return text.includes(q);
  });
  const pager = usePagination(filtered, 10);

  useEffect(() => { fetchAll(); }, []);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [resB, resS, resSv, resC] = await Promise.all([
        api.get<Booking[]>("/bookings"),
        api.get<StaffMember[]>("/staff"),
        api.get<Service[]>("/services"),
        api.get<Customer[]>("/customers"),
      ]);
      setBookings(resB.data);
      setStaffList(resS.data);
      setServicesList(resSv.data);
      setCustomers(resC.data);
    } finally {
      setLoading(false);
    }
  };

  const openAdd = () => {
    setEditingId(null);
    setError(null);
    setForm({ customerId: 0, staffId: 0, serviceId: 0, bookingDate: "", startTime: "09:00", notes: "" });
    setModalOpen(true);
  };

  const openEdit = (b: Booking) => {
    setEditingId(b.id);
    setError(null);
    setForm({
      customerId:  b.customerId,
      staffId:     b.staffId,
      serviceId:   b.serviceId,
      bookingDate: b.bookingDate.substring(0, 10),
      startTime:   b.startTime.substring(0, 5),
      notes:       b.notes ?? "",
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!form.customerId || !form.staffId || !form.serviceId || !form.bookingDate) {
      setError("Please fill in all required fields.");
      return;
    }

    const payload = {
      customerId:  form.customerId,
      staffId:     form.staffId,
      serviceId:   form.serviceId,
      bookingDate: form.bookingDate,
      startTime:   `${form.startTime}:00`,
      notes:       form.notes || undefined,
    };

    try {
      if (editingId) {
        await api.put(`/bookings/${editingId}`, payload);
      } else {
        await api.post("/bookings", payload);
      }
      setModalOpen(false);
      toast.success(editingId ? "Booking updated" : "Booking created");
      fetchAll();
    } catch (err: unknown) {
      setError(apiError(err, "Operation failed"));
    }
  };

  const handleConfirm = async (id: number) => {
    try {
      await api.post(`/bookings/${id}/confirm`);
      toast.success("Booking confirmed");
      fetchAll();
    } catch (err: unknown) {
      toast.error(apiError(err, "Could not confirm booking"));
    }
  };

  const handleComplete = async (id: number) => {
    const ok = await confirm({
      title: "Complete booking",
      message: "Mark this booking as completed?",
      confirmLabel: "Mark completed",
      danger: false,
    });
    if (!ok) return;
    try {
      await api.post(`/bookings/${id}/complete`);
      toast.success("Booking completed");
      fetchAll();
    } catch (err: unknown) {
      toast.error(apiError(err, "Could not complete booking"));
    }
  };

  const handleCancel = async (id: number) => {
    const ok = await confirm({
      title: "Cancel booking",
      message: "Cancel this booking? The customer's slot will be released.",
      confirmLabel: "Cancel booking",
      danger: true,
    });
    if (!ok) return;
    try {
      await api.post(`/bookings/${id}/cancel`);
      toast.success("Booking cancelled");
      fetchAll();
    } catch (err: unknown) {
      toast.error(apiError(err, "Could not cancel booking"));
    }
  };

  const handleDelete = async (id: number) => {
    const ok = await confirm({
      title: "Delete booking",
      message: "Delete this booking? This cannot be undone.",
      confirmLabel: "Delete",
      danger: true,
    });
    if (!ok) return;
    try {
      await api.delete(`/bookings/${id}`);
      toast.success("Booking deleted");
      fetchAll();
    } catch (err: unknown) {
      toast.error(apiError(err, "Delete failed"));
    }
  };

  const customerName = (id: number) =>
    customers.find(c => c.id === id)?.fullName ?? `Customer #${id}`;

  const staffName = (id: number) =>
    staffList.find(s => s.id === id)?.fullName ?? `Staff #${id}`;

  const serviceName = (id: number) =>
    servicesList.find(s => s.id === id)?.name ?? `Service #${id}`;

  const canAct = role === "Owner" || role === "Reception";

  // One primary button + a "more" menu. Shared by phone cards and desktop table.
  const rowActions = (b: Booking) => {
    const open = b.status === "Pending" || b.status === "Confirmed";
    return (
      <div className="flex items-center justify-end gap-2">
        {b.status === "Pending" && (
          <Button size="sm" className="min-w-[88px]" onClick={() => handleConfirm(b.id)}>Confirm</Button>
        )}
        {b.status === "Confirmed" && (
          <Button size="sm" className="min-w-[88px]" onClick={() => handleComplete(b.id)}>Complete</Button>
        )}
        <ActionMenu
          items={[
            { label: "Edit booking",   onClick: () => openEdit(b),        hidden: !open },
            { label: "Cancel booking", onClick: () => handleCancel(b.id), hidden: !open },
            { label: "Delete",         onClick: () => handleDelete(b.id), hidden: role !== "Owner", danger: true },
          ]}
        />
      </div>
    );
  };

  if (loading) return <div className="p-4 md:p-6 text-gray-500">Loading bookings…</div>;

  return (
    <div className="p-4 md:p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">
          {role === "Staff" ? "My Bookings" : "Bookings"}
        </h1>
        {canAct && <Button onClick={openAdd}>New Booking</Button>}
      </div>

      {/* Search + status filter */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <input
          type="search"
          className="w-full sm:max-w-sm border border-gray-300 p-2 rounded text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
          placeholder="Search customer, staff or service…"
          value={search}
          onChange={e => { setSearch(e.target.value); pager.setPage(1); }}
        />
        <select
          className="border border-gray-300 p-2 rounded text-sm bg-white"
          value={statusFilter}
          onChange={e => { setStatusFilter(e.target.value); pager.setPage(1); }}
        >
          {["All", "Pending", "Confirmed", "Completed", "Cancelled"].map(s => (
            <option key={s} value={s}>{s === "All" ? "All statuses" : s}</option>
          ))}
        </select>
      </div>

      {/* Phones: cards */}
      <div className="md:hidden space-y-3">
        {pager.pageItems.map(b => (
          <div key={b.id} className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 text-sm">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-semibold text-gray-900">{customerName(b.customerId)}</p>
                <p className="text-gray-500">{serviceName(b.serviceId)} · {staffName(b.staffId)}</p>
              </div>
              <Badge tone={STATUS_TONE[b.status] ?? "gray"}>{b.status}</Badge>
            </div>
            <div className="flex justify-between mt-3 text-gray-700">
              <span>
                {formatDate(b.bookingDate)} · {b.startTime.substring(0, 5)}–{b.endTime.substring(0, 5)}
              </span>
              <span className="font-semibold">R {b.totalPrice.toFixed(2)}</span>
            </div>
            {canAct && <div className="mt-3 border-t border-gray-100 pt-3">{rowActions(b)}</div>}
          </div>
        ))}
        {filtered.length === 0 && (
          <p className="py-8 text-center text-gray-400 text-sm">
            No bookings match your search.
          </p>
        )}
      </div>

      {/* Tablet and desktop: table */}
      <div className="hidden md:block bg-white rounded-lg border border-gray-200 shadow-sm overflow-x-auto">
        <table className="w-full min-w-[820px]">
          <thead>
            <tr className="bg-brand-50 border-b text-left text-sm text-gray-700">
              <th className="py-3 px-4 font-semibold">Customer</th>
              <th className="py-3 px-4 font-semibold">Staff</th>
              <th className="py-3 px-4 font-semibold">Service</th>
              <th className="py-3 px-4 font-semibold">Date</th>
              <th className="py-3 px-4 font-semibold">Time</th>
              <th className="py-3 px-4 font-semibold">Price</th>
              <th className="py-3 px-4 font-semibold">Status</th>
              {canAct && <th className="py-3 px-4 font-semibold text-right">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {pager.pageItems.map(b => (
              <tr key={b.id} className="border-b border-gray-100 hover:bg-gray-50 text-sm">
                <td className="py-3 px-4 font-medium text-gray-900">{customerName(b.customerId)}</td>
                <td className="py-3 px-4 text-gray-600">{staffName(b.staffId)}</td>
                <td className="py-3 px-4 text-gray-600">{serviceName(b.serviceId)}</td>
                <td className="py-3 px-4 text-gray-600 whitespace-nowrap">{formatDate(b.bookingDate)}</td>
                <td className="py-3 px-4 text-gray-600 whitespace-nowrap">
                  {b.startTime.substring(0, 5)} – {b.endTime.substring(0, 5)}
                </td>
                <td className="py-3 px-4 text-gray-900 whitespace-nowrap">R {b.totalPrice.toFixed(2)}</td>
                <td className="py-3 px-4"><Badge tone={STATUS_TONE[b.status] ?? "gray"}>{b.status}</Badge></td>
                {canAct && <td className="py-3 px-4">{rowActions(b)}</td>}
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={8} className="py-8 text-center text-gray-400 text-sm">
                  No bookings match your search.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination: works on the filtered list */}
      <Pagination pager={pager} />

      {/* Add / edit modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit Booking" : "New Booking"}
      >
        {error && (
          <div className="mb-4 bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2 rounded">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-sm font-medium mb-1">Customer *</label>
            <SearchSelect
              placeholder="Search customer by name or phone…"
              options={customers.map(c => ({ value: c.id, label: `${c.fullName} — ${c.phone}` }))}
              value={form.customerId}
              onChange={id => setForm({ ...form, customerId: id })}
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Staff *</label>
            <select
              className="w-full border p-2 rounded text-sm"
              value={form.staffId || ""}
              onChange={e => setForm({ ...form, staffId: Number(e.target.value) })}
              required
            >
              <option value="">Select staff member…</option>
              {staffList.map(s => (
                <option key={s.id} value={s.id}>{s.fullName}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Service *</label>
            <select
              className="w-full border p-2 rounded text-sm"
              value={form.serviceId || ""}
              onChange={e => setForm({ ...form, serviceId: Number(e.target.value) })}
              required
            >
              <option value="">Select service…</option>
              {servicesList.map(s => (
                <option key={s.id} value={s.id}>{s.name} ({s.durationMinutes} min)</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium mb-1">Date *</label>
              <input
                type="date"
                className="w-full border p-2 rounded text-sm"
                value={form.bookingDate}
                onChange={e => setForm({ ...form, bookingDate: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Start Time *</label>
              <input
                type="time"
                className="w-full border p-2 rounded text-sm"
                value={form.startTime}
                onChange={e => setForm({ ...form, startTime: e.target.value })}
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Notes</label>
            <textarea
              className="w-full border p-2 rounded text-sm"
              rows={2}
              value={form.notes}
              placeholder="Any notes about this appointment…"
              onChange={e => setForm({ ...form, notes: e.target.value })}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">{editingId ? "Update" : "Create Booking"}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
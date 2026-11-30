import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import api from "../api/axios";
import { getUserRole } from "../auth/authUtils";
import { usePagination } from "../hooks/usePagination";
import Pagination from "../components/Pagination";
import Button from "../components/Button";
import Badge from "../components/Badge";
import Modal from "../components/Modal";
import ActionMenu from "../components/ActionMenu";
import { useConfirm } from "../components/useConfirm";

interface Service {
  id: number;
  name: string;
  description: string;
  durationMinutes: number;
  basePrice: number;
  status: string;   // Active | Inactive
}

const apiError = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? fallback;

export default function Services() {
  const role = getUserRole();
  const confirm = useConfirm();

  const [services,  setServices]  = useState<Service[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [error,     setError]     = useState<string | null>(null);

  const [search,       setSearch]       = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  const [form, setForm] = useState({
    name:            "",
    description:     "",
    durationMinutes: 30,
    basePrice:       0,
    status:          "Active",
  });

  // Search + filter first, then pagination (must stay above "if (loading) return")
  const filtered = services.filter(s => {
    if (statusFilter !== "All" && s.status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${s.name} ${s.description ?? ""}`.toLowerCase().includes(q);
  });
  const pager = usePagination(filtered, 10);

  useEffect(() => { fetchServices(); }, []);

  const fetchServices = async () => {
    setLoading(true);
    try {
      const res = await api.get<Service[]>("/services");
      setServices(res.data);
    } finally {
      setLoading(false);
    }
  };

  const openAdd = () => {
    setEditingId(null);
    setError(null);
    setForm({ name: "", description: "", durationMinutes: 30, basePrice: 0, status: "Active" });
    setModalOpen(true);
  };

  const openEdit = (service: Service) => {
    setEditingId(service.id);
    setError(null);
    setForm({
      name:            service.name,
      description:     service.description,
      durationMinutes: service.durationMinutes,
      basePrice:       service.basePrice,
      status:          service.status,
    });
    setModalOpen(true);
  };

  const handleDelete = async (service: Service) => {
    const ok = await confirm({
      title: "Delete service",
      message: `Delete "${service.name}"? It will be hidden, but historical bookings are kept.`,
      confirmLabel: "Delete",
      danger: true,
    });
    if (!ok) return;
    try {
      await api.delete(`/services/${service.id}`);
      toast.success("Service deleted");
      fetchServices();
    } catch (err: unknown) {
      toast.error(apiError(err, "Delete failed"));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    try {
      if (editingId) {
        await api.put(`/services/${editingId}`, form);
      } else {
        await api.post("/services", {
          name:            form.name,
          description:     form.description,
          durationMinutes: form.durationMinutes,
          basePrice:       form.basePrice,
        });
      }
      setModalOpen(false);
      toast.success(editingId ? "Service updated" : "Service added");
      fetchServices();
    } catch (err: unknown) {
      setError(apiError(err, "Operation failed"));
    }
  };

  if (loading) return <div className="p-4 md:p-6 text-gray-500">Loading services…</div>;

  return (
    <div className="p-4 md:p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Services</h1>
        {role === "Owner" && <Button onClick={openAdd}>Add Service</Button>}
      </div>

      {/* Search + status filter */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <input
          type="search"
          className="w-full sm:max-w-sm border border-gray-300 p-2 rounded text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
          placeholder="Search services…"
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
        <table className="w-full min-w-[560px]">
          <thead>
            <tr className="bg-brand-50 border-b text-left text-sm text-gray-700">
              <th className="py-3 px-4 font-semibold">Name</th>
              <th className="py-3 px-4 font-semibold">Duration</th>
              <th className="py-3 px-4 font-semibold">Price</th>
              <th className="py-3 px-4 font-semibold">Status</th>
              {role === "Owner" && <th className="py-3 px-4 font-semibold text-right">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {pager.pageItems.map(s => (
              <tr key={s.id} className="border-b border-gray-100 hover:bg-gray-50 text-sm">
                <td className="py-3 px-4">
                  <div className="font-medium text-gray-900">{s.name}</div>
                  {s.description && (
                    <div className="text-xs text-gray-500 truncate max-w-[320px]">{s.description}</div>
                  )}
                </td>
                <td className="py-3 px-4 text-gray-600 whitespace-nowrap">{s.durationMinutes} min</td>
                <td className="py-3 px-4 text-gray-900 whitespace-nowrap">R {s.basePrice.toFixed(2)}</td>
                <td className="py-3 px-4">
                  <Badge tone={s.status === "Active" ? "green" : "gray"}>{s.status}</Badge>
                </td>
                {role === "Owner" && (
                  <td className="py-3 px-4">
                    <div className="flex justify-end">
                      <ActionMenu
                        items={[
                          { label: "Edit service", onClick: () => openEdit(s) },
                          { label: "Delete",       onClick: () => handleDelete(s), danger: true },
                        ]}
                      />
                    </div>
                  </td>
                )}
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="py-8 text-center text-gray-400 text-sm">
                  {services.length === 0
                    ? 'No services yet. Click "Add Service" to create one.'
                    : "No services match your search."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Pagination pager={pager} />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit Service" : "Add Service"}
        maxWidth={420}
      >
        {error && (
          <div className="mb-4 bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2 rounded">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-sm font-medium mb-1">Name *</label>
            <input
              className="w-full border p-2 rounded"
              value={form.name}
              onChange={e => setForm({ ...form, name: e.target.value })}
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Description</label>
            <textarea
              className="w-full border p-2 rounded text-sm"
              rows={2}
              value={form.description}
              onChange={e => setForm({ ...form, description: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium mb-1">Duration (mins) *</label>
              <input
                type="number"
                min={5}
                className="w-full border p-2 rounded"
                value={form.durationMinutes}
                onChange={e => setForm({ ...form, durationMinutes: Number(e.target.value) })}
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Price (R) *</label>
              <input
                type="number"
                min={0}
                step={0.01}
                className="w-full border p-2 rounded"
                value={form.basePrice}
                onChange={e => setForm({ ...form, basePrice: Number(e.target.value) })}
                required
              />
            </div>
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
            <Button type="submit">{editingId ? "Update" : "Add Service"}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
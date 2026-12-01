// User accounts: search + filters + pagination
// - Create account → generated password shown ONCE
// - Reset password, deactivate / reactivate, delete via the ⋯ menu
import { useEffect, useState, useCallback } from "react";
import toast from "react-hot-toast";
import api from "../api/axios";
import { usePagination } from "../hooks/usePagination";
import Pagination from "../components/Pagination";
import Button from "../components/Button";
import Badge from "../components/Badge";
import type { BadgeTone } from "../components/Badge";
import Modal from "../components/Modal";
import ActionMenu from "../components/ActionMenu";
import { useConfirm } from "../components/useConfirm";

// ── Types ──────────────────────────────────────────────────────────

interface SystemUser {
  id: number;
  email: string;
  role: string;             // Owner | Reception | Staff
  status: string;           // Active | Inactive
  mustChangePassword: boolean;
  createdAt: string;
  lastLoginAt: string | null;
}

// ── Helpers ────────────────────────────────────────────────────────

function formatDateTime(iso: string | null): string {
  if (!iso) return "Never";
  return new Date(iso).toLocaleString("en-ZA", {
    day: "numeric", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

const ROLE_TONE: Record<string, BadgeTone> = {
  Owner:     "purple",
  Reception: "blue",
  Staff:     "gray",
};

const apiError = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? fallback;

// ── Main component ─────────────────────────────────────────────────

export default function Users() {
  const confirm = useConfirm();

  const [users,   setUsers]   = useState<SystemUser[]>([]);
  const [loading, setLoading] = useState(true);

  const [search,       setSearch]       = useState("");
  const [roleFilter,   setRoleFilter]   = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");

  // Create modal
  const [createOpen,  setCreateOpen]  = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createForm,  setCreateForm]  = useState({ email: "", role: "Reception" });

  // Credential reveal modal (shown after create or reset)
  const [credModalOpen, setCredModalOpen] = useState(false);
  const [credEmail,     setCredEmail]     = useState("");
  const [credPassword,  setCredPassword]  = useState("");
  const [credCopied,    setCredCopied]    = useState(false);

  // Search + filters first, then pagination (must stay above "if (loading) return")
  const filtered = users.filter(u => {
    if (roleFilter !== "All" && u.role !== roleFilter) return false;
    if (statusFilter !== "All" && u.status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    return !q || u.email.toLowerCase().includes(q);
  });
  const pager = usePagination(filtered, 10);

  // ── Fetch ────────────────────────────────────────────────────────

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<SystemUser[]>("/users");
      setUsers(res.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  // ── Create account ───────────────────────────────────────────────

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);

    try {
      const res = await api.post<{
        user: SystemUser;
        generatedPassword: string;
      }>("/users", createForm);

      setCreateOpen(false);
      fetchUsers();

      // Show credentials — this is the only time the password is visible
      setCredEmail(res.data.user.email);
      setCredPassword(res.data.generatedPassword);
      setCredCopied(false);
      setCredModalOpen(true);
    } catch (err: unknown) {
      setCreateError(apiError(err, "Failed to create user"));
    }
  };

  // ── Reset password ───────────────────────────────────────────────

  const handleResetPassword = async (user: SystemUser) => {
    const ok = await confirm({
      title: "Reset password",
      message: `Reset the password for ${user.email}? A new temporary password will be generated and the old one stops working.`,
      confirmLabel: "Reset password",
      danger: false,
    });
    if (!ok) return;

    try {
      const res = await api.post<{ generatedPassword: string }>(
        `/users/${user.id}/reset-password`
      );
      setCredEmail(user.email);
      setCredPassword(res.data.generatedPassword);
      setCredCopied(false);
      setCredModalOpen(true);
    } catch (err: unknown) {
      toast.error(apiError(err, "Password reset failed"));
    }
  };

  // ── Toggle status ────────────────────────────────────────────────

  const handleToggleStatus = async (user: SystemUser) => {
    const newStatus = user.status === "Active" ? "Inactive" : "Active";
    const deactivating = newStatus === "Inactive";

    const ok = await confirm({
      title: deactivating ? "Deactivate account" : "Reactivate account",
      message: deactivating
        ? `Deactivate ${user.email}? They will no longer be able to log in.`
        : `Reactivate ${user.email}? They will be able to log in again.`,
      confirmLabel: deactivating ? "Deactivate" : "Reactivate",
      danger: deactivating,
    });
    if (!ok) return;

    try {
      await api.patch(`/users/${user.id}/status`, { status: newStatus });
      toast.success(deactivating ? "Account deactivated" : "Account reactivated");
      fetchUsers();
    } catch (err: unknown) {
      toast.error(apiError(err, "Status update failed"));
    }
  };

  // ── Delete ───────────────────────────────────────────────────────

  const handleDelete = async (user: SystemUser) => {
    const ok = await confirm({
      title: "Delete account",
      message: `Permanently delete ${user.email}?\n\nThis cannot be undone. Their booking history will be kept.`,
      confirmLabel: "Delete",
      danger: true,
    });
    if (!ok) return;

    try {
      await api.delete(`/users/${user.id}`);
      toast.success("Account deleted");
      fetchUsers();
    } catch (err: unknown) {
      toast.error(apiError(err, "Delete failed"));
    }
  };

  // ── Copy credentials to clipboard ───────────────────────────────

  const copyCredentials = () => {
    const text = `Email: ${credEmail}\nPassword: ${credPassword}`;
    navigator.clipboard.writeText(text).then(() => {
      setCredCopied(true);
      setTimeout(() => setCredCopied(false), 2500);
    });
  };

  // ── Render ───────────────────────────────────────────────────────

  if (loading) return <div className="p-4 md:p-6 text-gray-500">Loading users…</div>;

  return (
    <div className="p-4 md:p-6 space-y-4">

      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">User Accounts</h1>
          <p className="text-sm text-gray-500 mt-0.5">Manage who can log in to this system.</p>
        </div>
        <Button
          className="flex-shrink-0"
          onClick={() => {
            setCreateForm({ email: "", role: "Reception" });
            setCreateError(null);
            setCreateOpen(true);
          }}
        >
          Create Account
        </Button>
      </div>

      {/* Search + filters */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          type="search"
          className="w-full sm:max-w-sm border border-gray-300 p-2 rounded text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
          placeholder="Search by email…"
          value={search}
          onChange={e => { setSearch(e.target.value); pager.setPage(1); }}
        />
        <select
          className="border border-gray-300 p-2 rounded text-sm bg-white"
          value={roleFilter}
          onChange={e => { setRoleFilter(e.target.value); pager.setPage(1); }}
        >
          <option value="All">All roles</option>
          <option value="Owner">Owner</option>
          <option value="Reception">Reception</option>
          <option value="Staff">Staff</option>
        </select>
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

      {/* Users table */}
      <div>
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="bg-brand-50 border-b text-left text-gray-700">
                <th className="py-3 px-4 font-semibold">Email</th>
                <th className="py-3 px-4 font-semibold">Role</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold">Last Login</th>
                <th className="py-3 px-4 font-semibold">Created</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {pager.pageItems.map(user => (
                <tr
                  key={user.id}
                  className={`border-b border-gray-100 ${user.status === "Inactive" ? "opacity-60" : "hover:bg-gray-50"}`}
                >
                  <td className="py-3 px-4">
                    <span className="font-medium text-gray-900">{user.email}</span>
                    {user.mustChangePassword && (
                      <span className="ml-2 align-middle"><Badge tone="yellow">Must change password</Badge></span>
                    )}
                  </td>
                  <td className="py-3 px-4"><Badge tone={ROLE_TONE[user.role] ?? "gray"}>{user.role}</Badge></td>
                  <td className="py-3 px-4">
                    <Badge tone={user.status === "Active" ? "green" : "red"}>{user.status}</Badge>
                  </td>
                  <td className="py-3 px-4 text-gray-600 whitespace-nowrap">{formatDateTime(user.lastLoginAt)}</td>
                  <td className="py-3 px-4 text-gray-600 whitespace-nowrap">{formatDateTime(user.createdAt)}</td>
                  <td className="py-3 px-4">
                    <div className="flex justify-end">
                      <ActionMenu
                        items={[
                          { label: "Reset password", onClick: () => handleResetPassword(user) },
                          {
                            label: user.status === "Active" ? "Deactivate" : "Reactivate",
                            onClick: () => handleToggleStatus(user),
                          },
                          { label: "Delete", onClick: () => handleDelete(user), danger: true },
                        ]}
                      />
                    </div>
                  </td>
                </tr>
              ))}

              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-gray-400">
                    {users.length === 0
                      ? 'No user accounts yet. Click "Create Account" to add one.'
                      : "No accounts match your search."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <Pagination pager={pager} />
      </div>

      {/* Create account modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create User Account" maxWidth={420}>
        <p className="text-sm text-gray-500 mb-4">
          A secure password will be generated automatically. You'll see it once to share with the new user.
        </p>

        {createError && (
          <div className="mb-4 bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2 rounded">
            {createError}
          </div>
        )}

        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Email Address *</label>
            <input
              type="email"
              className="w-full border p-2 rounded text-sm"
              value={createForm.email}
              onChange={e => setCreateForm({ ...createForm, email: e.target.value })}
              placeholder="staff@yoursalon.co.za"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">System Role *</label>
            <div className="grid grid-cols-3 gap-2">
              {["Owner", "Reception", "Staff"].map(role => (
                <button
                  key={role}
                  type="button"
                  onClick={() => setCreateForm({ ...createForm, role })}
                  className={`py-2 rounded border text-sm font-medium transition-colors ${
                    createForm.role === role
                      ? "bg-brand-600 text-white border-brand-600"
                      : "border-gray-300 text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  {role}
                </button>
              ))}
            </div>
            <p className="text-xs text-gray-500 mt-2">
              <strong>Owner</strong>: full access. <strong>Reception</strong>: bookings and customers.{" "}
              <strong>Staff</strong>: own schedule only.
            </p>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit">Create Account</Button>
          </div>
        </form>
      </Modal>

      {/* Credentials modal (shown ONCE after create or reset) */}
      <Modal open={credModalOpen} onClose={() => setCredModalOpen(false)} title="New Login Credentials" maxWidth={440}>
        <div className="bg-amber-50 border border-amber-300 rounded-lg px-4 py-3 mb-4">
          <p className="text-amber-800 font-semibold text-sm">Save these credentials now</p>
          <p className="text-amber-700 text-xs mt-0.5">
            This password will not be shown again. Share it with the user directly.
          </p>
        </div>

        <div className="bg-gray-50 rounded-lg border p-4 space-y-3 font-mono text-sm mb-4">
          <div>
            <span className="text-gray-400 text-xs block mb-0.5">Email</span>
            <span className="font-semibold text-gray-800 break-all">{credEmail}</span>
          </div>
          <div className="border-t pt-3">
            <span className="text-gray-400 text-xs block mb-0.5">Temporary Password</span>
            <span className="font-bold text-lg tracking-wider text-gray-900 break-all">{credPassword}</span>
          </div>
        </div>

        <p className="text-xs text-gray-500 mb-4">
          The user will be asked to change their password when they first log in.
        </p>

        <div className="flex gap-2">
          <Button className="flex-1" variant={credCopied ? "primary" : "secondary"} onClick={copyCredentials}>
            {credCopied ? "Copied" : "Copy to clipboard"}
          </Button>
          <Button className="flex-1" onClick={() => setCredModalOpen(false)}>Done</Button>
        </div>
      </Modal>
    </div>
  );
}
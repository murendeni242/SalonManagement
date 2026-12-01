// Sales & revenue
// - Summary cards, revenue by payment method
// - Sales table: date filter + search + status/method filters + pagination
// - Record payment, refund and void (via the ⋯ menu)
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
import SearchSelect from "../components/SearchSelect";
import { usePrompt } from "../components/useConfirm";

// ── Types ──────────────────────────────────────────────────────────

interface Sale {
  id: number;
  bookingId: number;
  amountPaid: number;
  paymentMethod: string;   // Cash | Card | EFT | Voucher
  status: string;          // Paid | Refunded | Voided
  paidAt: string;          // ISO datetime
  notes: string | null;
  originalSaleId: number | null;
}

interface SaleSummary {
  totalRevenue: number;
  totalRefunded: number;
  netRevenue: number;
  totalTransactions: number;
  revenueByMethod: Record<string, number>;
}

interface SalesPage {
  sales: Sale[];
  summary: SaleSummary;
}

interface Booking {
  id: number;
  customerId: number;
  staffId: number;
  serviceId: number;
  bookingDate: string;
  startTime: string;
  totalPrice: number;
  status: string;
}

interface Customer {
  id: number;
  fullName: string;
}

// ── Helpers ────────────────────────────────────────────────────────

function formatCurrency(amount: number): string {
  return `R ${amount.toFixed(2)}`;
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-ZA", {
    day: "numeric", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-ZA", {
    day: "numeric", month: "short", year: "numeric",
  });
}

const STATUS_TONE: Record<string, BadgeTone> = {
  Paid:     "green",
  Refunded: "orange",
  Voided:   "gray",
};

const METHOD_DOT: Record<string, string> = {
  Cash:    "bg-emerald-500",
  Card:    "bg-blue-500",
  EFT:     "bg-purple-500",
  Voucher: "bg-amber-500",
};

const PAYMENT_METHODS = ["Cash", "Card", "EFT", "Voucher"];

const apiError = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? fallback;

// ── Main component ─────────────────────────────────────────────────

export default function Sales() {
  const askReason = usePrompt();

  // Data
  const [sales,     setSales]     = useState<Sale[]>([]);
  const [summary,   setSummary]   = useState<SaleSummary | null>(null);
  const [bookings,  setBookings]  = useState<Booking[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading,   setLoading]   = useState(true);

  // Date filter: default to current month
  const now      = new Date();
  const firstDay = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
  const today    = now.toISOString().split("T")[0];

  const [fromDate, setFromDate] = useState(firstDay);
  const [toDate,   setToDate]   = useState(today);

  // Search + filters
  const [search,       setSearch]       = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [methodFilter, setMethodFilter] = useState("All");

  // Record payment modal
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [payError,     setPayError]     = useState<string | null>(null);
  const [payForm, setPayForm] = useState({
    bookingId:     0,
    amountPaid:    0,
    paymentMethod: "Card",
    notes:         "",
  });

  // Refund modal
  const [refundModalOpen, setRefundModalOpen] = useState(false);
  const [refundSaleId,    setRefundSaleId]    = useState<number | null>(null);
  const [refundError,     setRefundError]     = useState<string | null>(null);
  const [refundForm, setRefundForm] = useState({
    refundAmount: 0,
    notes:        "",
  });

  // ── Lookup helpers ───────────────────────────────────────────────

  const bookingLabel = (id: number) => {
    const b = bookings.find(b => b.id === id);
    if (!b) return `Booking #${id}`;
    const c = customers.find(c => c.id === b.customerId);
    const name = c?.fullName ?? `Customer #${b.customerId}`;
    return `${name} — ${formatDate(b.bookingDate)} ${b.startTime.substring(0, 5)}`;
  };

  // Search + filters first, then pagination (must stay above "if (loading) return")
  const filtered = sales.filter(s => {
    if (statusFilter !== "All" && s.status !== statusFilter) return false;
    if (methodFilter !== "All" && s.paymentMethod !== methodFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    const text = `${bookingLabel(s.bookingId)} ${s.notes ?? ""} ${s.paymentMethod} ${s.id} ${s.originalSaleId ? "refund" : ""}`;
    return text.toLowerCase().includes(q);
  });
  const pager = usePagination(filtered, 10);

  // ── Data fetching ────────────────────────────────────────────────

  const fetchSales = useCallback(async () => {
    setLoading(true);
    try {
      const [resSales, resBookings, resCustomers] = await Promise.all([
        api.get<SalesPage>("/sales", { params: { from: fromDate, to: toDate } }),
        api.get<Booking[]>("/bookings"),
        api.get<Customer[]>("/customers"),
      ]);
      setSales(resSales.data.sales);
      setSummary(resSales.data.summary);
      setBookings(resBookings.data);
      setCustomers(resCustomers.data);
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate]);

  useEffect(() => { fetchSales(); }, [fetchSales]);

  // Confirmed bookings that don't already have a Paid sale
  const paidBookingIds = new Set(
    sales.filter(s => s.status === "Paid").map(s => s.bookingId)
  );
  const unpaidBookings = bookings.filter(
    b => b.status === "Confirmed" && !paidBookingIds.has(b.id)
  );

  // ── Record payment ───────────────────────────────────────────────

  const openPayModal = () => {
    setPayError(null);
    setPayForm({ bookingId: 0, amountPaid: 0, paymentMethod: "Card", notes: "" });
    setPayModalOpen(true);
  };

  // Auto-fill amount when a booking is selected
  const handleBookingSelect = (bookingId: number) => {
    const b = bookings.find(b => b.id === bookingId);
    setPayForm(f => ({ ...f, bookingId, amountPaid: b?.totalPrice ?? 0 }));
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setPayError(null);
    if (!payForm.bookingId) { setPayError("Please select a booking."); return; }
    if (payForm.amountPaid <= 0) { setPayError("Amount must be greater than zero."); return; }

    try {
      await api.post("/sales", {
        bookingId:     payForm.bookingId,
        amountPaid:    payForm.amountPaid,
        paymentMethod: payForm.paymentMethod,
        notes:         payForm.notes || undefined,
      });
      setPayModalOpen(false);
      toast.success("Payment recorded");
      fetchSales();
    } catch (err: unknown) {
      setPayError(apiError(err, "Payment recording failed"));
    }
  };

  // ── Refund ───────────────────────────────────────────────────────

  const openRefundModal = (sale: Sale) => {
    setRefundSaleId(sale.id);
    setRefundError(null);
    setRefundForm({ refundAmount: sale.amountPaid, notes: "" });
    setRefundModalOpen(true);
  };

  const handleRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    setRefundError(null);
    if (!refundSaleId) return;

    try {
      await api.post(`/sales/${refundSaleId}/refund`, {
        refundAmount: refundForm.refundAmount,
        notes:        refundForm.notes || undefined,
      });
      setRefundModalOpen(false);
      toast.success("Refund issued");
      fetchSales();
    } catch (err: unknown) {
      setRefundError(apiError(err, "Refund failed"));
    }
  };

  // ── Void ─────────────────────────────────────────────────────────

  const handleVoid = async (sale: Sale) => {
    const reason = await askReason({
      title: "Void this sale",
      label: "Reason for voiding",
      placeholder: "e.g. Entered by mistake",
      confirmLabel: "Void sale",
    });
    if (reason === null) return;

    try {
      await api.post(`/sales/${sale.id}/void`, { reason: reason || "No reason given" });
      toast.success("Sale voided");
      fetchSales();
    } catch (err: unknown) {
      toast.error(apiError(err, "Void failed"));
    }
  };

  // ── Render ───────────────────────────────────────────────────────

  if (loading) return <div className="p-4 md:p-6 text-gray-500">Loading sales…</div>;

  return (
    <div className="p-4 md:p-6 space-y-6">

      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Sales &amp; Revenue</h1>
        <Button onClick={openPayModal}>Record Payment</Button>
      </div>

      {/* Date filter */}
      <div className="flex flex-wrap items-center gap-3 bg-white border border-gray-200 rounded-lg px-4 py-3 w-fit max-w-full">
        <span className="text-sm text-gray-500 font-medium">Period:</span>
        <input
          type="date"
          className="border p-1.5 rounded text-sm"
          value={fromDate}
          onChange={e => { setFromDate(e.target.value); pager.setPage(1); }}
        />
        <span className="text-gray-400 text-sm">to</span>
        <input
          type="date"
          className="border p-1.5 rounded text-sm"
          value={toDate}
          onChange={e => { setToDate(e.target.value); pager.setPage(1); }}
        />
      </div>

      {/* Summary cards */}
      {summary && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <SummaryCard label="Total Revenue" value={formatCurrency(summary.totalRevenue)} />
          <SummaryCard label="Net Revenue"   value={formatCurrency(summary.netRevenue)} />
          <SummaryCard label="Refunded"      value={formatCurrency(summary.totalRefunded)} />
          <SummaryCard label="Transactions"  value={summary.totalTransactions} />
        </div>
      )}

      {/* Revenue by payment method */}
      {summary && Object.keys(summary.revenueByMethod).length > 0 && (
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-4">
          <h2 className="text-xs font-semibold text-gray-500 mb-3 uppercase tracking-wide">
            Revenue by Payment Method
          </h2>
          <div className="flex gap-4 flex-wrap">
            {Object.entries(summary.revenueByMethod).map(([method, amount]) => (
              amount > 0 ? (
                <div key={method} className="flex items-center gap-2">
                  <div className={`w-3 h-3 rounded-full ${METHOD_DOT[method] ?? "bg-gray-400"}`} />
                  <span className="text-sm font-medium text-gray-800">{method}</span>
                  <span className="text-sm text-gray-600">{formatCurrency(amount)}</span>
                </div>
              ) : null
            ))}
          </div>
        </div>
      )}

      {/* Search + filters + table */}
      <div>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row">
          <input
            type="search"
            className="w-full sm:max-w-sm border border-gray-300 p-2 rounded text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            placeholder="Search customer, notes or method…"
            value={search}
            onChange={e => { setSearch(e.target.value); pager.setPage(1); }}
          />
          <select
            className="border border-gray-300 p-2 rounded text-sm bg-white"
            value={statusFilter}
            onChange={e => { setStatusFilter(e.target.value); pager.setPage(1); }}
          >
            <option value="All">All statuses</option>
            <option value="Paid">Paid</option>
            <option value="Refunded">Refunded</option>
            <option value="Voided">Voided</option>
          </select>
          <select
            className="border border-gray-300 p-2 rounded text-sm bg-white"
            value={methodFilter}
            onChange={e => { setMethodFilter(e.target.value); pager.setPage(1); }}
          >
            <option value="All">All methods</option>
            {PAYMENT_METHODS.map(m => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>

        <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="bg-brand-50 border-b text-left text-gray-700">
                <th className="py-3 px-4 font-semibold">Date &amp; Time</th>
                <th className="py-3 px-4 font-semibold">Booking</th>
                <th className="py-3 px-4 font-semibold">Amount</th>
                <th className="py-3 px-4 font-semibold">Method</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold">Notes</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {pager.pageItems.map(sale => {
                const canAct = sale.status === "Paid" && !sale.originalSaleId;
                return (
                  <tr
                    key={sale.id}
                    className={`border-b border-gray-100 hover:bg-gray-50 ${sale.originalSaleId ? "opacity-80" : ""}`}
                  >
                    <td className="py-3 px-4 text-gray-600 whitespace-nowrap">{formatDateTime(sale.paidAt)}</td>
                    <td className="py-3 px-4">
                      {sale.originalSaleId ? (
                        <span className="text-orange-700 text-xs font-medium">
                          Refund of Sale #{sale.originalSaleId}
                        </span>
                      ) : (
                        <span className="text-gray-800">{bookingLabel(sale.bookingId)}</span>
                      )}
                    </td>
                    <td className={`py-3 px-4 font-semibold whitespace-nowrap ${
                      sale.amountPaid < 0 ? "text-red-600" : "text-gray-900"
                    }`}>
                      {formatCurrency(sale.amountPaid)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5 text-gray-700">
                        <div className={`w-2 h-2 rounded-full ${METHOD_DOT[sale.paymentMethod] ?? "bg-gray-400"}`} />
                        {sale.paymentMethod}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <Badge tone={STATUS_TONE[sale.status] ?? "gray"}>{sale.status}</Badge>
                    </td>
                    <td className="py-3 px-4 text-gray-500 text-xs max-w-[180px] truncate">
                      {sale.notes ?? "—"}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex justify-end">
                        <ActionMenu
                          items={[
                            { label: "Issue refund", onClick: () => openRefundModal(sale), hidden: !canAct },
                            { label: "Void sale",    onClick: () => handleVoid(sale),      hidden: !canAct, danger: true },
                          ]}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-gray-400">
                    {sales.length === 0
                      ? "No sales in this period. Change the date range or record a payment."
                      : "No sales match your search."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <Pagination pager={pager} />
      </div>

      {/* Record payment modal */}
      <Modal open={payModalOpen} onClose={() => setPayModalOpen(false)} title="Record Payment">
        {payError && (
          <div className="mb-4 bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2 rounded">
            {payError}
          </div>
        )}

        {unpaidBookings.length === 0 ? (
          <div className="text-center py-6 text-gray-500">
            <p className="text-sm">No confirmed bookings waiting for payment.</p>
            <p className="text-xs mt-1 text-gray-400">Confirm a booking on the Bookings page first.</p>
            <Button className="mt-4" variant="secondary" onClick={() => setPayModalOpen(false)}>Close</Button>
          </div>
        ) : (
          <form onSubmit={handleRecordPayment} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Booking *</label>
              <SearchSelect
                placeholder="Search by customer or date…"
                options={unpaidBookings.map(b => ({
                  value: b.id,
                  label: `${bookingLabel(b.id)} — ${formatCurrency(b.totalPrice)}`,
                }))}
                value={payForm.bookingId}
                onChange={handleBookingSelect}
              />
              <p className="text-xs text-gray-400 mt-1">
                Only confirmed bookings without a payment are shown.
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Amount Paid (R) *</label>
              <input
                type="number"
                min={0.01}
                step={0.01}
                className="w-full border p-2 rounded text-sm"
                value={payForm.amountPaid || ""}
                onChange={e => setPayForm({ ...payForm, amountPaid: Number(e.target.value) })}
                required
              />
              <p className="text-xs text-gray-400 mt-1">Auto-filled from the booking price. Adjust if different.</p>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Payment Method *</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {PAYMENT_METHODS.map(method => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setPayForm({ ...payForm, paymentMethod: method })}
                    className={`py-2 rounded border text-sm font-medium transition-colors ${
                      payForm.paymentMethod === method
                        ? "bg-brand-600 text-white border-brand-600"
                        : "border-gray-300 text-gray-700 hover:bg-gray-50"
                    }`}
                  >
                    {method}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                Notes <span className="font-normal text-gray-400">(optional)</span>
              </label>
              <input
                className="w-full border p-2 rounded text-sm"
                value={payForm.notes}
                placeholder="e.g. Full payment received"
                onChange={e => setPayForm({ ...payForm, notes: e.target.value })}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setPayModalOpen(false)}>Cancel</Button>
              <Button type="submit">Record Payment</Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Refund modal */}
      <Modal open={refundModalOpen} onClose={() => setRefundModalOpen(false)} title="Issue Refund" maxWidth={420}>
        <p className="text-sm text-gray-500 mb-4">
          Sale #{refundSaleId} — {bookingLabel(sales.find(s => s.id === refundSaleId)?.bookingId ?? 0)}
        </p>

        {refundError && (
          <div className="mb-4 bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2 rounded">
            {refundError}
          </div>
        )}

        <form onSubmit={handleRefund} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Refund Amount (R) *</label>
            <input
              type="number"
              min={0.01}
              step={0.01}
              className="w-full border p-2 rounded text-sm"
              value={refundForm.refundAmount || ""}
              onChange={e => setRefundForm({ ...refundForm, refundAmount: Number(e.target.value) })}
              required
            />
            <p className="text-xs text-gray-400 mt-1">
              Pre-filled with the full sale amount. Reduce it for a partial refund.
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">
              Reason <span className="font-normal text-gray-400">(optional)</span>
            </label>
            <input
              className="w-full border p-2 rounded text-sm"
              value={refundForm.notes}
              placeholder="e.g. Customer unhappy with result"
              onChange={e => setRefundForm({ ...refundForm, notes: e.target.value })}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setRefundModalOpen(false)}>Cancel</Button>
            <Button type="submit">Issue Refund</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// ── Summary card ──────────────────────────────────────────────────

function SummaryCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="bg-white border border-gray-200 border-l-4 border-l-brand-600 rounded-lg p-5 shadow-sm">
      <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">{label}</p>
      <p className="text-2xl font-bold text-gray-900 mt-1">{value}</p>
    </div>
  );
}
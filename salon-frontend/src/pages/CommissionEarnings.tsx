import { useEffect, useState, useCallback } from "react";
import toast from "react-hot-toast";
import api from "../api/axios";
import { commissionService } from "../api/commissionService";
import type { CommissionSummaryDto, CommissionRuleDto } from "../api/commissionService";
import Button from "../components/Button";
import { useConfirm } from "../components/useConfirm";

// ── Types ──────────────────────────────────────────────────────────

interface StaffMember {
  id:       number;
  fullName: string;
  role:     string;
  status:   string;
}

// ── Helpers ────────────────────────────────────────────────────────

function formatCurrency(amount: number): string {
  return `R ${amount.toFixed(2)}`;
}

function currentMonthRange(): { from: string; to: string } {
  const now  = new Date();
  const from = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
  const to   = now.toISOString().split("T")[0];
  return { from, to };
}

// ── Main component ─────────────────────────────────────────────────

export default function CommissionEarnings() {
  const confirm = useConfirm();

  const [staff,     setStaff]     = useState<StaffMember[]>([]);
  const [rules,     setRules]     = useState<CommissionRuleDto[]>([]);
  const [summaries, setSummaries] = useState<Record<number, CommissionSummaryDto>>({});
  const [loading,   setLoading]   = useState(true);
  const [paying,    setPaying]    = useState<number | null>(null);

  const { from: defaultFrom, to: defaultTo } = currentMonthRange();
  const [fromDate, setFromDate] = useState(defaultFrom);
  const [toDate,   setToDate]   = useState(defaultTo);

  // ── Data fetching ────────────────────────────────────────────────

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [resStaff, resRules] = await Promise.all([
        api.get<StaffMember[]>("/staff"),
        commissionService.getRules(),
      ]);

      const activeStaff = resStaff.data.filter(s => s.status === "Active");
      setStaff(activeStaff);
      setRules(resRules.data);

      // Load a summary for each staff member that has a commission rule
      const staffWithRules = activeStaff.filter(s =>
        resRules.data.some(r => r.staffId === s.id)
      );

      const summaryResults = await Promise.all(
        staffWithRules.map(s =>
          commissionService
            .getStaffSummary(s.id, fromDate, toDate)
            .then(res => ({ staffId: s.id, data: res.data }))
            .catch(() => null)
        )
      );

      const map: Record<number, CommissionSummaryDto> = {};
      summaryResults.forEach(r => {
        if (r) map[r.staffId] = r.data;
      });
      setSummaries(map);
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // ── Mark all paid ────────────────────────────────────────────────

  const handleMarkAllPaid = async (member: StaffMember, pending: number) => {
    const ok = await confirm({
      title: "Mark commissions as paid",
      message: `Mark ${formatCurrency(pending)} as paid for ${member.fullName}?\n\nThis records the payout time and your name. It does not send any money.`,
      confirmLabel: "Mark as paid",
      danger: false,
    });
    if (!ok) return;

    setPaying(member.id);
    try {
      await commissionService.markAllPaid(member.id);
      toast.success(`Marked ${formatCurrency(pending)} as paid`);
      fetchAll();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } };
      toast.error(e?.response?.data?.error ?? "Failed to mark commissions as paid.");
    } finally {
      setPaying(null);
    }
  };

  // ── Helpers ──────────────────────────────────────────────────────

  const getRuleDescription = (staffId: number): string => {
    const rule = rules.find(r => r.staffId === staffId);
    if (!rule) return "No rule";
    if (rule.type === "Percentage") return `${rule.rateOrAmount}%`;
    if (rule.type === "Fixed")      return `R${rule.rateOrAmount.toFixed(2)} flat`;
    if (rule.type === "Tiered")     return "Tiered %";
    return "—";
  };

  const rows = staff.filter(s => rules.some(r => r.staffId === s.id));

  const totalPendingAll = Object.values(summaries).reduce((sum, s) => sum + s.totalPending, 0);
  const totalEarnedAll  = Object.values(summaries).reduce((sum, s) => sum + s.totalEarned, 0);

  // ── Render ───────────────────────────────────────────────────────

  if (loading) return <div className="p-4 md:p-6 text-gray-500">Loading earnings…</div>;

  return (
    <div className="p-4 md:p-6 space-y-6">

      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold">Staff Commissions</h1>
        <p className="text-sm text-gray-500 mt-1">View earnings and process payouts per staff member.</p>
      </div>

      {/* Date filter */}
      <div className="flex flex-wrap items-center gap-3 bg-white border border-gray-200 rounded-lg px-4 py-3 w-fit max-w-full">
        <span className="text-sm text-gray-500 font-medium">Period:</span>
        <input
          type="date"
          className="border p-1.5 rounded text-sm"
          value={fromDate}
          onChange={e => setFromDate(e.target.value)}
        />
        <span className="text-gray-400 text-sm">to</span>
        <input
          type="date"
          className="border p-1.5 rounded text-sm"
          value={toDate}
          onChange={e => setToDate(e.target.value)}
        />
      </div>

      {/* Period totals */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <TotalCard label="Total Earned (Period)"  value={formatCurrency(totalEarnedAll)} />
        <TotalCard label="Total Pending Payout"   value={formatCurrency(totalPendingAll)} />
        <TotalCard label="Staff on Commission"    value={Object.keys(summaries).length} />
      </div>

      {/* Per-staff earnings table */}
      <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="bg-brand-50 border-b text-left text-gray-700">
              <th className="py-3 px-4 font-semibold">Staff Member</th>
              <th className="py-3 px-4 font-semibold">Strategy</th>
              <th className="py-3 px-4 font-semibold">Total Earned</th>
              <th className="py-3 px-4 font-semibold">Paid Out</th>
              <th className="py-3 px-4 font-semibold">Pending</th>
              <th className="py-3 px-4 font-semibold">Transactions</th>
              <th className="py-3 px-4 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(member => {
              const summary = summaries[member.id];
              const pending = summary?.totalPending ?? 0;

              return (
                <tr key={member.id} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="py-3 px-4">
                    <div className="font-medium text-gray-900">{member.fullName}</div>
                    <div className="text-xs text-gray-500">{member.role}</div>
                  </td>
                  <td className="py-3 px-4 text-xs text-gray-600">{getRuleDescription(member.id)}</td>
                  <td className="py-3 px-4 font-semibold text-gray-900 whitespace-nowrap">
                    {summary ? formatCurrency(summary.totalEarned) : "—"}
                  </td>
                  <td className="py-3 px-4 text-gray-700 whitespace-nowrap">
                    {summary ? formatCurrency(summary.totalPaid) : "—"}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    {pending > 0 ? (
                      <span className="text-orange-700 font-semibold">{formatCurrency(pending)}</span>
                    ) : (
                      <span className="text-gray-400">{summary ? "R 0.00" : "—"}</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-gray-500">{summary?.totalRecords ?? "—"}</td>
                  <td className="py-3 px-4">
                    <div className="flex justify-end">
                      {pending > 0 ? (
                        <Button
                          size="sm"
                          onClick={() => handleMarkAllPaid(member, pending)}
                          disabled={paying === member.id}
                        >
                          {paying === member.id ? "Processing…" : `Pay ${formatCurrency(pending)}`}
                        </Button>
                      ) : (
                        <span className="text-xs text-gray-400">No pending</span>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}

            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="py-8 text-center text-gray-400">
                  No commission rules have been configured yet.
                  Go to Commission Settings to set up rules per staff member.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Info note */}
      <div className="bg-brand-50 border border-brand-100 rounded-lg px-4 py-3">
        <p className="text-xs text-gray-700">
          <span className="font-semibold">How payouts work: </span>
          Commissions are calculated automatically when a payment is recorded.
          Click "Pay R…" to mark all pending commissions as paid for a staff member.
          This records the payout time and your name against each commission.
          It does not trigger a bank transfer. Use it to track when you physically pay staff.
        </p>
      </div>
    </div>
  );
}

// ── Total card ─────────────────────────────────────────────────────

function TotalCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="bg-white border border-gray-200 border-l-4 border-l-brand-600 p-5 rounded-lg shadow-sm">
      <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">{label}</p>
      <p className="text-2xl font-bold text-gray-900 mt-1">{value}</p>
    </div>
  );
}
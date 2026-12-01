import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import api from "../api/axios";
import { commissionService } from "../api/commissionService";
import type { CommissionRuleDto } from "../api/commissionService";
import Button from "../components/Button";
import Badge from "../components/Badge";
import type { BadgeTone } from "../components/Badge";
import Modal from "../components/Modal";

// ── Types ──────────────────────────────────────────────────────────

interface StaffMember {
  id:       number;
  fullName: string;
  role:     string;
  status:   string;
}

type CommissionType = "Percentage" | "Fixed" | "Tiered";

interface TierRow {
  minServices: number;
  maxServices: number | null;
  percentage:  number;
}

// ── Helpers ────────────────────────────────────────────────────────

const TYPE_LABELS: Record<CommissionType, string> = {
  Percentage: "Percentage %",
  Fixed:      "Fixed Amount",
  Tiered:     "Tiered %",
};

const TYPE_TONE: Record<string, BadgeTone> = {
  Percentage: "blue",
  Fixed:      "green",
  Tiered:     "purple",
};

const TYPE_NUM: Record<CommissionType, number> = {
  Percentage: 1,
  Fixed:      2,
  Tiered:     3,
};

const DEFAULT_TIERS: TierRow[] = [
  { minServices: 0,  maxServices: 10,   percentage: 30 },
  { minServices: 11, maxServices: 30,   percentage: 40 },
  { minServices: 31, maxServices: null, percentage: 50 },
];

// ── Main component ─────────────────────────────────────────────────

export default function CommissionSettings() {
  const [staff,   setStaff]   = useState<StaffMember[]>([]);
  const [rules,   setRules]   = useState<CommissionRuleDto[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal state
  const [modalOpen,    setModalOpen]    = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [error,        setError]        = useState<string | null>(null);
  const [saving,       setSaving]       = useState(false);

  // Form state
  const [selectedType, setSelectedType] = useState<CommissionType>("Percentage");
  const [rateOrAmount, setRateOrAmount] = useState<number>(0);
  const [tiers,        setTiers]        = useState<TierRow[]>(DEFAULT_TIERS);

  // ── Data fetching ────────────────────────────────────────────────

  useEffect(() => { fetchAll(); }, []);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [resStaff, resRules] = await Promise.all([
        api.get<StaffMember[]>("/staff"),
        commissionService.getRules(),
      ]);
      setStaff(resStaff.data.filter(s => s.status === "Active"));
      setRules(resRules.data);
    } finally {
      setLoading(false);
    }
  };

  // ── Rule lookup ──────────────────────────────────────────────────

  const getRuleForStaff = (staffId: number): CommissionRuleDto | undefined =>
    rules.find(r => r.staffId === staffId);

  const ruleDescription = (rule: CommissionRuleDto | undefined): string => {
    if (!rule) return "No rule set";
    if (rule.type === "Percentage") return `${rule.rateOrAmount}% per payment`;
    if (rule.type === "Fixed")      return `R${rule.rateOrAmount.toFixed(2)} per service`;
    if (rule.type === "Tiered") {
      const list = [...rule.tiers]
        .sort((a, b) => a.minServices - b.minServices)
        .map(t => `${t.percentage}%`)
        .join(" / ");
      return `Tiered: ${list}`;
    }
    return "Unknown";
  };

  // ── Modal open ───────────────────────────────────────────────────

  const openModal = (member: StaffMember) => {
    setEditingStaff(member);
    setError(null);

    const existing = getRuleForStaff(member.id);
    if (existing) {
      setSelectedType(existing.type as CommissionType);
      setRateOrAmount(existing.rateOrAmount);
      if (existing.type === "Tiered" && existing.tiers.length > 0) {
        setTiers(existing.tiers.map(t => ({
          minServices: t.minServices,
          maxServices: t.maxServices,
          percentage:  t.percentage,
        })));
      } else {
        setTiers(DEFAULT_TIERS);
      }
    } else {
      setSelectedType("Percentage");
      setRateOrAmount(40);
      setTiers(DEFAULT_TIERS);
    }

    setModalOpen(true);
  };

  // ── Tier helpers ─────────────────────────────────────────────────

  const addTier = () => {
    const last = tiers[tiers.length - 1];
    const newMin = last ? (last.maxServices ?? 30) + 1 : 0;
    setTiers([...tiers, { minServices: newMin, maxServices: null, percentage: 40 }]);
  };

  const removeTier = (index: number) => {
    if (tiers.length <= 1) return;
    setTiers(tiers.filter((_, i) => i !== index));
  };

  const updateTier = (index: number, field: keyof TierRow, value: number | null) => {
    setTiers(tiers.map((t, i) => i === index ? { ...t, [field]: value } : t));
  };

  // ── Save rule ────────────────────────────────────────────────────

  const handleSave = async () => {
    if (!editingStaff) return;
    setError(null);

    if (selectedType !== "Tiered" && rateOrAmount <= 0) {
      setError("Rate or amount must be greater than zero.");
      return;
    }
    if (selectedType === "Percentage" && rateOrAmount > 100) {
      setError("Percentage cannot exceed 100.");
      return;
    }
    if (selectedType === "Tiered" && tiers.some(t => t.percentage <= 0)) {
      setError("All tier percentages must be greater than zero.");
      return;
    }

    setSaving(true);
    try {
      await commissionService.upsertRule(editingStaff.id, {
        type:         TYPE_NUM[selectedType],
        rateOrAmount: selectedType === "Tiered" ? 0 : rateOrAmount,
        tiers:        selectedType === "Tiered" ? tiers : [],
      });

      setModalOpen(false);
      toast.success("Commission rule saved");
      fetchAll();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } };
      setError(e?.response?.data?.error ?? "Failed to save commission rule.");
    } finally {
      setSaving(false);
    }
  };

  // ── Render ───────────────────────────────────────────────────────

  if (loading) return <div className="p-4 md:p-6 text-gray-500">Loading commission settings…</div>;

  return (
    <div className="p-4 md:p-6 space-y-6">

      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold">Commission Settings</h1>
        <p className="text-sm text-gray-500 mt-1">
          Configure how each staff member earns commission on payments.
          Changes apply to new payments only. Historical commissions are not affected.
        </p>
      </div>

      {/* Strategy legend */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { name: "Percentage",   text: "Staff earns a fixed % of every payment. Example: 40% of R280 = R112." },
          { name: "Fixed Amount", text: "Staff earns a flat amount per service regardless of price. Example: R80 per payment." },
          { name: "Tiered",       text: "Percentage increases with monthly performance. Resets on the 1st of each month." },
        ].map(card => (
          <div key={card.name} className="bg-white border border-gray-200 border-l-4 border-l-brand-600 rounded-lg p-4 shadow-sm">
            <p className="text-sm font-semibold text-gray-900">{card.name}</p>
            <p className="text-xs text-gray-500 mt-1">{card.text}</p>
          </div>
        ))}
      </div>

      {/* Staff rules table */}
      <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-x-auto">
        <table className="w-full min-w-[600px] text-sm">
          <thead>
            <tr className="bg-brand-50 border-b text-left text-gray-700">
              <th className="py-3 px-4 font-semibold">Staff Member</th>
              <th className="py-3 px-4 font-semibold">Job Role</th>
              <th className="py-3 px-4 font-semibold">Strategy</th>
              <th className="py-3 px-4 font-semibold">Rate / Tiers</th>
              <th className="py-3 px-4 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {staff.map(member => {
              const rule = getRuleForStaff(member.id);
              return (
                <tr key={member.id} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="py-3 px-4 font-medium text-gray-900">{member.fullName}</td>
                  <td className="py-3 px-4 text-gray-600">{member.role}</td>
                  <td className="py-3 px-4">
                    <Badge tone={rule ? (TYPE_TONE[rule.type] ?? "gray") : "gray"}>
                      {rule?.type ?? "Not set"}
                    </Badge>
                  </td>
                  <td className="py-3 px-4 text-gray-600 text-xs">{ruleDescription(rule)}</td>
                  <td className="py-3 px-4">
                    <div className="flex justify-end">
                      <Button
                        size="sm"
                        variant={rule ? "secondary" : "primary"}
                        className="min-w-[96px]"
                        onClick={() => openModal(member)}
                      >
                        {rule ? "Edit rule" : "Set rule"}
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {staff.length === 0 && (
              <tr>
                <td colSpan={5} className="py-8 text-center text-gray-400">
                  No active staff members found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Rule modal */}
      <Modal
        open={modalOpen && !!editingStaff}
        onClose={() => setModalOpen(false)}
        title="Commission Rule"
        maxWidth={500}
      >
        <p className="text-sm text-gray-500 mb-5">
          {editingStaff?.fullName} — {editingStaff?.role}
        </p>

        {error && (
          <div className="mb-4 bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2 rounded">
            {error}
          </div>
        )}

        {/* Strategy selector */}
        <div className="mb-5">
          <label className="block text-sm font-medium mb-2">Commission Strategy</label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {(["Percentage", "Fixed", "Tiered"] as CommissionType[]).map(type => (
              <button
                key={type}
                type="button"
                onClick={() => setSelectedType(type)}
                className={`py-2 rounded border text-sm font-medium transition-colors ${
                  selectedType === type
                    ? "bg-brand-600 text-white border-brand-600"
                    : "border-gray-300 text-gray-700 hover:bg-gray-50"
                }`}
              >
                {TYPE_LABELS[type]}
              </button>
            ))}
          </div>
        </div>

        {/* Percentage input */}
        {selectedType === "Percentage" && (
          <div className="mb-5">
            <label className="block text-sm font-medium mb-1">Commission Percentage</label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={1}
                max={100}
                step={0.5}
                className="w-32 border p-2 rounded text-sm"
                value={rateOrAmount}
                onChange={e => setRateOrAmount(Number(e.target.value))}
              />
              <span className="text-gray-500 text-sm">%</span>
            </div>
            <p className="text-xs text-gray-400 mt-1">Example: 40% of a R280 payment = R112 commission</p>
          </div>
        )}

        {/* Fixed input */}
        {selectedType === "Fixed" && (
          <div className="mb-5">
            <label className="block text-sm font-medium mb-1">Fixed Amount per Payment</label>
            <div className="flex items-center gap-2">
              <span className="text-gray-500 text-sm">R</span>
              <input
                type="number"
                min={1}
                step={0.5}
                className="w-32 border p-2 rounded text-sm"
                value={rateOrAmount}
                onChange={e => setRateOrAmount(Number(e.target.value))}
              />
            </div>
            <p className="text-xs text-gray-400 mt-1">
              Staff earns this amount for every payment recorded, regardless of size.
            </p>
          </div>
        )}

        {/* Tiers */}
        {selectedType === "Tiered" && (
          <div className="mb-5">
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium">Tiers (monthly completed services)</label>
              <button
                type="button"
                onClick={addTier}
                className="text-xs text-brand-700 hover:underline"
              >
                + Add tier
              </button>
            </div>
            <div className="space-y-2">
              {tiers.map((tier, index) => (
                <div key={index} className="flex flex-wrap items-center gap-x-3 gap-y-2 bg-gray-50 rounded p-2">
                  <div className="flex items-center gap-1">
                    <span className="text-xs text-gray-500">From</span>
                    <input
                      type="number"
                      min={0}
                      className="w-16 border p-1 rounded text-xs"
                      value={tier.minServices}
                      onChange={e => updateTier(index, "minServices", Number(e.target.value))}
                    />
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-xs text-gray-500">to</span>
                    <input
                      type="number"
                      min={0}
                      className="w-16 border p-1 rounded text-xs"
                      value={tier.maxServices ?? ""}
                      placeholder="∞"
                      onChange={e => updateTier(index, "maxServices",
                        e.target.value === "" ? null : Number(e.target.value))}
                    />
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-xs text-gray-500">pays</span>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      className="w-16 border p-1 rounded text-xs"
                      value={tier.percentage}
                      onChange={e => updateTier(index, "percentage", Number(e.target.value))}
                    />
                    <span className="text-xs text-gray-500">%</span>
                  </div>
                  {tiers.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeTier(index)}
                      aria-label="Remove tier"
                      className="text-red-500 hover:text-red-700 text-xs ml-auto"
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
            </div>
            <p className="text-xs text-gray-400 mt-2">
              Leave the last tier's maximum blank (∞) for unlimited. Tiers reset on the 1st of each month.
            </p>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-3 border-t">
          <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving}>{saving ? "Saving…" : "Save Rule"}</Button>
        </div>
      </Modal>
    </div>
  );
}
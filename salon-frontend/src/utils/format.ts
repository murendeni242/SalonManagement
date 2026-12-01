export const formatDate = (iso: string | null): string =>
  iso
    ? new Date(iso).toLocaleDateString("en-ZA", { day: "numeric", month: "short", year: "numeric" })
    : "—";

export const formatTime = (time: string): string => time.substring(0, 5);

export const formatCurrency = (amount: number): string => `R ${amount.toFixed(2)}`;

/** Reads the backend's { error } message, or falls back to a default. */
export const apiError = (err: unknown, fallback: string): string =>
  (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? fallback;
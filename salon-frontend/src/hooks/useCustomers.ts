import { useCallback, useEffect, useState } from "react";
import { customerService } from "../api/customerService";
import { apiError } from "../utils/format";
import type { Customer, CustomerPayload, CustomerProfile } from "../types";

export function useCustomers() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [query,     setQuery]     = useState("");
  const [results,   setResults]   = useState<Customer[] | null>(null);
  const [searching, setSearching] = useState(false);

  // Quiet reload: only the first load shows the loading state
  const reload = useCallback(async () => {
    try {
      setCustomers(await customerService.getAll());
      setLoadError(null);
    } catch (err) {
      setLoadError(apiError(err, "Could not load customers."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { reload(); }, [reload]);

  // Debounced server search: fires at 2+ characters, clears when empty
  useEffect(() => {
    if (query.length === 0) { setResults(null); return; }
    if (query.length < 2) return;

    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const found = await customerService.search(query);
        if (!cancelled) setResults(found);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 300);

    return () => { cancelled = true; clearTimeout(timer); };
  }, [query]);

  const clearSearch = () => { setQuery(""); setResults(null); };

  const saveCustomer = async (id: number | null, payload: CustomerPayload) => {
    if (id) await customerService.update(id, payload);
    else    await customerService.create(payload);
    clearSearch();
    await reload();
  };

  const deleteCustomer = async (id: number) => {
    await customerService.remove(id);
    setResults(r => (r ? r.filter(c => c.id !== id) : r));
    await reload();
  };

  return {
    customers,
    displayList: results ?? customers,
    searchActive: results !== null,
    loading, loadError,
    query, setQuery, searching, clearSearch,
    saveCustomer, deleteCustomer,
  };
}

/** Profile of the selected customer (null id = nothing selected). */
export function useCustomerProfile(id: number | null) {
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [loading, setLoading] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (id === null) { setProfile(null); return; }

    let cancelled = false;
    setLoading(true);
    customerService.getProfile(id)
      .then(p => { if (!cancelled) setProfile(p); })
      .catch(() => { if (!cancelled) setProfile(null); })
      .finally(() => { if (!cancelled) setLoading(false); });

    return () => { cancelled = true; };
  }, [id, version]);

  const refresh = () => setVersion(v => v + 1);

  const saveNotes = async (notes: string | null) => {
    if (id === null) return;
    await customerService.updateNotes(id, notes);
    setProfile(await customerService.getProfile(id));
  };

  return { profile, loading, refresh, saveNotes };
}
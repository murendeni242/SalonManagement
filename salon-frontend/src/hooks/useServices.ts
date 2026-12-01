import { useCallback, useEffect, useState } from "react";
import { serviceService } from "../api/serviceService";
import { apiError } from "../utils/format";
import type { Service, ServicePayload } from "../types";

export function useServices() {
  const [services,  setServices]  = useState<Service[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      setServices(await serviceService.getAll());
      setLoadError(null);
    } catch (err) {
      setLoadError(apiError(err, "Could not load services."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { reload(); }, [reload]);

  const saveService = async (id: number | null, payload: ServicePayload) => {
    if (id) await serviceService.update(id, payload);
    else    await serviceService.create(payload);
    await reload();
  };

  const deleteService = async (id: number) => {
    await serviceService.remove(id);
    await reload();
  };

  return { services, loading, loadError, saveService, deleteService };
}
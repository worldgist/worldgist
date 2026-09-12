import { fetchContacts, type SavedContact } from '@/lib/contacts-api';
import { useCallback, useEffect, useState } from 'react';

export function useContacts(enabled = true) {
  const [items, setItems] = useState<SavedContact[]>([]);
  const [loading, setLoading] = useState(false);

  const reload = useCallback(async (options?: { bypass?: boolean }) => {
    if (!enabled) {
      setItems([]);
      return;
    }
    setLoading(true);
    try {
      const next = await fetchContacts(200, options);
      setItems(next);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { items, loading, reload };
}

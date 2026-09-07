import { fetchContacts, type SavedContact } from '@/lib/contacts-api';
import { useCallback, useEffect, useState } from 'react';

export function useContacts(enabled = true) {
  const [items, setItems] = useState<SavedContact[]>([]);
  const [loading, setLoading] = useState(false);

  const reload = useCallback(async () => {
    if (!enabled) {
      setItems([]);
      return;
    }
    setLoading(true);
    const next = await fetchContacts();
    setItems(next);
    setLoading(false);
  }, [enabled]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { items, loading, reload };
}

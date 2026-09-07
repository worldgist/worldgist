import {
  clearContactEdit,
  contactDisplayName,
  getContactEditSync,
  hydrateContactEdits,
  saveContactEdit,
  subscribeContactEdits,
  type ContactEdit,
} from '@/lib/contact-edit';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

type ContactEditValue = {
  revision: number;
  displayName: (fallback: string, conversationId?: string | null, peerUserId?: string | null) => string;
  getEdit: (conversationId?: string | null, peerUserId?: string | null) => ContactEdit | null;
  saveEdit: (input: {
    conversationId?: string | null;
    peerUserId?: string | null;
    name: string;
    note?: string;
    source?: 'manual' | 'chat' | 'import' | 'search';
  }) => Promise<ContactEdit | null>;
  clearEdit: (conversationId?: string | null, peerUserId?: string | null) => Promise<void>;
};

const ContactEditContext = createContext<ContactEditValue | null>(null);

export function ContactEditProvider({ children }: { children: ReactNode }) {
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    void hydrateContactEdits();
    return subscribeContactEdits(() => setRevision((value) => value + 1));
  }, []);

  const displayName = useCallback(
    (fallback: string, conversationId?: string | null, peerUserId?: string | null) =>
      contactDisplayName(fallback, conversationId, peerUserId),
    // revision forces recompute when storage changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [revision],
  );

  const getEdit = useCallback(
    (conversationId?: string | null, peerUserId?: string | null) =>
      getContactEditSync(conversationId, peerUserId),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [revision],
  );

  const saveEdit = useCallback(
    async (input: {
      conversationId?: string | null;
      peerUserId?: string | null;
      name: string;
      note?: string;
      source?: 'manual' | 'chat' | 'import' | 'search';
    }) => saveContactEdit(input),
    [],
  );

  const clearEdit = useCallback(
    async (conversationId?: string | null, peerUserId?: string | null) => {
      await clearContactEdit(conversationId, peerUserId);
    },
    [],
  );

  const value = useMemo(
    () => ({ revision, displayName, getEdit, saveEdit, clearEdit }),
    [clearEdit, displayName, getEdit, revision, saveEdit],
  );

  return <ContactEditContext.Provider value={value}>{children}</ContactEditContext.Provider>;
}

export function useContactEdit() {
  const value = useContext(ContactEditContext);
  if (!value) throw new Error('useContactEdit must be used within ContactEditProvider');
  return value;
}

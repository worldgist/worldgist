import type { PublicAccount } from '@/constants/accounts';
import {
  activeMentionQuery,
  fetchMentionSuggestions,
  insertMention,
} from '@/lib/mentions';
import { useEffect, useMemo, useState } from 'react';
import type { NativeSyntheticEvent, TextInputSelectionChangeEventData } from 'react-native';

export function useMentionInput(initial = '') {
  const [text, setText] = useState(initial);
  const [selection, setSelection] = useState({ start: initial.length, end: initial.length });
  const [suggestions, setSuggestions] = useState<PublicAccount[]>([]);
  const [loading, setLoading] = useState(false);

  const mentionQuery = useMemo(
    () => activeMentionQuery(text, selection.end),
    [selection.end, text],
  );

  useEffect(() => {
    if (mentionQuery === null) {
      setSuggestions([]);
      setLoading(false);
      return;
    }
    let alive = true;
    setLoading(true);
    const timer = setTimeout(() => {
      void fetchMentionSuggestions(mentionQuery, 8).then((items) => {
        if (!alive) return;
        setSuggestions(items);
        setLoading(false);
      });
    }, 220);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [mentionQuery]);

  function onChangeText(value: string) {
    setText(value);
    setSelection((prev) => {
      const delta = value.length - text.length;
      const end = Math.min(value.length, Math.max(0, prev.end + delta));
      return { start: end, end };
    });
  }

  function onSelectionChange(event: NativeSyntheticEvent<TextInputSelectionChangeEventData>) {
    setSelection(event.nativeEvent.selection);
  }

  function pickMention(account: PublicAccount) {
    const username = account.handle.replace(/^@+/, '') || account.id;
    const next = insertMention(text, selection.end, username);
    setText(next.text);
    setSelection({ start: next.cursor, end: next.cursor });
    setSuggestions([]);
  }

  function insertAtSymbol() {
    const spacer = text.length && !text.endsWith(' ') ? ' ' : '';
    const next = `${text}${spacer}@`;
    setText(next);
    const cursor = next.length;
    setSelection({ start: cursor, end: cursor });
  }

  return {
    text,
    setText,
    selection,
    mentionQuery,
    suggestions,
    loading,
    showSuggestions: mentionQuery !== null,
    onChangeText,
    onSelectionChange,
    pickMention,
    insertAtSymbol,
  };
}

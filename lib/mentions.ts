import { getAccountByHandle, PUBLIC_ACCOUNTS, type PublicAccount } from '@/constants/accounts';
import { getSearchProvider } from '@/lib/search';
import { isSupabaseConfigured } from '@/lib/supabase';
import { openAccount } from '@/lib/open-account';

const MENTION_BODY = /@([A-Za-z0-9_]{2,30})/g;
const MENTION_ACTIVE = /(?:^|[\s(\[])(@([A-Za-z0-9_]{0,30}))$/;

export type MentionSegment =
  | { type: 'text'; value: string }
  | { type: 'mention'; value: string };

export function parseMentionSegments(text: string): MentionSegment[] {
  if (!text) return [];
  const segments: MentionSegment[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  const re = new RegExp(MENTION_BODY.source, 'g');
  while ((match = re.exec(text)) !== null) {
    if (match.index > last) {
      segments.push({ type: 'text', value: text.slice(last, match.index) });
    }
    segments.push({ type: 'mention', value: match[1] });
    last = match.index + match[0].length;
  }
  if (last < text.length) {
    segments.push({ type: 'text', value: text.slice(last) });
  }
  return segments.length ? segments : [{ type: 'text', value: text }];
}

export function activeMentionQuery(text: string, cursor: number): string | null {
  const before = text.slice(0, Math.max(0, cursor));
  const hit = before.match(MENTION_ACTIVE);
  if (!hit) return null;
  return hit[2] ?? null;
}

export function insertMention(text: string, cursor: number, username: string) {
  const clean = username.replace(/^@+/, '').trim();
  const before = text.slice(0, cursor);
  const after = text.slice(cursor);
  const hit = before.match(MENTION_ACTIVE);
  if (!hit) {
    const spacer = before.length && !before.endsWith(' ') ? ' ' : '';
    const next = `${before}${spacer}@${clean} ${after}`;
    const pos = before.length + spacer.length + clean.length + 2;
    return { text: next, cursor: pos };
  }
  const replaceLen = hit[1].length;
  const start = before.length - replaceLen;
  const next = `${text.slice(0, start)}@${clean} ${after}`;
  const pos = start + clean.length + 2;
  return { text: next, cursor: pos };
}

export function mentionUsernameFromHandle(handle: string) {
  return handle.replace(/^@+/, '').trim();
}

export function openMention(username: string, mentions?: { id: string; handle: string }[]) {
  const needle = username.toLowerCase();
  const fromPost = mentions?.find(
    (item) => mentionUsernameFromHandle(item.handle).toLowerCase() === needle,
  );
  if (fromPost?.id) {
    openAccount(fromPost.id);
    return;
  }
  const account = getAccountByHandle(`@${username}`) ?? getAccountByHandle(username);
  openAccount(account?.supabaseId || account?.id || username);
}

export async function fetchMentionSuggestions(query: string, limit = 8): Promise<PublicAccount[]> {
  const q = query.trim().toLowerCase();

  if (!q) {
    return filterSeedAccounts('', limit, true);
  }

  if (isSupabaseConfigured) {
    try {
      const items = (await getSearchProvider().searchUsers(q, limit)).filter((item) => item.id !== 'me');
      if (items.length) return items;
    } catch {
      return filterSeedAccounts(q, limit);
    }
  }

  return filterSeedAccounts(q, limit);
}

function filterSeedAccounts(query: string, limit: number, all = false) {
  if (all) {
    return PUBLIC_ACCOUNTS.filter((item) => item.id !== 'me').slice(0, limit);
  }
  return PUBLIC_ACCOUNTS.filter((item) => {
    if (item.id === 'me') return false;
    const handle = mentionUsernameFromHandle(item.handle).toLowerCase();
    return handle.includes(query) || item.name.toLowerCase().includes(query);
  }).slice(0, limit);
}

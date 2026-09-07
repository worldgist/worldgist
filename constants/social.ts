import { getAccount, type PublicAccount } from '@/constants/accounts';
import { PROFILE_REPLIES, type ProfileReply } from '@/constants/profile';

const NETWORK: Record<string, { followers: string[]; following: string[] }> = {
  me: {
    followers: ['ahmed', 'adaeze', 'michael', 'precious', 'daniel', 'techtoday'],
    following: ['worldgist', 'techtoday', 'ahmed', 'adaeze', 'michael'],
  },
  worldgist: {
    followers: ['me', 'techtoday', 'ahmed', 'adaeze', 'michael', 'precious', 'daniel', 'sportszone', 'bizdaily'],
    following: ['techtoday', 'sportszone', 'worlddesk', 'bizdaily', 'ahmed'],
  },
  techtoday: {
    followers: ['me', 'worldgist', 'ahmed', 'adaeze', 'michael', 'precious'],
    following: ['worldgist', 'bizdaily', 'ahmed', 'me'],
  },
  sportszone: {
    followers: ['me', 'worldgist', 'ahmed', 'daniel', 'michael', 'precious'],
    following: ['worldgist', 'worlddesk', 'ahmed', 'daniel'],
  },
  worlddesk: {
    followers: ['worldgist', 'techtoday', 'ahmed', 'adaeze', 'bizdaily'],
    following: ['worldgist', 'techtoday', 'bizdaily'],
  },
  bizdaily: {
    followers: ['me', 'worldgist', 'techtoday', 'ahmed', 'precious', 'michael'],
    following: ['worldgist', 'techtoday', 'worlddesk'],
  },
  ahmed: {
    followers: ['me', 'worldgist', 'techtoday', 'adaeze', 'michael', 'precious', 'daniel'],
    following: ['me', 'worldgist', 'techtoday', 'adaeze', 'sportszone'],
  },
  adaeze: {
    followers: ['me', 'ahmed', 'michael', 'precious', 'worldgist', 'techtoday'],
    following: ['me', 'ahmed', 'michael', 'worldgist', 'techtoday'],
  },
  michael: {
    followers: ['me', 'ahmed', 'adaeze', 'daniel', 'precious', 'techtoday'],
    following: ['me', 'ahmed', 'adaeze', 'worldgist', 'sportszone'],
  },
  precious: {
    followers: ['ahmed', 'adaeze', 'daniel', 'michael', 'me'],
    following: ['me', 'ahmed', 'adaeze', 'worldgist', 'bizdaily', 'daniel'],
  },
  daniel: {
    followers: ['ahmed', 'michael', 'precious', 'sportszone', 'me'],
    following: ['sportszone', 'ahmed', 'michael', 'worldgist', 'me'],
  },
};

const EXTRA_REPLIES: (ProfileReply & { accountId: string; postId?: string })[] = [
  {
    id: 'wg-r1',
    accountId: 'worldgist',
    time: '3h',
    replyTo: '@ahmedbello',
    text: 'We are following the marshals on the corridor this week. Signage updates land Friday.',
    likes: 214,
    comments: 19,
    postId: 'lagos-traffic',
  },
  {
    id: 'tt-r1',
    accountId: 'techtoday',
    time: '6h',
    replyTo: '@mustapha_s',
    text: 'The Yaba pilot is the right test: keep editors in the room, let the model handle the first pass.',
    likes: 96,
    comments: 12,
    postId: 'ai-studio',
  },
  {
    id: 'sz-r1',
    accountId: 'sportszone',
    time: '8h',
    replyTo: '@ahmedbello',
    text: 'If Iwobi starts, the midfield looks different. That is the selection story.',
    likes: 188,
    comments: 41,
    postId: 'super-eagles',
  },
  {
    id: 'ab-r1',
    accountId: 'ahmed',
    time: '1d',
    replyTo: '@worldgist',
    text: 'Clear, useful, and on time. This is the reporting Lagos actually needs.',
    likes: 64,
    comments: 5,
    postId: 'lagos-traffic',
  },
  {
    id: 'an-r1',
    accountId: 'adaeze',
    time: '1d',
    replyTo: '@techtoday',
    text: 'The product photos from Yaba still look better than the deck. Show the work.',
    likes: 41,
    comments: 6,
    postId: 'ai-studio',
  },
  {
    id: 'mo-r1',
    accountId: 'michael',
    time: '2d',
    replyTo: '@worldgist',
    text: 'Shot the bridge at 6:40am. The extra BRT trips were already stacking.',
    likes: 73,
    comments: 9,
    postId: 'lagos-traffic',
  },
  {
    id: 'pa-r1',
    accountId: 'precious',
    time: '2d',
    replyTo: '@bizdaily',
    text: 'Holding the rate is fine. Small firms still cannot borrow. That is the story.',
    likes: 38,
    comments: 4,
    postId: 'naira-note',
  },
  {
    id: 'do-r1',
    accountId: 'daniel',
    time: '3d',
    replyTo: '@sportszone',
    text: 'Weekend mood: if the Super Eagles keep this shape, AFCON gets interesting.',
    likes: 52,
    comments: 8,
    postId: 'afcon-draw',
  },
  {
    id: 'wd-r1',
    accountId: 'worlddesk',
    time: '4h',
    replyTo: '@bizdaily',
    text: 'The corridor story is bigger than one round. Watch licences in Accra next.',
    likes: 44,
    comments: 7,
    postId: 'fintech-round',
  },
  {
    id: 'bd-r1',
    accountId: 'bizdaily',
    time: '5h',
    replyTo: '@techtoday',
    text: 'Expansion is easy to announce. Keeping fees low after the round is the harder part.',
    likes: 81,
    comments: 11,
    postId: 'fintech-round',
  },
];

function uniqueAccounts(ids: string[]): PublicAccount[] {
  const seen = new Set<string>();
  const result: PublicAccount[] = [];
  for (const id of ids) {
    if (seen.has(id)) continue;
    const account = getAccount(id);
    if (!account) continue;
    seen.add(id);
    result.push(account);
  }
  return result;
}

export function accountsFromIds(ids: string[]) {
  return uniqueAccounts(ids);
}

export function followingIdsFor(accountId: string) {
  return NETWORK[accountId]?.following ?? [];
}

export function followerIdsFor(accountId: string) {
  return NETWORK[accountId]?.followers ?? [];
}

export function followingFor(accountId: string, extraIds: string[] = []) {
  return uniqueAccounts([...(NETWORK[accountId]?.following ?? []), ...extraIds]);
}

export function followersFor(accountId: string, extraIds: string[] = []) {
  return uniqueAccounts([...extraIds, ...(NETWORK[accountId]?.followers ?? [])]);
}

export function repliesForAccount(accountId: string): (ProfileReply & { postId?: string })[] {
  if (accountId === 'me') {
    return PROFILE_REPLIES.map((item, index) => ({
      ...item,
      postId: index === 0 ? 'ai-studio' : index === 1 ? 'lagos-traffic' : 'naira-note',
    }));
  }
  return EXTRA_REPLIES.filter((item) => item.accountId === accountId);
}

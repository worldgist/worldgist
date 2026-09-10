export type ReactionKind = 'like' | 'love' | 'care' | 'haha' | 'wow' | 'sad' | 'angry';

export type ReactionDef = {
  id: ReactionKind;
  emoji: string;
  label: string;
  color: string;
};

/** Facebook-style post reactions. */
export const REACTIONS: ReactionDef[] = [
  { id: 'like', emoji: '👍', label: 'Like', color: '#7B4DFF' },
  { id: 'love', emoji: '❤️', label: 'Love', color: '#F33E58' },
  { id: 'care', emoji: '🤗', label: 'Care', color: '#F7B125' },
  { id: 'haha', emoji: '😆', label: 'Haha', color: '#F7B125' },
  { id: 'wow', emoji: '😮', label: 'Wow', color: '#F7B125' },
  { id: 'sad', emoji: '😢', label: 'Sad', color: '#F7B125' },
  { id: 'angry', emoji: '😡', label: 'Angry', color: '#E9710F' },
];

export function reactionOf(kind: ReactionKind | null | undefined): ReactionDef | null {
  if (!kind) return null;
  return REACTIONS.find((item) => item.id === kind) ?? null;
}

export const REACTION_STORAGE_KEY = 'wg:post-reactions';

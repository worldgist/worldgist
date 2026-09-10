import { useAuth } from '@/context/auth-context';
import type { ChatMessage } from '@/constants/chats';
import { broadcastSend, dbMessageToChat, onRealtimeStatus, openRealtimeChannel, openSharedRealtimeChannel, realtimeChannels } from '@/lib/realtime';
import { isLivePostId } from '@/lib/post-id';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { useCallback, useEffect, useRef, useState } from 'react';

function subscribeOrLog(channelName: string) {
  return onRealtimeStatus(channelName);
}

export function useConversationRealtime(
  conversationId: string | undefined,
  options: {
    onMessage: (message: ChatMessage) => void;
    onPeerRead?: (at: string) => void;
    onPeerDelivered?: (messageIds: string[]) => void;
    onMessageDeleted?: (messageId: string) => void;
  },
) {
  const { user } = useAuth();
  const [peerTyping, setPeerTyping] = useState(false);
  const stopRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typingChannelRef = useRef<RealtimeChannel | null>(null);
  const onMessageRef = useRef(options.onMessage);
  onMessageRef.current = options.onMessage;
  const onPeerReadRef = useRef(options.onPeerRead);
  onPeerReadRef.current = options.onPeerRead;
  const onPeerDeliveredRef = useRef(options.onPeerDelivered);
  onPeerDeliveredRef.current = options.onPeerDelivered;
  const onMessageDeletedRef = useRef(options.onMessageDeleted);
  onMessageDeletedRef.current = options.onMessageDeleted;
  const live = Boolean(conversationId && isLivePostId(conversationId));

  useEffect(() => {
    if (!isSupabaseConfigured || !live || !conversationId) return;
    const channel = openSharedRealtimeChannel(realtimeChannels.typing(conversationId), {
      config: { broadcast: { self: false } },
    });
    typingChannelRef.current = channel;
    channel
      .on('broadcast', { event: 'typing' }, (payload) => {
        const data = payload.payload as { userId?: string; typing?: boolean };
        if (!data?.userId || data.userId === user?.id) return;
        setPeerTyping(Boolean(data.typing));
      })
      .on('broadcast', { event: 'read' }, (payload) => {
        const data = payload.payload as { userId?: string; at?: string };
        if (!data?.userId || data.userId === user?.id) return;
        onPeerReadRef.current?.(data.at || new Date().toISOString());
      })
      .on('broadcast', { event: 'delivered' }, (payload) => {
        const data = payload.payload as { userId?: string; messageIds?: string[] };
        if (!data?.userId || data.userId === user?.id) return;
        const ids = Array.isArray(data.messageIds) ? data.messageIds.filter(Boolean) : [];
        if (ids.length) onPeerDeliveredRef.current?.(ids);
      })
      .subscribe(subscribeOrLog('typing'));
    return () => {
      typingChannelRef.current = null;
      void supabase.removeChannel(channel);
      setPeerTyping(false);
    };
  }, [conversationId, live, user?.id]);

  useEffect(() => {
    if (!isSupabaseConfigured || !live || !conversationId || !user?.id) return;
    const channel = openRealtimeChannel(realtimeChannels.conversation(conversationId))
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const mapped = dbMessageToChat(payload.new as Record<string, unknown>, user.id);
          if (!mapped?.id) return;
          onMessageRef.current(mapped);
          if (!mapped.fromMe && typingChannelRef.current) {
            void broadcastSend(typingChannelRef.current, 'delivered', {
              userId: user.id,
              messageIds: [mapped.id],
            });
          }
        },
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const row = payload.new as { id?: string; deleted_at?: string | null };
          if (row?.id && row.deleted_at) {
            onMessageDeletedRef.current?.(row.id);
          }
        },
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'conversation_members',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const row = payload.new as { user_id?: string; last_read_at?: string | null };
          if (!row?.user_id || row.user_id === user.id || !row.last_read_at) return;
          onPeerReadRef.current?.(row.last_read_at);
        },
      )
      .subscribe(subscribeOrLog('conversation'));
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [conversationId, live, user?.id]);

  const sendTyping = useCallback((typing: boolean) => {
    if (stopRef.current) clearTimeout(stopRef.current);
    const channel = typingChannelRef.current;
    if (channel) {
      void broadcastSend(channel, 'typing', { userId: user?.id, typing });
    }
    if (typing) {
      stopRef.current = setTimeout(() => {
        const ch = typingChannelRef.current;
        if (ch) void broadcastSend(ch, 'typing', { userId: user?.id, typing: false });
      }, 2500);
    }
  }, [user?.id]);

  const sendRead = useCallback(() => {
    const channel = typingChannelRef.current;
    if (!channel) return;
    void broadcastSend(channel, 'read', { userId: user?.id, at: new Date().toISOString() });
  }, [user?.id]);

  const sendDelivered = useCallback(
    (messageIds: string[]) => {
      const channel = typingChannelRef.current;
      if (!channel || !messageIds.length) return;
      void broadcastSend(channel, 'delivered', { userId: user?.id, messageIds });
    },
    [user?.id],
  );

  return { peerTyping, sendTyping, sendRead, sendDelivered, live };
}

export function useRepliesRealtime(postId: string | undefined, onReply: (postId: string) => void) {
  const onReplyRef = useRef(onReply);
  onReplyRef.current = onReply;
  useEffect(() => {
    if (!isSupabaseConfigured || !postId || !isLivePostId(postId)) return;
    const channel = openRealtimeChannel(realtimeChannels.replies(postId))
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'posts',
          filter: `reply_to_id=eq.${postId}`,
        },
        (payload) => {
          const id = (payload.new as { id?: string }).id;
          if (id) onReplyRef.current(id);
        },
      )
      .subscribe(subscribeOrLog('replies'));
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [postId]);
}

export function usePostEngagementRealtime(
  postId: string | undefined,
  options: { onLikeDelta: (delta: number) => void; onRepostDelta: (delta: number) => void },
) {
  const { user } = useAuth();
  const likeRef = useRef(options.onLikeDelta);
  const repostRef = useRef(options.onRepostDelta);
  likeRef.current = options.onLikeDelta;
  repostRef.current = options.onRepostDelta;

  useEffect(() => {
    if (!isSupabaseConfigured || !postId || !isLivePostId(postId)) return;
    const channel = openRealtimeChannel(realtimeChannels.post(postId))
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'likes', filter: `post_id=eq.${postId}` },
        (payload) => {
          const actor = (payload.new as { user_id?: string }).user_id;
          if (actor && actor === user?.id) return;
          likeRef.current(1);
        },
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'likes', filter: `post_id=eq.${postId}` },
        (payload) => {
          const actor = (payload.old as { user_id?: string }).user_id;
          if (actor && actor === user?.id) return;
          likeRef.current(-1);
        },
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'reposts', filter: `post_id=eq.${postId}` },
        (payload) => {
          const actor = (payload.new as { user_id?: string }).user_id;
          if (actor && actor === user?.id) return;
          repostRef.current(1);
        },
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'reposts', filter: `post_id=eq.${postId}` },
        (payload) => {
          const actor = (payload.old as { user_id?: string }).user_id;
          if (actor && actor === user?.id) return;
          repostRef.current(-1);
        },
      )
      .subscribe(subscribeOrLog('post'));
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [postId, user?.id]);
}

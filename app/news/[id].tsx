import { HomePostCard } from '@/components/home/home-post-card';
import {
  PostThreadComposer,
  PostThreadList,
  PostThreadRoot,
  PostThreadViewer,
  type PostThreadComposerHandle,
} from '@/components/feed/post-thread';
import { AuthColors } from '@/constants/auth';
import { getNewsById, type NewsPost } from '@/constants/news';
import { postShareLink, postShareMessage, useEngagement } from '@/context/engagement-context';
import { getPost } from '@/lib/api';
import { isLivePostId } from '@/lib/post-id';
import { findCachedPost } from '@/lib/query-cache-patch';
import { queryKeys } from '@/lib/query-keys';
import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

const SORTS = [
  { id: 'relevant', label: 'Most relevant' },
  { id: 'newest', label: 'Newest' },
  { id: 'all', label: 'All comments' },
] as const;

type SortId = (typeof SORTS)[number]['id'];

function paramValue(value: string | string[] | undefined) {
  if (Array.isArray(value)) return value[0];
  return value;
}

/** Facebook-style post detail with inline comments. */
export default function NewsDetailScreen() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ id: string; commentId?: string; replyId?: string }>();
  const postId = paramValue(params.id);
  const focusCommentId = paramValue(params.commentId);
  const highlightReplyId = paramValue(params.replyId);
  const { getPost: getLocalPost, createdPosts, openShare } = useEngagement();
  const seeded = postId ? getNewsById(postId) : undefined;

  const cachedPost = useMemo(() => {
    if (!postId) return undefined;
    return (
      getLocalPost(postId) ??
      createdPosts.find((item) => item.id === postId) ??
      findCachedPost(queryClient, postId) ??
      seeded
    );
  }, [createdPosts, getLocalPost, postId, queryClient, seeded]);

  const [post, setPost] = useState<NewsPost | undefined>(cachedPost);
  // Only block the whole screen when we have nothing to show yet.
  const [loading, setLoading] = useState(Boolean(postId && isLivePostId(postId) && !cachedPost));
  const [sort, setSort] = useState<SortId>('relevant');
  const [sortOpen, setSortOpen] = useState(false);
  const composerRef = useRef<PostThreadComposerHandle>(null);
  const scrollRef = useRef<ScrollView>(null);
  const commentsOffsetY = useRef(0);
  const commentOffsets = useRef<Record<string, number>>({});
  const didScrollFocus = useRef(false);
  const sortLabel = SORTS.find((item) => item.id === sort)?.label ?? 'Most relevant';

  useEffect(() => {
    didScrollFocus.current = false;
    commentOffsets.current = {};
  }, [postId, focusCommentId, highlightReplyId]);

  useEffect(() => {
    if (!postId) return;
    const local =
      getLocalPost(postId) ??
      createdPosts.find((item) => item.id === postId) ??
      findCachedPost(queryClient, postId) ??
      getNewsById(postId);
    if (local) {
      setPost(local);
      setLoading(false);
    }
    if (!isLivePostId(postId)) {
      setLoading(false);
      return;
    }
    let alive = true;
    // Cold load only — never blank an already-shown post when context identity churns.
    if (!local) setLoading(true);
    void getPost(postId).then((result) => {
      if (!alive) return;
      if (result.status === 'success' && result.data) {
        setPost(result.data);
        queryClient.setQueryData(queryKeys.post(postId), result.data);
      }
      setLoading(false);
    });
    return () => {
      alive = false;
    };
    // Intentionally postId-only: getLocalPost / createdPosts identity changes on like and
    // must not remount this screen into a spinner.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- cold load keyed by postId
  }, [postId, queryClient]);

  const tryScrollToFocus = useCallback(() => {
    const targetId = focusCommentId;
    if (!targetId || didScrollFocus.current) return;
    const localY = commentOffsets.current[targetId];
    if (localY == null) return;
    didScrollFocus.current = true;
    const y = Math.max(0, commentsOffsetY.current + localY - 16);
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ y, animated: true });
    });
  }, [focusCommentId]);

  const onCommentLayout = useCallback(
    (commentId: string, y: number) => {
      commentOffsets.current[commentId] = y;
      if (commentId === focusCommentId) tryScrollToFocus();
    },
    [focusCommentId, tryScrollToFocus],
  );

  function focusComposer() {
    composerRef.current?.focus();
  }

  function sharePost() {
    if (!post) return;
    const original = post.kind === 'repost' && post.repostOf ? post.repostOf : post;
    const text = (original.body || original.headline || original.summary || '').trim();
    const title = original.headline || text.slice(0, 80) || 'Post';
    openShare({
      id: original.id,
      title,
      message: postShareMessage(original),
      url: postShareLink(original.id),
    });
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10} style={styles.headerBtn}>
          <Ionicons name="arrow-back" size={22} color={AuthColors.lightText} />
        </Pressable>
        <View style={styles.headerCenter}>
          <Text style={styles.title}>Post</Text>
          {post ? (
            <Text style={styles.subtitle} numberOfLines={1}>
              {post.source}
            </Text>
          ) : null}
        </View>
        <Pressable
          onPress={sharePost}
          hitSlop={10}
          style={styles.headerBtn}
          disabled={!post}
          accessibilityLabel="Share post">
          <Ionicons name="arrow-redo-outline" size={22} color={AuthColors.lightText} />
        </Pressable>
      </View>

      {loading && !post ? (
        <View style={styles.center}>
          <ActivityIndicator color={AuthColors.primary} />
        </View>
      ) : post ? (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}>
          <PostThreadRoot
            postId={post.id}
            active
            sort={sort}
            focusCommentId={focusCommentId}
            highlightReplyId={highlightReplyId}
            onCommentLayout={onCommentLayout}>
            <ScrollView
              ref={scrollRef}
              style={styles.flex}
              contentContainerStyle={styles.scroll}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}>
              <HomePostCard post={post} detail onCommentPress={focusComposer} />

              <View
                style={styles.commentsCard}
                onLayout={(event) => {
                  commentsOffsetY.current = event.nativeEvent.layout.y;
                  tryScrollToFocus();
                }}>
                <Pressable style={styles.sortRow} onPress={() => setSortOpen((value) => !value)}>
                  <Text style={styles.sortLabel}>{sortLabel}</Text>
                  <Ionicons
                    name={sortOpen ? 'caret-up' : 'caret-down'}
                    size={12}
                    color="#65676B"
                  />
                </Pressable>

                {sortOpen ? (
                  <View style={styles.sortMenu}>
                    {SORTS.map((item) => {
                      const active = item.id === sort;
                      return (
                        <Pressable
                          key={item.id}
                          style={styles.sortItem}
                          onPress={() => {
                            setSort(item.id);
                            setSortOpen(false);
                          }}>
                          <Text style={[styles.sortItemText, active && styles.sortItemOn]}>
                            {item.label}
                          </Text>
                          {active ? (
                            <Ionicons name="checkmark" size={16} color={AuthColors.primary} />
                          ) : null}
                        </Pressable>
                      );
                    })}
                  </View>
                ) : null}

                <PostThreadList facebookStyle />
              </View>
            </ScrollView>

            <View style={styles.composerWrap}>
              <PostThreadComposer
                ref={composerRef}
                facebookStyle
                showMediaBar={false}
                paddingBottom={Math.max(insets.bottom, 8)}
              />
            </View>
            <PostThreadViewer />
          </PostThreadRoot>
        </KeyboardAvoidingView>
      ) : (
        <View style={styles.center}>
          <Ionicons name="document-text-outline" size={40} color={AuthColors.primary} />
          <Text style={styles.missing}>This post isn&apos;t available.</Text>
          <Pressable style={styles.homeBtn} onPress={() => router.replace('/(tabs)/home')}>
            <Text style={styles.homeBtnText}>Back to Home</Text>
          </Pressable>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#F0F2F5',
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 4,
    paddingBottom: 6,
    backgroundColor: AuthColors.white,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(0,0,0,0.08)',
  },
  headerBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  subtitle: {
    marginTop: 1,
    fontSize: 12,
    color: '#65676B',
  },
  scroll: {
    paddingBottom: 12,
  },
  commentsCard: {
    marginTop: 8,
    backgroundColor: AuthColors.white,
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 8,
    minHeight: 180,
  },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 8,
  },
  sortLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#65676B',
  },
  sortMenu: {
    marginBottom: 10,
    borderRadius: 12,
    backgroundColor: '#F0F2F5',
    overflow: 'hidden',
  },
  sortItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  sortItemText: {
    fontSize: 14,
    fontWeight: '600',
    color: AuthColors.lightText,
  },
  sortItemOn: {
    color: AuthColors.primary,
  },
  composerWrap: {
    backgroundColor: AuthColors.white,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(0,0,0,0.08)',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 10,
  },
  missing: {
    color: '#65676B',
    fontSize: 15,
    textAlign: 'center',
  },
  homeBtn: {
    marginTop: 8,
    height: 40,
    paddingHorizontal: 18,
    borderRadius: 8,
    backgroundColor: AuthColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  homeBtnText: {
    color: AuthColors.white,
    fontWeight: '700',
    fontSize: 15,
  },
});

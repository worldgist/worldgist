import { PostThreadPanel } from '@/components/feed/post-thread';
import { AuthColors } from '@/constants/auth';
import { useEngagement } from '@/context/engagement-context';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const SORTS = [
  { id: 'relevant', label: 'Most relevant' },
  { id: 'newest', label: 'Newest' },
  { id: 'all', label: 'All comments' },
] as const;

type SortId = (typeof SORTS)[number]['id'];

export function CommentsSheet() {
  const insets = useSafeAreaInsets();
  const { commentsTarget, closeComments } = useEngagement();
  const open = Boolean(commentsTarget);
  const [sort, setSort] = useState<SortId>('relevant');
  const [sortOpen, setSortOpen] = useState(false);
  const sortLabel = SORTS.find((item) => item.id === sort)?.label ?? 'Most relevant';

  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={closeComments}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={styles.overlay} onPress={closeComments} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 8) }]}>
          <View style={styles.grabber} />

          <View style={styles.head}>
            <View style={styles.headSide} />
            <Text style={styles.title}>Comments</Text>
            <Pressable onPress={closeComments} hitSlop={10} style={styles.close}>
              <View style={styles.closeCircle}>
                <Ionicons name="close" size={18} color={AuthColors.lightText} />
              </View>
            </Pressable>
          </View>

          <Pressable style={styles.sortRow} onPress={() => setSortOpen((value) => !value)}>
            <Text style={styles.sortLabel}>{sortLabel}</Text>
            <Ionicons
              name={sortOpen ? 'caret-up' : 'caret-down'}
              size={12}
              color={AuthColors.lightMuted}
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

          {commentsTarget ? (
            <PostThreadPanel
              postId={commentsTarget.id}
              active={open}
              facebookStyle
              onBeforeProfileNavigate={closeComments}
            />
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  sheet: {
    height: '88%',
    backgroundColor: AuthColors.white,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingTop: 6,
    overflow: 'hidden',
  },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D0D3D9',
    marginBottom: 4,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingBottom: 4,
  },
  headSide: {
    width: 40,
  },
  title: {
    flex: 1,
    fontSize: 17,
    fontWeight: '700',
    color: AuthColors.lightText,
    textAlign: 'center',
  },
  close: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: AuthColors.lightFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  sortLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: AuthColors.lightMuted,
  },
  sortMenu: {
    marginHorizontal: 12,
    marginBottom: 8,
    borderRadius: 12,
    backgroundColor: AuthColors.lightFill,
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
});

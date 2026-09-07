import { PostThreadPanel } from '@/components/feed/post-thread';
import { AuthColors } from '@/constants/auth';
import { useEngagement } from '@/context/engagement-context';
import { Ionicons } from '@expo/vector-icons';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

export function CommentsSheet() {
  const { commentsTarget, closeComments } = useEngagement();
  const open = Boolean(commentsTarget);

  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={closeComments}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={styles.overlay} onPress={closeComments} />
        <View style={styles.sheet}>
          <View style={styles.grabber} />
          <View style={styles.head}>
            <Text style={styles.title}>Comments</Text>
            <Pressable onPress={closeComments} hitSlop={10} style={styles.close}>
              <Ionicons name="close" size={22} color={AuthColors.lightText} />
            </Pressable>
          </View>
          {commentsTarget ? (
            <Text style={styles.subtitle} numberOfLines={2}>
              {commentsTarget.title}
            </Text>
          ) : null}
          {commentsTarget ? (
            <PostThreadPanel
              postId={commentsTarget.id}
              active={open}
              listMaxHeight={380}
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
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(12, 10, 20, 0.45)',
  },
  sheet: {
    maxHeight: '78%',
    backgroundColor: AuthColors.white,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingTop: 8,
  },
  grabber: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: AuthColors.lightBorder,
    marginBottom: 6,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  title: {
    flex: 1,
    fontSize: 18,
    fontWeight: '800',
    color: AuthColors.lightText,
    textAlign: 'center',
    marginLeft: 36,
  },
  close: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subtitle: {
    paddingHorizontal: 20,
    paddingBottom: 8,
    fontSize: 13,
    color: AuthColors.lightMuted,
    textAlign: 'center',
  },
});

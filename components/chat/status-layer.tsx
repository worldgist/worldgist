import { STATUS_FEATURES_ENABLED } from '@/constants/features';
import { CameraCapture } from '@/components/chat/camera-capture';
import { StatusComposer } from '@/components/chat/status-composer';
import { StatusCreateSheet } from '@/components/chat/status-create-sheet';
import { StatusMediaPreview } from '@/components/chat/status-media-preview';
import { StatusViewer } from '@/components/chat/status-viewer';
import { Avatar } from '@/components/chat/avatar';
import { AuthColors } from '@/constants/auth';
import { toSafeUserMessage } from '@/lib/errors';
import { chatThreadParams, openAccount } from '@/lib/open-account';
import { useStatus } from '@/context/status-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import {
  Alert,
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export function StatusLayer() {
  const {
    queue,
    closeStatus,
    markSeen,
    cameraOpen,
    composerOpen,
    createOpen,
    closeCamera,
    closeComposer,
    closeCreate,
    addStatus,
    openCamera,
    openComposer,
    openGallery,
    queueStatusMedia,
    closeMediaPreview,
    sendMediaPreview,
    mediaPreviewOpen,
    mediaPreviewDraft,
    mediaPreviewIndex,
    mediaPreviewTotal,
    mediaPreviewPosting,
    viewersOpen,
    closeViewers,
    openViewers,
    viewers,
    viewersLoading,
    mine,
    queueStartUpdateIndex,
    replyToStatusUpdate,
    toggleLike,
  } = useStatus();

  if (!STATUS_FEATURES_ENABLED) return null;

  return (
    <>
      <StatusViewer
        queue={queue}
        startUpdateIndex={queueStartUpdateIndex}
        onClose={closeStatus}
        onSeen={markSeen}
        onViewers={mine.updates.length ? openViewers : undefined}
        viewersPaused={viewersOpen}
        onLike={(statusId) => {
          void toggleLike(statusId);
        }}
        onReply={(payload) =>
          replyToStatusUpdate(payload.authorId, payload.statusId, payload.text)
            .then((conversationId) => {
              closeStatus();
              const chatId = conversationId || payload.authorId;
              if (chatId) {
                router.push(chatThreadParams(chatId, payload.authorId));
                return;
              }
              Alert.alert('Reply sent', `Your reply to ${payload.authorName} was sent.`);
            })
            .catch((error) => {
              Alert.alert('Story', toSafeUserMessage(error, 'Could not send that reply.'));
            })
        }
      />
      <StatusCreateSheet
        visible={createOpen}
        onClose={closeCreate}
        onSelect={(action) => {
          closeCreate();
          setTimeout(() => {
            if (action === 'photo') {
              void openGallery('images').catch((error) => {
                Alert.alert('Story', toSafeUserMessage(error, 'Could not post that photo.'));
              });
            } else if (action === 'video') {
              void openGallery('videos').catch((error) => {
                Alert.alert('Story', toSafeUserMessage(error, 'Could not post that video.'));
              });
            } else if (action === 'camera') openCamera();
            else openComposer();
          }, 280);
        }}
      />
      <CameraCapture
        visible={cameraOpen}
        confirmLabel="Continue"
        onClose={closeCamera}
        onCapture={(uri) => {
          closeCamera();
          queueStatusMedia([{ type: 'image', uri }]);
        }}
      />
      <StatusMediaPreview
        visible={mediaPreviewOpen}
        draft={mediaPreviewDraft}
        index={mediaPreviewIndex}
        total={mediaPreviewTotal}
        posting={mediaPreviewPosting}
        onClose={closeMediaPreview}
        onSend={(caption) => {
          void sendMediaPreview(caption).catch((error) => {
            Alert.alert('Story', toSafeUserMessage(error, 'Could not post that story.'));
          });
        }}
      />
      <StatusComposer
        visible={composerOpen}
        onClose={closeComposer}
        onPost={({ text, color }) => {
          void addStatus({ type: 'text', text, color }).catch((error) => {
            Alert.alert('Story', toSafeUserMessage(error, 'Could not post that story.'));
          });
        }}
      />
      <ViewersSheet
        visible={viewersOpen}
        viewers={viewers}
        loading={viewersLoading}
        onClose={closeViewers}
        onOpenUser={(id) => {
          closeViewers();
          closeStatus();
          openAccount(id);
        }}
      />
    </>
  );
}

function ViewersSheet({
  visible,
  viewers,
  loading,
  onClose,
  onOpenUser,
}: {
  visible: boolean;
  viewers: {
    id?: string;
    name: string;
    initials: string;
    color: string;
    time: string;
    avatarUri?: string;
    liked?: boolean;
  }[];
  loading: boolean;
  onClose: () => void;
  onOpenUser: (id: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const likedCount = viewers.filter((viewer) => viewer.liked).length;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={sheetStyles.root}>
        <Pressable style={sheetStyles.backdrop} onPress={onClose} accessibilityLabel="Close viewers" />
        <View style={[sheetStyles.sheet, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <View style={sheetStyles.handle} />
          <View style={sheetStyles.header}>
            <View>
              <Text style={sheetStyles.title}>
                {viewers.length} {viewers.length === 1 ? 'view' : 'views'}
              </Text>
              {likedCount > 0 ? (
                <Text style={sheetStyles.subtitle}>
                  {likedCount} {likedCount === 1 ? 'like' : 'likes'}
                </Text>
              ) : (
                <Text style={sheetStyles.subtitle}>People who viewed your story</Text>
              )}
            </View>
            <Pressable onPress={onClose} hitSlop={10} style={sheetStyles.close}>
              <Ionicons name="close" size={22} color="#65676B" />
            </Pressable>
          </View>

          {loading && viewers.length === 0 ? (
            <ActivityIndicator color={AuthColors.primary} style={sheetStyles.spinner} />
          ) : (
            <ScrollView
              style={sheetStyles.scroll}
              contentContainerStyle={sheetStyles.list}
              showsVerticalScrollIndicator={false}>
              {viewers.map((viewer) => (
                <Pressable
                  key={viewer.id ?? viewer.name}
                  style={({ pressed }) => [sheetStyles.row, pressed && sheetStyles.pressed]}
                  onPress={() => {
                    if (viewer.id) onOpenUser(viewer.id);
                  }}>
                  <Avatar initials={viewer.initials} color={viewer.color} size={48} uri={viewer.avatarUri} />
                  <View style={sheetStyles.body}>
                    <Text style={sheetStyles.name}>{viewer.name}</Text>
                    <Text style={sheetStyles.time}>{viewer.time}</Text>
                  </View>
                  {viewer.liked ? (
                    <View style={sheetStyles.likedPill}>
                      <Ionicons name="heart" size={14} color="#FF4D6D" />
                    </View>
                  ) : null}
                </Pressable>
              ))}
              {viewers.length === 0 ? (
                <View style={sheetStyles.emptyWrap}>
                  <View style={sheetStyles.emptyIcon}>
                    <Ionicons name="eye-outline" size={28} color="#65676B" />
                  </View>
                  <Text style={sheetStyles.emptyTitle}>No views yet</Text>
                  <Text style={sheetStyles.empty}>
                    When friends view your story, you&apos;ll see them here.
                  </Text>
                </View>
              ) : null}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

const sheetStyles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  sheet: {
    maxHeight: '72%',
    backgroundColor: AuthColors.white,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    overflow: 'hidden',
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CCD0D5',
    marginTop: 10,
    marginBottom: 4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E4E6EB',
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: AuthColors.lightText,
  },
  subtitle: {
    marginTop: 2,
    fontSize: 13,
    color: '#65676B',
  },
  close: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spinner: {
    marginVertical: 36,
  },
  scroll: {
    maxHeight: 420,
  },
  list: {
    paddingBottom: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  pressed: {
    backgroundColor: '#F0F2F5',
  },
  body: {
    flex: 1,
    minWidth: 0,
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  time: {
    marginTop: 2,
    color: '#65676B',
    fontSize: 13,
  },
  likedPill: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,77,109,0.12)',
  },
  emptyWrap: {
    alignItems: 'center',
    paddingHorizontal: 28,
    paddingVertical: 36,
    gap: 8,
  },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F0F2F5',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: AuthColors.lightText,
  },
  empty: {
    textAlign: 'center',
    color: '#65676B',
    fontSize: 14,
    lineHeight: 20,
  },
});

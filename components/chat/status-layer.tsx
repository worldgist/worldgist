import { STATUS_FEATURES_ENABLED } from '@/constants/features';
import { CameraCapture } from '@/components/chat/camera-capture';
import { StatusComposer } from '@/components/chat/status-composer';
import { StatusCreateSheet } from '@/components/chat/status-create-sheet';
import { StatusMediaPreview } from '@/components/chat/status-media-preview';
import { StatusViewer } from '@/components/chat/status-viewer';
import { Avatar } from '@/components/chat/avatar';
import { AuthColors } from '@/constants/auth';
import { toSafeUserMessage } from '@/lib/errors';
import { openAccount } from '@/lib/open-account';
import { useStatus } from '@/context/status-context';
import { Ionicons } from '@expo/vector-icons';
import { Alert, ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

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
            .then(() => {
              Alert.alert('Reply sent', `Your reply to ${payload.authorName} was sent.`);
            })
            .catch((error) => {
              Alert.alert('Status', toSafeUserMessage(error, 'Could not send that reply.'));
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
                Alert.alert('Status', toSafeUserMessage(error, 'Could not post that photo.'));
              });
            } else if (action === 'video') {
              void openGallery('videos').catch((error) => {
                Alert.alert('Status', toSafeUserMessage(error, 'Could not post that video.'));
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
            Alert.alert('Status', toSafeUserMessage(error, 'Could not post that status.'));
          });
        }}
      />
      <StatusComposer
        visible={composerOpen}
        onClose={closeComposer}
        onPost={({ text, color }) => {
          void addStatus({ type: 'text', text, color }).catch((error) => {
            Alert.alert('Status', toSafeUserMessage(error, 'Could not post that status.'));
          });
        }}
      />
      <ViewersModal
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

function ViewersModal({
  visible,
  viewers,
  loading,
  onClose,
  onOpenUser,
}: {
  visible: boolean;
  viewers: { id?: string; name: string; initials: string; color: string; time: string; avatarUri?: string; liked?: boolean }[];
  loading: boolean;
  onClose: () => void;
  onOpenUser: (id: string) => void;
}) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Pressable onPress={onClose} hitSlop={10} style={styles.close}>
            <Ionicons name="close" size={22} color={AuthColors.lightText} />
          </Pressable>
          <Text style={styles.title}>Viewed by {viewers.length}</Text>
          <View style={styles.close} />
        </View>
        {loading && viewers.length === 0 ? (
          <ActivityIndicator color={AuthColors.primary} style={styles.spinner} />
        ) : (
          <ScrollView contentContainerStyle={styles.list}>
            {viewers.map((viewer) => (
              <Pressable
                key={viewer.id ?? viewer.name}
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                onPress={() => {
                  if (viewer.id) onOpenUser(viewer.id);
                }}>
                <Avatar initials={viewer.initials} color={viewer.color} size={44} uri={viewer.avatarUri} />
                <View style={styles.body}>
                  <Text style={styles.name}>{viewer.name}</Text>
                  <Text style={styles.time}>{viewer.time}</Text>
                </View>
                {viewer.liked ? (
                  <Ionicons name="heart" size={18} color="#FF4D6D" style={styles.viewerLike} />
                ) : null}
                <Ionicons name="chevron-forward" size={18} color={AuthColors.lightMuted} />
              </Pressable>
            ))}
            {viewers.length === 0 ? (
              <Text style={styles.empty}>No views yet. People who watch this status will show up here.</Text>
            ) : null}
          </ScrollView>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: AuthColors.white,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingBottom: 8,
  },
  close: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    textAlign: 'center',
    fontSize: 17,
    fontWeight: '800',
    color: AuthColors.lightText,
  },
  spinner: {
    marginTop: 32,
  },
  list: {
    paddingBottom: 24,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  pressed: {
    backgroundColor: AuthColors.lightFill,
  },
  body: {
    flex: 1,
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  time: {
    marginTop: 2,
    color: AuthColors.lightMuted,
    fontSize: 13,
  },
  viewerLike: {
    marginRight: 4,
  },
  empty: {
    textAlign: 'center',
    color: AuthColors.lightMuted,
    marginTop: 24,
    paddingHorizontal: 24,
  },
});

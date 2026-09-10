import { AuthColors } from '@/constants/auth';
import { useProfile } from '@/context/profile-context';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type StatusCreateAction = 'photo' | 'video' | 'camera' | 'text';

type StatusCreateSheetProps = {
  visible: boolean;
  onClose: () => void;
  onSelect: (action: StatusCreateAction) => void;
};

/** Facebook-style full-screen Create story picker. */
export function StatusCreateSheet({ visible, onClose, onSelect }: StatusCreateSheetProps) {
  const insets = useSafeAreaInsets();
  const { profile } = useProfile();

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.root, { paddingTop: Math.max(insets.top, 12) }]}>
        <StatusBar style="dark" />
        <View style={styles.header}>
          <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={8} accessibilityLabel="Close">
            <Ionicons name="close" size={24} color={AuthColors.lightText} />
          </Pressable>
          <Text style={styles.title}>Create story</Text>
          <View style={styles.closeBtn} />
        </View>

        <View style={styles.privacy}>
          <View style={styles.privacyChip}>
            <Ionicons name="earth" size={14} color="#65676B" />
            <Text style={styles.privacyText}>Your story · Public</Text>
            <Ionicons name="caret-down" size={12} color="#65676B" />
          </View>
        </View>

        <View style={styles.cards}>
          <Pressable
            style={({ pressed }) => [styles.card, styles.textCard, pressed && styles.cardPressed]}
            onPress={() => onSelect('text')}
            accessibilityLabel="Create a text story">
            <View style={styles.aaBubble}>
              <Text style={styles.aa}>Aa</Text>
            </View>
            <Text style={styles.cardLabel}>Create a{'\n'}text story</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [styles.card, styles.photoCard, pressed && styles.cardPressed]}
            onPress={() => onSelect('camera')}
            accessibilityLabel="Create a photo story">
            {profile.avatarUri ? (
              <Image source={{ uri: profile.avatarUri }} style={styles.photoBg} contentFit="cover" />
            ) : (
              <View style={[styles.photoBg, { backgroundColor: profile.color || AuthColors.primary }]} />
            )}
            <View style={styles.photoShade} />
            <View style={styles.cameraBubble}>
              <Ionicons name="camera" size={22} color={AuthColors.white} />
            </View>
            <Text style={[styles.cardLabel, styles.cardLabelLight]}>Create a{'\n'}photo story</Text>
          </Pressable>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Add to your story</Text>

          <Pressable
            style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            onPress={() => onSelect('photo')}>
            <View style={[styles.rowIcon, { backgroundColor: '#E7F3FF' }]}>
              <Ionicons name="images" size={22} color="#1877F2" />
            </View>
            <View style={styles.rowCopy}>
              <Text style={styles.rowTitle}>Photo library</Text>
              <Text style={styles.rowSub}>Choose photos from your gallery</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#BCC0C4" />
          </Pressable>

          <Pressable
            style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            onPress={() => onSelect('video')}>
            <View style={[styles.rowIcon, { backgroundColor: '#E7F8ED' }]}>
              <Ionicons name="videocam" size={22} color="#45BD62" />
            </View>
            <View style={styles.rowCopy}>
              <Text style={styles.rowTitle}>Video library</Text>
              <Text style={styles.rowSub}>Share a clip to your story</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#BCC0C4" />
          </Pressable>

          <Pressable
            style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            onPress={() => onSelect('text')}>
            <View style={[styles.rowIcon, { backgroundColor: AuthColors.primarySoft }]}>
              <Ionicons name="text" size={22} color={AuthColors.primary} />
            </View>
            <View style={styles.rowCopy}>
              <Text style={styles.rowTitle}>Text story</Text>
              <Text style={styles.rowSub}>Type on a colorful background</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#BCC0C4" />
          </Pressable>
        </View>

        <View style={{ height: Math.max(insets.bottom, 16) }} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F0F2F5',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingBottom: 8,
    backgroundColor: AuthColors.white,
  },
  closeBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  privacy: {
    backgroundColor: AuthColors.white,
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomWidth: 8,
    borderBottomColor: '#F0F2F5',
  },
  privacyChip: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#E4E6EB',
  },
  privacyText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#65676B',
  },
  cards: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 8,
  },
  card: {
    flex: 1,
    height: 210,
    borderRadius: 12,
    overflow: 'hidden',
    padding: 14,
    justifyContent: 'space-between',
  },
  cardPressed: {
    opacity: 0.92,
  },
  textCard: {
    backgroundColor: AuthColors.white,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0,0,0,0.08)',
  },
  photoCard: {
    backgroundColor: '#1C1E21',
  },
  photoBg: {
    ...StyleSheet.absoluteFill,
  },
  photoShade: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.28)',
  },
  aaBubble: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: AuthColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aa: {
    color: AuthColors.white,
    fontSize: 18,
    fontWeight: '800',
  },
  cameraBubble: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardLabel: {
    fontSize: 17,
    fontWeight: '700',
    color: AuthColors.lightText,
    lineHeight: 22,
  },
  cardLabelLight: {
    color: AuthColors.white,
  },
  section: {
    flex: 1,
    marginTop: 8,
    backgroundColor: AuthColors.white,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingTop: 14,
    paddingHorizontal: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: AuthColors.lightText,
    paddingHorizontal: 10,
    marginBottom: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 10,
    paddingVertical: 12,
    borderRadius: 12,
  },
  rowPressed: {
    backgroundColor: '#F2F3F5',
  },
  rowIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowCopy: {
    flex: 1,
    minWidth: 0,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  rowSub: {
    marginTop: 2,
    fontSize: 13,
    color: '#65676B',
  },
});

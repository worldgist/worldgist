import { AuthColors } from '@/constants/auth';
import { fileExtension, formatDocumentMeta } from '@/lib/file-kind';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type DocumentCardProps = {
  fileName?: string;
  mimeType?: string;
  fileSize?: number;
  text?: string | null;
  onPress?: () => void;
};

export function DocumentCard({ fileName, mimeType, fileSize, text, onPress }: DocumentCardProps) {
  const ext = fileExtension(fileName, mimeType);
  const preview = text?.trim();

  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.header}>
        <View style={styles.icon}>
          <Ionicons name="document-text" size={20} color={AuthColors.primary} />
        </View>
        <View style={styles.copy}>
          <Text style={styles.name} numberOfLines={2}>
            {fileName || 'Document'}
          </Text>
          <Text style={styles.meta} numberOfLines={1}>
            {formatDocumentMeta(fileName, mimeType, fileSize)}
          </Text>
        </View>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{ext}</Text>
        </View>
      </View>
      {preview ? (
        <View style={styles.body}>
          <Text style={styles.bodyText} numberOfLines={10}>
            {preview}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    minWidth: 220,
    maxWidth: 280,
    borderRadius: 14,
    backgroundColor: AuthColors.white,
    borderWidth: 1,
    borderColor: AuthColors.lightBorder,
    overflow: 'hidden',
  },
  pressed: {
    opacity: 0.9,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: AuthColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    flex: 1,
    minWidth: 0,
  },
  name: {
    fontSize: 14,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  meta: {
    marginTop: 2,
    fontSize: 12,
    color: AuthColors.lightMuted,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: AuthColors.lightFill,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: AuthColors.primary,
    letterSpacing: 0.4,
  },
  body: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: AuthColors.lightBorder,
    backgroundColor: AuthColors.lightCard,
    paddingHorizontal: 12,
    paddingVertical: 10,
    maxHeight: 180,
    overflow: 'hidden',
  },
  bodyText: {
    fontSize: 13,
    lineHeight: 20,
    color: AuthColors.lightText,
  },
});

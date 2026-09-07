import { AuthColors } from '@/constants/auth';
import { mediaUrl } from '@/lib/media-url';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

type AvatarProps = {
  initials: string;
  color: string;
  size?: number;
  uri?: string;
  ring?: boolean;
  plus?: boolean;
  group?: boolean;
  online?: boolean;
  ringColor?: string;
  dashed?: boolean;
  verified?: boolean;
  borderWidth?: number;
  borderColor?: string;
  plusColor?: string;
};

export function Avatar({
  initials,
  color,
  size = 52,
  uri,
  ring = false,
  plus = false,
  group = false,
  online = false,
  ringColor = AuthColors.primary,
  dashed = false,
  verified = false,
  borderWidth = 0,
  borderColor = AuthColors.white,
  plusColor = AuthColors.googleBlue,
}: AvatarProps) {
  const inner = ring ? size - 8 : borderWidth > 0 ? size - borderWidth * 2 : size;
  const badge = Math.max(16, Math.round(size * 0.22));

  return (
    <View
      style={[
        styles.wrap,
        ring && styles.ring,
        ring && { borderColor: ringColor, borderStyle: dashed ? 'dashed' : 'solid' },
        { width: size, height: size, borderRadius: size / 2 },
        borderWidth > 0 && { borderWidth, borderColor, backgroundColor: borderColor },
      ]}>
      <View
        style={[
          styles.face,
          {
            width: inner,
            height: inner,
            borderRadius: inner / 2,
            backgroundColor: color,
            overflow: 'hidden',
          },
        ]}>
        {uri ? (
          <Image
            source={{ uri: mediaUrl(uri, 'avatar') ?? uri }}
            style={{ width: inner, height: inner }}
            contentFit="cover"
            cachePolicy="memory-disk"
            recyclingKey={uri}
            priority="low"
          />
        ) : (
          <Text style={[styles.initials, { fontSize: inner * 0.34 }]}>{initials}</Text>
        )}
      </View>
      {plus ? (
        <View style={[styles.plus, { backgroundColor: plusColor }]}>
          <Ionicons name="add" size={12} color={AuthColors.white} />
        </View>
      ) : null}
      {group ? (
        <View style={styles.group}>
          <Ionicons name="people" size={10} color={AuthColors.white} />
        </View>
      ) : null}
      {verified ? (
        <View
          style={[
            styles.verified,
            {
              width: badge,
              height: badge,
              borderRadius: badge / 2,
              borderWidth: size > 80 ? 3 : 2,
            },
          ]}>
          <Ionicons name="checkmark" size={Math.max(8, badge * 0.55)} color={AuthColors.white} />
        </View>
      ) : online ? (
        <View
          style={[
            styles.online,
            {
              width: Math.max(12, size * 0.16),
              height: Math.max(12, size * 0.16),
              borderRadius: Math.max(6, size * 0.08),
              borderWidth: size > 80 ? 3 : 2,
            },
          ]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    borderWidth: 2.4,
    borderColor: AuthColors.primary,
  },
  face: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    color: AuthColors.white,
    fontWeight: '800',
  },
  plus: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: AuthColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  group: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#5B21B6',
    borderWidth: 2,
    borderColor: AuthColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  online: {
    position: 'absolute',
    right: 4,
    bottom: 4,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: AuthColors.success,
    borderWidth: 3,
    borderColor: AuthColors.white,
  },
  verified: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    backgroundColor: AuthColors.googleBlue,
    borderColor: AuthColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

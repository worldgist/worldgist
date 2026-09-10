import { AuthColors } from '@/constants/auth';
import { useAuth } from '@/context/auth-context';
import { openPushPayload } from '@/hooks/use-push-notifications';
import {
  dismissInAppBanner,
  subscribeInAppBanner,
  type InAppBanner,
} from '@/lib/in-app-banner';
import type { PushPayload } from '@/lib/push';
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Messenger-style top banner when native notifications aren't available (Android Expo Go). */
export function InAppBannerHost() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [banner, setBanner] = useState<InAppBanner | null>(null);

  useEffect(() => subscribeInAppBanner(setBanner), []);

  if (!banner) return null;

  return (
    <View pointerEvents="box-none" style={styles.overlay}>
      <Pressable
        style={[styles.card, { marginTop: Math.max(insets.top, 8) + 4 }]}
        onPress={() => {
          const payload = banner.data as PushPayload | undefined;
          dismissInAppBanner();
          if (payload) openPushPayload(payload, user?.id);
        }}>
        <View style={styles.accent} />
        <View style={styles.copy}>
          <Text style={styles.title} numberOfLines={1}>
            {banner.title}
          </Text>
          <Text style={styles.body} numberOfLines={2}>
            {banner.body}
          </Text>
        </View>
        <Pressable
          hitSlop={10}
          onPress={(e) => {
            e.stopPropagation?.();
            dismissInAppBanner();
          }}
          style={styles.close}
          accessibilityLabel="Dismiss">
          <Ionicons name="close" size={18} color="#65676B" />
        </Pressable>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 1000,
    elevation: 1000,
  },
  card: {
    marginHorizontal: 12,
    backgroundColor: AuthColors.white,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingRight: 10,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#E4E6EB',
  },
  accent: {
    width: 4,
    alignSelf: 'stretch',
    backgroundColor: AuthColors.primary,
    marginRight: 12,
  },
  copy: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontSize: 15,
    fontWeight: '800',
    color: AuthColors.lightText,
  },
  body: {
    marginTop: 2,
    fontSize: 13,
    lineHeight: 18,
    color: '#65676B',
  },
  close: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

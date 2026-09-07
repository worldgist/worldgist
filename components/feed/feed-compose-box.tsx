import { Avatar } from '@/components/chat/avatar';
import { XColors, XSpacing, XTypography } from '@/constants/x-ui';
import { useProfile } from '@/context/profile-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

const COMPOSE_ACTIONS = [
  { icon: 'image-outline' as const, label: 'Photo', focus: 'image' },
  { icon: 'gift-outline' as const, label: 'GIF', focus: 'image' },
  { icon: 'stats-chart-outline' as const, label: 'Poll', focus: 'poll' },
  { icon: 'happy-outline' as const, label: 'Emoji', focus: 'text' },
  { icon: 'calendar-outline' as const, label: 'Schedule', focus: 'text' },
];

export function FeedComposeBox() {
  const { profile } = useProfile();

  return (
    <View style={styles.wrap}>
      <Pressable
        style={styles.mainRow}
        onPress={() => router.push('/create-post')}
        accessibilityLabel="Create post">
        <Avatar
          initials={profile.initials}
          color={profile.color}
          size={XSpacing.avatarSize}
          uri={profile.avatarUri}
          verified={profile.verified}
        />
        <Text style={styles.placeholder}>What&apos;s happening?</Text>
      </Pressable>
      <View style={styles.actions}>
        {COMPOSE_ACTIONS.map((action) => (
          <Pressable
            key={action.label}
            hitSlop={8}
            style={styles.actionBtn}
            accessibilityLabel={action.label}
            onPress={() =>
              router.push({ pathname: '/create-post', params: { focus: action.focus } })
            }>
            <Ionicons name={action.icon} size={20} color={XColors.reply} />
          </Pressable>
        ))}
        <Pressable
          style={styles.postBtn}
          onPress={() => router.push('/create-post')}
          accessibilityLabel="Post">
          <Text style={styles.postBtnText}>Post</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: XColors.background,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: XColors.border,
    paddingBottom: 12,
  },
  mainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: XSpacing.screenPadding,
    paddingTop: 12,
    paddingBottom: 10,
  },
  placeholder: {
    flex: 1,
    ...XTypography.meta,
    fontSize: 20,
    lineHeight: 24,
    color: XColors.textSecondary,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: XSpacing.screenPadding,
    paddingLeft: 68,
    gap: 2,
  },
  actionBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  postBtn: {
    marginLeft: 'auto',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: XColors.text,
    opacity: 0.45,
  },
  postBtnText: {
    color: XColors.background,
    fontSize: 15,
    fontWeight: '700',
  },
});

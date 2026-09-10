import { Avatar } from '@/components/chat/avatar';
import { AuthColors } from '@/constants/auth';
import { useProfile } from '@/context/profile-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

const ACTIONS = [
  {
    key: 'live',
    label: 'Live video',
    icon: 'videocam' as const,
    color: '#F3425F',
    focus: 'text',
  },
  {
    key: 'photo',
    label: 'Photo/video',
    icon: 'images' as const,
    color: '#45BD62',
    focus: 'media',
  },
  {
    key: 'feeling',
    label: 'Feeling/activity',
    icon: 'happy' as const,
    color: '#F7B928',
    focus: 'text',
  },
] as const;

export function HomeCompose() {
  const { profile } = useProfile();
  const firstName = profile.name.split(' ').filter(Boolean)[0] || 'there';

  return (
    <View style={styles.wrap}>
      <View style={styles.card}>
        <View style={styles.composerRow}>
          <Pressable onPress={() => router.navigate('/(tabs)/profile')} hitSlop={4}>
            <Avatar
              initials={profile.initials}
              color={profile.color}
              size={40}
              uri={profile.avatarUri}
            />
          </Pressable>
          <Pressable
            style={styles.field}
            onPress={() => router.push('/create-post')}
            accessibilityLabel={`What's on your mind, ${firstName}?`}>
            <Text style={styles.placeholder}>What&apos;s on your mind, {firstName}?</Text>
          </Pressable>
        </View>

        <View style={styles.divider} />

        <View style={styles.actions}>
          {ACTIONS.map((action, index) => (
            <View key={action.key} style={styles.actionSlot}>
              {index > 0 ? <View style={styles.actionDivider} /> : null}
              <Pressable
                style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
                onPress={() =>
                  router.push({ pathname: '/create-post', params: { focus: action.focus } })
                }>
                <Ionicons name={action.icon} size={20} color={action.color} />
                <Text style={styles.actionLabel} numberOfLines={1}>
                  {action.label}
                </Text>
              </Pressable>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: '#F0F2F5',
    paddingBottom: 8,
  },
  card: {
    backgroundColor: AuthColors.white,
    paddingTop: 12,
    paddingBottom: 4,
  },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
  },
  field: {
    flex: 1,
    minHeight: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#CCD0D5',
    backgroundColor: AuthColors.white,
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  placeholder: {
    fontSize: 16,
    color: '#65676B',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#CED0D4',
    marginTop: 12,
    marginHorizontal: 0,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
  },
  actionSlot: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionDivider: {
    width: StyleSheet.hairlineWidth,
    height: 28,
    backgroundColor: '#CED0D4',
  },
  action: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 4,
  },
  actionPressed: {
    backgroundColor: '#F2F3F5',
  },
  actionLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#65676B',
    maxWidth: 88,
  },
});

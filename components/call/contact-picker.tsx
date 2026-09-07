import { Avatar } from '@/components/chat/avatar';
import { AuthColors } from '@/constants/auth';
import { CHATS } from '@/constants/chats';
import { useChatModeration } from '@/context/chat-moderation-context';
import { startCall } from '@/lib/start-call';
import { Ionicons } from '@expo/vector-icons';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type ContactPickerProps = {
  visible: boolean;
  video: boolean;
  incoming?: boolean;
  onClose: () => void;
};

export function CallContactPicker({ visible, video, incoming, onClose }: ContactPickerProps) {
  const { isDeleted, isUserBlocked } = useChatModeration();
  const people = CHATS.filter((chat) => !chat.isGroup && !isDeleted(chat.id) && !isUserBlocked(chat.id));
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Pressable onPress={onClose} hitSlop={10} style={styles.close}>
            <Ionicons name="close" size={22} color={AuthColors.lightText} />
          </Pressable>
          <Text style={styles.title}>
            {incoming ? 'Incoming from' : video ? 'Video call' : 'Audio call'}
          </Text>
          <View style={styles.close} />
        </View>
        <Text style={styles.sub}>
          {incoming ? 'Pick who is calling you' : 'Choose someone to call'}
        </Text>
        <ScrollView contentContainerStyle={styles.list}>
          {people.map((chat) => (
            <Pressable
              key={chat.id}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
              onPress={() => {
                onClose();
                void startCall({
                  name: chat.name,
                  initials: chat.initials,
                  color: chat.color,
                  video,
                  incoming,
                  chatId: chat.id,
                  avatar: chat.avatarUri,
                });
              }}>
              <Avatar
                initials={chat.initials}
                color={chat.color}
                size={48}
                online
              />
              <View style={styles.body}>
                <Text style={styles.name}>{chat.name}</Text>
                <Text style={styles.meta}>{chat.lastSeen ?? 'Worldgist'}</Text>
              </View>
              <Ionicons
                name={video ? 'videocam' : 'call'}
                size={20}
                color={AuthColors.primary}
              />
            </Pressable>
          ))}
        </ScrollView>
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
    paddingBottom: 4,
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
  sub: {
    paddingHorizontal: 20,
    marginBottom: 8,
    color: AuthColors.lightMuted,
    fontSize: 13,
  },
  list: {
    paddingBottom: 24,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  pressed: {
    backgroundColor: AuthColors.lightCard,
  },
  body: {
    flex: 1,
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  meta: {
    marginTop: 2,
    fontSize: 13,
    color: AuthColors.lightMuted,
  },
});

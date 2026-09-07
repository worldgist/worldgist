import { ChatUi } from '@/constants/chat-ui';
import type { MessageStatus } from '@/constants/chats';
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
type MessageStatusTicksProps = {
  status: MessageStatus;
};

/** WhatsApp-style ticks: clock → single gray → double gray → double blue. */
export function MessageStatusTicks({ status }: MessageStatusTicksProps) {
  if (status === 'sending') {
    return (
      <View style={styles.wrap}>
        <Ionicons name="time-outline" size={12} color={ChatUi.tickSent} />
      </View>
    );
  }
  if (status === 'sent') {
    return (
      <View style={styles.wrap}>
        <Ionicons name="checkmark" size={14} color={ChatUi.tickSent} />
      </View>
    );
  }
  const read = status === 'read';
  return (
    <View style={styles.wrap}>
      <Ionicons name="checkmark-done" size={14} color={read ? ChatUi.tickRead : ChatUi.tickSent} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    minWidth: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

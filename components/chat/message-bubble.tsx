import { DocumentCard } from '@/components/chat/document-card';
import { MessageStatusTicks } from '@/components/chat/message-status-ticks';
import { VoicePlayer } from '@/components/chat/voice-player';
import { InlineVideo } from '@/components/media/inline-video';
import { AuthColors } from '@/constants/auth';
import { ChatUi } from '@/constants/chat-ui';
import { messagePreview, type ChatMessage } from '@/constants/chats';
import { messageStatus } from '@/lib/message-status';
import { copyTextWithFeedback } from '@/lib/copy-text';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { useRef } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Swipeable } from 'react-native-gesture-handler';

export type MessageBubbleProps = {
  message: ChatMessage;
  contactName: string;
  groupedWithPrev?: boolean;
  groupedWithNext?: boolean;
  onReply: (message: ChatMessage) => void;
  onDelete?: (message: ChatMessage, forEveryone: boolean) => void;
  onOpenMedia?: (message: ChatMessage) => void;
  onCallPress?: (message: ChatMessage) => void;
};

function CallEvent({
  message,
  onPress,
}: {
  message: ChatMessage;
  onPress?: (message: ChatMessage) => void;
}) {
  const mine = message.fromMe;
  const missed = message.call?.direction === 'missed';
  const video = Boolean(message.call?.video);
  const title = messagePreview(message);
  const detail = missed
    ? 'Tap to call back'
    : message.call?.durationLabel && message.call.durationLabel !== 'No answer'
      ? message.call.durationLabel
      : message.call?.durationLabel === 'No answer'
        ? 'No answer · Tap to call back'
        : 'Tap to call back';

  return (
    <View style={[styles.row, mine ? styles.rowMine : styles.rowTheirs]}>
      <Pressable
        onPress={() => onPress?.(message)}
        style={[styles.callCard, mine ? styles.wrapMine : styles.wrapTheirs, missed && styles.callMissed]}>
        <View style={[styles.callIcon, missed && styles.callIconMissed]}>
          <Ionicons
            name={video ? 'videocam' : 'call'}
            size={18}
            color={missed ? '#EF4444' : AuthColors.primary}
          />
        </View>
        <View style={styles.callCopy}>
          <Text
            style={[
              styles.callTitle,
              mine && styles.callTitleMine,
              missed && styles.callTitleMissed,
            ]}>
            {title}
          </Text>
          <Text
            style={[
              styles.callDetail,
              mine && styles.callDetailMine,
              missed && styles.callTitleMissed,
            ]}>
            {detail}
          </Text>
        </View>
        <View style={styles.metaInline}>
          <Text style={[styles.time, mine && styles.timeMine]}>{message.time}</Text>
          {mine ? <MessageStatusTicks status={messageStatus(message)} /> : null}
        </View>
      </Pressable>
    </View>
  );
}

function showMessageActions(
  message: ChatMessage,
  contactName: string,
  onReply: (message: ChatMessage) => void,
  onDelete?: (message: ChatMessage, forEveryone: boolean) => void,
) {
  const copyText = messagePreview(message);
  const buttons: { text: string; style?: 'cancel' | 'destructive'; onPress?: () => void }[] = [
    { text: 'Reply', onPress: () => onReply(message) },
  ];
  if (copyText.trim()) {
    buttons.push({
      text: 'Copy',
      onPress: () => {
        void copyTextWithFeedback(copyText);
      },
    });
  }
  if (onDelete) {
    buttons.push({
      text: 'Delete for me',
      style: 'destructive',
      onPress: () => onDelete(message, false),
    });
    if (message.fromMe) {
      buttons.push({
        text: 'Delete for everyone',
        style: 'destructive',
        onPress: () => onDelete(message, true),
      });
    }
  }
  buttons.push({ text: 'Cancel', style: 'cancel' });
  Alert.alert(message.fromMe ? 'Your message' : contactName, undefined, buttons);
}

export function MessageBubble({
  message,
  contactName,
  groupedWithPrev = false,
  groupedWithNext = false,
  onReply,
  onDelete,
  onOpenMedia,
  onCallPress,
}: MessageBubbleProps) {
  const mine = message.fromMe;
  const swipeRef = useRef<Swipeable>(null);
  const quoteName = message.replyTo?.fromMe ? 'You' : contactName;
  const media = message.type === 'image' || message.type === 'video';
  const status = messageStatus(message);

  if (message.type === 'call') {
    return <CallEvent message={message} onPress={onCallPress} />;
  }

  const bubbleCorners = mine
    ? {
        borderTopRightRadius: groupedWithPrev ? 6 : 18,
        borderBottomRightRadius: groupedWithNext ? 6 : 4,
      }
    : {
        borderTopLeftRadius: groupedWithPrev ? 6 : 18,
        borderBottomLeftRadius: groupedWithNext ? 6 : 4,
      };

  return (
    <Swipeable
      ref={swipeRef}
      friction={2}
      leftThreshold={36}
      overshootLeft={false}
      renderLeftActions={() => (
        <View style={styles.swipeAction}>
          <View style={styles.swipeIcon}>
            <Ionicons name="arrow-undo" size={16} color={AuthColors.white} />
          </View>
        </View>
      )}
      onSwipeableWillOpen={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onReply(message);
      }}
      onSwipeableOpen={() => swipeRef.current?.close()}>
      <View style={[styles.row, mine ? styles.rowMine : styles.rowTheirs, groupedWithPrev && styles.rowGrouped]}>
        <Pressable
          onLongPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            showMessageActions(message, contactName, onReply, onDelete);
          }}
          delayLongPress={220}
          style={[
            styles.wrap,
            mine ? styles.wrapMine : styles.wrapTheirs,
            media && styles.wrapMedia,
            message.type === 'file' && styles.wrapFile,
            bubbleCorners,
          ]}>
          {message.statusReply ? (
            <View style={[styles.statusQuote, mine ? styles.quoteMine : styles.quoteTheirs]}>
              <View
                style={[
                  styles.statusQuoteBar,
                  { backgroundColor: message.statusReply.color || AuthColors.primary },
                ]}
              />
              <View style={styles.statusQuoteBody}>
                <Text style={[styles.quoteName, mine ? styles.quoteNameMine : styles.quoteNameTheirs]}>
                  {message.statusReply.authorName ?? 'Status'}
                </Text>
                <Text style={[styles.quoteText, mine && styles.quoteTextMine]} numberOfLines={2}>
                  {message.statusReply.type === 'text'
                    ? message.statusReply.text || 'Status'
                    : message.statusReply.type === 'video'
                      ? 'Video status'
                      : 'Photo status'}
                </Text>
              </View>
              {message.statusReply.uri && message.statusReply.type !== 'text' ? (
                <Image source={{ uri: message.statusReply.uri }} style={styles.statusThumb} contentFit="cover" />
              ) : null}
            </View>
          ) : null}
          {message.replyTo ? (
            <View style={[styles.quote, mine ? styles.quoteMine : styles.quoteTheirs]}>
              <Text style={[styles.quoteName, mine ? styles.quoteNameMine : styles.quoteNameTheirs]}>
                {quoteName}
              </Text>
              <Text style={[styles.quoteText, mine && styles.quoteTextMine]} numberOfLines={2}>
                {message.replyTo.text}
              </Text>
            </View>
          ) : null}

          {message.type === 'image' && message.uri ? (
            <Pressable onPress={() => onOpenMedia?.(message)}>
              <Image source={{ uri: message.uri }} style={styles.photo} contentFit="cover" />
              {message.text ? (
                <Text style={[styles.caption, mine && styles.captionMine]}>{message.text}</Text>
              ) : null}
            </Pressable>
          ) : null}

          {message.type === 'video' && message.uri ? (
            <View>
              <InlineVideo
                uri={message.uri}
                style={styles.photo}
                onExpand={() => onOpenMedia?.(message)}
              />
              {message.text ? (
                <Text style={[styles.caption, mine && styles.captionMine]}>{message.text}</Text>
              ) : null}
            </View>
          ) : null}

          {message.type === 'voice' && message.uri ? (
            <VoicePlayer key={message.uri} uri={message.uri} duration={message.duration} />
          ) : null}

          {message.type === 'file' ? (
            <DocumentCard
              fileName={message.fileName}
              mimeType={message.mimeType}
              fileSize={message.fileSize}
              text={message.fileText}
              onPress={() => onOpenMedia?.(message)}
            />
          ) : null}

          {!message.type || message.type === 'text' ? (
            <Text style={[styles.text, mine && styles.textMine]}>{message.text}</Text>
          ) : null}

          <View style={styles.metaInline}>
            <Text style={[styles.time, mine && styles.timeMine]}>{message.time}</Text>
            {mine ? <MessageStatusTicks status={status} /> : null}
          </View>
        </Pressable>
      </View>
    </Swipeable>
  );
}

const styles = StyleSheet.create({
  swipeAction: {
    justifyContent: 'center',
    paddingLeft: 8,
    marginRight: 8,
  },
  swipeIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: ChatUi.send,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    width: '100%',
    marginTop: 2,
  },
  rowGrouped: {
    marginTop: 1,
  },
  rowMine: {
    alignItems: 'flex-end',
  },
  rowTheirs: {
    alignItems: 'flex-start',
  },
  wrap: {
    maxWidth: '78%',
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 6,
  },
  wrapMine: {
    backgroundColor: ChatUi.outgoing,
  },
  wrapTheirs: {
    backgroundColor: ChatUi.incoming,
  },
  wrapMedia: {
    paddingHorizontal: 4,
    paddingTop: 4,
    overflow: 'hidden',
  },
  wrapFile: {
    paddingHorizontal: 6,
    paddingTop: 6,
    minWidth: 236,
  },
  quote: {
    borderLeftWidth: 3,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
    marginBottom: 6,
    marginHorizontal: 2,
    marginTop: 2,
  },
  quoteMine: {
    borderLeftColor: 'rgba(255,255,255,0.85)',
    backgroundColor: 'rgba(0, 0, 0, 0.12)',
  },
  quoteTheirs: {
    borderLeftColor: ChatUi.quote,
    backgroundColor: 'rgba(0, 0, 0, 0.06)',
  },
  quoteName: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 2,
  },
  quoteNameMine: {
    color: AuthColors.white,
  },
  quoteNameTheirs: {
    color: AuthColors.primary,
  },
  quoteText: {
    fontSize: 12,
    color: ChatUi.muted,
  },
  quoteTextMine: {
    color: 'rgba(255,255,255,0.85)',
  },
  statusQuote: {
    flexDirection: 'row',
    alignItems: 'stretch',
    borderRadius: 8,
    overflow: 'hidden',
    marginBottom: 6,
    backgroundColor: 'rgba(0,0,0,0.04)',
  },
  statusQuoteBar: {
    width: 4,
  },
  statusQuoteBody: {
    flex: 1,
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  statusThumb: {
    width: 44,
    height: 44,
  },
  photo: {
    width: 220,
    height: 180,
    borderRadius: 12,
    backgroundColor: '#E6E0F5',
  },
  caption: {
    paddingHorizontal: 8,
    paddingTop: 8,
    fontSize: 15,
    color: ChatUi.incomingText,
  },
  captionMine: {
    color: ChatUi.outgoingText,
  },
  text: {
    fontSize: 15,
    lineHeight: 20,
    color: ChatUi.incomingText,
    paddingHorizontal: 2,
  },
  textMine: {
    color: ChatUi.outgoingText,
  },
  metaInline: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
    marginTop: 2,
    alignSelf: 'flex-end',
    paddingHorizontal: 2,
  },
  time: {
    fontSize: 11,
    color: ChatUi.muted,
  },
  timeMine: {
    color: 'rgba(255,255,255,0.75)',
  },
  callCard: {
    maxWidth: '86%',
    minWidth: 220,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 8,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
  },
  callMissed: {
    borderColor: '#FECACA',
    backgroundColor: '#FEF2F2',
  },
  callIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  callIconMissed: {
    backgroundColor: '#FEE2E2',
  },
  callCopy: {
    flex: 1,
    minWidth: 120,
  },
  callTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: ChatUi.incomingText,
  },
  callTitleMine: {
    color: ChatUi.outgoingText,
  },
  callTitleMissed: {
    color: '#EF4444',
  },
  callDetail: {
    marginTop: 2,
    fontSize: 12,
    color: ChatUi.muted,
  },
  callDetailMine: {
    color: 'rgba(255,255,255,0.8)',
  },
});

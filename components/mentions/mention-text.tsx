import { XColors } from '@/constants/x-ui';
import { openMention, parseMentionSegments } from '@/lib/mentions';
import { useMemo } from 'react';
import { Text, type TextStyle } from 'react-native';

type MentionTextProps = {
  text: string;
  mentions?: { id: string; handle: string }[];
  style?: TextStyle;
  numberOfLines?: number;
};

export function MentionText({ text, mentions, style, numberOfLines }: MentionTextProps) {
  const segments = useMemo(() => parseMentionSegments(text), [text]);

  if (!text) return null;

  return (
    <Text style={style} numberOfLines={numberOfLines}>
      {segments.map((segment, index) => {
        if (segment.type === 'mention') {
          return (
            <Text
              key={`${segment.value}-${index}`}
              style={[style, styles.mention]}
              onPress={() => openMention(segment.value, mentions)}
              suppressHighlighting>
              @{segment.value}
            </Text>
          );
        }
        return segment.value;
      })}
    </Text>
  );
}

const styles = {
  mention: {
    color: XColors.reply,
    fontWeight: '600' as const,
  },
};

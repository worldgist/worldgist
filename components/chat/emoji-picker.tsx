import { AuthColors } from '@/constants/auth';
import { ChatUi } from '@/constants/chat-ui';
import { EMOJI_CATEGORIES } from '@/constants/emojis';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

type EmojiPickerProps = {
  onSelect: (emoji: string) => void;
};

export function EmojiPicker({ onSelect }: EmojiPickerProps) {
  const [active, setActive] = useState(0);
  const category = EMOJI_CATEGORIES[active];

  return (
    <View style={styles.wrap}>
      <ScrollView
        contentContainerStyle={styles.grid}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        {category.emojis.map((emoji, index) => (
          <Pressable
            key={`${category.id}-${index}`}
            style={styles.cell}
            onPress={() => onSelect(emoji)}>
            <Text style={styles.emoji}>{emoji}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <View style={styles.tabs}>
        {EMOJI_CATEGORIES.map((item, index) => {
          const on = index === active;
          return (
            <Pressable key={item.id} style={styles.tab} onPress={() => setActive(index)}>
              <Ionicons
                name={item.icon}
                size={18}
                color={on ? ChatUi.composerSend : AuthColors.lightMuted}
              />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    height: 268,
    backgroundColor: AuthColors.white,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: AuthColors.lightBorder,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 8,
    paddingTop: 10,
    paddingBottom: 8,
  },
  cell: {
    width: '12.5%',
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: {
    fontSize: 24,
  },
  tabs: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: AuthColors.lightBorder,
    paddingHorizontal: 6,
    paddingVertical: 6,
  },
  tab: {
    flex: 1,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

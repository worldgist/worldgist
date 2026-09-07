import { XColors } from '@/constants/x-ui';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

type XComposePollProps = {
  options: string[];
  onChangeOption: (index: number, value: string) => void;
  onAddOption: () => void;
  onRemove: () => void;
};

export function XComposePoll({ options, onChangeOption, onAddOption, onRemove }: XComposePollProps) {
  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <Text style={styles.title}>Poll</Text>
        <Pressable onPress={onRemove} hitSlop={8}>
          <Ionicons name="close" size={20} color={XColors.textSecondary} />
        </Pressable>
      </View>
      {options.map((option, index) => (
        <TextInput
          key={index}
          value={option}
          onChangeText={(value) => onChangeOption(index, value)}
          placeholder={`Choice ${index + 1}`}
          placeholderTextColor={XColors.textSecondary}
          style={styles.field}
        />
      ))}
      {options.length < 4 ? (
        <Pressable onPress={onAddOption} style={styles.add}>
          <Ionicons name="add" size={18} color={XColors.reply} />
          <Text style={styles.addText}>Add a choice</Text>
        </Pressable>
      ) : null}
      <Text style={styles.hint}>Polls expire in 24 hours.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: 12,
    gap: 10,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: XColors.text,
  },
  field: {
    height: 44,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: XColors.borderStrong,
    paddingHorizontal: 14,
    fontSize: 15,
    color: XColors.text,
  },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  addText: {
    fontSize: 15,
    fontWeight: '600',
    color: XColors.reply,
  },
  hint: {
    fontSize: 13,
    color: XColors.textSecondary,
  },
});

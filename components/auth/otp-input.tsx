import { AuthColors, EMAIL_OTP_LENGTH } from '@/constants/auth';
import { useRef } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

type OtpInputProps = {
  value: string;
  onChange: (code: string) => void;
  length?: number;
};

export function OtpInput({ value, onChange, length = EMAIL_OTP_LENGTH }: OtpInputProps) {
  const inputRef = useRef<TextInput>(null);
  const digits = value.padEnd(length, ' ').slice(0, length).split('');

  return (
    <View>
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={(text) => onChange(text.replace(/\D/g, '').slice(0, length))}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={length}
        caretHidden
        style={styles.hidden}
      />
      <Pressable style={styles.row} onPress={() => inputRef.current?.focus()}>
        {digits.map((digit, index) => {
          const filled = digit.trim().length > 0;
          const active = index === value.length;
          return (
            <View
              key={index}
              style={[
                styles.box,
                filled && styles.boxFilled,
                active && styles.boxActive,
              ]}>
              <Text style={styles.digit}>{filled ? digit : ''}</Text>
            </View>
          );
        })}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  hidden: {
    position: 'absolute',
    opacity: 0,
    height: 0,
    width: 0,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  box: {
    flex: 1,
    aspectRatio: 0.9,
    maxHeight: 56,
    borderRadius: 12,
    borderWidth: 1.4,
    borderColor: AuthColors.lightBorder,
    backgroundColor: AuthColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxFilled: {
    borderColor: AuthColors.primary,
    backgroundColor: AuthColors.primarySoft,
  },
  boxActive: {
    borderColor: AuthColors.primary,
  },
  digit: {
    fontSize: 22,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
});

import { AuthColors } from '@/constants/auth';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  type TextInputProps,
  View,
} from 'react-native';

type AuthInputProps = TextInputProps & {
  icon: keyof typeof Ionicons.glyphMap;
  theme?: 'dark' | 'light';
  isPassword?: boolean;
  status?: 'idle' | 'ok' | 'error';
};

export function AuthInput({
  icon,
  theme = 'light',
  isPassword = false,
  status = 'idle',
  style,
  ...rest
}: AuthInputProps) {
  const [hidden, setHidden] = useState(isPassword);
  const isDark = theme === 'dark';

  return (
    <View
      style={[
        styles.wrap,
        isDark ? styles.wrapDark : styles.wrapLight,
        status === 'error' && styles.wrapError,
        status === 'ok' && styles.wrapOk,
      ]}>
      <Ionicons
        name={icon}
        size={20}
        color={status === 'error' ? '#E11D48' : isDark ? AuthColors.darkMuted : AuthColors.lightMuted}
        style={styles.leftIcon}
      />
      <TextInput
        {...rest}
        secureTextEntry={hidden}
        placeholderTextColor={isDark ? AuthColors.darkPlaceholder : AuthColors.lightMuted}
        style={[styles.input, { color: isDark ? AuthColors.white : AuthColors.lightText }, style]}
      />
      {isPassword ? (
        <Pressable onPress={() => setHidden((value) => !value)} hitSlop={10} style={styles.eye}>
          <Ionicons
            name={hidden ? 'eye-outline' : 'eye-off-outline'}
            size={20}
            color={isDark ? AuthColors.darkMuted : AuthColors.lightMuted}
          />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    alignSelf: 'stretch',
    height: 56,
    borderRadius: 14,
    borderWidth: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  wrapDark: {
    backgroundColor: AuthColors.darkInput,
    borderColor: AuthColors.darkBorder,
  },
  wrapLight: {
    backgroundColor: AuthColors.white,
    borderColor: AuthColors.lightBorder,
  },
  wrapError: {
    borderColor: '#E11D48',
  },
  wrapOk: {
    borderColor: AuthColors.success,
  },
  leftIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    width: '100%',
    minWidth: 0,
    fontSize: 16,
    paddingVertical: 0,
  },
  eye: {
    marginLeft: 8,
  },
});

import { AuthColors } from '@/constants/auth';
import { Ionicons } from '@expo/vector-icons';
import { Modal, StyleSheet, Text, View } from 'react-native';

import { AuthButton } from './auth-button';

type SuccessModalProps = {
  visible: boolean;
  title: string;
  message: string;
  buttonLabel: string;
  onContinue: () => void;
};

export function SuccessModal({
  visible,
  title,
  message,
  buttonLabel,
  onContinue,
}: SuccessModalProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onContinue}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.sparkleWrap}>
            <View style={[styles.sparkle, styles.sparkleGreen]} />
            <View style={[styles.sparkle, styles.sparklePink]} />
            <View style={[styles.sparkle, styles.sparkleYellow]} />
            <View style={[styles.sparkle, styles.sparklePurple]} />
            <View style={styles.check}>
              <Ionicons name="checkmark" size={42} color={AuthColors.white} />
            </View>
          </View>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>
          <View style={styles.button}>
            <AuthButton label={buttonLabel} onPress={onContinue} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: AuthColors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  card: {
    width: '100%',
    backgroundColor: AuthColors.white,
    borderRadius: 28,
    paddingHorizontal: 24,
    paddingVertical: 32,
    alignItems: 'center',
  },
  sparkleWrap: {
    width: 120,
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  check: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: AuthColors.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sparkle: {
    position: 'absolute',
    width: 10,
    height: 10,
    transform: [{ rotate: '45deg' }],
    borderRadius: 2,
  },
  sparkleGreen: { top: 8, left: 22, backgroundColor: AuthColors.success },
  sparklePink: { top: 18, right: 16, backgroundColor: '#F472B6' },
  sparkleYellow: { bottom: 16, left: 14, backgroundColor: '#FBBF24' },
  sparklePurple: { bottom: 10, right: 22, backgroundColor: AuthColors.primary },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: AuthColors.lightText,
    marginTop: 4,
  },
  message: {
    marginTop: 8,
    fontSize: 14,
    color: AuthColors.lightMuted,
    textAlign: 'center',
    lineHeight: 20,
  },
  button: {
    width: '100%',
    marginTop: 24,
  },
});

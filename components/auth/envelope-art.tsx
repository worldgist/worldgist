import { AuthColors } from '@/constants/auth';
import { webShadow } from '@/lib/shadow';
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

export function EnvelopeArt() {
  return (
    <View style={styles.stage}>
      <Ionicons name="sparkles" size={16} color={AuthColors.primary} style={styles.starTL} />
      <Ionicons name="paper-plane-outline" size={18} color={AuthColors.primary} style={styles.planeTR} />
      <Ionicons name="star" size={10} color={AuthColors.primaryMuted} style={styles.starBR} />
      <Ionicons name="paper-plane" size={16} color={AuthColors.primaryMuted} style={styles.planeBL} />

      <View style={styles.envelope}>
        <View style={styles.flap} />
        <View style={styles.paper}>
          <View style={styles.lockWrap}>
            <Ionicons name="lock-closed" size={18} color={AuthColors.primary} />
          </View>
          <View style={styles.line} />
          <View style={[styles.line, styles.lineShort]} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    height: 150,
    alignItems: 'center',
    justifyContent: 'center',
  },
  envelope: {
    width: 108,
    height: 78,
    backgroundColor: AuthColors.primary,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 10,
    ...webShadow(AuthColors.primary, 8, 16, 0.28, 6),
  },
  flap: {
    position: 'absolute',
    top: -8,
    width: 0,
    height: 0,
    borderLeftWidth: 54,
    borderRightWidth: 54,
    borderBottomWidth: 28,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: AuthColors.primaryDark,
    transform: [{ rotate: '180deg' }],
  },
  paper: {
    width: 78,
    height: 52,
    backgroundColor: AuthColors.white,
    borderRadius: 8,
    alignItems: 'center',
    paddingTop: 8,
    gap: 6,
  },
  lockWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: AuthColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  line: {
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: AuthColors.primarySoft,
  },
  lineShort: {
    width: 28,
  },
  starTL: { position: 'absolute', top: 18, left: 78 },
  planeTR: { position: 'absolute', top: 22, right: 72 },
  starBR: { position: 'absolute', bottom: 22, right: 86 },
  planeBL: { position: 'absolute', bottom: 28, left: 70 },
});

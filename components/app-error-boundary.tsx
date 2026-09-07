import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AuthColors } from '@/constants/auth';
import { logError } from '@/lib/log';
import { recordMetric } from '@/lib/metrics';

type Props = { children: ReactNode };
type State = { crashed: boolean };

export class AppErrorBoundary extends Component<Props, State> {
  state: State = { crashed: false };

  static getDerivedStateFromError() {
    return { crashed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    recordMetric('crash', 1);
    logError('api', error, { component: info.componentStack?.slice(0, 120) });
  }

  render() {
    if (!this.state.crashed) return this.props.children;
    return (
      <View style={styles.wrap}>
        <Text style={styles.title}>Worldgist hit a snag</Text>
        <Text style={styles.body}>The last screen closed unexpectedly. You can keep going from here.</Text>
        <Pressable style={styles.btn} onPress={() => this.setState({ crashed: false })}>
          <Text style={styles.btnText}>Try again</Text>
        </Pressable>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    backgroundColor: AuthColors.white,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: AuthColors.lightText,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    color: AuthColors.lightMuted,
  },
  btn: {
    marginTop: 8,
    backgroundColor: AuthColors.primary,
    borderRadius: 999,
    paddingHorizontal: 22,
    paddingVertical: 12,
  },
  btnText: {
    color: AuthColors.white,
    fontWeight: '700',
  },
});

import { AuthColors } from '@/constants/auth';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
} from 'react-native';

const PULL_THRESHOLD = 72;
const MAX_PULL = 128;
const ANCHOR_ID = 'worldgist-feed-pull';

type UsePullToRefreshArgs = {
  refreshing: boolean;
  onRefresh: () => void | Promise<void>;
  enabled?: boolean;
};

export function usePullToRefresh({ refreshing, onRefresh, enabled = true }: UsePullToRefreshArgs) {
  const atTopRef = useRef(true);
  const pullRef = useRef(0);
  const startYRef = useRef(0);
  const draggingRef = useRef(false);
  const [pull, setPull] = useState(0);

  const setDistance = useCallback((next: number) => {
    const value = Math.max(0, Math.min(MAX_PULL, next));
    pullRef.current = value;
    setPull(value);
  }, []);

  const finishPull = useCallback(() => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    if (pullRef.current >= PULL_THRESHOLD) {
      void onRefresh();
      return;
    }
    setDistance(0);
  }, [onRefresh, setDistance]);

  const webAtTop = useCallback(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return atTopRef.current;
    const host = document.getElementById(ANCHOR_ID);
    if (!host) return atTopRef.current;
    const nodes = host.querySelectorAll<HTMLElement>('div');
    for (const node of nodes) {
      if (node.scrollHeight > node.clientHeight + 20) {
        atTopRef.current = node.scrollTop <= 12;
        return atTopRef.current;
      }
    }
    return window.scrollY <= 12;
  }, []);

  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const y = event.nativeEvent.contentOffset.y;
      atTopRef.current = y <= 12;
      if (y < -PULL_THRESHOLD && enabled && !refreshing) {
        void onRefresh();
        return;
      }
      if (y > 12 && pullRef.current > 0 && !refreshing) setDistance(0);
    },
    [enabled, onRefresh, refreshing, setDistance],
  );

  useEffect(() => {
    if (refreshing) {
      setDistance(PULL_THRESHOLD);
      return;
    }
    setDistance(0);
  }, [refreshing, setDistance]);

  const onTouchStart = useCallback(
    (event: GestureResponderEvent) => {
      if (!enabled || refreshing || !webAtTop()) return;
      startYRef.current = event.nativeEvent.pageY;
      draggingRef.current = true;
    },
    [enabled, refreshing, webAtTop],
  );

  const onTouchMove = useCallback(
    (event: GestureResponderEvent) => {
      if (!draggingRef.current || refreshing) return;
      const dy = event.nativeEvent.pageY - startYRef.current;
      if (dy > 6 && webAtTop()) setDistance(dy * 0.5);
      else if (dy <= 0) setDistance(0);
    },
    [refreshing, setDistance, webAtTop],
  );

  useEffect(() => {
    if (Platform.OS !== 'web' || !enabled) return;

    const hostOf = (target: EventTarget | null) => {
      const host = document.getElementById(ANCHOR_ID);
      if (!host || !target || !(target instanceof Node)) return null;
      return host.contains(target) ? host : null;
    };

    const onPointerDown = (event: PointerEvent) => {
      if (refreshing || !webAtTop() || !hostOf(event.target)) return;
      startYRef.current = event.clientY;
      draggingRef.current = true;
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!draggingRef.current || refreshing) return;
      const dy = event.clientY - startYRef.current;
      if (dy > 6 && webAtTop()) {
        setDistance(dy * 0.5);
        if (event.cancelable) event.preventDefault();
      } else if (dy <= 0) {
        setDistance(0);
      }
    };

    const onPointerUp = () => finishPull();

    const onWheel = (event: WheelEvent) => {
      if (!hostOf(event.target)) return;
      if (refreshing || !webAtTop() || event.deltaY >= 0) {
        if (event.deltaY > 0) setDistance(0);
        return;
      }
      setDistance(pullRef.current + Math.abs(event.deltaY) * 0.28);
      if (pullRef.current >= PULL_THRESHOLD) void onRefresh();
    };

    document.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    document.addEventListener('wheel', onWheel, { passive: true, capture: true });

    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      document.removeEventListener('wheel', onWheel, true);
    };
  }, [enabled, finishPull, onRefresh, refreshing, setDistance, webAtTop]);

  const indicator =
    enabled && (pull > 0 || refreshing) ? (
      <View
        style={[styles.indicator, { height: Math.max(refreshing ? 52 : pull, 0) }]}
        accessibilityLabel={refreshing ? 'Updating feed' : 'Pull to refresh'}>
        <ActivityIndicator size="small" color={AuthColors.primary} />
        <Text style={styles.indicatorText}>
          {refreshing ? 'Updating feed…' : pull >= PULL_THRESHOLD ? 'Release to refresh' : 'Pull to refresh'}
        </Text>
      </View>
    ) : null;

  return {
    onScroll,
    indicator,
    touch: {
      onTouchStart,
      onTouchMove,
      onTouchEnd: finishPull,
      onTouchCancel: finishPull,
    },
  };
}

export function PullToRefreshHost({
  children,
  header,
  indicator,
  touch,
}: {
  children: ReactNode;
  header?: ReactNode;
  indicator: ReactNode;
  touch?: {
    onTouchStart?: (event: GestureResponderEvent) => void;
    onTouchMove?: (event: GestureResponderEvent) => void;
    onTouchEnd?: () => void;
    onTouchCancel?: () => void;
  };
}) {
  return (
    <View nativeID={ANCHOR_ID} style={styles.host} collapsable={false} {...touch}>
      {header}
      {indicator}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    flex: 1,
  },
  indicator: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
    paddingBottom: 8,
    backgroundColor: AuthColors.lightFill,
    overflow: 'hidden',
  },
  indicatorText: {
    fontSize: 12,
    fontWeight: '600',
    color: AuthColors.lightMuted,
  },
});

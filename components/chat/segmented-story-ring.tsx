import { AuthColors } from '@/constants/auth';
import { StatusUi } from '@/constants/status-ui';
import { type ReactNode, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

type SegmentedStoryRingProps = {
  children: ReactNode;
  size?: number;
  /** One ring segment per status update id (oldest → newest clockwise). */
  updateIds?: string[];
  seenIds?: Set<string>;
  /** Fallback when updateIds is omitted. */
  segments?: number;
  active?: boolean;
  seen?: boolean;
  showRing?: boolean;
  mine?: boolean;
};

function segmentColor(
  id: string,
  mine: boolean,
  seenIds: Set<string> | undefined,
  updateIds: string[] | undefined,
  seen: boolean,
  active: boolean,
) {
  if (mine) return AuthColors.primary;
  if (seenIds && updateIds?.length) {
    return seenIds.has(id) ? StatusUi.seen : AuthColors.primary;
  }
  return seen ? StatusUi.seen : active ? AuthColors.primary : AuthColors.primary;
}

export function SegmentedStoryRing({
  children,
  size = 52,
  updateIds,
  seenIds,
  segments = 1,
  active = false,
  seen = false,
  showRing = true,
  mine = false,
}: SegmentedStoryRingProps) {
  const strokeWidth = StatusUi.ringWidth;
  const outer = size + strokeWidth * 2 + 2;
  const radius = (outer - strokeWidth) / 2;
  const center = outer / 2;

  const ringSegments = useMemo(() => {
    const ids = updateIds?.length ? updateIds : Array.from({ length: Math.max(1, segments) }, (_, i) => String(i));
    const count = ids.length;
    const gapDeg = Math.min(10, Math.max(4, 36 / count));
    const arcDeg = 360 / count - gapDeg;
    const arcLen = (arcDeg / 360) * (2 * Math.PI * radius);

    return ids.map((id, index) => {
      const midDeg = -90 + index * (360 / count) + 360 / count / 2;
      const midRad = (midDeg * Math.PI) / 180;
      const color = segmentColor(id, mine, seenIds, updateIds, seen, active);
      const tickW = strokeWidth + 0.5;
      const tickH = Math.max(strokeWidth * 2.2, arcLen * 0.92);
      const left = center + radius * Math.cos(midRad) - tickW / 2;
      const top = center + radius * Math.sin(midRad) - tickH / 2;

      return {
        id: `${id}-${index}`,
        color,
        style: {
          position: 'absolute' as const,
          left,
          top,
          width: tickW,
          height: tickH,
          borderRadius: tickW / 2,
          backgroundColor: color,
          transform: [{ rotate: `${midDeg + 90}deg` }],
        },
      };
    });
  }, [active, center, mine, radius, segments, seen, seenIds, strokeWidth, updateIds]);

  return (
    <View style={[styles.wrap, { width: outer, height: outer }]}>
      {showRing ? (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          {ringSegments.length === 1 ? (
            <View
              style={{
                position: 'absolute',
                left: strokeWidth + 1,
                top: strokeWidth + 1,
                width: size + 2,
                height: size + 2,
                borderRadius: (size + 2) / 2,
                borderWidth: strokeWidth,
                borderColor: ringSegments[0]?.color ?? AuthColors.primary,
              }}
            />
          ) : (
            ringSegments.map((segment) => <View key={segment.id} style={segment.style} />)
          )}
        </View>
      ) : null}
      <View style={[styles.child, { width: size, height: size, borderRadius: size / 2 }]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  child: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});

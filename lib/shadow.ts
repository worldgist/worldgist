import { Platform, type TextStyle, type ViewStyle } from 'react-native';

function rgba(color: string, opacity: number) {
  if (color.startsWith('rgb')) return color;
  const hex = color.replace('#', '');
  const full = hex.length === 3 ? hex.split('').map((part) => part + part).join('') : hex;
  const value = Number.parseInt(full, 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
}

export function webShadow(
  color: string,
  y: number,
  radius: number,
  opacity: number,
  elevation: number,
): ViewStyle {
  if (Platform.OS === 'web') {
    return { boxShadow: `0 ${y}px ${radius}px ${rgba(color, opacity)}` } as ViewStyle;
  }
  return {
    shadowColor: color,
    shadowOffset: { width: 0, height: y },
    shadowOpacity: opacity,
    shadowRadius: radius,
    elevation,
  };
}

export function webTextShadow(color = 'rgba(0,0,0,0.25)', radius = 8): TextStyle {
  if (Platform.OS === 'web') {
    return { textShadow: `0 0 ${radius}px ${color}` } as TextStyle;
  }
  return {
    textShadowColor: color,
    textShadowRadius: radius,
  };
}

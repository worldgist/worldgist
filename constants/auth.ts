export const EMAIL_OTP_LENGTH = 6;

export const AuthColors = {
  primary: '#7B4DFF',
  primaryDark: '#6436E8',
  primarySoft: '#EFE8FF',
  primaryMuted: '#C4B5FD',
  darkBg: '#0D0B14',
  darkSurface: '#15131C',
  darkInput: '#1B1824',
  darkBorder: '#3C3948',
  darkMuted: '#9B98A8',
  darkPlaceholder: '#7A7788',
  lightBg: '#FFFFFF',
  lightText: '#111111',
  lightMuted: '#8A8A96',
  lightBorder: '#E4E4EA',
  lightFill: '#F3F3F6',
  lightCard: '#F7F7F9',
  success: '#22C55E',
  successSoft: '#E9F9EF',
  overlay: 'rgba(12, 10, 20, 0.55)',
  googleBlue: '#4285F4',
  white: '#FFFFFF',
};

export const EASY_PINS = new Set([
  '0000',
  '1111',
  '2222',
  '3333',
  '4444',
  '5555',
  '6666',
  '7777',
  '8888',
  '9999',
  '0123',
  '1234',
  '2345',
  '3456',
  '4567',
  '5678',
  '6789',
  '9876',
  '8765',
  '7654',
  '6543',
  '5432',
  '4321',
  '3210',
  '1122',
  '2211',
  '1212',
  '2121',
  '1221',
  '2112',
  '2580',
]);

export function isEasyPin(pin: string) {
  if (pin.length !== 4) return false;
  if (EASY_PINS.has(pin)) return true;
  return pin[0] === pin[1] && pin[1] === pin[2] && pin[2] === pin[3];
}

import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { Alert, Linking, Platform } from 'react-native';

/** Ask for library access. Android 13+ system picker often works without it, but Expo Go / older Android still need the prompt. */
export async function ensureLibraryAccess() {
  try {
    const current = await ImagePicker.getMediaLibraryPermissionsAsync();
    if (current.granted || ('accessPrivileges' in current && current.accessPrivileges === 'limited')) {
      return true;
    }
    const asked = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (asked.granted || ('accessPrivileges' in asked && asked.accessPrivileges === 'limited')) {
      return true;
    }
    if (Platform.OS === 'android') return true;
    if (asked.canAskAgain === false) {
      Alert.alert('Photos', 'Photo access is blocked. Enable it in Settings.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Open Settings', onPress: () => void Linking.openSettings() },
      ]);
    }
    return false;
  } catch {
    return Platform.OS === 'android' || Platform.OS === 'web';
  }
}

/** Single image for profile avatar/cover. */
export async function pickProfileImage(kind: 'avatar' | 'cover') {
  const allowed = await ensureLibraryAccess();
  if (!allowed) {
    Alert.alert('Photos', 'Allow photo access to update your profile.');
    return null;
  }

  const aspect: [number, number] = kind === 'cover' ? [16, 7] : [1, 1];

  // Prefer the string array form — MediaTypeOptions is deprecated on newer Expo SDKs.
  const attempts: ImagePicker.ImagePickerOptions[] = [
    {
      mediaTypes: ['images'],
      quality: 0.9,
      allowsEditing: true,
      aspect,
      exif: false,
    },
    {
      mediaTypes: ['images'],
      quality: 0.85,
      allowsEditing: Platform.OS === 'ios',
      aspect,
      exif: false,
    },
    {
      mediaTypes: ['images'],
      quality: 0.85,
      allowsEditing: false,
      exif: false,
    },
  ];

  let lastError: unknown;
  for (const options of attempts) {
    try {
      const result = await ImagePicker.launchImageLibraryAsync(options);
      if (result.canceled || !result.assets?.[0]?.uri) return null;
      return result.assets[0].uri;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Could not open your gallery.');
}

export async function pickFromLibrary(
  mediaTypes: ImagePicker.MediaType[],
  multiple = true,
  selectionLimit = 6,
) {
  try {
    const allowed = await ensureLibraryAccess();
    if (!allowed) {
      Alert.alert('Photos', 'Allow photo and video access to share media.');
      return [];
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes,
      quality: 0.62,
      allowsMultipleSelection: multiple,
      selectionLimit: multiple ? selectionLimit : 1,
      videoMaxDuration: 120,
    });
    if (result.canceled) return [];
    return result.assets;
  } catch {
    Alert.alert('Library', 'Could not open photos or videos.');
    return [];
  }
}

export async function pickDocuments(multiple = true) {
  try {
    const result = await DocumentPicker.getDocumentAsync({
      type: '*/*',
      copyToCacheDirectory: true,
      multiple,
    });
    if (result.canceled) return [];
    return result.assets;
  } catch {
    Alert.alert('Document', 'Could not open the file picker.');
    return [];
  }
}

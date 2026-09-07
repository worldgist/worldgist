import { Avatar } from '@/components/chat/avatar';
import { CameraCapture } from '@/components/chat/camera-capture';
import { XColors, XSpacing } from '@/constants/x-ui';
import { useProfile } from '@/context/profile-context';
import { toSafeUserMessage } from '@/lib/errors';
import { pickProfileImage } from '@/lib/pick-media';
import { initialsFromName } from '@/lib/profile-format';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type PhotoTarget = 'avatar' | 'cover';

const BIO_LIMIT = 160;

function EditField({
  label,
  value,
  onChangeText,
  placeholder,
  multiline,
  maxLength,
  autoCapitalize,
  keyboardType,
  prefix,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  multiline?: boolean;
  maxLength?: number;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  keyboardType?: 'default' | 'url';
  prefix?: string;
}) {
  return (
    <View style={styles.fieldBlock}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.fieldRow}>
        {prefix ? <Text style={styles.fieldPrefix}>{prefix}</Text> : null}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={XColors.textSecondary}
          style={[styles.fieldInput, multiline && styles.fieldInputMulti]}
          multiline={multiline}
          maxLength={maxLength}
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
          keyboardType={keyboardType}
          textAlignVertical={multiline ? 'top' : 'center'}
        />
      </View>
    </View>
  );
}

export default function EditProfileScreen() {
  const { profile, saveProfileEdits } = useProfile();
  const [name, setName] = useState(profile.name);
  const [username, setUsername] = useState(profile.handle.replace('@', ''));
  const [bio, setBio] = useState(profile.bio);
  const [location, setLocation] = useState(profile.location);
  const [website, setWebsite] = useState(profile.website);
  const [avatarUri, setAvatarUri] = useState(profile.avatarUri);
  const [coverImage, setCoverImage] = useState(profile.coverImage);
  const [cameraFor, setCameraFor] = useState<PhotoTarget | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<PhotoTarget | null>(null);
  const dirtyPhotos = useRef({ avatar: false, cover: false });

  useEffect(() => {
    setName(profile.name);
    setUsername(profile.handle.replace('@', ''));
    setBio(profile.bio);
    setLocation(profile.location);
    setWebsite(profile.website);
    if (!dirtyPhotos.current.avatar) setAvatarUri(profile.avatarUri);
    if (!dirtyPhotos.current.cover) setCoverImage(profile.coverImage);
  }, [
    profile.avatarUri,
    profile.bio,
    profile.coverImage,
    profile.handle,
    profile.location,
    profile.name,
    profile.website,
  ]);

  const canSave = Boolean(name.trim() && username.trim()) && !saving;

  function applyPhoto(target: PhotoTarget, uri: string) {
    dirtyPhotos.current[target] = true;
    if (target === 'avatar') setAvatarUri(uri);
    else setCoverImage(uri);
  }

  function clearPhoto(target: PhotoTarget) {
    dirtyPhotos.current[target] = true;
    if (target === 'avatar') setAvatarUri('');
    else setCoverImage('');
  }

  async function pickLibrary(target: PhotoTarget) {
    setUploading(target);
    try {
      const uri = await pickProfileImage(target);
      if (uri) applyPhoto(target, uri);
    } catch (error) {
      Alert.alert('Photos', toSafeUserMessage(error, 'Could not open your gallery.'));
    } finally {
      setUploading(null);
    }
  }

  function choosePhoto(target: PhotoTarget) {
    const title = target === 'cover' ? 'Cover photo' : 'Profile photo';
    const hasPhoto = target === 'avatar' ? Boolean(avatarUri) : Boolean(coverImage);
    const openGallery = () => {
      if (Platform.OS === 'web') {
        void pickLibrary(target);
        return;
      }
      setTimeout(() => void pickLibrary(target), 350);
    };
    const openCamera = () => {
      if (Platform.OS === 'web') {
        setCameraFor(target);
        return;
      }
      setTimeout(() => setCameraFor(target), 350);
    };

    Alert.alert(title, undefined, [
      { text: 'Choose existing photo', onPress: openGallery },
      { text: 'Take photo', onPress: openCamera },
      ...(hasPhoto
        ? [{ text: 'Remove photo', style: 'destructive' as const, onPress: () => clearPhoto(target) }]
        : []),
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  async function save() {
    if (!canSave) return;
    setSaving(true);
    try {
      await saveProfileEdits({
        name,
        handle: username,
        bio,
        location,
        website,
        coverLine: profile.coverLine,
        avatarUri: dirtyPhotos.current.avatar ? avatarUri || '' : avatarUri || undefined,
        coverImage: dirtyPhotos.current.cover ? coverImage || '' : coverImage || undefined,
      });
      dirtyPhotos.current = { avatar: false, cover: false };
      router.back();
    } catch (error) {
      Alert.alert('Profile', toSafeUserMessage(error, 'Could not save your profile.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10} style={styles.headerSide}>
          <Ionicons name="close" size={24} color={XColors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>Edit profile</Text>
        <Pressable onPress={() => void save()} disabled={!canSave} hitSlop={8} style={styles.headerSide}>
          <Text style={[styles.save, !canSave && styles.saveOff]}>{saving ? 'Saving' : 'Save'}</Text>
        </Pressable>
      </View>

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <Pressable onPress={() => choosePhoto('cover')} style={styles.coverWrap}>
            {coverImage ? (
              <Image source={{ uri: coverImage }} style={styles.cover} contentFit="cover" />
            ) : (
              <View style={[styles.cover, styles.coverEmpty]} />
            )}
            <View style={styles.coverOverlay}>
              <View style={styles.coverBadge}>
                <Ionicons name="camera-outline" size={18} color={XColors.background} />
              </View>
            </View>
          </Pressable>

          <View style={styles.avatarRow}>
            <Pressable onPress={() => choosePhoto('avatar')} style={styles.avatarBtn}>
              <Avatar
                initials={initialsFromName(name) || profile.initials}
                color={profile.color}
                size={84}
                uri={avatarUri || undefined}
                verified={profile.verified}
                borderWidth={4}
                borderColor={XColors.background}
              />
              <View style={styles.avatarBadge}>
                <Ionicons name="camera-outline" size={16} color={XColors.background} />
              </View>
            </Pressable>
          </View>

          <View style={styles.form}>
            <EditField label="Name" value={name} onChangeText={setName} placeholder="Name" />
            <EditField
              label="Username"
              value={username}
              onChangeText={setUsername}
              placeholder="username"
              autoCapitalize="none"
              prefix="@"
            />
            <EditField
              label="Bio"
              value={bio}
              onChangeText={setBio}
              placeholder="Add a bio"
              multiline
              maxLength={BIO_LIMIT}
            />
            <Text style={styles.counter}>{bio.length}/{BIO_LIMIT}</Text>
            <EditField
              label="Location"
              value={location}
              onChangeText={setLocation}
              placeholder="Location"
            />
            <EditField
              label="Website"
              value={website}
              onChangeText={setWebsite}
              placeholder="https://"
              autoCapitalize="none"
              keyboardType="url"
            />
          </View>

          {uploading ? (
            <Text style={styles.uploading}>
              {uploading === 'cover' ? 'Opening cover photo…' : 'Opening profile photo…'}
            </Text>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>

      <CameraCapture
        visible={Boolean(cameraFor)}
        onClose={() => setCameraFor(null)}
        confirmLabel="Use photo"
        onCapture={(uri) => {
          if (cameraFor) applyPhoto(cameraFor, uri);
          setCameraFor(null);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: XColors.background,
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: XSpacing.screenPadding - 4,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: XColors.border,
  },
  headerSide: {
    minWidth: 56,
    height: 40,
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 17,
    fontWeight: '800',
    color: XColors.text,
  },
  save: {
    textAlign: 'right',
    fontSize: 16,
    fontWeight: '800',
    color: XColors.text,
  },
  saveOff: {
    color: XColors.textSecondary,
    opacity: 0.55,
  },
  content: {
    paddingBottom: 40,
  },
  coverWrap: {
    height: 150,
    backgroundColor: '#333639',
  },
  cover: {
    width: '100%',
    height: '100%',
  },
  coverEmpty: {
    backgroundColor: '#333639',
  },
  coverOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(15, 20, 25, 0.18)',
  },
  coverBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(15, 20, 25, 0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarRow: {
    paddingHorizontal: XSpacing.screenPadding,
    marginTop: -36,
    marginBottom: 8,
  },
  avatarBtn: {
    width: 84,
    height: 84,
  },
  avatarBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(15, 20, 25, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: XColors.background,
  },
  form: {
    paddingHorizontal: XSpacing.screenPadding,
    paddingTop: 8,
  },
  fieldBlock: {
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: XColors.border,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: XColors.textSecondary,
    marginBottom: 8,
  },
  fieldRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  fieldPrefix: {
    fontSize: 17,
    lineHeight: 24,
    color: XColors.textSecondary,
    marginRight: 2,
    marginTop: 1,
  },
  fieldInput: {
    flex: 1,
    fontSize: 17,
    lineHeight: 24,
    color: XColors.text,
    padding: 0,
  },
  fieldInputMulti: {
    minHeight: 72,
  },
  counter: {
    alignSelf: 'flex-end',
    marginTop: -6,
    marginBottom: 4,
    fontSize: 13,
    color: XColors.textSecondary,
  },
  uploading: {
    textAlign: 'center',
    marginTop: 12,
    fontSize: 14,
    color: XColors.textSecondary,
  },
});

import { Avatar } from '@/components/chat/avatar';
import { CameraCapture } from '@/components/chat/camera-capture';
import {
  ProfilePhotoEditor,
  type ProfilePhotoKind,
} from '@/components/profile/profile-photo-editor';
import { ProfilePhotoSheet } from '@/components/profile/profile-photo-sheet';
import { AuthColors } from '@/constants/auth';
import { useProfile } from '@/context/profile-context';
import { toSafeUserMessage } from '@/lib/errors';
import { pickProfileImage } from '@/lib/pick-media';
import { initialsFromName } from '@/lib/profile-format';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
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

type PhotoTarget = ProfilePhotoKind;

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
          placeholderTextColor="#65676B"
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
  const [sheetKind, setSheetKind] = useState<PhotoTarget | null>(null);
  const [draftUri, setDraftUri] = useState<string | null>(null);
  const [draftKind, setDraftKind] = useState<PhotoTarget>('avatar');
  const [cameraFor, setCameraFor] = useState<PhotoTarget | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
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
    setUploading(true);
    try {
      const uri = await pickProfileImage(target);
      if (uri) {
        setDraftKind(target);
        setDraftUri(uri);
      }
    } catch (error) {
      Alert.alert('Photos', toSafeUserMessage(error, 'Could not open your gallery.'));
    } finally {
      setUploading(false);
    }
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
        <Pressable onPress={() => router.back()} hitSlop={10} style={styles.headerBtn}>
          <Ionicons name="close" size={24} color={AuthColors.lightText} />
        </Pressable>
        <Text style={styles.headerTitle}>Edit profile</Text>
        <Pressable
          onPress={() => void save()}
          disabled={!canSave}
          hitSlop={8}
          style={[styles.saveChip, !canSave && styles.saveChipOff]}>
          {saving ? (
            <ActivityIndicator color={AuthColors.white} size="small" />
          ) : (
            <Text style={styles.saveChipText}>Save</Text>
          )}
        </Pressable>
      </View>

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <Pressable onPress={() => setSheetKind('cover')} style={styles.coverWrap}>
            {coverImage ? (
              <Image source={{ uri: coverImage }} style={styles.cover} contentFit="cover" />
            ) : (
              <LinearGradient
                colors={[AuthColors.primary, AuthColors.primaryDark]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.cover}
              />
            )}
            <View style={styles.coverCam}>
              <Ionicons name="camera" size={18} color={AuthColors.lightText} />
            </View>
          </Pressable>

          <View style={styles.avatarRow}>
            <Pressable onPress={() => setSheetKind('avatar')} style={styles.avatarBtn}>
              <Avatar
                initials={initialsFromName(name) || profile.initials}
                color={profile.color}
                size={120}
                uri={avatarUri || undefined}
                verified={profile.verified}
                borderWidth={4}
                borderColor={AuthColors.white}
              />
              <View style={styles.avatarCam}>
                <Ionicons name="camera" size={18} color={AuthColors.lightText} />
              </View>
            </Pressable>
            <Text style={styles.photoHint}>Tap a photo to update it</Text>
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
              placeholder="Describe who you are"
              multiline
              maxLength={BIO_LIMIT}
            />
            <Text style={styles.counter}>
              {bio.length}/{BIO_LIMIT}
            </Text>
            <EditField
              label="Location"
              value={location}
              onChangeText={setLocation}
              placeholder="City"
            />
            <EditField
              label="Website"
              value={website}
              onChangeText={setWebsite}
              placeholder="Website"
              autoCapitalize="none"
              keyboardType="url"
            />
          </View>

          {uploading ? <Text style={styles.uploading}>Opening photos…</Text> : null}
        </ScrollView>
      </KeyboardAvoidingView>

      <ProfilePhotoSheet
        visible={Boolean(sheetKind)}
        kind={sheetKind ?? 'avatar'}
        hasPhoto={
          sheetKind === 'cover' ? Boolean(coverImage) : sheetKind === 'avatar' ? Boolean(avatarUri) : false
        }
        onClose={() => setSheetKind(null)}
        onUpload={() => {
          if (sheetKind) void pickLibrary(sheetKind);
        }}
        onCamera={() => {
          if (!sheetKind) return;
          setTimeout(() => setCameraFor(sheetKind), 220);
        }}
        onRemove={
          sheetKind
            ? () => {
                clearPhoto(sheetKind);
              }
            : undefined
        }
      />

      <ProfilePhotoEditor
        visible={Boolean(draftUri)}
        kind={draftKind}
        uri={draftUri ?? ''}
        onCancel={() => setDraftUri(null)}
        onSave={() => {
          if (draftUri) applyPhoto(draftKind, draftUri);
          setDraftUri(null);
        }}
      />

      <CameraCapture
        visible={Boolean(cameraFor)}
        onClose={() => setCameraFor(null)}
        confirmLabel="Use photo"
        onCapture={(uri) => {
          if (cameraFor) {
            setDraftKind(cameraFor);
            setDraftUri(uri);
          }
          setCameraFor(null);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#F0F2F5',
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 8,
    backgroundColor: AuthColors.white,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(0,0,0,0.08)',
  },
  headerBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 17,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  saveChip: {
    minWidth: 64,
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: AuthColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveChipOff: {
    opacity: 0.45,
  },
  saveChipText: {
    color: AuthColors.white,
    fontSize: 15,
    fontWeight: '700',
  },
  content: {
    paddingBottom: 40,
  },
  coverWrap: {
    height: 180,
    backgroundColor: AuthColors.primaryDark,
  },
  cover: {
    width: '100%',
    height: '100%',
  },
  coverCam: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: AuthColors.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0,0,0,0.1)',
  },
  avatarRow: {
    alignItems: 'flex-start',
    paddingHorizontal: 16,
    marginTop: -60,
    marginBottom: 8,
    backgroundColor: AuthColors.white,
    paddingBottom: 12,
  },
  avatarBtn: {
    width: 120,
    height: 120,
  },
  avatarCam: {
    position: 'absolute',
    right: 4,
    bottom: 4,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#E4E6EB',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: AuthColors.white,
  },
  photoHint: {
    marginTop: 10,
    fontSize: 13,
    color: '#65676B',
  },
  form: {
    marginTop: 8,
    backgroundColor: AuthColors.white,
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 8,
  },
  fieldBlock: {
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(0,0,0,0.08)',
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#65676B',
    marginBottom: 8,
  },
  fieldRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  fieldPrefix: {
    fontSize: 17,
    lineHeight: 24,
    color: '#65676B',
    marginRight: 2,
    marginTop: 1,
  },
  fieldInput: {
    flex: 1,
    fontSize: 17,
    lineHeight: 24,
    color: AuthColors.lightText,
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
    color: '#65676B',
  },
  uploading: {
    textAlign: 'center',
    marginTop: 12,
    fontSize: 14,
    color: '#65676B',
  },
});

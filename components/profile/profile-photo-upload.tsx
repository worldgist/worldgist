import { CameraCapture } from '@/components/chat/camera-capture';
import {
  ProfilePhotoEditor,
  type ProfilePhotoKind,
} from '@/components/profile/profile-photo-editor';
import { ProfilePhotoSheet } from '@/components/profile/profile-photo-sheet';
import { ProfilePhotoViewer } from '@/components/profile/profile-photo-viewer';
import { useProfile } from '@/context/profile-context';
import { toSafeUserMessage } from '@/lib/errors';
import { pickProfileImage } from '@/lib/pick-media';
import { useCallback, useState } from 'react';
import { Alert, Platform } from 'react-native';

type ProfilePhotoUploadProps = {
  sheetKind: ProfilePhotoKind | null;
  onCloseSheet: () => void;
};

/**
 * Facebook-style cover / profile picture update flow:
 * sheet → gallery/camera → preview editor → save.
 */
export function ProfilePhotoUpload({ sheetKind, onCloseSheet }: ProfilePhotoUploadProps) {
  const { profile, saveProfileEdits } = useProfile();
  const [draftUri, setDraftUri] = useState<string | null>(null);
  const [draftKind, setDraftKind] = useState<ProfilePhotoKind>('avatar');
  const [cameraFor, setCameraFor] = useState<ProfilePhotoKind | null>(null);
  const [viewer, setViewer] = useState<{ kind: ProfilePhotoKind; uri: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const currentUri = (kind: ProfilePhotoKind) =>
    kind === 'avatar' ? profile.avatarUri || '' : profile.coverImage || '';

  const beginDraft = useCallback((kind: ProfilePhotoKind, uri: string) => {
    setDraftKind(kind);
    setDraftUri(uri);
  }, []);

  const uploadFromLibrary = useCallback(
    async (kind: ProfilePhotoKind) => {
      try {
        const uri = await pickProfileImage(kind);
        if (uri) beginDraft(kind, uri);
      } catch (error) {
        Alert.alert('Photos', toSafeUserMessage(error, 'Could not open your gallery.'));
      }
    },
    [beginDraft],
  );

  const openCamera = useCallback((kind: ProfilePhotoKind) => {
    if (Platform.OS === 'web') {
      void uploadFromLibrary(kind);
      return;
    }
    setCameraFor(kind);
  }, [uploadFromLibrary]);

  async function saveDraft() {
    if (!draftUri) return;
    setSaving(true);
    try {
      await saveProfileEdits(
        draftKind === 'avatar'
          ? { avatarUri: draftUri }
          : { coverImage: draftUri },
      );
      setDraftUri(null);
    } catch (error) {
      Alert.alert('Profile', toSafeUserMessage(error, 'Could not update that photo.'));
    } finally {
      setSaving(false);
    }
  }

  async function removePhoto(kind: ProfilePhotoKind) {
    Alert.alert(
      kind === 'cover' ? 'Remove cover photo?' : 'Remove profile picture?',
      'This will clear the photo from your profile.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              try {
                await saveProfileEdits(
                  kind === 'avatar' ? { avatarUri: '' } : { coverImage: '' },
                );
              } catch (error) {
                Alert.alert('Profile', toSafeUserMessage(error, 'Could not remove that photo.'));
              }
            })();
          },
        },
      ],
    );
  }

  const activeKind = sheetKind;

  return (
    <>
      <ProfilePhotoSheet
        visible={Boolean(activeKind)}
        kind={activeKind ?? 'avatar'}
        hasPhoto={Boolean(activeKind && currentUri(activeKind))}
        onClose={onCloseSheet}
        onUpload={() => {
          if (!activeKind) return;
          void uploadFromLibrary(activeKind);
        }}
        onCamera={() => {
          if (!activeKind) return;
          openCamera(activeKind);
        }}
        onView={
          activeKind && currentUri(activeKind)
            ? () => setViewer({ kind: activeKind, uri: currentUri(activeKind) })
            : undefined
        }
        onRemove={activeKind && currentUri(activeKind) ? () => removePhoto(activeKind) : undefined}
      />

      <ProfilePhotoEditor
        visible={Boolean(draftUri)}
        kind={draftKind}
        uri={draftUri ?? ''}
        saving={saving}
        onCancel={() => setDraftUri(null)}
        onSave={() => void saveDraft()}
      />

      <CameraCapture
        visible={Boolean(cameraFor)}
        confirmLabel="Use photo"
        onClose={() => setCameraFor(null)}
        onCapture={(uri) => {
          if (cameraFor) beginDraft(cameraFor, uri);
          setCameraFor(null);
        }}
      />

      <ProfilePhotoViewer
        visible={Boolean(viewer)}
        kind={viewer?.kind ?? 'avatar'}
        uri={viewer?.uri ?? ''}
        name={profile.name}
        onClose={() => setViewer(null)}
      />
    </>
  );
}

import { Avatar } from '@/components/chat/avatar';
import { InlineVideo } from '@/components/media/inline-video';
import { AuthColors } from '@/constants/auth';
import { useEngagement } from '@/context/engagement-context';
import { useProfile } from '@/context/profile-context';
import { createPost } from '@/lib/api';
import { toSafeUserMessage } from '@/lib/errors';
import { pickFromLibrary } from '@/lib/pick-media';
import { isSupabaseConfigured } from '@/lib/supabase';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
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

type DraftMedia = {
  type: 'image' | 'video';
  uri: string;
};

function mediaFromAsset(asset: {
  uri: string;
  type?: string | null;
  mimeType?: string | null;
  duration?: number | null;
}): DraftMedia {
  const mime = (asset.mimeType || '').toLowerCase();
  const isVideo =
    asset.type === 'video' ||
    mime.startsWith('video/') ||
    Boolean(asset.duration && asset.duration > 0 && !mime.startsWith('image/'));
  return { type: isVideo ? 'video' : 'image', uri: asset.uri };
}

export default function CreatePostScreen() {
  const params = useLocalSearchParams<{ focus?: string }>();
  const { profile } = useProfile();
  const { addPost, prependPost } = useEngagement();
  const [text, setText] = useState('');
  const [media, setMedia] = useState<DraftMedia | null>(null);
  const [publishing, setPublishing] = useState(false);
  const firstName = profile.name.split(' ').filter(Boolean)[0] || profile.name;
  const canPost = (text.trim().length > 0 || Boolean(media)) && !publishing;

  useEffect(() => {
    if (params.focus === 'image' || params.focus === 'video' || params.focus === 'media') {
      void pickMedia();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.focus]);

  async function pickMedia() {
    const assets = await pickFromLibrary(['images', 'videos'], false);
    const asset = assets[0];
    if (!asset?.uri) return;
    setMedia(mediaFromAsset(asset));
  }

  async function publish() {
    const body = text.trim();
    if ((!body && !media) || publishing) return;
    setPublishing(true);
    try {
      const payload = media ? [{ type: media.type, uri: media.uri }] : [];
      if (!isSupabaseConfigured) {
        addPost({ text: body || ' ', audience: 'public', media: payload });
        router.replace('/(tabs)/home');
        return;
      }
      const result = await createPost('', {
        text: body || ' ',
        audience: 'public',
        media: payload,
      });
      if (result.status === 'success' && result.data) {
        prependPost(result.data);
        router.replace('/(tabs)/home');
        return;
      }
      if (result.status === 'error') {
        Alert.alert('Post', result.error.message);
        return;
      }
      addPost({ text: body || ' ', audience: 'public', media: payload });
      router.replace('/(tabs)/home');
    } catch (error) {
      Alert.alert('Post', toSafeUserMessage(error, 'Could not publish that post.'));
    } finally {
      setPublishing(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={10} style={styles.headerBtn}>
            <Ionicons name="arrow-back" size={22} color={AuthColors.lightText} />
          </Pressable>
          <Text style={styles.title}>Create post</Text>
          <Pressable
            onPress={() => void publish()}
            disabled={!canPost}
            style={[styles.postBtn, !canPost && styles.postBtnOff]}>
            <Text style={[styles.postBtnText, !canPost && styles.postBtnTextOff]}>
              {publishing ? 'Posting…' : 'Post'}
            </Text>
          </Pressable>
        </View>

        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.body}
          style={styles.flex}>
          <View style={styles.identity}>
            <Avatar
              initials={profile.initials}
              color={profile.color}
              size={40}
              uri={profile.avatarUri}
            />
            <View style={styles.identityCopy}>
              <Text style={styles.name}>{profile.name}</Text>
              <View style={styles.audience}>
                <Ionicons name="earth" size={12} color="#65676B" />
                <Text style={styles.audienceText}>Public</Text>
                <Ionicons name="caret-down" size={12} color="#65676B" />
              </View>
            </View>
          </View>

          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={`What's on your mind, ${firstName}?`}
            placeholderTextColor="#65676B"
            multiline
            autoFocus={params.focus !== 'image' && params.focus !== 'video' && params.focus !== 'media'}
            style={styles.input}
          />

          {media ? (
            <View style={styles.previewWrap}>
              {media.type === 'video' ? (
                <InlineVideo uri={media.uri} style={styles.preview} autoPlay userInitiated compact />
              ) : (
                <Image source={{ uri: media.uri }} style={styles.preview} contentFit="cover" />
              )}
              {media.type === 'video' ? (
                <View style={styles.videoBadge} pointerEvents="none">
                  <Ionicons name="videocam" size={14} color={AuthColors.white} />
                  <Text style={styles.videoBadgeText}>Video</Text>
                </View>
              ) : null}
              <Pressable style={styles.removeMedia} onPress={() => setMedia(null)} hitSlop={8}>
                <Ionicons name="close" size={16} color={AuthColors.white} />
              </Pressable>
            </View>
          ) : null}
        </ScrollView>

        <View style={styles.toolbar}>
          <Text style={styles.toolbarLabel}>Add to your post</Text>
          <View style={styles.toolbarIcons}>
            <Pressable style={styles.tool} onPress={() => void pickMedia()} hitSlop={8}>
              <Ionicons name="images" size={22} color="#45BD62" />
            </Pressable>
            <Pressable
              style={styles.tool}
              onPress={() => Alert.alert('Tag people', 'Tagging is coming soon.')}
              hitSlop={8}>
              <Ionicons name="person" size={22} color="#1877F2" />
            </Pressable>
            <Pressable
              style={styles.tool}
              onPress={() => setText((current) => `${current}${current ? ' ' : ''}Feeling happy 😊`)}
              hitSlop={8}>
              <Ionicons name="happy" size={22} color="#F7B928" />
            </Pressable>
            <Pressable
              style={styles.tool}
              onPress={() => setText((current) => `${current}${current ? ' ' : ''}📍 Checking in`)}
              hitSlop={8}>
              <Ionicons name="location" size={22} color="#F3425F" />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: AuthColors.white,
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#CED0D4',
  },
  headerBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  postBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 6,
    backgroundColor: AuthColors.primary,
  },
  postBtnOff: {
    backgroundColor: '#E4E6EB',
  },
  postBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: AuthColors.white,
  },
  postBtnTextOff: {
    color: '#BCC0C4',
  },
  body: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 24,
  },
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  identityCopy: {
    flex: 1,
  },
  name: {
    fontSize: 15,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  audience: {
    marginTop: 4,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: '#E4E6EB',
  },
  audienceText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#65676B',
  },
  input: {
    minHeight: 140,
    fontSize: 22,
    lineHeight: 28,
    color: AuthColors.lightText,
    textAlignVertical: 'top',
    padding: 0,
  },
  previewWrap: {
    marginTop: 12,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#111',
  },
  preview: {
    width: '100%',
    height: 240,
  },
  videoBadge: {
    position: 'absolute',
    left: 10,
    bottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  videoBadgeText: {
    color: AuthColors.white,
    fontSize: 12,
    fontWeight: '700',
  },
  removeMedia: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#CED0D4',
  },
  toolbarLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: AuthColors.lightText,
  },
  toolbarIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  tool: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

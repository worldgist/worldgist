import { DocumentCard } from '@/components/chat/document-card';
import { MediaViewer } from '@/components/chat/media-viewer';
import { VoicePlayer } from '@/components/chat/voice-player';
import { AuthColors } from '@/constants/auth';
import { ChatUi } from '@/constants/chat-ui';
import { useAuth } from '@/context/auth-context';
import {
  fetchConversationMedia,
  type ConversationMediaItem,
} from '@/lib/live-chat';
import { routeParamId } from '@/lib/open-account';
import { isLivePostId } from '@/lib/post-id';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type MediaTab = 'media' | 'docs' | 'links' | 'audio';

const TABS: { key: MediaTab; label: string }[] = [
  { key: 'media', label: 'Media' },
  { key: 'docs', label: 'Docs' },
  { key: 'links', label: 'Links' },
  { key: 'audio', label: 'Audio' },
];

const URL_RE = /https?:\/\/[^\s<>"']+/gi;

type LinkItem = {
  id: string;
  url: string;
  host: string;
  createdAt?: string;
};

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export default function SharedMediaScreen() {
  const params = useLocalSearchParams<{ id: string; name?: string; tab?: MediaTab }>();
  const id = routeParamId(params.id);
  const contactName =
    typeof params.name === 'string' && params.name.trim() ? params.name.trim() : 'this chat';
  const initialTab = TABS.some((t) => t.key === params.tab) ? (params.tab as MediaTab) : 'media';
  const { user } = useAuth();
  const [tab, setTab] = useState<MediaTab>(initialTab);
  const [items, setItems] = useState<ConversationMediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewer, setViewer] = useState<ConversationMediaItem | null>(null);

  const load = useCallback(async () => {
    if (!id || !user?.id || !isLivePostId(id)) {
      setItems([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const media = await fetchConversationMedia(id, user.id);
      setItems(media);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [id, user?.id]);

  useEffect(() => {
    void load();
  }, [load]);

  const mediaItems = useMemo(
    () => items.filter((item) => item.type === 'image' || item.type === 'video'),
    [items],
  );
  const docs = useMemo(() => items.filter((item) => item.type === 'file'), [items]);
  const audio = useMemo(() => items.filter((item) => item.type === 'voice'), [items]);
  const links = useMemo(() => {
    const found: LinkItem[] = [];
    for (const item of items) {
      const text = item.text?.trim();
      if (!text) continue;
      const matches = text.match(URL_RE);
      if (!matches) continue;
      for (const url of matches) {
        found.push({
          id: `${item.id}-${url}`,
          url,
          host: hostOf(url),
          createdAt: item.createdAt,
        });
      }
    }
    return found;
  }, [items]);

  const counts: Record<MediaTab, number> = {
    media: mediaItems.length,
    docs: docs.length,
    links: links.length,
    audio: audio.length,
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10} style={styles.headerBtn}>
          <Ionicons name="arrow-back" size={22} color={ChatUi.headerIcon} />
        </Pressable>
        <View style={styles.headerCopy}>
          <Text style={styles.headerTitle}>Media, files and links</Text>
          <Text style={styles.headerSub} numberOfLines={1}>
            {contactName}
          </Text>
        </View>
        <View style={styles.headerBtn} />
      </View>

      <View style={styles.tabs}>
        {TABS.map((item) => {
          const active = tab === item.key;
          return (
            <Pressable
              key={item.key}
              onPress={() => setTab(item.key)}
              style={[styles.tab, active && styles.tabOn]}>
              <Text style={[styles.tabText, active && styles.tabTextOn]}>
                {item.label}
                {counts[item.key] > 0 ? ` ${counts[item.key]}` : ''}
              </Text>
              {active ? <View style={styles.tabUnderline} /> : null}
            </Pressable>
          );
        })}
      </View>

      {loading ? (
        <ActivityIndicator color={AuthColors.primary} style={styles.loading} />
      ) : tab === 'media' ? (
        mediaItems.length === 0 ? (
          <Empty
            icon="images-outline"
            title="No media"
            copy="Photos and videos shared in this chat will appear here."
          />
        ) : (
          <FlatList
            data={mediaItems}
            keyExtractor={(item) => item.id}
            numColumns={3}
            contentContainerStyle={styles.gridPad}
            renderItem={({ item }) => (
              <Pressable style={styles.cell} onPress={() => setViewer(item)}>
                {item.type === 'video' ? (
                  <View style={styles.videoCell}>
                    {item.uri ? (
                      <Image source={{ uri: item.uri }} style={styles.thumb} contentFit="cover" />
                    ) : null}
                    <View style={styles.playBadge}>
                      <Ionicons name="play" size={14} color={AuthColors.white} />
                    </View>
                  </View>
                ) : (
                  <Image source={{ uri: item.uri }} style={styles.thumb} contentFit="cover" />
                )}
              </Pressable>
            )}
          />
        )
      ) : tab === 'docs' ? (
        docs.length === 0 ? (
          <Empty
            icon="document-text-outline"
            title="No documents"
            copy="Files shared in this chat will appear here."
          />
        ) : (
          <FlatList
            data={docs}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listPad}
            ItemSeparatorComponent={() => <View style={styles.sep} />}
            renderItem={({ item }) => (
              <View style={styles.docRow}>
                <DocumentCard
                  fileName={item.fileName}
                  mimeType={item.mimeType}
                  fileSize={item.fileSize}
                  text={item.text}
                  onPress={() => setViewer(item)}
                />
              </View>
            )}
          />
        )
      ) : tab === 'links' ? (
        links.length === 0 ? (
          <Empty
            icon="link-outline"
            title="No links"
            copy="Links shared in this chat will appear here."
          />
        ) : (
          <FlatList
            data={links}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listPad}
            ItemSeparatorComponent={() => <View style={styles.sep} />}
            renderItem={({ item }) => (
              <Pressable
                style={styles.linkRow}
                onPress={() => void Linking.openURL(item.url)}>
                <View style={styles.linkIcon}>
                  <Ionicons name="link" size={20} color={AuthColors.primary} />
                </View>
                <View style={styles.linkCopy}>
                  <Text style={styles.linkHost} numberOfLines={1}>
                    {item.host}
                  </Text>
                  <Text style={styles.linkUrl} numberOfLines={1}>
                    {item.url}
                  </Text>
                </View>
                <Ionicons name="open-outline" size={18} color={AuthColors.lightMuted} />
              </Pressable>
            )}
          />
        )
      ) : audio.length === 0 ? (
        <Empty
          icon="mic-outline"
          title="No audio"
          copy="Voice messages shared in this chat will appear here."
        />
      ) : (
        <FlatList
          data={audio}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listPad}
          ItemSeparatorComponent={() => <View style={styles.sep} />}
          renderItem={({ item }) => (
            <View style={styles.audioRow}>
              <VoicePlayer uri={item.uri} duration={item.duration} />
            </View>
          )}
        />
      )}

      <MediaViewer
        message={
          viewer
            ? {
                uri: viewer.uri,
                type: viewer.type === 'voice' ? 'file' : viewer.type,
                text: viewer.text,
                fileName: viewer.fileName,
                fileText: viewer.type === 'file' ? viewer.text : undefined,
              }
            : null
        }
        onClose={() => setViewer(null)}
      />
    </SafeAreaView>
  );
}

function Empty({
  icon,
  title,
  copy,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  copy: string;
}) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={32} color={AuthColors.primary} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyCopy}>{copy}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: AuthColors.white,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ChatUi.header,
    paddingHorizontal: 4,
    paddingVertical: 6,
  },
  headerBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCopy: {
    flex: 1,
    minWidth: 0,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: ChatUi.headerIcon,
  },
  headerSub: {
    marginTop: 1,
    fontSize: 13,
    color: 'rgba(255,255,255,0.8)',
  },
  tabs: {
    flexDirection: 'row',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: AuthColors.lightBorder,
    backgroundColor: AuthColors.white,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingTop: 14,
    paddingBottom: 12,
  },
  tabOn: {},
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: AuthColors.lightMuted,
  },
  tabTextOn: {
    color: AuthColors.primary,
  },
  tabUnderline: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 0,
    height: 3,
    borderRadius: 2,
    backgroundColor: AuthColors.primary,
  },
  loading: {
    marginTop: 48,
  },
  gridPad: {
    paddingBottom: 24,
  },
  cell: {
    width: '33.333%',
    aspectRatio: 1,
  },
  thumb: {
    width: '100%',
    height: '100%',
    backgroundColor: AuthColors.lightFill,
  },
  videoCell: {
    flex: 1,
    backgroundColor: '#111B21',
  },
  playBadge: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 2,
  },
  listPad: {
    paddingVertical: 4,
    paddingBottom: 32,
  },
  sep: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: AuthColors.lightBorder,
    marginLeft: 72,
  },
  docRow: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  linkIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: AuthColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkCopy: {
    flex: 1,
    minWidth: 0,
  },
  linkHost: {
    fontSize: 16,
    fontWeight: '600',
    color: AuthColors.lightText,
  },
  linkUrl: {
    marginTop: 2,
    fontSize: 13,
    color: AuthColors.lightMuted,
  },
  audioRow: {
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  empty: {
    alignItems: 'center',
    paddingHorizontal: 36,
    paddingTop: 72,
  },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: AuthColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  emptyCopy: {
    marginTop: 8,
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 20,
    color: AuthColors.lightMuted,
  },
});

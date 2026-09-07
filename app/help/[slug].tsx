import { AuthButton } from '@/components/auth/auth-button';
import { AuthInput } from '@/components/auth/auth-input';
import { SettingsGroup, SettingsPage } from '@/components/settings/settings-ui';
import { AuthColors } from '@/constants/auth';
import {
  HELP_ARTICLES,
  POLICY_ACTIONS,
  articleToShareText,
  type PolicyKey,
} from '@/constants/help';
import { useAppSettings } from '@/context/app-settings-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';

function isPolicyKey(value: string | undefined): value is PolicyKey {
  return value === 'privacy' || value === 'terms' || value === 'community';
}

export default function HelpArticleScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { settings, acceptPolicy } = useAppSettings();
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const article = isPolicyKey(slug) ? HELP_ARTICLES[slug] : undefined;
  const acceptedAt = article ? settings.policyAcceptedAt[article.key] : undefined;

  useEffect(() => {
    setOpenId(article?.sections[0]?.id ?? null);
    setQuery('');
  }, [article?.key]);

  const sections = useMemo(() => {
    if (!article) return [];
    const q = query.trim().toLowerCase();
    if (!q) return article.sections;
    return article.sections.filter(
      (item) =>
        item.heading.toLowerCase().includes(q) || item.body.toLowerCase().includes(q),
    );
  }, [article, query]);

  if (!article) {
    return (
      <SettingsPage title="Help">
        <Text style={styles.missing}>This article is not available.</Text>
      </SettingsPage>
    );
  }

  const actions = POLICY_ACTIONS[article.key];

  async function shareArticle() {
    await Share.share({
      title: article.title,
      message: articleToShareText(article),
    });
  }

  return (
    <SettingsPage title={article.title} subtitle={article.summary}>
      <View style={styles.meta}>
        <Text style={styles.updated}>Updated {article.updated}</Text>
        <Pressable onPress={() => void shareArticle()} style={styles.share}>
          <Ionicons name="share-outline" size={16} color={AuthColors.primary} />
          <Text style={styles.shareText}>Share</Text>
        </Pressable>
      </View>

      {acceptedAt ? (
        <View style={styles.accepted}>
          <Ionicons name="checkmark-circle" size={18} color={AuthColors.success} />
          <Text style={styles.acceptedText}>
            You agreed on{' '}
            {new Date(acceptedAt).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            })}
          </Text>
        </View>
      ) : null}

      <View style={styles.searchWrap}>
        <AuthInput
          icon="search-outline"
          placeholder="Search this policy"
          value={query}
          onChangeText={setQuery}
        />
      </View>

      <View style={styles.toc}>
        {article.sections.map((section) => (
          <Pressable
            key={section.id}
            onPress={() => setOpenId(section.id)}
            style={[styles.tocChip, openId === section.id && styles.tocChipOn]}>
            <Text style={[styles.tocText, openId === section.id && styles.tocTextOn]}>
              {section.heading}
            </Text>
          </Pressable>
        ))}
      </View>

      <SettingsGroup title="In this policy">
        {sections.length === 0 ? (
          <Text style={styles.empty}>No sections match that search.</Text>
        ) : (
          sections.map((section, index) => {
            const open = openId === section.id;
            return (
              <Pressable
                key={section.id}
                onPress={() => setOpenId(open && openId === section.id ? null : section.id)}
                style={[styles.section, index < sections.length - 1 && styles.sectionBorder]}>
                <View style={styles.sectionHead}>
                  <Text style={styles.heading}>{section.heading}</Text>
                  <Ionicons
                    name={open ? 'chevron-up' : 'chevron-down'}
                    size={16}
                    color={AuthColors.lightMuted}
                  />
                </View>
                {open ? <Text style={styles.body}>{section.body}</Text> : null}
              </Pressable>
            );
          })
        )}
      </SettingsGroup>

      <SettingsGroup title="Related">
        {actions.map((action, index) => (
          <Pressable
            key={action.label}
            onPress={() => {
              if (action.href) {
                router.push(action.href);
                return;
              }
              if (action.slug) {
                router.push({ pathname: '/help/[slug]', params: { slug: action.slug } });
                return;
              }
              if (action.topic) {
                router.navigate({ pathname: '/help', params: { topic: action.topic } });
              }
            }}
            style={[styles.action, index < actions.length - 1 && styles.sectionBorder]}>
            <View style={styles.actionIcon}>
              <Ionicons name={action.icon} size={18} color={AuthColors.primary} />
            </View>
            <Text style={styles.actionLabel}>{action.label}</Text>
            <Ionicons name="chevron-forward" size={18} color={AuthColors.lightMuted} />
          </Pressable>
        ))}
      </SettingsGroup>

      <View style={styles.agreeWrap}>
        <AuthButton
          label={acceptedAt ? 'Agreed' : article.agreeLabel}
          disabled={Boolean(acceptedAt)}
          onPress={() => acceptPolicy(article.key)}
        />
      </View>
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  missing: {
    marginTop: 16,
    fontSize: 15,
    color: AuthColors.lightMuted,
  },
  meta: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  updated: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: AuthColors.lightMuted,
  },
  share: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 17,
    backgroundColor: AuthColors.primarySoft,
  },
  shareText: {
    fontSize: 13,
    fontWeight: '800',
    color: AuthColors.primary,
  },
  accepted: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: AuthColors.successSoft,
  },
  acceptedText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  searchWrap: {
    marginTop: 14,
  },
  toc: {
    marginTop: 14,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tocChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: AuthColors.lightFill,
  },
  tocChipOn: {
    backgroundColor: AuthColors.primarySoft,
  },
  tocText: {
    fontSize: 12,
    fontWeight: '700',
    color: AuthColors.lightMuted,
  },
  tocTextOn: {
    color: AuthColors.primary,
  },
  empty: {
    padding: 16,
    fontSize: 14,
    color: AuthColors.lightMuted,
  },
  section: {
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  sectionBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: AuthColors.lightBorder,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  heading: {
    flex: 1,
    fontSize: 15,
    fontWeight: '800',
    color: AuthColors.lightText,
  },
  body: {
    marginTop: 8,
    fontSize: 14,
    lineHeight: 21,
    color: AuthColors.lightMuted,
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 14,
  },
  actionIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: AuthColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  agreeWrap: {
    marginTop: 22,
  },
});

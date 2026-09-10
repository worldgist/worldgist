import { AuthButton } from '@/components/auth/auth-button';
import { AuthInput } from '@/components/auth/auth-input';
import { SuccessModal } from '@/components/auth/success-modal';
import { SettingsGroup, SettingsPage, SettingsRow } from '@/components/settings/settings-ui';
import { SiteHead } from '@/components/site-head';
import { AuthColors } from '@/constants/auth';
import {
  HELP_FAQS,
  SUPPORT_TOPICS,
  formatTicketTime,
  topicLabel,
  type SupportTopic,
} from '@/constants/help';
import { useAppSettings } from '@/context/app-settings-context';
import { useAuth } from '@/context/auth-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

const MESSAGE_MIN = 20;
const MESSAGE_MAX = 500;
const SUBJECT_MIN = 4;

function isSupportTopic(value: string | undefined): value is SupportTopic {
  return SUPPORT_TOPICS.some((item) => item.id === value);
}

export default function HelpScreen() {
  const { topic: topicParam } = useLocalSearchParams<{ topic?: string }>();
  const { user } = useAuth();
  const { settings, sendSupportMessage } = useAppSettings();
  const replyEmail = user?.email || settings.email;
  const [openId, setOpenId] = useState<string | null>(HELP_FAQS[0]?.id ?? null);
  const [query, setQuery] = useState('');
  const [topic, setTopic] = useState<SupportTopic | null>(null);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [openTicket, setOpenTicket] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (!isSupportTopic(topicParam)) return;
    setTopic(topicParam);
    setSubject((current) => {
      if (current.trim()) return current;
      if (topicParam === 'safety') return 'Report a violation';
      if (topicParam === 'privacy') return 'Privacy question';
      return current;
    });
  }, [topicParam]);

  const faqs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return HELP_FAQS;
    return HELP_FAQS.filter(
      (item) =>
        item.question.toLowerCase().includes(q) || item.answer.toLowerCase().includes(q),
    );
  }, [query]);

  const subjectOk = subject.trim().length >= SUBJECT_MIN;
  const messageOk = message.trim().length >= MESSAGE_MIN && message.trim().length <= MESSAGE_MAX;
  const canSend = Boolean(topic) && subjectOk && messageOk;

  function send() {
    if (!topic || !canSend) return;
    sendSupportMessage({ topic, subject, message });
    setSubject('');
    setMessage('');
    setSent(true);
  }

  return (
    <SettingsPage title="Help" subtitle="Guides, contact, and the policies that keep Worldgist safe.">
      <SiteHead
        title="Help Center"
        description="Worldgist help center — guides, FAQs, and support for chat, stories, friends, and account settings."
        path="/help"
      />
      <View style={styles.searchWrap}>
        <AuthInput
          icon="search-outline"
          placeholder="Search help"
          value={query}
          onChangeText={setQuery}
        />
      </View>

      <SettingsGroup title="Quick answers">
        {faqs.length === 0 ? (
          <Text style={styles.empty}>No articles match that search.</Text>
        ) : (
          faqs.map((item, index) => {
            const open = openId === item.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => setOpenId(open ? null : item.id)}
                style={[styles.faq, index < faqs.length - 1 && styles.faqBorder]}>
                <Text style={styles.question}>{item.question}</Text>
                {open ? <Text style={styles.answer}>{item.answer}</Text> : null}
              </Pressable>
            );
          })
        )}
      </SettingsGroup>

      <SettingsGroup title="Policies">
        <SettingsRow
          icon="document-text-outline"
          title="Privacy Policy"
          value={settings.policyAcceptedAt.privacy ? 'Agreed' : undefined}
          onPress={() => router.push({ pathname: '/help/[slug]', params: { slug: 'privacy' } })}
        />
        <SettingsRow
          icon="reader-outline"
          title="Terms of Service"
          value={settings.policyAcceptedAt.terms ? 'Agreed' : undefined}
          onPress={() => router.push({ pathname: '/help/[slug]', params: { slug: 'terms' } })}
        />
        <SettingsRow
          icon="people-outline"
          title="Community guidelines"
          last
          value={settings.policyAcceptedAt.community ? 'Agreed' : undefined}
          onPress={() => router.push({ pathname: '/help/[slug]', params: { slug: 'community' } })}
        />
      </SettingsGroup>

      <SettingsGroup title="Contact us">
        <View style={styles.form}>
          <Text style={styles.formHint}>
            Contact Worldgist support and we will get back to you.
          </Text>
          <Text style={styles.fieldLabel}>Topic</Text>
          <View style={styles.topics}>
            {SUPPORT_TOPICS.map((item) => {
              const on = topic === item.id;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => setTopic(item.id)}
                  style={[styles.topic, on && styles.topicOn]}>
                  <Ionicons
                    name={item.icon}
                    size={14}
                    color={on ? AuthColors.white : AuthColors.primary}
                  />
                  <Text style={[styles.topicText, on && styles.topicTextOn]}>{item.label}</Text>
                </Pressable>
              );
            })}
          </View>
          <AuthInput
            icon="chatbubble-outline"
            placeholder="Subject"
            value={subject}
            onChangeText={setSubject}
            maxLength={80}
          />
          <View style={styles.messageBox}>
            <Ionicons
              name="create-outline"
              size={20}
              color={AuthColors.lightMuted}
              style={styles.messageIcon}
            />
            <TextInput
              value={message}
              onChangeText={setMessage}
              placeholder="How can we help?"
              placeholderTextColor={AuthColors.lightMuted}
              multiline
              textAlignVertical="top"
              maxLength={MESSAGE_MAX}
              style={styles.messageInput}
            />
          </View>
          <Text style={styles.counter}>
            {message.trim().length}/{MESSAGE_MAX}
            {!topic ? ' · choose a topic' : ''}
            {subject.trim().length > 0 && !subjectOk ? ` · subject needs ${SUBJECT_MIN}+ characters` : ''}
            {message.trim().length > 0 && message.trim().length < MESSAGE_MIN
              ? ` · message needs ${MESSAGE_MIN}+ characters`
              : ''}
          </Text>
          <AuthButton label="Send message" disabled={!canSend} onPress={send} />
        </View>
      </SettingsGroup>

      {settings.supportTickets.length > 0 ? (
        <SettingsGroup title="Your messages">
          {settings.supportTickets.map((ticket, index) => {
            const open = openTicket === ticket.id;
            return (
              <Pressable
                key={ticket.id}
                onPress={() => setOpenTicket(open ? null : ticket.id)}
                style={[
                  styles.ticket,
                  index < settings.supportTickets.length - 1 && styles.faqBorder,
                ]}>
                <View style={styles.ticketTop}>
                  <Text style={styles.ticketSubject} numberOfLines={1}>
                    {ticket.subject}
                  </Text>
                  <View style={styles.status}>
                    <Text style={styles.statusText}>
                      {ticket.status === 'replied'
                        ? 'Replied'
                        : ticket.status === 'reviewing'
                          ? 'In review'
                          : 'Received'}
                    </Text>
                  </View>
                </View>
                <Text style={styles.ticketMeta}>
                  {topicLabel(ticket.topic)} · {formatTicketTime(ticket.createdAt)}
                </Text>
                {open ? <Text style={styles.ticketBody}>{ticket.message}</Text> : null}
              </Pressable>
            );
          })}
        </SettingsGroup>
      ) : null}

      <SuccessModal
        visible={sent}
        title="Message sent"
        message={`Thanks. Worldgist support will reply to ${replyEmail || 'the email on your account'}.`}
        buttonLabel="Done"
        onContinue={() => setSent(false)}
      />
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  searchWrap: {
    marginTop: 16,
  },
  empty: {
    padding: 16,
    fontSize: 14,
    color: AuthColors.lightMuted,
  },
  faq: {
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  faqBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: AuthColors.lightBorder,
  },
  question: {
    fontSize: 15,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  answer: {
    marginTop: 8,
    fontSize: 14,
    lineHeight: 20,
    color: AuthColors.lightMuted,
  },
  form: {
    padding: 14,
    gap: 10,
  },
  formHint: {
    fontSize: 13,
    color: AuthColors.lightMuted,
    marginBottom: 4,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: AuthColors.lightMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  topics: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  topic: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 17,
    backgroundColor: AuthColors.primarySoft,
  },
  topicOn: {
    backgroundColor: AuthColors.primary,
  },
  topicText: {
    fontSize: 13,
    fontWeight: '800',
    color: AuthColors.primary,
  },
  topicTextOn: {
    color: AuthColors.white,
  },
  messageBox: {
    minHeight: 120,
    borderRadius: 12,
    borderWidth: 1.2,
    borderColor: AuthColors.lightBorder,
    backgroundColor: AuthColors.white,
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  messageIcon: {
    marginRight: 10,
    marginTop: 2,
  },
  messageInput: {
    flex: 1,
    minHeight: 96,
    fontSize: 15,
    lineHeight: 20,
    color: AuthColors.lightText,
    paddingVertical: 0,
  },
  counter: {
    fontSize: 12,
    color: AuthColors.lightMuted,
    marginTop: -2,
  },
  ticket: {
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  ticketTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ticketSubject: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: AuthColors.lightText,
  },
  status: {
    height: 22,
    paddingHorizontal: 8,
    borderRadius: 11,
    backgroundColor: AuthColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusText: {
    fontSize: 11,
    fontWeight: '800',
    color: AuthColors.primary,
  },
  ticketMeta: {
    marginTop: 4,
    fontSize: 12,
    color: AuthColors.lightMuted,
  },
  ticketBody: {
    marginTop: 8,
    fontSize: 14,
    lineHeight: 20,
    color: AuthColors.lightMuted,
  },
});

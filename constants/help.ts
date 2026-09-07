import { Ionicons } from '@expo/vector-icons';

export const HELP_FAQS = [
  {
    id: 'account',
    question: 'How do I change my phone number or email?',
    answer:
      'Open Profile → Account. Tap the phone or email row, enter the new value, then save. Worldgist will send a confirmation code when this is connected to live accounts.',
  },
  {
    id: 'block',
    question: 'How do I block someone?',
    answer:
      'Open a chat, tap the name, then More → Block user. You can also block from their profile. Blocked people cannot message or call you. Manage the list in Privacy → Blocked contacts.',
  },
  {
    id: 'disappear',
    question: 'What are disappearing messages?',
    answer:
      'When this is on, new messages in a chat leave after the timer you choose (24 hours, 7 days, or 90 days). Set a default for all chats in Privacy, or turn it on for one chat from contact details.',
  },
  {
    id: 'calls',
    question: 'How do voice and video calls work?',
    answer:
      'Tap Call or Video in a chat, or open Calls from your profile. Recent calls stay on that screen. Silence unknown callers and other options live in Call settings.',
  },
  {
    id: 'pin',
    question: 'How do I lock Worldgist with a PIN?',
    answer:
      'Go to Account and turn on PIN lock, then set a 4-digit PIN. Use a PIN that is not easy to guess. You can change it anytime from Account.',
  },
  {
    id: 'notify',
    question: 'How do I control notifications?',
    answer:
      'Tap the bell on Feed, Explore, or Chats, then open settings. You can also jump there from Settings → Notifications.',
  },
  {
    id: 'contact',
    question: 'How do I contact Worldgist?',
    answer:
      'Open Help and use Send message. Choose a topic, add a subject, and describe what you need. We reply to the email on your account. You can also read the Privacy Policy, Terms of Service, and Community guidelines from Help.',
  },
];

export const SUPPORT_TOPICS = [
  { id: 'account', label: 'Account', icon: 'person-outline' },
  { id: 'privacy', label: 'Privacy', icon: 'lock-closed-outline' },
  { id: 'safety', label: 'Safety', icon: 'flag-outline' },
  { id: 'feedback', label: 'Feedback', icon: 'chatbubble-ellipses-outline' },
  { id: 'other', label: 'Other', icon: 'help-circle-outline' },
] as const;

export type SupportTopic = (typeof SUPPORT_TOPICS)[number]['id'];

export type PolicyKey = 'privacy' | 'terms' | 'community';

export type PolicySection = {
  id: string;
  heading: string;
  body: string;
};

export type HelpArticle = {
  key: PolicyKey;
  title: string;
  updated: string;
  summary: string;
  agreeLabel: string;
  sections: PolicySection[];
};

export const HELP_ARTICLES: Record<PolicyKey, HelpArticle> = {
  privacy: {
    key: 'privacy',
    title: 'Privacy Policy',
    updated: 'August 25, 2026',
    summary:
      'How Worldgist collects, uses, and protects the information you share when you sign in, chat, call, and post.',
    agreeLabel: 'I understand this policy',
    sections: [
      {
        id: 'collect',
        heading: 'Information we collect',
        body: 'We collect the details you provide: name, handle, email, phone, password, and PIN. We also keep profile photo, bio, posts, chats, call history, blocked contacts, and the settings you choose. Device signals such as app language and notification preferences help the app work on your phone.',
      },
      {
        id: 'use',
        heading: 'How we use it',
        body: 'We use this information to create your account, deliver messages and calls, show your profile and feed, send security alerts, and keep Worldgist safe. We do not sell your personal data. We do not use your private chats to train public models.',
      },
      {
        id: 'messages',
        heading: 'Messages, calls, and media',
        body: 'Chat text, photos, videos, documents, and voice notes stay in the conversation so you and the other person can read them. If you turn on disappearing messages, new items leave after the timer you set. Delete for me removes a chat on this device. Delete for everyone removes it for you and the other people in that chat.',
      },
      {
        id: 'share',
        heading: 'Who we share with',
        body: 'We share information with the people you message, call, or follow, and with partners that host the app when a live service is connected. We may share limited details if the law requires it, or to stop abuse. Public posts and your profile can be seen by people allowed by your privacy settings.',
      },
      {
        id: 'choices',
        heading: 'Your choices',
        body: 'You can change last seen, profile photo, and status visibility, turn off read receipts, block people, and download a copy of your data. You can also deactivate your account from Account. Open Privacy to update these controls at any time.',
      },
      {
        id: 'keep',
        heading: 'How long we keep it',
        body: 'We keep account data while your account is active. Deleted conversations leave this device. Deactivated accounts are held so you can come back, then removed if you do not reactivate. Support messages are kept long enough to reply and improve Help.',
      },
      {
        id: 'contact',
        heading: 'Questions',
        body: 'If you want to know what we hold or ask us to correct it, send a Privacy message from Help. We reply to the email on your account.',
      },
    ],
  },
  terms: {
    key: 'terms',
    title: 'Terms of Service',
    updated: 'August 25, 2026',
    summary:
      'The rules for using Worldgist, including your account, the content you share, and what happens if those rules are broken.',
    agreeLabel: 'I agree to these terms',
    sections: [
      {
        id: 'account',
        heading: 'Your account',
        body: 'You must give accurate details when you sign up and keep your password and PIN private. You are responsible for activity on your account. Do not share your login or create an account for someone else without their permission.',
      },
      {
        id: 'use',
        heading: 'Using Worldgist',
        body: 'Worldgist is for messaging, calling, and sharing news and posts. You may not scrape, spam, reverse engineer, or disrupt the service. You may not use Worldgist to break the law or to harm other people.',
      },
      {
        id: 'content',
        heading: 'Content you share',
        body: 'You keep the rights to photos, posts, and messages you create. You give Worldgist permission to host and show that content so the app can work. Only share content you have the right to share. We may remove content that breaks these terms or the Community guidelines.',
      },
      {
        id: 'safety',
        heading: 'Safety and enforcement',
        body: 'We may limit, suspend, or remove accounts that spam, impersonate, harass, or otherwise break the rules. You can report a person or group from their chat or profile. Repeat or severe harm can lead to a permanent ban.',
      },
      {
        id: 'service',
        heading: 'The service',
        body: 'Worldgist is provided as-is while features continue to ship. Features, storage, and availability can change. We are not responsible for content other people post, or for delays caused by your network.',
      },
      {
        id: 'end',
        heading: 'Ending use',
        body: 'You can stop using Worldgist and deactivate your account at any time. We may end access if you break these terms. After deactivation, some information may remain as described in the Privacy Policy.',
      },
      {
        id: 'changes',
        heading: 'Changes',
        body: 'We may update these terms. The date at the top of this page is the latest version. Continued use after an update means you accept the new terms. If you do not agree, stop using the app and deactivate your account.',
      },
    ],
  },
  community: {
    key: 'community',
    title: 'Community guidelines',
    updated: 'August 25, 2026',
    summary:
      'What is welcome on Worldgist, what is not, and how to report something that puts people at risk.',
    agreeLabel: 'I agree to follow these guidelines',
    sections: [
      {
        id: 'respect',
        heading: 'Be respectful',
        body: 'Talk to people the way you would in person. Do not harass, bully, or pile on. Disagree with ideas, not with insults. Groups and public posts should stay civil so everyone can take part.',
      },
      {
        id: 'harm',
        heading: 'No harm or exploitation',
        body: 'Do not threaten violence or share content that exploits children. Sexual content involving minors is never allowed and will be removed and reported. Do not share someone else’s intimate images without their consent.',
      },
      {
        id: 'scams',
        heading: 'No scams or impersonation',
        body: 'Do not phish, impersonate Worldgist, or pretend to be another person. Do not run giveaways or investment schemes that trick people. If a message asks for your PIN, password, or codes, report it.',
      },
      {
        id: 'hate',
        heading: 'No hate or abuse',
        body: 'Do not attack people based on who they are, including race, religion, gender, disability, or origin. Slurs, dehumanizing posts, and targeted abuse are removed. Repeat behavior can lead to a ban.',
      },
      {
        id: 'spam',
        heading: 'No spam or misleading posts',
        body: 'Do not flood chats, scrape accounts, or post the same link everywhere. Misleading news that is meant to cause harm can be taken down. Use Community or Help to flag it.',
      },
      {
        id: 'enforce',
        heading: 'How we enforce',
        body: 'We review reports in the order they arrive, and we act faster on harm. Actions can include a warning, hiding a post, blocking messages, removing a chat, or closing an account. We may not share every detail of an investigation.',
      },
      {
        id: 'report',
        heading: 'How to report',
        body: 'Open a chat or profile, tap More, then Report. You can also send a Safety message from Help. Block anyone who makes you unsafe. If you are in immediate danger, contact local emergency services first.',
      },
    ],
  },
};

export type PolicyAction = {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  href?: '/privacy' | '/download-data';
  slug?: PolicyKey;
  topic?: SupportTopic;
};

export const POLICY_ACTIONS: Record<PolicyKey, PolicyAction[]> = {
  privacy: [
    { label: 'Privacy settings', icon: 'lock-closed-outline', href: '/privacy' },
    { label: 'Download my data', icon: 'download-outline', href: '/download-data' },
    { label: 'Ask a privacy question', icon: 'mail-outline', topic: 'privacy' },
  ],
  terms: [
    { label: 'Community guidelines', icon: 'people-outline', slug: 'community' },
    { label: 'Privacy Policy', icon: 'document-text-outline', slug: 'privacy' },
    { label: 'Contact support', icon: 'mail-outline', topic: 'other' },
  ],
  community: [
    { label: 'Report a violation', icon: 'flag-outline', topic: 'safety' },
    { label: 'Blocked contacts', icon: 'ban-outline', href: '/privacy' },
    { label: 'Read the terms', icon: 'reader-outline', slug: 'terms' },
  ],
};

export function articleToShareText(article: HelpArticle) {
  const parts = [
    `${article.title} · Worldgist`,
    `Last updated ${article.updated}`,
    '',
    article.summary,
    ...article.sections.flatMap((section) => ['', section.heading, section.body]),
  ];
  return parts.join('\n');
}

export function formatTicketTime(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const diff = Date.now() - date.getTime();
  if (diff < 60_000) return 'Just now';
  if (diff < 3_600_000) return `${Math.max(1, Math.round(diff / 60_000))} min ago`;
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function topicLabel(topic: SupportTopic) {
  return SUPPORT_TOPICS.find((item) => item.id === topic)?.label ?? topic;
}

import type { ContactPerson } from '@/components/contacts/contact-row';
import { BLANK_ACCOUNT, type PublicAccount } from '@/constants/accounts';
import { normalizeHandle } from '@/lib/profile-format';

export function accountFromContact(contact: ContactPerson): PublicAccount {
  const id = contact.peerUserId || contact.id;
  const handle =
    contact.handle ??
    (normalizeHandle(contact.name.replace(/[^A-Za-z0-9]/g, '')) ||
      `@user${id.replace(/-/g, '').slice(0, 8)}`);
  return {
    ...BLANK_ACCOUNT,
    id,
    supabaseId: id,
    name: contact.name,
    handle,
    initials: contact.initials,
    color: contact.color,
    avatarUri: contact.avatarUri,
    verified: contact.verified,
  };
}

import { z } from 'zod';
import { defineEvent } from './envelope';

/** Long enough for the system log, which stores them from US-28 on, to load them all. */
const AUDIT_RETENTION_HOURS = 90 * 24;

/** Something worth keeping in the admins' system log. Never put personal data in the summary. */
export const AuditRecorded = defineEvent({
  type: 'AuditRecorded',
  version: 1,
  topic: 'system.audit.v1',
  retentionHours: AUDIT_RETENTION_HOURS,
  data: z.object({
    kind: z.string().min(1),
    summary: z.string().min(1),
    /** Who did it, or null when nobody was signed in. */
    actorId: z.uuid().nullable(),
  }),
});

export const UserRegistered = defineEvent({
  type: 'UserRegistered',
  version: 1,
  topic: 'identity.user.v1',
  data: z.object({
    userId: z.uuid(),
    email: z.email(),
    role: z.enum(['moviegoer', 'admin', 'usher']),
  }),
});

/** A code is no use after a few minutes, and nobody waits a day for an email, so its event isn't kept longer either. */
const ACCOUNT_EMAIL_RETENTION_HOURS = 24;

/** Asks for an email about someone's account. A code lets its owner in, so never log it. */
export const AccountEmailRequested = defineEvent({
  type: 'AccountEmailRequested',
  version: 1,
  topic: 'identity.email.v1',
  retentionHours: ACCOUNT_EMAIL_RETENTION_HOURS,
  secretFields: ['code'],
  data: z.discriminatedUnion('kind', [
    z.object({
      kind: z.literal('confirm-email'),
      userId: z.uuid(),
      to: z.email(),
      code: z.string(),
    }),
    z.object({
      kind: z.literal('reset-password'),
      userId: z.uuid(),
      to: z.email(),
      code: z.string(),
    }),
  ]),
});

/** Every published event. The contract test keeps a copy of each schema. */
export const ALL_EVENTS = [AuditRecorded, UserRegistered, AccountEmailRequested];

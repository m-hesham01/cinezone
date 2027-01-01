import { z } from 'zod';
import { defineEvent } from './envelope';

/** Something worth keeping in the admins' system log. Never put personal data in the summary. */
export const AuditRecorded = defineEvent({
  type: 'AuditRecorded',
  version: 1,
  topic: 'system.audit.v1',
  data: z.object({
    kind: z.string().min(1),
    summary: z.string().min(1),
    /** Who did it, or null when nobody was signed in. */
    actorId: z.uuid().nullable(),
  }),
});

/** Every published event. The contract test keeps a copy of each schema. */
export const ALL_EVENTS = [AuditRecorded];

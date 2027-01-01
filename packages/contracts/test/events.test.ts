import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { ALL_EVENTS, AuditRecorded, createEvent, envelopeSchema } from '../src';

const audit = { kind: 'sign-in', summary: 'Signed in', actorId: null };

describe('contracts', () => {
  // A failure here means a published format changed. Adding an optional field is safe: update the
  // snapshot. Anything else breaks consumers and needs a new version of the event.
  it.each(ALL_EVENTS)('keeps the published format of $type', ({ data, ...definition }) => {
    expect({ ...definition, schema: z.toJSONSchema(data) }).toMatchSnapshot();
  });

  it('keeps the published envelope', () => {
    expect(z.toJSONSchema(envelopeSchema)).toMatchSnapshot();
  });

  it('gives every event type its own name', () => {
    const names = ALL_EVENTS.map(({ type }) => type);
    expect(new Set(names).size).toBe(names.length);
  });
});

describe('createEvent', () => {
  it('fills in the envelope', () => {
    const correlationId = randomUUID();
    const event = createEvent(AuditRecorded, { producer: 'identity', correlationId, data: audit });

    expect(envelopeSchema.parse(event)).toEqual(event);
    expect(event).toMatchObject({
      type: 'AuditRecorded',
      version: 1,
      producer: 'identity',
      correlationId,
      data: audit,
    });
  });

  it('refuses data or a correlation ID that breaks the contract', () => {
    const create = (data: typeof audit, correlationId: string) => () =>
      createEvent(AuditRecorded, { producer: 'identity', correlationId, data });

    expect(create({ ...audit, kind: '' }, randomUUID())).toThrow();
    expect(create(audit, 'not-a-uuid')).toThrow();
  });
});

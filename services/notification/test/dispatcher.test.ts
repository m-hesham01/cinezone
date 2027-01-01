import { Dispatcher, type Delivery } from '../src/application/dispatcher';
import { EmailChannel } from '../src/application/email-channel';

const recipient = { userId: 'user-1', email: 'layla@example.com' };
const notification = { kind: 'confirm-email', code: '042815' } as const;

function setUp() {
  const records: Delivery[] = [];
  const deliveries = {
    has: async (eventId: string, channel: string) =>
      records.some((record) => record.eventId === eventId && record.channel === channel),
    record: async (delivery: Delivery) => void records.push(delivery),
  };
  const email = { name: 'email', send: jest.fn(async () => {}) };
  const other = { name: 'other', send: jest.fn(async () => {}) };
  const dispatcher = new Dispatcher([email, other], deliveries);
  return { dispatcher, email, other, records };
}

describe('Dispatcher', () => {
  it('uses every channel, and sends nothing when the event is repeated', async () => {
    const { dispatcher, email, other, records } = setUp();
    await dispatcher.dispatch('event-1', recipient, notification);
    await dispatcher.dispatch('event-1', recipient, notification);

    expect(email.send).toHaveBeenCalledTimes(1);
    expect(other.send).toHaveBeenCalledTimes(1);
    expect(records).toContainEqual({
      eventId: 'event-1',
      channel: 'email',
      userId: 'user-1',
      kind: 'confirm-email',
    });
  });

  it('only retries the channel that failed', async () => {
    const { dispatcher, email, other } = setUp();
    other.send.mockRejectedValueOnce(new Error('down'));
    await expect(dispatcher.dispatch('event-1', recipient, notification)).rejects.toThrow('down');
    await dispatcher.dispatch('event-1', recipient, notification);

    expect(email.send).toHaveBeenCalledTimes(1);
    expect(other.send).toHaveBeenCalledTimes(2);
  });
});

describe('EmailChannel', () => {
  it.each([
    ['confirm-email', 'Your CineZone code'],
    ['reset-password', 'Reset your CineZone password'],
  ] as const)('sends the code to %s as text and as safe HTML', async (kind, subject) => {
    const send = jest.fn();
    const code = '<042815>';
    await new EmailChannel({ send }).send(recipient, { kind, code });

    const email = send.mock.calls[0][0];
    expect(email).toMatchObject({
      to: recipient.email,
      subject,
    });
    expect(email.text).toContain(code);
    expect(email.html).toContain('<p>&lt;042815&gt;</p>');
  });
});

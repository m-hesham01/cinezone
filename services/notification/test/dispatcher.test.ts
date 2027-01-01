import { Dispatcher, type Delivery } from '../src/application/dispatcher';
import { EmailChannel } from '../src/application/email-channel';

const recipient = { userId: 'user-1', email: 'layla@example.com' };
const attempt = { kind: 'sign-up-attempt' } as const;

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
    await dispatcher.dispatch('event-1', recipient, attempt);
    await dispatcher.dispatch('event-1', recipient, attempt);

    expect(email.send).toHaveBeenCalledTimes(1);
    expect(other.send).toHaveBeenCalledTimes(1);
    expect(records).toContainEqual({
      eventId: 'event-1',
      channel: 'email',
      userId: 'user-1',
      kind: 'sign-up-attempt',
    });
  });

  it('only retries the channel that failed', async () => {
    const { dispatcher, email, other } = setUp();
    other.send.mockRejectedValueOnce(new Error('down'));
    await expect(dispatcher.dispatch('event-1', recipient, attempt)).rejects.toThrow('down');
    await dispatcher.dispatch('event-1', recipient, attempt);

    expect(email.send).toHaveBeenCalledTimes(1);
    expect(other.send).toHaveBeenCalledTimes(2);
  });
});

describe('EmailChannel', () => {
  it('sends the confirmation link as text and as safe HTML', async () => {
    const send = jest.fn();
    const link = 'https://cinezone.test/confirm-email#a"><script>';
    await new EmailChannel({ send }).send(recipient, { kind: 'confirm-email', link });

    const email = send.mock.calls[0][0];
    expect(email).toMatchObject({
      to: recipient.email,
      subject: 'Confirm your email for CineZone',
    });
    expect(email.text).toContain(link);
    expect(email.html).toContain('#a&quot;&gt;&lt;script&gt;"');
  });
});

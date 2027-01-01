import { createTransport, type Transporter } from 'nodemailer';
import type { Email, EmailSender } from '../application/email-channel';

interface SmtpSettings {
  host: string;
  port: number;
  from: string;
  timeoutMs: number;
}

export class SmtpEmailSender implements EmailSender {
  private readonly transport: Transporter;

  constructor(private readonly settings: SmtpSettings) {
    const { host, port, timeoutMs } = settings;
    this.transport = createTransport({
      host,
      port,
      connectionTimeout: timeoutMs,
      greetingTimeout: timeoutMs,
      socketTimeout: timeoutMs,
      // An email's content must never make the server read its own files or open web addresses.
      disableFileAccess: true,
      disableUrlAccess: true,
    });
  }

  async send(email: Email): Promise<void> {
    await this.transport.sendMail({ from: this.settings.from, ...email });
  }
}

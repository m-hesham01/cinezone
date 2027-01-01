import type { Notification } from '../domain/notification';

export interface EmailContent {
  subject: string;
  text: string;
  html: string;
}

interface Wording {
  subject: string;
  paragraphs: string[];
  button?: { label: string; link: string };
}

function wordingFor(notification: Notification): Wording {
  switch (notification.kind) {
    case 'confirm-email':
      return {
        subject: 'Confirm your email for CineZone',
        paragraphs: [
          'Welcome to CineZone! Confirm your email to finish signing up.',
          'The link works once, for 24 hours, and asks for the password you chose. If you did not sign up, ignore this email.',
        ],
        button: { label: 'Confirm my email', link: notification.link },
      };
    case 'sign-up-attempt':
      return {
        subject: 'Someone tried to sign up with your email',
        paragraphs: [
          'Someone tried to create a CineZone account with this email, but you already have one.',
          'Nothing has changed. If it was you, sign in with your existing password instead.',
        ],
      };
  }
}

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

function escapeHtml(text: string): string {
  const escaped = text.replace(/[&<>"']/g, (character) => HTML_ESCAPES[character] ?? character);
  return escaped;
}

export function renderEmail(notification: Notification): EmailContent {
  const { subject, paragraphs, button } = wordingFor(notification);
  const textParts = button ? [...paragraphs, `${button.label}: ${button.link}`] : paragraphs;
  const htmlParts = paragraphs.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`);
  if (button) {
    htmlParts.push(`<p><a href="${escapeHtml(button.link)}">${escapeHtml(button.label)}</a></p>`);
  }
  const content = { subject, text: textParts.join('\n\n'), html: htmlParts.join('\n') };
  return content;
}

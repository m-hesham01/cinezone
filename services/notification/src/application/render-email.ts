import type { Notification } from '../domain/notification';

export interface EmailContent {
  subject: string;
  text: string;
  html: string;
}

interface Wording {
  subject: string;
  paragraphs: string[];
}

function wordingFor(notification: Notification): Wording {
  switch (notification.kind) {
    case 'confirm-email':
      return {
        subject: 'Your CineZone code',
        paragraphs: [
          'Welcome to CineZone! Enter this code in the app to finish signing up:',
          notification.code,
          'It works once, for 10 minutes. Don’t share it with anyone. If you did not sign up, ignore this email.',
        ],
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
  const { subject, paragraphs } = wordingFor(notification);
  const htmlParts = paragraphs.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`);
  const content = { subject, text: paragraphs.join('\n\n'), html: htmlParts.join('\n') };
  return content;
}

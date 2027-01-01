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
    case 'reset-password':
      return {
        subject: 'Reset your CineZone password',
        paragraphs: [
          'Enter this code in the app to choose a new password:',
          notification.code,
          'It works once, for 10 minutes. Don’t share it with anyone. If you did not ask for it, ignore this email and your password stays the same.',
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

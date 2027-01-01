export type Role = 'moviegoer' | 'admin' | 'usher';

export interface EmailConfirmation {
  /** Only the hash is kept, so a leaked database holds no working codes. */
  codeHash: string;
  attemptsLeft: number;
  expiresAt: Date;
}

export interface User {
  id: string;
  email: string;
  passwordHash: string;
  role: Role;
  /** The code waiting to be entered, or null once the email is confirmed. */
  emailConfirmation: EmailConfirmation | null;
  createdAt: Date;
}

/** One inbox is one account, however its address is typed. */
export function normalizeEmail(email: string): string {
  const normalized = email.trim().toLowerCase();
  return normalized;
}

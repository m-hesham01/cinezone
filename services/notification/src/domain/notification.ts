export interface Recipient {
  userId: string;
  email: string;
}

/** What people are told, whatever channel it goes through. */
export type Notification = { kind: 'confirm-email' | 'reset-password'; code: string };

import { z } from 'zod';
import { CODE_LENGTH } from '../domain/confirmation-code';
import { MAX_EMAIL_LENGTH, MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from './limits';

const CODE = new RegExp(`^\\d{${CODE_LENGTH}}$`);

export const email = z.email().max(MAX_EMAIL_LENGTH).meta({ example: 'layla@example.com' });
export const code = z.string().regex(CODE).meta({ example: '042815' });
export const newPassword = z.string().min(MIN_PASSWORD_LENGTH).max(MAX_PASSWORD_LENGTH);

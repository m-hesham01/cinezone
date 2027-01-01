import { defineRoute } from '@cinezone/http';
import { z } from 'zod';

export const API_PATH = '/api/v1';

export const health = defineRoute({
  method: 'get',
  path: '/health',
  group: 'Status',
  summary: 'Check whether CineZone is up',
  answers: {
    200: { description: 'Everything is up.', body: z.object({ status: z.literal('ok') }) },
    503: {
      description: 'Something is down. It never says what.',
      body: z.object({ status: z.literal('degraded') }),
    },
  },
});

/** What the gateway lets through, and to which service. Nothing else gets past it. */
export const FORWARDED_ROUTES = [
  { service: 'identity', method: 'post', path: '/auth/register' },
  { service: 'identity', method: 'post', path: '/auth/confirm-email' },
  { service: 'identity', method: 'post', path: '/auth/login' },
] as const;

export type ForwardedService = (typeof FORWARDED_ROUTES)[number]['service'];

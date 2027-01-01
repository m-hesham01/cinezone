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

export type ForwardedService = 'identity';

export interface ForwardedRoute {
  service: ForwardedService;
  method: 'get' | 'post';
  path: string;
  /** Cookies stay behind unless a route asks for them, so no other service ever sees one. */
  needsCookie?: boolean;
}

/** What the gateway lets through, and to which service. Nothing else gets past it. */
export const FORWARDED_ROUTES: readonly ForwardedRoute[] = [
  { service: 'identity', method: 'post', path: '/auth/register' },
  { service: 'identity', method: 'post', path: '/auth/confirm-email' },
  { service: 'identity', method: 'post', path: '/auth/password-reset' },
  { service: 'identity', method: 'post', path: '/auth/password-reset/confirm' },
  { service: 'identity', method: 'post', path: '/auth/login' },
  { service: 'identity', method: 'post', path: '/auth/refresh', needsCookie: true },
  { service: 'identity', method: 'post', path: '/auth/logout', needsCookie: true },
];

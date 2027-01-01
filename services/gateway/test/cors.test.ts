import express from 'express';
import request from 'supertest';
import { allowOrigins } from '../src/http/cors';

const OURS = 'https://app.cinezone.test';
const app = express().use(allowOrigins([OURS]));
const askToPost = (origin: string) =>
  request(app)
    .options('/api/v1/auth/register')
    .set('Origin', origin)
    .set('Access-Control-Request-Method', 'POST');

it('lets our own pages send JSON', async () => {
  const response = await askToPost(OURS);

  expect(response.status).toBe(204);
  expect(response.headers['access-control-allow-origin']).toBe(OURS);
  expect(response.headers['access-control-allow-credentials']).toBe('true');
  expect(response.headers['access-control-allow-headers']).toBe('Content-Type');
});

it('allows nothing to pages from anywhere else', async () => {
  const response = await askToPost('https://elsewhere.test');

  expect(response.status).toBe(404);
  expect(response.headers).not.toHaveProperty('access-control-allow-origin');
  expect(response.headers).not.toHaveProperty('access-control-allow-credentials');
  expect(response.headers).not.toHaveProperty('access-control-allow-headers');
});

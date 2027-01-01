import request from 'supertest';
import { createApp } from '../src/http/app';

describe('GET /health', () => {
  it('answers ok without revealing the framework', async () => {
    const response = await request(createApp({ error: jest.fn() })).get('/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
    expect(response.headers).not.toHaveProperty('x-powered-by');
  });
});

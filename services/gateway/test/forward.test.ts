import { createServer, type IncomingHttpHeaders, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { text } from 'node:stream/consumers';
import request from 'supertest';
import { CheckHealth } from '../src/application/check-health';
import { createApp } from '../src/http/app';
import { HttpServiceClient } from '../src/infrastructure/http-service-client';

const problem = '{"code":"INVALID_REQUEST"}';
let identity: Server;
let received: { method?: string; url?: string; headers: IncomingHttpHeaders; body: string };

function createGateway() {
  const { port } = identity.address() as AddressInfo;
  return createApp({
    checkHealth: new CheckHealth([]),
    services: { identity: new HttpServiceClient(`http://127.0.0.1:${port}`, 1000) },
    logger: { error: jest.fn() },
    webOrigins: [],
  });
}

beforeAll(async () => {
  identity = createServer(async (req, res) => {
    received = { method: req.method, url: req.url, headers: req.headers, body: await text(req) };
    const headers = {
      'Content-Type': 'application/problem+json',
      'Set-Cookie': 'refresh_token=secret; HttpOnly',
      'X-Internal': 'identity-1',
    };
    res.writeHead(400, headers).end(problem);
  });
  await new Promise<void>((resolve) => identity.listen(0, '127.0.0.1', resolve));
});

afterAll(() => new Promise((resolve) => identity.close(resolve)));

describe('forwarding to a service', () => {
  it('passes the body on and the answer back, with its own request ID', async () => {
    const response = await request(createGateway())
      .post('/api/v1/auth/register')
      .set({ 'X-Request-Id': 'made-up', 'X-User-Id': 'made-up' })
      .send({ email: 'layla@example.com' });

    expect(received).toMatchObject({ method: 'POST', url: '/auth/register' });
    expect(JSON.parse(received.body)).toEqual({ email: 'layla@example.com' });
    expect(received.headers['x-request-id']).toBe(response.headers['x-request-id']);
    expect(received.headers).not.toHaveProperty('x-user-id');
    expect(response.status).toBe(400);
    expect(response.type).toBe('application/problem+json');
    expect(response.text).toBe(problem);
    expect(response.headers['set-cookie']).toEqual(['refresh_token=secret; HttpOnly']);
    expect(response.headers).not.toHaveProperty('x-internal');
  });

  it('only passes cookies to the routes that need them', async () => {
    const send = (path: string) =>
      request(createGateway()).post(`/api/v1${path}`).set('Cookie', 'refresh_token=x').send({});
    await send('/auth/refresh');
    expect(received.headers.cookie).toBe('refresh_token=x');

    await send('/auth/register');
    expect(received.headers).not.toHaveProperty('cookie');
  });

  it('answers a generic error when the service is down', async () => {
    const gateway = createGateway();
    const { port } = identity.address() as AddressInfo;
    await new Promise((resolve) => identity.close(resolve));
    const response = await request(gateway).post('/api/v1/auth/register').send({});
    await new Promise<void>((resolve) => identity.listen(port, '127.0.0.1', resolve));

    expect(response.status).toBe(500);
    expect(response.text).not.toContain('127.0.0.1');
  });
});

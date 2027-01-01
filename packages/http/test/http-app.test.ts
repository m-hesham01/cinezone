import { Router } from 'express';
import request from 'supertest';
import { z } from 'zod';
import { createHttpApp, notFound, readRequest } from '../src';

const REQUEST_ID = '3f2c8a52-7f0e-4c39-9d5e-0b1f5f6f7a11';
const logger = { error: jest.fn() };
const signIn = jest.fn();

function createProbe(requestIds: 'generated' | 'forwarded' = 'generated') {
  const routes = Router();
  routes.post('/sign-in', (req, res) => {
    const { body } = readRequest(req, { body: { email: z.email() } });
    signIn(body.email);
    res.json({ ok: true });
  });
  routes.get('/items/:id', (req, res) => {
    const input = readRequest(req, {
      params: { id: z.uuid() },
      query: { q: z.string().optional() },
    });
    res.json(input);
  });
  routes.get('/crash', () => {
    throw new Error('connect ECONNREFUSED mongo.internal:27017');
  });
  routes.get('/hidden', () => {
    throw notFound();
  });
  const app = request(createHttpApp({ logger, requestIds, routes }));
  return app;
}

beforeEach(() => jest.clearAllMocks());

describe('input', () => {
  it('accepts a valid request', async () => {
    const response = await createProbe().post('/sign-in').send({ email: 'layla@example.com' });
    expect(response.status).toBe(200);
    expect(signIn).toHaveBeenCalledWith('layla@example.com');
  });

  it.each([
    ['a query operator instead of text', { email: { $ne: null } }],
    ['an operator key', { email: 'layla@example.com', $where: '1' }],
    ['a dotted key', { email: 'layla@example.com', 'role.name': 'admin' }],
    ['an unknown field', { email: 'layla@example.com', role: 'admin' }],
    ['no body', undefined],
  ])('refuses %s with a generic 400', async (_name, body) => {
    const response = await createProbe().post('/sign-in').send(body);
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      code: 'INVALID_REQUEST',
      title: 'The request is not valid.',
    });
    expect(signIn).not.toHaveBeenCalled();
  });

  it.each([
    '/items/1',
    `/items/${REQUEST_ID}?q[$ne]=x`,
    `/items/${REQUEST_ID}?other=1`,
    '/items/%E0',
  ])('refuses the path or query in %s', async (path) => {
    const response = await createProbe().get(path);
    expect(response.status).toBe(400);
  });

  it('refuses broken JSON and oversized bodies without echoing them', async () => {
    const broken = await createProbe().post('/sign-in').type('json').send('{"email":');
    const large = await createProbe()
      .post('/sign-in')
      .send({ email: 'a'.repeat(200_000) });
    expect(broken.body).toMatchObject({ status: 400, code: 'INVALID_REQUEST' });
    expect(large.body).toMatchObject({ status: 413, code: 'PAYLOAD_TOO_LARGE' });
  });
});

describe('errors', () => {
  it('hides what went wrong, and logs it with the request ID', async () => {
    const response = await createProbe().get('/crash');
    const requestId = response.headers['x-request-id'];
    expect(response.type).toBe('application/problem+json');
    expect(JSON.parse(response.text)).toEqual({
      type: 'about:blank',
      title: 'Something went wrong. Please try again.',
      status: 500,
      code: 'INTERNAL_ERROR',
      instance: `urn:uuid:${requestId}`,
    });
    expect(logger.error).toHaveBeenCalledWith(
      expect.objectContaining({ requestId, err: expect.any(Error) }),
      'request failed',
    );
  });

  it('answers a hidden route exactly like one that does not exist', async () => {
    const answers = await Promise.all(
      ['/hidden', '/nowhere'].map((path) =>
        createProbe('forwarded').get(path).set('X-Request-Id', REQUEST_ID),
      ),
    );
    const [hidden, missing] = answers.map(({ status, text }) => ({ status, text }));
    expect(hidden).toEqual(missing);
    expect(hidden?.status).toBe(404);
  });
});

describe('headers', () => {
  it.each(['/hidden', '/crash', '/nowhere', `/items/${REQUEST_ID}`])(
    'protects %s',
    async (path) => {
      const { headers } = await createProbe().get(path);
      expect(headers['strict-transport-security']).toMatch(/max-age=\d{8}/);
      expect(headers['content-security-policy']).toBe("default-src 'none';frame-ancestors 'none'");
      expect(headers['x-content-type-options']).toBe('nosniff');
      expect(headers['x-frame-options']).toBe('DENY');
      expect(headers).not.toHaveProperty('x-powered-by');
    },
  );

  it('keeps only a well-formed forwarded request ID', async () => {
    const send = (source: 'generated' | 'forwarded', id: string) =>
      createProbe(source).get('/nowhere').set('X-Request-Id', id);
    const kept = await send('forwarded', REQUEST_ID);
    const malformed = await send('forwarded', 'fake log line');
    const fromClient = await send('generated', REQUEST_ID);
    expect(kept.headers['x-request-id']).toBe(REQUEST_ID);
    expect(malformed.headers['x-request-id']).not.toBe('fake log line');
    expect(fromClient.headers['x-request-id']).not.toBe(REQUEST_ID);
  });
});

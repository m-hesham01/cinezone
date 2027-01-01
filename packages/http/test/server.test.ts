import { once } from 'node:events';
import { createServer, type AddressInfo } from 'node:net';
import express, { Router } from 'express';
import request from 'supertest';
import { addHealthRoute, startServer } from '../src';

async function findFreePort() {
  const probe = createServer().listen(0);
  await once(probe, 'listening');
  const { port } = probe.address() as AddressInfo;
  probe.close();
  await once(probe, 'close');
  return port;
}

describe('startServer', () => {
  it('answers the request it has before closing the rest and ending', async () => {
    const steps: string[] = [];
    const exited = new Promise((resolve) => {
      jest.spyOn(process, 'exit').mockImplementation(((code: number) => resolve(code)) as never);
    });
    let answer = () => {};
    const received = new Promise<void>((resolve) => {
      answer = resolve;
    });
    let finish = () => {};
    const app = express().get('/slow', (_req, res) => {
      finish = () => res.send('done');
      answer();
    });
    const port = await findFreePort();
    const close = async () => void steps.push('closed');
    startServer({ app, port, logger: { info: jest.fn(), error: jest.fn() }, close });

    const response = fetch(`http://127.0.0.1:${port}/slow`).then(async (slow) => {
      steps.push(await slow.text());
    });
    await received;
    process.emit('SIGTERM');
    await expect(fetch(`http://127.0.0.1:${port}/slow`)).rejects.toThrow();
    finish();
    await response;

    expect(await exited).toBe(0);
    expect(steps).toEqual(['done', 'closed']);
  });
});

describe('addHealthRoute', () => {
  it.each([
    ['ok', 200, async () => {}],
    ['degraded', 503, () => Promise.reject(new Error('mongo.internal is down'))],
    ['degraded', 503, () => new Promise(() => {})],
  ])('answers %s with %i, and never why', async (status, httpStatus, check) => {
    const routes = Router();
    addHealthRoute(routes, { check, timeoutMs: 50 });
    const response = await request(express().use(routes)).get('/health');

    expect(response.status).toBe(httpStatus);
    expect(response.body).toEqual({ status });
  });

  it('runs one check at a time, however many ask', async () => {
    const check = jest.fn(() => new Promise(() => {}));
    const routes = Router();
    addHealthRoute(routes, { check, timeoutMs: 50 });
    const app = express().use(routes);
    await Promise.all([1, 2, 3].map(() => request(app).get('/health')));

    expect(check).toHaveBeenCalledTimes(1);
  });
});

import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import request from 'supertest';
import { CheckHealth } from '../src/application/check-health';
import { createApp } from '../src/http/app';
import { HttpServiceProbe } from '../src/infrastructure/http-service-probe';

const TIMEOUT_MS = 100;
const WEB_ORIGIN = 'https://app.cinezone.test';

describe('GET /api/v1/health', () => {
  let service: Server;
  let serviceUrl: string;
  let answer: 'ok' | 'error' | 'never';

  beforeEach(async () => {
    service = createServer((_req, res) => {
      if (answer === 'never') return;
      res.statusCode = answer === 'ok' ? 200 : 500;
      res.end();
    });
    await new Promise<void>((resolve) => service.listen(0, '127.0.0.1', resolve));
    const { port } = service.address() as AddressInfo;
    serviceUrl = `http://127.0.0.1:${port}`;
  });

  afterEach(async () => {
    service.closeAllConnections();
    await new Promise((resolve) => service.close(resolve));
  });

  function callGateway() {
    const probe = new HttpServiceProbe(serviceUrl, TIMEOUT_MS);
    const checkHealth = new CheckHealth([probe]);
    const app = createApp({
      services: { identity: { send: jest.fn() } },
      checkHealth,
      logger: { error: jest.fn() },
      webOrigins: [WEB_ORIGIN],
    });
    const response = request(app).get('/api/v1/health');
    return response;
  }

  it('is ok when the service behind it is up', async () => {
    answer = 'ok';
    const response = await callGateway();
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
    expect(response.headers).not.toHaveProperty('x-powered-by');
  });

  it.each(['error', 'never'] as const)(
    'is degraded, without naming the service, when it answers: %s',
    async (serviceAnswer) => {
      answer = serviceAnswer;
      const response = await callGateway();
      expect(response.status).toBe(503);
      expect(response.body).toEqual({ status: 'degraded' });
    },
  );

  it('lets only the CineZone web app read answers in a browser', async () => {
    answer = 'ok';
    const own = await callGateway().set('Origin', WEB_ORIGIN);
    const other = await callGateway().set('Origin', 'https://evil.test');
    expect(own.headers['access-control-allow-origin']).toBe(WEB_ORIGIN);
    expect(other.headers).not.toHaveProperty('access-control-allow-origin');
  });
});

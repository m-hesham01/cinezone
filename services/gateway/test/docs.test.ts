import request from 'supertest';
import { openApi } from '../scripts/open-api';
import { CheckHealth } from '../src/application/check-health';
import { createApp } from '../src/http/app';
import committed from '../src/openapi.json';

const app = createApp({
  services: { identity: { send: jest.fn() } },
  checkHealth: new CheckHealth([]),
  logger: { error: jest.fn() },
  webOrigins: [],
});

it('has API docs that match the code; if not, run `pnpm openapi` and commit the result', () => {
  expect(committed).toEqual(JSON.parse(JSON.stringify(openApi)));
});

describe('GET /docs', () => {
  it('serves a page that may run no scripts but its own', async () => {
    const { status, type, headers } = await request(app).get('/docs');

    expect(status).toBe(200);
    expect(type).toBe('text/html');
    expect(headers['content-security-policy']).toContain("script-src 'self';");
    expect(headers['content-security-policy']).not.toContain('unsafe');
  });

  it('serves every file the page asks for', async () => {
    const page = await request(app).get('/docs');
    const files = [...page.text.matchAll(/(?:src|href)="([^"]+)"/g)].map(([, file]) => file ?? '');
    const answers = await Promise.all(files.map((file) => request(app).get(file)));

    expect(files).toHaveLength(3);
    expect(answers.map(({ status }) => status)).toEqual([200, 200, 200]);
  });

  it('serves the description, and nothing else from the package', async () => {
    const description = await request(app).get('/docs/openapi.json');
    const other = await request(app).get('/docs/package.json');

    expect(description.body).toEqual(committed);
    expect(other.status).toBe(404);
  });
});

import assert from 'node:assert/strict';
import { Then, When } from '@cucumber/cucumber';

const API_URL = process.env.API_URL ?? 'http://localhost:4000';

interface SecurityWorld {
  response: Response;
}

When('anyone asks the gateway for {string}', async function (this: SecurityWorld, path: string) {
  this.response = await fetch(`${API_URL}${path}`);
});

Then('the response carries the security headers', function (this: SecurityWorld) {
  const { headers } = this.response;
  assert.match(headers.get('strict-transport-security') ?? '', /max-age=/);
  assert.match(headers.get('content-security-policy') ?? '', /frame-ancestors 'none'/);
  assert.equal(headers.get('x-content-type-options'), 'nosniff');
  assert.equal(headers.get('x-frame-options'), 'DENY');
});

Then("it doesn't say which framework sent it", function (this: SecurityWorld) {
  assert.equal(this.response.headers.get('x-powered-by'), null);
});

Then('the answer is a generic 404 with the request ID', async function (this: SecurityWorld) {
  const body: unknown = await this.response.json();
  assert.equal(this.response.status, 404);
  assert.deepEqual(body, {
    type: 'about:blank',
    title: 'Not found.',
    status: 404,
    code: 'NOT_FOUND',
    instance: `urn:uuid:${this.response.headers.get('x-request-id')}`,
  });
});

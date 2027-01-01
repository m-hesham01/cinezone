import assert from 'node:assert/strict';
import { Then, When } from '@cucumber/cucumber';

const API_URL = process.env.API_URL ?? 'http://localhost:4000';

interface HealthWorld {
  response: Response;
}

When('anyone asks the gateway for its health', async function (this: HealthWorld) {
  this.response = await fetch(`${API_URL}/api/v1/health`);
});

Then(
  'the answer is {int} with the status {string}',
  async function (this: HealthWorld, httpStatus: number, status: string) {
    const body: unknown = await this.response.json();
    assert.equal(this.response.status, httpStatus);
    assert.deepEqual(body, { status });
  },
);

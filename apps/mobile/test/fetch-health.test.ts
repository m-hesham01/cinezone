import { fetchHealth } from '../src/fetch-health';

describe('fetchHealth', () => {
  const fetchMock = jest.spyOn(globalThis, 'fetch');

  afterAll(() => fetchMock.mockRestore());

  it.each([
    [200, 'ok'],
    [503, 'degraded'],
  ])('reads the gateway status from a %i answer', async (httpStatus, status) => {
    fetchMock.mockResolvedValueOnce(Response.json({ status }, { status: httpStatus }));

    const health = await fetchHealth('http://gateway.test');

    expect(health).toEqual({ status });
    expect(fetchMock.mock.lastCall?.[0]).toBe('http://gateway.test/api/v1/health');
  });

  it('refuses an answer that is not a health check', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ hello: 'world' }));

    await expect(fetchHealth('http://gateway.test')).rejects.toThrow();
  });
});

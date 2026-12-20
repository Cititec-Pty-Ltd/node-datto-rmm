/**
 * A nextPageUrl returned by the API is only followed on the configured API
 * origin, so the bearer token is never sent to another host.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { HttpClient } from '../../src/http.js';
import type { AuthManager } from '../../src/auth.js';
import { RateLimiter } from '../../src/rate-limiter.js';
import { PaginatedIterable } from '../../src/pagination.js';
import { DattoRmmError } from '../../src/errors.js';
import { DEFAULT_RATE_LIMIT_CONFIG, type ResolvedConfig } from '../../src/config.js';

const BASE_URL = 'https://merlot-api.centrastage.net';

function makeClient(apiUrl: string = BASE_URL): HttpClient {
  const config: ResolvedConfig = {
    apiUrl,
    apiKey: 'test-api-key',
    apiSecretKey: 'test-api-secret',
    timestamps: 'date',
    rateLimit: { ...DEFAULT_RATE_LIMIT_CONFIG },
  };
  const auth = {
    getToken: vi.fn().mockResolvedValue('test-token'),
    refreshToken: vi.fn().mockResolvedValue('test-token'),
  } as unknown as AuthManager;
  return new HttpClient(config, auth, new RateLimiter(config.rateLimit));
}

function page(items: unknown[], nextPageUrl: string | null): Response {
  return new Response(JSON.stringify({ pageDetails: { count: items.length, nextPageUrl }, sites: items }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

/** URLs fetched, with the Authorization header each one carried. */
function fetched(): { url: string; authorization: string | undefined }[] {
  return vi.mocked(fetch).mock.calls.map(([url, init]) => ({
    url: String(url),
    authorization: (init?.headers as Record<string, string> | undefined)?.['Authorization'],
  }));
}

describe('pagination URL origin check', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('follows a nextPageUrl on the configured origin', async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(page([{ uid: 'a' }], `${BASE_URL}/api/v2/account/sites?page=2&max=1`))
      .mockResolvedValueOnce(page([{ uid: 'b' }], null));

    const items = await new PaginatedIterable(makeClient(), `${BASE_URL}/api/v2/account/sites?max=1`, 'sites').toArray();

    expect(items).toEqual([{ uid: 'a' }, { uid: 'b' }]);
    expect(fetched().map(f => f.url)).toEqual([
      `${BASE_URL}/api/v2/account/sites?max=1`,
      `${BASE_URL}/api/v2/account/sites?page=2&max=1`,
    ]);
  });

  it.each([
    ['another host', 'https://example.invalid/api/v2/account/sites?page=2'],
    ['a look-alike host', 'https://merlot-api.centrastage.net.example.invalid/api/v2/account/sites?page=2'],
    ['the host as userinfo', 'https://merlot-api.centrastage.net@example.invalid/api/v2/account/sites?page=2'],
    ['another port', 'https://merlot-api.centrastage.net:8443/api/v2/account/sites?page=2'],
    ['another platform', 'https://concord-api.centrastage.net/api/v2/account/sites?page=2'],
    ['plain http on another host', 'http://example.invalid/api/v2/account/sites?page=2'],
    ['a protocol-relative URL', '//example.invalid/api/v2/account/sites?page=2'],
    ['a non-http scheme', 'file:///etc/hosts'],
  ])('refuses a nextPageUrl on %s and sends it nothing', async (_name, nextPageUrl) => {
    vi.mocked(fetch).mockResolvedValueOnce(page([{ uid: 'a' }], nextPageUrl));

    const iterable = new PaginatedIterable(makeClient(), `${BASE_URL}/api/v2/account/sites`, 'sites');
    const error = await iterable.toArray().catch((e: unknown) => e);

    expect(error).toBeInstanceOf(DattoRmmError);
    expect((error as Error).message).toMatch(/Refusing to follow a pagination URL/);
    // Only the first page was requested: the token went nowhere else.
    expect(fetched()).toEqual([{ url: `${BASE_URL}/api/v2/account/sites`, authorization: 'Bearer test-token' }]);
  });

  it('refuses a foreign URL passed straight to requestUrl', async () => {
    await expect(makeClient().requestUrl('https://example.invalid/api/v2/account')).rejects.toThrow(
      /outside the configured API origin https:\/\/merlot-api\.centrastage\.net/
    );
    expect(fetch).not.toHaveBeenCalled();
  });

  it('follows a plain-http URL for the same host over https instead', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(page([], null));

    await makeClient().requestUrl('http://merlot-api.centrastage.net/api/v2/account/sites?page=2');

    expect(fetched().map(f => f.url)).toEqual([`${BASE_URL}/api/v2/account/sites?page=2`]);
  });

  it('resolves a relative URL against the API URL', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(page([], null));

    await makeClient().requestUrl('/api/v2/account/sites?page=2');

    expect(fetched().map(f => f.url)).toEqual([`${BASE_URL}/api/v2/account/sites?page=2`]);
  });

  it('compares the whole origin when the API URL has a port', async () => {
    const client = makeClient('https://rmm.example.test:8443');
    vi.mocked(fetch).mockResolvedValueOnce(page([], null));

    await client.requestUrl('https://rmm.example.test:8443/api/v2/account/sites?page=2');
    await expect(client.requestUrl('https://rmm.example.test/api/v2/account/sites?page=2')).rejects.toThrow(
      /Refusing to follow/
    );

    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

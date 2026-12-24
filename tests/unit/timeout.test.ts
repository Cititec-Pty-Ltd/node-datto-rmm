/**
 * Request timeout tests: every fetch carries AbortSignal.timeout(timeoutMs),
 * a timed-out request is reported and never retried, and timeoutMs is
 * configurable (default 30 s).
 */

import { describe, it, expect, vi, afterEach } from 'vitest';
import { http, HttpResponse, delay } from 'msw';
import { server } from '../mocks/server.js';
import { HttpClient } from '../../src/http.js';
import { AuthManager } from '../../src/auth.js';
import { RateLimiter } from '../../src/rate-limiter.js';
import { DattoRmmClient } from '../../src/client.js';
import {
  DattoRmmAuthenticationError,
  DattoRmmError,
  DattoRmmIpBlockedError,
  DattoRmmRateLimitError,
  DattoRmmTimeoutError,
} from '../../src/errors.js';
import {
  DEFAULT_RATE_LIMIT_CONFIG,
  DEFAULT_TIMEOUT_MS,
  resolveConfig,
  type ResolvedConfig,
} from '../../src/config.js';

const BASE_URL = 'https://merlot-api.centrastage.net';

function makeConfig(timeoutMs?: number): ResolvedConfig {
  return {
    apiUrl: BASE_URL,
    apiKey: 'test-api-key',
    apiSecretKey: 'test-api-secret',
    timestamps: 'date',
    rateLimit: { ...DEFAULT_RATE_LIMIT_CONFIG },
    ...(timeoutMs === undefined ? {} : { timeoutMs }),
  };
}

function makeHttpClient(config: ResolvedConfig): HttpClient {
  const auth = {
    getToken: vi.fn().mockResolvedValue('test-token'),
    refreshToken: vi.fn().mockResolvedValue('test-token'),
  } as unknown as AuthManager;
  return new HttpClient(config, auth, new RateLimiter(config.rateLimit));
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('timeoutMs configuration', () => {
  it('defaults to 30 seconds', () => {
    expect(DEFAULT_TIMEOUT_MS).toBe(30_000);
    expect(resolveConfig({ apiKey: 'k', apiSecretKey: 's', platform: 'merlot' }).timeoutMs).toBe(30_000);
  });

  it('accepts the largest value Node timers handle', () => {
    expect(resolveConfig({ apiKey: 'k', apiSecretKey: 's', platform: 'merlot', timeoutMs: 2_147_483_647 }).timeoutMs).toBe(2_147_483_647);
  });

  it('uses a custom value', () => {
    expect(resolveConfig({ apiKey: 'k', apiSecretKey: 's', platform: 'merlot', timeoutMs: 5000 }).timeoutMs).toBe(
      5000
    );
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY, 1.5, 2_147_483_648, 4_294_967_296])('rejects %s', timeoutMs => {
    expect(() => resolveConfig({ apiKey: 'k', apiSecretKey: 's', platform: 'merlot', timeoutMs })).toThrow(
      /timeoutMs/
    );
  });
});

describe('HttpClient request timeout', () => {
  it('passes AbortSignal.timeout with the default when timeoutMs is not set', async () => {
    const spy = vi.spyOn(AbortSignal, 'timeout');
    let signalled = false;
    server.use(
      http.get(`${BASE_URL}/api/v2/account`, ({ request }) => {
        signalled = request.signal instanceof AbortSignal;
        return HttpResponse.json({ uid: 'abc' });
      })
    );

    await makeHttpClient(makeConfig()).request('/account');

    expect(spy).toHaveBeenCalledWith(30_000);
    expect(signalled).toBe(true);
  });

  it('passes the configured timeout', async () => {
    const spy = vi.spyOn(AbortSignal, 'timeout');
    server.use(http.get(`${BASE_URL}/api/v2/account`, () => HttpResponse.json({ uid: 'abc' })));

    await makeHttpClient(makeConfig(1234)).request('/account');

    expect(spy).toHaveBeenCalledWith(1234);
  });

  it('fails a GET that gets no answer in time with DattoRmmTimeoutError, without retrying', async () => {
    let requests = 0;
    server.use(
      http.get(`${BASE_URL}/api/v2/account/sites`, async () => {
        requests++;
        await delay(2000);
        return HttpResponse.json({ sites: [] });
      })
    );

    const error = await makeHttpClient(makeConfig(50))
      .request('/account/sites', { params: { page: 2 } })
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(DattoRmmTimeoutError);
    expect(error).toBeInstanceOf(DattoRmmError);
    expect((error as DattoRmmTimeoutError).timeoutMs).toBe(50);
    expect((error as DattoRmmTimeoutError).statusCode).toBe(0);
    expect((error as Error).message).toBe('Datto RMM GET /api/v2/account/sites timed out after 50 ms. Not retried.');
    expect(requests).toBe(1);
  });

  it('says the outcome is unknown when a write times out, and does not send it again', async () => {
    let requests = 0;
    server.use(
      http.put(`${BASE_URL}/api/v2/device/device-1/quickjob`, async () => {
        requests++;
        await delay(2000);
        return HttpResponse.json({});
      })
    );

    const error = await makeHttpClient(makeConfig(50))
      .request('/device/device-1/quickjob', { method: 'PUT', body: { jobName: 'x' } })
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(DattoRmmTimeoutError);
    expect((error as Error).message).toMatch(/Not retried/);
    expect((error as Error).message).toMatch(/Outcome unknown/);
    expect((error as Error).message).toMatch(/Check in Datto RMM before retrying/);
    expect(requests).toBe(1);
  });

  it('covers a response body that never finishes', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init?: RequestInit) => {
        const signal = init?.signal as AbortSignal;
        const stalled = new ReadableStream<Uint8Array>({
          start(controller) {
            signal.addEventListener('abort', () => controller.error(signal.reason), { once: true });
          },
        });
        return new Response(stalled, { status: 200, headers: { 'content-type': 'application/json' } });
      })
    );
    try {
      await expect(makeHttpClient(makeConfig(50)).request('/account')).rejects.toBeInstanceOf(
        DattoRmmTimeoutError
      );
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('applies through the public client option', async () => {
    server.use(
      http.get(`${BASE_URL}/api/v2/account`, async () => {
        await delay(2000);
        return HttpResponse.json({});
      })
    );
    const client = new DattoRmmClient({
      apiKey: 'test-api-key',
      apiSecretKey: 'test-api-secret',
      platform: 'merlot',
      timeoutMs: 50,
    });

    await expect(client.account.get()).rejects.toBeInstanceOf(DattoRmmTimeoutError);
  });
});

describe('AuthManager token request timeout', () => {
  it('passes AbortSignal.timeout with the configured value', async () => {
    const spy = vi.spyOn(AbortSignal, 'timeout');

    await new AuthManager(makeConfig(4321)).getToken();

    expect(spy).toHaveBeenCalledWith(4321);
  });

  it('fails with an authentication error that says the token request timed out', async () => {
    let requests = 0;
    server.use(
      http.post(`${BASE_URL}/auth/oauth/token`, async () => {
        requests++;
        await delay(2000);
        return HttpResponse.json({});
      })
    );

    const error = await new AuthManager(makeConfig(50)).getToken().catch((e: unknown) => e);

    expect(error).toBeInstanceOf(DattoRmmAuthenticationError);
    expect((error as Error).message).toBe('Failed to acquire token: the token request timed out after 50 ms');
    expect(requests).toBe(1);
  });
});

describe('rate-limit replies whose body never finishes', () => {
  const stubStalled = (replies: Array<{ status: number; headers?: Record<string, string> }>) => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const signal = init?.signal as AbortSignal;
      const { status, headers } = replies[fetchMock.mock.calls.length - 1] ?? { status: 500 };
      const stalled = new ReadableStream<Uint8Array>({
        start(controller) {
          signal.addEventListener('abort', () => controller.error(signal.reason), { once: true });
        },
      });
      return new Response(stalled, { status, headers });
    });
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  };

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('still reports a 429 with its Retry-After, then a 403 as the IP block, and refuses the next call locally', async () => {
    const fetchMock = stubStalled([{ status: 429, headers: { 'retry-after': '7' } }, { status: 403 }]);
    const client = makeHttpClient(makeConfig(50));

    const limited = await client.request('/account').catch((e: unknown) => e);
    expect(limited).toBeInstanceOf(DattoRmmRateLimitError);
    expect((limited as DattoRmmRateLimitError).retryAfter).toBe(7000);

    const blocked = await client.request('/account').catch((e: unknown) => e);
    expect(blocked).toBeInstanceOf(DattoRmmIpBlockedError);

    await expect(client.request('/account')).rejects.toBeInstanceOf(DattoRmmIpBlockedError);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('reports a stalled 403 without a recent 429 as a timeout', async () => {
    stubStalled([{ status: 403 }]);
    await expect(makeHttpClient(makeConfig(50)).request('/account')).rejects.toBeInstanceOf(DattoRmmTimeoutError);
  });
});

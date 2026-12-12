import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const { getToken } = vi.hoisted(() => ({
  getToken: vi.fn(),
}));

vi.mock('next-auth/jwt', () => ({ getToken }));
vi.mock('@/lib/logger', () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { middleware } from '@/middleware';

describe('middleware HTTPS redirect uses Host, never X-Forwarded-For', () => {
  const origAllowHttp = process.env.ALLOW_HTTP;

  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.ALLOW_HTTP;
    getToken.mockResolvedValue(null);
  });

  afterEach(() => {
    if (origAllowHttp === undefined) {
      delete process.env.ALLOW_HTTP;
    } else {
      process.env.ALLOW_HTTP = origAllowHttp;
    }
  });

  it('redirects to the Host header and ignores a spoofed X-Forwarded-For hostname', async () => {
    const req = new NextRequest('http://localhost:3000/login', {
      headers: {
        host: 'ogm.lan:3000',
        'x-forwarded-for': 'evil.example',
      },
    });
    const res = await middleware(req);
    expect(res.status).toBe(307);
    const location = res.headers.get('location');
    expect(location).toBeTruthy();
    const loc = new URL(location!);
    expect(loc.protocol).toBe('https:');
    expect(loc.host).toBe('ogm.lan:3000');
    expect(loc.hostname).not.toBe('evil.example');
    expect(location).not.toContain('evil.example');
  });

  it('does not redirect internal server-action calls to localhost', async () => {
    const req = new NextRequest('http://localhost:3000/api/account/update-profile', {
      method: 'PUT',
      headers: { host: 'localhost:3000' },
    });
    const res = await middleware(req);
    expect(res.status).not.toBe(307);
  });

  it('does not redirect calls to the INTERNAL_APP_URL host', async () => {
    const orig = process.env.INTERNAL_APP_URL;
    process.env.INTERNAL_APP_URL = 'http://app:3000';
    try {
      const req = new NextRequest('http://app:3000/api/account/update-profile', {
        method: 'PUT',
        headers: { host: 'app:3000' },
      });
      const res = await middleware(req);
      expect(res.status).not.toBe(307);
    } finally {
      if (orig === undefined) delete process.env.INTERNAL_APP_URL;
      else process.env.INTERNAL_APP_URL = orig;
    }
  });
});

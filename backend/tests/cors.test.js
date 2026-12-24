import { after, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import app from '../src/app.js';
import { DEFAULT_ALLOWED_ORIGINS, getAllowedOrigins } from '../src/config/corsConfig.js';

const VERCEL_ORIGIN = 'https://utg-lost-and-found.vercel.app';
const NETLIFY_ORIGIN = 'https://utg-lost-and-found-management-system.netlify.app';
const EVIL_ORIGIN = 'https://malicious-site.example.com';

describe('Backend CORS Configuration', () => {
  let server;
  let baseUrl;
  const originalClientOrigin = process.env.CLIENT_ORIGIN;

  beforeEach(() => {
    process.env.CLIENT_ORIGIN = `${VERCEL_ORIGIN}, ${NETLIFY_ORIGIN}/`;
  });

  after(async () => {
    if (originalClientOrigin === undefined) {
      delete process.env.CLIENT_ORIGIN;
    } else {
      process.env.CLIENT_ORIGIN = originalClientOrigin;
    }

    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('parses comma-separated origins, strips trailing slashes, ignores wildcards, and falls back safely', () => {
    assert.deepEqual(
      getAllowedOrigins(` ${VERCEL_ORIGIN}/ , ${NETLIFY_ORIGIN} , * , ${VERCEL_ORIGIN} `),
      [VERCEL_ORIGIN, NETLIFY_ORIGIN]
    );

    assert.deepEqual(getAllowedOrigins(''), DEFAULT_ALLOWED_ORIGINS);
    assert.deepEqual(getAllowedOrigins('*'), DEFAULT_ALLOWED_ORIGINS);
  });

  it('allows configured Vercel and Netlify origins on GET and preflight OPTIONS while rejecting unauthorized origins', async () => {
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    // 1. Allowed Vercel origin (actual GET)
    const vercelGet = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: VERCEL_ORIGIN },
    });
    assert.equal(vercelGet.status, 200);
    assert.equal(vercelGet.headers.get('access-control-allow-origin'), VERCEL_ORIGIN);
    assert.equal(vercelGet.headers.get('access-control-allow-credentials'), null);

    // 2. Allowed Netlify origin (actual GET)
    const netlifyGet = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: NETLIFY_ORIGIN },
    });
    assert.equal(netlifyGet.status, 200);
    assert.equal(netlifyGet.headers.get('access-control-allow-origin'), NETLIFY_ORIGIN);

    // 3. Allowed Netlify origin (CORS preflight OPTIONS)
    const netlifyPreflight = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'OPTIONS',
      headers: {
        Origin: NETLIFY_ORIGIN,
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'Content-Type,Authorization',
      },
    });
    assert.equal(netlifyPreflight.status, 204);
    assert.equal(netlifyPreflight.headers.get('access-control-allow-origin'), NETLIFY_ORIGIN);
    assert.match(netlifyPreflight.headers.get('access-control-allow-methods') || '', /POST/);

    // 4. Unauthorized origin must NOT receive Access-Control-Allow-Origin
    const evilGet = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: EVIL_ORIGIN },
    });
    assert.equal(evilGet.status, 200);
    assert.equal(evilGet.headers.get('access-control-allow-origin'), null);

    const evilPreflight = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'OPTIONS',
      headers: {
        Origin: EVIL_ORIGIN,
        'Access-Control-Request-Method': 'POST',
      },
    });
    assert.equal(evilPreflight.headers.get('access-control-allow-origin'), null);

    // 5. Non-browser request without Origin header still succeeds
    const noOriginGet = await fetch(`${baseUrl}/api/health`);
    assert.equal(noOriginGet.status, 200);
    assert.equal(noOriginGet.headers.get('access-control-allow-origin'), null);

    // 6. When CLIENT_ORIGIN is unset, defaults still allow localhost, Vercel, and Netlify
    delete process.env.CLIENT_ORIGIN;
    const fallbackVercel = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: VERCEL_ORIGIN },
    });
    assert.equal(fallbackVercel.headers.get('access-control-allow-origin'), VERCEL_ORIGIN);

    const fallbackNetlify = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: NETLIFY_ORIGIN },
    });
    assert.equal(fallbackNetlify.headers.get('access-control-allow-origin'), NETLIFY_ORIGIN);

    const fallbackEvil = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: EVIL_ORIGIN },
    });
    assert.equal(fallbackEvil.headers.get('access-control-allow-origin'), null);
  });
});

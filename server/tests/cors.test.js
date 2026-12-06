import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createCorsOptions, parseAllowedOrigins } from '../src/config/cors.js';

describe('CORS Configuration', () => {
  it('parses comma-separated origins and strips trailing slashes', () => {
    const origins = parseAllowedOrigins(
      'http://localhost:5173/, https://coderoom.vercel.app/ '
    );
    assert.deepEqual(origins, [
      'http://localhost:5173',
      'https://coderoom.vercel.app',
    ]);
  });

  it('allows matching origins and rejects unknown origins', (_, done) => {
    const opts = createCorsOptions('https://coderoom.vercel.app');
    opts.origin('https://coderoom.vercel.app', (err, allowed) => {
      assert.equal(err, null);
      assert.equal(allowed, true);

      opts.origin('https://evil.example.com', (err2) => {
        assert.ok(err2 instanceof Error);
        done();
      });
    });
  });
});

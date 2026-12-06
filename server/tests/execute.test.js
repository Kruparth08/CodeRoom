import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { createExecuteRouter } from '../src/routes/execute.js';

let server;
let baseUrl;

before(async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/execute', createExecuteRouter());
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

describe('Multi-Language Execute API', () => {
  it('executes Python code locally with stdin and returns stdout', async () => {
    const res = await fetch(`${baseUrl}/api/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        language: 'python',
        code: 'n = int(input())\nprint(n * 2)',
        stdin: '21\n',
      }),
    });

    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'success');
    assert.equal(body.logs[0].level, 'log');
    assert.equal(body.logs[0].text.trim(), '42');
  });

  it('executes TypeScript code locally via Node', async () => {
    const res = await fetch(`${baseUrl}/api/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        language: 'typescript',
        code: 'const msg: string = "Hello TS"; console.log(msg);',
      }),
    });

    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'success');
    assert.equal(body.logs[0].text.trim(), 'Hello TS');
  });

  it('returns error status when Python code has a syntax/runtime error', async () => {
    const res = await fetch(`${baseUrl}/api/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        language: 'python',
        code: 'print(undefined_variable)',
      }),
    });

    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'error');
    assert.equal(body.logs[0].level, 'error');
    assert.ok(body.logs[0].text.includes('NameError'));
  });

  it('rejects unsupported languages and empty code', async () => {
    const emptyRes = await fetch(`${baseUrl}/api/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language: 'python', code: '   ' }),
    });
    assert.equal(emptyRes.status, 400);

    const badLangRes = await fetch(`${baseUrl}/api/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language: 'ruby', code: 'puts 1' }),
    });
    assert.equal(badLangRes.status, 400);
  });
});

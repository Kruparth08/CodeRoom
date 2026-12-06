import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/app.js';

let server;
let baseUrl;

before(async () => {
  const app = createApp();
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

describe('Auth & Interview History API', () => {
  it('registers, logs in, fetches /me, and tracks room history', async () => {
    const email = `interviewer_${Date.now()}@example.com`;
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Alex',
        email,
        password: 'password123',
      }),
    });
    assert.equal(regRes.status, 201);
    const regBody = await regRes.json();
    assert.ok(regBody.token);
    assert.equal(regBody.user.name, 'Alex');
    assert.equal(regBody.user.email, email);

    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${regBody.token}` },
    });
    assert.equal(meRes.status, 200);
    const meBody = await meRes.json();
    assert.equal(meBody.user.email, email);

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: 'password123' }),
    });
    assert.equal(loginRes.status, 200);
    const loginBody = await loginRes.json();
    assert.ok(loginBody.token);

    // Create a room while authenticated
    const createRes = await fetch(`${baseUrl}/api/rooms`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${loginBody.token}`,
      },
      body: JSON.stringify({
        title: 'System Design Round',
        language: 'javascript',
      }),
    });
    assert.equal(createRes.status, 201);
    const { room } = await createRes.json();
    assert.equal(room.ownerId, regBody.user.id);

    // Fetch history
    const listRes = await fetch(`${baseUrl}/api/rooms`, {
      headers: { Authorization: `Bearer ${loginBody.token}` },
    });
    assert.equal(listRes.status, 200);
    const listBody = await listRes.json();
    assert.equal(listBody.rooms.length, 1);
    assert.equal(listBody.rooms[0].roomId, room.roomId);

    // Delete room
    const delRes = await fetch(`${baseUrl}/api/rooms/${room.roomId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${loginBody.token}` },
    });
    assert.equal(delRes.status, 200);

    const listAfterRes = await fetch(`${baseUrl}/api/rooms`, {
      headers: { Authorization: `Bearer ${loginBody.token}` },
    });
    const listAfter = await listAfterRes.json();
    assert.equal(listAfter.rooms.length, 0);
  });

  it('rejects unauthenticated access to /api/auth/me and /api/rooms', async () => {
    const meRes = await fetch(`${baseUrl}/api/auth/me`);
    assert.equal(meRes.status, 401);

    const roomsRes = await fetch(`${baseUrl}/api/rooms`);
    assert.equal(roomsRes.status, 401);
  });
});

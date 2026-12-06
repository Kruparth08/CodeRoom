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

describe('Rooms API', () => {
  it('GET /api/health returns ok and storage mode', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.database, 'in-memory');
  });

  it('POST /api/rooms creates a room and GET /api/rooms/:roomId retrieves it', async () => {
    const createRes = await fetch(`${baseUrl}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Frontend Interview',
        language: 'javascript',
        createdBy: 'Alice',
      }),
    });

    assert.equal(createRes.status, 201);
    const { room } = await createRes.json();
    assert.ok(room.roomId);
    assert.equal(room.title, 'Frontend Interview');
    assert.equal(room.language, 'javascript');
    assert.equal(room.createdBy, 'Alice');
    assert.ok(room.code.includes('twoSum'));

    const getRes = await fetch(`${baseUrl}/api/rooms/${room.roomId}`);
    assert.equal(getRes.status, 200);
    const fetched = await getRes.json();
    assert.equal(fetched.room.roomId, room.roomId);
  });

  it('PATCH /api/rooms/:roomId updates language and code', async () => {
    const createRes = await fetch(`${baseUrl}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language: 'javascript' }),
    });
    const { room } = await createRes.json();

    const patchRes = await fetch(`${baseUrl}/api/rooms/${room.roomId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        language: 'python',
        code: 'print("updated")',
      }),
    });

    assert.equal(patchRes.status, 200);
    const { room: updated } = await patchRes.json();
    assert.equal(updated.language, 'python');
    assert.equal(updated.code, 'print("updated")');
  });

  it('GET /api/rooms/:roomId returns 404 for unknown room', async () => {
    const res = await fetch(`${baseUrl}/api/rooms/does-not-exist`);
    assert.equal(res.status, 404);
  });

  it('allows only the room creator (hostToken) to close a room', async () => {
    const createRes = await fetch(`${baseUrl}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Close Test Room', language: 'javascript' }),
    });
    assert.equal(createRes.status, 201);
    const { room, hostToken } = await createRes.json();
    assert.ok(hostToken);

    // Guest check: isHost should be false
    const guestGet = await fetch(`${baseUrl}/api/rooms/${room.roomId}`);
    const guestData = await guestGet.json();
    assert.equal(guestData.isHost, false);
    assert.equal(guestData.room.hostToken, undefined);

    // Host check: isHost should be true
    const hostGet = await fetch(`${baseUrl}/api/rooms/${room.roomId}`, {
      headers: { 'x-host-token': hostToken },
    });
    const hostData = await hostGet.json();
    assert.equal(hostData.isHost, true);

    // Unauthorized close attempt should return 403
    const unauthClose = await fetch(`${baseUrl}/api/rooms/${room.roomId}/close`, {
      method: 'POST',
    });
    assert.equal(unauthClose.status, 403);

    // Authorized close by host should succeed and mark isClosed: true
    const authClose = await fetch(`${baseUrl}/api/rooms/${room.roomId}/close`, {
      method: 'POST',
      headers: { 'x-host-token': hostToken },
    });
    assert.equal(authClose.status, 200);
    const closedData = await authClose.json();
    assert.equal(closedData.room.isClosed, true);
  });
});

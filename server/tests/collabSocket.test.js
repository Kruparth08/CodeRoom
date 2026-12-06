import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { io as Client } from 'socket.io-client';
import * as Y from 'yjs';
import { createApp } from '../src/app.js';
import { attachCollabSocket } from '../src/socket/collabSocket.js';

let httpServer;
let ioServer;
let baseUrl;

before(async () => {
  const app = createApp();
  httpServer = http.createServer(app);
  ioServer = attachCollabSocket(httpServer, '*');
  await new Promise((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  const { port } = httpServer.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

after(async () => {
  ioServer.close();
  await new Promise((resolve) => httpServer.close(resolve));
});

function connectClient() {
  return Client(baseUrl, { transports: ['websocket'] });
}

describe('Real-Time Collab Socket (Yjs + Socket.IO)', () => {
  it('syncs concurrent Yjs edits and room participants between two clients', async () => {
    const createRes = await fetch(`${baseUrl}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Sync Test', language: 'javascript' }),
    });
    const { room } = await createRes.json();

    const c1 = connectClient();
    const c2 = connectClient();
    const doc1 = new Y.Doc();
    const doc2 = new Y.Doc();

    try {
      await Promise.all([
        new Promise((resolve) => c1.on('connect', resolve)),
        new Promise((resolve) => c2.on('connect', resolve)),
      ]);

      const c1Synced = new Promise((resolve) => {
        c1.once('yjs-sync-state', ({ update }) => {
          Y.applyUpdate(doc1, new Uint8Array(update), 'remote');
          resolve();
        });
      });

      const c2Synced = new Promise((resolve) => {
        c2.once('yjs-sync-state', ({ update }) => {
          Y.applyUpdate(doc2, new Uint8Array(update), 'remote');
          resolve();
        });
      });

      c1.on('yjs-update', ({ update }) => {
        Y.applyUpdate(doc1, new Uint8Array(update), 'remote');
      });
      c2.on('yjs-update', ({ update }) => {
        Y.applyUpdate(doc2, new Uint8Array(update), 'remote');
      });

      doc1.on('update', (update, origin) => {
        if (origin !== 'remote') {
          c1.emit('yjs-update', { roomId: room.roomId, update: Array.from(update) });
        }
      });
      doc2.on('update', (update, origin) => {
        if (origin !== 'remote') {
          c2.emit('yjs-update', { roomId: room.roomId, update: Array.from(update) });
        }
      });

      const twoUsersSeen = new Promise((resolve) => {
        c1.on('room-users', ({ users }) => {
          if (users.length === 2) resolve(users);
        });
      });

      c1.emit('join-room', {
        roomId: room.roomId,
        user: { name: 'Interviewer', color: '#3b82f6' },
      });
      c2.emit('join-room', {
        roomId: room.roomId,
        user: { name: 'Candidate', color: '#22c55e' },
      });

      await Promise.all([c1Synced, c2Synced]);
      const users = await twoUsersSeen;
      assert.equal(users.length, 2);

      // Concurrent edits on doc1 and doc2
      doc1.getText('monaco').insert(0, '// Line A\n');
      doc2.getText('monaco').insert(doc2.getText('monaco').length, '\n// Line B');

      await new Promise((resolve) => setTimeout(resolve, 150));

      const text1 = doc1.getText('monaco').toString();
      const text2 = doc2.getText('monaco').toString();
      assert.equal(text1, text2);
      assert.ok(text1.startsWith('// Line A\n'));
      assert.ok(text1.endsWith('\n// Line B'));
    } finally {
      doc1.destroy();
      doc2.destroy();
      c1.disconnect();
      c2.disconnect();
    }
  });

  it('relays WebRTC signaling events (join, offer, answer, ice-candidate)', async () => {
    const createRes = await fetch(`${baseUrl}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'WebRTC Test' }),
    });
    const { room } = await createRes.json();

    const c1 = connectClient();
    const c2 = connectClient();

    try {
      await Promise.all([
        new Promise((resolve) => c1.on('connect', resolve)),
        new Promise((resolve) => c2.on('connect', resolve)),
      ]);

      const c1Joined = new Promise((resolve) => c1.once('yjs-sync-state', resolve));
      const c2Joined = new Promise((resolve) => c2.once('yjs-sync-state', resolve));

      c1.emit('join-room', { roomId: room.roomId, user: { name: 'Host' } });
      c2.emit('join-room', { roomId: room.roomId, user: { name: 'Guest' } });
      await Promise.all([c1Joined, c2Joined]);

      const peerJoinedPromise = new Promise((resolve) => {
        c1.once('webrtc-peer-joined', resolve);
      });
      c2.emit('webrtc-join', { roomId: room.roomId });
      const peerJoined = await peerJoinedPromise;
      assert.equal(peerJoined.peerId, c2.id);

      const offerPromise = new Promise((resolve) => {
        c2.once('webrtc-offer', resolve);
      });
      c1.emit('webrtc-offer', {
        targetId: c2.id,
        roomId: room.roomId,
        offer: { type: 'offer', sdp: 'mock-sdp' },
      });
      const receivedOffer = await offerPromise;
      assert.equal(receivedOffer.fromId, c1.id);
      assert.equal(receivedOffer.offer.sdp, 'mock-sdp');

      const answerPromise = new Promise((resolve) => {
        c1.once('webrtc-answer', resolve);
      });
      c2.emit('webrtc-answer', {
        targetId: c1.id,
        answer: { type: 'answer', sdp: 'mock-answer' },
      });
      const receivedAnswer = await answerPromise;
      assert.equal(receivedAnswer.fromId, c2.id);
      assert.equal(receivedAnswer.answer.sdp, 'mock-answer');
    } finally {
      c1.disconnect();
      c2.disconnect();
    }
  });

  it('broadcasts room chat messages and sends chat history on join', async () => {
    const createRes = await fetch(`${baseUrl}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Chat Test' }),
    });
    const { room } = await createRes.json();

    const c1 = connectClient();
    const c2 = connectClient();

    try {
      await Promise.all([
        new Promise((resolve) => c1.on('connect', resolve)),
        new Promise((resolve) => c2.on('connect', resolve)),
      ]);
      const c1Joined = new Promise((resolve) => c1.once('yjs-sync-state', resolve));
      c1.emit('join-room', {
        roomId: room.roomId,
        user: { name: 'Interviewer', color: '#3b82f6' },
      });
      await c1Joined;

      const msgPromise = new Promise((resolve) => {
        c1.once('chat-message', resolve);
      });
      c1.emit('chat-message', {
        roomId: room.roomId,
        text: 'Hello candidate!',
      });
      const msg = await msgPromise;
      assert.equal(msg.senderName, 'Interviewer');
      assert.equal(msg.text, 'Hello candidate!');

      const historyPromise = new Promise((resolve) => {
        c2.once('chat-history', resolve);
      });
      c2.emit('join-room', {
        roomId: room.roomId,
        user: { name: 'Candidate', color: '#22c55e' },
      });
      const { messages } = await historyPromise;
      assert.equal(messages.length, 1);
      assert.equal(messages[0].text, 'Hello candidate!');
    } finally {
      c1.disconnect();
      c2.disconnect();
    }
  });
});

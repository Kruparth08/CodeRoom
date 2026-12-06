import { Server } from 'socket.io';
import * as Y from 'yjs';
import { findRoomById, updateRoomById } from '../repositories/roomRepository.js';

const activeRooms = new Map();
let ioRef = null;

export async function closeRoomInSocket(roomId) {
  const state = activeRooms.get(roomId);
  if (state) {
    await flushPersist(roomId, state);
    if (state.cleanupTimer) {
      clearTimeout(state.cleanupTimer);
      state.cleanupTimer = null;
    }
    state.doc.destroy();
    activeRooms.delete(roomId);
  }

  if (ioRef) {
    ioRef.to(roomId).emit('room-closed', {
      roomId,
      message: 'This interview room has been closed by the host.',
    });
    ioRef.in(roomId).socketsLeave(roomId);
  }
}

function getOrCreateRoomState(roomId, initialCode = '') {
  if (activeRooms.has(roomId)) {
    const existing = activeRooms.get(roomId);
    if (existing.cleanupTimer) {
      clearTimeout(existing.cleanupTimer);
      existing.cleanupTimer = null;
    }
    return existing;
  }

  const doc = new Y.Doc();
  if (initialCode) {
    doc.getText('monaco').insert(0, initialCode);
  }

  const state = {
    doc,
    users: new Map(),
    messages: [],
    persistTimer: null,
    cleanupTimer: null,
  };
  activeRooms.set(roomId, state);
  return state;
}

function schedulePersist(roomId, state) {
  if (state.persistTimer) {
    clearTimeout(state.persistTimer);
  }

  state.persistTimer = setTimeout(async () => {
    state.persistTimer = null;
    const code = state.doc.getText('monaco').toString();
    try {
      await updateRoomById(roomId, { code });
    } catch (err) {
      console.error(`[Collab] Failed to persist code for room ${roomId}:`, err.message);
    }
  }, 1500);
}

async function flushPersist(roomId, state) {
  if (state.persistTimer) {
    clearTimeout(state.persistTimer);
    state.persistTimer = null;
  }
  const code = state.doc.getText('monaco').toString();
  try {
    await updateRoomById(roomId, { code });
  } catch (err) {
    console.error(`[Collab] Failed to flush code for room ${roomId}:`, err.message);
  }
}

export function attachCollabSocket(httpServer, clientOrigin) {
  const io = new Server(httpServer, {
    cors: {
      origin: clientOrigin,
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });
  ioRef = io;

  io.on('connection', (socket) => {
    let currentRoomId = null;

    socket.on('join-room', async ({ roomId, user }) => {
      try {
        if (!roomId) return;

        const room = await findRoomById(roomId);
        if (!room) {
          socket.emit('room-error', { error: 'Room not found' });
          return;
        }
        if (room.isClosed) {
          socket.emit('room-closed', {
            roomId,
            message: 'This interview room has been closed by the host.',
          });
          return;
        }

        if (currentRoomId && currentRoomId !== roomId) {
          socket.leave(currentRoomId);
        }

        currentRoomId = roomId;
        socket.join(roomId);

        const state = getOrCreateRoomState(roomId, room.code || '');
        state.users.set(socket.id, {
          id: socket.id,
          name: user?.name?.trim() || 'Guest',
          color: user?.color || '#3b82f6',
        });

        const fullUpdate = Y.encodeStateAsUpdate(state.doc);
        socket.emit('yjs-sync-state', {
          update: Array.from(fullUpdate),
          language: room.language,
        });

        socket.emit('chat-history', {
          messages: state.messages,
        });

        io.to(roomId).emit('room-users', {
          users: Array.from(state.users.values()),
        });
      } catch (err) {
        console.error('[Collab] Error in join-room:', err);
        socket.emit('room-error', { error: 'Failed to join room' });
      }
    });

    socket.on('yjs-update', ({ roomId, update }) => {
      if (!roomId || !update) return;
      const state = activeRooms.get(roomId);
      if (!state) return;

      const bytes = new Uint8Array(update);
      Y.applyUpdate(state.doc, bytes);
      socket.to(roomId).emit('yjs-update', { update });
      schedulePersist(roomId, state);
    });

    socket.on('awareness-update', ({ roomId, update }) => {
      if (!roomId || !update) return;
      socket.to(roomId).emit('awareness-update', { update });
    });

    socket.on('language-change', async ({ roomId, language }) => {
      if (!roomId || !language) return;
      try {
        await updateRoomById(roomId, { language });
        socket.to(roomId).emit('language-change', { language });
      } catch (err) {
        console.error('[Collab] Error updating language:', err.message);
      }
    });

    socket.on('chat-message', ({ roomId, text }) => {
      if (!roomId || typeof text !== 'string') return;
      const trimmed = text.trim().slice(0, 1000);
      if (!trimmed) return;

      const state = activeRooms.get(roomId);
      if (!state) return;

      const sender = state.users.get(socket.id) || {
        name: 'Guest',
        color: '#3b82f6',
      };

      const message = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        senderId: socket.id,
        senderName: sender.name,
        senderColor: sender.color,
        text: trimmed,
        timestamp: new Date().toISOString(),
      };

      state.messages.push(message);
      if (state.messages.length > 100) {
        state.messages.shift();
      }

      io.to(roomId).emit('chat-message', message);
    });

    // WebRTC signaling events
    socket.on('webrtc-join', ({ roomId, camEnabled = true, micEnabled = true }) => {
      if (!roomId) return;
      const state = activeRooms.get(roomId);
      const user = state?.users.get(socket.id) || { id: socket.id, name: 'Guest' };
      socket.to(roomId).emit('webrtc-peer-joined', {
        peerId: socket.id,
        user,
        camEnabled,
        micEnabled,
      });
    });

    socket.on('webrtc-offer', ({ targetId, offer, roomId, camEnabled = true, micEnabled = true }) => {
      if (!targetId || !offer) return;
      const state = activeRooms.get(roomId);
      const user = state?.users.get(socket.id) || { id: socket.id, name: 'Guest' };
      io.to(targetId).emit('webrtc-offer', {
        fromId: socket.id,
        offer,
        user,
        camEnabled,
        micEnabled,
      });
    });

    socket.on('webrtc-answer', ({ targetId, answer, camEnabled = true, micEnabled = true }) => {
      if (!targetId || !answer) return;
      io.to(targetId).emit('webrtc-answer', {
        fromId: socket.id,
        answer,
        camEnabled,
        micEnabled,
      });
    });

    socket.on('webrtc-media-state', ({ roomId, camEnabled, micEnabled }) => {
      if (!roomId) return;
      socket.to(roomId).emit('webrtc-media-state', {
        peerId: socket.id,
        camEnabled,
        micEnabled,
      });
    });

    socket.on('webrtc-ice-candidate', ({ targetId, candidate }) => {
      if (!targetId || !candidate) return;
      io.to(targetId).emit('webrtc-ice-candidate', {
        fromId: socket.id,
        candidate,
      });
    });

    socket.on('webrtc-leave', ({ roomId }) => {
      if (!roomId) return;
      socket.to(roomId).emit('webrtc-peer-left', { peerId: socket.id });
    });

    socket.on('disconnect', async () => {
      if (!currentRoomId) return;
      const state = activeRooms.get(currentRoomId);
      if (!state) return;

      state.users.delete(socket.id);
      socket.to(currentRoomId).emit('webrtc-peer-left', { peerId: socket.id });
      io.to(currentRoomId).emit('room-users', {
        users: Array.from(state.users.values()),
      });

      if (state.users.size === 0) {
        const roomIdToClean = currentRoomId;
        await flushPersist(roomIdToClean, state);
        state.cleanupTimer = setTimeout(() => {
          const latest = activeRooms.get(roomIdToClean);
          if (latest && latest.users.size === 0) {
            latest.doc.destroy();
            activeRooms.delete(roomIdToClean);
          }
        }, 10000);
      }
    });
  });

  return io;
}

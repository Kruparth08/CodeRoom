import { isMongoConnected } from '../config/db.js';
import { Room } from '../models/Room.js';

const memoryStore = new Map();

/**
 * Normalizes a room record from either Mongoose or in-memory storage.
 */
function formatRoom(doc) {
  if (!doc) return null;
  return {
    roomId: doc.roomId,
    title: doc.title,
    language: doc.language,
    code: doc.code,
    createdBy: doc.createdBy,
    ownerId: doc.ownerId || null,
    isClosed: Boolean(doc.isClosed),
    closedAt: doc.closedAt || null,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export async function isRoomHost(roomId, { userId, hostToken } = {}) {
  let doc = null;
  if (isMongoConnected()) {
    doc = await Room.findOne({ roomId }).select('ownerId hostToken').lean();
  } else {
    doc = memoryStore.get(roomId) || null;
  }

  if (!doc) return false;
  if (userId && doc.ownerId && doc.ownerId === userId) return true;
  if (hostToken && doc.hostToken && doc.hostToken === hostToken) return true;
  return false;
}

export async function createRoom(data) {
  if (isMongoConnected()) {
    const created = await Room.create(data);
    return formatRoom(created);
  }

  const now = new Date().toISOString();
  const room = {
    ...data,
    createdAt: now,
    updatedAt: now,
  };
  memoryStore.set(room.roomId, room);
  return formatRoom(room);
}

export async function findRoomById(roomId) {
  if (isMongoConnected()) {
    const doc = await Room.findOne({ roomId }).lean();
    return formatRoom(doc);
  }

  return formatRoom(memoryStore.get(roomId) || null);
}

export async function updateRoomById(roomId, updates) {
  if (isMongoConnected()) {
    const doc = await Room.findOneAndUpdate(
      { roomId },
      { $set: updates },
      { new: true, runValidators: true }
    ).lean();
    return formatRoom(doc);
  }

  const existing = memoryStore.get(roomId);
  if (!existing) return null;

  const updated = {
    ...existing,
    ...updates,
    updatedAt: new Date().toISOString(),
  };
  memoryStore.set(roomId, updated);
  return formatRoom(updated);
}

export async function listRoomsByOwner(ownerId) {
  if (!ownerId) return [];

  if (isMongoConnected()) {
    const docs = await Room.find({ ownerId })
      .sort({ updatedAt: -1 })
      .limit(50)
      .lean();
    return docs.map(formatRoom);
  }

  return Array.from(memoryStore.values())
    .filter((room) => room.ownerId === ownerId)
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
    .map(formatRoom);
}

export async function deleteRoomByIdAndOwner(roomId, ownerId) {
  if (isMongoConnected()) {
    const result = await Room.deleteOne({ roomId, ownerId });
    return result.deletedCount > 0;
  }

  const existing = memoryStore.get(roomId);
  if (!existing || existing.ownerId !== ownerId) return false;
  memoryStore.delete(roomId);
  return true;
}

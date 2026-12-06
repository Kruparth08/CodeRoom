import crypto from 'node:crypto';
import { isMongoConnected } from '../config/db.js';
import { User } from '../models/User.js';

const memoryUsers = new Map();

function formatUser(doc) {
  if (!doc) return null;
  return {
    id: String(doc._id || doc.id),
    name: doc.name,
    email: doc.email,
    createdAt: doc.createdAt,
  };
}

export async function createUser({ name, email, passwordHash }) {
  const normalizedEmail = email.trim().toLowerCase();

  if (isMongoConnected()) {
    const created = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
    });
    return formatUser(created);
  }

  if (memoryUsers.has(normalizedEmail)) {
    const err = new Error('Email already registered');
    err.code = 11000;
    throw err;
  }

  const user = {
    id: crypto.randomUUID(),
    name: name.trim(),
    email: normalizedEmail,
    passwordHash,
    createdAt: new Date().toISOString(),
  };
  memoryUsers.set(normalizedEmail, user);
  return formatUser(user);
}

export async function findUserByEmail(email) {
  const normalizedEmail = email.trim().toLowerCase();

  if (isMongoConnected()) {
    const doc = await User.findOne({ email: normalizedEmail }).lean();
    if (!doc) return null;
    return {
      ...formatUser(doc),
      passwordHash: doc.passwordHash,
    };
  }

  const user = memoryUsers.get(normalizedEmail);
  if (!user) return null;
  return { ...user };
}

export async function findUserById(id) {
  if (isMongoConnected()) {
    const doc = await User.findById(id).lean().catch(() => null);
    return formatUser(doc);
  }

  for (const user of memoryUsers.values()) {
    if (user.id === id) return formatUser(user);
  }
  return null;
}

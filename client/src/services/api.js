const BACKEND_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const API_BASE = BACKEND_URL ? `${BACKEND_URL}/api` : '/api';

export function getStoredToken() {
  return localStorage.getItem('collab_token');
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem('collab_token', token);
  } else {
    localStorage.removeItem('collab_token');
  }
}

export function getStoredHostToken(roomId) {
  return sessionStorage.getItem(`collab_host_token_${roomId}`) || '';
}

export function setStoredHostToken(roomId, hostToken) {
  if (roomId && hostToken) {
    sessionStorage.setItem(`collab_host_token_${roomId}`, hostToken);
  }
}

const RECENT_ROOMS_KEY = 'collab_recent_rooms';

export function getRecentRooms() {
  try {
    const raw = localStorage.getItem(RECENT_ROOMS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveRecentRoom(room) {
  if (!room?.roomId) return;
  const existing = getRecentRooms().filter((r) => r.roomId !== room.roomId);
  const updated = [
    {
      roomId: room.roomId,
      title: room.title || 'Technical Interview Room',
      language: room.language || 'javascript',
      isClosed: Boolean(room.isClosed),
      updatedAt: room.updatedAt || new Date().toISOString(),
    },
    ...existing,
  ].slice(0, 20);
  localStorage.setItem(RECENT_ROOMS_KEY, JSON.stringify(updated));
}

export function removeRecentRoom(roomId) {
  const updated = getRecentRooms().filter((r) => r.roomId !== roomId);
  localStorage.setItem(RECENT_ROOMS_KEY, JSON.stringify(updated));
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data;
}

export function registerUser({ name, email, password }) {
  return request('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
  });
}

export function loginUser({ email, password }) {
  return request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export function getMe() {
  return request('/auth/me');
}

export function listMyRooms() {
  return request('/rooms');
}

export function createRoom({ title, language, createdBy }) {
  return request('/rooms', {
    method: 'POST',
    body: JSON.stringify({ title, language, createdBy }),
  });
}

export function getRoom(roomId) {
  const hostToken = getStoredHostToken(roomId);
  return request(`/rooms/${encodeURIComponent(roomId)}`, {
    headers: hostToken ? { 'x-host-token': hostToken } : {},
  });
}

export function closeRoom(roomId) {
  const hostToken = getStoredHostToken(roomId);
  return request(`/rooms/${encodeURIComponent(roomId)}/close`, {
    method: 'POST',
    headers: hostToken ? { 'x-host-token': hostToken } : {},
    body: JSON.stringify({ hostToken }),
  });
}

export function updateRoom(roomId, updates) {
  return request(`/rooms/${encodeURIComponent(roomId)}`, {
    method: 'PATCH',
    body: JSON.stringify(updates),
  });
}

export function deleteRoom(roomId) {
  return request(`/rooms/${encodeURIComponent(roomId)}`, {
    method: 'DELETE',
  });
}

export function executeCode({ code, language, stdin = '' }, signal) {
  return request('/execute', {
    method: 'POST',
    body: JSON.stringify({ code, language, stdin }),
    signal,
  });
}

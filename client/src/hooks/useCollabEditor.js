import { useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import * as Y from 'yjs';
import { MonacoBinding } from 'y-monaco';
import {
  Awareness,
  applyAwarenessUpdate,
  encodeAwarenessUpdate,
} from 'y-protocols/awareness';

const CURSOR_COLORS = [
  '#3b82f6',
  '#22c55e',
  '#f59e0b',
  '#ec4899',
  '#a855f7',
  '#06b6d4',
  '#ef4444',
];

function pickColor(seed) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return CURSOR_COLORS[hash % CURSOR_COLORS.length];
}

function updateRemoteCursorStyles(styleEl, awareness, localClientId) {
  const rules = [];
  awareness.getStates().forEach((state, clientId) => {
    if (clientId === localClientId || !state?.user) return;
    const color = state.user.color || '#3b82f6';
    const name = (state.user.name || 'Guest').replace(/"/g, '\\"');
    rules.push(`
      .yRemoteSelection-${clientId} {
        background-color: ${color};
      }
      .yRemoteSelectionHead-${clientId} {
        border-color: ${color};
      }
      .yRemoteSelectionHead-${clientId}::after {
        content: "${name}";
        background-color: ${color};
      }
    `);
  });
  styleEl.textContent = rules.join('\n');
}

export function useCollabEditor({
  roomId,
  displayName,
  enabled,
  onRemoteLanguageChange,
  onRoomClosed,
}) {
  const [editorInstance, setEditorInstance] = useState(null);
  const [participants, setParticipants] = useState([]);
  const [messages, setMessages] = useState([]);
  const [connected, setConnected] = useState(false);
  const [socketInstance, setSocketInstance] = useState(null);

  const socketRef = useRef(null);
  const onLanguageRef = useRef(onRemoteLanguageChange);
  onLanguageRef.current = onRemoteLanguageChange;
  const onRoomClosedRef = useRef(onRoomClosed);
  onRoomClosedRef.current = onRoomClosed;

  const userColor = useMemo(
    () => pickColor(displayName || 'Guest'),
    [displayName]
  );

  useEffect(() => {
    if (!enabled || !editorInstance || !roomId || !displayName) return;

    const ydoc = new Y.Doc();
    const awareness = new Awareness(ydoc);
    const yText = ydoc.getText('monaco');

    const styleEl = document.createElement('style');
    styleEl.setAttribute('data-yjs-cursors', roomId);
    document.head.appendChild(styleEl);

    awareness.setLocalStateField('user', {
      name: displayName,
      color: userColor,
    });

    const backendUrl = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
    const socket = io(backendUrl || '/', {
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;
    setSocketInstance(socket);

    let binding = null;

    const handleDocUpdate = (update, origin) => {
      if (origin === 'remote') return;
      socket.emit('yjs-update', {
        roomId,
        update: Array.from(update),
      });
    };

    const handleAwarenessUpdate = ({ added, updated, removed }, origin) => {
      updateRemoteCursorStyles(styleEl, awareness, ydoc.clientID);
      if (origin !== 'local') return;

      const changed = added.concat(updated).concat(removed);
      const encoded = encodeAwarenessUpdate(awareness, changed);
      socket.emit('awareness-update', {
        roomId,
        update: Array.from(encoded),
      });
    };

    ydoc.on('update', handleDocUpdate);
    awareness.on('update', handleAwarenessUpdate);

    socket.on('connect', () => {
      setConnected(true);
      socket.emit('join-room', {
        roomId,
        user: { name: displayName, color: userColor },
      });
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('yjs-sync-state', ({ update, language }) => {
      if (update?.length) {
        Y.applyUpdate(ydoc, new Uint8Array(update), 'remote');
      }
      if (language && onLanguageRef.current) {
        onLanguageRef.current(language);
      }
      if (!binding && editorInstance.getModel()) {
        binding = new MonacoBinding(
          yText,
          editorInstance.getModel(),
          new Set([editorInstance]),
          awareness
        );
      }
    });

    socket.on('yjs-update', ({ update }) => {
      if (!update?.length) return;
      Y.applyUpdate(ydoc, new Uint8Array(update), 'remote');
    });

    socket.on('awareness-update', ({ update }) => {
      if (!update?.length) return;
      applyAwarenessUpdate(awareness, new Uint8Array(update), 'remote');
    });

    socket.on('room-users', ({ users }) => {
      setParticipants(users || []);
    });

    socket.on('chat-history', ({ messages: history }) => {
      setMessages(history || []);
    });

    socket.on('chat-message', (message) => {
      setMessages((prev) => [...prev, message]);
    });

    socket.on('language-change', ({ language }) => {
      if (language && onLanguageRef.current) {
        onLanguageRef.current(language);
      }
    });

    socket.on('room-closed', ({ message }) => {
      onRoomClosedRef.current?.(
        message || 'This interview room has been closed by the host.'
      );
    });

    return () => {
      setConnected(false);
      ydoc.off('update', handleDocUpdate);
      awareness.off('update', handleAwarenessUpdate);
      binding?.destroy();
      awareness.destroy();
      ydoc.destroy();
      socket.disconnect();
      socketRef.current = null;
      setSocketInstance(null);
      styleEl.remove();
    };
  }, [enabled, editorInstance, roomId, displayName, userColor]);

  function emitLanguageChange(language) {
    socketRef.current?.emit('language-change', { roomId, language });
  }

  function sendChatMessage(text) {
    if (!text?.trim()) return;
    socketRef.current?.emit('chat-message', { roomId, text });
  }

  return {
    setEditorInstance,
    participants,
    messages,
    connected,
    socket: socketInstance,
    emitLanguageChange,
    sendChatMessage,
  };
}

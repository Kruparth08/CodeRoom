import { useEffect, useRef, useState } from 'react';
import { Send } from 'lucide-react';

export default function ChatPanel({ messages, onSendMessage }) {
  const [draft, setDraft] = useState('');
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  function handleSubmit(e) {
    e.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned) return;
    onSendMessage(cleaned);
    setDraft('');
  }

  return (
    <div className="chat-panel">
      <div className="chat-messages">
        {messages.length === 0 ? (
          <div className="panel-empty-state">
            No messages yet. Share problem notes, links, or test cases with participants.
          </div>
        ) : (
          messages.map((msg) => (
            <div key={msg.id} className="chat-message">
              <div className="chat-message-header">
                <span className="chat-sender-wrap">
                  <span
                    className="chat-sender-dot"
                    style={{ backgroundColor: msg.senderColor || '#637545' }}
                  />
                  <span className="chat-sender">{msg.senderName}</span>
                </span>
                <span className="chat-time">
                  {new Date(msg.timestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
              <p className="chat-text">{msg.text}</p>
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      <form className="chat-input-bar" onSubmit={handleSubmit}>
        <input
          className="input input-compact"
          placeholder="Message room..."
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={1000}
        />
        <button
          type="submit"
          className="btn btn-primary btn-sm"
          disabled={!draft.trim()}
          title="Send message"
          aria-label="Send message"
        >
          <Send size={14} />
        </button>
      </form>
    </div>
  );
}

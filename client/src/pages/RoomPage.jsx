import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import {
  ArrowLeft,
  Check,
  Code2,
  Copy,
  LogOut,
  MessageSquare,
  PanelRightClose,
  PanelRightOpen,
  Play,
  Square,
  Terminal,
  Users,
  Video,
  XCircle,
} from 'lucide-react';
import { closeRoom, getRoom, saveRecentRoom } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useCollabEditor } from '../hooks/useCollabEditor';
import { useCodeRunner } from '../hooks/useCodeRunner';
import { useWebRTC } from '../hooks/useWebRTC';
import ChatPanel from '../components/ChatPanel';
import OutputPanel from '../components/OutputPanel';
import VideoCallPanel from '../components/VideoCallPanel';
import ParticipantAvatar from '../components/ui/ParticipantAvatar';
import StatusIndicator from '../components/ui/StatusIndicator';

const FILE_EXT = {
  javascript: 'js',
  typescript: 'ts',
  python: 'py',
  cpp: 'cpp',
  java: 'java',
};

export default function RoomPage() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const editorRef = useRef(null);

  const [room, setRoom] = useState(null);
  const [isHost, setIsHost] = useState(false);
  const [closedMessage, setClosedMessage] = useState('');
  const [closing, setClosing] = useState(false);
  const [language, setLanguage] = useState('javascript');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const [activeTab, setActiveTab] = useState('console'); // 'console' | 'chat'
  const [mobileView, setMobileView] = useState('editor'); // 'editor' | 'console' | 'chat' | 'video'
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [stdin, setStdin] = useState('');

  const [displayName, setDisplayName] = useState(
    () => sessionStorage.getItem('collab_display_name') || ''
  );
  const [nameInput, setNameInput] = useState('');

  useEffect(() => {
    if (!displayName && user?.name) {
      sessionStorage.setItem('collab_display_name', user.name);
      setDisplayName(user.name);
    }
  }, [displayName, user]);

  const handleRemoteLanguageChange = useCallback((nextLang) => {
    setLanguage(nextLang);
  }, []);

  const handleRoomClosed = useCallback((message) => {
    setClosedMessage(
      message || 'This interview room has been closed by the host.'
    );
  }, []);

  const isArchivedReview = Boolean(room?.isClosed && isHost);

  const {
    setEditorInstance,
    participants,
    messages,
    connected,
    socket,
    emitLanguageChange,
    sendChatMessage,
  } = useCollabEditor({
    roomId,
    displayName,
    enabled: Boolean(room && displayName && !closedMessage && !room.isClosed),
    onRemoteLanguageChange: handleRemoteLanguageChange,
    onRoomClosed: handleRoomClosed,
  });

  const prevMsgCountRef = useRef(0);
  useEffect(() => {
    if (messages.length > prevMsgCountRef.current) {
      const viewingChat = activeTab === 'chat' || mobileView === 'chat';
      if (!viewingChat) {
        setUnreadCount((c) => c + (messages.length - prevMsgCountRef.current));
      }
    }
    prevMsgCountRef.current = messages.length;
  }, [messages.length, activeTab, mobileView]);

  const {
    running,
    logs,
    status,
    durationMs,
    runtimeLabel,
    runCode,
    stopCode,
    clearOutput,
  } = useCodeRunner();

  const {
    inCall,
    micEnabled,
    camEnabled,
    localStream,
    remoteStreams,
    mediaError,
    joinCall,
    leaveCall,
    toggleMic,
    toggleCamera,
  } = useWebRTC({ socket, roomId });

  useEffect(() => {
    let active = true;

    async function loadRoom() {
      setLoading(true);
      setError('');
      try {
        const data = await getRoom(roomId);
        if (!active) return;
        setRoom(data.room);
        setIsHost(Boolean(data.isHost));
        setLanguage(data.room.language || 'javascript');
        saveRecentRoom(data.room);
        if (data.room.isClosed && !data.isHost) {
          setClosedMessage('This interview room has been closed by the host.');
        }
      } catch (err) {
        if (!active) return;
        setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadRoom();
    return () => {
      active = false;
    };
  }, [roomId]);

  function handleEditorMount(editor) {
    editorRef.current = editor;
    setEditorInstance(editor);
  }

  function handleRunCode() {
    const code = editorRef.current?.getValue() || '';
    setActiveTab('console');
    if (sidebarCollapsed) setSidebarCollapsed(false);
    runCode(code, language, stdin);
  }

  function handleSaveName(e) {
    e.preventDefault();
    const cleaned = nameInput.trim() || 'Guest';
    sessionStorage.setItem('collab_display_name', cleaned);
    setDisplayName(cleaned);
  }

  function handleLanguageChange(e) {
    const nextLang = e.target.value;
    setLanguage(nextLang);
    emitLanguageChange(nextLang);
  }

  async function handleCopyInvite() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard permission is unavailable
    }
  }

  function handleLeaveRoom() {
    if (inCall) {
      leaveCall();
    }
    navigate('/');
  }

  async function handleCloseRoom() {
    if (!isHost || closing) return;
    setClosing(true);
    try {
      await closeRoom(roomId);
      if (inCall) {
        leaveCall();
      }
      navigate('/');
    } catch (err) {
      setError(err.message);
      setClosing(false);
    }
  }

  if (loading) {
    return (
      <div className="room-status-center">
        <div className="status-card">
          <div className="skeleton-line" style={{ width: '55%', margin: '0 auto 0.75rem' }} />
          <p className="status-subtext">Loading interview workspace...</p>
        </div>
      </div>
    );
  }

  if (closedMessage) {
    return (
      <div className="room-status-center">
        <div className="status-card">
          <h2>Interview Room Closed</h2>
          <p className="status-subtext">{closedMessage}</p>
          <Link to="/" className="btn btn-primary">
            Back to Lobby
          </Link>
        </div>
      </div>
    );
  }

  if (error || !room) {
    return (
      <div className="room-status-center">
        <div className="status-card">
          <h2>Room Not Found</h2>
          <p className="status-subtext">
            {error || 'This interview room does not exist or has expired.'}
          </p>
          <Link to="/" className="btn btn-primary">
            Back to Lobby
          </Link>
        </div>
      </div>
    );
  }

  if (!displayName) {
    return (
      <div className="room-status-center">
        <form className="auth-card" style={{ maxWidth: 420, width: '100%', textAlign: 'left' }} onSubmit={handleSaveName}>
          <div className="auth-header">
            <div className="auth-brand-row">
              <span className="brand-icon-box">
                <Code2 size={16} color="#FFFFFF" />
              </span>
              <h1>Join &ldquo;{room.title}&rdquo;</h1>
            </div>
            <p>Enter your display name to join the collaborative session.</p>
          </div>
          <div className="form-group">
            <label htmlFor="quick-name">Display Name</label>
            <input
              id="quick-name"
              className="input"
              placeholder="e.g. Sam (Candidate)"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              autoFocus
            />
          </div>
          <button type="submit" className="btn btn-primary btn-full">
            Enter Workspace
          </button>
        </form>
      </div>
    );
  }

  const fileName = `solution.${FILE_EXT[language] || 'txt'}`;

  return (
    <div className="room-layout">
      {/* Workspace Top Bar */}
      <header className="room-topbar">
        <div className="room-topbar-left">
          <Link
            to="/"
            className="btn btn-icon"
            title="Back to Lobby"
            aria-label="Back to Lobby"
          >
            <ArrowLeft size={16} />
          </Link>

          <div className="room-identity">
            <span className="room-title">{room.title}</span>
            <span className="mono-chip">{room.roomId}</span>
          </div>

          {isArchivedReview ? (
            <StatusIndicator status="error" label="Closed · Read-Only" />
          ) : (
            <StatusIndicator
              status={connected ? 'success' : 'warning'}
              label={connected ? 'Connected' : 'Connecting...'}
            />
          )}
        </div>

        <div className="room-topbar-right">
          <div className="participants-strip" title="Active participants">
            <Users size={14} className="participants-icon" />
            {participants.length > 0 ? (
              participants.map((p) => (
                <span key={p.id} className="participant-pill">
                  <ParticipantAvatar name={p.name} color={p.color} size="xs" />
                  <span>{p.name}</span>
                </span>
              ))
            ) : (
              <span className="participant-pill">
                <ParticipantAvatar name={displayName} color="#637545" size="xs" />
                <span>{displayName}</span>
              </span>
            )}
          </div>

          <select
            aria-label="Editor Language"
            className="select-compact"
            value={language}
            onChange={handleLanguageChange}
            disabled={isArchivedReview}
          >
            <option value="javascript">JavaScript</option>
            <option value="typescript">TypeScript</option>
            <option value="python">Python</option>
            <option value="cpp">C++</option>
            <option value="java">Java</option>
          </select>

          {running ? (
            <button type="button" className="btn btn-danger btn-sm" onClick={stopCode}>
              <Square size={13} />
              <span>Stop</span>
            </button>
          ) : (
            <button type="button" className="btn btn-primary btn-sm" onClick={handleRunCode}>
              <Play size={13} />
              <span>Run Code</span>
            </button>
          )}

          <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopyInvite}>
            {copied ? <Check size={14} className="icon-success" /> : <Copy size={14} />}
            <span>{copied ? 'Copied' : 'Invite'}</span>
          </button>

          {isHost && !isArchivedReview ? (
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={handleCloseRoom}
              disabled={closing}
              title="Close room for all participants"
            >
              <XCircle size={14} />
              <span>{closing ? 'Closing...' : 'Close Room'}</span>
            </button>
          ) : !isHost ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleLeaveRoom}
              title="Leave this room"
            >
              <LogOut size={14} />
              <span>Leave</span>
            </button>
          ) : null}

          <button
            type="button"
            className="btn btn-icon desktop-sidebar-toggle"
            onClick={() => setSidebarCollapsed((v) => !v)}
            title={sidebarCollapsed ? 'Show side panel' : 'Hide side panel'}
            aria-label={sidebarCollapsed ? 'Show side panel' : 'Hide side panel'}
          >
            {sidebarCollapsed ? <PanelRightOpen size={16} /> : <PanelRightClose size={16} />}
          </button>
        </div>
      </header>

      {/* Mobile View Switcher (< 960px) */}
      <div className="mobile-workspace-tabs" role="tablist" aria-label="Workspace Views">
        <button
          type="button"
          className={`mobile-tab ${mobileView === 'editor' ? 'active' : ''}`}
          onClick={() => setMobileView('editor')}
        >
          <Code2 size={14} />
          <span>Editor</span>
        </button>
        <button
          type="button"
          className={`mobile-tab ${mobileView === 'console' ? 'active' : ''}`}
          onClick={() => setMobileView('console')}
        >
          <Terminal size={14} />
          <span>Output</span>
        </button>
        <button
          type="button"
          className={`mobile-tab ${mobileView === 'chat' ? 'active' : ''}`}
          onClick={() => {
            setMobileView('chat');
            setUnreadCount(0);
          }}
        >
          <MessageSquare size={14} />
          <span>Chat</span>
          {unreadCount > 0 && <span className="unread-badge">{unreadCount}</span>}
        </button>
        <button
          type="button"
          className={`mobile-tab ${mobileView === 'video' ? 'active' : ''}`}
          onClick={() => setMobileView('video')}
        >
          <Video size={14} />
          <span>Call</span>
        </button>
      </div>

      {/* Main Split Workspace */}
      <main className={`room-workspace mobile-view-${mobileView}`}>
        <div className="editor-pane">
          <div className="editor-file-bar">
            <div className="editor-file-tab">
              <span className="editor-file-dot" />
              <span>{fileName}</span>
            </div>
            <div className="editor-file-meta">
              <span>{isArchivedReview ? 'Read-Only Archive' : 'Yjs Live Sync'}</span>
            </div>
          </div>

          <div className="editor-monaco-wrap">
            <Editor
              height="100%"
              language={language}
              defaultValue={isArchivedReview ? room.code || '' : ''}
              onMount={handleEditorMount}
              theme="vs-dark"
              options={{
                fontSize: 14,
                fontFamily: "'JetBrains Mono', Consolas, monospace",
                readOnly: isArchivedReview,
                minimap: { enabled: false },
                automaticLayout: true,
                scrollBeyondLastLine: false,
                tabSize: 2,
                padding: { top: 14 },
              }}
            />
          </div>
        </div>

        <div className={`right-sidebar ${sidebarCollapsed ? 'collapsed' : ''}`}>
          <div className="sidebar-video-slot">
            <VideoCallPanel
              displayName={displayName}
              inCall={inCall}
              micEnabled={micEnabled}
              camEnabled={camEnabled}
              localStream={localStream}
              remoteStreams={remoteStreams}
              mediaError={mediaError}
              onJoin={joinCall}
              onLeave={leaveCall}
              onToggleMic={toggleMic}
              onToggleCamera={toggleCamera}
            />
          </div>

          <div className="sidebar-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'console'}
              className={`sidebar-tab ${activeTab === 'console' ? 'active' : ''}`}
              onClick={() => setActiveTab('console')}
            >
              <Terminal size={13} />
              <span>Console</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'chat'}
              className={`sidebar-tab ${activeTab === 'chat' ? 'active' : ''}`}
              onClick={() => {
                setActiveTab('chat');
                setUnreadCount(0);
              }}
            >
              <MessageSquare size={13} />
              <span>Chat</span>
              {unreadCount > 0 && (
                <span className="unread-badge">{unreadCount}</span>
              )}
            </button>
          </div>

          <div className="sidebar-panel-slot">
            {activeTab === 'console' ? (
              <OutputPanel
                logs={logs}
                status={status}
                durationMs={durationMs}
                runtimeLabel={runtimeLabel}
                stdin={stdin}
                onStdinChange={setStdin}
                onClear={clearOutput}
              />
            ) : (
              <ChatPanel
                messages={messages}
                onSendMessage={sendChatMessage}
              />
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

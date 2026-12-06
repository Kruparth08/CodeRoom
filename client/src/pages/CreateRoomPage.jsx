import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus } from 'lucide-react';
import {
  createRoom,
  saveRecentRoom,
  setStoredHostToken,
} from '../services/api';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';

export default function CreateRoomPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [hostName, setHostName] = useState('');
  const [roomTitle, setRoomTitle] = useState('Technical Interview Room');
  const [language, setLanguage] = useState('javascript');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user?.name) {
      setHostName((prev) => prev || user.name);
    }
  }, [user]);

  async function handleCreateRoom(e) {
    e.preventDefault();
    setError('');

    const name = hostName.trim() || user?.name || 'Interviewer';
    setCreating(true);
    try {
      const { room, hostToken } = await createRoom({
        title: roomTitle.trim() || 'Technical Interview Room',
        language,
        createdBy: name,
      });
      if (hostToken) {
        setStoredHostToken(room.roomId, hostToken);
      }
      saveRecentRoom(room);
      sessionStorage.setItem('collab_display_name', name);
      navigate(`/room/${room.roomId}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="page-shell">
      <Navbar />

      <main className="auth-main">
        <div className="auth-container" style={{ maxWidth: 480 }}>
          <Link to="/" className="auth-back-link">
            <ArrowLeft size={14} />
            <span>Back to Home</span>
          </Link>

          <form className="auth-card" onSubmit={handleCreateRoom}>
            <div className="auth-header">
              <div className="auth-brand-row">
                <span className="brand-icon-box">
                  <Plus size={16} color="#FFFFFF" />
                </span>
                <h1>Create Interview Room</h1>
              </div>
              <p>
                Set up a private collaborative room and invite a candidate via link.
              </p>
            </div>

            {error && (
              <div className="alert-banner alert-error" role="alert">
                {error}
              </div>
            )}

            <div className="form-group">
              <label htmlFor="host-name">Your Display Name</label>
              <input
                id="host-name"
                className="input"
                placeholder="e.g. Alex (Interviewer)"
                value={hostName}
                onChange={(e) => setHostName(e.target.value)}
                autoFocus
              />
            </div>

            <div className="form-group">
              <label htmlFor="room-title">Room Title</label>
              <input
                id="room-title"
                className="input"
                placeholder="Technical Interview Room"
                value={roomTitle}
                onChange={(e) => setRoomTitle(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label htmlFor="room-language">Default Language</label>
              <select
                id="room-language"
                className="input"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
              >
                <option value="javascript">JavaScript (Web Worker)</option>
                <option value="typescript">TypeScript</option>
                <option value="python">Python</option>
                <option value="cpp">C++</option>
                <option value="java">Java</option>
              </select>
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-full"
              disabled={creating}
            >
              {creating ? 'Creating Room...' : 'Create & Enter Room'}
            </button>

            <div className="form-footer-note">
              Have an invite code already?{' '}
              <Link to="/join" className="inline-link">
                Join an existing room
              </Link>
            </div>
          </form>
        </div>
      </main>

      <Footer />
    </div>
  );
}

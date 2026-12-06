import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, LogIn } from 'lucide-react';
import { getRoom, saveRecentRoom } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';

function extractRoomId(input) {
  const trimmed = input.trim();
  const match = trimmed.match(/\/room\/([A-Za-z0-9_-]+)/);
  return match ? match[1] : trimmed;
}

export default function JoinRoomPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [guestName, setGuestName] = useState('');
  const [joinInput, setJoinInput] = useState('');
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user?.name) {
      setGuestName((prev) => prev || user.name);
    }
  }, [user]);

  async function handleJoinRoom(e) {
    e.preventDefault();
    setError('');

    const roomId = extractRoomId(joinInput);
    if (!roomId) {
      setError('Please enter a Room ID or invite link.');
      return;
    }

    const name = guestName.trim() || user?.name || 'Candidate';
    setJoining(true);
    try {
      const { room } = await getRoom(roomId);
      saveRecentRoom(room);
      sessionStorage.setItem('collab_display_name', name);
      navigate(`/room/${roomId}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setJoining(false);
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

          <form className="auth-card" onSubmit={handleJoinRoom}>
            <div className="auth-header">
              <div className="auth-brand-row">
                <span className="brand-icon-box">
                  <LogIn size={16} color="#FFFFFF" />
                </span>
                <h1>Join Existing Room</h1>
              </div>
              <p>
                Enter the Room ID or paste the full invite URL shared by the interviewer.
              </p>
            </div>

            {error && (
              <div className="alert-banner alert-error" role="alert">
                {error}
              </div>
            )}

            <div className="form-group">
              <label htmlFor="guest-name">Your Display Name</label>
              <input
                id="guest-name"
                className="input"
                placeholder="e.g. Sam (Candidate)"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                autoFocus
              />
            </div>

            <div className="form-group">
              <label htmlFor="join-room-id">Room ID or Invite Link</label>
              <input
                id="join-room-id"
                className="input mono-input"
                placeholder="e.g. a1b2c3d4 or http://..."
                value={joinInput}
                onChange={(e) => setJoinInput(e.target.value)}
                required
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-full"
              disabled={joining}
            >
              {joining ? 'Joining...' : 'Join Room'}
            </button>

            <div className="form-footer-note">
              Need to host an interview?{' '}
              <Link to="/create" className="inline-link">
                Create a new room
              </Link>
            </div>
          </form>
        </div>
      </main>

      <Footer />
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ExternalLink, History, Plus, Trash2 } from 'lucide-react';
import {
  deleteRoom,
  getRecentRooms,
  listMyRooms,
  removeRecentRoom,
} from '../services/api';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import StatusIndicator from '../components/ui/StatusIndicator';

export default function HistoryPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) {
      setHistory(getRecentRooms());
      setLoadingHistory(false);
      return;
    }

    let active = true;
    setLoadingHistory(true);
    listMyRooms()
      .then(({ rooms }) => {
        if (active) setHistory(rooms || []);
      })
      .catch(() => {
        if (active) setHistory(getRecentRooms());
      })
      .finally(() => {
        if (active) setLoadingHistory(false);
      });

    return () => {
      active = false;
    };
  }, [user]);

  async function handleDeleteRoom(roomId) {
    try {
      if (user) {
        await deleteRoom(roomId);
      }
      removeRecentRoom(roomId);
      setHistory((prev) => prev.filter((r) => r.roomId !== roomId));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="page-shell">
      <Navbar />

      <main className="home-main">
        <section className="section-block">
          <div style={{ marginBottom: '1rem' }}>
            <Link to="/" className="auth-back-link">
              <ArrowLeft size={14} />
              <span>Back to Home</span>
            </Link>
          </div>

          <div className="history-page-header">
            <div>
              <h1 className="history-page-title">
                <History size={22} className="icon-accent" />
                <span>{user ? 'My Interview Rooms' : 'Recent Interview Rooms'}</span>
              </h1>
              <p className="history-page-subtitle">
                {user ? (
                  'Saved to your account in MongoDB. Reopen active sessions or review closed rooms in read-only mode.'
                ) : (
                  <>
                    Stored in this browser.{' '}
                    <Link to="/auth" className="inline-link">
                      Sign in to sync across devices
                    </Link>
                    .
                  </>
                )}
              </p>
            </div>

            <Link to="/create" className="btn btn-primary btn-sm">
              <Plus size={14} />
              <span>New Room</span>
            </Link>
          </div>

          {error && (
            <div className="alert-banner alert-error" style={{ marginBottom: '1rem' }} role="alert">
              {error}
            </div>
          )}

          {loadingHistory ? (
            <div className="surface-card">
              <div className="skeleton-line" style={{ width: '40%' }} />
              <div className="skeleton-line" style={{ width: '65%' }} />
            </div>
          ) : history.length === 0 ? (
            <div className="surface-card empty-box">
              <p>
                No rooms in history yet.{' '}
                <Link to="/create" className="inline-link">Create a room</Link> or{' '}
                <Link to="/join" className="inline-link">join an existing one</Link> to see it listed here.
              </p>
            </div>
          ) : (
            <div className="history-table">
              {history.map((item) => (
                <div key={item.roomId} className="history-row">
                  <div className="history-row-main">
                    <span className="history-row-title">{item.title}</span>
                    <div className="history-row-meta">
                      <span className="mono-chip">{item.roomId}</span>
                      <span className="mono-chip">{item.language}</span>
                      {item.isClosed ? (
                        <StatusIndicator status="error" label="Closed" />
                      ) : (
                        <StatusIndicator status="success" label="Active" />
                      )}
                      <span className="history-date">
                        Updated {new Date(item.updatedAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                  <div className="history-row-actions">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        if (user?.name) {
                          sessionStorage.setItem('collab_display_name', user.name);
                        }
                        navigate(`/room/${item.roomId}`);
                      }}
                    >
                      <ExternalLink size={13} />
                      <span>Open</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleDeleteRoom(item.roomId)}
                      title={user ? 'Delete room' : 'Remove from recent'}
                      aria-label={user ? `Delete ${item.title}` : `Remove ${item.title}`}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}

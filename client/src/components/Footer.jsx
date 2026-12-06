import { Link } from 'react-router-dom';
import { Code2 } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="footer-brand-col">
          <Link to="/" className="navbar-brand">
            <span className="brand-icon-box">
              <Code2 size={15} color="#FFFFFF" />
            </span>
            <span className="brand-text">
              Code<span className="brand-accent">Room</span>
            </span>
          </Link>
          <p className="footer-desc">
            A focused collaborative coding environment combining Monaco Editor, Yjs CRDTs,
            WebRTC audio/video, Web Workers, and multi-language execution.
          </p>
        </div>

        <div className="footer-links-grid">
          <div className="footer-col">
            <h4>Workspace</h4>
            <Link to="/create">Create Room</Link>
            <Link to="/join">Join Room</Link>
            <Link to="/history">History</Link>
            <a href="/#how-it-works">How It Works</a>
          </div>

          <div className="footer-col">
            <h4>Account</h4>
            <Link to="/auth">Sign In / Register</Link>
            <a href="/#capabilities">Capabilities</a>
          </div>
        </div>
      </div>

      <div className="footer-bottom">
        <span>CodeRoom &middot; Technical Interview Workspace</span>
        <span className="mono-meta">React &middot; Monaco &middot; Yjs &middot; Socket.IO &middot; WebRTC &middot; MongoDB</span>
      </div>
    </footer>
  );
}

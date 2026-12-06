import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Code2,
  GitBranch,
  Lock,
  Plus,
  Terminal,
  Video,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import StatusIndicator from '../components/ui/StatusIndicator';

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Create an Interview Room',
    description:
      'Set a session title and default language to spin up a private collaborative room.',
  },
  {
    step: '02',
    title: 'Invite via Link',
    description:
      'Share the room URL or ID. Candidates join with a display name—no mandatory sign-up.',
  },
  {
    step: '03',
    title: 'Collaborate in Real Time',
    description:
      'Edit together with Yjs CRDTs, inspect live cursors, run code, chat, and talk over WebRTC.',
  },
  {
    step: '04',
    title: 'Close & Review',
    description:
      'Hosts can close the room to end the session for guests while retaining read-only review access.',
  },
];

const CAPABILITY_ROWS = [
  {
    icon: GitBranch,
    tag: 'Yjs CRDT + Socket.IO',
    title: 'Real-Time Code Synchronization & Presence',
    description:
      'Concurrent edits merge deterministically via Yjs without overwriting work. Colored cursors and name tags track every participant inside Monaco Editor.',
  },
  {
    icon: Terminal,
    tag: 'Web Workers + Local Runtimes',
    title: 'Code Editor & Multi-Language Execution',
    description:
      'JavaScript runs on an isolated browser Web Worker with a 5-second infinite-loop timeout. Python, TypeScript, Java, and C++ execute with custom stdin support.',
  },
  {
    icon: Video,
    tag: 'WebRTC Peer-to-Peer',
    title: 'Built-In Video & Audio Collaboration',
    description:
      'Negotiate direct peer-to-peer audio and video streams over Socket.IO signaling, complete with mic/camera toggles and synced camera-off avatars.',
  },
  {
    icon: Lock,
    tag: 'MongoDB Atlas + JWT',
    title: 'Secure Interview Workflow & History',
    description:
      'Host-only Close Room permissions, persistent room snapshots, optional JWT accounts, and read-only archived review for closed interviews.',
  },
];

export default function HomePage() {
  return (
    <div className="page-shell">
      <Navbar />

      <main className="home-main">
        {/* Hero Section */}
        <section className="hero-split">
          <div className="hero-copy">
            <div className="eyebrow-pill">
              <Code2 size={13} />
              <span>Technical Interview Workspace</span>
            </div>
            <h1 className="hero-title">Better Interviews. Real-Time Collaboration.</h1>
            <p className="hero-subtitle">
              A focused coding environment combining a VS Code-style Monaco editor,
              conflict-free Yjs synchronization, WebRTC video and audio, and multi-language
              execution in a single sharable room.
            </p>
            <div className="hero-cta-row">
              <Link to="/create" className="btn btn-primary">
                <Plus size={15} />
                <span>Create Interview Room</span>
              </Link>
              <Link to="/join" className="btn btn-secondary">
                <span>Join a Room</span>
                <ArrowRight size={14} />
              </Link>
            </div>
          </div>

          {/* Illustrative Workspace Preview */}
          <div className="hero-preview" aria-label="Illustrative workspace preview">
            <div className="preview-chrome">
              <div className="preview-chrome-left">
                <span className="preview-title">Frontend System Round</span>
                <span className="mono-chip">room/k9x2m4p1</span>
              </div>
              <StatusIndicator status="success" label="Synced" />
            </div>

            <div className="preview-body">
              <div className="preview-editor">
                <div className="preview-editor-tab">
                  <span>solution.js</span>
                  <span className="preview-cursor-tag">Alex · Ln 4</span>
                </div>
                <pre className="preview-code">
                  <code>{`function twoSum(nums, target) {\n  const seen = new Map();\n  for (let i = 0; i < nums.length; i++) {\n    const diff = target - nums[i];\n    if (seen.has(diff)) return [seen.get(diff), i];\n    seen.set(nums[i], i);\n  }\n}`}</code>
                </pre>
              </div>
              <div className="preview-rail">
                <div className="preview-rail-block">
                  <span className="preview-rail-label">Video &amp; Audio</span>
                  <div className="preview-av-row">
                    <span className="preview-av">A</span>
                    <span className="preview-av preview-av-alt">S</span>
                  </div>
                </div>
                <div className="preview-rail-block">
                  <span className="preview-rail-label">Output · 1.4ms</span>
                  <code className="preview-out">&gt; [0, 1]</code>
                </div>
              </div>
            </div>
            <div className="preview-caption">
              Illustrative preview of the collaborative workspace
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="section-block section-divider">
          <div className="section-header-inline">
            <div>
              <span className="section-eyebrow">Workflow</span>
              <h2>How It Works</h2>
              <p>From room creation to collaborative coding and post-interview review.</p>
            </div>
          </div>

          <div className="steps-grid">
            {HOW_IT_WORKS_STEPS.map((item) => (
              <div key={item.step} className="step-card">
                <span className="step-number">{item.step}</span>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Capabilities */}
        <section id="capabilities" className="section-block section-divider">
          <div className="section-header-inline">
            <div>
              <span className="section-eyebrow">Architecture &amp; Capabilities</span>
              <h2>Built for Technical Clarity</h2>
              <p>
                Purpose-built primitives for low-latency editing, isolated execution,
                and peer-to-peer communication.
              </p>
            </div>
          </div>

          <div className="capabilities-grid">
            {CAPABILITY_ROWS.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="capability-card">
                  <div className="capability-top">
                    <span className="capability-icon">
                      <Icon size={17} />
                    </span>
                    <span className="mono-chip">{item.tag}</span>
                  </div>
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}

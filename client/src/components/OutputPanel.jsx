import { useState } from 'react';
import { ChevronDown, ChevronRight, Terminal, Trash2 } from 'lucide-react';
import PanelHeader from './ui/PanelHeader';
import StatusIndicator from './ui/StatusIndicator';

export default function OutputPanel({
  logs,
  status,
  durationMs,
  runtimeLabel,
  stdin,
  onStdinChange,
  onClear,
}) {
  const [showStdin, setShowStdin] = useState(false);

  const statusBadge =
    status === 'running' ? (
      <StatusIndicator status="warning" label="Running..." />
    ) : status === 'success' ? (
      <StatusIndicator
        status="success"
        label={`Done${durationMs !== null ? ` · ${durationMs}ms` : ''}`}
      />
    ) : status === 'error' ? (
      <StatusIndicator status="error" label="Error" />
    ) : status === 'timeout' ? (
      <StatusIndicator status="error" label="Timed Out" />
    ) : null;

  return (
    <aside className="output-panel">
      <PanelHeader
        icon={Terminal}
        title="Output"
        badge={
          <>
            {statusBadge}
            {runtimeLabel && <span className="runtime-pill">{runtimeLabel}</span>}
          </>
        }
        actions={
          <button
            type="button"
            className="btn btn-secondary btn-xs"
            onClick={onClear}
            title="Clear console output"
          >
            <Trash2 size={12} />
            <span>Clear</span>
          </button>
        }
      />

      <div className="stdin-section">
        <button
          type="button"
          className="stdin-toggle"
          onClick={() => setShowStdin((v) => !v)}
          aria-expanded={showStdin}
        >
          {showStdin ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
          <span>Standard Input (stdin)</span>
          {stdin.trim() && <span className="runtime-pill">Active</span>}
        </button>
        {showStdin && (
          <textarea
            className="stdin-textarea"
            rows={3}
            placeholder="Enter input lines for Python / C++ / Java..."
            value={stdin}
            onChange={(e) => onStdinChange(e.target.value)}
          />
        )}
      </div>

      <div className="output-body">
        {logs.length === 0 ? (
          <div className="panel-empty-state">
            {status === 'running'
              ? 'Executing code...'
              : 'Click "Run Code" to execute JavaScript (Web Worker) or Python, TypeScript, Java, and C++.'}
          </div>
        ) : (
          logs.map((entry, idx) => (
            <div key={idx} className={`output-line output-${entry.level}`}>
              <span className="output-prefix" aria-hidden="true">&gt;</span>
              <pre>{entry.text}</pre>
            </div>
          ))
        )}
      </div>
    </aside>
  );
}

export default function StatusIndicator({ status = 'neutral', label, title }) {
  return (
    <span className={`status-indicator status-indicator-${status}`} title={title || label}>
      <span className="status-indicator-dot" aria-hidden="true" />
      {label && <span className="status-indicator-label">{label}</span>}
    </span>
  );
}

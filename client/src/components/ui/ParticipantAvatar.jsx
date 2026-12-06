export default function ParticipantAvatar({ name = 'Guest', color = '#637545', size = 'sm' }) {
  const initial = (name.trim().charAt(0) || 'G').toUpperCase();
  return (
    <span
      className={`participant-avatar participant-avatar-${size}`}
      style={{ backgroundColor: color }}
      aria-hidden="true"
    >
      {initial}
    </span>
  );
}

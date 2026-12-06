import { useEffect, useRef } from 'react';
import {
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Video,
  VideoOff,
} from 'lucide-react';
import PanelHeader from './ui/PanelHeader';
import ParticipantAvatar from './ui/ParticipantAvatar';
import StatusIndicator from './ui/StatusIndicator';

function VideoTile({ stream, label, muted = false, cameraOff = false, color = '#637545' }) {
  const videoRef = useRef(null);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream, cameraOff]);

  return (
    <div className="video-tile">
      {stream && (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={muted}
          className="video-element"
          style={{ display: cameraOff ? 'none' : 'block' }}
        />
      )}
      {(!stream || cameraOff) && (
        <div className="video-placeholder">
          <ParticipantAvatar name={label} color={color} size="lg" />
        </div>
      )}
      <span className="video-label">{label}</span>
    </div>
  );
}

export default function VideoCallPanel({
  displayName,
  inCall,
  micEnabled,
  camEnabled,
  localStream,
  remoteStreams,
  mediaError,
  onJoin,
  onLeave,
  onToggleMic,
  onToggleCamera,
}) {
  return (
    <section className="video-panel">
      <PanelHeader
        icon={Video}
        title="Video & Audio"
        badge={
          inCall ? (
            <StatusIndicator status="success" label="Live" />
          ) : (
            <StatusIndicator status="neutral" label="Idle" />
          )
        }
        actions={
          !inCall ? (
            <button
              type="button"
              className="btn btn-primary btn-xs"
              onClick={onJoin}
            >
              <PhoneCall size={12} />
              <span>Join Call</span>
            </button>
          ) : (
            <div className="video-controls">
              <button
                type="button"
                className={`btn btn-xs ${micEnabled ? 'btn-secondary' : 'btn-danger'}`}
                onClick={onToggleMic}
                title={micEnabled ? 'Mute microphone' : 'Unmute microphone'}
                aria-label={micEnabled ? 'Mute microphone' : 'Unmute microphone'}
              >
                {micEnabled ? <Mic size={13} /> : <MicOff size={13} />}
              </button>
              <button
                type="button"
                className={`btn btn-xs ${camEnabled ? 'btn-secondary' : 'btn-danger'}`}
                onClick={onToggleCamera}
                title={camEnabled ? 'Turn camera off' : 'Turn camera on'}
                aria-label={camEnabled ? 'Turn camera off' : 'Turn camera on'}
              >
                {camEnabled ? <Video size={13} /> : <VideoOff size={13} />}
              </button>
              <button
                type="button"
                className="btn btn-danger btn-xs"
                onClick={onLeave}
                title="Leave call"
                aria-label="Leave call"
              >
                <PhoneOff size={13} />
              </button>
            </div>
          )
        }
      />

      {mediaError && <div className="video-error">{mediaError}</div>}

      {inCall ? (
        <div className="video-grid">
          <VideoTile
            stream={localStream}
            label={`${displayName} (You)`}
            muted
            cameraOff={!camEnabled}
            color="#637545"
          />
          {remoteStreams.map((peer) => (
            <VideoTile
              key={peer.peerId}
              stream={peer.stream}
              label={peer.name}
              cameraOff={peer.camEnabled === false}
              color="#687D9B"
            />
          ))}
        </div>
      ) : (
        <div className="video-empty-state">
          <span>Join call to start peer-to-peer audio and video with room participants.</span>
        </div>
      )}
    </section>
  );
}

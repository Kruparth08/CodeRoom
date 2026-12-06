import { useCallback, useEffect, useRef, useState } from 'react';

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

export function useWebRTC({ socket, roomId }) {
  const [inCall, setInCall] = useState(false);
  const [micEnabled, setMicEnabled] = useState(true);
  const [camEnabled, setCamEnabled] = useState(true);
  const [localStream, setLocalStream] = useState(null);
  const [remoteStreams, setRemoteStreams] = useState([]); // [{ peerId, name, stream }]
  const [mediaError, setMediaError] = useState('');

  const localStreamRef = useRef(null);
  const micEnabledRef = useRef(true);
  const camEnabledRef = useRef(true);
  const peersRef = useRef(new Map()); // peerId -> { pc, pendingCandidates, name, camEnabled, micEnabled }

  const closePeer = useCallback((peerId) => {
    const entry = peersRef.current.get(peerId);
    if (entry) {
      entry.pc.close();
      peersRef.current.delete(peerId);
    }
    setRemoteStreams((prev) => prev.filter((item) => item.peerId !== peerId));
  }, []);

  const cleanupAllPeers = useCallback(() => {
    peersRef.current.forEach((entry) => entry.pc.close());
    peersRef.current.clear();
    setRemoteStreams([]);
  }, []);

  const createPeerConnection = useCallback(
    (peerId, peerName, initialCam = true, initialMic = true) => {
      if (peersRef.current.has(peerId)) {
        return peersRef.current.get(peerId);
      }

      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      const entry = {
        pc,
        pendingCandidates: [],
        name: peerName || 'Participant',
        camEnabled: initialCam,
        micEnabled: initialMic,
      };
      peersRef.current.set(peerId, entry);

      const stream = localStreamRef.current;
      if (stream) {
        stream.getTracks().forEach((track) => {
          pc.addTrack(track, stream);
        });
      }

      pc.onicecandidate = (event) => {
        if (event.candidate && socket) {
          socket.emit('webrtc-ice-candidate', {
            targetId: peerId,
            candidate: event.candidate,
          });
        }
      };

      pc.ontrack = (event) => {
        const [remoteStream] = event.streams;
        if (!remoteStream) return;
        setRemoteStreams((prev) => {
          const exists = prev.some((item) => item.peerId === peerId);
          if (exists) {
            return prev.map((item) =>
              item.peerId === peerId
                ? {
                    ...item,
                    stream: remoteStream,
                    camEnabled: entry.camEnabled,
                    micEnabled: entry.micEnabled,
                  }
                : item
            );
          }
          return [
            ...prev,
            {
              peerId,
              name: entry.name,
              stream: remoteStream,
              camEnabled: entry.camEnabled,
              micEnabled: entry.micEnabled,
            },
          ];
        });
      };

      pc.onconnectionstatechange = () => {
        if (
          pc.connectionState === 'failed' ||
          pc.connectionState === 'closed' ||
          pc.connectionState === 'disconnected'
        ) {
          closePeer(peerId);
        }
      };

      return entry;
    },
    [socket, closePeer]
  );

  useEffect(() => {
    if (!socket) return;

    const handlePeerJoined = async ({
      peerId,
      user,
      camEnabled: peerCam = true,
      micEnabled: peerMic = true,
    }) => {
      if (!localStreamRef.current) return;
      const entry = createPeerConnection(peerId, user?.name, peerCam, peerMic);
      try {
        const offer = await entry.pc.createOffer();
        await entry.pc.setLocalDescription(offer);
        socket.emit('webrtc-offer', {
          targetId: peerId,
          roomId,
          offer,
          camEnabled: camEnabledRef.current,
          micEnabled: micEnabledRef.current,
        });
      } catch (err) {
        console.error('[WebRTC] Failed to create offer:', err);
      }
    };

    const handleOffer = async ({
      fromId,
      offer,
      user,
      camEnabled: peerCam = true,
      micEnabled: peerMic = true,
    }) => {
      if (!localStreamRef.current) return;
      const entry = createPeerConnection(fromId, user?.name, peerCam, peerMic);
      try {
        await entry.pc.setRemoteDescription(new RTCSessionDescription(offer));
        for (const candidate of entry.pendingCandidates) {
          await entry.pc.addIceCandidate(new RTCIceCandidate(candidate));
        }
        entry.pendingCandidates = [];

        const answer = await entry.pc.createAnswer();
        await entry.pc.setLocalDescription(answer);
        socket.emit('webrtc-answer', {
          targetId: fromId,
          answer,
          camEnabled: camEnabledRef.current,
          micEnabled: micEnabledRef.current,
        });
      } catch (err) {
        console.error('[WebRTC] Failed to handle offer:', err);
      }
    };

    const handleAnswer = async ({
      fromId,
      answer,
      camEnabled: peerCam = true,
      micEnabled: peerMic = true,
    }) => {
      const entry = peersRef.current.get(fromId);
      if (!entry) return;
      entry.camEnabled = peerCam;
      entry.micEnabled = peerMic;
      setRemoteStreams((prev) =>
        prev.map((item) =>
          item.peerId === fromId
            ? { ...item, camEnabled: peerCam, micEnabled: peerMic }
            : item
        )
      );
      try {
        await entry.pc.setRemoteDescription(new RTCSessionDescription(answer));
        for (const candidate of entry.pendingCandidates) {
          await entry.pc.addIceCandidate(new RTCIceCandidate(candidate));
        }
        entry.pendingCandidates = [];
      } catch (err) {
        console.error('[WebRTC] Failed to handle answer:', err);
      }
    };

    const handleMediaState = ({ peerId, camEnabled: peerCam, micEnabled: peerMic }) => {
      const entry = peersRef.current.get(peerId);
      if (entry) {
        entry.camEnabled = peerCam;
        entry.micEnabled = peerMic;
      }
      setRemoteStreams((prev) =>
        prev.map((item) =>
          item.peerId === peerId
            ? { ...item, camEnabled: peerCam, micEnabled: peerMic }
            : item
        )
      );
    };

    const handleIceCandidate = async ({ fromId, candidate }) => {
      const entry = peersRef.current.get(fromId);
      if (!entry) return;
      try {
        if (entry.pc.remoteDescription) {
          await entry.pc.addIceCandidate(new RTCIceCandidate(candidate));
        } else {
          entry.pendingCandidates.push(candidate);
        }
      } catch (err) {
        console.error('[WebRTC] Failed to add ICE candidate:', err);
      }
    };

    const handlePeerLeft = ({ peerId }) => {
      closePeer(peerId);
    };

    socket.on('webrtc-peer-joined', handlePeerJoined);
    socket.on('webrtc-offer', handleOffer);
    socket.on('webrtc-answer', handleAnswer);
    socket.on('webrtc-ice-candidate', handleIceCandidate);
    socket.on('webrtc-peer-left', handlePeerLeft);
    socket.on('webrtc-media-state', handleMediaState);

    return () => {
      socket.off('webrtc-peer-joined', handlePeerJoined);
      socket.off('webrtc-offer', handleOffer);
      socket.off('webrtc-answer', handleAnswer);
      socket.off('webrtc-ice-candidate', handleIceCandidate);
      socket.off('webrtc-peer-left', handlePeerLeft);
      socket.off('webrtc-media-state', handleMediaState);
    };
  }, [socket, roomId, createPeerConnection, closePeer]);

  const leaveCall = useCallback(() => {
    if (socket && roomId) {
      socket.emit('webrtc-leave', { roomId });
    }
    cleanupAllPeers();
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }
    setLocalStream(null);
    setInCall(false);
    setMicEnabled(true);
    setCamEnabled(true);
  }, [socket, roomId, cleanupAllPeers]);

  useEffect(() => {
    return () => {
      cleanupAllPeers();
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => track.stop());
        localStreamRef.current = null;
      }
    };
  }, [cleanupAllPeers]);

  const joinCall = useCallback(async () => {
    setMediaError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setMediaError('Camera/microphone access is not supported in this browser.');
      return;
    }

    let stream = null;
    let hasVideo = true;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });
    } catch {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: false,
          audio: true,
        });
        hasVideo = false;
      } catch (err) {
        setMediaError(
          err?.message || 'Permission denied for microphone/camera.'
        );
        return;
      }
    }

    localStreamRef.current = stream;
    micEnabledRef.current = true;
    camEnabledRef.current = hasVideo;
    setLocalStream(stream);
    setMicEnabled(true);
    setCamEnabled(hasVideo);
    setInCall(true);

    socket?.emit('webrtc-join', {
      roomId,
      camEnabled: hasVideo,
      micEnabled: true,
    });
  }, [socket, roomId]);

  const toggleMic = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const next = !micEnabled;
    stream.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
    micEnabledRef.current = next;
    setMicEnabled(next);
    socket?.emit('webrtc-media-state', {
      roomId,
      camEnabled: camEnabledRef.current,
      micEnabled: next,
    });
  }, [micEnabled, socket, roomId]);

  const toggleCamera = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const next = !camEnabled;
    stream.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
    camEnabledRef.current = next;
    setCamEnabled(next);
    socket?.emit('webrtc-media-state', {
      roomId,
      camEnabled: next,
      micEnabled: micEnabledRef.current,
    });
  }, [camEnabled, socket, roomId]);

  return {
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
  };
}

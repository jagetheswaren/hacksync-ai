import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { io } from 'socket.io-client';
import { LiveKitRoom, VideoConference } from '@livekit/components-react';
import '@livekit/components-styles';
import api, { getSocketOrigin } from '../api/client';
import { useAuth } from '../context/AuthContext';
import DocumentViewer from '../components/DocumentViewer';

export default function LiveMeeting() {
  const { meetingId } = useParams();
  const { user } = useAuth();
  const [meeting, setMeeting] = useState(null);
  const [accessError, setAccessError] = useState('');
  const [teamFiles, setTeamFiles] = useState([]);
  const [lkAuth, setLkAuth] = useState(null);
  const [lkConnected, setLkConnected] = useState(true);
  const [lkError, setLkError] = useState('');
  const [notes, setNotes] = useState('');
  const [notesSaved, setNotesSaved] = useState('');
  const [chat, setChat] = useState([]);
  const [msg, setMsg] = useState('');
  const [camOn, setCamOn] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [participants, setParticipants] = useState([]);
  const [offline, setOffline] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);

  // Presentation sync state
  const [activeFile, setActiveFile] = useState(null);
  const [slide, setSlide] = useState(1);

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const socketRef = useRef(null);
  const filesRef = useRef([]);
  const userNameRef = useRef(user?.name);

  useEffect(() => {
    filesRef.current = teamFiles;
  }, [teamFiles]);

  useEffect(() => {
    userNameRef.current = user?.name;
  }, [user?.name]);

  const fetchToken = () => {
    setLkError('');
    setLkConnected(true);
    api
      .post(`/meetings/${meetingId}/token`)
      .then((r) => setLkAuth(r.data))
      .catch((err) => {
        setLkError(err.response?.data?.message || 'Unable to obtain meeting token.');
      });
  };

  useEffect(() => {
    setAccessError('');
    api
      .get(`/meetings/${meetingId}`)
      .then((r) => {
        const m = r.data.meeting;
        setMeeting(m);
        setNotes(m.notes || '');
        setParticipants(m.activeParticipants || []);
        if (m.activePresentation?.fileId) {
          setActiveFile({
            _id: m.activePresentation.fileId,
            originalName: m.activePresentation.fileName,
            fileCategory: m.activePresentation.fileCategory,
            extension: m.activePresentation.fileName?.toLowerCase().endsWith('.pptx') ? '.pptx' : '.pdf',
          });
          setSlide(m.activePresentation.slide || 1);
        }
        if (m?.team?._id) {
          api
            .get(`/files/team/${m.team._id}`)
            .then((fRes) => {
              const presentable = (fRes.data.files || []).filter(
                (f) => f.fileCategory === 'pdf' || f.fileCategory === 'presentation'
              );
              setTeamFiles(presentable);
            })
            .catch(() => {});
        }
      })
      .catch((err) => {
        setAccessError(err.response?.data?.message || 'You do not have access to this meeting.');
      });

    fetchToken();

    const socket = io(getSocketOrigin(), { withCredentials: true });
    socketRef.current = socket;

    const joinRoom = () => {
      socket.emit('meeting:join', { meetingId, user: userNameRef.current });
    };
    socket.on('connect', joinRoom);
    if (socket.connected) joinRoom();

    socket.on('meeting:chat', (m) => setChat((prev) => [...prev, m]));

    socket.on('meeting:present', ({ fileId, fileName, fileCategory, slide: s }) => {
      if (!fileId) return;
      const found = filesRef.current.find((f) => f._id === fileId) || {
        _id: fileId,
        originalName: fileName,
        fileCategory,
        extension: fileName?.toLowerCase().endsWith('.pptx') ? '.pptx' : '.pdf',
      };
      setActiveFile(found);
      setSlide(s || 1);
    });

    socket.on('meeting:stop-present', () => {
      setActiveFile(null);
      setSlide(1);
    });

    socket.on('meeting:slide', ({ slide: s }) => {
      setSlide(s || 1);
    });

    socket.on('meeting:participants', ({ participants: list }) => {
      setParticipants(Array.isArray(list) ? list : []);
    });

    socket.on('meeting:ended', ({ endedAt }) => {
      setMeeting((prev) => (prev ? { ...prev, status: 'ended', endedAt } : prev));
      setLkConnected(false);
      setParticipants([]);
    });

    // Offline detection
    const handleOnline = () => setOffline(false);
    const handleOffline = () => setOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      socket.off('connect', joinRoom);
      socket.disconnect();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [meetingId]);

  if (accessError) {
    return (
      <div className="container animate-up" style={{ maxWidth: 620, paddingTop: 32 }}>
        <div className="card" style={{ borderColor: 'var(--accent)' }}>
          <p className="cap" style={{ color: 'var(--accent)' }}>Access Restricted</p>
          <h2 style={{ margin: '8px 0 12px' }}>{accessError}</h2>
          <Link to="/teams" className="btn btn-sm">Back to Teams</Link>
        </div>
      </div>
    );
  }

  const canPresent =
    meeting &&
    (String(meeting.host?._id || meeting.host) === String(user?._id) ||
      String(meeting.team?.leader) === String(user?._id) ||
      user?.role === 'organizer');

  const startPresenting = (file) => {
    setActiveFile(file);
    setSlide(1);
    socketRef.current?.emit('meeting:present', {
      meetingId,
      fileId: file._id,
      fileName: file.originalName,
      fileCategory: file.fileCategory,
      slide: 1,
    });
  };

  const stopPresenting = () => {
    setActiveFile(null);
    setSlide(1);
    socketRef.current?.emit('meeting:stop-present', { meetingId });
  };

  const changeSlide = (nextSlide) => {
    setSlide(nextSlide);
    socketRef.current?.emit('meeting:slide', { meetingId, slide: nextSlide });
  };

  const toggleCam = async () => {
    setLkError('');
    if (camOn) {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (videoRef.current) videoRef.current.srcObject = null;
      setCamOn(false);
      return;
    }
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        setLkError('Camera and microphone APIs are unavailable in this browser context.');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setCamOn(true);
    } catch (err) {
      setLkError(
        err?.name === 'NotAllowedError'
          ? 'Camera/microphone permission was denied. Allow access in browser site settings and retry.'
          : err?.message || 'Could not start camera and microphone.'
      );
    }
  };

  const shareScreen = async () => {
    setLkError('');
    try {
      if (!navigator.mediaDevices?.getDisplayMedia) {
        setLkError('Screen sharing is not supported in this browser.');
        return;
      }
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setSharing(true);
    } catch (err) {
      if (err?.name !== 'AbortError') {
        setLkError(
          err?.name === 'NotAllowedError'
            ? 'Screen sharing permission was denied.'
            : err?.message || 'Could not start screen share.'
        );
      }
    }
  };

  const sendChat = (e) => {
    e.preventDefault();
    if (!msg.trim()) return;
    socketRef.current?.emit('meeting:chat', {
      meetingId,
      message: { text: msg },
    });
    setMsg('');
  };

  const saveNotes = async () => {
    if (!meeting) return;
    await api.put(`/meetings/${meeting._id}`, { notes });
    setNotesSaved('Saved');
    setTimeout(() => setNotesSaved(''), 2000);
  };

  const endMeeting = async () => {
    if (!meeting) return;
    const { data } = await api.put(`/meetings/${meeting._id}/end`);
    setMeeting((prev) => ({ ...prev, status: data.meeting.status, endedAt: data.meeting.endedAt }));
    setLkConnected(false);
  };

  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;

  return (
    <div className="meeting" aria-label="Live meeting room">
      {/* Offline banner */}
      {offline && (
        <div className="meeting__offline" role="status" aria-live="polite">
          You're offline. Reconnecting…
        </div>
      )}

      <header className="meeting__header" role="banner">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div style={{ minWidth: 0 }}>
            <p className="cap" style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
              <span className="live-dot" />
              {meeting?.status === 'ended' ? 'Ended Meeting' : 'Live Meeting Room'} · {meeting?.meetingCode || meetingId}
            </p>
            <h1 style={{ fontSize: 'clamp(20px, 4vw, 36px)', margin: '4px 0 0', overflowWrap: 'anywhere' }}>{meeting?.title || 'Team Sync'}</h1>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {participants.length > 0 && (
              <span className="cap" style={{ alignSelf: 'center' }}>In room: {participants.length}</span>
            )}
            {canPresent && meeting?.status !== 'ended' && (
              <button type="button" onClick={endMeeting} className="btn btn-outline btn-sm">
                End Meeting
              </button>
            )}
            <button
              type="button"
              onClick={() => setPanelOpen(!panelOpen)}
              className="btn btn-sm"
              aria-expanded={panelOpen}
              aria-controls="meeting-panel"
              style={{ display: isMobile ? 'inline-flex' : 'none' }}
            >
              {panelOpen ? 'Close Panel' : 'Open Panel'}
            </button>
          </div>
        </div>
        {participants.length > 0 && !isMobile && (
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
            <span className="cap">Participants:</span>
            {participants.map((p, idx) => (
              <span key={p.user || idx} className="tag">{p.name}</span>
            ))}
          </div>
        )}
      </header>

      <main className="meeting__main">
        <section className="meeting__stage" aria-label="Video stage">
          {activeFile && !isMobile && (
            <DocumentViewer
              file={activeFile}
              slide={slide}
              onSlideChange={changeSlide}
              canControl={Boolean(canPresent)}
              style={{ flex: '0 0 auto', maxHeight: '40vh', minHeight: 0 }}
            />
          )}
          {lkAuth?.configured ? (
            lkConnected ? (
              <div className="meeting__video-grid" style={{ flex: 1, minHeight: 0, position: 'relative' }}>
                <LiveKitRoom
                  video={true}
                  audio={true}
                  connect={true}
                  token={lkAuth.token}
                  serverUrl={lkAuth.serverUrl}
                  data-lk-theme="default"
                  style={{ width: '100%', height: '100%' }}
                  onDisconnected={() => setLkConnected(false)}
                  onError={(err) => setLkError(err?.message || 'LiveKit media error')}
                >
                  <VideoConference />
                </LiveKitRoom>
              </div>
            ) : (
              <div className="meeting__video-grid" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#161615', border: '2px solid var(--border)' }}>
                <p className="cap" style={{ marginBottom: 10, color: '#fff' }}>Disconnected from video room</p>
                <button type="button" onClick={fetchToken} className="btn btn-red">
                  Rejoin Meeting →
                </button>
              </div>
            )
          ) : (
            <>
              {lkError && (
                <div style={{ padding: 12, border: '1px solid var(--accent-fill)', color: 'var(--accent-fill)', marginBottom: 12, fontSize: 13, background: 'rgba(224,50,45,0.1)' }}>
                  {lkError}
                </div>
              )}
              <div className="meeting__video-grid" style={{ flex: 1, minHeight: 0, position: 'relative', background: '#161615', border: '2px solid var(--border)' }}>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  aria-label="Local camera preview"
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              </div>
              <div style={{ display: 'flex', gap: 10, marginTop: 14, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center' }}>
                <button type="button" onClick={toggleCam} className="btn btn-sm">{camOn ? 'Stop Camera' : 'Start Camera & Mic'}</button>
                <button type="button" onClick={shareScreen} className="btn btn-red btn-sm">{sharing ? 'Sharing Screen' : 'Share Screen / PPT'}</button>
                <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>Local WebRTC preview (configure LIVEKIT_* for multi-user SFU)</span>
              </div>
            </>
          )}
        </section>

        <aside id="meeting-panel" className={`meeting__panel ${panelOpen ? 'is-open' : ''}`} aria-label="Meeting panel: chat, notes, participants, presentation">
          <div className="meeting__panel-tabs" role="tablist" aria-label="Panel sections">
            <button role="tab" aria-selected={true} className="meeting__tab-btn" style={{ flex: 1 }}>Notes</button>
            <button role="tab" aria-selected={false} className="meeting__tab-btn" style={{ flex: 1 }}>Chat</button>
            <button role="tab" aria-selected={false} className="meeting__tab-btn" style={{ flex: 1 }}>People</button>
            {activeFile && <button role="tab" aria-selected={false} className="meeting__tab-btn" style={{ flex: 1 }}>Slides</button>}
            {canPresent && teamFiles.length > 0 && <button role="tab" aria-selected={false} className="meeting__tab-btn" style={{ flex: 1 }}>Present</button>}
          </div>

          <div role="tabpanel" className="meeting__panel-content">
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <p className="cap">Collaborative Meeting Notes</p>
                {notesSaved && <span style={{ fontSize: 12, color: 'var(--accent)' }}>{notesSaved}</span>}
              </div>
              <label htmlFor="meeting-notes" className="cap">Collaborative Meeting Notes</label>
              <textarea id="meeting-notes" className="in" style={{ minHeight: 130, flex: 1, minWidth: 0 }} value={notes} onChange={(e) => setNotes(e.target.value)} />
              <button type="button" onClick={saveNotes} className="btn btn-outline btn-sm" style={{ marginTop: 8 }}>Save Notes</button>
            </div>

            <div style={{ borderTop: '1px solid var(--divider)', marginTop: 14, paddingTop: 10 }}>
              <p className="cap" style={{ marginBottom: 6 }}>Meeting Chat</p>
              <div role="log" aria-live="polite" aria-atomic="false" style={{ flex: 1, minHeight: 0, overflowY: 'auto', marginBottom: 8, fontSize: 13 }}>
                {chat.map((c, i) => (
                  <div key={i} style={{ marginBottom: 4 }}><strong>{c.sender}:</strong> {c.text}</div>
                ))}
              </div>
              <form onSubmit={sendChat} style={{ display: 'flex', gap: 6 }}>
                <input className="in" style={{ minHeight: 36, flex: 1, minWidth: 0 }} placeholder="Message..." value={msg} onChange={(e) => setMsg(e.target.value)} />
                <button type="submit" className="btn btn-sm">Send</button>
              </form>
            </div>

            <div style={{ borderTop: '1px solid var(--divider)', marginTop: 14, paddingTop: 10 }}>
              <p className="cap" style={{ marginBottom: 6 }}>Participants ({participants.length})</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {participants.map((p, idx) => (
                  <div key={p.user || idx} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span className="ini" style={{ background: p.isLocal ? 'var(--accent-fill)' : 'var(--ink)' }}>{(p.name || 'U').split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()}</span>
                    <div>
                      <b>{p.name}</b>
                      <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>{p.isLocal ? 'You' : 'Participant'}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {activeFile && (
              <div style={{ borderTop: '1px solid var(--divider)', marginTop: 14, paddingTop: 10 }}>
                <p className="cap" style={{ marginBottom: 6 }}>Presentation</p>
                <DocumentViewer
                  file={activeFile}
                  slide={slide}
                  onSlideChange={changeSlide}
                  canControl={Boolean(canPresent)}
                  style={{ flex: 1, minHeight: 0, minWidth: 0 }}
                />
              </div>
            )}

            {canPresent && teamFiles.length > 0 && (
              <div style={{ borderTop: '1px solid var(--divider)', marginTop: 14, paddingTop: 10 }}>
                <p className="cap" style={{ marginBottom: 6 }}>Present a File</p>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
                  {teamFiles.map((f) => (
                    <button
                      key={f._id}
                      type="button"
                      onClick={() => startPresenting(f)}
                      className={`btn btn-sm ${activeFile?._id === f._id ? 'btn-red' : 'btn-outline'}`}
                    >
                      Present: {f.originalName}
                    </button>
                  ))}
                  {activeFile && (
                    <button type="button" onClick={stopPresenting} className="btn btn-sm">
                      Stop Presenting
                    </button>
                  )}
                </div>
                {activeFile && (
                  <p style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
                    Now presenting: <strong>{activeFile.originalName}</strong> (slide {slide})
                  </p>
                )}
              </div>
            )}
          </div>
        </aside>
      </main>

      <footer className="meeting__controls" aria-label="Meeting controls">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" onClick={toggleCam} className="btn" aria-pressed={camOn} aria-label={camOn ? 'Disable camera and microphone' : 'Enable camera and microphone'}>
            {camOn ? '🎥' : '🎥'} {camOn ? 'Camera On' : 'Camera Off'}
          </button>
          <button type="button" onClick={shareScreen} className="btn" aria-pressed={sharing} aria-label={sharing ? 'Stop screen share' : 'Start screen share'}>
            {sharing ? '🖥️' : '🖥️'} {sharing ? 'Sharing' : 'Share'}
          </button>
          <button type="button" onClick={() => setPanelOpen(!panelOpen)} className="btn" aria-expanded={panelOpen} aria-controls="meeting-panel" aria-label={panelOpen ? 'Close side panel' : 'Open side panel'}>
            💬 {panelOpen ? 'Close' : 'Panel'}
          </button>
          {canPresent && activeFile && (
            <button type="button" onClick={stopPresenting} className="btn btn-red" aria-label="Stop presenting">
              Stop Presenting
            </button>
          )}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" onClick={endMeeting} className="btn btn-red" disabled={meeting?.status === 'ended'} aria-label="End meeting">
            Leave Meeting
          </button>
        </div>
      </footer>

      {/* Mobile: full-screen slide viewer when presenting */}
      {isMobile && activeFile && panelOpen && (
        <div className="meeting__mobile-slide" role="dialog" aria-modal="true" aria-label="Presentation slide">
          <button className="meeting__slide-close" onClick={() => setPanelOpen(false)} aria-label="Close slide viewer">✕</button>
          <DocumentViewer
            file={activeFile}
            slide={slide}
            onSlideChange={changeSlide}
            canControl={Boolean(canPresent)}
            style={{ width: '100%', height: '100%', minHeight: 0 }}
          />
        </div>
      )}
    </div>
  );
}
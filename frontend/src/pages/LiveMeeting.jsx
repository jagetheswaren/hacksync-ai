import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { io } from 'socket.io-client';
import { LiveKitRoom, VideoConference } from '@livekit/components-react';
import '@livekit/components-styles';
import api, { getSocketOrigin, isStaticDemoMode } from '../api/client';
import { useAuth } from '../context/AuthContext';
const DocumentViewer = lazy(() => import('../components/DocumentViewer'));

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

    if (isStaticDemoMode()) return undefined;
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

    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      socket.off('connect', joinRoom);
      socket.disconnect();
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

  return (
    <div className="container animate-up">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
        <div>
          <p className="cap">
            <span className="live-dot" style={{ marginRight: 8 }} />
            {meeting?.status === 'ended' ? 'Ended Meeting' : 'Live Meeting Room'} · {meeting?.meetingCode || meetingId}
          </p>
          <h1 style={{ fontSize: 36, margin: '6px 0 0' }}>{meeting?.title || 'Team Sync'}</h1>
          {participants.length > 0 && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
              <span className="cap">In room:</span>
              {participants.map((p, idx) => (
                <span key={p.user || idx} className="tag">{p.name}</span>
              ))}
            </div>
          )}
        </div>
        {canPresent && meeting?.status !== 'ended' && (
          <button type="button" onClick={endMeeting} className="btn btn-outline btn-sm">
            End Meeting
          </button>
        )}
      </div>

      <div className="grid-split-16">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="card">
            {lkError && (
              <div style={{ padding: 12, border: '1px solid var(--accent)', color: 'var(--accent)', marginBottom: 12, fontSize: 13 }}>
                {lkError}
              </div>
            )}
            {lkAuth?.configured ? (
              lkConnected ? (
                <div style={{ height: 420 }}>
                  <LiveKitRoom
                    video={true}
                    audio={true}
                    connect={true}
                    token={lkAuth.token}
                    serverUrl={lkAuth.serverUrl}
                    data-lk-theme="default"
                    style={{ height: '100%' }}
                    onDisconnected={() => setLkConnected(false)}
                    onError={(err) => setLkError(err?.message || 'LiveKit media error')}
                  >
                    <VideoConference />
                  </LiveKitRoom>
                </div>
              ) : (
                <div style={{ padding: 36, textAlign: 'center' }}>
                  <p className="cap" style={{ marginBottom: 10 }}>Disconnected from video room</p>
                  <button type="button" onClick={fetchToken} className="btn btn-red">
                    Rejoin Meeting →
                  </button>
                </div>
              )
            ) : (
              <>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  style={{ width: '100%', height: 300, background: '#161615', border: '2px solid var(--border)', objectFit: 'cover' }}
                />
                <div style={{ display: 'flex', gap: 10, marginTop: 14, flexWrap: 'wrap', alignItems: 'center' }}>
                  <button type="button" onClick={toggleCam} className="btn btn-sm">{camOn ? 'Stop Camera' : 'Start Camera & Mic'}</button>
                  <button type="button" onClick={shareScreen} className="btn btn-red btn-sm">{sharing ? 'Sharing Screen' : 'Share Screen / PPT'}</button>
                  <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>Local WebRTC preview (configure LIVEKIT_* for multi-user SFU)</span>
                </div>
              </>
            )}
          </div>

          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 10 }}>
              <p className="cap">Presentation Viewer (PDF / PPTX)</p>
              {canPresent && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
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
              )}
            </div>

            {activeFile ? (
              <Suspense fallback={<p className="cap">Loading document viewer...</p>}><DocumentViewer
                file={activeFile}
                slide={slide}
                onSlideChange={changeSlide}
                canControl={Boolean(canPresent)}
              /></Suspense>
            ) : (
              <p style={{ fontSize: 14, color: 'var(--ink-muted)', margin: 0 }}>
                {teamFiles.length === 0
                  ? 'Upload a PDF or PPTX in Team Shared Files to present slides live.'
                  : canPresent
                  ? 'Select a file above to present it to all participants.'
                  : 'Waiting for the presenter to start slides.'}
              </p>
            )}
          </div>
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14, alignSelf: 'start' }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <p className="cap">Collaborative Meeting Notes</p>
              {notesSaved && <span style={{ fontSize: 12, color: 'var(--accent)' }}>{notesSaved}</span>}
            </div>
            <textarea className="in" style={{ minHeight: 130 }} value={notes} onChange={(e) => setNotes(e.target.value)} />
            <button type="button" onClick={saveNotes} className="btn btn-outline btn-sm" style={{ marginTop: 8 }}>Save Notes</button>
          </div>

          <div style={{ borderTop: '1px solid var(--divider)', paddingTop: 10 }}>
            <p className="cap" style={{ marginBottom: 6 }}>Meeting Chat</p>
            <div style={{ height: 180, overflowY: 'auto', marginBottom: 8, fontSize: 13 }}>
              {chat.map((c, i) => (
                <div key={i} style={{ marginBottom: 4 }}><strong>{c.sender}:</strong> {c.text}</div>
              ))}
            </div>
            <form onSubmit={sendChat} style={{ display: 'flex', gap: 6 }}>
              <input className="in" style={{ minHeight: 36 }} placeholder="Message..." value={msg} onChange={(e) => setMsg(e.target.value)} />
              <button type="submit" className="btn btn-sm">Send</button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

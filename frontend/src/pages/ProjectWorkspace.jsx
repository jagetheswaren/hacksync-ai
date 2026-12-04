import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { io } from 'socket.io-client';
import api from '../api/client';

export default function ProjectWorkspace() {
  const { id } = useParams();
  const [team, setTeam] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [docs, setDocs] = useState('');
  const [githubRepo, setGithubRepo] = useState('');
  const [savedMsg, setSavedMsg] = useState('');
  const canvasRef = useRef(null);
  const drawing = useRef(false);
  const socketRef = useRef(null);

  useEffect(() => {
    Promise.all([api.get(`/teams/${id}`), api.get(`/tasks?team=${id}`)]).then(([tRes, tkRes]) => {
      const t = tRes.data.team;
      setTeam(t);
      setDocs(t.docsContent || '');
      setGithubRepo(t.githubRepo || '');
      setTasks(tkRes.data.tasks || []);
    });

    const socket = io('/', { withCredentials: true });
    socketRef.current = socket;
    socket.emit('team:join', id);
    socket.on('whiteboard:draw', ({ x, y }) => {
      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#C9261F';
        ctx.fillRect(x, y, 4, 4);
      }
    });
    return () => socket.disconnect();
  }, [id]);

  const saveWorkspace = async () => {
    await api.put(`/teams/${id}/workspace`, { docsContent: docs, githubRepo });
    setSavedMsg('Workspace saved!');
    setTimeout(() => setSavedMsg(''), 2500);
  };

  const handleDraw = (e) => {
    if (!drawing.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = Math.round(e.clientX - rect.left);
    const y = Math.round(e.clientY - rect.top);
    const ctx = canvasRef.current.getContext('2d');
    ctx.fillStyle = '#403E3F';
    ctx.fillRect(x, y, 4, 4);
    socketRef.current?.emit('whiteboard:draw', { teamId: id, stroke: { x, y } });
  };

  const done = tasks.filter((t) => t.status === 'done').length;
  const healthPct = tasks.length ? Math.round((done / tasks.length) * 100) : 0;

  return (
    <div className="container animate-up">
      <Link to={`/teams/${id}`} className="cap">← {team?.name || 'Team'}</Link>
      <h1 style={{ fontSize: 42, margin: '8px 0 24px' }}>Project Workspace</h1>

      <div className="grid-3" style={{ marginBottom: 24 }}>
        <div className="card">
          <p className="cap">Project Health Monitor</p>
          <h2 style={{ fontSize: 32, margin: '8px 0' }}>{healthPct}% Ready</h2>
          <p style={{ fontSize: 13, color: 'var(--ink-muted)' }}>{done} of {tasks.length} tasks completed</p>
        </div>
        <div className="card">
          <p className="cap">Documentation</p>
          <h2 style={{ fontSize: 22, margin: '8px 0' }}>{docs.length > 20 ? 'Drafted ✓' : 'Needs README'}</h2>
          <p style={{ fontSize: 13, color: 'var(--ink-muted)' }}>Live collaborative notes</p>
        </div>
        <div className="card">
          <p className="cap">Repository</p>
          <h2 style={{ fontSize: 18, margin: '8px 0', wordBreak: 'break-all' }}>{githubRepo || 'Not linked'}</h2>
        </div>
      </div>

      {savedMsg && <div className="card" style={{ marginBottom: 16, borderColor: 'var(--accent)' }}>{savedMsg}</div>}

      <div className="grid-2">
        <div className="card">
          <p className="cap" style={{ marginBottom: 10 }}>Repository & Project Docs</p>
          <input className="in" placeholder="https://github.com/..." value={githubRepo} onChange={(e) => setGithubRepo(e.target.value)} style={{ marginBottom: 12 }} />
          <textarea className="in" style={{ minHeight: 200, marginBottom: 12 }} value={docs} onChange={(e) => setDocs(e.target.value)} placeholder="Write architecture notes & README..." />
          <button type="button" onClick={saveWorkspace} className="btn btn-red">Save Workspace</button>
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <p className="cap">Collaborative Whiteboard</p>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => canvasRef.current?.getContext('2d').clearRect(0, 0, 520, 260)}
            >
              Clear
            </button>
          </div>
          <canvas
            ref={canvasRef}
            width={520}
            height={260}
            onMouseDown={() => { drawing.current = true; }}
            onMouseUp={() => { drawing.current = false; }}
            onMouseLeave={() => { drawing.current = false; }}
            onMouseMove={handleDraw}
            style={{ width: '100%', height: 260, border: '2px solid var(--border)', background: '#fff', cursor: 'crosshair' }}
          />
        </div>
      </div>
    </div>
  );
}

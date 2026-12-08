import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { io } from 'socket.io-client';
import api, { getSocketOrigin, isStaticDemoMode } from '../api/client';
import GitHubRepoPanel from '../components/GitHubRepoPanel';

export default function ProjectWorkspace() {
  const { id } = useParams();
  const [team, setTeam] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [docs, setDocs] = useState('');
  const [githubRepo, setGithubRepo] = useState('');
  const [demoScript, setDemoScript] = useState('');
  const [designFolder, setDesignFolder] = useState('');
  const [roadmap, setRoadmap] = useState([]);
  const [newMilestone, setNewMilestone] = useState({ title: '', targetDate: '' });
  const [savedMsg, setSavedMsg] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const canvasRef = useRef(null);
  const drawing = useRef(false);
  const socketRef = useRef(null);

  const paintPoint = (x, y, color = '#403E3F') => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = color;
    ctx.fillRect(x, y, 4, 4);
  };

  useEffect(() => {
    Promise.all([api.get(`/teams/${id}`), api.get(`/tasks?team=${id}`)])
      .then(([tRes, tkRes]) => {
        const t = tRes.data.team;
        setTeam(t);
        setDocs(t.docsContent || '');
        setGithubRepo(t.githubRepo || '');
        setDemoScript(t.demoScript || '');
        setDesignFolder(t.designFolder || '');
        setRoadmap(Array.isArray(t.roadmap) ? t.roadmap : []);
        setTasks(tkRes.data.tasks || []);

        const ctx = canvasRef.current?.getContext('2d');
        if (ctx && Array.isArray(t.whiteboardStrokes)) {
          ctx.clearRect(0, 0, 520, 260);
          t.whiteboardStrokes.forEach((s) => paintPoint(s.x, s.y, '#403E3F'));
        }
      })
      .catch((err) => setError(err.response?.data?.message || 'Failed to load workspace.'));

    if (isStaticDemoMode()) return undefined;
    const socket = io(getSocketOrigin(), { withCredentials: true });
    socketRef.current = socket;
    socket.emit('team:join', id);
    socket.on('whiteboard:draw', ({ x, y }) => {
      paintPoint(x, y, '#C9261F');
    });
    socket.on('whiteboard:clear', () => {
      canvasRef.current?.getContext('2d')?.clearRect(0, 0, 520, 260);
    });
    return () => socket.disconnect();
  }, [id]);

  const saveWorkspace = async (nextRoadmap = roadmap) => {
    setSaving(true);
    setError('');
    setSavedMsg('');
    try {
      const { data } = await api.put(`/teams/${id}/workspace`, {
        docsContent: docs,
        githubRepo,
        demoScript,
        designFolder,
        roadmap: nextRoadmap,
      });
      setTeam(data.team);
      setSavedMsg('Workspace saved!');
      setTimeout(() => setSavedMsg(''), 2500);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save workspace.');
    } finally {
      setSaving(false);
    }
  };

  const addMilestone = (e) => {
    e.preventDefault();
    if (!newMilestone.title.trim()) return;
    const next = [...roadmap, { title: newMilestone.title.trim(), status: 'planned', targetDate: newMilestone.targetDate.trim() }];
    setRoadmap(next);
    setNewMilestone({ title: '', targetDate: '' });
    saveWorkspace(next);
  };

  const cycleMilestone = (idx) => {
    const order = ['planned', 'in-progress', 'done'];
    const next = roadmap.map((m, i) =>
      i === idx ? { ...m, status: order[(order.indexOf(m.status) + 1) % order.length] } : m
    );
    setRoadmap(next);
    saveWorkspace(next);
  };

  const removeMilestone = (idx) => {
    const next = roadmap.filter((_, i) => i !== idx);
    setRoadmap(next);
    saveWorkspace(next);
  };

  const handleDraw = (e) => {
    if (!drawing.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * 520);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * 260);
    paintPoint(x, y, '#403E3F');
    socketRef.current?.emit('whiteboard:draw', { teamId: id, stroke: { x, y } });
  };

  const clearWhiteboard = () => {
    canvasRef.current?.getContext('2d')?.clearRect(0, 0, 520, 260);
    socketRef.current?.emit('whiteboard:clear', { teamId: id }, (ack) => {
      if (ack && !ack.ok) {
        setError(ack.message || 'Could not clear whiteboard on server.');
      }
    });
  };

  const done = tasks.filter((t) => t.status === 'done').length;
  const healthPct = tasks.length ? Math.round((done / tasks.length) * 100) : 0;

  return (
    <div className="container animate-up">
      <Link to={`/teams/${id}`} className="cap">← {team?.name || 'Team'}</Link>
      <h1 style={{ fontSize: 'clamp(32px, 5vw, 42px)', margin: '8px 0 24px' }}>Project Workspace</h1>

      <div className="grid-3" style={{ marginBottom: 24 }}>
        <div className="card">
          <p className="cap">Project Health Monitor</p>
          <h2 style={{ fontSize: 32, margin: '8px 0' }}>{healthPct}% Ready</h2>
          <p style={{ fontSize: 13, color: 'var(--ink-muted)' }}>{done} of {tasks.length} tasks completed</p>
        </div>
        <div className="card">
          <p className="cap">Documentation</p>
          <h2 style={{ fontSize: 22, margin: '8px 0' }}>{docs.length > 20 ? 'Drafted ✓' : 'Needs README'}</h2>
          <p style={{ fontSize: 13, color: 'var(--ink-muted)' }}>Saved to MongoDB</p>
        </div>
        <div className="card">
          <p className="cap">Repository</p>
          <h2 style={{ fontSize: 18, margin: '8px 0', wordBreak: 'break-all' }}>{githubRepo || 'Not linked'}</h2>
        </div>
      </div>

      {error && <div className="card" style={{ marginBottom: 16, borderColor: 'var(--accent)', color: 'var(--accent)' }}>{error}</div>}
      {savedMsg && <div className="card" style={{ marginBottom: 16, borderColor: 'var(--ink)' }}>{savedMsg}</div>}

      <div className="grid-2">
        <div className="card">
          <p className="cap" style={{ marginBottom: 10 }}>Repository, Links & Project Docs</p>
          <label className="cap" htmlFor="ws-repo">GitHub URL</label>
          <input id="ws-repo" className="in" placeholder="https://github.com/owner/repo" value={githubRepo} onChange={(e) => setGithubRepo(e.target.value)} style={{ margin: '4px 0 10px' }} />

          <label className="cap" htmlFor="ws-design">Design Folder URL (optional)</label>
          <input id="ws-design" className="in" placeholder="https://figma.com/..." value={designFolder} onChange={(e) => setDesignFolder(e.target.value)} style={{ margin: '4px 0 10px' }} />

          <label className="cap" htmlFor="ws-demo">Demo Script</label>
          <textarea id="ws-demo" className="in" style={{ minHeight: 70, margin: '4px 0 10px' }} value={demoScript} onChange={(e) => setDemoScript(e.target.value)} placeholder="1. Problem -> 2. Live Demo -> 3. Architecture..." />

          <label className="cap" htmlFor="ws-docs">Architecture Notes & README</label>
          <textarea id="ws-docs" className="in" style={{ minHeight: 140, margin: '4px 0 12px' }} value={docs} onChange={(e) => setDocs(e.target.value)} placeholder="Write architecture notes & README..." />
          <button type="button" disabled={saving} onClick={() => saveWorkspace()} className="btn btn-red">
            {saving ? 'Saving...' : 'Save Workspace'}
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <p className="cap">Persistent Collaborative Whiteboard</p>
              <button type="button" className="btn btn-outline btn-sm" onClick={clearWhiteboard}>
                Clear
              </button>
            </div>
            <canvas
              ref={canvasRef}
              width={520}
              height={260}
              onPointerDown={(e) => {
                drawing.current = true;
                e.currentTarget.setPointerCapture?.(e.pointerId);
                handleDraw(e);
              }}
              onPointerUp={() => { drawing.current = false; }}
              onPointerCancel={() => { drawing.current = false; }}
              onPointerMove={handleDraw}
              style={{
                width: '100%',
                aspectRatio: '2 / 1',
                height: 'auto',
                display: 'block',
                border: '2px solid var(--border)',
                background: '#fff',
                cursor: 'crosshair',
                touchAction: 'none',
              }}
            />
          </div>

          <div className="card">
            <p className="cap" style={{ marginBottom: 10 }}>Sprint Roadmap ({roadmap.length})</p>
            <form onSubmit={addMilestone} style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
              <input className="in" style={{ flex: 1, minWidth: 160, minHeight: 40 }} placeholder="Milestone title" value={newMilestone.title} onChange={(e) => setNewMilestone({ ...newMilestone, title: e.target.value })} />
              <input className="in" style={{ width: 110, minHeight: 40 }} placeholder="Day / Date" value={newMilestone.targetDate} onChange={(e) => setNewMilestone({ ...newMilestone, targetDate: e.target.value })} />
              <button type="submit" className="btn btn-sm">Add</button>
            </form>
            {roadmap.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--ink-muted)', margin: 0 }}>No roadmap milestones added yet.</p>
            ) : (
              roadmap.map((m, idx) => (
                <div key={idx} className="rw" style={{ padding: '8px 0' }}>
                  <button type="button" onClick={() => cycleMilestone(idx)} style={{ background: 'none', border: 0, textAlign: 'left', color: 'inherit', cursor: 'pointer', flex: 1 }}>
                    <span className={`tag ${m.status === 'done' ? '' : m.status === 'in-progress' ? 'tag-red' : ''}`}>{m.status}</span>
                    <b>{m.title}</b> {m.targetDate && <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>({m.targetDate})</span>}
                  </button>
                  <button type="button" onClick={() => removeMilestone(idx)} className="btn btn-outline btn-sm" aria-label="Remove milestone">×</button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div style={{ marginTop: 24 }}>
        <GitHubRepoPanel teamId={id} repoUrl={githubRepo} />
      </div>
    </div>
  );
}

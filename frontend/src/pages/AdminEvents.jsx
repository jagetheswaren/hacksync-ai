import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';

export default function AdminEvents() {
  const [events, setEvents] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [scoresMap, setScoresMap] = useState({});
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', theme: '', startDate: '', submissionDeadline: '', prizePool: '' });

  useEffect(() => {
    Promise.all([api.get('/events'), api.get('/submissions')]).then(([eRes, sRes]) => {
      setEvents(eRes.data.events || []);
      const subs = sRes.data.submissions || [];
      setSubmissions(subs);
      const map = {};
      subs.forEach((s) => {
        if (s.score !== null && s.score !== undefined) map[s._id] = s.score;
      });
      setScoresMap(map);
    });
  }, []);

  const createEvent = async (e) => {
    e.preventDefault();
    const { data } = await api.post('/events', form);
    setEvents((prev) => [data.event, ...prev]);
    setForm({ title: '', description: '', theme: '', startDate: '', submissionDeadline: '', prizePool: '' });
    setShowNew(false);
  };

  const saveScore = async (id) => {
    const val = scoresMap[id];
    if (val === undefined || val === '') return;
    const { data } = await api.put(`/submissions/${id}/score`, { score: Number(val) });
    setSubmissions((prev) => prev.map((s) => (s._id === id ? data.submission : s)));
  };

  const sortedLeaderboard = [...submissions].filter((s) => s.score !== null).sort((a, b) => b.score - a.score);

  return (
    <div className="animate-up">
      <Link to="/admin" className="cap">Organizer</Link>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '6px 0 22px', flexWrap: 'wrap', gap: 12 }}>
        <h1 style={{ fontSize: 52 }}>Events and scoring</h1>
        <button type="button" onClick={() => setShowNew((s) => !s)} className="btn red">+ New event</button>
      </div>

      {showNew && (
        <form onSubmit={createEvent} className="card" style={{ marginBottom: 24 }}>
          <div className="cap" style={{ marginBottom: 12 }}>Create New Hackathon ({events.length} active)</div>
          <div className="grid-2">
            <input className="in" required placeholder="Event Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} style={{ marginBottom: 10 }} />
            <input className="in" placeholder="Theme" value={form.theme} onChange={(e) => setForm({ ...form, theme: e.target.value })} style={{ marginBottom: 10 }} />
          </div>
          <textarea className="in" required placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} style={{ marginBottom: 10 }} />
          <div className="grid-2">
            <div>
              <label className="cap">Start Date</label>
              <input className="in" type="date" required value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} style={{ margin: '4px 0 10px' }} />
            </div>
            <div>
              <label className="cap">Deadline</label>
              <input className="in" type="date" required value={form.submissionDeadline} onChange={(e) => setForm({ ...form, submissionDeadline: e.target.value })} style={{ margin: '4px 0 10px' }} />
            </div>
          </div>
          <button type="submit" className="btn red">Publish event →</button>
        </form>
      )}

      <div className="cap" style={{ marginBottom: 6 }}>Submissions</div>
      <div className="rw cap" style={{ borderTop: '2px solid var(--border)' }}>
        <span style={{ flex: 1 }}>Team</span>
        <span style={{ flex: 1.4 }}>Project</span>
        <span style={{ width: 120 }}>Score</span>
        <span>Action</span>
      </div>
      {submissions.map((s) => (
        <div key={s._id} className="rw">
          <span style={{ flex: 1 }}>{s.team?.name}</span>
          <span style={{ flex: 1.4 }}>{s.title}</span>
          <input
            aria-label="Score"
            type="number"
            min="0"
            max="100"
            className="in"
            style={{ margin: 0, width: 96, minHeight: 40 }}
            value={scoresMap[s._id] ?? ''}
            placeholder="--"
            onChange={(e) => setScoresMap({ ...scoresMap, [s._id]: e.target.value })}
          />
          <button type="button" onClick={() => saveScore(s._id)} className="btn btn-sm">Save</button>
        </div>
      ))}

      <div className="cap" style={{ margin: '28px 0 10px' }}>Leaderboard</div>
      <div className="grid-3">
        {sortedLeaderboard.map((s, idx) => (
          <div key={s._id} className="card">
            <b>{String(idx + 1).padStart(2, '0')}</b> {s.team?.name}
            <span style={{ float: 'right', color: idx === 0 ? 'var(--accent)' : 'inherit', fontWeight: 700 }}>
              {s.score}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

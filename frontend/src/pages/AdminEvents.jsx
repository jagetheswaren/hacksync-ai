import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';

export default function AdminEvents() {
  const [events, setEvents] = useState([]);
  const [judgesList, setJudgesList] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [scoresMap, setScoresMap] = useState({});
  const [showNew, setShowNew] = useState(false);
  const [editingId, setEditingId] = useState('');
  const [assigningEvent, setAssigningEvent] = useState(null);
  const [selectedJudges, setSelectedJudges] = useState([]);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [form, setForm] = useState({ title: '', description: '', theme: '', startDate: '', submissionDeadline: '', maxTeamSize: 4, prizePool: '' });
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.get('/events'), api.get('/submissions'), api.get('/users')])
      .then(([eRes, sRes, uRes]) => {
        setEvents(eRes.data.events || []);
        const subs = sRes.data.submissions || [];
        setSubmissions(subs);
        const map = {};
        subs.forEach((s) => {
          if (s.score !== null && s.score !== undefined) map[s._id] = s.score;
        });
        setScoresMap(map);
        setJudgesList((uRes.data.users || []).filter((u) => u.role === 'judge' || u.role === 'organizer'));
      })
      .catch((err) => setError(err.response?.data?.message || 'Failed to load admin events data.'));
  }, []);

  const resetForm = () => {
    setForm({ title: '', description: '', theme: '', startDate: '', submissionDeadline: '', maxTeamSize: 4, prizePool: '' });
    setEditingId('');
    setShowNew(false);
  };

  const startEdit = (ev) => {
    setEditingId(ev._id);
    setForm({
      title: ev.title || '',
      description: ev.description || '',
      theme: ev.theme || '',
      startDate: ev.startDate ? new Date(ev.startDate).toISOString().slice(0, 10) : '',
      submissionDeadline: ev.submissionDeadline ? new Date(ev.submissionDeadline).toISOString().slice(0, 10) : '',
      maxTeamSize: ev.maxTeamSize || 4,
      prizePool: ev.prizePool || '',
    });
    setShowNew(true);
  };

  const saveEvent = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      if (editingId) {
        const { data } = await api.put(`/events/${editingId}`, form);
        setEvents((prev) => prev.map((ev) => (ev._id === editingId ? data.event : ev)));
        setMsg('Event updated.');
      } else {
        const { data } = await api.post('/events', form);
        setEvents((prev) => [data.event, ...prev]);
        setMsg('Event created.');
      }
      resetForm();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save event.');
    }
  };

  const deleteEvent = async (evId) => {
    setError('');
    setMsg('');
    try {
      await api.delete(`/events/${evId}`);
      setEvents((prev) => prev.filter((e) => e._id !== evId));
      setConfirmDelete(null);
      setMsg('Event deleted.');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete event.');
    }
  };

  const openJudgeAssignment = (ev) => {
    setAssigningEvent(ev);
    setSelectedJudges((ev.judges || []).map((j) => String(j._id || j)));
  };

  const saveJudges = async () => {
    if (!assigningEvent) return;
    setError('');
    setMsg('');
    try {
      const { data } = await api.put(`/events/${assigningEvent._id}/judges`, { judges: selectedJudges });
      setEvents((prev) => prev.map((ev) => (ev._id === assigningEvent._id ? data.event : ev)));
      setAssigningEvent(null);
      setMsg('Event judges updated.');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not assign judges.');
    }
  };

  const togglePublish = async (ev) => {
    setError('');
    setMsg('');
    try {
      const { data } = await api.put(`/events/${ev._id}/publish-results`, { published: !ev.resultsPublished });
      setEvents((prev) => prev.map((x) => (x._id === ev._id ? data.event : x)));
      setMsg(data.event.resultsPublished ? 'Results published!' : 'Results unpublished.');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not toggle result publication.');
    }
  };

  const saveScore = async (id) => {
    const val = scoresMap[id];
    if (val === undefined || val === '') return;
    setError('');
    try {
      const { data } = await api.put(`/submissions/${id}/score`, { score: Number(val) });
      setSubmissions((prev) => prev.map((s) => (s._id === id ? data.submission : s)));
      setMsg('Score saved.');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save score.');
    }
  };

  const sortedLeaderboard = [...submissions].filter((s) => s.score !== null).sort((a, b) => b.score - a.score);

  return (
    <div className="animate-up">
      <Link to="/admin" className="cap">← Organizer</Link>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '6px 0 22px', flexWrap: 'wrap', gap: 12 }}>
        <h1 style={{ fontSize: 'clamp(34px, 5vw, 52px)' }}>Events and scoring</h1>
        <button
          type="button"
          onClick={() => {
            if (showNew) resetForm();
            else setShowNew(true);
          }}
          className="btn red"
        >
          {showNew ? 'Close Form' : '+ New event'}
        </button>
      </div>

      {error && <div className="card" style={{ borderColor: 'var(--accent)', color: 'var(--accent)', marginBottom: 16 }}>{error}</div>}
      {msg && <div className="card" style={{ borderColor: 'var(--ink)', marginBottom: 16 }}>{msg}</div>}

      {confirmDelete && (
        <div role="dialog" aria-modal="true" className="card" style={{ borderColor: 'var(--accent)', marginBottom: 18 }}>
          <p className="cap" style={{ color: 'var(--accent)' }}>Confirm Event Deletion</p>
          <p style={{ margin: '8px 0 14px' }}>Delete event "{confirmDelete.title}"?</p>
          <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" onClick={() => deleteEvent(confirmDelete._id)} className="btn btn-red btn-sm">Delete Event</button>
            <button type="button" onClick={() => setConfirmDelete(null)} className="btn btn-outline btn-sm">Cancel</button>
          </div>
        </div>
      )}

      {assigningEvent && (
        <div className="card" style={{ borderColor: 'var(--border)', marginBottom: 20 }}>
          <p className="cap" style={{ marginBottom: 10 }}>Assign Judges — {assigningEvent.title}</p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
            {judgesList.map((j) => {
              const checked = selectedJudges.includes(String(j._id));
              return (
                <label key={j._id} className="tag" style={{ padding: '6px 12px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setSelectedJudges((prev) =>
                        checked ? prev.filter((id) => id !== String(j._id)) : [...prev, String(j._id)]
                      )
                    }
                  />
                  {j.name} ({j.role})
                </label>
              );
            })}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" onClick={saveJudges} className="btn btn-red btn-sm">Save Judges</button>
            <button type="button" onClick={() => setAssigningEvent(null)} className="btn btn-outline btn-sm">Cancel</button>
          </div>
        </div>
      )}

      {showNew && (
        <form onSubmit={saveEvent} className="card" style={{ marginBottom: 24 }}>
          <div className="cap" style={{ marginBottom: 12 }}>
            {editingId ? 'Edit Hackathon Event' : `Create New Hackathon (${events.length} active)`}
          </div>
          <div className="grid-2">
            <input className="in" required placeholder="Event Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} style={{ marginBottom: 10 }} />
            <input className="in" placeholder="Theme" value={form.theme} onChange={(e) => setForm({ ...form, theme: e.target.value })} style={{ marginBottom: 10 }} />
          </div>
          <textarea className="in" required placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} style={{ marginBottom: 10 }} />
          <div className="grid-4">
            <div>
              <label className="cap">Start Date</label>
              <input className="in" type="date" required value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} style={{ margin: '4px 0 10px' }} />
            </div>
            <div>
              <label className="cap">Deadline</label>
              <input className="in" type="date" required value={form.submissionDeadline} onChange={(e) => setForm({ ...form, submissionDeadline: e.target.value })} style={{ margin: '4px 0 10px' }} />
            </div>
            <div>
              <label className="cap">Max Team Size</label>
              <input className="in" type="number" min="1" max="10" value={form.maxTeamSize} onChange={(e) => setForm({ ...form, maxTeamSize: Number(e.target.value) })} style={{ margin: '4px 0 10px' }} />
            </div>
            <div>
              <label className="cap">Prize Pool</label>
              <input className="in" placeholder="Prizes" value={form.prizePool} onChange={(e) => setForm({ ...form, prizePool: e.target.value })} style={{ margin: '4px 0 10px' }} />
            </div>
          </div>
          <button type="submit" className="btn red">{editingId ? 'Save Event →' : 'Publish event →'}</button>
        </form>
      )}

      <div className="cap" style={{ marginBottom: 8 }}>Events ({events.length})</div>
      <div className="grid-2" style={{ marginBottom: 28 }}>
        {events.map((ev) => (
          <div key={ev._id} className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span className="tag">{ev.status || 'active'}</span>
              <span className={`tag ${ev.resultsPublished ? 'tag-red' : ''}`}>
                {ev.resultsPublished ? 'Results Published' : 'Draft / In Progress'}
              </span>
            </div>
            <h3 style={{ marginBottom: 6 }}>{ev.title}</h3>
            <p style={{ fontSize: 13, color: 'var(--ink-muted)', marginBottom: 10 }}>
              Deadline: {new Date(ev.submissionDeadline).toLocaleDateString()} · Max team: {ev.maxTeamSize || 4} · Judges: {(ev.judges || []).map((j) => j.name).join(', ') || 'None'}
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" onClick={() => startEdit(ev)} className="btn btn-outline btn-sm">Edit</button>
              <button type="button" onClick={() => openJudgeAssignment(ev)} className="btn btn-outline btn-sm">Assign Judges</button>
              <button type="button" onClick={() => togglePublish(ev)} className="btn btn-sm">
                {ev.resultsPublished ? 'Unpublish Results' : 'Publish Results'}
              </button>
              <button type="button" onClick={() => setConfirmDelete(ev)} className="btn btn-outline btn-sm">Delete</button>
            </div>
          </div>
        ))}
      </div>

      <div className="cap" style={{ marginBottom: 6 }}>Submissions & Multi-Judge Averages</div>
      {/* Mobile stacked cards */}
      <div className="table-stack" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {submissions.map((s) => (
          <div key={s._id} className="card" style={{ padding: 16 }}>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
              <strong style={{ fontSize: 15 }}>{s.team?.name}</strong>
              <span className="cap">{s.title}</span>
            </div>
            {(s.judgeScores || []).length > 0 && (
              <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginBottom: 10 }}>
                {s.judgeScores.map((j, idx) => `${j.judge?.name || 'Judge'}: ${j.total}/100`).join(' · ')}
              </div>
            )}
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <input
                aria-label={`Score for ${s.title}`}
                type="number"
                min="0"
                max="100"
                className="in"
                style={{ margin: 0, width: 96, minHeight: 40, flex: 1, minWidth: 120 }}
                value={scoresMap[s._id] ?? ''}
                placeholder="--"
                onChange={(e) => setScoresMap({ ...scoresMap, [s._id]: e.target.value })}
              />
              <button type="button" onClick={() => saveScore(s._id)} className="btn btn-sm">Save</button>
            </div>
          </div>
        ))}
      </div>
      {/* Desktop table */}
      <div className="table-responsive table-scroll">
        <div className="table-inner">
          <div className="rw cap" style={{ borderTop: '2px solid var(--border)' }}>
            <span style={{ flex: 1 }}>Team</span>
            <span style={{ flex: 1.4 }}>Project & Judge Breakdown</span>
            <span style={{ width: 120 }}>Score</span>
            <span>Action</span>
          </div>
          {submissions.map((s) => (
            <div key={s._id} className="rw">
              <span style={{ flex: 1 }}>{s.team?.name}</span>
              <div style={{ flex: 1.4 }}>
                <div><b>{s.title}</b></div>
                {(s.judgeScores || []).length > 0 && (
                  <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                    {s.judgeScores.map((j, idx) => `${j.judge?.name || 'Judge'}: ${j.total}/100`).join(' · ')}
                  </div>
                )}
              </div>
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
        </div>
      </div>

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

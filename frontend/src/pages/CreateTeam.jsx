import { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { CreateTeamTileGrid } from '../components/BauhausTiles';

const SKILL_PILLS = ['React', 'Node.js', 'UI/UX', 'Python', 'MongoDB', 'AI'];

export default function CreateTeam() {
  const navigate = useNavigate();
  const { refreshUser } = useAuth();
  const [events, setEvents] = useState([]);
  const [selectedSkills, setSelectedSkills] = useState(['React']);
  const [form, setForm] = useState({ name: '', description: '', event: '' });
  const [error, setError] = useState('');
  const formRef = useRef(null);
  const nameRef = useRef(null);

  useEffect(() => {
    api.get('/events').then((r) => {
      const list = r.data.events || [];
      setEvents(list);
      if (list[0]) setForm((f) => ({ ...f, event: list[0]._id }));
    });
  }, []);

  const toggleSkill = (s) => {
    setSelectedSkills((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const { data } = await api.post('/teams', { ...form, lookingForSkills: selectedSkills });
      await refreshUser();
      navigate(`/teams/${data.team._id}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create team.');
      setTimeout(() => {
        const firstInvalid = formRef.current?.querySelector('[aria-invalid="true"]');
        firstInvalid?.focus();
      }, 0);
    }
  };

  return (
    <div className="animate-up">
      <div className="cap">New</div>
      <h1 style={{ fontSize: 'clamp(34px, 5vw, 52px)', margin: '6px 0 26px' }}>Create team</h1>

      <div style={{ display: 'flex', gap: 56, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <form ref={formRef} onSubmit={handleSubmit} style={{ width: 560, maxWidth: '100%' }} noValidate>
          {error && <div id="createteam-error" className="card" style={{ borderColor: 'var(--accent-fill)', color: 'var(--accent-fill)', marginBottom: 16 }} role="alert">{error}</div>}

          <label className="cap" htmlFor="n">Team name</label>
          <input ref={nameRef} id="n" className="in" required style={{ margin: '6px 0 16px' }} placeholder="Team name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} aria-invalid={!!error} aria-describedby={error ? 'createteam-error' : undefined} />

          <label className="cap" htmlFor="d">Description</label>
          <textarea id="d" className="in" style={{ minHeight: 100, margin: '6px 0 16px' }} placeholder="What will you build?" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} aria-invalid={!!error} aria-describedby={error ? 'createteam-error' : undefined} />

          <label className="cap" htmlFor="e">Event</label>
          <select id="e" className="in" style={{ margin: '6px 0 18px' }} value={form.event} onChange={(e) => setForm({ ...form, event: e.target.value })} aria-invalid={!!error} aria-describedby={error ? 'createteam-error' : undefined}>
            <option value="">Select an event</option>
            {events.map((ev) => (
              <option key={ev._id} value={ev._id}>{ev.title}</option>
            ))}
          </select>

          <div className="cap" style={{ marginBottom: 8 }}>Skills needed</div>
          <div style={{ marginBottom: 22 }}>
            {SKILL_PILLS.map((s) => {
              const active = selectedSkills.includes(s);
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => toggleSkill(s)}
                  className="tag"
                  style={{
                    padding: '6px 14px',
                    cursor: 'pointer',
                    background: active ? 'var(--ink)' : 'transparent',
                    color: active ? 'var(--btn-text)' : 'var(--ink)',
                  }}
                  aria-pressed={active}
                >
                  {s}
                </button>
              );
            })}
          </div>

          <button type="submit" className="btn red">Create team →</button>
        </form>

        <div style={{ width: 'min(260px, 100%)' }}>
          <CreateTeamTileGrid />
          <div style={{ fontSize: 14, color: 'var(--ink-soft)', marginTop: 16, lineHeight: 1.5 }}>
            You become the Team Leader and can accept join requests.
          </div>
        </div>
      </div>
    </div>
  );
}

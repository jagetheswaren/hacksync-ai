import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../api/client';
import GitHubRepoPanel from '../components/GitHubRepoPanel';

export default function SubmitProject() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [team, setTeam] = useState(null);
  const [events, setEvents] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState('');
  const [existingSub, setExistingSub] = useState(null);
  const [form, setForm] = useState({ title: '', description: '', techStack: '', githubUrl: '', demoUrl: '' });
  const [files, setFiles] = useState([]);
  const [review, setReview] = useState(null);
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      api.get(`/teams/${id}`),
      api.get('/events'),
      api.get(`/submissions?team=${id}`),
    ])
      .then(([tRes, eRes, sRes]) => {
        const t = tRes.data.team;
        setTeam(t);
        const evList = eRes.data.events || [];
        setEvents(evList);
        setSelectedEventId(t?.event?._id || evList[0]?._id || '');
        const existing = sRes.data.submissions?.[0] || null;
        setExistingSub(existing);
        if (existing) {
          setForm({
            title: existing.title || '',
            description: existing.description || '',
            techStack: (existing.techStack || []).join(', '),
            githubUrl: existing.githubUrl || '',
            demoUrl: existing.demoUrl || '',
          });
          setSelectedEventId(existing.event?._id || t?.event?._id || evList[0]?._id || '');
        }
      })
      .catch((err) => setMsg(err.response?.data?.message || 'Could not load project submission data.'))
      .finally(() => setLoading(false));
  }, [id]);

  const handleReview = async () => {
    setMsg('');
    setBusy(true);
    try {
      const { data } = await api.post('/ai/review', {
        title: form.title,
        description: form.description,
        githubUrl: form.githubUrl,
      });
      setReview(data.review);
    } catch (err) {
      setMsg(err.response?.data?.message || 'AI review failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMsg('');
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('team', id);
      fd.append('event', selectedEventId || team?.event?._id || '');
      fd.append('title', form.title);
      fd.append('description', form.description);
      fd.append('techStack', form.techStack);
      fd.append('githubUrl', form.githubUrl);
      fd.append('demoUrl', form.demoUrl);
      for (const f of files) fd.append('images', f);

      if (existingSub) {
        await api.put(`/submissions/${existingSub._id}`, fd);
      } else {
        await api.post('/submissions', fd);
      }
      navigate('/showcase');
    } catch (err) {
      setMsg(err.response?.data?.message || 'Submission failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container animate-up">
      <Link to={`/teams/${id}`} className="cap">{team?.name || 'Team'}</Link>
      <h1 style={{ fontSize: 'clamp(36px, 5vw, 60px)', margin: '6px 0 28px' }}>
        {existingSub ? `Update project (v${existingSub.version || 1})` : 'Submit project'}
      </h1>
      {loading && <p className="cap">Loading submission details...</p>}

      {msg && <div className="card" style={{ borderColor: 'var(--accent)', color: 'var(--accent)', marginBottom: 16 }}>{msg}</div>}

      <form onSubmit={handleSubmit} className="grid-2" style={{ gap: 48, alignItems: 'start' }}>
        <div>
          {!team?.event?._id && !existingSub && (
            <>
              <label className="cap" htmlFor="ev-sel">Event</label>
              <select
                id="ev-sel"
                required
                className="in"
                style={{ margin: '6px 0 16px' }}
                value={selectedEventId}
                onChange={(e) => setSelectedEventId(e.target.value)}
              >
                <option value="">Select a hackathon event</option>
                {events.map((ev) => (
                  <option key={ev._id} value={ev._id}>{ev.title}</option>
                ))}
              </select>
            </>
          )}
          <label className="cap" htmlFor="t">Title</label>
          <input id="t" className="in" required style={{ margin: '6px 0 16px' }} placeholder="Project title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />

          <label className="cap" htmlFor="d">Description</label>
          <textarea id="d" className="in" required style={{ minHeight: 110, margin: '6px 0 16px' }} placeholder="What does it do?" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />

          <label className="cap" htmlFor="g">GitHub link</label>
          <input id="g" type="url" className="in" required style={{ margin: '6px 0 16px' }} placeholder="https://github.com/" value={form.githubUrl} onChange={(e) => setForm({ ...form, githubUrl: e.target.value })} />

          <label className="cap" htmlFor="demo">Demo link</label>
          <input id="demo" type="url" className="in" style={{ margin: '6px 0 16px' }} placeholder="https://..." value={form.demoUrl} onChange={(e) => setForm({ ...form, demoUrl: e.target.value })} />

          <label className="cap" htmlFor="s">Tech stack</label>
          <input id="s" className="in" placeholder="React, Node.js, MongoDB" value={form.techStack} onChange={(e) => setForm({ ...form, techStack: e.target.value })} />
        </div>

        <div>
          <div className="cap" style={{ marginBottom: 8 }}>Screenshots</div>
          <label
            style={{
              border: '2px dashed var(--border)',
              height: 190,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              cursor: 'pointer',
            }}
          >
            <div style={{ width: 44, height: 44, background: '#E0322D', borderRadius: '50%' }} />
            <div style={{ fontSize: 15 }}>
              {files.length > 0 ? `${files.length} image(s) selected` : 'Drop images here (images only, 5 MB max)'}
            </div>
            <input type="file" accept="image/*" multiple hidden onChange={(e) => setFiles(Array.from(e.target.files || []))} />
          </label>

          <div style={{ display: 'flex', gap: 12, marginTop: 14 }} aria-hidden="true">
            <div className="t" style={{ width: 90, height: 90, background: 'var(--ink)', borderRadius: '90px 0 0 0' }} />
            <div className="t" style={{ width: 90, height: 90, background: 'repeating-linear-gradient(135deg, var(--ink) 0 4px, transparent 4px 10px)' }} />
          </div>

          <div style={{ marginTop: 20, fontSize: 14, color: 'var(--ink-soft)' }}>
            The server blocks late submissions after the event deadline.
          </div>

          <div style={{ display: 'flex', gap: 12, marginTop: 16, flexWrap: 'wrap' }}>
            <button type="submit" disabled={busy} className="btn red">
              {busy ? 'Submitting...' : 'Submit project →'}
            </button>
            <button type="button" onClick={handleReview} disabled={busy} className="btn o">
              AI pre-submit review
            </button>
          </div>
        </div>
      </form>

      {form.githubUrl && (
        <div style={{ marginTop: 24 }}>
          <GitHubRepoPanel teamId={id} repoUrl={form.githubUrl} />
        </div>
      )}

      {review && (
        <div className="card-dark" style={{ marginTop: 24 }}>
          <div className="cap" style={{ color: 'var(--accent-bright)' }}>AI Review · Suggested Score {review.suggestedScore}/100</div>
          <p style={{ marginTop: 8 }}>{review.summary}</p>
          {review.missingParts?.length > 0 && (
            <ul>{review.missingParts.map((m, i) => <li key={i}>{m}</li>)}</ul>
          )}
        </div>
      )}
    </div>
  );
}

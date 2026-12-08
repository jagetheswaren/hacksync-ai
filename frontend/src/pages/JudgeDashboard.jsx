import { useEffect, useState } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function JudgeDashboard() {
  const { user } = useAuth();
  const [submissions, setSubmissions] = useState([]);
  const [selected, setSelected] = useState(null);
  const [scores, setScores] = useState({ innovation: 20, technical: 20, design: 20, impact: 20 });
  const [feedback, setFeedback] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    api
      .get('/submissions')
      .then((r) => {
        const all = r.data.submissions || [];
        const assigned =
          user?.role === 'organizer'
            ? all
            : all.filter((s) =>
                (s.event?.judges || []).some((j) => String(j._id || j) === String(user?._id))
              );
        setSubmissions(assigned);
        if (assigned[0]) setSelected(assigned[0]);
      })
      .catch((err) => setError(err.response?.data?.message || 'Could not load submissions.'))
      .finally(() => setLoading(false));
  }, [user?._id, user?.role]);

  useEffect(() => {
    if (!selected) return;
    const ownEntry = (selected.judgeScores || []).find(
      (j) => String(j.judge?._id || j.judge) === String(user?._id)
    );
    if (ownEntry?.criteriaScores) {
      setScores({
        innovation: ownEntry.criteriaScores.innovation ?? 20,
        technical: ownEntry.criteriaScores.technical ?? 20,
        design: ownEntry.criteriaScores.design ?? 20,
        impact: ownEntry.criteriaScores.impact ?? 20,
      });
      setFeedback(ownEntry.feedback || '');
    } else if (selected.criteriaScores && selected.score !== null) {
      setScores({
        innovation: selected.criteriaScores.innovation ?? 20,
        technical: selected.criteriaScores.technical ?? 20,
        design: selected.criteriaScores.design ?? 20,
        impact: selected.criteriaScores.impact ?? 20,
      });
      setFeedback(selected.feedback || '');
    } else {
      setScores({ innovation: 20, technical: 20, design: 20, impact: 20 });
      setFeedback('');
    }
    setMsg('');
    setError('');
  }, [selected?._id, user?._id]);

  const submitScore = async (e) => {
    e.preventDefault();
    if (!selected) return;
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const { data } = await api.put(`/submissions/${selected._id}/score`, {
        criteriaScores: scores,
        feedback,
      });
      setSubmissions((prev) => prev.map((s) => (s._id === selected._id ? data.submission : s)));
      setSelected(data.submission);
      setMsg('Evaluation saved!');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save evaluation.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container animate-up">
      <p className="cap">Judge Portal</p>
      <h1 style={{ fontSize: 42, margin: '8px 0 24px' }}>Project Evaluation</h1>

      {error && <div className="card" style={{ borderColor: 'var(--accent)', color: 'var(--accent)', marginBottom: 16 }}>{error}</div>}
      {msg && <div className="card" style={{ borderColor: 'var(--ink)', marginBottom: 16 }}>{msg}</div>}

      {loading ? (
        <p className="cap">Loading assigned submissions...</p>
      ) : submissions.length === 0 ? (
        <div className="card">
          No submissions from events assigned to you yet. Ask an organizer to assign you to an event.
        </div>
      ) : (
        <div className="grid-2">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {submissions.map((s) => (
              <button
                key={s._id}
                type="button"
                onClick={() => setSelected(s)}
                className="card"
                style={{
                  textAlign: 'left',
                  cursor: 'pointer',
                  borderColor: selected?._id === s._id ? 'var(--accent)' : 'var(--border)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <strong>{s.title}</strong>
                  <span className="tag">{s.score !== null ? `Avg: ${s.score}/100` : 'Unscored'}</span>
                </div>
                <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--ink-muted)' }}>
                  {s.team?.name} · {s.event?.title} · {s.judgeScores?.length || 0} review(s)
                </p>
              </button>
            ))}
          </div>

          {selected && (
            <form onSubmit={submitScore} className="card">
              <p className="cap">Evaluating · {selected.event?.title}</p>
              <h2 style={{ margin: '6px 0 10px' }}>{selected.title}</h2>
              <p style={{ fontSize: 14, color: 'var(--ink-muted)', marginBottom: 12 }}>{selected.description}</p>

              <div style={{ marginBottom: 12 }}>
                {(selected.techStack || []).map((t) => <span key={t} className="tag">{t}</span>)}
              </div>

              <div style={{ display: 'flex', gap: 14, marginBottom: 14, fontSize: 13 }}>
                <a href={selected.githubUrl} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline', fontWeight: 600 }}>GitHub Repo →</a>
                {selected.demoUrl && (
                  <a href={selected.demoUrl} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline', fontWeight: 600 }}>Live Demo →</a>
                )}
              </div>

              {selected.images?.[0] && (
                <img
                  src={selected.images[0]}
                  alt={selected.title}
                  style={{ width: '100%', height: 160, objectFit: 'cover', border: '1px solid var(--border)', marginBottom: 14 }}
                />
              )}

              <div className="grid-2">
                {['innovation', 'technical', 'design', 'impact'].map((k) => (
                  <div key={k}>
                    <label className="cap" htmlFor={`score-${k}`}>{k} (0-25)</label>
                    <input
                      id={`score-${k}`}
                      type="number"
                      min="0"
                      max="25"
                      className="in"
                      style={{ margin: '6px 0 12px' }}
                      value={scores[k]}
                      onChange={(e) => setScores({ ...scores, [k]: Number(e.target.value) })}
                    />
                  </div>
                ))}
              </div>

              <label className="cap" htmlFor="judge-feedback">Judge Feedback</label>
              <textarea id="judge-feedback" className="in" style={{ margin: '6px 0 16px' }} value={feedback} onChange={(e) => setFeedback(e.target.value)} />

              <button type="submit" disabled={busy} className="btn btn-red">
                {busy ? 'Saving...' : 'Save Score →'}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

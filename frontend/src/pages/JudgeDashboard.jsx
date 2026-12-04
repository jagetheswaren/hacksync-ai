import { useEffect, useState } from 'react';
import api from '../api/client';

export default function JudgeDashboard() {
  const [submissions, setSubmissions] = useState([]);
  const [selected, setSelected] = useState(null);
  const [scores, setScores] = useState({ innovation: 20, technical: 20, design: 20, impact: 20 });
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    api.get('/submissions').then((r) => {
      const list = r.data.submissions || [];
      setSubmissions(list);
      if (list[0]) setSelected(list[0]);
    });
  }, []);

  const submitScore = async (e) => {
    e.preventDefault();
    if (!selected) return;
    const { data } = await api.put(`/submissions/${selected._id}/score`, {
      criteriaScores: scores,
      feedback,
    });
    setSubmissions((prev) => prev.map((s) => (s._id === selected._id ? data.submission : s)));
    setSelected(data.submission);
  };

  return (
    <div className="container animate-up">
      <p className="cap">Judge Portal</p>
      <h1 style={{ fontSize: 42, margin: '8px 0 24px' }}>Project Evaluation</h1>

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
                <span className="tag">{s.score !== null ? `${s.score}/100` : 'Unscored'}</span>
              </div>
              <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--ink-muted)' }}>{s.team?.name}</p>
            </button>
          ))}
        </div>

        {selected && (
          <form onSubmit={submitScore} className="card">
            <p className="cap">Evaluating</p>
            <h2 style={{ margin: '6px 0 12px' }}>{selected.title}</h2>
            <p style={{ fontSize: 14, color: 'var(--ink-muted)', marginBottom: 16 }}>{selected.description}</p>

            <div className="grid-2">
              {['innovation', 'technical', 'design', 'impact'].map((k) => (
                <div key={k}>
                  <label className="cap">{k} (0-25)</label>
                  <input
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

            <label className="cap">Judge Feedback</label>
            <textarea className="in" style={{ margin: '6px 0 16px' }} value={feedback} onChange={(e) => setFeedback(e.target.value)} />

            <button type="submit" className="btn btn-red">Save Score →</button>
          </form>
        )}
      </div>
    </div>
  );
}

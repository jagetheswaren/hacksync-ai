import { useEffect, useState } from 'react';
import api from '../api/client';

export default function Showcase() {
  const [submissions, setSubmissions] = useState([]);

  useEffect(() => {
    api.get('/submissions').then((r) => setSubmissions(r.data.submissions || []));
  }, []);

  return (
    <div className="container animate-up">
      <p className="cap">Live Leaderboard & Gallery</p>
      <h1 style={{ fontSize: 42, margin: '8px 0 24px' }}>Project Showcase</h1>

      <div className="grid-2">
        {submissions.map((s, idx) => (
          <div key={s._id} className="card card-hover">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <span className="cap">#{idx + 1} · {s.team?.name}</span>
              <span className={`tag ${s.score !== null ? 'tag-red' : ''}`}>
                {s.score !== null ? `Score: ${s.score}/100` : 'Pending Review'}
              </span>
            </div>
            <h2 style={{ marginBottom: 8 }}>{s.title}</h2>
            <p style={{ fontSize: 14, color: 'var(--ink-muted)', lineHeight: 1.6, marginBottom: 12 }}>{s.description}</p>
            <div style={{ marginBottom: 12 }}>
              {(s.techStack || []).map((t) => <span key={t} className="tag">{t}</span>)}
            </div>
            {s.images?.[0] && (
              <img src={s.images[0]} alt={s.title} style={{ width: '100%', height: 180, objectFit: 'cover', border: '1px solid var(--border)', marginBottom: 12 }} />
            )}
            <div style={{ display: 'flex', gap: 12, fontSize: 13 }}>
              <a href={s.githubUrl} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline', fontWeight: 600 }}>GitHub →</a>
              {s.demoUrl && <a href={s.demoUrl} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline', fontWeight: 600 }}>Live Demo →</a>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

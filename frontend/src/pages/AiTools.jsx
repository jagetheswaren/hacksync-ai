import { useEffect, useState } from 'react';
import api from '../api/client';
import { AiSideTiles } from '../components/BauhausTiles';

const TABS = [
  { id: 'chat', label: 'AI Chat' },
  { id: 'ideas', label: 'Ideas' },
  { id: 'match', label: 'Matcher' },
  { id: 'review', label: 'Reviewer' },
  { id: 'code-review', label: 'Code Review' },
  { id: 'analyzer', label: 'Analyzer' },
  { id: 'docs', label: 'Docs' },
];

function BauhausLoader({ label = 'Thinking' }) {
  return (
    <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
      <div style={{ width: 12, height: 12, background: 'var(--ink)' }} />
      <div style={{ width: 12, height: 12, borderRadius: '50%', background: 'var(--accent-fill)' }} />
      <div style={{ width: 12, height: 12, background: 'var(--ink)', clipPath: 'polygon(50% 0, 100% 100%, 0 100%)' }} />
      <span className="cap" style={{ marginLeft: 6 }}>{label}</span>
    </div>
  );
}

export default function AiTools() {
  const [tab, setTab] = useState('ideas');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [meta, setMeta] = useState(null);
  const [usage, setUsage] = useState(null);

  // Code Review
  const [codeForm, setCodeForm] = useState({ language: 'JavaScript', context: '', code: '' });
  const [codeReview, setCodeReview] = useState(null);

  const loadUsage = () => {
    api.get('/ai/usage').then((r) => setUsage(r.data)).catch(() => {});
  };

  useEffect(() => {
    loadUsage();
  }, []);

  // Chat
  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState([
    { role: 'ai', text: 'Ask me about hackathon rules, deadlines, architecture, or project ideas.' },
  ]);

  // Ideas
  const [ideaForm, setIdeaForm] = useState({ theme: 'Smart campus', skills: 'React, Node.js', timeLimit: '24' });
  const [ideas, setIdeas] = useState([]);

  // Analyzer
  const [analyzeIdea, setAnalyzeIdea] = useState('');
  const [analysis, setAnalysis] = useState(null);

  // Matcher
  const [matchSkills, setMatchSkills] = useState('');
  const [matches, setMatches] = useState([]);

  // Reviewer
  const [revForm, setRevForm] = useState({ title: '', description: '', githubUrl: '' });
  const [review, setReview] = useState(null);

  // Docs
  const [docForm, setDocForm] = useState({ title: '', description: '', docType: 'readme' });
  const [docOut, setDocOut] = useState('');

  const runAction = async (fn) => {
    setError('');
    setBusy(true);
    try {
      const data = await fn();
      if (data) setMeta({ live: data.live, model: data.model, warning: data.warning });
      loadUsage();
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'AI request failed.');
    } finally {
      setBusy(false);
    }
  };

  const sendChat = (e) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const q = chatInput;
    setMessages((m) => [...m, { role: 'user', text: q }]);
    setChatInput('');
    runAction(async () => {
      const { data } = await api.post('/ai/chat', { message: q });
      setMessages((m) => [...m, { role: 'ai', text: data.reply }]);
      return data;
    });
  };

  const genIdeas = (e) => {
    e.preventDefault();
    runAction(async () => {
      const { data } = await api.post('/ai/ideas', ideaForm);
      setIdeas(data.ideas || []);
      return data;
    });
  };

  const runAnalyzer = (e) => {
    e.preventDefault();
    runAction(async () => {
      const { data } = await api.post('/ai/analyzer', { idea: analyzeIdea, hours: '36' });
      setAnalysis(data.analysis);
      return data;
    });
  };

  const runMatcher = (e) => {
    e.preventDefault();
    runAction(async () => {
      const skills = matchSkills ? matchSkills.split(',').map((s) => s.trim()).filter(Boolean) : undefined;
      const { data } = await api.post('/ai/match', { skills });
      setMatches(data.matches || []);
      return data;
    });
  };

  const runReview = (e) => {
    e.preventDefault();
    runAction(async () => {
      const { data } = await api.post('/ai/review', revForm);
      setReview(data.review);
      return data;
    });
  };

  const runDocs = (e) => {
    e.preventDefault();
    runAction(async () => {
      const { data } = await api.post('/ai/document', docForm);
      setDocOut(data.content);
      return data;
    });
  };

  const runCodeReview = (e) => {
    e.preventDefault();
    runAction(async () => {
      const { data } = await api.post('/ai/code-review', codeForm);
      setCodeReview(data.review);
      return data;
    });
  };

  return (
    <div className="animate-up">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div className="cap">Powered by Gemini</div>
          <h1 style={{ fontSize: 'clamp(36px, 5vw, 52px)', margin: '6px 0 20px' }}>AI tools</h1>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {usage && (
            <span className="tag">
              Quota: {usage.usedToday}/{usage.dailyLimit} today
            </span>
          )}
          {meta && (
            <span className={`tag ${meta.live ? 'tag-filled' : 'tag-red'}`}>
              {meta.live ? `Live: ${meta.model}` : `Fallback: ${meta.model}`}
            </span>
          )}
        </div>
      </div>

      {meta?.warning && (
        <div className="card" style={{ marginBottom: 16, padding: 12, fontSize: 13, borderColor: 'var(--accent)' }}>
          {meta.warning}
        </div>
      )}
      {error && (
        <div className="card" style={{ marginBottom: 16, padding: 12, fontSize: 14, borderColor: 'var(--accent)', color: 'var(--accent)' }}>
          {error}
        </div>
      )}

      <div style={{ display: 'flex', gap: 10, marginBottom: 24, flexWrap: 'wrap' }}>
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => { setTab(t.id); setError(''); }}
            className="tag"
            style={{
              padding: '8px 18px',
              cursor: 'pointer',
              background: tab === t.id ? 'var(--ink)' : 'transparent',
              color: tab === t.id ? 'var(--btn-text)' : 'var(--ink)',
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'chat' && (
        <div className="ai-chat-layout">
          <div style={{ flex: 1, width: '100%', minWidth: 0, display: 'flex', flexDirection: 'column', height: 'min(500px, 65vh)' }}>
            <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 22, paddingRight: 8 }}>
              {messages.map((m, i) =>
                m.role === 'user' ? (
                  <div
                    key={i}
                    style={{
                      alignSelf: 'flex-end',
                      maxWidth: '78%',
                      background: 'var(--dark-card)',
                      color: 'var(--dark-card-text)',
                      padding: '14px 18px',
                      fontSize: 15,
                      lineHeight: 1.5,
                    }}
                  >
                    {m.text}
                  </div>
                ) : (
                  <div key={i} style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
                    <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'var(--accent-fill)', flex: 'none' }} />
                    <div style={{ fontSize: 15, lineHeight: 1.65, whiteSpace: 'pre-wrap' }}>
                      <div className="cap" style={{ marginBottom: 4 }}>AI Assistant</div>
                      {m.text}
                    </div>
                  </div>
                )
              )}
              {busy && (
                <div style={{ paddingLeft: 44 }}>
                  <BauhausLoader label="Thinking" />
                </div>
              )}
            </div>

            <form onSubmit={sendChat} style={{ display: 'flex', border: '2px solid var(--border)', background: 'var(--surface)', marginTop: 14 }}>
              <input
                placeholder="Ask about your hackathon"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                style={{ flex: 1, minHeight: 52, border: 0, background: 'transparent', color: 'var(--ink)', padding: '0 16px', font: '16px Inter, sans-serif', outline: 'none' }}
              />
              <button type="submit" disabled={busy} className="btn" style={{ minHeight: 52, border: 0 }}>Send →</button>
            </form>
            <div style={{ fontSize: 12, marginTop: 8, color: 'var(--ink-soft)' }}>
              The AI key stays on the server. 25 messages per 15 minutes.
            </div>
          </div>

          <AiSideTiles />
        </div>
      )}

      {tab === 'ideas' && (
        <div style={{ display: 'flex', gap: 40, flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <form onSubmit={genIdeas} style={{ width: 340, maxWidth: '100%' }}>
            <label className="cap" htmlFor="t">Theme</label>
            <input id="t" className="in" style={{ margin: '6px 0 16px' }} value={ideaForm.theme} onChange={(e) => setIdeaForm({ ...ideaForm, theme: e.target.value })} />
            <label className="cap" htmlFor="k">Your skills</label>
            <input id="k" className="in" style={{ margin: '6px 0 16px' }} value={ideaForm.skills} onChange={(e) => setIdeaForm({ ...ideaForm, skills: e.target.value })} />
            <label className="cap" htmlFor="h">Hours available</label>
            <input id="h" className="in" style={{ margin: '6px 0 20px' }} value={ideaForm.timeLimit} onChange={(e) => setIdeaForm({ ...ideaForm, timeLimit: e.target.value })} />
            <button type="submit" disabled={busy} className="btn red" style={{ width: '100%' }}>
              {busy ? 'Generating...' : 'Generate ideas →'}
            </button>
          </form>

          <div style={{ flex: '1 1 280px', minWidth: 0 }}>
            {ideas.map((id, i) => (
              <div key={i} className="card" style={{ marginBottom: 12 }}>
                <b>{String(i + 1).padStart(2, '0')} {id.title}</b>
                <div style={{ fontSize: 14, color: 'var(--ink-soft)', marginTop: 6 }}>{id.summary}</div>
                <div style={{ marginTop: 8 }}>
                  {(id.stack || []).map((s) => <span key={s} className="tag">{s}</span>)}
                </div>
              </div>
            ))}
            {busy && (
              <div className="card">
                <div style={{ marginBottom: 12 }}><BauhausLoader label="Generating ideas" /></div>
                <div className="sk" style={{ height: 12, width: '80%', marginBottom: 10 }} />
                <div className="sk" style={{ height: 12, width: '55%' }} />
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'match' && (
        <div>
          <form onSubmit={runMatcher} className="card" style={{ display: 'flex', gap: 10, marginBottom: 20, flexWrap: 'wrap' }}>
            <input className="in" style={{ flex: '1 1 220px', minWidth: 0 }} placeholder="Your skills (leave blank to use profile skills)" value={matchSkills} onChange={(e) => setMatchSkills(e.target.value)} />
            <button type="submit" disabled={busy} className="btn red">{busy ? 'Matching...' : 'Find best teams →'}</button>
          </form>
          <div className="grid-3">
            {matches.map((m, i) => (
              <div key={i} className="card">
                <span className="tag tag-red">Fit: {m.fitScore}%</span>
                <h3 style={{ margin: '10px 0 6px' }}>{m.teamName}</h3>
                <p style={{ fontSize: 14, color: 'var(--ink-soft)', margin: 0 }}>{m.reason}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'review' && (
        <div className="grid-2">
          <form onSubmit={runReview} className="card">
            <label className="cap">Project title</label>
            <input className="in" style={{ margin: '6px 0 14px' }} value={revForm.title} onChange={(e) => setRevForm({ ...revForm, title: e.target.value })} />
            <label className="cap">GitHub URL</label>
            <input className="in" style={{ margin: '6px 0 14px' }} value={revForm.githubUrl} onChange={(e) => setRevForm({ ...revForm, githubUrl: e.target.value })} />
            <label className="cap">Description</label>
            <textarea className="in" required style={{ margin: '6px 0 16px' }} value={revForm.description} onChange={(e) => setRevForm({ ...revForm, description: e.target.value })} />
            <button type="submit" disabled={busy} className="btn red">{busy ? 'Reviewing...' : 'Review draft →'}</button>
          </form>
          {review && (
            <div className="card-dark">
              <div className="cap" style={{ color: 'var(--accent-bright)' }}>Suggested Score: {review.suggestedScore}/100</div>
              <p style={{ margin: '10px 0' }}>{review.summary}</p>
              <div className="cap">Missing Parts</div>
              <ul>{(review.missingParts || []).map((p, i) => <li key={i}>{p}</li>)}</ul>
            </div>
          )}
        </div>
      )}

      {tab === 'code-review' && (
        <div className="grid-2">
          <form onSubmit={runCodeReview} className="card">
            <label className="cap">Language</label>
            <input className="in" style={{ margin: '6px 0 14px' }} value={codeForm.language} onChange={(e) => setCodeForm({ ...codeForm, language: e.target.value })} />
            <label className="cap">Context (optional)</label>
            <input className="in" style={{ margin: '6px 0 14px' }} placeholder="e.g. Express auth middleware" value={codeForm.context} onChange={(e) => setCodeForm({ ...codeForm, context: e.target.value })} />
            <label className="cap">Code snippet (max 2000 chars)</label>
            <textarea className="in" required style={{ minHeight: 160, margin: '6px 0 14px', fontFamily: 'monospace', fontSize: 13 }} value={codeForm.code} onChange={(e) => setCodeForm({ ...codeForm, code: e.target.value })} />
            <button type="submit" disabled={busy} className="btn red">{busy ? 'Reviewing code...' : 'Analyze code & security →'}</button>
          </form>
          {codeReview && (
            <div className="card-dark">
              <div className="cap" style={{ color: 'var(--accent-bright)' }}>Code Quality Rating: {codeReview.rating}/100</div>
              <p style={{ margin: '10px 0' }}>{codeReview.summary}</p>
              <div className="cap">Security Suggestions</div>
              <ul>{(codeReview.securityIssues || []).map((s, i) => <li key={i}>{s}</li>)}</ul>
              <div className="cap">Improvements</div>
              <ul>{(codeReview.improvements || []).map((s, i) => <li key={i}>{s}</li>)}</ul>
            </div>
          )}
        </div>
      )}

      {tab === 'analyzer' && (
        <div className="grid-2">
          <form onSubmit={runAnalyzer} className="card">
            <label className="cap">Describe your idea</label>
            <textarea className="in" required value={analyzeIdea} onChange={(e) => setAnalyzeIdea(e.target.value)} style={{ margin: '6px 0 14px' }} />
            <button type="submit" disabled={busy} className="btn red">{busy ? 'Analyzing...' : 'Check feasibility →'}</button>
          </form>
          {analysis && (
            <div className="card-dark">
              <div className="cap" style={{ color: 'var(--accent-bright)' }}>Feasibility: {analysis.feasibilityScore}/100 · {analysis.complexity}</div>
              <h3 style={{ margin: '10px 0' }}>Risks</h3>
              <ul>{(analysis.risks || []).map((r, i) => <li key={i}>{r}</li>)}</ul>
              <h3>Recommendations</h3>
              <ul>{(analysis.recommendations || []).map((r, i) => <li key={i}>{r}</li>)}</ul>
            </div>
          )}
        </div>
      )}

      {tab === 'docs' && (
        <div className="grid-2">
          <form onSubmit={runDocs} className="card">
            <label className="cap">Project title</label>
            <input className="in" style={{ margin: '6px 0 14px' }} value={docForm.title} onChange={(e) => setDocForm({ ...docForm, title: e.target.value })} />
            <label className="cap">Document type</label>
            <select className="in" style={{ margin: '6px 0 14px' }} value={docForm.docType} onChange={(e) => setDocForm({ ...docForm, docType: e.target.value })}>
              <option value="readme">GitHub README.md</option>
              <option value="pitch">3-Minute Pitch Script</option>
            </select>
            <label className="cap">Description</label>
            <textarea className="in" required style={{ margin: '6px 0 14px' }} value={docForm.description} onChange={(e) => setDocForm({ ...docForm, description: e.target.value })} />
            <button type="submit" disabled={busy} className="btn red">{busy ? 'Generating...' : 'Generate document →'}</button>
          </form>
          {docOut && (
            <pre className="card" style={{ whiteSpace: 'pre-wrap', fontFamily: 'monospace', fontSize: 13, overflowX: 'auto' }}>
              {docOut}
            </pre>
          )}
        </div>
      )}
    </div>
  );
}

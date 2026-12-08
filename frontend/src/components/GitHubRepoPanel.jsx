import { useEffect, useState } from 'react';
import api from '../api/client';

function parseGitHubRepoUrl(url) {
  if (!url || typeof url !== 'string') return null;
  const match = url
    .trim()
    .match(/^https?:\/\/(?:www\.)?github\.com\/([^/\s?#]+)\/([^/\s?#]+?)(?:\.git)?\/?(?:[?#].*)?$/i);
  if (!match) return null;
  return { owner: match[1], repo: match[2] };
}

export default function GitHubRepoPanel({ teamId, repoUrl }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const parsed = parseGitHubRepoUrl(repoUrl);

  const loadRepo = async () => {
    if (!parsed && !teamId) return;
    setLoading(true);
    setError('');
    try {
      const url = teamId && !parsed
        ? `/github/repos?teamId=${encodeURIComponent(teamId)}`
        : `/github/repos?owner=${encodeURIComponent(parsed.owner)}&repo=${encodeURIComponent(parsed.repo)}`;
      const res = await api.get(url);
      setData(res.data);
    } catch (err) {
      setData(null);
      setError(err.response?.data?.message || 'Could not load repository data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (parsed) {
      loadRepo();
    } else {
      setData(null);
      setError('');
    }
  }, [repoUrl, teamId]);

  if (!parsed) {
    return (
      <div className="card">
        <p className="cap" style={{ marginBottom: 8 }}>GitHub Repository Activity</p>
        <p style={{ fontSize: 14, color: 'var(--ink-muted)', margin: 0 }}>
          Link a valid GitHub repository URL (`https://github.com/owner/repo`) to view stars, branches, commits, PRs, and contributors.
        </p>
      </div>
    );
  }

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 10, flexWrap: 'wrap' }}>
        <p className="cap" style={{ margin: 0 }}>
          GitHub Repository Activity {data?.cached ? '· Cached (5m)' : ''}
        </p>
        <button type="button" disabled={loading} onClick={loadRepo} className="btn btn-outline btn-sm">
          {loading ? 'Loading...' : 'Refresh'}
        </button>
      </div>

      {error && (
        <div style={{ padding: 10, border: '1px solid var(--accent)', color: 'var(--accent)', fontSize: 13 }}>
          {error}
        </div>
      )}

      {data?.repository && (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
            <a href={data.repository.url} target="_blank" rel="noreferrer" style={{ fontWeight: 700, textDecoration: 'underline' }}>
              {data.repository.fullName} →
            </a>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {data.repository.language && <span className="tag">{data.repository.language}</span>}
              <span className="tag">★ {data.repository.stars}</span>
              <span className="tag">Forks: {data.repository.forks}</span>
              <span className="tag">Branch: {data.repository.defaultBranch}</span>
            </div>
          </div>

          {data.repository.description && (
            <p style={{ fontSize: 13, color: 'var(--ink-soft)', marginBottom: 12 }}>{data.repository.description}</p>
          )}

          <div className="grid-2" style={{ gap: 16 }}>
            <div>
              <p className="cap" style={{ marginBottom: 6 }}>Recent Commits ({data.recentCommits?.length || 0})</p>
              {(data.recentCommits || []).length === 0 ? (
                <p style={{ fontSize: 13, color: 'var(--ink-muted)' }}>No commits found.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {data.recentCommits.map((c) => (
                    <div key={c.sha} style={{ fontSize: 12, borderBottom: '1px solid var(--divider)', paddingBottom: 4 }}>
                      <code>{c.sha}</code> {c.message?.split('\n')[0]}
                      <div style={{ color: 'var(--ink-muted)' }}>{c.author}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <p className="cap" style={{ marginBottom: 6 }}>Open PRs & Contributors</p>
              {(data.pullRequests || []).length > 0 ? (
                <div style={{ marginBottom: 10 }}>
                  {data.pullRequests.map((pr) => (
                    <div key={pr.number} style={{ fontSize: 12, marginBottom: 4 }}>
                      <a href={pr.url} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline' }}>
                        #{pr.number} {pr.title}
                      </a>{' '}
                      <span style={{ color: 'var(--ink-muted)' }}>({pr.author})</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p style={{ fontSize: 12, color: 'var(--ink-muted)', marginBottom: 10 }}>No open pull requests.</p>
              )}

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {(data.contributors || []).map((u) => (
                  <a key={u.login} href={u.url} target="_blank" rel="noreferrer" className="tag">
                    @{u.login} ({u.contributions})
                  </a>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

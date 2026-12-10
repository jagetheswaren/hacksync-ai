import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { getApiBaseUrl } from '../api/client';
import { useAuth } from '../context/AuthContext';
const DocumentViewer = lazy(() => import('../components/DocumentViewer'));

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function TeamFiles() {
  const { id } = useParams();
  const { user } = useAuth();
  const [team, setTeam] = useState(null);
  const [files, setFiles] = useState([]);
  const [preview, setPreview] = useState(null);
  const [slide, setSlide] = useState(1);
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    Promise.all([api.get(`/teams/${id}`), api.get(`/files/team/${id}`)])
      .then(([tRes, fRes]) => {
        setTeam(tRes.data.team);
        setFiles(fRes.data.files || []);
      })
      .catch((err) => setError(err.response?.data?.message || 'Failed to load files.'))
      .finally(() => setLoading(false));
  }, [id]);

  const uploadFile = async (selectedFile) => {
    if (!selectedFile) return;
    setError('');
    setUploading(true);
    setProgress(0);
    const fd = new FormData();
    fd.append('file', selectedFile);
    try {
      const { data } = await api.post(`/files/team/${id}`, fd, {
        onUploadProgress: (evt) => {
          if (evt.total) setProgress(Math.round((evt.loaded * 100) / evt.total));
        },
      });
      setFiles((prev) => [data.file, ...prev]);
      setPreview(data.file);
      setSlide(1);
    } catch (err) {
      setError(err.response?.data?.message || 'Upload failed.');
    } finally {
      setUploading(false);
      setProgress(0);
    }
  };

  const deleteFile = async (fileId) => {
    try {
      await api.delete(`/files/${fileId}`);
      setFiles((prev) => prev.filter((f) => f._id !== fileId));
      if (preview?._id === fileId) setPreview(null);
    } catch (err) {
      setError(err.response?.data?.message || 'Delete failed.');
    }
  };

  const isLeader = team && String(team.leader?._id) === String(user?._id);

  return (
    <div className="container animate-up">
      <Link to={`/teams/${id}`} className="cap">← {team?.name || 'Team'}</Link>
      <h1 style={{ fontSize: 42, margin: '8px 0 20px' }}>Shared files</h1>

      {error && (
        <div className="card" style={{ borderColor: 'var(--accent)', color: 'var(--accent)', marginBottom: 16 }}>
          {error}
        </div>
      )}

      <div
        className="card"
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          uploadFile(e.dataTransfer.files?.[0]);
        }}
        style={{
          borderStyle: 'dashed',
          borderColor: dragOver ? 'var(--accent)' : 'var(--border)',
          textAlign: 'center',
          padding: 28,
          marginBottom: 24,
        }}
      >
        <p className="cap" style={{ marginBottom: 8 }}>Drag & Drop or Browse</p>
        <p style={{ fontSize: 14, color: 'var(--ink-muted)', marginBottom: 16 }}>
          Supported: Images (PNG, JPG, WEBP up to 5MB), PDF (15MB), Presentations (PPT, PPTX up to 25MB)
        </p>
        <label className="btn btn-red" style={{ cursor: 'pointer' }}>
          {uploading ? `Uploading ${progress}%...` : 'Select File →'}
          <input
            type="file"
            hidden
            accept=".png,.jpg,.jpeg,.webp,.pdf,.ppt,.pptx"
            onChange={(e) => uploadFile(e.target.files?.[0])}
          />
        </label>
        {uploading && (
          <div style={{ height: 6, background: 'var(--divider)', marginTop: 14 }}>
            <div style={{ height: '100%', width: `${progress}%`, background: 'var(--accent)' }} />
          </div>
        )}
      </div>

      <div className={preview ? 'grid-2' : ''}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
          {loading ? (
            <p className="cap">Loading files...</p>
          ) : files.length === 0 ? (
            <div className="card">No files uploaded yet for this team.</div>
          ) : (
            files.map((f) => {
              const canDelete =
                String(f.uploadedBy?._id) === String(user?._id) ||
                isLeader ||
                user?.role === 'organizer';
              return (
                <div key={f._id} className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <div style={{ flex: '1 1 200px', minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' }}>
                      <span className={`tag ${f.fileCategory === 'presentation' ? 'tag-red' : ''}`}>{f.fileCategory}</span>
                      <strong style={{ overflowWrap: 'anywhere' }}>{f.originalName}</strong>
                    </div>
                    <p style={{ margin: 0, fontSize: 12, color: 'var(--ink-muted)' }}>
                      {formatBytes(f.size)} · Uploaded by {f.uploadedBy?.name || 'Member'} · {new Date(f.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="button" onClick={() => { setPreview(f); setSlide(1); }} className="btn btn-outline btn-sm">
                      Preview
                    </button>
                    <a href={`${getApiBaseUrl()}/files/${f._id}/download`} className="btn btn-sm">Download</a>
                    {canDelete && (
                      <button type="button" onClick={() => deleteFile(f._id)} className="btn btn-outline btn-sm">
                        ×
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {preview && (
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <strong className="cap">Preview: {preview.originalName}</strong>
              <button type="button" onClick={() => setPreview(null)} className="btn btn-outline btn-sm">Close</button>
            </div>
            <Suspense fallback={<p className="cap">Loading document viewer...</p>}><DocumentViewer file={preview} slide={slide} onSlideChange={setSlide} canControl={true} /></Suspense>
          </div>
        )}
      </div>
    </div>
  );
}

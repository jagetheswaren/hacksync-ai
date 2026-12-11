import { useEffect, useState } from 'react';
import JSZip from 'jszip';
import { getApiBaseUrl } from '../api/client';

function extractSlideText(xmlString) {
  const parser = new DOMParser();
  const xml = parser.parseFromString(xmlString, 'application/xml');
  const paragraphs = Array.from(xml.getElementsByTagName('a:p'));
  const lines = paragraphs
    .map((p) =>
      Array.from(p.getElementsByTagName('a:t'))
        .map((t) => t.textContent)
        .join('')
        .trim()
    )
    .filter(Boolean);
  return lines;
}

export default function DocumentViewer({
  file,
  slide = 1,
  onSlideChange,
  canControl = true,
}) {
  const [slides, setSlides] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const apiBase = getApiBaseUrl();
  const downloadUrl = file ? `${apiBase}/files/${file._id}/download?inline=1` : '';

  useEffect(() => {
    let cancelled = false;
    setError('');
    setSlides([]);

    if (!file || file.fileCategory !== 'presentation' || file.extension !== '.pptx') {
      return undefined;
    }

    setLoading(true);
    fetch(downloadUrl, { credentials: 'include' })
      .then((res) => {
        if (!res.ok) throw new Error('Could not load presentation file.');
        return res.arrayBuffer();
      })
      .then((buf) => JSZip.loadAsync(buf))
      .then(async (zip) => {
        const slideKeys = Object.keys(zip.files)
          .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
          .sort((a, b) => {
            const na = Number(a.match(/slide(\d+)\.xml/)?.[1] || 0);
            const nb = Number(b.match(/slide(\d+)\.xml/)?.[1] || 0);
            return na - nb;
          });

        const parsedSlides = [];
        for (const key of slideKeys) {
          const xmlText = await zip.files[key].async('string');
          parsedSlides.push(extractSlideText(xmlText));
        }

        if (!cancelled) {
          setSlides(parsedSlides.length ? parsedSlides : [['Empty presentation (no text slides found).']]);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [file, downloadUrl]);

  if (!file) return null;

  if (file.fileCategory === 'image') {
    return (
      <div style={{ border: '2px solid var(--border)', padding: 12, background: 'var(--bg)', textAlign: 'center' }}>
        <img
          src={downloadUrl}
          alt={file.originalName}
          style={{ maxWidth: '100%', maxHeight: 420, objectFit: 'contain' }}
        />
      </div>
    );
  }

  if (file.fileCategory === 'pdf') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
          <span className="cap">PDF Viewer · Page {slide}</span>
          {canControl && (
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={slide <= 1}
                onClick={() => onSlideChange?.(Math.max(1, slide - 1))}
              >
                ← Prev Page
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onSlideChange?.(slide + 1)}
              >
                Next Page →
              </button>
            </div>
          )}
        </div>
        <iframe
          key={`${file._id}-${slide}`}
          title={file.originalName}
          src={`${downloadUrl}#page=${slide}`}
          style={{ width: '100%', flex: 1, minHeight: 300, height: 'auto', border: '2px solid var(--border)', background: '#fff' }}
        />
      </div>
    );
  }

  // Presentation (.pptx / .ppt)
  if (file.extension === '.ppt') {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 32 }}>
        <p className="cap">Legacy PowerPoint (.ppt)</p>
        <h3 style={{ margin: '10px 0' }}>{file.originalName}</h3>
        <p style={{ color: 'var(--ink-muted)', fontSize: 14, marginBottom: 16 }}>
          Browser slide preview supports `.pptx` and `.pdf`. Download this `.ppt` file or share your screen to present it.
        </p>
        <a href={`${apiBase}/files/${file._id}/download`} className="btn btn-red btn-sm">Download PPT</a>
      </div>
    );
  }

  const total = slides.length || 1;
  const currentIdx = Math.min(Math.max(0, slide - 1), total - 1);
  const currentLines = slides[currentIdx] || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
        <span className="cap">
          Slide {currentIdx + 1} / {total} {!canControl ? '· Synced with Presenter' : ''}
        </span>
        {canControl && (
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={currentIdx <= 0}
              onClick={() => onSlideChange?.(Math.max(1, currentIdx))}
            >
              ← Prev
            </button>
            <button
              type="button"
              className="btn btn-red btn-sm"
              disabled={currentIdx >= total - 1}
              onClick={() => onSlideChange?.(Math.min(total, currentIdx + 2))}
            >
              Next →
            </button>
          </div>
        )}
      </div>

      <div
        className="card-dark"
        style={{
          flex: 1,
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: 32,
        }}
      >
        {loading ? (
          <p className="cap">Loading slides...</p>
        ) : error ? (
          <p style={{ color: 'var(--accent-bright)' }}>{error}</p>
        ) : (
          <>
            <p className="cap" style={{ color: 'var(--accent-bright)', marginBottom: 12 }}>
              {file.originalName} · Slide {currentIdx + 1}
            </p>
            <h2 style={{ fontSize: 28, marginBottom: 16 }}>{currentLines[0] || `Slide ${currentIdx + 1}`}</h2>
            <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.8, opacity: 0.9 }}>
              {currentLines.slice(1).map((line, idx) => (
                <li key={idx}>{line}</li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

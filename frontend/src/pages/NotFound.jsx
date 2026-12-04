import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="container animate-up" style={{ paddingTop: 48 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 40 }}>
        <div style={{ display: 'flex', alignItems: 'center' }} aria-hidden="true">
          <span style={{ fontSize: 'clamp(140px, 22vw, 300px)', fontWeight: 700, letterSpacing: '-14px', lineHeight: 1 }}>4</span>
          <div
            className="t"
            style={{
              width: 'clamp(100px, 16vw, 210px)',
              height: 'clamp(100px, 16vw, 210px)',
              borderRadius: '50%',
              background: '#E0322D',
              margin: '0 20px',
            }}
          />
          <span style={{ fontSize: 'clamp(140px, 22vw, 300px)', fontWeight: 700, letterSpacing: '-14px', lineHeight: 1 }}>4</span>
        </div>

        <div style={{ width: 320 }}>
          <div className="cap">Error 404</div>
          <h1 style={{ fontSize: 46, margin: '8px 0 22px' }}>Page not found</h1>
          <Link to="/" className="btn red">Back home →</Link>
        </div>
      </div>
    </div>
  );
}

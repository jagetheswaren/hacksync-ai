import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="container animate-up" style={{ paddingTop: 48 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 32 }}>
        <div style={{ display: 'flex', alignItems: 'center', maxWidth: '100%' }} aria-hidden="true">
          <span style={{ fontSize: 'clamp(84px, 18vw, 280px)', fontWeight: 700, letterSpacing: '-0.06em', lineHeight: 1 }}>4</span>
          <div
            className="t"
            style={{
              width: 'clamp(72px, 15vw, 200px)',
              height: 'clamp(72px, 15vw, 200px)',
              borderRadius: '50%',
              background: '#E0322D',
              margin: '0 clamp(8px, 2vw, 20px)',
            }}
          />
          <span style={{ fontSize: 'clamp(84px, 18vw, 280px)', fontWeight: 700, letterSpacing: '-0.06em', lineHeight: 1 }}>4</span>
        </div>

        <div style={{ width: 'min(320px, 100%)' }}>
          <div className="cap">Error 404</div>
          <h1 style={{ fontSize: 'clamp(34px, 5vw, 46px)', margin: '8px 0 22px' }}>Page not found</h1>
          <Link to="/" className="btn red">Back home →</Link>
        </div>
      </div>
    </div>
  );
}

export function BauhausLogo({ size = 20, label = 'HackSync' }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 18 }}>
      <span style={{ width: size, height: size, background: 'var(--ink)', display: 'inline-block' }} />
      <span style={{ width: size, height: size, borderRadius: '50%', background: 'var(--accent-bright)', display: 'inline-block' }} />
      <span
        style={{
          width: size,
          height: size,
          background: 'var(--ink)',
          clipPath: 'polygon(50% 0, 100% 100%, 0 100%)',
          display: 'inline-block',
        }}
      />
      <span style={{ marginLeft: 6 }}>{label}</span>
    </span>
  );
}

export function HeroTileGrid() {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(6, 120px)',
        gridTemplateRows: 'repeat(2, 120px)',
        maxWidth: '100%',
        overflowX: 'auto',
      }}
      aria-hidden="true"
    >
      <div className="t" style={{ background: 'repeating-radial-gradient(circle at 100% 100%, #E0322D 0 3px, transparent 3px 8px)', borderRadius: '120px 0 0 0' }} />
      <div className="t" style={{ background: 'var(--ink)', borderRadius: '50%' }} />
      <div className="t" style={{ background: 'radial-gradient(circle, var(--ink) 3px, transparent 3.5px) 0 0/20px 20px' }} />
      <div className="t" style={{ background: '#E0322D', borderRadius: '0 120px 0 0' }} />
      <div className="t" style={{ background: 'repeating-linear-gradient(135deg, var(--ink) 0 4px, transparent 4px 10px)', clipPath: 'polygon(0 0, 100% 100%, 0 100%)' }} />
      <div className="t" style={{ background: 'radial-gradient(circle, var(--bg) 0 48px, var(--ink) 48.5px)' }} />
      <div className="t" style={{ background: '#E0322D', borderRadius: '0 0 120px 0' }} />
      <div className="t" style={{ background: 'repeating-linear-gradient(90deg, #E0322D 0 3px, transparent 3px 8px)', borderRadius: '0 0 0 120px' }} />
      <div className="t" style={{ background: 'var(--ink)', borderRadius: '120px 0 0 0' }} />
      <div className="t" style={{ background: 'radial-gradient(circle, #E0322D 3px, transparent 3.5px) 0 0/20px 20px' }} />
      <div className="t" style={{ background: '#E0322D', borderRadius: '50%' }} />
      <div className="t" style={{ background: 'repeating-linear-gradient(45deg, var(--ink) 0 4px, transparent 4px 10px)', borderRadius: '0 120px 0 0' }} />
    </div>
  );
}

export function LoginTileGrid() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 120px)' }} aria-hidden="true">
      <div className="t" style={{ background: '#E0322D', borderRadius: '120px 0 0 0' }} />
      <div className="t" style={{ background: 'radial-gradient(circle, var(--ink) 3px, transparent 3.5px) 0 0/20px 20px' }} />
      <div className="t" style={{ background: 'var(--ink)', borderRadius: '50%' }} />
      <div className="t" style={{ background: 'repeating-linear-gradient(135deg, var(--ink) 0 4px, transparent 4px 10px)', clipPath: 'polygon(0 0, 100% 100%, 0 100%)' }} />
      <div className="t" style={{ background: '#E0322D', borderRadius: '0 0 120px 0' }} />
      <div className="t" style={{ background: 'repeating-linear-gradient(90deg, #E0322D 0 3px, transparent 3px 8px)', borderRadius: '0 120px 0 0' }} />
    </div>
  );
}

export function RegisterTileRow() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 120px)' }} aria-hidden="true">
      <div className="t" style={{ background: 'var(--ink)', borderRadius: '0 120px 0 0' }} />
      <div className="t" style={{ background: '#E0322D', borderRadius: '50%' }} />
      <div className="t" style={{ background: 'radial-gradient(circle, #E0322D 3px, transparent 3.5px) 0 0/20px 20px' }} />
    </div>
  );
}

export function CreateTeamTileGrid() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 120px)' }} aria-hidden="true">
      <div className="t" style={{ background: '#E0322D', borderRadius: '120px 0 0 0' }} />
      <div className="t" style={{ background: 'var(--ink)', borderRadius: '50%' }} />
      <div className="t" style={{ background: 'radial-gradient(circle, var(--ink) 3px, transparent 3.5px) 0 0/20px 20px' }} />
      <div className="t" style={{ background: 'repeating-linear-gradient(135deg, var(--ink) 0 4px, transparent 4px 10px)', clipPath: 'polygon(0 0, 100% 100%, 0 100%)' }} />
    </div>
  );
}

export function EventsTileGrid() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 120px)' }} aria-hidden="true">
      <div className="t" style={{ background: '#E0322D', borderRadius: '0 0 120px 0' }} />
      <div className="t" style={{ background: 'radial-gradient(circle, var(--ink) 3px, transparent 3.5px) 0 0/20px 20px' }} />
      <div className="t" style={{ background: 'var(--ink)', borderRadius: '50%' }} />
      <div className="t" style={{ background: 'repeating-linear-gradient(90deg, #E0322D 0 3px, transparent 3px 8px)', borderRadius: '120px 0 0 0' }} />
      <div className="t" style={{ background: 'repeating-linear-gradient(135deg, var(--ink) 0 4px, transparent 4px 10px)', clipPath: 'polygon(0 0, 100% 100%, 0 100%)' }} />
      <div className="t" style={{ background: '#E0322D', borderRadius: '120px 0 0 0' }} />
    </div>
  );
}

export function AiSideTiles() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column' }} aria-hidden="true">
      <div className="t" style={{ background: '#E0322D', borderRadius: '50%' }} />
      <div className="t" style={{ background: 'repeating-linear-gradient(90deg, var(--ink) 0 3px, transparent 3px 8px)', borderRadius: '0 0 120px 0' }} />
      <div className="t" style={{ background: 'radial-gradient(circle, var(--ink) 3px, transparent 3.5px) 0 0/20px 20px' }} />
    </div>
  );
}

export function SidebarCornerTiles() {
  return (
    <div style={{ display: 'flex' }} aria-hidden="true">
      <div className="t" style={{ width: 60, height: 60, background: '#E0322D', borderRadius: '60px 0 0 0' }} />
      <div className="t" style={{ width: 60, height: 60, background: 'var(--ink)', borderRadius: '50%' }} />
    </div>
  );
}

export function BauhausCluster({ size = 84 }) {
  return <LoginTileGrid />;
}

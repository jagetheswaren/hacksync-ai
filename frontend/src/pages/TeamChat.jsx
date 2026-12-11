import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { io } from 'socket.io-client';
import api, { getSocketOrigin } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function TeamChat() {
  const { id } = useParams();
  const { user } = useAuth();
  const [team, setTeam] = useState(null);
  const [messages, setMessages] = useState([]);
  const [channel, setChannel] = useState('general');
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef(null);

  useEffect(() => {
    api.get(`/teams/${id}`).then((r) => setTeam(r.data.team)).catch(() => {});
  }, [id]);

  useEffect(() => {
    setLoading(true);
    setError('');
    api
      .get(`/chat/${id}?channel=${channel}`)
      .then((r) => setMessages(r.data.messages || []))
      .catch((err) => setError(err.response?.data?.message || 'Failed to load messages.'))
      .finally(() => setLoading(false));

    const socket = io(getSocketOrigin(), { withCredentials: true });
    socket.on('connect', () => {
      setConnected(true);
      socket.emit('team:join', id);
    });
    socket.on('disconnect', () => setConnected(false));
    socket.on('chat:message', (msg) => {
      if (msg.channel === channel) {
        setMessages((prev) => {
          // Use Map for O(1) dedup instead of O(n) some()
          const map = new Map(prev.map((m) => [m._id, m]));
          if (!map.has(msg._id)) {
            map.set(msg._id, msg);
            return Array.from(map.values());
          }
          return prev;
        });
      }
    });
    return () => socket.disconnect();
  }, [id, channel]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const send = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    setError('');
    try {
      const { data } = await api.post(`/chat/${id}`, { text, channel });
      setMessages((prev) => {
        const map = new Map(prev.map((m) => [m._id, m]));
        if (!map.has(data.message._id)) {
          map.set(data.message._id, data.message);
          return Array.from(map.values());
        }
        return prev;
      });
      setText('');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not send message.');
    }
  };

  return (
    <div className="container animate-up">
      <div className="grid-chat">
        {/* Left: Team & Members */}
        <div>
          <Link to={`/teams/${id}`} className="cap">{team?.name || 'Team'}</Link>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <h1 style={{ fontSize: 'clamp(32px, 4vw, 40px)', margin: '6px 0 20px' }}>Chat</h1>
            <span className="cap" style={{ fontSize: 10, color: connected ? 'var(--ink-soft)' : 'var(--accent)' }}>
              {connected ? 'Live' : 'Syncing'}
            </span>
          </div>
          <div className="cap" style={{ marginBottom: 10 }}>Members · {team?.members?.length || 0}</div>
          {(team?.members || []).map((m, idx) => {
            const initials = (m.name || 'U').split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase();
            return (
              <div key={m._id} className="rw" style={{ borderTop: idx === 0 ? '2px solid var(--border)' : '1px solid var(--line)', padding: '9px 0' }}>
                <div className="ini">{initials}</div>
                <div style={{ flex: 1, fontSize: 14 }}>
                  <b>{m.name}</b><br />
                  <span style={{ color: 'var(--ink-soft)', fontSize: 12 }}>
                    {String(m._id) === String(team?.leader?._id) ? 'Leader' : m.role}
                  </span>
                </div>
                <i className="live" />
              </div>
            );
          })}

          <div className="cap" style={{ margin: '18px 0 8px' }}>Channels</div>
          {/* Mobile: select dropdown; Desktop: tabs */}
          <div style={{ display: 'none' }} className="channel-select-mobile" aria-label="Select channel">
            <select
              value={channel}
              onChange={(e) => setChannel(e.target.value)}
              className="in"
              style={{ minHeight: 44, fontSize: 16 }}
            >
              {['general', 'backend', 'frontend', 'design'].map((ch) => (
                <option key={ch} value={ch}>#{ch}</option>
              ))}
            </select>
          </div>
          <div role="tablist" aria-label="Chat channels" className="channel-tabs-desktop">
            {['general', 'backend', 'frontend', 'design'].map((ch) => (
              <button
                key={ch}
                type="button"
                role="tab"
                aria-selected={channel === ch}
                onClick={() => setChannel(ch)}
                className={`sl ${channel === ch ? 'on' : ''}`}
                style={{ background: 'none', border: 0, cursor: 'pointer', width: '100%', textAlign: 'left', padding: '8px 12px', borderRadius: 6 }}
              >
                <i /># {ch}
              </button>
            ))}
          </div>
        </div>

        {/* Center: AI Summary + Messages + Input */}
        <div style={{ display: 'flex', flexDirection: 'column', height: 'min(560px, 68vh)', minWidth: 0 }}>
          {error && <div className="card" style={{ borderColor: 'var(--accent)', color: 'var(--accent)', marginBottom: 12, fontSize: 13 }}>{error}</div>}
          <div style={{ background: 'var(--dark-card)', color: 'var(--dark-card-text)', padding: '14px 18px', display: 'flex', gap: 14, alignItems: 'center', marginBottom: 16 }}>
            <div style={{ width: 26, height: 26, borderRadius: '50%', background: '#E0322D', flex: 'none' }} />
            <div style={{ fontSize: 14, lineHeight: 1.45, minWidth: 0, overflowWrap: 'anywhere' }}>
              <span className="cap" style={{ color: 'inherit', opacity: 0.75 }}>Team Channel · #{channel}</span><br />
              {team?.description || 'Real-time Socket.IO chat saved to MongoDB.'}
            </div>
          </div>

          <div role="log" aria-live="polite" aria-atomic="false" style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 16, paddingRight: 6 }}>
            {loading ? (
              <p className="cap">Loading messages...</p>
            ) : messages.length === 0 ? (
              <p style={{ fontSize: 14, color: 'var(--ink-muted)' }}>No messages in #{channel} yet. Start the conversation below.</p>
            ) : messages.map((m) => {
              const isMe = String(m.sender?._id || m.sender) === String(user?._id);
              const initials = (m.sender?.name || 'M').split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase();
              return (
                <div
                  key={m._id}
                  className="msg"
                  style={{ display: 'flex', gap: 12, flexDirection: isMe ? 'row-reverse' : 'row' }}
                >
                  <div className="ini" style={isMe ? { background: 'var(--accent)', color: '#fff' } : {}}>{initials}</div>
                  <div
                    style={
                      isMe
                        ? { fontSize: 15, lineHeight: 1.5, background: 'var(--dark-card)', color: 'var(--dark-card-text)', padding: '12px 16px', maxWidth: '82%', overflowWrap: 'anywhere' }
                        : { fontSize: 15, lineHeight: 1.5, maxWidth: '82%', overflowWrap: 'anywhere' }
                    }
                  >
                    {!isMe && (
                      <>
                        <b>{m.sender?.name}</b>{' '}
                        <span className="cap" style={{ fontSize: 11 }}>{new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        <br />
                      </>
                    )}
                    {m.text}
                  </div>
                </div>
              );
            })}
            <div ref={bottomRef} />
          </div>

          <form onSubmit={send} style={{ display: 'flex', border: '2px solid var(--border)', background: 'var(--surface)', marginTop: 14, paddingBottom: 'env(safe-area-inset-bottom)' }}>
            <input
              placeholder={`Message #${channel}`}
              value={text}
              onChange={(e) => setText(e.target.value)}
              style={{ flex: 1, minHeight: 52, border: 0, background: 'transparent', color: 'var(--ink)', padding: '0 16px', font: '16px Inter, sans-serif', outline: 'none' }}
            />
            <button type="submit" className="btn" style={{ minHeight: 52, border: 0 }}>Send →</button>
          </form>
        </div>

        {/* Right: Pinned */}
        <div>
          <div className="cap" style={{ marginBottom: 10 }}>Pinned</div>
          <div className="card" style={{ marginBottom: 10, fontSize: 14, padding: 14 }}>
            GitHub repo<br />
            {team?.githubRepo ? (
              <a href={team.githubRepo} target="_blank" rel="noreferrer" className="lk">Open →</a>
            ) : (
              <Link to={`/teams/${id}/workspace`} className="lk">Link repo →</Link>
            )}
          </div>
          <div className="card" style={{ marginBottom: 10, fontSize: 14, padding: 14 }}>
            Shared files<br />
            <Link to={`/teams/${id}/files`} className="lk">Open →</Link>
          </div>
          <div className="card" style={{ marginBottom: 16, fontSize: 14, padding: 14 }}>
            Live meetings<br />
            <Link to={`/teams/${id}/meetings`} className="lk">Open →</Link>
          </div>
          <div className="t" style={{ background: '#E0322D', borderRadius: '50%', width: 90, height: 90 }} />
        </div>
      </div>
    </div>
  );
}

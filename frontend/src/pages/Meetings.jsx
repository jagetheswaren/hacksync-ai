import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../api/client';

export default function Meetings() {
  const { id } = useParams();
  const [meetings, setMeetings] = useState([]);
  const [title, setTitle] = useState('');

  useEffect(() => {
    api.get(`/meetings/team/${id}`).then((r) => setMeetings(r.data.meetings || []));
  }, [id]);

  const startMeeting = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    const { data } = await api.post('/meetings', { team: id, title });
    setMeetings((prev) => [data.meeting, ...prev]);
    setTitle('');
  };

  return (
    <div className="container animate-up">
      <Link to={`/teams/${id}`} className="cap">← Back to Team</Link>
      <h1 style={{ fontSize: 42, margin: '8px 0 24px' }}>Team Meetings</h1>

      <form onSubmit={startMeeting} className="card" style={{ display: 'flex', gap: 10, marginBottom: 24 }}>
        <input className="in" placeholder="Meeting title (e.g. Sprint Sync & PPT Dry Run)" value={title} onChange={(e) => setTitle(e.target.value)} />
        <button type="submit" className="btn btn-red">Start Live Meeting</button>
      </form>

      <div className="grid-2">
        {meetings.map((m) => (
          <div key={m._id} className="card card-hover">
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
              <span className="tag tag-red">{m.status}</span>
              <span className="cap">Code: {m.meetingCode}</span>
            </div>
            <h3 style={{ marginBottom: 8 }}>{m.title}</h3>
            <p style={{ fontSize: 13, color: 'var(--ink-muted)', marginBottom: 14 }}>Host: {m.host?.name}</p>
            <Link to={`/meetings/${m.meetingCode}`} className="btn btn-sm">Join Room →</Link>
          </div>
        ))}
      </div>
    </div>
  );
}

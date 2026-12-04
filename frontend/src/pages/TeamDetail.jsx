import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function TeamDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [team, setTeam] = useState(null);

  useEffect(() => {
    api.get(`/teams/${id}`).then((r) => setTeam(r.data.team));
  }, [id]);

  if (!team) return <div className="container"><p className="cap">Loading team...</p></div>;

  const isMember = team.members?.some((m) => String(m._id) === String(user?._id));
  const isLeader = String(team.leader?._id) === String(user?._id);

  return (
    <div className="container animate-up">
      <p className="cap">{team.event?.title || 'Hackathon Team'}</p>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16, margin: '8px 0 24px' }}>
        <h1 style={{ fontSize: 42 }}>{team.name}</h1>
        {isMember && (
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Link to={`/teams/${id}/board`} className="btn btn-red">Task Board</Link>
            <Link to={`/teams/${id}/chat`} className="btn btn-outline">Team Chat</Link>
            <Link to={`/teams/${id}/files`} className="btn btn-outline">Shared Files</Link>
            <Link to={`/teams/${id}/workspace`} className="btn btn-outline">Workspace</Link>
            <Link to={`/teams/${id}/meetings`} className="btn btn-outline">Meetings</Link>
            {isLeader && <Link to={`/teams/${id}/requests`} className="btn btn-outline">Join Requests</Link>}
            {isLeader && <Link to={`/teams/${id}/submit`} className="btn">Submit Project</Link>}
          </div>
        )}
      </div>

      <div className="grid-2">
        <div className="card">
          <p className="cap" style={{ marginBottom: 10 }}>About</p>
          <p style={{ lineHeight: 1.6 }}>{team.description}</p>
          <div style={{ marginTop: 16 }}>
            <p className="cap" style={{ marginBottom: 8 }}>Looking For</p>
            {(team.lookingForSkills || []).map((s) => <span key={s} className="tag">{s}</span>)}
          </div>
        </div>

        <div className="card">
          <p className="cap" style={{ marginBottom: 12 }}>Members ({team.members?.length || 0})</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {(team.members || []).map((m) => (
              <div key={m._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 8, borderBottom: '1px solid var(--divider)' }}>
                <div>
                  <strong>{m.name}</strong>
                  <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>{(m.skills || []).join(', ')}</div>
                </div>
                {String(m._id) === String(team.leader?._id) && <span className="tag tag-red">Leader</span>}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

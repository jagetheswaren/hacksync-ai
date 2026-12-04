import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

const COLUMNS = [
  { key: 'todo', label: 'To do', shape: 'square' },
  { key: 'in-progress', label: 'In progress', shape: 'circle' },
  { key: 'done', label: 'Done', shape: 'triangle' },
];

function ColMarker({ shape }) {
  if (shape === 'circle') return <div style={{ width: 12, height: 12, borderRadius: '50%', background: '#E0322D' }} />;
  if (shape === 'triangle') return <div style={{ width: 12, height: 12, background: 'var(--ink)', clipPath: 'polygon(50% 0, 100% 100%, 0 100%)' }} />;
  return <div style={{ width: 12, height: 12, background: 'var(--ink)' }} />;
}

export default function TaskBoard() {
  const { id } = useParams();
  const { user } = useAuth();
  const [team, setTeam] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [selected, setSelected] = useState(null);
  const [filter, setFilter] = useState('all');
  const [newTitle, setNewTitle] = useState('');
  const [newPriority, setNewPriority] = useState('medium');
  const [showNew, setShowNew] = useState(false);
  const [aiDesc, setAiDesc] = useState('');
  const [showAi, setShowAi] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);

  useEffect(() => {
    Promise.all([api.get(`/teams/${id}`), api.get(`/tasks?team=${id}`)]).then(([tRes, tasksRes]) => {
      setTeam(tRes.data.team);
      const list = tasksRes.data.tasks || [];
      setTasks(list);
      if (list[0]) setSelected(list[0]);
    });
  }, [id]);

  const addTask = async (e) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const { data } = await api.post('/tasks', { title: newTitle, priority: newPriority, team: id });
    setTasks((prev) => [data.task, ...prev]);
    setSelected(data.task);
    setNewTitle('');
    setShowNew(false);
  };

  const moveTask = async (taskId, status) => {
    const { data } = await api.put(`/tasks/${taskId}`, { status });
    setTasks((prev) => prev.map((t) => (t._id === taskId ? data.task : t)));
    if (selected?._id === taskId) setSelected(data.task);
  };

  const toggleSubtask = async (task, idx) => {
    const nextSubs = (task.subtasks || []).map((s, i) => (i === idx ? { ...s, done: !s.done } : s));
    const { data } = await api.put(`/tasks/${task._id}`, { subtasks: nextSubs });
    setTasks((prev) => prev.map((t) => (t._id === task._id ? data.task : t)));
    setSelected(data.task);
  };

  const deleteTask = async (taskId) => {
    await api.delete(`/tasks/${taskId}`);
    setTasks((prev) => {
      const next = prev.filter((t) => t._id !== taskId);
      if (selected?._id === taskId) setSelected(next[0] || null);
      return next;
    });
  };

  const runAiPlanner = async (e) => {
    e.preventDefault();
    if (!aiDesc.trim()) return;
    setAiBusy(true);
    try {
      const { data } = await api.post('/ai/plan-tasks', { teamId: id, projectDescription: aiDesc });
      const added = data.tasks || [];
      setTasks((prev) => [...added, ...prev]);
      if (added[0]) setSelected(added[0]);
      setAiDesc('');
      setShowAi(false);
    } finally {
      setAiBusy(false);
    }
  };

  const isLeader = team && (String(team.leader?._id) === String(user?._id) || user?.role === 'organizer');
  const doneCount = tasks.filter((t) => t.status === 'done').length;
  const pct = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0;

  const visibleTasks = tasks.filter((t) => {
    if (filter === 'high') return t.priority === 'high';
    if (filter === 'mine') return String(t.assignedTo?._id) === String(user?._id);
    return true;
  });

  return (
    <div className="container animate-up">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 16, marginBottom: 20 }}>
        <div>
          <Link to={`/teams/${id}`} className="cap">{team?.name || 'Team'}</Link>
          <h1 style={{ fontSize: 52, marginTop: 4 }}>Team tasks</h1>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" onClick={() => setShowNew((s) => !s)} className="btn">+ New task</button>
          <button type="button" onClick={() => setShowAi((s) => !s)} className="btn red">AI plan tasks →</button>
        </div>
      </div>

      {showNew && (
        <form onSubmit={addTask} className="card" style={{ display: 'flex', gap: 10, marginBottom: 18 }}>
          <input className="in" placeholder="New task title..." value={newTitle} onChange={(e) => setNewTitle(e.target.value)} />
          <select className="in" style={{ width: 140 }} value={newPriority} onChange={(e) => setNewPriority(e.target.value)}>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
          <button type="submit" className="btn red">Add</button>
        </form>
      )}

      {showAi && (
        <form onSubmit={runAiPlanner} className="card-dark" style={{ marginBottom: 18 }}>
          <div className="cap" style={{ color: 'var(--accent-bright)', marginBottom: 8 }}>Gemini AI Task Planner</div>
          <textarea className="in" placeholder="Describe your hackathon project..." value={aiDesc} onChange={(e) => setAiDesc(e.target.value)} style={{ marginBottom: 12 }} />
          <button type="submit" disabled={aiBusy} className="btn red">{aiBusy ? 'Generating...' : 'Generate & Save to Board →'}</button>
        </form>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 336px', gap: 32, alignItems: 'start' }}>
        <div>
          <div style={{ marginBottom: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
              <span className="cap">Progress</span>
              <span><b>{doneCount}</b> of {tasks.length} done</span>
            </div>
            <div style={{ height: 12, border: '2px solid var(--border)' }}>
              <div className="bar" style={{ width: `${pct}%`, height: '100%', background: '#E0322D' }} />
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
              {['all', 'mine', 'high'].map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className="tag"
                  style={{
                    padding: '6px 14px',
                    cursor: 'pointer',
                    background: filter === f ? 'var(--ink)' : 'transparent',
                    color: filter === f ? 'var(--btn-text)' : 'var(--ink)',
                  }}
                >
                  {f === 'all' ? 'All' : f === 'mine' ? 'Mine' : 'High priority'}
                </button>
              ))}
            </div>
          </div>

          <div className="grid-3">
            {COLUMNS.map((col) => {
              const colTasks = visibleTasks.filter((t) => t.status === col.key);
              return (
                <div key={col.key}>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', borderBottom: '2px solid var(--border)', paddingBottom: 8, marginBottom: 12 }}>
                    <ColMarker shape={col.shape} />
                    <span className="cap">{col.label} · {colTasks.length}</span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {colTasks.map((t) => {
                      const isSel = selected?._id === t._id;
                      return (
                        <div
                          key={t._id}
                          onClick={() => setSelected(t)}
                          className="card"
                          style={{
                            cursor: 'pointer',
                            fontSize: 14,
                            padding: 14,
                            background: isSel ? 'var(--ink)' : 'var(--surface)',
                            color: isSel ? 'var(--btn-text)' : col.key === 'done' ? 'var(--ink-soft)' : 'var(--ink)',
                          }}
                        >
                          <div>{t.title}</div>
                          <div style={{ marginTop: 8 }}>
                            <span
                              className="tag"
                              style={
                                isSel
                                  ? { borderColor: 'var(--btn-text)', color: 'var(--btn-text)' }
                                  : t.priority === 'high'
                                  ? { borderColor: 'var(--accent)', color: 'var(--accent)' }
                                  : {}
                              }
                            >
                              {t.priority}
                            </span>
                            {t.assignedTo?.name && <span style={{ fontSize: 12 }}>{t.assignedTo.name.split(' ')[0]}</span>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Task Detail Panel matching Page 16 */}
        <div className="card" style={{ padding: 22, minHeight: 420 }}>
          {selected ? (
            <>
              <div className="cap">Task detail</div>
              <div style={{ fontSize: 26, fontWeight: 600, margin: '8px 0 10px', lineHeight: 1.15 }}>{selected.title}</div>
              <div style={{ fontSize: 14, lineHeight: 1.5, color: 'var(--ink-soft)' }}>
                {selected.description || 'No description provided.'}
              </div>

              <div style={{ display: 'flex', gap: 18, margin: '16px 0', fontSize: 13 }}>
                <div><span className="cap">Assignee</span><br />{selected.assignedTo?.name || 'Unassigned'}</div>
                <div><span className="cap">Priority</span><br />{selected.priority}</div>
              </div>

              <div className="cap" style={{ marginBottom: 8 }}>Status</div>
              <div style={{ display: 'flex', gap: 6, marginBottom: 16, flexWrap: 'wrap' }}>
                {COLUMNS.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => moveTask(selected._id, c.key)}
                    className="tag"
                    style={{
                      padding: '6px 10px',
                      cursor: 'pointer',
                      background: selected.status === c.key ? 'var(--ink)' : 'transparent',
                      color: selected.status === c.key ? 'var(--btn-text)' : 'var(--ink)',
                    }}
                  >
                    {c.label}
                  </button>
                ))}
              </div>

              {(selected.subtasks || []).length > 0 && (
                <>
                  <div className="cap" style={{ marginBottom: 8 }}>Checklist</div>
                  <div style={{ fontSize: 14, lineHeight: 1.9, marginBottom: 14 }}>
                    {selected.subtasks.map((s, i) => (
                      <div key={i} onClick={() => toggleSubtask(selected, i)} style={{ cursor: 'pointer' }}>
                        {s.done ? <s>{s.title}</s> : s.title}
                      </div>
                    ))}
                  </div>
                </>
              )}

              {isLeader && (
                <button type="button" onClick={() => deleteTask(selected._id)} className="btn o btn-sm" style={{ marginTop: 12 }}>
                  Delete task
                </button>
              )}
            </>
          ) : (
            <p className="cap">Select a task to view details</p>
          )}
        </div>
      </div>
    </div>
  );
}

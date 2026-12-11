import { useEffect, useState, useRef } from 'react';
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
  const [search, setSearch] = useState('');
  const [newTask, setNewTask] = useState({ title: '', description: '', priority: 'medium', assignedTo: '', dueDate: '' });
  const [showNew, setShowNew] = useState(false);
  const [aiDesc, setAiDesc] = useState('');
  const [showAi, setShowAi] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [newSubtask, setNewSubtask] = useState('');
  const [commentText, setCommentText] = useState('');
  const [error, setError] = useState('');
  const newTaskFormRef = useRef(null);
  const titleInputRef = useRef(null);

  useEffect(() => {
    Promise.all([api.get(`/teams/${id}`), api.get(`/tasks?team=${id}`)])
      .then(([tRes, tasksRes]) => {
        setTeam(tRes.data.team);
        const list = tasksRes.data.tasks || [];
        setTasks(list);
        if (list[0]) setSelected(list[0]);
      })
      .catch((err) => setError(err.response?.data?.message || 'Failed to load task board.'));
  }, [id]);

  const syncTask = (updated) => {
    setTasks((prev) => prev.map((t) => (t._id === updated._id ? updated : t)));
    if (selected?._id === updated._id) setSelected(updated);
  };

  const addTask = async (e) => {
    e.preventDefault();
    if (!newTask.title.trim()) return;
    setError('');
    try {
      const payload = {
        title: newTask.title,
        description: newTask.description,
        priority: newTask.priority,
        team: id,
        ...(newTask.assignedTo ? { assignedTo: newTask.assignedTo } : {}),
        ...(newTask.dueDate ? { dueDate: new Date(newTask.dueDate).toISOString() } : {}),
      };
      const { data } = await api.post('/tasks', payload);
      setTasks((prev) => [data.task, ...prev]);
      setSelected(data.task);
      setNewTask({ title: '', description: '', priority: 'medium', assignedTo: '', dueDate: '' });
      setShowNew(false);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not create task.');
      setTimeout(() => {
        const firstInvalid = newTaskFormRef.current?.querySelector('[aria-invalid="true"]');
        firstInvalid?.focus();
      }, 0);
    }
  };

  const updateTaskFields = async (taskId, patch) => {
    setError('');
    try {
      const { data } = await api.put(`/tasks/${taskId}`, patch);
      syncTask(data.task);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update task.');
    }
  };

  const toggleSubtask = async (task, idx) => {
    const nextSubs = (task.subtasks || []).map((s, i) => (i === idx ? { title: s.title, done: !s.done } : { title: s.title, done: s.done }));
    await updateTaskFields(task._id, { subtasks: nextSubs });
  };

  const addSubtask = async (e) => {
    e.preventDefault();
    if (!selected || !newSubtask.trim()) return;
    const nextSubs = [
      ...(selected.subtasks || []).map((s) => ({ title: s.title, done: Boolean(s.done) })),
      { title: newSubtask.trim(), done: false },
    ];
    await updateTaskFields(selected._id, { subtasks: nextSubs });
    setNewSubtask('');
  };

  const addComment = async (e) => {
    e.preventDefault();
    if (!selected || !commentText.trim()) return;
    setError('');
    try {
      const { data } = await api.post(`/tasks/${selected._id}/comments`, { text: commentText });
      syncTask(data.task);
      setCommentText('');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not add comment.');
    }
  };

  const deleteTask = async (taskId) => {
    setError('');
    try {
      await api.delete(`/tasks/${taskId}`);
      setTasks((prev) => {
        const next = prev.filter((t) => t._id !== taskId);
        if (selected?._id === taskId) setSelected(next[0] || null);
        return next;
      });
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete task.');
    }
  };

  const runAiPlanner = async (e) => {
    e.preventDefault();
    if (!aiDesc.trim()) return;
    setAiBusy(true);
    setError('');
    try {
      const { data } = await api.post('/ai/plan-tasks', { teamId: id, projectDescription: aiDesc });
      const added = data.tasks || [];
      setTasks((prev) => [...added, ...prev]);
      if (added[0]) setSelected(added[0]);
      setAiDesc('');
      setShowAi(false);
    } catch (err) {
      setError(err.response?.data?.message || 'AI task planning failed.');
    } finally {
      setAiBusy(false);
    }
  };

  const isLeader = team && (String(team.leader?._id) === String(user?._id) || user?.role === 'organizer');
  const doneCount = tasks.filter((t) => t.status === 'done').length;
  const pct = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0;

  const visibleTasks = tasks.filter((t) => {
    if (filter === 'high' && t.priority !== 'high') return false;
    if (filter === 'mine' && String(t.assignedTo?._id) !== String(user?._id)) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        t.title.toLowerCase().includes(q) ||
        (t.description || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="container animate-up">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 16, marginBottom: 20 }}>
        <div>
          <Link to={`/teams/${id}`} className="cap">{team?.name || 'Team'}</Link>
          <h1 style={{ fontSize: 'clamp(34px, 5vw, 52px)', marginTop: 4 }}>Team tasks</h1>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" onClick={() => setShowNew((s) => !s)} className="btn">+ New task</button>
          <button type="button" onClick={() => setShowAi((s) => !s)} className="btn red">AI plan tasks →</button>
        </div>
      </div>

      {error && <div id="taskboard-error" className="card" style={{ borderColor: 'var(--accent-fill)', color: 'var(--accent-fill)', marginBottom: 16 }} role="alert">{error}</div>}

      {showNew && (
        <form ref={newTaskFormRef} onSubmit={addTask} className="card" style={{ marginBottom: 18 }} noValidate>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
            <input ref={titleInputRef} className="in" id="new-task-title" style={{ flex: '2 1 200px', minWidth: 0 }} required placeholder="New task title..." value={newTask.title} onChange={(e) => setNewTask({ ...newTask, title: e.target.value })} aria-invalid={!!error} aria-describedby={error ? 'taskboard-error' : undefined} />
            <select id="new-task-priority" aria-label="Priority" className="in" style={{ flex: '1 1 120px', minWidth: 0 }} value={newTask.priority} onChange={(e) => setNewTask({ ...newTask, priority: e.target.value })} aria-invalid={!!error} aria-describedby={error ? 'taskboard-error' : undefined}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
            <select id="new-task-assignee" aria-label="Assignee" className="in" style={{ flex: '1 1 150px', minWidth: 0 }} value={newTask.assignedTo} onChange={(e) => setNewTask({ ...newTask, assignedTo: e.target.value })} aria-invalid={!!error} aria-describedby={error ? 'taskboard-error' : undefined}>
              <option value="">Unassigned</option>
              {(team?.members || []).map((m) => (
                <option key={m._id} value={m._id}>{m.name}</option>
              ))}
            </select>
            <input type="date" id="new-task-due" aria-label="Due date" className="in" style={{ flex: '1 1 140px', minWidth: 0 }} value={newTask.dueDate} onChange={(e) => setNewTask({ ...newTask, dueDate: e.target.value })} aria-invalid={!!error} aria-describedby={error ? 'taskboard-error' : undefined} />
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <input id="new-task-desc" className="in" style={{ flex: '1 1 200px', minWidth: 0 }} placeholder="Task description (optional)" value={newTask.description} onChange={(e) => setNewTask({ ...newTask, description: e.target.value })} aria-invalid={!!error} aria-describedby={error ? 'taskboard-error' : undefined} />
            <button type="submit" className="btn red">Add Task</button>
          </div>
        </form>
      )}

      {showAi && (
        <form onSubmit={runAiPlanner} className="card-dark" style={{ marginBottom: 18 }}>
          <div className="cap" style={{ color: 'var(--accent-bright)', marginBottom: 8 }}>Gemini AI Task Planner</div>
          <textarea className="in" placeholder="Describe your hackathon project..." value={aiDesc} onChange={(e) => setAiDesc(e.target.value)} style={{ marginBottom: 12 }} />
          <button type="submit" disabled={aiBusy} className="btn red">{aiBusy ? 'Generating...' : 'Generate & Save to Board →'}</button>
        </form>
      )}

      <div className="grid-board">
        <div style={{ minWidth: 0 }}>
          <div style={{ marginBottom: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
              <span className="cap">Progress</span>
              <span><b>{doneCount}</b> of {tasks.length} done</span>
            </div>
            <div style={{ height: 12, border: '2px solid var(--border)' }}>
              <div className="bar" style={{ width: `${pct}%`, height: '100%', background: '#E0322D' }} />
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap', alignItems: 'center' }}>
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
              <input
                className="in"
                aria-label="Search tasks"
                style={{ width: 'min(220px, 100%)', flex: '1 1 160px', minHeight: 36, margin: 0 }}
                placeholder="Search tasks..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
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
                          <div style={{ marginTop: 8, display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                            <span
                              className="tag"
                              style={
                                isSel
                                  ? { borderColor: 'var(--btn-text)', color: 'var(--btn-text)' }
                                  : t.priority === 'high'
                                  ? { borderColor: 'var(--accent-text)', color: 'var(--accent-text)' }
                                  : {}
                              }
                            >
                              {t.priority === 'high' ? '▲ ' : t.priority === 'low' ? '▼ ' : '● '}{t.priority}
                            </span>
                            {t.assignedTo?.name && <span style={{ fontSize: 12 }}>{t.assignedTo.name.split(' ')[0]}</span>}
                            {t.dueDate && <span style={{ fontSize: 11, opacity: 0.75 }}>{new Date(t.dueDate).toLocaleDateString()}</span>}
                          </div>
                          {/* Keyboard-accessible move control */}
                          <div style={{ marginTop: 8 }}>
                            <label htmlFor={`move-${t._id}`} className="cap" style={{ fontSize: 11 }}>Move to</label>
                            <select
                              id={`move-${t._id}`}
                              className="in"
                              style={{ minHeight: 36, fontSize: 13, width: '100%', maxWidth: '180px' }}
                              value={t.status}
                              onChange={(e) => {
                                e.stopPropagation();
                                updateTaskFields(t._id, { status: e.target.value });
                              }}
                              aria-label={`Move task "${t.title}" to column`}
                            >
                              {COLUMNS.map((c) => (
                                <option key={c.key} value={c.key}>{c.label}</option>
                              ))}
                            </select>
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

        {/* Task Detail Panel */}
        <div className="card" style={{ padding: 22, minHeight: 420 }}>
          {selected ? (
            <>
              <div className="cap">Task detail</div>
              <div style={{ fontSize: 24, fontWeight: 600, margin: '8px 0 10px', lineHeight: 1.15 }}>{selected.title}</div>
              <div style={{ fontSize: 14, lineHeight: 1.5, color: 'var(--ink-soft)', marginBottom: 14 }}>
                {selected.description || 'No description provided.'}
              </div>

              <div className="grid-2" style={{ gap: 10, marginBottom: 14 }}>
                <div>
                  <label className="cap">Assignee</label>
                  <select
                    className="in"
                    style={{ minHeight: 38, marginTop: 4 }}
                    value={selected.assignedTo?._id || ''}
                    onChange={(e) => updateTaskFields(selected._id, { assignedTo: e.target.value || null })}
                  >
                    <option value="">Unassigned</option>
                    {(team?.members || []).map((m) => (
                      <option key={m._id} value={m._id}>{m.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="cap">Priority</label>
                  <select
                    className="in"
                    style={{ minHeight: 38, marginTop: 4 }}
                    value={selected.priority}
                    onChange={(e) => updateTaskFields(selected._id, { priority: e.target.value })}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>
              </div>

              <div className="cap" style={{ marginBottom: 8 }}>Status</div>
              <div style={{ display: 'flex', gap: 6, marginBottom: 16, flexWrap: 'wrap' }}>
                {COLUMNS.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => updateTaskFields(selected._id, { status: c.key })}
                    className="tag"
                    style={{
                      padding: '6px 10px',
                      cursor: 'pointer',
                      background: selected.status === c.key ? 'var(--ink)' : 'transparent',
                      color: selected.status === c.key ? 'var(--btn-text)' : 'var(--ink)',
                    }}
                  >
                    {c.shape === 'square' ? '■ ' : c.shape === 'circle' ? '● ' : '▲ '}{c.label}
                  </button>
                ))}
              </div>

              <div className="cap" style={{ marginBottom: 8 }}>Checklist ({selected.subtasks?.length || 0})</div>
              <div style={{ fontSize: 14, lineHeight: 1.9, marginBottom: 10 }}>
                {(selected.subtasks || []).map((s, i) => (
                  <div key={i} onClick={() => toggleSubtask(selected, i)} style={{ cursor: 'pointer' }}>
                    {s.done ? <s>✓ {s.title}</s> : `□ ${s.title}`}
                  </div>
                ))}
              </div>
              <form onSubmit={addSubtask} style={{ display: 'flex', gap: 6, marginBottom: 16 }}>
                <input className="in" style={{ minHeight: 36 }} placeholder="Add subtask..." value={newSubtask} onChange={(e) => setNewSubtask(e.target.value)} />
                <button type="submit" className="btn btn-outline btn-sm">Add</button>
              </form>

              <div style={{ borderTop: '1px solid var(--divider)', paddingTop: 12, marginBottom: 14 }}>
                <div className="cap" style={{ marginBottom: 8 }}>Comments ({selected.comments?.length || 0})</div>
                <div style={{ maxHeight: 140, overflowY: 'auto', marginBottom: 8, fontSize: 13 }}>
                  {(selected.comments || []).map((c, i) => (
                    <div key={c._id || i} style={{ marginBottom: 6 }}>
                      <b>{c.user?.name || 'Member'}:</b> {c.text}
                    </div>
                  ))}
                </div>
                <form onSubmit={addComment} style={{ display: 'flex', gap: 6 }}>
                  <input className="in" style={{ minHeight: 36 }} placeholder="Write a comment..." value={commentText} onChange={(e) => setCommentText(e.target.value)} />
                  <button type="submit" className="btn btn-sm">Post</button>
                </form>
              </div>

              {isLeader && (
                <button type="button" onClick={() => deleteTask(selected._id)} className="btn o btn-sm">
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

import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { io } from 'socket.io-client';
import api, { getSocketOrigin } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function NotificationBell() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [error, setError] = useState('');
  const wrapRef = useRef(null);

  const loadNotifications = useCallback(
    async (targetPage = 1, append = false) => {
      if (!user) return;
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError('');
      try {
        const { data } = await api.get(`/notifications?page=${targetPage}&limit=15`);
        const list = Array.isArray(data.notifications) ? data.notifications : [];
        setNotifications((prev) => {
          if (!append) return list;
          const seen = new Set(prev.map((n) => n._id));
          return [...prev, ...list.filter((n) => !seen.has(n._id))];
        });
        setUnreadCount(typeof data.unreadCount === 'number' ? data.unreadCount : 0);
        setPage(data.pagination?.page || targetPage);
        setHasMore(Boolean(data.pagination?.hasMore));
      } catch (err) {
        setError(err.response?.data?.message || 'Could not load notifications.');
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [user]
  );

  const userId = user?._id || '';
  const loadRef = useRef(loadNotifications);
  useEffect(() => {
    loadRef.current = loadNotifications;
  }, [loadNotifications]);

  useEffect(() => {
    if (!userId) {
      setNotifications([]);
      setUnreadCount(0);
      setOpen(false);
      return undefined;
    }

    loadRef.current(1, false);


    let unmounted = false;
    let hasConnectedOnce = false;
    const socket = io(getSocketOrigin(), { withCredentials: true });

    socket.on('connect', () => {
      if (unmounted) {
        socket.disconnect();
        return;
      }
      if (hasConnectedOnce) {
        loadRef.current(1, false);
      }
      hasConnectedOnce = true;
    });

    socket.on('notification:new', (payload) => {
      if (unmounted) return;
      const incoming = payload?.notification;
      if (!incoming?._id) return;
      setNotifications((prev) => (prev.some((n) => n._id === incoming._id) ? prev : [incoming, ...prev]));
      if (typeof payload.unreadCount === 'number') {
        setUnreadCount(payload.unreadCount);
      } else {
        setUnreadCount((c) => c + 1);
      }
    });

    return () => {
      unmounted = true;
      if (socket.connected) {
        socket.disconnect();
      } else {
        socket.once('connect', () => socket.disconnect());
        socket.once('connect_error', () => socket.disconnect());
      }
    };
  }, [userId]);

  useEffect(() => {
    if (!open) return undefined;
    const handleClickOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  if (!user) return null;

  const markRead = async (notification) => {
    if (notification.read) return;
    setError('');
    try {
      const { data } = await api.put(`/notifications/${notification._id}/read`);
      setNotifications((prev) => prev.map((n) => (n._id === notification._id ? data.notification : n)));
      if (typeof data.unreadCount === 'number') setUnreadCount(data.unreadCount);
      else setUnreadCount((c) => Math.max(0, c - 1));
    } catch (err) {
      setError(err.response?.data?.message || 'Could not mark notification as read.');
    }
  };

  const markAllRead = async () => {
    setBusyAction(true);
    setError('');
    try {
      const { data } = await api.put('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnreadCount(typeof data.unreadCount === 'number' ? data.unreadCount : 0);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not mark all notifications as read.');
    } finally {
      setBusyAction(false);
    }
  };

  const removeNotification = async (id) => {
    setError('');
    try {
      const { data } = await api.delete(`/notifications/${id}`);
      setNotifications((prev) => prev.filter((n) => n._id !== id));
      if (typeof data.unreadCount === 'number') setUnreadCount(data.unreadCount);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete notification.');
    }
  };

  const handleOpenItem = async (item) => {
    if (!item.read) await markRead(item);
    setOpen(false);
    if (item.link) navigate(item.link);
  };

  return (
    <div ref={wrapRef} style={{ position: 'relative' }}>
      {/* Dedicated live region for new notification announcements */}
      <div
        id="notification-live-region"
        role="status"
        aria-live="polite"
        aria-atomic="true"
        style={{ position: 'absolute', left: '-9999px', width: '1px', height: '1px', overflow: 'hidden' }}
      >
        {unreadCount > 0 && `New notifications: ${unreadCount}`}
      </div>

      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) loadNotifications(1, false);
        }}
        aria-label={`Notifications (${unreadCount} unread)`}
        aria-expanded={open}
        aria-haspopup="true"
        aria-controls="notification-panel"
        className="btn btn-outline btn-sm"
        style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', gap: 6 }}
      >
        <Bell size={15} aria-hidden="true" />
        {unreadCount > 0 && (
          <span
            style={{
              background: 'var(--accent-fill)',
              color: '#fff',
              fontSize: 11,
              fontWeight: 700,
              padding: '1px 6px',
              lineHeight: 1.3,
            }}
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          id="notification-panel"
          role="dialog"
          aria-label="Notifications panel"
          className="card notif-panel"
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '12px 14px',
              borderBottom: '2px solid var(--border)',
              gap: 8,
              flexWrap: 'wrap',
            }}
          >
            <span className="cap">Notifications ({unreadCount} unread)</span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                disabled={busyAction || unreadCount === 0}
                onClick={markAllRead}
                className="btn btn-outline btn-sm"
                style={{ minHeight: 30, padding: '4px 8px', fontSize: 11 }}
              >
                Mark all read
              </button>
            </div>
          </div>

          {error && (
            <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--divider)', color: 'var(--accent)', fontSize: 13 }}>
              {error}{' '}
              <button
                type="button"
                onClick={() => loadNotifications(1, false)}
                style={{ background: 'none', border: 0, color: 'var(--ink)', textDecoration: 'underline', cursor: 'pointer', padding: 0 }}
              >
                Retry
              </button>
            </div>
          )}

          {loading ? (
            <div style={{ padding: 18 }}>
              <p className="cap" style={{ margin: 0 }}>Loading notifications...</p>
            </div>
          ) : notifications.length === 0 ? (
            <div style={{ padding: 20, fontSize: 14, color: 'var(--ink-muted)' }}>
              No notifications yet.
            </div>
          ) : (
            <div>
              {notifications.map((n) => (
                <div
                  key={n._id}
                  style={{
                    padding: '12px 14px',
                    borderBottom: '1px solid var(--divider)',
                    borderLeft: n.read ? '4px solid transparent' : '4px solid var(--accent-bright)',
                    background: n.read ? 'transparent' : 'var(--bg)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 10,
                    alignItems: 'flex-start',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => handleOpenItem(n)}
                    style={{
                      flex: 1,
                      background: 'none',
                      border: 0,
                      padding: 0,
                      textAlign: 'left',
                      color: 'inherit',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                      {!n.read && (
                        <span
                          aria-label="Unread"
                          style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--accent-bright)', flex: 'none' }}
                        />
                      )}
                      <strong style={{ fontSize: 13 }}>{n.title}</strong>
                    </div>
                    <div style={{ fontSize: 13, color: 'var(--ink-soft)', lineHeight: 1.4 }}>{n.message}</div>
                    <div className="cap" style={{ fontSize: 10, marginTop: 4 }}>
                      {new Date(n.createdAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </button>

                  <div style={{ display: 'flex', gap: 4, flex: 'none' }}>
                    {!n.read && (
                      <button
                        type="button"
                        onClick={() => markRead(n)}
                        title="Mark as read"
                        aria-label="Mark notification as read"
                        className="btn btn-outline btn-sm"
                        style={{ minHeight: 28, padding: '2px 7px', fontSize: 11 }}
                      >
                        ✓
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removeNotification(n._id)}
                      title="Delete notification"
                      aria-label="Delete notification"
                      className="btn btn-outline btn-sm"
                      style={{ minHeight: 28, padding: '2px 7px', fontSize: 11 }}
                    >
                      ×
                    </button>
                  </div>
                </div>
              ))}

              {hasMore && (
                <div style={{ padding: 10, textAlign: 'center' }}>
                  <button
                    type="button"
                    disabled={loadingMore}
                    onClick={() => loadNotifications(page + 1, true)}
                    className="btn btn-outline btn-sm"
                    style={{ width: '100%' }}
                  >
                    {loadingMore ? 'Loading...' : 'Load more'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

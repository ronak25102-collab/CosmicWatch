import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAlertStore } from '../hooks/useAlerts';
import { useAuthStore } from '../hooks/useAuth';
import '../styles/Notifications.css';

export default function NotificationBell() {
  const navigate = useNavigate();
  const { user, getAuthToken } = useAuthStore();
  const {
    alerts,
    unreadCount,
    loading,
    fetchAlerts,
    fetchUnreadCount,
    markAsRead,
    markAllRead,
    deleteAlert,
    connectSocket,
    disconnectSocket,
  } = useAlertStore();

  const [open, setOpen] = useState(false);
  const panelRef = useRef(null);
  const bellRef = useRef(null);

  // Connect socket + fetch alerts on mount
  useEffect(() => {
    if (user?.clerkId) {
      connectSocket(user.clerkId);
      fetchAlerts(getAuthToken);
      fetchUnreadCount(getAuthToken);

      // Poll unread count every 60s
      const interval = setInterval(() => {
        fetchUnreadCount(getAuthToken);
      }, 60000);

      return () => {
        clearInterval(interval);
        disconnectSocket();
      };
    }
  }, [user?.clerkId]);

  // Close panel on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (
        panelRef.current &&
        !panelRef.current.contains(e.target) &&
        bellRef.current &&
        !bellRef.current.contains(e.target)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleBellClick = () => {
    if (!open) {
      fetchAlerts(getAuthToken);
      fetchUnreadCount(getAuthToken);
    }
    setOpen(!open);
  };

  const handleMarkRead = (alertId) => {
    markAsRead(alertId, getAuthToken);
  };

  const handleMarkAllRead = () => {
    markAllRead(getAuthToken);
  };

  const handleDelete = (e, alertId) => {
    e.stopPropagation();
    deleteAlert(alertId, getAuthToken);
  };

  const handleAlertClick = (alert) => {
    if (!alert.isRead) {
      markAsRead(alert._id, getAuthToken);
    }
    if (alert.neoId) {
      navigate(`/neo/${alert.neoId}`);
      setOpen(false);
    }
  };

  const severityIcon = (severity) => {
    switch (severity) {
      case 'CRITICAL': return '🔴';
      case 'HIGH': return '🟠';
      case 'MEDIUM': return '🟡';
      default: return '🟢';
    }
  };

  const timeAgo = (dateStr) => {
    const now = new Date();
    const d = new Date(dateStr);
    const diff = Math.floor((now - d) / 1000);
    if (diff < 60) return 'just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  return (
    <div className="notif-wrapper">
      <button
        ref={bellRef}
        className={`notif-bell ${unreadCount > 0 ? 'has-unread' : ''}`}
        onClick={handleBellClick}
        title="Notifications"
      >
        <svg
          viewBox="0 0 24 24"
          width="22"
          height="22"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {unreadCount > 0 && (
          <span className="notif-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>
        )}
      </button>

      {open && (
        <div ref={panelRef} className="notif-panel">
          <div className="notif-panel-header">
            <h3>Notifications</h3>
            <div className="notif-header-actions">
              {unreadCount > 0 && (
                <button className="notif-mark-all" onClick={handleMarkAllRead}>
                  Mark all read
                </button>
              )}
            </div>
          </div>

          <div className="notif-panel-body">
            {loading && alerts.length === 0 && (
              <div className="notif-empty">Loading...</div>
            )}

            {!loading && alerts.length === 0 && (
              <div className="notif-empty">
                <div className="notif-empty-icon">🛸</div>
                <p>No notifications yet</p>
                <span>We'll alert you when asteroids match your settings</span>
              </div>
            )}

            {alerts.map((alert) => (
              <div
                key={alert._id}
                className={`notif-item ${!alert.isRead ? 'unread' : ''} severity-${(alert.severity || 'medium').toLowerCase()}`}
                onClick={() => handleAlertClick(alert)}
              >
                <div className="notif-item-left">
                  <span className="notif-severity-dot">{severityIcon(alert.severity)}</span>
                </div>
                <div className="notif-item-content">
                  <div className="notif-item-title">
                    <span className="notif-neo-name">{alert.neoName || 'Unknown NEO'}</span>
                    <span className={`notif-severity-tag ${(alert.severity || 'medium').toLowerCase()}`}>
                      {alert.severity}
                    </span>
                  </div>
                  <p className="notif-item-msg">{alert.message}</p>
                  <div className="notif-item-meta">
                    <span className="notif-time">{timeAgo(alert.createdAt)}</span>
                    {alert.eventDate && (
                      <span className="notif-event-date">
                        Event: {new Date(alert.eventDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </span>
                    )}
                  </div>
                </div>
                <div className="notif-item-actions">
                  {!alert.isRead && (
                    <button
                      className="notif-read-btn"
                      onClick={(e) => { e.stopPropagation(); handleMarkRead(alert._id); }}
                      title="Mark as read"
                    >
                      ✓
                    </button>
                  )}
                  <button
                    className="notif-delete-btn"
                    onClick={(e) => handleDelete(e, alert._id)}
                    title="Dismiss"
                  >
                    ×
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

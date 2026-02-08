import { useState, useEffect, useRef, useMemo } from 'react';
import { useParams, useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuthStore } from '../hooks/useAuth';
import { useNEOStore } from '../hooks/useNEO';
import UserDropdown from '../components/UserDropdown';
import '../styles/NEODetails.css';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const formatThreadTimestamp = (dateString) => {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
  }).format(new Date(dateString));
};

export default function NEODetails() {
  const { neoId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { token, user, getAuthToken } = useAuthStore();
  const { watchNeo, unwatchNeo } = useNEOStore();
  
  const [neo, setNeo] = useState(location.state?.neo || null);
  const [isWatching, setIsWatching] = useState(false);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState(null);
  const [threads, setThreads] = useState([]);
  const [threadTitle, setThreadTitle] = useState('');
  const [threadBody, setThreadBody] = useState('');
  const [replyDrafts, setReplyDrafts] = useState({});
  const messagesEndRef = useRef(null);
  const starsRef = useRef(null);

  // Generate stars and shooting stars
  useEffect(() => {
    const container = starsRef.current;
    if (!container) return;
    container.innerHTML = '';

    for (let i = 0; i < 200; i++) {
      const star = document.createElement('div');
      star.className = 'star';
      star.style.left = Math.random() * 100 + '%';
      star.style.top = Math.random() * 100 + '%';
      const size = Math.random() * 2 + 1 + 'px';
      star.style.width = size;
      star.style.height = size;
      star.style.setProperty('--duration', (Math.random() * 3 + 1) + 's');
      container.appendChild(star);
    }

    const createShootingStar = () => {
      const star = document.createElement('div');
      star.className = 'shooting-star';
      star.style.left = Math.random() * 100 + '%';
      star.style.top = Math.random() * 50 + '%';
      star.style.transform = `rotate(${Math.random() * 45}deg)`;
      container.appendChild(star);
      star.style.animation = 'shoot 3s ease-in-out';
      setTimeout(() => star.remove(), 3000);
    };

    const interval = setInterval(createShootingStar, 5000);
    return () => {
      clearInterval(interval);
      if (container) container.innerHTML = '';
    };
  }, []);

  // Fetch NEO from API if navigated directly (no state passed)
  useEffect(() => {
    if (!neo && neoId) {
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      fetch(`${API_URL}/neo/${neoId}`)
        .then((res) => res.ok ? res.json() : null)
        .then((data) => { if (data) setNeo(data); })
        .catch(() => {});
    }
  }, [neo, neoId]);

  // Build simple chart data for history/velocity/miss distance (fallback to limited points)
  const approaches = (neo?.closeApproachDates || []).slice(0, 8);
  const missSeries = approaches.map((a) => Number(a?.missDistance?.km) || 0);
  const velocitySeries = approaches.map((a) => Number(a?.relativeVelocity?.kmPerHour) || 0);

  const buildSparkline = (series, width = 280, height = 80) => {
    if (!series.length) return '';
    const max = Math.max(...series);
    const min = Math.min(...series);
    const span = max - min || 1;
    return series
      .map((v, i) => {
        const x = (i / Math.max(series.length - 1, 1)) * width;
        const y = height - ((v - min) / span) * height;
        return `${x},${y}`;
      })
      .join(' ');
  };

  const formatAxisValue = (val) => {
    if (val >= 1e9) return `${(val / 1e9).toFixed(1)}B`;
    if (val >= 1e6) return `${(val / 1e6).toFixed(1)}M`;
    if (val >= 1e3) return `${(val / 1e3).toFixed(1)}K`;
    return val.toFixed(0);
  };

  const formatShortDate = (dateStr) => {
    const d = new Date(dateStr);
    if (isNaN(d)) return '';
    const m = d.getMonth() + 1;
    const yr = d.getFullYear();
    return `${m}/${yr}`;
  };

  const ChartPanel = ({ title, series, dates, color }) => {
    if (!series.length) return null;
    const padL = 60;
    const padR = 20;
    const padT = 16;
    const padB = 48;
    const W = 560;
    const H = 180;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const max = Math.max(...series);
    const min = Math.min(...series);
    const span = max - min || 1;

    const points = series.map((v, i) => {
      const x = padL + (i / Math.max(series.length - 1, 1)) * plotW;
      const y = padT + plotH - ((v - min) / span) * plotH;
      return { x, y, val: v };
    });

    const polyline = points.map((p) => `${p.x},${p.y}`).join(' ');
    const areaPath = `M${points[0].x},${padT + plotH} ${points.map((p) => `L${p.x},${p.y}`).join(' ')} L${points[points.length - 1].x},${padT + plotH} Z`;

    // Y-axis ticks (5 ticks)
    const yTicks = Array.from({ length: 5 }, (_, i) => {
      const val = min + (span * i) / 4;
      const y = padT + plotH - (i / 4) * plotH;
      return { val, y };
    });

    // X-axis labels (show max 6 evenly spaced)
    const maxLabels = Math.min(6, dates.length);
    const step = Math.max(1, Math.floor((dates.length - 1) / (maxLabels - 1)));
    const xLabels = [];
    for (let i = 0; i < dates.length; i += step) {
      const x = padL + (i / Math.max(dates.length - 1, 1)) * plotW;
      xLabels.push({ x, label: formatShortDate(dates[i]?.date) });
    }

    return (
      <div className="chart-panel">
        <h4 className="chart-title">{title}</h4>
        <svg viewBox={`0 0 ${W} ${H}`} className="chart-svg">
          {/* gridlines */}
          {yTicks.map((t, i) => (
            <line key={i} x1={padL} y1={t.y} x2={W - padR} y2={t.y} stroke="rgba(255,255,255,0.06)" strokeDasharray="4 4" />
          ))}
          {/* Y axis labels */}
          {yTicks.map((t, i) => (
            <text key={i} x={padL - 8} y={t.y + 4} textAnchor="end" fill="#64748b" fontSize="10" fontFamily="inherit">
              {formatAxisValue(t.val)}
            </text>
          ))}
          {/* area fill */}
          <path d={areaPath} fill={`${color}15`} />
          {/* line */}
          <polyline fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" points={polyline} />
          {/* data dots */}
          {points.map((p, i) => (
            <g key={i}>
              <circle cx={p.x} cy={p.y} r="4" fill="#060a14" stroke={color} strokeWidth="2" />
              <title>{`${formatShortDate(dates[i]?.date)}: ${p.val.toLocaleString()}`}</title>
            </g>
          ))}
          {/* X axis labels */}
          {xLabels.map((l, i) => (
            <text key={i} x={l.x} y={H - 8} textAnchor="middle" fill="#64748b" fontSize="10" fontFamily="inherit">
              {l.label}
            </text>
          ))}
          {/* axes lines */}
          <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="rgba(255,255,255,0.1)" />
          <line x1={padL} y1={padT + plotH} x2={W - padR} y2={padT + plotH} stroke="rgba(255,255,255,0.1)" />
        </svg>
      </div>
    );
  };

  const handleWatch = async () => {
    if (!neo) return;
    if (!token) {
      navigate('/login');
      return;
    }
    
    try {
      setLoading(true);
      if (isWatching) {
        await unwatchNeo(neo.neoId, getAuthToken);
      } else {
        await watchNeo(neo.neoId, neo.name, getAuthToken);
      }
      setIsWatching(!isWatching);
    } catch (error) {
      console.error('Error toggling watch:', error);
    } finally {
      setLoading(false);
    }
  };

  // Fetch messages for this NEO
  const fetchMessages = async () => {
    try {
      const response = await axios.get(`${API_URL}/chat/${neoId}`);
      setMessages(response.data || []);
      setFetchError(null);
    } catch (error) {
      console.error('Error fetching messages:', error);
      setFetchError('Failed to load community discussion.');
    }
  };

  // Poll for messages every 5 seconds
  useEffect(() => {
    if (!neoId) return;
    fetchMessages();
    const interval = setInterval(fetchMessages, 5000);
    return () => clearInterval(interval);
  }, [neoId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!token) {
      navigate('/login');
      return;
    }
    if (!newMessage.trim()) return;

    try {
      setLoading(true);
      const authToken = await getAuthToken();
      const response = await axios.post(
        `${API_URL}/chat`,
        {
          neoId,
          message: newMessage
        },
        {
          headers: { Authorization: `Bearer ${authToken}` }
        }
      );

      setMessages([...messages, response.data]);
      setNewMessage('');
    } catch (error) {
      console.error('Error sending message:', error);
      alert('Failed to send message');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateThread = (e) => {
    e.preventDefault();
    if (!threadTitle.trim() || !threadBody.trim()) return;
    const newThread = {
      id: `thread-${Date.now()}`,
      title: threadTitle.trim(),
      author: user?.username || 'Explorer',
      createdAt: new Date().toISOString(),
      initialMessage: threadBody.trim(),
      replies: [],
    };
    setThreads((prev) => [newThread, ...prev]);
    setThreadTitle('');
    setThreadBody('');
  };

  const handleReplyChange = (threadId, value) => {
    setReplyDrafts((prev) => ({
      ...prev,
      [threadId]: value,
    }));
  };

  const handleThreadReply = (e, threadId) => {
    e.preventDefault();
    const reply = replyDrafts[threadId];
    if (!reply || !reply.trim()) return;
    setThreads((prev) =>
      prev.map((thread) =>
        thread.id === threadId
          ? {
              ...thread,
              replies: [
                ...thread.replies,
                {
                  id: `${threadId}-reply-${Date.now()}`,
                  author: user?.username || 'You',
                  message: reply.trim(),
                  timestamp: new Date().toISOString(),
                },
              ],
            }
          : thread,
      ),
    );
    setReplyDrafts((prev) => ({
      ...prev,
      [threadId]: '',
    }));
  };

  if (!neo) {
    return <div className="loading">Loading NEO details...</div>;
  }

  return (
    <div className="neo-details-container">
      <div className="neo-stars" ref={starsRef} />

      <div className="neo-details-content">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <button className="back-btn" onClick={() => navigate(-1)} style={{margin: 0}}>
          ← Back
        </button>
        {token && <UserDropdown />}
      </div>

      <div className="details-grid">
        <aside className="details-sidebar">
          <div className="neo-card-large">
            <h2>{neo.name}</h2>
            
            <div className="risk-indicator">
              <div className="risk-circle" style={{
                background: neo.riskLevel === 'CRITICAL' ? '#ff6b6b' :
                           neo.riskLevel === 'HIGH' ? '#ffc107' :
                           neo.riskLevel === 'MEDIUM' ? '#ffb700' : '#00d4ff'
              }}>
                {neo.riskScore}
              </div>
              <span>{neo.riskLevel} RISK</span>
            </div>

            <button
              className={`watch-btn ${isWatching ? 'watching' : ''}`}
              onClick={handleWatch}
              disabled={loading}
            >
              {isWatching ? '🔭 Observing' : '☆ Observe'}
            </button>
          </div>

          <div className="info-section">
            <h3>Physical Properties</h3>
            <div className="info-item">
              <span className="label">Diameter:</span>
              <span className="value">
                {neo.estimatedDiameter?.min && neo.estimatedDiameter?.max
                  ? `${Math.round(neo.estimatedDiameter.min)} - ${Math.round(neo.estimatedDiameter.max)}m`
                  : 'N/A'}
              </span>
            </div>
            <div className="info-item">
              <span className="label">Magnitude:</span>
              <span className="value">{neo.absoluteMagnitude || 'N/A'}</span>
            </div>
            <div className="info-item">
              <span className="label">Potentially Hazardous:</span>
              <span className="value">
                {neo.isPotentiallyHazardous ? '⚠️ Yes' : '✓ No'}
              </span>
            </div>
          </div>

          {neo.closeApproachDates && neo.closeApproachDates.length > 0 && (
            <div className="info-section">
              <h3>Next Close Approaches</h3>
              {neo.closeApproachDates.slice(0, 3).map((approach, idx) => (
                <div key={idx} className="approach-item">
                  <div className="approach-date">
                    {new Date(approach.date).toLocaleDateString()}
                  </div>
                  <div className="approach-info">
                    <span>Distance: {approach.missDistance?.km?.toFixed(0)} km</span>
                    <span>Velocity: {approach.relativeVelocity?.kmPerHour?.toFixed(2)} km/h</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </aside>

        <main className="details-main">
          <section className="analysis-section">
            <h2>Risk Analysis</h2>
            <div className="analysis-content">
              <div className="analysis-item">
                <h4>Risk Score: {neo.riskScore}/100</h4>
                <div className="progress-bar">
                  <div
                    className="progress-fill"
                    style={{
                      width: `${neo.riskScore}%`,
                      background: neo.riskScore >= 75 ? '#ff6b6b' :
                                 neo.riskScore >= 50 ? '#ffc107' :
                                 neo.riskScore >= 25 ? '#ffb700' : '#00d4ff'
                    }}
                  />
                </div>
              </div>

              <div className="risk-factors">
                <h4>Risk Factors</h4>
                <ul>
                  <li>
                    <strong>Hazardous Status:</strong> {neo.isPotentiallyHazardous ? 
                      'This asteroid is classified as potentially hazardous (+40 pts)' : 
                      'This asteroid is not considered hazardous (+0 pts)'}
                  </li>
                  <li>
                    <strong>Size:</strong> {neo.estimatedDiameter?.max ? 
                      `${Math.round(neo.estimatedDiameter.max)}m diameter (up to +20 pts)` :
                      'Size data unavailable'}
                  </li>
                  <li>
                    <strong>Miss Distance:</strong> {(() => {
                      const au = neo.closeApproachDates?.[0]?.missDistance?.astronomical;
                      if (au !== undefined && au !== null) {
                        const km = neo.closeApproachDates[0].missDistance.km;
                        return `${Number(au).toFixed(4)} AU (~${Number(km).toLocaleString(undefined, { maximumFractionDigits: 0 })} km) — up to +25 pts`;
                      }
                      return 'No approach data available';
                    })()}
                  </li>
                  <li>
                    <strong>Velocity:</strong> {(() => {
                      const v = neo.closeApproachDates?.[0]?.relativeVelocity?.kmPerSecond;
                      if (v !== undefined && v !== null) {
                        return `${Number(v).toFixed(2)} km/s — up to +15 pts`;
                      }
                      return 'No velocity data available';
                    })()}
                  </li>
                </ul>
              </div>
            </div>
          </section>

          <section className="analysis-section">
            <h2>Trajectory & History</h2>
            {approaches.length === 0 ? (
              <div className="no-messages">No historical approach data available.</div>
            ) : (
              <div className="charts-grid">
                <ChartPanel
                  title="Miss Distance (km)"
                  series={missSeries}
                  dates={approaches}
                  color="#00c8ff"
                />
                <ChartPanel
                  title="Velocity (km/h)"
                  series={velocitySeries}
                  dates={approaches}
                  color="#ffbe46"
                />
              </div>
            )}
          </section>
        </main>
      </div>

      <section className="chat-section full-width-section">
        <div className="discussion-tabs">
          <div className="tab-container">
            <h2>Community Discussion & Threads</h2>
            {!token && (
              <div className="login-notice">
                Log in to join the discussion.
                <button onClick={() => navigate('/login')}>Login</button>
              </div>
            )}
          </div>
        </div>

        <div className="discussion-layout">
          <div className="chat-container">
            <h3>Live Chat</h3>
            <div className="messages-list">
              {fetchError && <p className="error-message">{fetchError}</p>}
              {messages.length === 0 ? (
                <div className="no-messages">
                  No messages yet. Be the first to discuss this asteroid!
                </div>
              ) : (
                messages.map((msg) => (
                  <div key={msg._id || msg.id} className="message">
                    <strong>{msg.username || 'Anonymous'}</strong>
                    <p>{msg.message}</p>
                    <span className="timestamp">
                      {new Date(msg.timestamp || msg.createdAt).toLocaleTimeString()}
                    </span>
                  </div>
                ))
              )}
              <div ref={messagesEndRef} />
            </div>

            <form onSubmit={handleSendMessage} className="message-form">
              <input
                type="text"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder="Share your thoughts about this asteroid..."
                maxLength={500}
                disabled={!token || loading}
              />
              <button type="submit" disabled={!token || loading}>
                {loading ? 'Sending...' : 'Send'}
              </button>
            </form>
          </div>

          <aside className="discussion-sidebar">
            <section className="thread-creation-card">
              <h3>Start a Discussion</h3>
              <p className="thread-hint">Create a focused thread about this asteroid</p>
              <form className="thread-form" onSubmit={handleCreateThread}>
                <input
                  type="text"
                  placeholder="Thread title"
                  value={threadTitle}
                  onChange={(e) => setThreadTitle(e.target.value)}
                />
                <textarea
                  placeholder="What would you like to discuss?"
                  value={threadBody}
                  onChange={(e) => setThreadBody(e.target.value)}
                  rows={2}
                />
                <button 
                  type="submit" 
                  className="thread-submit" 
                  disabled={!threadTitle.trim() || !threadBody.trim()}
                >
                  Launch Thread
                </button>
              </form>
            </section>

            <section className="active-threads">
              <h3>Active Threads ({threads.length})</h3>
              {threads.length === 0 ? (
                <p className="no-threads">No threads yet. Start one to get the conversation going!</p>
              ) : (
                <div className="threads-list">
                  {threads.map((thread) => (
                    <div className="thread-item" key={thread.id}>
                      <h4>{thread.title}</h4>
                      <p className="thread-meta">By {thread.author}</p>
                      <p className="thread-body">{thread.initialMessage}</p>
                      {thread.replies.length > 0 && (
                        <div className="thread-replies-preview">
                          <span className="reply-count">{thread.replies.length} replies</span>
                          {thread.replies.slice(-1).map((reply) => (
                            <div key={reply.id} className="reply-preview">
                              <strong>{reply.author}</strong>: {reply.message.substring(0, 50)}...
                            </div>
                          ))}
                        </div>
                      )}
                      <form className="thread-reply-form" onSubmit={(e) => handleThreadReply(e, thread.id)}>
                        <input
                          type="text"
                          placeholder="Reply to this thread"
                          value={replyDrafts[thread.id] || ''}
                          onChange={(e) => handleReplyChange(thread.id, e.target.value)}
                        />
                        <button 
                          type="submit"
                          disabled={!replyDrafts[thread.id] || !replyDrafts[thread.id].trim()}
                        >
                          Reply
                        </button>
                      </form>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </aside>
        </div>
      </section>
      </div>
    </div>
  );
}

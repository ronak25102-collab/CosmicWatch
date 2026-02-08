import { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuthStore } from '../hooks/useAuth';
import UserDropdown from '../components/UserDropdown';
import { HomeIcon } from '../components/HomeIcon';
import '../styles/Community.css';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const getInitials = (name) => {
  return name ? name.charAt(0).toUpperCase() : '?';
};

const formatTime = (dateString) => {
  const date = new Date(dateString);
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: 'numeric',
    hour12: true,
  }).format(date);
};

export default function Community() {
  const navigate = useNavigate();
  const { user, token, logout, getAuthToken } = useAuthStore();
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);
  const [fetchError, setFetchError] = useState(null);
  const starsRef = useRef(null);

  const dmContacts = useMemo(() => {
    if (!messages.length) return [];
    const summary = new Map();
    messages.forEach((msg) => {
      if (!msg.username || msg.username === user?.username) return;
      const timestamp = new Date(msg.timestamp || msg.createdAt || Date.now()).getTime();
      const existing = summary.get(msg.username);
      if (!existing || timestamp > existing.timestamp) {
        summary.set(msg.username, {
          id: msg._id || `${msg.username}-${timestamp}`,
          name: msg.username,
          lastMessage: msg.message,
          timestamp,
        });
      }
    });
    return Array.from(summary.values()).sort((a, b) => b.timestamp - a.timestamp);
  }, [messages, user?.username]);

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

  // Protect the route
  useEffect(() => {
    if (!token) {
      navigate('/login');
    }
  }, [token, navigate]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const fetchMessages = async () => {
    try {
      const authToken = await getAuthToken();
      const response = await axios.get(`${API_URL}/chat/COMMUNITY`, {
        headers: { Authorization: `Bearer ${authToken}` }
      });
      setMessages(response.data);
      setFetchError(null);
    } catch (err) {
      console.error('Error fetching messages:', err);
      // Don't show error if it's just empty chat on first load, but here it's likely API error
      setFetchError('Failed to load community messages.');
    }
  };

  // Poll for messages every 5 seconds
  useEffect(() => {
    if (!token) return;

    fetchMessages();
    const interval = setInterval(fetchMessages, 5000);
    return () => clearInterval(interval);
  }, [token]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!newMessage.trim()) return;

    try {
      setLoading(true);
      const authToken = await getAuthToken();
      const response = await axios.post(
        `${API_URL}/chat`,
        {
          neoId: 'COMMUNITY',
          message: newMessage
        },
        {
          headers: { Authorization: `Bearer ${authToken}` }
        }
      );

      setMessages([...messages, response.data]);
      setNewMessage('');
      scrollToBottom();
    } catch (err) {
      console.error('Error sending message:', err);
      alert('Failed to send message');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  if (!token) {
    return null; // or a loading spinner while redirecting
  }

  return (
    <div className="community-container">
      <div className="community-stars" ref={starsRef} />

      <header className="community-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <button className="home-btn icon-only" onClick={() => navigate('/')} title="Home">
            <HomeIcon size={24} />
          </button>
          <h1 className="brand-title">
            Cosmic Watch Community
          </h1>
        </div>
        <div className="header-right">
          <UserDropdown />
        </div>
      </header>
      
      <div className="community-content">
        <div className="community-layout">
          <div className="chat-interface">
            <div className="chat-sidebar">
               <div className="channel-active">
                 <span className="channel-hash">#</span> Global Watcher Chat
               </div>
               <div className="online-count">
                  <span className="indicator"></span> Live Feed
               </div>
            </div>
            
            <div className="chat-main">
              <div className="messages-area">
                {fetchError && (
                  <div className="system-message error">
                    {fetchError}
                  </div>
                )}
                
                {messages.length === 0 && !fetchError && (
                  <div className="empty-state">
                    <div className="empty-icon">🔭</div>
                    <h3>No transmissions yet</h3>
                    <p>Be the first to broadcast a message to the community.</p>
                  </div>
                )}

                {messages.map((msg, index) => {
                  const isOwn = msg.username === user?.username;
                  const showHeader = index === 0 || messages[index - 1].username !== msg.username;
                  
                  return (
                    <div key={msg._id || index} className={`message-row ${isOwn ? 'own' : 'other'} ${showHeader ? 'has-header' : ''}`}>
                      {!isOwn && (
                        <div className={`message-avatar ${showHeader ? 'visible' : 'invisible'}`}>
                           {showHeader && getInitials(msg.username)}
                        </div>
                      )}
                      
                      <div className="message-content">
                        {showHeader && !isOwn && <span className="sender-name">{msg.username}</span>}
                        <div className="bubble">
                          {msg.message}
                          <span className="timestamp">{formatTime(msg.timestamp || msg.createdAt)}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              <form className="input-bar" onSubmit={handleSendMessage}>
                <input
                  type="text"
                  placeholder="Broadcast a message..."
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  disabled={loading}
                />
                <button type="submit" className="send-button" disabled={loading || !newMessage.trim()}>
                  {loading ? (
                     <span className="spinner"></span>
                  ) : (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="22" y1="2" x2="11" y2="13"></line>
                      <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
                    </svg>
                  )}
                </button>
              </form>
            </div>
          </div>

          <aside className="community-side-panel">
            <section className="dm-panel">
              <div className="panel-header">
                <h3>Direct Messages</h3>
                <span className="panel-subtext">Secure one-to-one pings</span>
              </div>
              {dmContacts.length === 0 ? (
                <p className="empty-thread">No DM activity yet. Start the conversation from the main feed.</p>
              ) : (
                <ul className="dm-list">
                  {dmContacts.map((contact) => (
                    <li className="dm-item" key={contact.id}>
                      <div className="status-dot dm" />
                      <div className="dm-copy">
                        <p className="dm-name">{contact.name}</p>
                        <p className="dm-last">{contact.lastMessage}</p>
                      </div>
                      <span className="dm-time">{formatTime(contact.timestamp)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}

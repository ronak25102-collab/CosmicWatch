import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../hooks/useAuth';
import { HomeIcon } from '../components/HomeIcon';
import UserDropdown from '../components/UserDropdown';
import '../styles/Profile.css';

/* ── SVG Icons ── */
const TelescopeIcon = ({ size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="m10.065 12.493-6.18 1.318a.934.934 0 0 1-1.108-.702l-.537-2.15a1.07 1.07 0 0 1 .691-1.265l13.504-4.44" />
    <path d="m13.56 11.747 4.332-.924" />
    <path d="m16 21-3.105-6.21" />
    <path d="M16.485 5.94a2 2 0 0 1 1.455-2.425l1.09-.272a1 1 0 0 1 1.212.727l1.515 6.06a1 1 0 0 1-.727 1.213l-1.09.272a2 2 0 0 1-2.425-1.455z" />
    <path d="m6.158 8.633 1.114 4.456" />
    <path d="m8 21 3.105-6.21" />
  </svg>
);
const CalendarIcon = ({ size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="4" width="18" height="18" rx="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </svg>
);
const AlertIcon = ({ size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
    <line x1="12" y1="9" x2="12" y2="13" />
    <line x1="12" y1="17" x2="12.01" y2="17" />
  </svg>
);
const StarIcon = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" stroke="none">
    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
  </svg>
);
const EditIcon = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
  </svg>
);
const CometIcon = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="17" cy="7" r="3" />
    <path d="M2 22 L14 10" />
    <path d="M5 19 L12 12" />
    <path d="M8 22 L14 16" />
  </svg>
);
const GalaxyIcon = ({ size = 48 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" opacity="0.5">
    <circle cx="12" cy="12" r="2" />
    <ellipse cx="12" cy="12" rx="10" ry="4" />
    <ellipse cx="12" cy="12" rx="4" ry="10" transform="rotate(60 12 12)" />
    <ellipse cx="12" cy="12" rx="4" ry="10" transform="rotate(-60 12 12)" />
  </svg>
);
const CheckIcon = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);
const XIcon = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

/* ══════════════════════════════════════════════ */
export default function Profile() {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    user, token, updateUser, updateAlertSettings,
    updateProfileAndSettings, fetchUser, loading,
  } = useAuthStore();

  const [activeTab, setActiveTab] = useState(location.state?.tab || 'overview');

  // inline edit
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({ username: '', email: '', maxDistance: 0.05, minDiameter: 140 });
  const [editError, setEditError] = useState('');
  const [editSuccess, setEditSuccess] = useState('');

  // settings tab
  const [alertForm, setAlertForm] = useState({ maxDistance: 0.05, minDiameter: 140, enableNotifications: true });
  const [alertSaving, setAlertSaving] = useState(false);
  const [alertSuccess, setAlertSuccess] = useState('');
  const [alertError, setAlertError] = useState('');

  /* effects */
  useEffect(() => { 
    if (!token) navigate('/login'); 
    else fetchUser(); 
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);
  useEffect(() => { if (location.state?.tab) setActiveTab(location.state.tab); }, [location.state?.tab]);
  
  // Initialize forms when user data first loads - use primitive deps to avoid infinite loops
  const userId = user?.id || user?.clerkId;
  const userUsername = user?.username;
  const userEmail = user?.email;
  const userMaxDistance = user?.alertSettings?.maxDistance;
  const userMinDiameter = user?.alertSettings?.minDiameter;
  const userEnableNotifications = user?.alertSettings?.enableNotifications;
  
  useEffect(() => {
    if (!userId) return;
    setEditForm({
      username: userUsername || '',
      email: userEmail || '',
      maxDistance: userMaxDistance || 0.05,
      minDiameter: userMinDiameter || 140,
    });
    setAlertForm({
      maxDistance: userMaxDistance || 0.05,
      minDiameter: userMinDiameter || 140,
      enableNotifications: userEnableNotifications !== false,
    });
  }, [userId, userUsername, userEmail, userMaxDistance, userMinDiameter, userEnableNotifications]);

  /* handlers */
  const startEditing = useCallback(() => {
    setEditError(''); setEditSuccess('');
    setEditForm({
      username: userUsername || '',
      email: userEmail || '',
      maxDistance: userMaxDistance || 0.05,
      minDiameter: userMinDiameter || 140,
    });
    setIsEditing(true);
  }, [userUsername, userEmail, userMaxDistance, userMinDiameter]);

  const cancelEditing = () => { setIsEditing(false); setEditError(''); setEditSuccess(''); };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setEditError(''); setEditSuccess('');
    if (!editForm.username.trim() || !editForm.email.trim()) { setEditError('Username and email are required'); return; }
    const maxDist = parseFloat(editForm.maxDistance);
    const minDiam = parseFloat(editForm.minDiameter);
    if (isNaN(maxDist) || maxDist <= 0) { setEditError('Enter a valid Max Distance (> 0)'); return; }
    if (isNaN(minDiam) || minDiam <= 0) { setEditError('Enter a valid Min Diameter (> 0)'); return; }
    try {
      await updateProfileAndSettings(
        editForm.username.trim(),
        editForm.email.trim(),
        maxDist,
        minDiam,
        alertForm.enableNotifications
      );
      // Sync alert form with the newly saved values
      setAlertForm(prev => ({ ...prev, maxDistance: maxDist, minDiameter: minDiam }));
      setEditSuccess('Profile updated!');
      // Refresh from server to ensure everything is in sync
      await fetchUser();
      setTimeout(() => { setIsEditing(false); setEditSuccess(''); }, 1200);
    } catch (err) { setEditError(err.message || 'Update failed'); }
  };

  const handleAlertSave = async () => {
    setAlertSaving(true); setAlertSuccess(''); setAlertError('');
    const maxDist = parseFloat(alertForm.maxDistance);
    const minDiam = parseFloat(alertForm.minDiameter);
    if (isNaN(maxDist) || maxDist <= 0) { setAlertError('Enter a valid Max Distance'); setAlertSaving(false); return; }
    if (isNaN(minDiam) || minDiam <= 0) { setAlertError('Enter a valid Minimum Diameter'); setAlertSaving(false); return; }
    try {
      await updateAlertSettings(maxDist, minDiam, alertForm.enableNotifications);
      // Sync the edit form in case user switches to overview tab
      setEditForm(prev => ({ ...prev, maxDistance: maxDist, minDiameter: minDiam }));
      await fetchUser();
      setAlertSuccess('Settings saved!');
      setTimeout(() => setAlertSuccess(''), 2000);
    } catch (err) {
      setAlertError('Failed to save settings.');
    } finally { setAlertSaving(false); }
  };

  /* helpers */
  const initial = (n) => (n ? n.charAt(0).toUpperCase() : '?');
  const fmtDate = (d) => d ? new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : 'N/A';

  /* guards */
  if (!token) return null;
  if (!user) return (
    <div className="prof-page">
      <div className="prof-stars" />
      <header className="prof-topbar">
        <div className="prof-topbar-left">
          <button className="home-btn icon-only" onClick={() => navigate('/')} title="Home"><HomeIcon size={24} /></button>
          <h1 className="prof-topbar-title">Profile</h1>
        </div>
      </header>
      <main className="prof-main">
        <div className="prof-loading"><div className="prof-spinner" /><p>Loading profile…</p></div>
      </main>
    </div>
  );

  /* ═══════ RENDER ═══════ */
  return (
    <div className="prof-page">
      <div className="prof-stars" />

      {/* top bar */}
      <header className="prof-topbar">
        <div className="prof-topbar-left">
          <button className="home-btn icon-only" onClick={() => navigate('/')} title="Home"><HomeIcon size={24} /></button>
          <h1 className="prof-topbar-title">Profile</h1>
        </div>
        <UserDropdown />
      </header>

      <main className="prof-main">

        {/* ══ HERO ══ */}
        <div className="prof-hero">
          <div className="prof-banner" />
          <div className="prof-hero-body">
            <div className="prof-avatar">
              {user.imageUrl ? <img src={user.imageUrl} alt={user.username} /> : initial(user.username)}
            </div>
            <div className="prof-hero-info">
              <h2 className="prof-hero-name">{user.username}</h2>
              <p className="prof-hero-email">{user.email}</p>
              <span className="prof-badge"><StarIcon size={13} /> Space Watcher</span>
            </div>
          </div>
        </div>

        {/* ══ TABS ══ */}
        <div className="prof-tabs">
          {['overview','activity','settings'].map(t => (
            <button key={t} className={`prof-tab${activeTab === t ? ' active' : ''}`} onClick={() => setActiveTab(t)}>
              {t[0].toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>

        {/* ══ PANELS ══ */}
        <div className="prof-panel" key={activeTab}>

          {/* ── OVERVIEW ── */}
          {activeTab === 'overview' && (<>
            <div className="prof-stats">
              <div className="prof-stat">
                <span className="prof-stat-icon"><TelescopeIcon /></span>
                <div className="prof-stat-txt">
                  <span className="prof-stat-val">{user.watchedAsteroids?.length || 0}</span>
                  <span className="prof-stat-lbl">Watched Asteroids</span>
                </div>
              </div>
              <div className="prof-stat">
                <span className="prof-stat-icon"><CalendarIcon /></span>
                <div className="prof-stat-txt">
                  <span className="prof-stat-val">{fmtDate(user.createdAt)}</span>
                  <span className="prof-stat-lbl">Member Since</span>
                </div>
              </div>
              <div className="prof-stat">
                <span className="prof-stat-icon"><AlertIcon /></span>
                <div className="prof-stat-txt">
                  <span className="prof-stat-val">{user.alertSettings?.enableNotifications ? 'On' : 'Off'}</span>
                  <span className="prof-stat-lbl">Alerts Status</span>
                </div>
              </div>
            </div>

            {/* Account details / edit */}
            <div className="prof-card">
              <div className="prof-card-head">
                <h3>Account Details</h3>
                {!isEditing && (
                  <button className="prof-edit-btn" onClick={startEditing}>
                    <EditIcon size={14} /> Edit
                  </button>
                )}
              </div>

              {editSuccess && <div className="prof-msg ok">{editSuccess}</div>}
              {editError   && <div className="prof-msg err">{editError}</div>}

              {isEditing ? (
                <form onSubmit={handleEditSubmit}>
                  <div className="prof-edit-grid">
                    <div className="prof-field">
                      <label>Username</label>
                      <input className="prof-input" type="text" value={editForm.username}
                        onChange={e => setEditForm({...editForm, username: e.target.value})} autoFocus />
                    </div>
                    <div className="prof-field">
                      <label>Email</label>
                      <input className="prof-input" type="email" value={editForm.email}
                        onChange={e => setEditForm({...editForm, email: e.target.value})} />
                    </div>
                    <div className="prof-field">
                      <label>Max Distance Alert (AU)</label>
                      <input className="prof-input" type="number" step="0.01" min="0.01"
                        value={editForm.maxDistance}
                        onChange={e => setEditForm({...editForm, maxDistance: e.target.value})} />
                    </div>
                    <div className="prof-field">
                      <label>Min Diameter Alert (m)</label>
                      <input className="prof-input" type="number" step="1" min="1"
                        value={editForm.minDiameter}
                        onChange={e => setEditForm({...editForm, minDiameter: e.target.value})} />
                    </div>
                  </div>
                  <div className="prof-edit-actions">
                    <button type="submit" className="prof-save-btn" disabled={loading}>
                      <CheckIcon size={14} /> {loading ? 'Saving…' : 'Save'}
                    </button>
                    <button type="button" className="prof-cancel-btn" onClick={cancelEditing}>
                      <XIcon size={14} /> Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <div className="prof-detail-grid">
                  <div className="prof-detail-item">
                    <span className="prof-detail-lbl">Username</span>
                    <span className="prof-detail-val">{user.username}</span>
                  </div>
                  <div className="prof-detail-item">
                    <span className="prof-detail-lbl">Email</span>
                    <span className="prof-detail-val">{user.email}</span>
                  </div>
                  <div className="prof-detail-item">
                    <span className="prof-detail-lbl">Max Distance Alert</span>
                    <span className="prof-detail-val">{user.alertSettings?.maxDistance || 0.05} AU</span>
                  </div>
                  <div className="prof-detail-item">
                    <span className="prof-detail-lbl">Min Diameter Alert</span>
                    <span className="prof-detail-val">{user.alertSettings?.minDiameter || 140} m</span>
                  </div>
                </div>
              )}
            </div>
          </>)}

          {/* ── ACTIVITY ── */}
          {activeTab === 'activity' && (
            <div className="prof-card">
              <div className="prof-card-head"><h3>Watched Asteroids</h3></div>
              {user.watchedAsteroids?.length > 0 ? (
                <div className="prof-watched">
                  {user.watchedAsteroids.map((a, i) => (
                    <div key={i} className="prof-watched-item" onClick={() => navigate(`/neo/${a.neoId}`)}>
                      <span className="prof-watched-icon"><CometIcon size={22} /></span>
                      <div className="prof-watched-info">
                        <span className="prof-watched-name">{a.name}</span>
                        <span className="prof-watched-date">Added: {fmtDate(a.addedAt)}</span>
                      </div>
                      <span className="prof-watched-arrow">→</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="prof-empty">
                  <span className="prof-empty-icon"><GalaxyIcon size={48} /></span>
                  <p>No asteroids watched yet.</p>
                  <button className="prof-empty-btn" onClick={() => navigate('/dashboard')}>Start Observing</button>
                </div>
              )}
            </div>
          )}

          {/* ── SETTINGS ── */}
          {activeTab === 'settings' && (
            <div className="prof-card">
              <div className="prof-card-head"><h3>Alert Settings</h3></div>

              {alertSuccess && <div className="prof-msg ok">{alertSuccess}</div>}
              {alertError   && <div className="prof-msg err">{alertError}</div>}

              <div className="prof-settings">
                <div className="prof-setting">
                  <div className="prof-setting-info">
                    <span className="prof-setting-lbl">Enable Notifications</span>
                    <span className="prof-setting-desc">Receive alerts for close asteroid approaches</span>
                  </div>
                  <div className={`prof-toggle${alertForm.enableNotifications ? ' on' : ''}`}
                    onClick={() => setAlertForm({...alertForm, enableNotifications: !alertForm.enableNotifications})}>
                    <div className="prof-toggle-dot" />
                  </div>
                </div>

                <div className="prof-setting">
                  <div className="prof-setting-info">
                    <span className="prof-setting-lbl">Max Distance Threshold</span>
                    <span className="prof-setting-desc">Alert when asteroids come within this distance</span>
                  </div>
                  <div className="prof-setting-ctrl">
                    <input type="number" step="0.01" min="0.01" value={alertForm.maxDistance}
                      onChange={e => setAlertForm({...alertForm, maxDistance: e.target.value})}
                      className="prof-setting-input" />
                    <span className="prof-setting-unit">AU</span>
                  </div>
                </div>

                <div className="prof-setting">
                  <div className="prof-setting-info">
                    <span className="prof-setting-lbl">Minimum Diameter</span>
                    <span className="prof-setting-desc">Only alert for asteroids larger than this</span>
                  </div>
                  <div className="prof-setting-ctrl">
                    <input type="number" step="1" min="1" value={alertForm.minDiameter}
                      onChange={e => setAlertForm({...alertForm, minDiameter: e.target.value})}
                      className="prof-setting-input" />
                    <span className="prof-setting-unit">m</span>
                  </div>
                </div>
              </div>

              <button className="prof-settings-save" onClick={handleAlertSave} disabled={alertSaving}>
                {alertSaving ? 'Saving…' : 'Save Settings'}
              </button>

              <div className="prof-danger">
                <h4>Danger Zone</h4>
                <p>These actions are irreversible. Please proceed with caution.</p>
                <button className="prof-danger-btn" disabled>Delete Account</button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

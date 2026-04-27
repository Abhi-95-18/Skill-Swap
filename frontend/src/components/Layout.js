import React, { useState, useEffect } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth, API } from '../context/AuthContext';
import { useWS } from '../context/WSContext';

const NAV = [
  { to: '/dashboard', icon: '◈', label: 'Dashboard' },
  { to: '/discover', icon: '⊕', label: 'Discover' },
  { to: '/matches', icon: '⇄', label: 'Matches' },
  { to: '/sessions', icon: '◷', label: 'Sessions' },
  { to: '/profile', icon: '◎', label: 'Profile' },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const { connected } = useWS();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [showNotifs, setShowNotifs] = useState(false);
  const { on } = useWS();

  useEffect(() => {
    API.get('/notifications/all').then(r => setNotifications(r.data)).catch(() => {});
  }, []);

  useEffect(() => {
    return on('notification', (msg) => {
      setNotifications(prev => [msg.notification, ...prev]);
    });
  }, [on]);

  const unread = notifications.filter(n => !n.read).length;

  const markAllRead = async () => {
    await API.put('/notifications/read-all');
    setNotifications(prev => prev.map(n => ({ ...n, read: 1 })));
  };

  const initials = user?.name?.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2) || '?';

  return (
    <div style={{ display: 'flex', minHeight: '100vh' }}>
      {/* Sidebar */}
      <aside style={{
        width: 'var(--sidebar-w)', background: 'var(--bg-2)',
        borderRight: '1px solid var(--border)', display: 'flex',
        flexDirection: 'column', position: 'fixed', top: 0, left: 0,
        height: '100vh', zIndex: 100, padding: '20px 0'
      }}>
        {/* Logo */}
        <div style={{ padding: '0 20px 24px', borderBottom: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{
              width: 36, height: 36, borderRadius: 10,
              background: 'linear-gradient(135deg, var(--primary), var(--accent))',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '1.1rem', fontWeight: 800, fontFamily: 'var(--font-display)',
              boxShadow: '0 0 20px var(--primary-glow)'
            }}>S</div>
            <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.1rem' }}>
              Skill<span style={{ color: 'var(--primary-light)' }}>Swap</span>
            </span>
          </div>
          <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.75rem', color: 'var(--text-3)' }}>
            <span style={{
              width: 6, height: 6, borderRadius: '50%',
              background: connected ? 'var(--green)' : 'var(--text-3)', display: 'inline-block'
            }} />
            {connected ? 'Live' : 'Connecting...'}
          </div>
        </div>

        {/* Nav */}
        <nav style={{ flex: 1, padding: '16px 12px', display: 'flex', flexDirection: 'column', gap: 4 }}>
          {NAV.map(item => (
            <NavLink key={item.to} to={item.to} style={({ isActive }) => ({
              display: 'flex', alignItems: 'center', gap: 12,
              padding: '10px 12px', borderRadius: 10,
              color: isActive ? 'var(--primary-light)' : 'var(--text-2)',
              background: isActive ? 'var(--primary-glow)' : 'transparent',
              border: isActive ? '1px solid rgba(124,106,247,0.2)' : '1px solid transparent',
              fontSize: '0.9rem', fontWeight: isActive ? 600 : 400,
              transition: 'all 0.15s',
              textDecoration: 'none',
            })}>
              <span style={{ fontSize: '1rem', width: 20, textAlign: 'center' }}>{item.icon}</span>
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Token balance */}
        <div style={{ padding: '0 12px 12px' }}>
          <div style={{
            background: 'linear-gradient(135deg, rgba(124,106,247,0.15), rgba(249,115,22,0.1))',
            border: '1px solid var(--border-light)', borderRadius: 12, padding: '12px 14px'
          }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-3)', marginBottom: 4 }}>Token Balance</div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.4rem', fontWeight: 700 }}>
              {user?.tokens ?? 0}
              <span style={{ fontSize: '0.8rem', color: 'var(--text-3)', marginLeft: 6 }}>tokens</span>
            </div>
          </div>
        </div>

        {/* User */}
        <div style={{ padding: '12px', borderTop: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="avatar avatar-sm" style={{ background: user?.avatar_color }}>{initials}</div>
            <div style={{ flex: 1, overflow: 'hidden' }}>
              <div style={{ fontSize: '0.85rem', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user?.name}</div>
            </div>
            <button onClick={logout} className="btn btn-ghost" style={{ padding: '6px 8px', fontSize: '0.8rem', color: 'var(--text-3)' }} title="Logout">⏻</button>
          </div>
        </div>
      </aside>

      {/* Main */}
      <div style={{ marginLeft: 'var(--sidebar-w)', flex: 1, minWidth: 0 }}>
        {/* Topbar */}
        <header style={{
          height: 'var(--header-h)', background: 'var(--bg-2)', borderBottom: '1px solid var(--border)',
          position: 'sticky', top: 0, zIndex: 50,
          display: 'flex', alignItems: 'center', justifyContent: 'flex-end', padding: '0 28px', gap: 12
        }}>
          {/* Notifications */}
          <div style={{ position: 'relative' }}>
            <button
              onClick={() => setShowNotifs(!showNotifs)}
              className="btn btn-ghost"
              style={{ padding: '8px 10px', fontSize: '1rem', position: 'relative' }}
            >
              🔔
              {unread > 0 && (
                <span style={{
                  position: 'absolute', top: 4, right: 4,
                  background: 'var(--accent)', color: 'white',
                  borderRadius: '100px', fontSize: '0.65rem', padding: '0 5px',
                  lineHeight: '16px', minWidth: 16, textAlign: 'center'
                }}>{unread}</span>
              )}
            </button>
            {showNotifs && (
              <div style={{
                position: 'absolute', right: 0, top: '100%', marginTop: 8,
                width: 320, background: 'var(--bg-3)', border: '1px solid var(--border-light)',
                borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-lg)',
                overflow: 'hidden', zIndex: 200
              }}>
                <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>Notifications</span>
                  {unread > 0 && <button onClick={markAllRead} className="btn btn-ghost btn-sm" style={{ fontSize: '0.75rem' }}>Mark all read</button>}
                </div>
                <div style={{ maxHeight: 320, overflowY: 'auto' }}>
                  {notifications.length === 0 ? (
                    <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-3)', fontSize: '0.85rem' }}>No notifications yet</div>
                  ) : notifications.slice(0, 15).map(n => (
                    <div key={n.id} style={{
                      padding: '12px 16px', borderBottom: '1px solid var(--border)',
                      background: n.read ? 'transparent' : 'rgba(124,106,247,0.05)',
                      cursor: 'pointer'
                    }} onClick={() => { navigate(n.link || '/'); setShowNotifs(false); }}>
                      <div style={{ fontSize: '0.85rem', fontWeight: n.read ? 400 : 600 }}>{n.title}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-2)', marginTop: 2 }}>{n.message}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="avatar avatar-sm" style={{ background: user?.avatar_color, cursor: 'pointer' }}
            onClick={() => navigate('/profile')}>{initials}</div>
        </header>

        {/* Page content */}
        <main style={{ padding: '28px' }}>
          <Outlet />
        </main>
      </div>

      {/* Overlay to close notifs */}
      {showNotifs && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 150 }}
          onClick={() => setShowNotifs(false)} />
      )}
    </div>
  );
}

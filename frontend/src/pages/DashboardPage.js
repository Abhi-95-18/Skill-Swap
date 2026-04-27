import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, API } from '../context/AuthContext';

function StatCard({ icon, label, value, color }) {
  return (
    <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
      <div style={{
        width: 48, height: 48, borderRadius: 12, display: 'flex',
        alignItems: 'center', justifyContent: 'center', fontSize: '1.3rem',
        background: `${color}22`, border: `1px solid ${color}44`, flexShrink: 0
      }}>{icon}</div>
      <div>
        <div style={{ fontSize: '1.6rem', fontFamily: 'var(--font-display)', fontWeight: 700 }}>{value}</div>
        <div style={{ fontSize: '0.8rem', color: 'var(--text-3)' }}>{label}</div>
      </div>
    </div>
  );
}

function Stars({ rating }) {
  return (
    <div className="stars">
      {[1,2,3,4,5].map(i => (
        <span key={i} className={`star ${i <= Math.round(rating) ? 'filled' : ''}`}>★</span>
      ))}
    </div>
  );
}

export default function DashboardPage() {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [matches, setMatches] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [skills, setSkills] = useState([]);

  useEffect(() => {
    refreshUser();
    API.get('/stats').then(r => setStats(r.data)).catch(() => {});
    API.get('/matches').then(r => setMatches(r.data.slice(0, 3))).catch(() => {});
    API.get('/sessions').then(r => setSessions(r.data.filter(s => s.status === 'scheduled').slice(0, 3))).catch(() => {});
    API.get('/skills/mine').then(r => setSkills(r.data)).catch(() => {});
  }, []);

  const initials = user?.name?.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2) || '?';
  const pendingMatches = matches.filter(m => m.status === 'pending' && m.user2_id === user?.id);

  return (
    <div>
      {/* Hero greeting */}
      <div style={{
        background: 'linear-gradient(135deg, rgba(124,106,247,0.12), rgba(249,115,22,0.06))',
        border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)',
        padding: '28px 32px', marginBottom: 28, display: 'flex', alignItems: 'center', gap: 20,
        position: 'relative', overflow: 'hidden'
      }}>
        <div style={{
          position: 'absolute', right: -30, top: -30, width: 200, height: 200,
          background: 'radial-gradient(circle, rgba(124,106,247,0.1), transparent 70%)',
          borderRadius: '50%'
        }} />
        <div className="avatar avatar-xl" style={{ background: user?.avatar_color }}>{initials}</div>
        <div>
          <h1 style={{ fontSize: '1.7rem', marginBottom: 4 }}>
            Hello, {user?.name?.split(' ')[0]} 👋
          </h1>
          <p style={{ color: 'var(--text-2)' }}>
            {skills.filter(s => s.type === 'offer').length} skills offered &nbsp;·&nbsp;
            {skills.filter(s => s.type === 'want').length} skills wanted &nbsp;·&nbsp;
            <span style={{ color: 'var(--yellow)' }}>★ {user?.rating > 0 ? user.rating.toFixed(1) : 'No ratings yet'}</span>
          </p>
        </div>
        {pendingMatches.length > 0 && (
          <div style={{ marginLeft: 'auto' }}>
            <div style={{
              background: 'var(--accent-glow)', border: '1px solid rgba(249,115,22,0.3)',
              borderRadius: 12, padding: '12px 16px', textAlign: 'center', cursor: 'pointer'
            }} onClick={() => navigate('/matches')}>
              <div style={{ fontSize: '1.5rem', fontFamily: 'var(--font-display)', fontWeight: 700, color: 'var(--accent)' }}>
                {pendingMatches.length}
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-2)' }}>pending match{pendingMatches.length > 1 ? 'es' : ''}</div>
            </div>
          </div>
        )}
      </div>

      {/* Stats row */}
      <div className="grid-3" style={{ marginBottom: 28 }}>
        <StatCard icon="🪙" label="Token Balance" value={user?.tokens ?? 0} color="var(--primary)" />
        <StatCard icon="⇄" label="Active Matches" value={matches.filter(m => m.status === 'accepted').length} color="var(--green)" />
        <StatCard icon="◷" label="Upcoming Sessions" value={sessions.length} color="var(--accent)" />
      </div>

      {/* Platform stats */}
      {stats && (
        <div style={{
          background: 'var(--bg-3)', border: '1px solid var(--border)',
          borderRadius: 12, padding: '14px 20px', marginBottom: 28,
          display: 'flex', gap: 32, flexWrap: 'wrap'
        }}>
          <div style={{ fontSize: '0.82rem', color: 'var(--text-3)' }}>
            Platform: <span style={{ color: 'var(--text)', fontWeight: 600 }}>{stats.users}</span> learners &nbsp;·&nbsp;
            <span style={{ color: 'var(--text)', fontWeight: 600 }}>{stats.skills}</span> skills &nbsp;·&nbsp;
            <span style={{ color: 'var(--text)', fontWeight: 600 }}>{stats.sessions}</span> sessions completed &nbsp;·&nbsp;
            <span style={{ color: 'var(--text)', fontWeight: 600 }}>{stats.matches}</span> active matches
          </div>
        </div>
      )}

      <div className="grid-2" style={{ gap: 24 }}>
        {/* Recent matches */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h3>Recent Matches</h3>
            <button className="btn btn-ghost btn-sm" onClick={() => navigate('/matches')}>View all →</button>
          </div>
          {matches.length === 0 ? (
            <div className="card empty-state" style={{ padding: '32px 24px' }}>
              <div className="empty-icon">⇄</div>
              <h3>No matches yet</h3>
              <p style={{ fontSize: '0.85rem', marginTop: 8 }}>Discover people to swap skills with</p>
              <button className="btn btn-primary btn-sm" style={{ marginTop: 14 }} onClick={() => navigate('/discover')}>
                Discover
              </button>
            </div>
          ) : matches.map(m => {
            const isUser1 = m.user1_id === user?.id;
            const partnerName = isUser1 ? m.user2_name : m.user1_name;
            const partnerColor = isUser1 ? m.user2_color : m.user1_color;
            const partnerInit = partnerName?.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
            return (
              <div key={m.id} className="card card-hover" style={{ marginBottom: 10, padding: '14px 16px', cursor: 'pointer' }}
                onClick={() => navigate('/matches')}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div className="avatar avatar-sm" style={{ background: partnerColor }}>{partnerInit}</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{partnerName}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-3)' }}>
                      {isUser1 ? m.user1_skill_offer : m.user2_skill_offer} ⇄ {isUser1 ? m.user2_skill_offer : m.user1_skill_offer}
                    </div>
                  </div>
                  <span className={`badge badge-${m.status === 'accepted' ? 'green' : m.status === 'pending' ? 'orange' : 'gray'}`}>
                    {m.status}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Upcoming sessions */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h3>Upcoming Sessions</h3>
            <button className="btn btn-ghost btn-sm" onClick={() => navigate('/sessions')}>View all →</button>
          </div>
          {sessions.length === 0 ? (
            <div className="card empty-state" style={{ padding: '32px 24px' }}>
              <div className="empty-icon">◷</div>
              <h3>No sessions scheduled</h3>
              <p style={{ fontSize: '0.85rem', marginTop: 8 }}>Schedule a session after matching</p>
            </div>
          ) : sessions.map(s => (
            <div key={s.id} className="card" style={{ marginBottom: 10, padding: '14px 16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{s.skill_name}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-3)', marginTop: 2 }}>
                    {s.learner_id === user?.id ? `Learning from ${s.mentor_name}` : `Teaching ${s.learner_name}`}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '0.8rem', color: 'var(--primary-light)' }}>
                    {new Date(s.scheduled_at).toLocaleDateString()}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-3)' }}>
                    {new Date(s.scheduled_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* My skills summary */}
      <div style={{ marginTop: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h3>My Skills</h3>
          <button className="btn btn-ghost btn-sm" onClick={() => navigate('/profile')}>Manage →</button>
        </div>
        {skills.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: '24px', color: 'var(--text-3)' }}>
            <span>Add skills to your profile to get matched with others</span>
            <button className="btn btn-primary btn-sm" style={{ marginLeft: 16 }} onClick={() => navigate('/profile')}>Add Skills</button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {skills.map(s => (
              <span key={s.id} className={`skill-pill skill-pill-${s.type}`}>
                {s.type === 'offer' ? '↑' : '↓'} {s.name}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

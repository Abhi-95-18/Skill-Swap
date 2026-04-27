import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, API } from '../context/AuthContext';

function Stars({ rating }) {
  return <span style={{ color: 'var(--yellow)', fontSize: '0.82rem' }}>{'★'.repeat(Math.round(rating || 0))}{'☆'.repeat(5 - Math.round(rating || 0))}</span>;
}

export default function MatchesPage() {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [toast, setToast] = useState('');

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    try { const r = await API.get('/matches'); setMatches(r.data); }
    finally { setLoading(false); }
  };

  const respond = async (matchId, status) => {
    await API.put(`/matches/${matchId}/respond`, { status });
    showToast(status === 'accepted' ? 'Match accepted! 🎉' : 'Match declined');
    load(); refreshUser();
  };

  const showToast = msg => { setToast(msg); setTimeout(() => setToast(''), 3000); };

  const filtered = filter === 'all' ? matches : matches.filter(m => m.status === filter);

  return (
    <div>
      <div className="page-header">
        <h1>Matches</h1>
        <p>Manage your skill swap connections</p>
      </div>

      {/* Filter tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 24, flexWrap: 'wrap' }}>
        {['all', 'pending', 'accepted', 'completed', 'rejected'].map(f => (
          <button key={f} onClick={() => setFilter(f)} className="btn btn-sm"
            style={{
              background: filter === f ? 'var(--primary)' : 'var(--bg-3)',
              color: filter === f ? 'white' : 'var(--text-2)',
              border: '1px solid var(--border)',
              textTransform: 'capitalize'
            }}>
            {f === 'all' ? `All (${matches.length})` : `${f} (${matches.filter(m => m.status === f).length})`}
          </button>
        ))}
      </div>

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><div className="spinner" /></div>
      ) : filtered.length === 0 ? (
        <div className="card empty-state">
          <div className="empty-icon">⇄</div>
          <h3>No matches here</h3>
          <p>Go to Discover to find skill swap partners</p>
          <button className="btn btn-primary" style={{ marginTop: 16 }} onClick={() => navigate('/discover')}>Discover</button>
        </div>
      ) : filtered.map(m => {
        const isUser1 = m.user1_id === user?.id;
        const partnerName = isUser1 ? m.user2_name : m.user1_name;
        const partnerColor = isUser1 ? m.user2_color : m.user1_color;
        const partnerRating = isUser1 ? m.user2_rating : m.user1_rating;
        const partnerId = isUser1 ? m.user2_id : m.user1_id;
        const mySkill = isUser1 ? m.user1_skill_offer : m.user2_skill_offer;
        const theirSkill = isUser1 ? m.user2_skill_offer : m.user1_skill_offer;
        const isPendingForMe = m.status === 'pending' && m.user2_id === user?.id;

        return (
          <div key={m.id} className="card" style={{ marginBottom: 16 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
              {/* Partner info */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer', flex: 1 }}
                onClick={() => navigate(`/users/${partnerId}`)}>
                <div className="avatar avatar-md" style={{ background: partnerColor }}>
                  {partnerName?.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)}
                </div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '1rem' }}>{partnerName}</div>
                  <Stars rating={partnerRating} />
                </div>
              </div>

              {/* Skill exchange */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <span className="skill-pill skill-pill-offer" style={{ fontSize: '0.8rem' }}>↑ {mySkill}</span>
                <span style={{ color: 'var(--text-3)', fontSize: '0.9rem' }}>⇄</span>
                <span className="skill-pill skill-pill-want" style={{ fontSize: '0.8rem' }}>↓ {theirSkill}</span>
              </div>

              {/* Status + actions */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                <span className={`badge badge-${m.status === 'accepted' ? 'green' : m.status === 'pending' ? 'orange' : m.status === 'completed' ? 'primary' : 'gray'}`}>
                  {m.status}
                </span>
                {isPendingForMe && (
                  <>
                    <button className="btn btn-success btn-sm" onClick={() => respond(m.id, 'accepted')}>Accept</button>
                    <button className="btn btn-danger btn-sm" onClick={() => respond(m.id, 'rejected')}>Decline</button>
                  </>
                )}
                {m.status === 'accepted' && (
                  <button className="btn btn-primary btn-sm" onClick={() => navigate(`/chat/${m.id}`)}>
                    💬 Chat
                  </button>
                )}
              </div>
            </div>

            {/* Session scheduling */}
            {m.status === 'accepted' && (
              <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button className="btn btn-outline btn-sm" onClick={() => navigate('/sessions', { state: { matchId: m.id, mentorId: partnerId, skillName: theirSkill } })}>
                    📅 Schedule Learning Session
                  </button>
                  <button className="btn btn-ghost btn-sm" style={{ color: 'var(--text-3)', fontSize: '0.75rem' }}>
                    Matched {new Date(m.created_at).toLocaleDateString()}
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })}

      {toast && (
        <div style={{
          position: 'fixed', bottom: 28, right: 28, zIndex: 999,
          background: 'var(--green)', color: 'white', padding: '12px 20px',
          borderRadius: 12, fontWeight: 600, boxShadow: 'var(--shadow-lg)'
        }}>{toast}</div>
      )}
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth, API } from '../context/AuthContext';

function ScheduleModal({ matchId, mentorId, skillName, onClose, onScheduled }) {
  const [form, setForm] = useState({ scheduledAt: '', durationMinutes: 60, notes: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    if (!form.scheduledAt) return setError('Please select a date/time');
    setLoading(true); setError('');
    try {
      await API.post('/sessions', { matchId, mentorId, skillName, ...form });
      onScheduled();
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to schedule');
    } finally { setLoading(false); }
  };

  // Minimum datetime: now + 1 hour
  const minDt = new Date(Date.now() + 3600000).toISOString().slice(0, 16);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Schedule Session</h3>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          {error && <div className="alert alert-error">⚠ {error}</div>}
          <div style={{ padding: '10px 14px', background: 'rgba(124,106,247,0.08)', border: '1px solid rgba(124,106,247,0.2)', borderRadius: 10, fontSize: '0.85rem' }}>
            🪙 Scheduling will deduct <strong>1 token</strong> (held in escrow until session completion)
          </div>
          <div style={{ padding: '10px 14px', background: 'var(--bg-3)', border: '1px solid var(--border)', borderRadius: 10, fontSize: '0.85rem' }}>
            📚 Skill: <strong>{skillName}</strong>
          </div>
          <div className="form-group">
            <label className="form-label">Date & Time</label>
            <input className="form-input" type="datetime-local" min={minDt}
              value={form.scheduledAt} onChange={e => setForm({ ...form, scheduledAt: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Duration (minutes)</label>
            <select className="form-select" value={form.durationMinutes} onChange={e => setForm({ ...form, durationMinutes: Number(e.target.value) })}>
              {[30, 45, 60, 90, 120].map(d => <option key={d} value={d}>{d} minutes</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Notes (optional)</label>
            <textarea className="form-textarea" placeholder="Topics to cover, prerequisites, links..."
              value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} />
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={submit} disabled={loading}>
            {loading ? 'Scheduling...' : '📅 Schedule & Deduct Token'}
          </button>
        </div>
      </div>
    </div>
  );
}

function ReviewModal({ session, onClose, onSubmit }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setLoading(true);
    try { await onSubmit(session.id, rating, comment); onClose(); }
    finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Leave a Review</h3>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          <p style={{ color: 'var(--text-2)' }}>How was your session on <strong>{session.skill_name}</strong>?</p>
          <div className="form-group">
            <label className="form-label">Rating</label>
            <div style={{ display: 'flex', gap: 8 }}>
              {[1,2,3,4,5].map(i => (
                <button key={i} onClick={() => setRating(i)}
                  style={{
                    fontSize: '1.6rem', background: 'none', border: 'none', cursor: 'pointer',
                    color: i <= rating ? 'var(--yellow)' : 'var(--text-3)'
                  }}>★</button>
              ))}
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Comment (optional)</label>
            <textarea className="form-textarea" placeholder="Share your experience..."
              value={comment} onChange={e => setComment(e.target.value)} />
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-outline" onClick={onClose}>Skip</button>
          <button className="btn btn-primary" onClick={submit} disabled={loading}>
            {loading ? 'Submitting...' : 'Submit Review'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function SessionsPage() {
  const { user, refreshUser } = useAuth();
  const location = useLocation();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('scheduled');
  const [showSchedule, setShowSchedule] = useState(null);
  const [showReview, setShowReview] = useState(null);
  const [toast, setToast] = useState('');
  const [matches, setMatches] = useState([]);

  useEffect(() => {
    load();
    API.get('/matches').then(r => setMatches(r.data.filter(m => m.status === 'accepted'))).catch(() => {});
    if (location.state?.matchId) {
      setShowSchedule({ matchId: location.state.matchId, mentorId: location.state.mentorId, skillName: location.state.skillName });
      window.history.replaceState({}, '');
    }
  }, []);

  const load = async () => {
    setLoading(true);
    try { const r = await API.get('/sessions'); setSessions(r.data); }
    finally { setLoading(false); }
  };

  const complete = async id => {
    await API.put(`/sessions/${id}/complete`);
    showToast('Session completed! Token released to mentor 🎉');
    load(); refreshUser();
    const s = sessions.find(s => s.id === id);
    if (s) setShowReview(s);
  };

  const cancel = async id => {
    if (!window.confirm('Cancel this session? Token will be refunded.')) return;
    await API.put(`/sessions/${id}/cancel`);
    showToast('Session cancelled. Token refunded.');
    load(); refreshUser();
  };

  const submitReview = async (sessionId, rating, comment) => {
    await API.post(`/sessions/${sessionId}/review`, { rating, comment });
    showToast('Review submitted! ⭐');
  };

  const showToast = msg => { setToast(msg); setTimeout(() => setToast(''), 4000); };

  const filtered = filter === 'all' ? sessions : sessions.filter(s => s.status === filter);

  return (
    <div>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h1>Sessions</h1>
          <p>Track your learning & teaching sessions</p>
        </div>
        {matches.length > 0 && (
          <button className="btn btn-primary" onClick={() => {
            const m = matches[0];
            const isUser1 = m.user1_id === user?.id;
            setShowSchedule({
              matchId: m.id,
              mentorId: isUser1 ? m.user2_id : m.user1_id,
              skillName: isUser1 ? m.user2_skill_offer : m.user1_skill_offer
            });
          }}>
            📅 Schedule Session
          </button>
        )}
      </div>

      {/* Token info bar */}
      <div style={{
        padding: '12px 18px', background: 'var(--bg-3)', borderRadius: 12,
        border: '1px solid var(--border)', marginBottom: 24,
        display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap'
      }}>
        <div style={{ fontSize: '0.85rem', color: 'var(--text-2)' }}>
          🪙 Your tokens: <strong style={{ color: 'var(--text)', fontSize: '1rem' }}>{user?.tokens}</strong>
        </div>
        <div style={{ width: 1, height: 20, background: 'var(--border)' }} />
        <div style={{ fontSize: '0.82rem', color: 'var(--text-3)' }}>
          Scheduling a session costs 1 token (held in escrow) · Tokens are released to mentors upon completion
        </div>
      </div>

      {/* Filter */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 24, flexWrap: 'wrap' }}>
        {['all', 'scheduled', 'completed', 'cancelled'].map(f => (
          <button key={f} onClick={() => setFilter(f)} className="btn btn-sm"
            style={{
              background: filter === f ? 'var(--primary)' : 'var(--bg-3)',
              color: filter === f ? 'white' : 'var(--text-2)',
              border: '1px solid var(--border)', textTransform: 'capitalize'
            }}>
            {f} ({f === 'all' ? sessions.length : sessions.filter(s => s.status === f).length})
          </button>
        ))}
      </div>

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><div className="spinner" /></div>
      ) : filtered.length === 0 ? (
        <div className="card empty-state">
          <div className="empty-icon">◷</div>
          <h3>No sessions here</h3>
          <p>Accept matches and schedule learning sessions</p>
        </div>
      ) : filtered.map(s => {
        const isLearner = s.learner_id === user?.id;
        const partnerName = isLearner ? s.mentor_name : s.learner_name;
        const partnerColor = isLearner ? s.mentor_color : s.learner_color;
        const dt = new Date(s.scheduled_at);

        return (
          <div key={s.id} className="card" style={{ marginBottom: 14 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
              {/* Left: session info */}
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.05rem' }}>{s.skill_name}</span>
                  <span className={`badge badge-${s.status === 'scheduled' ? 'orange' : s.status === 'completed' ? 'green' : 'gray'}`}>
                    {s.status}
                  </span>
                  {s.escrow_token > 0 && <span className="badge badge-primary">🔒 Escrow: 1 token</span>}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div className="avatar avatar-sm" style={{ background: partnerColor }}>
                    {partnerName?.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)}
                  </div>
                  <span style={{ fontSize: '0.88rem', color: 'var(--text-2)' }}>
                    {isLearner ? `Learning from` : `Teaching`} <strong style={{ color: 'var(--text)' }}>{partnerName}</strong>
                  </span>
                </div>

                {s.notes && (
                  <p style={{ marginTop: 10, fontSize: '0.82rem', color: 'var(--text-3)', fontStyle: 'italic' }}>
                    Notes: {s.notes}
                  </p>
                )}
              </div>

              {/* Right: datetime + actions */}
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontFamily: 'var(--font-display)', fontWeight: 600, color: 'var(--primary-light)' }}>
                  {dt.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
                </div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-3)' }}>
                  {dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · {s.duration_minutes}min
                </div>

                {s.status === 'scheduled' && (
                  <div style={{ display: 'flex', gap: 8, marginTop: 10, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                    <button className="btn btn-success btn-sm" onClick={() => complete(s.id)}>
                      ✓ Mark Complete
                    </button>
                    <button className="btn btn-danger btn-sm" onClick={() => cancel(s.id)}>
                      Cancel
                    </button>
                  </div>
                )}
                {s.status === 'completed' && (
                  <button className="btn btn-outline btn-sm" style={{ marginTop: 10 }}
                    onClick={() => setShowReview(s)}>
                    ⭐ Leave Review
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })}

      {showSchedule && (
        <ScheduleModal
          {...showSchedule}
          onClose={() => setShowSchedule(null)}
          onScheduled={() => { load(); refreshUser(); showToast('Session scheduled! 1 token in escrow 🔒'); }}
        />
      )}

      {showReview && (
        <ReviewModal session={showReview} onClose={() => setShowReview(null)} onSubmit={submitReview} />
      )}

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

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, API } from '../context/AuthContext';

const CATEGORIES = ['all','Programming','Design','Music','Languages','Math','Science','Business','Cooking','Fitness','Art','Writing','Other'];

function Stars({ rating }) {
  return (
    <span style={{ color: 'var(--yellow)', fontSize: '0.82rem' }}>
      {'★'.repeat(Math.round(rating))}{'☆'.repeat(5 - Math.round(rating))} {rating > 0 ? rating.toFixed(1) : ''}
    </span>
  );
}

function RequestModal({ suggestion, onClose, onSend }) {
  const { user } = useAuth();
  const [mySkillOffer, setMySkillOffer] = useState('');
  const [theirSkillOffer, setTheirSkillOffer] = useState('');
  const [skills, setSkills] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    API.get('/skills/mine').then(r => {
      const offers = r.data.filter(s => s.type === 'offer');
      setSkills(offers);
      if (offers.length) setMySkillOffer(offers[0].name);
    });
    if (suggestion.matchingOffers.length) setTheirSkillOffer(suggestion.matchingOffers[0].name);
  }, [suggestion]);

  const send = async () => {
    if (!mySkillOffer || !theirSkillOffer) return;
    setLoading(true);
    try {
      await onSend(suggestion.user.id, mySkillOffer, theirSkillOffer);
      onClose();
    } finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Send Match Request</h3>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          <p style={{ color: 'var(--text-2)', fontSize: '0.9rem' }}>
            Propose a skill exchange with <strong style={{ color: 'var(--text)' }}>{suggestion.user.name}</strong>
          </p>
          <div className="form-group">
            <label className="form-label">I will teach (my offer)</label>
            <select className="form-select" value={mySkillOffer} onChange={e => setMySkillOffer(e.target.value)}>
              {skills.map(s => <option key={s.id} value={s.name}>{s.name}</option>)}
              {skills.length === 0 && <option value="">No skills offered yet</option>}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">I want to learn (their offer)</label>
            <select className="form-select" value={theirSkillOffer} onChange={e => setTheirSkillOffer(e.target.value)}>
              {suggestion.theirOffers.map(s => <option key={s.id} value={s.name}>{s.name}</option>)}
            </select>
          </div>
          <div style={{
            padding: '12px 14px', borderRadius: 10,
            background: 'rgba(124,106,247,0.08)', border: '1px solid rgba(124,106,247,0.2)',
            fontSize: '0.82rem', color: 'var(--text-2)'
          }}>
            ℹ No tokens are deducted at this stage. Tokens are only used when scheduling sessions.
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={send} disabled={loading || !mySkillOffer || !theirSkillOffer}>
            {loading ? 'Sending...' : 'Send Request'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function DiscoverPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState('matches');
  const [suggestions, setSuggestions] = useState([]);
  const [browse, setBrowse] = useState([]);
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [toast, setToast] = useState('');

  useEffect(() => {
    loadSuggestions();
  }, []);

  useEffect(() => {
    if (tab === 'browse') loadBrowse();
  }, [tab, category, search]);

  const loadSuggestions = async () => {
    setLoading(true);
    try { const r = await API.get('/matches/suggestions'); setSuggestions(r.data); }
    finally { setLoading(false); }
  };

  const loadBrowse = async () => {
    setLoading(true);
    try {
      const r = await API.get(`/skills/browse?category=${category}&search=${search}`);
      setBrowse(r.data);
    } finally { setLoading(false); }
  };

  const sendRequest = async (targetUserId, mySkillOffer, theirSkillOffer) => {
    await API.post('/matches/request', { targetUserId, mySkillOffer, theirSkillOffer });
    showToast('Match request sent! 🎉');
    loadSuggestions();
  };

  const showToast = msg => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  return (
    <div>
      <div className="page-header">
        <h1>Discover</h1>
        <p>Find compatible skill swap partners in the community</p>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 24, background: 'var(--bg-3)', padding: 4, borderRadius: 12, width: 'fit-content' }}>
        {['matches', 'browse'].map(t => (
          <button key={t} onClick={() => setTab(t)} className="btn"
            style={{
              background: tab === t ? 'var(--bg-2)' : 'transparent',
              border: tab === t ? '1px solid var(--border-light)' : '1px solid transparent',
              color: tab === t ? 'var(--text)' : 'var(--text-3)',
              padding: '8px 20px', textTransform: 'capitalize'
            }}>
            {t === 'matches' ? '⚡ Smart Matches' : '🔍 Browse Skills'}
          </button>
        ))}
      </div>

      {tab === 'matches' && (
        <div>
          {loading ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><div className="spinner" /></div>
          ) : suggestions.length === 0 ? (
            <div className="card empty-state">
              <div className="empty-icon">⚡</div>
              <h3>No matches found yet</h3>
              <p style={{ marginTop: 8 }}>Add skills you offer and skills you want to get matched</p>
              <button className="btn btn-primary" style={{ marginTop: 16 }} onClick={() => navigate('/profile')}>
                Update My Skills
              </button>
            </div>
          ) : suggestions.map(s => (
            <div key={s.user.id} className="card card-hover" style={{ marginBottom: 16, cursor: 'pointer' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16 }}>
                <div className="avatar avatar-lg" style={{ background: s.user.avatar_color }}
                  onClick={() => navigate(`/users/${s.user.id}`)}>
                  {s.user.name?.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.05rem', cursor: 'pointer' }}
                      onClick={() => navigate(`/users/${s.user.id}`)}>{s.user.name}</span>
                    <Stars rating={s.user.rating || 0} />
                    <span className="badge badge-primary">Score: {s.score}</span>
                  </div>
                  {s.user.bio && <p style={{ color: 'var(--text-2)', fontSize: '0.85rem', marginTop: 4 }}>{s.user.bio}</p>}

                  <div style={{ marginTop: 12, display: 'flex', gap: 24, flexWrap: 'wrap' }}>
                    {s.matchingOffers.length > 0 && (
                      <div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-3)', marginBottom: 6 }}>They can teach you</div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                          {s.matchingOffers.map(sk => (
                            <span key={sk.id} className="skill-pill skill-pill-offer">{sk.name}</span>
                          ))}
                        </div>
                      </div>
                    )}
                    {s.matchingWants.length > 0 && (
                      <div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-3)', marginBottom: 6 }}>They want to learn</div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                          {s.matchingWants.map((sk, i) => (
                            <span key={i} className="skill-pill skill-pill-want">{sk}</span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
                <button className="btn btn-primary btn-sm" onClick={() => setSelected(s)}
                  style={{ flexShrink: 0 }}>Connect</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'browse' && (
        <div>
          <div style={{ display: 'flex', gap: 12, marginBottom: 20, flexWrap: 'wrap' }}>
            <input className="form-input" placeholder="Search skills..." value={search}
              onChange={e => setSearch(e.target.value)} style={{ maxWidth: 280 }} />
            <select className="form-select" value={category} onChange={e => setCategory(e.target.value)} style={{ maxWidth: 180 }}>
              {CATEGORIES.map(c => <option key={c} value={c}>{c === 'all' ? 'All Categories' : c}</option>)}
            </select>
          </div>

          {loading ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><div className="spinner" /></div>
          ) : browse.length === 0 ? (
            <div className="card empty-state">
              <div className="empty-icon">🔍</div>
              <h3>No skills found</h3>
              <p>Try a different search or category</p>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 }}>
              {browse.map(sk => (
                <div key={sk.id} className="card card-hover" style={{ cursor: 'pointer' }}
                  onClick={() => navigate(`/users/${sk.user_id}`)}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                    <div className="avatar avatar-sm" style={{ background: sk.avatar_color }}>
                      {sk.user_name?.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)}
                    </div>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{sk.user_name}</div>
                      <Stars rating={sk.rating || 0} />
                    </div>
                  </div>
                  <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.05rem', marginBottom: 6 }}>{sk.name}</div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: sk.description ? 10 : 0 }}>
                    <span className="badge badge-gray">{sk.category}</span>
                    <span className="badge badge-primary">{sk.level}</span>
                  </div>
                  {sk.description && <p style={{ fontSize: '0.82rem', color: 'var(--text-2)', marginTop: 8 }}>{sk.description}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {selected && (
        <RequestModal suggestion={selected} onClose={() => setSelected(null)} onSend={sendRequest} />
      )}

      {toast && (
        <div style={{
          position: 'fixed', bottom: 28, right: 28, zIndex: 999,
          background: 'var(--green)', color: 'white', padding: '12px 20px',
          borderRadius: 12, fontWeight: 600, boxShadow: 'var(--shadow-lg)',
          animation: 'slideUp 0.3s ease'
        }}>{toast}</div>
      )}
    </div>
  );
}

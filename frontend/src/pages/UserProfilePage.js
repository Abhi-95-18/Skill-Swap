import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth, API } from '../context/AuthContext';

export default function UserProfilePage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    API.get(`/users/${id}`).then(r => setProfile(r.data)).catch(() => navigate('/discover'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><div className="spinner" /></div>;
  if (!profile) return null;

  const initials = profile.name?.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
  const offers = profile.skills?.filter(s => s.type === 'offer') || [];
  const wants = profile.skills?.filter(s => s.type === 'want') || [];

  return (
    <div style={{ maxWidth: 680 }}>
      <button className="btn btn-ghost btn-sm" style={{ marginBottom: 20 }} onClick={() => navigate(-1)}>← Back</button>

      {/* Header card */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 20 }}>
          <div className="avatar avatar-xl" style={{ background: profile.avatar_color, boxShadow: `0 0 30px ${profile.avatar_color}55` }}>
            {initials}
          </div>
          <div style={{ flex: 1 }}>
            <h2 style={{ fontSize: '1.4rem', marginBottom: 4 }}>{profile.name}</h2>
            <div style={{ display: 'flex', gap: 16, marginBottom: 8, flexWrap: 'wrap' }}>
              <span style={{ color: 'var(--yellow)' }}>
                ★ {profile.rating > 0 ? profile.rating.toFixed(1) : 'No ratings'} <span style={{ color: 'var(--text-3)' }}>({profile.rating_count} reviews)</span>
              </span>
              <span style={{ color: 'var(--text-3)' }}>🪙 {profile.tokens} tokens</span>
              <span style={{ color: 'var(--text-3)' }}>
                Joined {new Date(profile.created_at).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}
              </span>
            </div>
            {profile.bio && <p style={{ color: 'var(--text-2)', fontSize: '0.9rem' }}>{profile.bio}</p>}
          </div>
          {profile.id !== user?.id && (
            <button className="btn btn-primary btn-sm" onClick={() => navigate('/discover')}>
              Connect
            </button>
          )}
        </div>
      </div>

      {/* Skills */}
      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="card">
          <h3 style={{ color: 'var(--green)', marginBottom: 14, fontSize: '1rem' }}>↑ Teaching</h3>
          {offers.length === 0 ? (
            <p style={{ color: 'var(--text-3)', fontSize: '0.85rem' }}>No skills listed</p>
          ) : offers.map(sk => (
            <div key={sk.id} style={{ marginBottom: 10 }}>
              <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{sk.name}</div>
              <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                <span className="badge badge-gray">{sk.category}</span>
                <span className="badge badge-green">{sk.level}</span>
              </div>
            </div>
          ))}
        </div>
        <div className="card">
          <h3 style={{ color: 'var(--primary-light)', marginBottom: 14, fontSize: '1rem' }}>↓ Learning</h3>
          {wants.length === 0 ? (
            <p style={{ color: 'var(--text-3)', fontSize: '0.85rem' }}>No goals listed</p>
          ) : wants.map(sk => (
            <div key={sk.id} style={{ marginBottom: 10 }}>
              <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{sk.name}</div>
              <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                <span className="badge badge-gray">{sk.category}</span>
                <span className="badge badge-primary">{sk.level}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Reviews */}
      <div className="card">
        <h3 style={{ marginBottom: 16 }}>⭐ Reviews ({profile.reviews?.length || 0})</h3>
        {!profile.reviews?.length ? (
          <p style={{ color: 'var(--text-3)', fontSize: '0.85rem' }}>No reviews yet</p>
        ) : profile.reviews.map(r => (
          <div key={r.id} style={{ padding: '12px 0', borderBottom: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
              <div className="avatar avatar-sm" style={{ background: r.reviewer_color }}>
                {r.reviewer_name?.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)}
              </div>
              <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>{r.reviewer_name}</span>
              <span style={{ color: 'var(--yellow)' }}>{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</span>
              <span style={{ color: 'var(--text-3)', fontSize: '0.78rem', marginLeft: 'auto' }}>
                {new Date(r.created_at).toLocaleDateString()}
              </span>
            </div>
            {r.comment && <p style={{ color: 'var(--text-2)', fontSize: '0.85rem', marginLeft: 42 }}>{r.comment}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

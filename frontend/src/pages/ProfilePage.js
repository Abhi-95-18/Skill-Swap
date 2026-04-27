import React, { useState, useEffect } from 'react';
import { useAuth, API } from '../context/AuthContext';

const CATEGORIES = ['Programming','Design','Music','Languages','Math','Science','Business','Cooking','Fitness','Art','Writing','Other'];
const LEVELS = ['beginner','intermediate','advanced','expert'];

function SkillModal({ skill, onClose, onSave }) {
  const [form, setForm] = useState(skill || { name: '', category: 'Programming', type: 'offer', level: 'intermediate', description: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    if (!form.name.trim()) return setError('Skill name required');
    setLoading(true); setError('');
    try { await onSave(form); onClose(); }
    catch (e) { setError(e.response?.data?.error || 'Failed to save'); }
    finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{skill ? 'Edit Skill' : 'Add Skill'}</h3>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          {error && <div className="alert alert-error">⚠ {error}</div>}
          <div className="form-group">
            <label className="form-label">Skill Name</label>
            <input className="form-input" placeholder="e.g. Python, Guitar, Spanish..."
              value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">Category</label>
              <select className="form-select" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>
                {CATEGORIES.map(c => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Type</label>
              <select className="form-select" value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}>
                <option value="offer">I can teach this</option>
                <option value="want">I want to learn this</option>
              </select>
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Proficiency Level</label>
            <select className="form-select" value={form.level} onChange={e => setForm({ ...form, level: e.target.value })}>
              {LEVELS.map(l => <option key={l} value={l}>{l.charAt(0).toUpperCase() + l.slice(1)}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Description (optional)</label>
            <textarea className="form-textarea" placeholder="Describe your experience or what you want to learn..."
              value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={save} disabled={loading}>
            {loading ? 'Saving...' : 'Save Skill'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const [profile, setProfile] = useState({ name: '', bio: '' });
  const [skills, setSkills] = useState([]);
  const [editSkill, setEditSkill] = useState(null);
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => {
    if (user) setProfile({ name: user.name, bio: user.bio || '' });
    loadSkills();
  }, [user]);

  const loadSkills = async () => {
    const r = await API.get('/skills/mine');
    setSkills(r.data);
  };

  const saveProfile = async () => {
    setSaving(true);
    try {
      await API.put('/auth/me', profile);
      await refreshUser();
      showToast('Profile saved!');
    } finally { setSaving(false); }
  };

  const addSkill = async (form) => {
    await API.post('/skills', form);
    await loadSkills();
    showToast('Skill added!');
  };

  const updateSkill = async (form) => {
    await API.put(`/skills/${editSkill.id}`, form);
    await loadSkills();
    showToast('Skill updated!');
  };

  const deleteSkill = async (id) => {
    if (!window.confirm('Delete this skill?')) return;
    await API.delete(`/skills/${id}`);
    await loadSkills();
    showToast('Skill deleted');
  };

  const showToast = msg => { setToast(msg); setTimeout(() => setToast(''), 3000); };

  const initials = user?.name?.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2) || '?';
  const offers = skills.filter(s => s.type === 'offer');
  const wants = skills.filter(s => s.type === 'want');

  return (
    <div style={{ maxWidth: 720 }}>
      <div className="page-header">
        <h1>My Profile</h1>
        <p>Manage your skills and personal information</p>
      </div>

      {/* Avatar & basic info */}
      <div className="card" style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginBottom: 24 }}>
          <div className="avatar avatar-xl" style={{ background: user?.avatar_color, boxShadow: `0 0 30px ${user?.avatar_color}66` }}>
            {initials}
          </div>
          <div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.3rem', fontWeight: 700 }}>{user?.name}</div>
            <div style={{ color: 'var(--text-3)', fontSize: '0.85rem' }}>{user?.email}</div>
            <div style={{ display: 'flex', gap: 12, marginTop: 6 }}>
              <span style={{ color: 'var(--yellow)', fontSize: '0.9rem' }}>
                ★ {user?.rating > 0 ? user.rating.toFixed(1) : 'No ratings'} ({user?.rating_count} reviews)
              </span>
              <span style={{ color: 'var(--text-3)', fontSize: '0.9rem' }}>🪙 {user?.tokens} tokens</span>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="form-group">
            <label className="form-label">Display Name</label>
            <input className="form-input" value={profile.name}
              onChange={e => setProfile({ ...profile, name: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Bio</label>
            <textarea className="form-textarea" placeholder="Tell the community about yourself..."
              value={profile.bio} onChange={e => setProfile({ ...profile, bio: e.target.value })} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button className="btn btn-primary" onClick={saveProfile} disabled={saving}>
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </div>
      </div>

      {/* Skills I offer */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div>
            <h3 style={{ color: 'var(--green)' }}>↑ Skills I Can Teach</h3>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-3)', marginTop: 2 }}>Skills you offer to others</p>
          </div>
          <button className="btn btn-outline btn-sm" onClick={() => { setEditSkill({ type: 'offer' }); setShowAdd(true); }}>+ Add</button>
        </div>
        {offers.length === 0 ? (
          <div style={{ color: 'var(--text-3)', fontSize: '0.85rem', padding: '16px 0', textAlign: 'center' }}>
            No skills listed yet. Add skills you can teach.
          </div>
        ) : offers.map(sk => (
          <div key={sk.id} style={{
            display: 'flex', alignItems: 'center', gap: 12, padding: '12px 0',
            borderBottom: '1px solid var(--border)'
          }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 600, fontSize: '0.95rem' }}>{sk.name}</div>
              <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                <span className="badge badge-gray">{sk.category}</span>
                <span className="badge badge-green">{sk.level}</span>
              </div>
              {sk.description && <p style={{ fontSize: '0.8rem', color: 'var(--text-3)', marginTop: 4 }}>{sk.description}</p>}
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button className="btn btn-ghost btn-sm" onClick={() => { setEditSkill(sk); setShowAdd(false); }}>✏</button>
              <button className="btn btn-ghost btn-sm" style={{ color: 'var(--red)' }} onClick={() => deleteSkill(sk.id)}>✕</button>
            </div>
          </div>
        ))}
      </div>

      {/* Skills I want */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div>
            <h3 style={{ color: 'var(--primary-light)' }}>↓ Skills I Want to Learn</h3>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-3)', marginTop: 2 }}>Skills you're looking to acquire</p>
          </div>
          <button className="btn btn-outline btn-sm" onClick={() => { setEditSkill({ type: 'want' }); setShowAdd(true); }}>+ Add</button>
        </div>
        {wants.length === 0 ? (
          <div style={{ color: 'var(--text-3)', fontSize: '0.85rem', padding: '16px 0', textAlign: 'center' }}>
            No learning goals yet. Add skills you want to learn.
          </div>
        ) : wants.map(sk => (
          <div key={sk.id} style={{
            display: 'flex', alignItems: 'center', gap: 12, padding: '12px 0',
            borderBottom: '1px solid var(--border)'
          }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 600, fontSize: '0.95rem' }}>{sk.name}</div>
              <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                <span className="badge badge-gray">{sk.category}</span>
                <span className="badge badge-primary">{sk.level}</span>
              </div>
              {sk.description && <p style={{ fontSize: '0.8rem', color: 'var(--text-3)', marginTop: 4 }}>{sk.description}</p>}
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button className="btn btn-ghost btn-sm" onClick={() => { setEditSkill(sk); setShowAdd(false); }}>✏</button>
              <button className="btn btn-ghost btn-sm" style={{ color: 'var(--red)' }} onClick={() => deleteSkill(sk.id)}>✕</button>
            </div>
          </div>
        ))}
      </div>

      {(showAdd || (editSkill && editSkill.id)) && (
        <SkillModal
          skill={editSkill?.id ? editSkill : { ...editSkill }}
          onClose={() => { setEditSkill(null); setShowAdd(false); }}
          onSave={editSkill?.id ? updateSkill : addSkill}
        />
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

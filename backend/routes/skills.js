const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../db/database');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// Get my skills
router.get('/mine', authMiddleware, (req, res) => {
  const db = getDb();
  const skills = db.prepare('SELECT * FROM skills WHERE user_id = ? ORDER BY created_at DESC').all(req.user.id);
  res.json(skills);
});

// Get skills by user
router.get('/user/:userId', (req, res) => {
  const db = getDb();
  const skills = db.prepare('SELECT * FROM skills WHERE user_id = ? ORDER BY created_at DESC').all(req.params.userId);
  res.json(skills);
});

// Add skill
router.post('/', authMiddleware, (req, res) => {
  const { name, category, type, level, description } = req.body;
  if (!name || !category || !type) return res.status(400).json({ error: 'Required fields missing' });
  const db = getDb();
  const id = uuidv4();
  db.prepare('INSERT INTO skills (id, user_id, name, category, type, level, description) VALUES (?,?,?,?,?,?,?)')
    .run(id, req.user.id, name, category, type, level || 'intermediate', description || '');
  const skill = db.prepare('SELECT * FROM skills WHERE id = ?').get(id);
  res.json(skill);
});

// Update skill
router.put('/:id', authMiddleware, (req, res) => {
  const { name, category, level, description } = req.body;
  const db = getDb();
  const skill = db.prepare('SELECT * FROM skills WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!skill) return res.status(404).json({ error: 'Skill not found' });
  db.prepare('UPDATE skills SET name=?, category=?, level=?, description=? WHERE id=?')
    .run(name, category, level, description, req.params.id);
  res.json(db.prepare('SELECT * FROM skills WHERE id = ?').get(req.params.id));
});

// Delete skill
router.delete('/:id', authMiddleware, (req, res) => {
  const db = getDb();
  db.prepare('DELETE FROM skills WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  res.json({ success: true });
});

// Browse all skill offers (for discovery)
router.get('/browse', authMiddleware, (req, res) => {
  const { category, search } = req.query;
  const db = getDb();
  let query = `
    SELECT s.*, u.name as user_name, u.avatar_color, u.rating, u.tokens
    FROM skills s
    JOIN users u ON s.user_id = u.id
    WHERE s.type = 'offer' AND s.user_id != ?
  `;
  const params = [req.user.id];
  if (category && category !== 'all') { query += ' AND s.category = ?'; params.push(category); }
  if (search) { query += ' AND (s.name LIKE ? OR s.description LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
  query += ' ORDER BY u.rating DESC, s.created_at DESC';
  res.json(db.prepare(query).all(...params));
});

module.exports = router;

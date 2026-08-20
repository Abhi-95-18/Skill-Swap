const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../db/database');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// Get my skills
router.get('/mine', authMiddleware, async (req, res) => {
  try {
    const db = getDb();
    const skills = await db.all('SELECT * FROM skills WHERE user_id = $1 ORDER BY created_at DESC', [req.user.id]);
    res.json(skills);
  } catch (err) {
    console.error('Get my skills error:', err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

// Get skills by user
router.get('/user/:userId', async (req, res) => {
  try {
    const db = getDb();
    const skills = await db.all('SELECT * FROM skills WHERE user_id = $1 ORDER BY created_at DESC', [req.params.userId]);
    res.json(skills);
  } catch (err) {
    console.error('Get user skills error:', err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

// Add skill
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { name, category, type, level, description } = req.body;
    if (!name || !category || !type) return res.status(400).json({ error: 'Required fields missing' });
    const db = getDb();
    const id = uuidv4();
    await db.run(
      'INSERT INTO skills (id, user_id, name, category, type, level, description) VALUES ($1,$2,$3,$4,$5,$6,$7)',
      [id, req.user.id, name, category, type, level || 'intermediate', description || '']
    );
    const skill = await db.get('SELECT * FROM skills WHERE id = $1', [id]);
    res.json(skill);
  } catch (err) {
    console.error('Add skill error:', err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

// Update skill
router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const { name, category, level, description } = req.body;
    const db = getDb();
    const skill = await db.get('SELECT * FROM skills WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id]);
    if (!skill) return res.status(404).json({ error: 'Skill not found' });
    await db.run(
      'UPDATE skills SET name=$1, category=$2, level=$3, description=$4 WHERE id=$5',
      [name, category, level, description, req.params.id]
    );
    res.json(await db.get('SELECT * FROM skills WHERE id = $1', [req.params.id]));
  } catch (err) {
    console.error('Update skill error:', err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

// Delete skill
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const db = getDb();
    await db.run('DELETE FROM skills WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id]);
    res.json({ success: true });
  } catch (err) {
    console.error('Delete skill error:', err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

// Browse all skill offers (for discovery)
router.get('/browse', authMiddleware, async (req, res) => {
  try {
    const { category, search } = req.query;
    const db = getDb();

    let query = `
      SELECT s.*, u.name as user_name, u.avatar_color, u.rating, u.tokens
      FROM skills s
      JOIN users u ON s.user_id = u.id
      WHERE s.type = 'offer' AND s.user_id != $1
    `;
    const params = [req.user.id];

    if (category && category !== 'all') {
      params.push(category);
      query += ` AND s.category = $${params.length}`;
    }
    if (search) {
      params.push(`%${search}%`);
      const searchIdx = params.length;
      params.push(`%${search}%`);
      const searchIdx2 = params.length;
      query += ` AND (s.name ILIKE $${searchIdx} OR s.description ILIKE $${searchIdx2})`;
    }
    query += ' ORDER BY u.rating DESC, s.created_at DESC';

    const results = await db.all(query, params);
    res.json(results);
  } catch (err) {
    console.error('Browse skills error:', err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

module.exports = router;
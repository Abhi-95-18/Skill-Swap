const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../db/database');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// Get messages for a match
router.get('/messages/:matchId', authMiddleware, (req, res) => {
  const db = getDb();
  const match = db.prepare('SELECT * FROM matches WHERE id = ? AND (user1_id = ? OR user2_id = ?)').get(req.params.matchId, req.user.id, req.user.id);
  if (!match) return res.status(403).json({ error: 'Not authorized' });
  const messages = db.prepare(`
    SELECT m.*, u.name as sender_name, u.avatar_color as sender_color
    FROM messages m JOIN users u ON m.sender_id = u.id
    WHERE m.match_id = ? ORDER BY m.created_at ASC
  `).all(req.params.matchId);
  db.prepare('UPDATE messages SET read = 1 WHERE match_id = ? AND sender_id != ?').run(req.params.matchId, req.user.id);
  res.json(messages);
});

// Send message (REST fallback)
router.post('/messages/:matchId', authMiddleware, (req, res) => {
  const { content } = req.body;
  const db = getDb();
  const match = db.prepare('SELECT * FROM matches WHERE id = ? AND (user1_id = ? OR user2_id = ?)').get(req.params.matchId, req.user.id, req.user.id);
  if (!match) return res.status(403).json({ error: 'Not authorized' });
  const id = uuidv4();
  db.prepare('INSERT INTO messages (id, match_id, sender_id, content) VALUES (?,?,?,?)').run(id, req.params.matchId, req.user.id, content);
  const msg = db.prepare('SELECT m.*, u.name as sender_name, u.avatar_color as sender_color FROM messages m JOIN users u ON m.sender_id = u.id WHERE m.id = ?').get(id);
  res.json(msg);
});

// Notifications
router.get('/notifications/all', authMiddleware, (req, res) => {
  const db = getDb();
  const notifs = db.prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50').all(req.user.id);
  res.json(notifs);
});

router.put('/notifications/read-all', authMiddleware, (req, res) => {
  getDb().prepare('UPDATE notifications SET read = 1 WHERE user_id = ?').run(req.user.id);
  res.json({ success: true });
});

router.put('/notifications/:id/read', authMiddleware, (req, res) => {
  getDb().prepare('UPDATE notifications SET read = 1 WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  res.json({ success: true });
});

// Users search/browse
router.get('/users/search', authMiddleware, (req, res) => {
  const { q } = req.query;
  const db = getDb();
  const users = db.prepare(`
    SELECT id, name, bio, avatar_color, rating, rating_count, tokens, created_at
    FROM users WHERE id != ? AND (name LIKE ? OR bio LIKE ?)
    ORDER BY rating DESC LIMIT 20
  `).all(req.user.id, `%${q}%`, `%${q}%`);
  res.json(users);
});

router.get('/users/:id', authMiddleware, (req, res) => {
  const db = getDb();
  const user = db.prepare('SELECT id, name, bio, avatar_color, rating, rating_count, tokens, created_at FROM users WHERE id = ?').get(req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  const skills = db.prepare('SELECT * FROM skills WHERE user_id = ?').all(req.params.id);
  const reviews = db.prepare(`
    SELECT r.*, u.name as reviewer_name, u.avatar_color as reviewer_color
    FROM reviews r JOIN users u ON r.reviewer_id = u.id
    WHERE r.reviewee_id = ? ORDER BY r.created_at DESC LIMIT 10
  `).all(req.params.id);
  res.json({ ...user, skills, reviews });
});

module.exports = router;

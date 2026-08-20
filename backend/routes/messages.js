const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../db/database');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// Get messages for a match
router.get('/messages/:matchId', authMiddleware, async (req, res) => {
  try {
    const db = getDb();
    const match = await db.get(
      'SELECT * FROM matches WHERE id = $1 AND (user1_id = $2 OR user2_id = $2)',
      [req.params.matchId, req.user.id]
    );
    if (!match) return res.status(403).json({ error: 'Not authorized' });

    const messages = await db.all(`
      SELECT m.*, u.name as sender_name, u.avatar_color as sender_color
      FROM messages m JOIN users u ON m.sender_id = u.id
      WHERE m.match_id = $1 ORDER BY m.created_at ASC
    `, [req.params.matchId]);

    await db.run('UPDATE messages SET read = 1 WHERE match_id = $1 AND sender_id != $2', [req.params.matchId, req.user.id]);

    res.json(messages);
  } catch (err) {
    console.error('Get messages error:', err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

// Send message (REST fallback)
router.post('/messages/:matchId', authMiddleware, async (req, res) => {
  try {
    const { content } = req.body;
    const db = getDb();
    const match = await db.get(
      'SELECT * FROM matches WHERE id = $1 AND (user1_id = $2 OR user2_id = $2)',
      [req.params.matchId, req.user.id]
    );
    if (!match) return res.status(403).json({ error: 'Not authorized' });

    const id = uuidv4();
    await db.run(
      'INSERT INTO messages (id, match_id, sender_id, content) VALUES ($1,$2,$3,$4)',
      [id, req.params.matchId, req.user.id, content]
    );
    const msg = await db.get(
      'SELECT m.*, u.name as sender_name, u.avatar_color as sender_color FROM messages m JOIN users u ON m.sender_id = u.id WHERE m.id = $1',
      [id]
    );
    res.json(msg);
  } catch (err) {
    console.error('Send message error:', err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

// Notifications
router.get('/notifications/all', authMiddleware, async (req, res) => {
  try {
    const db = getDb();
    const notifs = await db.all(
      'SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50',
      [req.user.id]
    );
    res.json(notifs);
  } catch (err) {
    console.error('Get notifications error:', err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

router.put('/notifications/read-all', authMiddleware, async (req, res) => {
  try {
    await getDb().run('UPDATE notifications SET read = 1 WHERE user_id = $1', [req.user.id]);
    res.json({ success: true });
  } catch (err) {
    console.error('Mark notifications read error:', err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

router.put('/notifications/:id/read', authMiddleware, async (req, res) => {
  try {
    await getDb().run('UPDATE notifications SET read = 1 WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id]);
    res.json({ success: true });
  } catch (err) {
    console.error('Mark notification read error:', err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

// Users search/browse
router.get('/users/search', authMiddleware, async (req, res) => {
  try {
    const { q } = req.query;
    const db = getDb();
    const users = await db.all(`
      SELECT id, name, bio, avatar_color, rating, rating_count, tokens, created_at
      FROM users WHERE id != $1 AND (name ILIKE $2 OR bio ILIKE $2)
      ORDER BY rating DESC LIMIT 20
    `, [req.user.id, `%${q}%`]);
    res.json(users);
  } catch (err) {
    console.error('Search users error:', err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

router.get('/users/:id', authMiddleware, async (req, res) => {
  try {
    const db = getDb();
    const user = await db.get(
      'SELECT id, name, bio, avatar_color, rating, rating_count, tokens, created_at FROM users WHERE id = $1',
      [req.params.id]
    );
    if (!user) return res.status(404).json({ error: 'User not found' });

    const skills = await db.all('SELECT * FROM skills WHERE user_id = $1', [req.params.id]);
    const reviews = await db.all(`
      SELECT r.*, u.name as reviewer_name, u.avatar_color as reviewer_color
      FROM reviews r JOIN users u ON r.reviewer_id = u.id
      WHERE r.reviewee_id = $1 ORDER BY r.created_at DESC LIMIT 10
    `, [req.params.id]);

    res.json({ ...user, skills, reviews });
  } catch (err) {
    console.error('Get user profile error:', err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

module.exports = router;
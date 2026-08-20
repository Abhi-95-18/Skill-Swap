const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../db/database');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// Get user's sessions
router.get('/', authMiddleware, async (req, res) => {
  try {
    const db = getDb();
    const sessions = await db.all(`
      SELECT s.*,
        u_learner.name as learner_name, u_learner.avatar_color as learner_color,
        u_mentor.name as mentor_name, u_mentor.avatar_color as mentor_color
      FROM sessions s
      JOIN users u_learner ON s.learner_id = u_learner.id
      JOIN users u_mentor ON s.mentor_id = u_mentor.id
      WHERE s.learner_id = $1 OR s.mentor_id = $1
      ORDER BY s.scheduled_at DESC
    `, [req.user.id]);
    res.json(sessions);
  } catch (err) {
    console.error('Get sessions error:', err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

// Schedule new session
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { matchId, mentorId, skillName, scheduledAt, durationMinutes, notes } = req.body;
    if (!matchId || !mentorId || !skillName || !scheduledAt) {
      return res.status(400).json({ error: 'Missing required session parameters' });
    }

    const db = getDb();
    const learnerId = req.user.id;
    const id = uuidv4();

    await db.run(`
      INSERT INTO sessions (id, match_id, learner_id, mentor_id, skill_name, scheduled_at, duration_minutes, status, notes)
      VALUES ($1, $2, $3, $4, $5, $6, $7, 'scheduled', $8)
    `, [id, matchId, learnerId, mentorId, skillName, scheduledAt, durationMinutes || 60, notes || '']);

    // Notify mentor
    const learner = await db.get('SELECT name FROM users WHERE id = $1', [learnerId]);
    await db.run(`
      INSERT INTO notifications (id, user_id, type, title, message, link)
      VALUES ($1, $2, 'session_scheduled', 'New Session Scheduled', $3, '/sessions')
    `, [uuidv4(), mentorId, `${learner ? learner.name : 'Someone'} scheduled a session with you for ${skillName}`]);

    const created = await db.get('SELECT * FROM sessions WHERE id = $1', [id]);
    res.json(created);
  } catch (err) {
    console.error('Create session error:', err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

// Complete session
router.put('/:id/complete', authMiddleware, async (req, res) => {
  try {
    const db = getDb();
    const session = await db.get('SELECT * FROM sessions WHERE id = $1 AND (learner_id = $2 OR mentor_id = $2)', [req.params.id, req.user.id]);
    if (!session) return res.status(404).json({ error: 'Session not found or unauthorized' });

    await db.run("UPDATE sessions SET status = 'completed' WHERE id = $1", [req.params.id]);

    // Transfer token from learner to mentor if tokens system is used
    await db.run('UPDATE users SET tokens = GREATEST(tokens - 1, 0) WHERE id = $1', [session.learner_id]);
    await db.run('UPDATE users SET tokens = tokens + 1 WHERE id = $1', [session.mentor_id]);

    const updated = await db.get('SELECT * FROM sessions WHERE id = $1', [req.params.id]);
    res.json(updated);
  } catch (err) {
    console.error('Complete session error:', err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

// Cancel session
router.put('/:id/cancel', authMiddleware, async (req, res) => {
  try {
    const db = getDb();
    const session = await db.get('SELECT * FROM sessions WHERE id = $1 AND (learner_id = $2 OR mentor_id = $2)', [req.params.id, req.user.id]);
    if (!session) return res.status(404).json({ error: 'Session not found or unauthorized' });

    await db.run("UPDATE sessions SET status = 'cancelled' WHERE id = $1", [req.params.id]);
    const updated = await db.get('SELECT * FROM sessions WHERE id = $1', [req.params.id]);
    res.json(updated);
  } catch (err) {
    console.error('Cancel session error:', err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

// Add review for session
router.post('/:id/review', authMiddleware, async (req, res) => {
  try {
    const { rating, comment } = req.body;
    const db = getDb();
    const session = await db.get('SELECT * FROM sessions WHERE id = $1 AND (learner_id = $2 OR mentor_id = $2)', [req.params.id, req.user.id]);
    if (!session) return res.status(404).json({ error: 'Session not found or unauthorized' });

    const revieweeId = session.learner_id === req.user.id ? session.mentor_id : session.learner_id;
    const reviewId = uuidv4();

    await db.run(`
      INSERT INTO reviews (id, session_id, reviewer_id, reviewee_id, rating, comment)
      VALUES ($1, $2, $3, $4, $5, $6)
    `, [reviewId, req.params.id, req.user.id, revieweeId, rating, comment || '']);

    // Recalculate average rating for reviewee
    const avgData = await db.get(`
      SELECT AVG(rating) as avg_rating, COUNT(*) as count_rating
      FROM reviews WHERE reviewee_id = $1
    `, [revieweeId]);

    if (avgData && avgData.count_rating > 0) {
      await db.run(`
        UPDATE users SET rating = $1, rating_count = $2 WHERE id = $3
      `, [parseFloat(avgData.avg_rating).toFixed(1), parseInt(avgData.count_rating, 10), revieweeId]);
    }

    res.json({ success: true, reviewId });
  } catch (err) {
    console.error('Review session error:', err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

module.exports = router;
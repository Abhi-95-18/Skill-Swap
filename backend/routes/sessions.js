const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../db/database');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// Schedule session (deduct escrow token from learner)
router.post('/', authMiddleware, (req, res) => {
  const { matchId, scheduledAt, durationMinutes, skillName, notes, mentorId } = req.body;
  const db = getDb();

  const match = db.prepare('SELECT * FROM matches WHERE id = ? AND status = "accepted"').get(matchId);
  if (!match) return res.status(404).json({ error: 'Active match not found' });

  const learner = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (learner.tokens < 1) return res.status(400).json({ error: 'Insufficient tokens' });

  // Deduct escrow token
  db.prepare('UPDATE users SET tokens = tokens - 1 WHERE id = ?').run(req.user.id);

  const id = uuidv4();
  db.prepare('INSERT INTO sessions (id, match_id, learner_id, mentor_id, skill_name, scheduled_at, duration_minutes, notes, escrow_token) VALUES (?,?,?,?,?,?,?,?,1)')
    .run(id, matchId, req.user.id, mentorId, skillName, scheduledAt, durationMinutes || 60, notes || '');

  // Notify mentor
  const learnerUser = db.prepare('SELECT name FROM users WHERE id = ?').get(req.user.id);
  db.prepare('INSERT INTO notifications (id, user_id, type, title, message, link) VALUES (?,?,?,?,?,?)')
    .run(uuidv4(), mentorId, 'session_scheduled', 'Session Scheduled',
      `${learnerUser.name} scheduled a "${skillName}" session with you`, `/sessions`);

  res.json(db.prepare('SELECT * FROM sessions WHERE id = ?').get(id));
});

// Get my sessions
router.get('/', authMiddleware, (req, res) => {
  const db = getDb();
  const sessions = db.prepare(`
    SELECT s.*,
      ul.name as learner_name, ul.avatar_color as learner_color,
      um.name as mentor_name, um.avatar_color as mentor_color
    FROM sessions s
    JOIN users ul ON s.learner_id = ul.id
    JOIN users um ON s.mentor_id = um.id
    WHERE s.learner_id = ? OR s.mentor_id = ?
    ORDER BY s.scheduled_at ASC
  `).all(req.user.id, req.user.id);
  res.json(sessions);
});

// Complete session (release escrow to mentor)
router.put('/:id/complete', authMiddleware, (req, res) => {
  const db = getDb();
  const session = db.prepare('SELECT * FROM sessions WHERE id = ?').get(req.params.id);
  if (!session) return res.status(404).json({ error: 'Session not found' });
  if (session.learner_id !== req.user.id && session.mentor_id !== req.user.id)
    return res.status(403).json({ error: 'Not authorized' });

  db.prepare('UPDATE sessions SET status = "completed" WHERE id = ?').run(req.params.id);

  // Release escrow: give token to mentor
  if (session.escrow_token > 0) {
    db.prepare('UPDATE users SET tokens = tokens + 1 WHERE id = ?').run(session.mentor_id);
    db.prepare('UPDATE sessions SET escrow_token = 0 WHERE id = ?').run(req.params.id);
  }

  // Notify both parties to review
  const mentorName = db.prepare('SELECT name FROM users WHERE id = ?').get(session.mentor_id);
  const learnerName = db.prepare('SELECT name FROM users WHERE id = ?').get(session.learner_id);

  db.prepare('INSERT INTO notifications (id, user_id, type, title, message, link) VALUES (?,?,?,?,?,?)')
    .run(uuidv4(), session.learner_id, 'review_prompt', 'Leave a Review',
      `How was your session with ${mentorName.name}? Share your feedback!`, `/sessions`);
  db.prepare('INSERT INTO notifications (id, user_id, type, title, message, link) VALUES (?,?,?,?,?,?)')
    .run(uuidv4(), session.mentor_id, 'session_completed', 'Session Completed',
      `Session with ${learnerName.name} marked complete. Token transferred!`, `/sessions`);

  res.json({ success: true });
});

// Cancel session (return escrow to learner)
router.put('/:id/cancel', authMiddleware, (req, res) => {
  const db = getDb();
  const session = db.prepare('SELECT * FROM sessions WHERE id = ?').get(req.params.id);
  if (!session) return res.status(404).json({ error: 'Session not found' });

  db.prepare('UPDATE sessions SET status = "cancelled" WHERE id = ?').run(req.params.id);
  if (session.escrow_token > 0) {
    db.prepare('UPDATE users SET tokens = tokens + 1 WHERE id = ?').run(session.learner_id);
    db.prepare('UPDATE sessions SET escrow_token = 0 WHERE id = ?').run(req.params.id);
  }
  res.json({ success: true });
});

// Submit review
router.post('/:id/review', authMiddleware, (req, res) => {
  const { rating, comment } = req.body;
  const db = getDb();
  const session = db.prepare('SELECT * FROM sessions WHERE id = ? AND status = "completed"').get(req.params.id);
  if (!session) return res.status(404).json({ error: 'Completed session not found' });

  const revieweeId = req.user.id === session.learner_id ? session.mentor_id : session.learner_id;

  const existing = db.prepare('SELECT id FROM reviews WHERE session_id = ? AND reviewer_id = ?').get(req.params.id, req.user.id);
  if (existing) return res.status(409).json({ error: 'Already reviewed' });

  const id = uuidv4();
  db.prepare('INSERT INTO reviews (id, session_id, reviewer_id, reviewee_id, rating, comment) VALUES (?,?,?,?,?,?)')
    .run(id, req.params.id, req.user.id, revieweeId, rating, comment || '');

  // Update user rating
  const stats = db.prepare('SELECT AVG(rating) as avg, COUNT(*) as cnt FROM reviews WHERE reviewee_id = ?').get(revieweeId);
  db.prepare('UPDATE users SET rating = ?, rating_count = ? WHERE id = ?').run(stats.avg, stats.cnt, revieweeId);

  res.json({ success: true });
});

module.exports = router;

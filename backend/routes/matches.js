const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../db/database');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// Get intelligent matches for current user
router.get('/suggestions', authMiddleware, (req, res) => {
  const db = getDb();
  const mySkills = db.prepare('SELECT * FROM skills WHERE user_id = ?').all(req.user.id);
  const myOffers = mySkills.filter(s => s.type === 'offer').map(s => s.name.toLowerCase());
  const myWants = mySkills.filter(s => s.type === 'want').map(s => s.name.toLowerCase());

  // Find users whose offers match my wants AND whose wants match my offers
  const allOtherUsers = db.prepare(`
    SELECT DISTINCT u.id, u.name, u.bio, u.avatar_color, u.rating, u.rating_count, u.tokens
    FROM users u
    WHERE u.id != ?
    AND NOT EXISTS (
      SELECT 1 FROM matches m
      WHERE ((m.user1_id = ? AND m.user2_id = u.id) OR (m.user2_id = ? AND m.user1_id = u.id))
      AND m.status IN ('pending','accepted')
    )
  `).all(req.user.id, req.user.id, req.user.id);

  const suggestions = [];

  for (const user of allOtherUsers) {
    const theirSkills = db.prepare('SELECT * FROM skills WHERE user_id = ?').all(user.id);
    const theirOffers = theirSkills.filter(s => s.type === 'offer');
    const theirWants = theirSkills.filter(s => s.type === 'want').map(s => s.name.toLowerCase());

    // What they offer that I want
    const matchingOffers = theirOffers.filter(s => myWants.includes(s.name.toLowerCase()));
    // What I offer that they want
    const matchingWants = myOffers.filter(o => theirWants.includes(o));

    if (matchingOffers.length > 0 || matchingWants.length > 0) {
      const score = matchingOffers.length * 2 + matchingWants.length;
      suggestions.push({
        user,
        theirOffers: theirOffers,
        theirWants: theirSkills.filter(s => s.type === 'want'),
        matchingOffers,
        matchingWants,
        score
      });
    }
  }

  suggestions.sort((a, b) => b.score - a.score);
  res.json(suggestions.slice(0, 20));
});

// Send match request
router.post('/request', authMiddleware, (req, res) => {
  const { targetUserId, mySkillOffer, theirSkillOffer } = req.body;
  const db = getDb();

  const existing = db.prepare(`
    SELECT id FROM matches
    WHERE ((user1_id = ? AND user2_id = ?) OR (user1_id = ? AND user2_id = ?))
    AND status IN ('pending','accepted')
  `).get(req.user.id, targetUserId, targetUserId, req.user.id);
  if (existing) return res.status(409).json({ error: 'Match already exists' });

  const id = uuidv4();
  db.prepare('INSERT INTO matches (id, user1_id, user2_id, user1_skill_offer, user2_skill_offer) VALUES (?,?,?,?,?)')
    .run(id, req.user.id, targetUserId, mySkillOffer, theirSkillOffer);

  // Notification
  const sender = db.prepare('SELECT name FROM users WHERE id = ?').get(req.user.id);
  db.prepare('INSERT INTO notifications (id, user_id, type, title, message, link) VALUES (?,?,?,?,?,?)')
    .run(uuidv4(), targetUserId, 'match_request', 'New Match Request',
      `${sender.name} wants to swap skills with you!`, `/matches`);

  res.json(db.prepare('SELECT * FROM matches WHERE id = ?').get(id));
});

// Get my matches
router.get('/', authMiddleware, (req, res) => {
  const db = getDb();
  const matches = db.prepare(`
    SELECT m.*,
      u1.name as user1_name, u1.avatar_color as user1_color, u1.rating as user1_rating,
      u2.name as user2_name, u2.avatar_color as user2_color, u2.rating as user2_rating
    FROM matches m
    JOIN users u1 ON m.user1_id = u1.id
    JOIN users u2 ON m.user2_id = u2.id
    WHERE m.user1_id = ? OR m.user2_id = ?
    ORDER BY m.created_at DESC
  `).all(req.user.id, req.user.id);
  res.json(matches);
});

// Respond to match
router.put('/:id/respond', authMiddleware, (req, res) => {
  const { status } = req.body; // 'accepted' or 'rejected'
  const db = getDb();
  const match = db.prepare('SELECT * FROM matches WHERE id = ? AND user2_id = ?').get(req.params.id, req.user.id);
  if (!match) return res.status(404).json({ error: 'Match not found' });
  db.prepare('UPDATE matches SET status = ? WHERE id = ?').run(status, req.params.id);

  if (status === 'accepted') {
    const responder = db.prepare('SELECT name FROM users WHERE id = ?').get(req.user.id);
    db.prepare('INSERT INTO notifications (id, user_id, type, title, message, link) VALUES (?,?,?,?,?,?)')
      .run(uuidv4(), match.user1_id, 'match_accepted', 'Match Accepted!',
        `${responder.name} accepted your skill swap request!`, `/matches`);
  }

  res.json(db.prepare('SELECT * FROM matches WHERE id = ?').get(req.params.id));
});

module.exports = router;

const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../db/database');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// Get intelligent matches for current user
router.get('/suggestions', authMiddleware, async (req, res) => {
  try {
    const db = getDb();
    const mySkills = await db.all('SELECT * FROM skills WHERE user_id = $1', [req.user.id]);
    const myOffers = mySkills.filter(s => s.type === 'offer').map(s => s.name.toLowerCase());
    const myWants = mySkills.filter(s => s.type === 'want').map(s => s.name.toLowerCase());

    // Find users whose offers match my wants AND whose wants match my offers
    const allOtherUsers = await db.all(`
      SELECT DISTINCT u.id, u.name, u.bio, u.avatar_color, u.rating, u.rating_count, u.tokens
      FROM users u
      WHERE u.id != $1
      AND NOT EXISTS (
        SELECT 1 FROM matches m
        WHERE ((m.user1_id = $1 AND m.user2_id = u.id) OR (m.user2_id = $1 AND m.user1_id = u.id))
        AND m.status IN ('pending','accepted')
      )
    `, [req.user.id]);

    const suggestions = [];

    for (const user of allOtherUsers) {
      const theirSkills = await db.all('SELECT * FROM skills WHERE user_id = $1', [user.id]);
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
  } catch (err) {
    console.error('Match suggestions error:', err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

// Send match request
router.post('/request', authMiddleware, async (req, res) => {
  try {
    const { targetUserId, mySkillOffer, theirSkillOffer } = req.body;
    const db = getDb();

    const existing = await db.get(`
      SELECT id FROM matches
      WHERE ((user1_id = $1 AND user2_id = $2) OR (user1_id = $2 AND user2_id = $1))
      AND status IN ('pending','accepted')
    `, [req.user.id, targetUserId]);
    if (existing) return res.status(409).json({ error: 'Match already exists' });

    const id = uuidv4();
    await db.run(
      'INSERT INTO matches (id, user1_id, user2_id, user1_skill_offer, user2_skill_offer) VALUES ($1,$2,$3,$4,$5)',
      [id, req.user.id, targetUserId, mySkillOffer, theirSkillOffer]
    );

    // Notification
    const sender = await db.get('SELECT name FROM users WHERE id = $1', [req.user.id]);
    await db.run(
      'INSERT INTO notifications (id, user_id, type, title, message, link) VALUES ($1,$2,$3,$4,$5,$6)',
      [uuidv4(), targetUserId, 'match_request', 'New Match Request',
        `${sender.name} wants to swap skills with you!`, `/matches`]
    );

    res.json(await db.get('SELECT * FROM matches WHERE id = $1', [id]));
  } catch (err) {
    console.error('Send match request error:', err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

// Get my matches
router.get('/', authMiddleware, async (req, res) => {
  try {
    const db = getDb();
    const matches = await db.all(`
      SELECT m.*,
        u1.name as user1_name, u1.avatar_color as user1_color, u1.rating as user1_rating,
        u2.name as user2_name, u2.avatar_color as user2_color, u2.rating as user2_rating
      FROM matches m
      JOIN users u1 ON m.user1_id = u1.id
      JOIN users u2 ON m.user2_id = u2.id
      WHERE m.user1_id = $1 OR m.user2_id = $1
      ORDER BY m.created_at DESC
    `, [req.user.id]);
    res.json(matches);
  } catch (err) {
    console.error('Get matches error:', err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

// Respond to match
router.put('/:id/respond', authMiddleware, async (req, res) => {
  try {
    const { status } = req.body; // 'accepted' or 'rejected'
    const db = getDb();
    const match = await db.get('SELECT * FROM matches WHERE id = $1 AND user2_id = $2', [req.params.id, req.user.id]);
    if (!match) return res.status(404).json({ error: 'Match not found' });
    await db.run('UPDATE matches SET status = $1 WHERE id = $2', [status, req.params.id]);

    if (status === 'accepted') {
      const responder = await db.get('SELECT name FROM users WHERE id = $1', [req.user.id]);
      await db.run(
        'INSERT INTO notifications (id, user_id, type, title, message, link) VALUES ($1,$2,$3,$4,$5,$6)',
        [uuidv4(), match.user1_id, 'match_accepted', 'Match Accepted!',
          `${responder.name} accepted your skill swap request!`, `/matches`]
      );
    }

    res.json(await db.get('SELECT * FROM matches WHERE id = $1', [req.params.id]));
  } catch (err) {
    console.error('Respond to match error:', err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

module.exports = router;
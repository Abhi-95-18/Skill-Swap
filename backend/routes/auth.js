const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { getDb } = require('../db/database');
const { authMiddleware, JWT_SECRET } = require('../middleware/auth');

const router = express.Router();

function signToken(userId) {
  return jwt.sign({ id: userId, userId }, JWT_SECRET, { expiresIn: '7d' });
}

router.get('/me', authMiddleware, async (req, res) => {
  try {
    const db = getDb();
    const user = await db.get(
      'SELECT id, name, email, bio, avatar_color, rating, rating_count, tokens, created_at FROM users WHERE id = $1',
      [req.user.id]
    );
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(user);
  } catch (err) {
    console.error('Get me error:', err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

router.put('/me', authMiddleware, async (req, res) => {
  try {
    const { name, bio, avatar_color } = req.body;
    const db = getDb();
    await db.run(
      'UPDATE users SET name = COALESCE($1, name), bio = COALESCE($2, bio), avatar_color = COALESCE($3, avatar_color) WHERE id = $4',
      [name, bio, avatar_color, req.user.id]
    );
    const updated = await db.get(
      'SELECT id, name, email, bio, avatar_color, rating, rating_count, tokens, created_at FROM users WHERE id = $1',
      [req.user.id]
    );
    res.json(updated);
  } catch (err) {
    console.error('Update me error:', err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

router.post('/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required' });
    }

    const db = getDb();

    const existing = await db.get('SELECT id FROM users WHERE email = $1', [email]);
    if (existing) {
      return res.status(400).json({ error: 'Email already registered' });
    }

    const password_hash = await bcrypt.hash(password, 10);
    const id = crypto.randomUUID();

    await db.run(
      'INSERT INTO users (id, name, email, password_hash) VALUES ($1, $2, $3, $4)',
      [id, name, email, password_hash]
    );

    res.json({ token: signToken(id), user: { id, name, email } });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Something went wrong during registration' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const db = getDb();

    const user = await db.get('SELECT * FROM users WHERE email = $1', [email]);
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    res.json({ token: signToken(user.id), user: { id: user.id, name: user.name, email: user.email } });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Something went wrong during login' });
  }
});

module.exports = router;

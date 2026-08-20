require('dotenv').config();

const express = require('express');
const cors = require('cors');
const http = require('http');
const path = require('path');
const WebSocket = require('ws');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { initDb, getDb } = require('./db/database');
const { JWT_SECRET } = require('./middleware/auth');

const app = express();
const server = http.createServer(app);

// ─── WebSocket ────────────────────────────────────────────────────────────────
const wss = new WebSocket.Server({ server, path: '/ws' });
const clients = new Map(); // userId -> Set<ws>

wss.on('connection', (ws, req) => {
  const url = new URL(req.url, 'http://localhost');
  const token = url.searchParams.get('token');
  let userId = null;

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    userId = decoded.id;
    if (!clients.has(userId)) clients.set(userId, new Set());
    clients.get(userId).add(ws);
    ws.send(JSON.stringify({ type: 'connected', userId }));
  } catch {
    ws.close(1008, 'Invalid token');
    return;
  }

  ws.on('message', async (data) => {
    try {
      const msg = JSON.parse(data);
      const db = getDb();

      if (msg.type === 'chat') {
        const match = await db.get(
          "SELECT * FROM matches WHERE id = $1 AND (user1_id = $2 OR user2_id = $2) AND status = 'accepted'",
          [msg.matchId, userId]
        );
        if (!match) return;

        const id = uuidv4();
        await db.run(
          'INSERT INTO messages (id, match_id, sender_id, content) VALUES ($1,$2,$3,$4)',
          [id, msg.matchId, userId, msg.content]
        );
        const saved = await db.get(
          'SELECT m.*, u.name as sender_name, u.avatar_color as sender_color FROM messages m JOIN users u ON m.sender_id = u.id WHERE m.id = $1',
          [id]
        );

        const recipientId = match.user1_id === userId ? match.user2_id : match.user1_id;
        const payload = JSON.stringify({ type: 'chat', message: saved, matchId: msg.matchId });

        clients.get(userId)?.forEach(c => c.readyState === WebSocket.OPEN && c.send(payload));
        clients.get(recipientId)?.forEach(c => c.readyState === WebSocket.OPEN && c.send(payload));

      } else if (msg.type === 'typing') {
        const match = await getDb().get('SELECT * FROM matches WHERE id = $1', [msg.matchId]);
        if (!match) return;
        const recipientId = match.user1_id === userId ? match.user2_id : match.user1_id;
        clients.get(recipientId)?.forEach(c => c.readyState === WebSocket.OPEN &&
          c.send(JSON.stringify({ type: 'typing', userId, matchId: msg.matchId })));

      } else if (msg.type === 'ping') {
        ws.send(JSON.stringify({ type: 'pong' }));
      }
    } catch (e) { console.error('WS error:', e.message); }
  });

  ws.on('close', () => {
    if (userId && clients.has(userId)) {
      clients.get(userId).delete(ws);
      if (clients.get(userId).size === 0) clients.delete(userId);
    }
  });
});

const fs = require('fs');

// ─── Middleware ───────────────────────────────────────────────────────────────
const allowedOrigins = [
  process.env.CLIENT_URL,
  "http://localhost:3000",
  "http://127.0.0.1:3000",
].filter(Boolean);

app.use(cors({
  origin: (origin, cb) => {
    // Allow requests with no origin (e.g. curl, Postman), allowedOrigins, or any Vercel domain
    if (!origin || allowedOrigins.includes(origin) || origin.endsWith('.vercel.app')) {
      return cb(null, true);
    }
    cb(new Error(`CORS blocked: ${origin}`));
  },
  credentials: true
}));
app.use(express.json());

// ─── Routes ───────────────────────────────────────────────────────────────────
app.use('/api/auth', require('./routes/auth'));
app.use('/api/skills', require('./routes/skills'));
app.use('/api/matches', require('./routes/matches'));
app.use('/api/sessions', require('./routes/sessions'));
app.use('/api', require('./routes/messages'));

// ─── Stats (public) ───────────────────────────────────────────────────────────
app.get('/api/stats', async (_req, res) => {
  try {
    const db = getDb();
    const [users, sessions, skills, matches] = await Promise.all([
      db.get('SELECT COUNT(*) as count FROM users'),
      db.get("SELECT COUNT(*) as count FROM sessions WHERE status = 'completed'"),
      db.get('SELECT COUNT(*) as count FROM skills'),
      db.get("SELECT COUNT(*) as count FROM matches WHERE status = 'accepted'"),
    ]);
    res.json({
      users: Number(users.count),
      sessions: Number(sessions.count),
      skills: Number(skills.count),
      matches: Number(matches.count),
    });
  } catch (e) {
    console.error('Stats error:', e);
    res.status(500).json({ error: e.message });
  }
});

app.get('/health', (_req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));

// ─── Serve React Frontend in Production (if built alongside backend) ──────────
const buildPath = path.join(__dirname, '..', 'frontend', 'build');
if (fs.existsSync(path.join(buildPath, 'index.html'))) {
  app.use(express.static(buildPath));
  app.get('*', (_req, res) => res.sendFile(path.join(buildPath, 'index.html')));
} else {
  app.get('/', (_req, res) => {
    res.json({
      message: 'SkillSwap API is running! 🚀',
      health: '/health',
      stats: '/api/stats'
    });
  });
}

// ─── Boot ─────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;

(async () => {
  await initDb();
  server.listen(PORT, () => console.log(`SkillSwap server running on port ${PORT}`));
})();

module.exports = { clients };
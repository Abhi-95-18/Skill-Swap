# Skill-Swap
A platform that connects people to exchange skills, learn from each other, and grow together through collaboration. Users can teach what they know and learn what they need in a community-driven environment.
---

## 🌟 Features

| Feature | Details |
|---|---|
| **Smart Matching Engine** | Automatically pairs users based on mutual skill interests |
| **Token Economy** | Virtual token system — no real money, just fair exchanges |
| **Escrow System** | Tokens held securely until sessions are completed |
| **Real-time Chat** | WebSocket-powered messaging between matched users |
| **Session Scheduling** | Book learning sessions with date, time, and duration |
| **Reviews & Ratings** | Transparent feedback system after every session |
| **Notifications** | Live push notifications for matches, sessions, messages |
| **Skill Discovery** | Browse all offered skills by category and search |

---

## 🛠 Tech Stack

**Backend:**
- Node.js + Express
- SQLite (via better-sqlite3) — zero-config, file-based database
- WebSockets (ws) — real-time messaging
- JWT Authentication
- bcryptjs password hashing

**Frontend:**
- React 18 + React Router v6
- Axios for API calls
- Custom CSS Design System (dark mode, CSS variables)
- Google Fonts: Syne + DM Sans

---

## 🚀 Quick Start

### Prerequisites
- Node.js v16 or higher
- npm v8+

### 1. Install dependencies

```bash
# Install everything at once
npm run install:all

# Or separately:
cd backend && npm install
cd ../frontend && npm install
```

### 2. Configure environment (optional)

```bash
cp backend/.env.example backend/.env
# Edit backend/.env and set JWT_SECRET
```

### 3. Start development servers

**Option A: Start both together (recommended)**
```bash
npm install          # Install concurrently
npm run dev          # Starts backend (port 5000) + frontend (port 3000)
```

**Option B: Start separately**
```bash
# Terminal 1 - Backend
cd backend && npm run dev

# Terminal 2 - Frontend
cd frontend && npm start
```

### 4. Open the app
Visit **http://localhost:3000** in your browser.

---

## 📁 Project Structure

```
skillswap/
├── backend/
│   ├── db/
│   │   └── database.js        # SQLite schema & connection
│   ├── middleware/
│   │   └── auth.js            # JWT middleware
│   ├── routes/
│   │   ├── auth.js            # Register, login, profile
│   │   ├── skills.js          # CRUD skills, browse
│   │   ├── matches.js         # Matching engine, requests
│   │   ├── sessions.js        # Schedule, escrow, reviews
│   │   └── messages.js        # Chat, notifications, user search
│   └── server.js              # Express app + WebSocket server
│
├── frontend/
│   ├── public/
│   │   └── index.html
│   └── src/
│       ├── context/
│       │   ├── AuthContext.js  # Auth state + API instance
│       │   └── WSContext.js    # WebSocket connection
│       ├── components/
│       │   └── Layout.js       # Sidebar + topbar layout
│       ├── pages/
│       │   ├── LoginPage.js
│       │   ├── RegisterPage.js
│       │   ├── DashboardPage.js
│       │   ├── DiscoverPage.js  # Smart matches + skill browse
│       │   ├── MatchesPage.js   # Accept/reject matches
│       │   ├── SessionsPage.js  # Schedule, escrow, complete
│       │   ├── ProfilePage.js   # Skills management
│       │   ├── UserProfilePage.js
│       │   └── ChatPage.js      # Real-time messaging
│       ├── App.js
│       ├── index.js
│       └── index.css            # Design system
│
└── package.json                 # Root scripts
```

---

## 🎯 How It Works

### Token Economy
- Every new user starts with **10 tokens**
- Scheduling a learning session **costs 1 token** (held in escrow)
- When a session is **marked complete**, the token is **released to the mentor**
- If a session is **cancelled**, the learner's token is **refunded**

### Matching Algorithm
1. Users add skills they **offer** (can teach) and **want** (want to learn)
2. The engine finds users where:
   - Their offers match YOUR wants
   - YOUR offers match THEIR wants
3. Matches are scored by overlap strength and sorted by relevance

### Session Flow
```
Match → Accept → Schedule (escrow token) → Session → Mark Complete → Token Released → Review
```

---

## 🔐 API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/auth/register` | Register new user |
| POST | `/api/auth/login` | Login |
| GET | `/api/auth/me` | Get current user |
| PUT | `/api/auth/me` | Update profile |
| GET/POST | `/api/skills/mine` | My skills |
| GET | `/api/skills/browse` | Discover skills |
| GET | `/api/matches/suggestions` | Smart matches |
| POST | `/api/matches/request` | Send match request |
| GET | `/api/matches` | All my matches |
| PUT | `/api/matches/:id/respond` | Accept/reject match |
| POST | `/api/sessions` | Schedule session |
| PUT | `/api/sessions/:id/complete` | Complete + release escrow |
| POST | `/api/sessions/:id/review` | Leave review |
| GET | `/api/messages/:matchId` | Get chat messages |
| GET | `/api/notifications/all` | Get notifications |

### WebSocket Events
| Event | Direction | Description |
|-------|-----------|-------------|
| `chat` | Both | Send/receive chat message |
| `typing` | Both | Typing indicator |
| `notification` | Server→Client | Push notification |

---

## 🚢 Production Deployment

### Backend
```bash
cd backend
NODE_ENV=production JWT_SECRET=your_secret node server.js
```

### Frontend
```bash
cd frontend
npm run build
# Serve the build/ folder with nginx or any static server
```

### Nginx Config (example)
```nginx
server {
    listen 80;
    server_name yourdomain.com;

    location /api { proxy_pass http://localhost:5000; }
    location /ws  {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
    location / {
        root /path/to/frontend/build;
        try_files $uri /index.html;
    }
}
```

---

## 🎨 Design System

The UI uses a dark-mode design system with CSS variables:
- **Primary**: `#7c6af7` (purple)
- **Accent**: `#f97316` (orange)
- **Fonts**: Syne (display) + DM Sans (body)
- **Background layers**: `#0a0a0f` → `#111118` → `#18181f` → `#222230`

---

## 📄 License

MIT License — free to use, modify, and distribute.

Built for the SkillSwap project. Democratizing education through peer-to-peer skill exchange.

---

## 🗄 Database Notes

The backend ships with **two SQLite options**:

| Library | How to use | Notes |
|---------|-----------|-------|
| **sql.js** (default) | Works out of the box — pure JavaScript, zero native compilation | Data persisted to `skillswap.db` via periodic flush |
| **better-sqlite3** (optional upgrade) | Faster, fully synchronous; requires `node-gyp` build tools | Replace `db/database.js` with the better-sqlite3 variant if you want max performance |

To switch to `better-sqlite3` on a machine that has build tools:
```bash
cd backend
npm install better-sqlite3
# Then update db/database.js to use the better-sqlite3 API (synchronous require)
```

The `sql.js` default works on any machine without extra setup — perfect for development and moderate production loads.

# CodeRoom — Real-Time Collaborative Coding Platform

CodeRoom is a full-stack real-time collaborative coding and technical interview platform. It combines the collaborative editing experience of **Google Docs**, the developer ergonomics of **VS Code**, and the live communication of **Google Meet** into a single private, link-sharable interview room.

---

## Why This Project Exists (Problem & Motive)

During remote technical interviews and pair-programming sessions, interviewers and candidates typically juggle **three disconnected tools**:
1. A video call app (Zoom / Google Meet) for audio and video.
2. A plain text pad or shared document for writing code without syntax highlighting or indentation.
3. A separate IDE or online compiler to run and test solutions.

Switching between tabs breaks focus, plain text editors hurt coding speed, and screen-sharing prevents both participants from editing together.

**CodeRoom solves this** by unifying:
- **Conflict-Free Real-Time Editing (Yjs CRDT + Monaco Editor)** so multiple people can type simultaneously on the same file without overwriting each other's changes.
- **Live Cursor & Participant Presence** so everyone sees where others are typing in real time.
- **Peer-to-Peer Video & Audio (WebRTC)** built directly into the room.
- **Instant Code Execution** using **Web Workers** for JavaScript and local/sandboxed runtimes for **Python, TypeScript, Java, and C++** with `stdin` support.
- **Persistent Interview Rooms & History (MongoDB Atlas + JWT Auth)** so rooms, code snapshots, and user accounts persist across sessions while still allowing frictionless guest joining via invite link.

---

## Features Implemented

1. **Interview Rooms & Invite Links**
   - Create private rooms with a custom title and default programming language.
   - Share a single room URL (`/room/:roomId`) or Room ID so candidates can join immediately.
2. **Real-Time Shared Code Editor & Live Cursors**
   - VS Code-style **Monaco Editor** (`vs-dark` theme).
   - **Yjs CRDT** synchronization over **Socket.IO** (`y-monaco` + `y-protocols/awareness`) with colored remote cursors, selections, and floating name labels.
   - Real-time language switching synced across all participants and auto-persisted to MongoDB.
3. **Browser-Side & Multi-Language Code Execution**
   - **JavaScript** executes in an isolated **Web Worker** (`codeRunner.worker.js`) on a background thread with a 5-second infinite-loop timeout and manual **Stop** button.
   - **Python, TypeScript, Java, and C++** execute via `POST /api/execute` with **Standard Input (`stdin`)** support, compile/run error reporting, and a 5-second run timeout (10s compile timeout).
4. **Peer-to-Peer Video & Audio Chat (WebRTC)**
   - Join/leave audio & video calls inside the room using WebRTC + Socket.IO signaling.
   - Mute/unmute microphone, toggle camera on/off, and sync camera state in real time so remote participants see an avatar placeholder when a camera is off.
5. **Real-Time Room Chat**
   - Dedicated **Chat** tab alongside the **Console** tab with unread message badges, sender colors, timestamps, and chat history for newly joined participants.
6. **User Accounts (JWT) & Interview History**
   - Optional registration and login (`/auth`) using `bcryptjs` password hashing and JWT tokens.
   - Logged-in users see **My Interview Rooms** on the home lobby to reopen or delete past rooms. Guest users can still create and join rooms without signing in.

---

## Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React 18, Vite, React Router | SPA UI and routing |
| **Code Editor** | `@monaco-editor/react`, `monaco-editor` | VS Code-style editor |
| **CRDT Sync** | `yjs`, `y-monaco`, `y-protocols` | Conflict-free collaborative editing & cursor awareness |
| **Real-Time** | `socket.io`, `socket.io-client` | Room sync, presence, chat, and WebRTC signaling |
| **Video/Audio** | WebRTC (`RTCPeerConnection`) | Peer-to-peer audio and video streaming |
| **JS Execution** | Web Workers | Non-blocking browser-side JavaScript execution |
| **Backend** | Node.js, Express | REST APIs and multi-language execution |
| **Database** | MongoDB Atlas, Mongoose | Persistent storage for rooms and users (with in-memory fallback) |
| **Auth** | `bcryptjs`, `jsonwebtoken` | Password hashing and JWT authentication |

---

## Project Structure

```text
collab-code-platform/
├── client/
│   ├── src/
│   │   ├── components/
│   │   │   ├── ChatPanel.jsx        # Real-time room chat UI
│   │   │   ├── OutputPanel.jsx      # Console output & stdin panel
│   │   │   └── VideoCallPanel.jsx   # WebRTC video tiles & media controls
│   │   ├── context/
│   │   │   └── AuthContext.jsx      # JWT auth state provider
│   │   ├── hooks/
│   │   │   ├── useCodeRunner.js     # Web Worker (JS) + API (Py/TS/Java/C++) runner
│   │   │   ├── useCollabEditor.js   # Yjs + MonacoBinding + Socket.IO + chat
│   │   │   └── useWebRTC.js         # Peer connections & media state sync
│   │   ├── pages/
│   │   │   ├── AuthPage.jsx         # Sign In / Register page
│   │   │   ├── HomePage.jsx         # Lobby (create/join room + room history)
│   │   │   └── RoomPage.jsx         # Collaborative interview workspace
│   │   ├── services/
│   │   │   └── api.js               # REST API client
│   │   ├── workers/
│   │   │   └── codeRunner.worker.js # Isolated JS execution worker
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   └── vite.config.js
└── server/
    ├── src/
    │   ├── config/
    │   │   └── db.js                # MongoDB Atlas connection + in-memory fallback
    │   ├── middleware/
    │   │   └── auth.js              # requireAuth & optionalAuth JWT middleware
    │   ├── models/
    │   │   ├── Room.js              # Room Mongoose schema
    │   │   └── User.js              # User Mongoose schema
    │   ├── repositories/
    │   │   ├── roomRepository.js    # Room CRUD (MongoDB + in-memory fallback)
    │   │   └── userRepository.js    # User CRUD (MongoDB + in-memory fallback)
    │   ├── routes/
    │   │   ├── auth.js              # /api/auth/*
    │   │   ├── execute.js           # /api/execute
    │   │   └── rooms.js             # /api/rooms/*
    │   ├── socket/
    │   │   └── collabSocket.js      # Yjs sync, chat, & WebRTC signaling
    │   ├── app.js
    │   └── index.js
    ├── tests/
    │   ├── auth.test.js
    │   ├── collabSocket.test.js
    │   ├── execute.test.js
    │   └── rooms.test.js
    └── .env.example
```

---

## How to Run Locally

### Prerequisites
- **Node.js** v20+ (v24 recommended for native TypeScript execution)
- **MongoDB Atlas** URI (optional — if omitted, the server automatically runs with in-memory storage)
- **Local Language Runtimes** (optional, for multi-language execution):
  - `python` on `PATH` for Python
  - `javac` and `java` on `PATH` for Java
  - `g++` on `PATH` for C++
  - `node` for TypeScript

### 1. Configure the Backend (`server/.env`)
Copy `server/.env.example` to `server/.env` and fill in your values:

```env
PORT=5000
CLIENT_ORIGIN=http://localhost:5173
JWT_SECRET=replace-with-a-long-random-secret
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/collab-code?retryWrites=true&w=majority
```


### 2. Install Dependencies

```powershell
cd server
npm install

cd ../client
npm install
```

### 3. Start the Backend and Frontend

Terminal 1 (Backend on `http://localhost:5000`):
```powershell
cd server
npm run dev
```

Terminal 2 (Frontend on `http://localhost:5173`):
```powershell
cd client
npm run dev
```

### 4. Access the App
1. Open `http://localhost:5173` in your browser.
2. **(Optional)** Click **Sign In / Register** to create an account so your rooms are saved under **My Interview Rooms**.
3. Click **Create & Enter Room**, then click **Copy Invite Link** and open the link in a second browser tab (or incognito window) to test real-time editing, live cursors, chat, and WebRTC video/audio.

---

## Running Tests & Production Build

Run all backend tests (Auth, Rooms API, Yjs + Socket.IO + WebRTC signaling + Chat, Multi-Language Execution):
```powershell
cd server
npm test
```

Build the frontend for production:
```powershell
cd client
npm run build
```

---

## REST API & Socket.IO Reference

### REST Endpoints
- `GET /api/health` — Server status and active storage mode (`mongodb` or `in-memory`).
- `POST /api/auth/register` — Register a new user account.
- `POST /api/auth/login` — Sign in and receive a JWT token.
- `GET /api/auth/me` — Fetch the authenticated user profile.
- `GET /api/rooms` — List rooms created by the authenticated user.
- `POST /api/rooms` — Create a new interview room.
- `GET /api/rooms/:roomId` — Fetch room details and saved code.
- `PATCH /api/rooms/:roomId` — Update room title, language, or code.
- `DELETE /api/rooms/:roomId` — Delete a room owned by the authenticated user.
- `POST /api/execute` — Execute `python`, `typescript`, `java`, or `cpp` code with optional `stdin`.

### Socket.IO Events
- `join-room`, `yjs-sync-state`, `yjs-update`, `awareness-update`, `room-users`, `language-change`
- `chat-history`, `chat-message`
- `webrtc-join`, `webrtc-peer-joined`, `webrtc-offer`, `webrtc-answer`, `webrtc-ice-candidate`, `webrtc-media-state`, `webrtc-leave`, `webrtc-peer-left`

---

## Production & Security Notes
- **Code Execution Sandboxing:** Browser Web Workers and local child-process execution are suitable for local development and demos. For public multi-tenant production hosting, run untrusted user code inside isolated containers (e.g., self-hosted Piston or Docker with strict CPU/memory/network limits) by setting `PISTON_API_URL` in `server/.env`.
- **Secrets:** Never commit `server/.env` to version control. Use a strong random `JWT_SECRET` and rotate database credentials before deploying.

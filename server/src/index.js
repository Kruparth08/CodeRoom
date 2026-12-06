import 'dotenv/config';
import http from 'node:http';
import { createApp } from './app.js';
import { connectDatabase } from './config/db.js';
import { attachCollabSocket } from './socket/collabSocket.js';

const PORT = process.env.PORT || 5000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

async function start() {
  await connectDatabase();
  const app = createApp();
  const server = http.createServer(app);

  attachCollabSocket(server, CLIENT_ORIGIN);

  server.listen(PORT, () => {
    console.log(`[Server] Listening on http://localhost:${PORT}`);
  });
}

start();

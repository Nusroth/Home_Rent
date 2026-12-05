// Local API server. `npm run dev` starts this on port 3001 and Vite proxies /api to it.
// `npm start` after `npm run build` also serves the built website from ./dist.
import express from 'express';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import app from './app.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const server = express();
server.use(app);
if (existsSync(dist)) {
  server.use(express.static(dist));
  server.get(/^(?!\/api).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
}
const port = process.env.PORT || 3001;
server.listen(port, () => console.log(`HRMS API on http://localhost:${port}`));

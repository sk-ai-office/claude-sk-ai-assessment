import http from 'node:http';
import {readFileSync, existsSync, statSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve, extname, sep} from 'node:path';
import {createMemoryRepository, createPostgresRepository} from './repository.js';
import {createHandler} from './handler.js';
import {explainQuestion} from './assistant.js';
import {getGuidance} from './guidance.js';

const root = fileURLToPath(new URL('../dist/', import.meta.url));
const repository = process.env.DATABASE_URL ? createPostgresRepository() : createMemoryRepository();
const api = createHandler({repository, assistant: process.env.AI_HELP_ENABLED === 'true' ? explainQuestion : null, guidance: getGuidance});
const types = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.pdf': 'application/pdf', '.mp4': 'video/mp4', '.txt': 'text/plain; charset=utf-8'};
const server = http.createServer(async (req, res) => {
  if (req.url.startsWith('/api/')) return api(req, res);
  try {
    const path = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
    if (path !== resolve(root) && !path.startsWith(resolve(root) + sep)) { res.writeHead(404); return res.end(); }
    const folderIndex = existsSync(path) && statSync(path).isDirectory() && existsSync(resolve(path, 'index.html')) ? resolve(path, 'index.html') : null;
    const file = folderIndex || (existsSync(path) && statSync(path).isFile() ? path : resolve(root, 'index.html'));
    res.writeHead(200, {'Content-Type': types[extname(file)] || 'application/octet-stream', 'X-Frame-Options': 'SAMEORIGIN', 'Content-Security-Policy': "frame-ancestors 'self'"});
    res.end(readFileSync(file));
  } catch { res.writeHead(404); res.end('Build the app before opening this page.'); }
});
const port = Number(process.env.CHILDCARE_PORT || 4185);
server.listen(port, '127.0.0.1', () => console.log(`Childcare Journey: http://127.0.0.1:${port} (${process.env.DATABASE_URL ? 'hosted database' : 'temporary local records'})`));

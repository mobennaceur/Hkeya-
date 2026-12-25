/**
 * Sert la version installable à une adresse fixe et écrit ce qu'on lui demande :
 *   node tests/web/servir.mjs 4680                          puis http://localhost:4680/Hkeya-/
 *   node tests/web/servir.mjs 4680 cle.pem certificat.pem   puis https://localhost:4680/Hkeya-/
 */
import { readFileSync } from 'node:fs';

import { servePages } from './navigateur.mjs';

const [port, key, cert] = process.argv.slice(2);
const tls = key && cert ? { key: readFileSync(key), cert: readFileSync(cert) } : undefined;
const { url, server } = await servePages(undefined, Number(port ?? 4680), tls);
console.log(`${url.replace('http://127.0.0.1', `${tls ? 'https' : 'http'}://localhost`)}/`);
server.on('request', (req, res) => {
  const from = /sw\.js$/.test(req.headers.referer ?? '') ? 'réserve' : 'page';
  res.on('finish', () => console.log(new Date().toISOString().slice(11, 19), res.statusCode, from, req.url));
});

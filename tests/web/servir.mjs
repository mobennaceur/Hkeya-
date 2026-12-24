/** Sert la version installable à une adresse fixe : node tests/web/servir.mjs 4680, puis http://localhost:4680/Hkeya-/ */
import { servePages } from './navigateur.mjs';

const { url } = await servePages(undefined, Number(process.argv[2] ?? 4680));
console.log(`${url}/`);

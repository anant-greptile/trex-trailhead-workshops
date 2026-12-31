import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { app } from './app.js';
import { openDatabase } from './database.js';
import { frame, heading, link, Problem } from './ui.js';

let store;
try {
  store = openDatabase(app);
} catch (error) {
  console.error(`Setup required. ${error.message} ${app.setupHelp}`);
  process.exit(1);
}
try {
  await app.checkStartup?.(store.fixtures);
} catch (error) {
  console.error(`Startup blocked. ${error.message}`);
  process.exit(1);
}

const styles = new Map(await Promise.all(['/styles.css', '/theme.css'].map(async path => [
  path, await readFile(new URL(`.${path}`, import.meta.url)),
])));

function send(response, status, content, type = 'text/html; charset=utf-8') {
  response.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  response.end(content);
}

async function readFields(request) {
  request.setEncoding('utf8');
  let raw = '';
  for await (const chunk of request) {
    raw += chunk;
    if (raw.length > 12_000) throw new Problem('This form is too large.', 413);
  }
  return new URLSearchParams(raw);
}

function returnPath(fields) {
  const path = fields?.get('_return') ?? '/';
  return /^\/(?!\/)[a-z0-9/?=&%-]*$/i.test(path) ? path : '/';
}

function render(response, session, path, status = 200, error, fields) {
  const url = new URL(path, 'http://demo.test');
  const page = app.view({ path: url.pathname, query: url.searchParams, state: session.state, fixtures: store.fixtures, fields }) ?? {
    title: 'Page unavailable',
    html: heading('Page unavailable', 'Open the workspace to continue.', link('/', 'Go home')),
    status: 404,
  };
  send(response, status === 200 ? page.status ?? 200 : status, frame(app, session.state, url.pathname, page, error));
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url, 'http://demo.test');
  if (request.method === 'GET' && styles.has(url.pathname)) return send(response, 200, styles.get(url.pathname), 'text/css; charset=utf-8');
  if (request.method === 'GET' && url.pathname === '/healthz') return send(response, 200, 'ready', 'text/plain');
  if (request.method === 'GET' && url.pathname === '/favicon.ico') return send(response, 204, '');

  const cookie = `trex_${app.slug.replaceAll('-', '_')}`;
  const existing = request.headers.cookie?.split(';').map(value => value.trim())
    .find(value => value.startsWith(`${cookie}=`))?.slice(cookie.length + 1);
  const id = existing && /^[a-f0-9-]{36}$/.test(existing) ? existing : randomUUID();
  if (id !== existing) response.setHeader('Set-Cookie', `${cookie}=${id}; Path=/; HttpOnly; SameSite=Lax`);

  let fields;
  try {
    const session = store.load(id);
    if (request.method === 'GET') return render(response, session, url.pathname + url.search);
    if (request.method !== 'POST' || !url.pathname.startsWith('/actions/')) {
      return send(response, 405, 'Method unavailable', 'text/plain');
    }

    fields = await readFields(request);
    const action = url.pathname.slice('/actions/'.length);
    if (action === 'reset') session.state = structuredClone(store.fixtures.initial);
    const destination = action === 'reset'
      ? '/'
      : await app.act({ action, state: session.state, fixtures: store.fixtures, fields });
    if (!store.save(id, session)) throw new Problem('The workspace changed while you were editing. Try again.', 409);
    response.writeHead(303, { Location: destination });
    response.end();
  } catch (error) {
    if (error instanceof Problem) {
      return render(response, store.load(id), returnPath(fields), error.status, error.message, fields);
    }
    console.error(error);
    return send(response, 500, 'The demo hit an unexpected error.', 'text/plain');
  }
});

const host = process.env.HOST ?? '127.0.0.1';
const port = Number(process.env.PORT ?? app.port);
server.on('error', error => {
  console.error(`Could not start ${app.name}. ${error.message}`);
  process.exit(1);
});
server.listen(port, host, () => console.log(`${app.name} ready at http://${host}:${server.address().port} (fixtures: ${store.fixtures.pack})`));

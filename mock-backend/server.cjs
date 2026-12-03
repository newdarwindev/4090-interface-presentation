'use strict';
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');

const pages = path.join(__dirname, '..', 'pages');
const idPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const sessionPattern = /^[A-Za-z0-9-]{1,50}$/;
const loopback = '127.0.0.1';

function normalizeCatalog(raw) {
  const rows = Array.isArray(raw) ? raw : raw?.interfaces;
  if (!Array.isArray(rows) || rows.length === 0) throw Error('Fixture catalog must contain interfaces');
  const apps = new Map();
  for (const row of rows) {
    const { id, title, steps } = Array.isArray(row)
      ? { id: row[0], title: row[1], steps: row.slice(3) }
      : row;
    if (typeof id !== 'string' || !idPattern.test(id) || apps.has(id) ||
        typeof title !== 'string' || !title.trim() || !Array.isArray(steps) ||
        steps.length === 0 || steps.length > 30 ||
        steps.some(step => typeof step !== 'string' || !step.trim())) {
      throw Error('Invalid or duplicate fixture interface');
    }
    // Intentionally omit metadata and original-reference paths from the API.
    apps.set(id, Object.freeze({id, title, steps: Object.freeze([...steps])}));
  }
  return apps;
}

const initial = () => ({step:0, seq:0, events:[]});
function response(res, status, payload, type='application/json; charset=utf-8') {
  res.writeHead(status, {
    'Content-Type':type,
    'Cache-Control':'no-store',
    'X-Content-Type-Options':'nosniff',
    'Referrer-Policy':'no-referrer'
  });
  res.end(type.startsWith('application/json') ? JSON.stringify(payload) : payload);
}

function createHandler(catalog, {pagesRoot = pages, maxSessions = 256} = {}) {
  const apps = normalizeCatalog(catalog);
  if (!Number.isInteger(maxSessions) || maxSessions < 1) throw Error('Invalid session capacity');
  const states = new Map();
  const assets = new Map([
    ['/', ['index.html', 'text/html; charset=utf-8']],
    ['/index.html', ['index.html', 'text/html; charset=utf-8']],
    ['/engine.mjs', ['engine.mjs', 'text/javascript; charset=utf-8']],
    ['/presentation.mjs', ['presentation.mjs', 'text/javascript; charset=utf-8']],
    ['/style.css', ['style.css', 'text/css; charset=utf-8']],
    ['/fixtures/interfaces.json', ['fixtures/interfaces.json', 'application/json; charset=utf-8']],
    ['/fixtures/grounding.json', ['fixtures/grounding.json', 'application/json; charset=utf-8']]
  ]);

  return async (req,res) => {
    const host = req.headers.host;
    const expected = loopback + ':' + req.socket.localPort;
    if (host !== expected || (req.headers.origin && req.headers.origin !== 'http://' + expected) ||
        req.headers['sec-fetch-site'] === 'cross-site') {
      return response(res, 403, {error:'loopback origin required'});
    }
    if (!req.url?.startsWith('/') || req.url.startsWith('//')) return response(res,400,{error:'bad URL'});
    const url = new URL(req.url, 'http://' + expected);
    const reference = /^\/reference\/([a-z0-9-]+)\.(webp|svg)$/.exec(url.pathname);
    const asset = assets.get(url.pathname) ?? (reference && apps.has(reference[1]) &&
      [url.pathname.slice(1), reference[2]==='webp'?'image/webp':'image/svg+xml']);
    if (req.method === 'GET' && asset) {
      try {
        const [file,type] = asset;
        const bytes = await fs.readFile(path.join(pagesRoot,file));
        return response(res,200,type.startsWith('application/json') ? JSON.parse(bytes.toString('utf8')) : bytes,type);
      } catch {
        return response(res,404,{error:'missing public asset'});
      }
    }
    if (req.method === 'GET' && url.pathname === '/api/catalog') return response(res, 200, [...apps.values()]);
    const match = /^\/api\/([a-z0-9-]+)(?:\/(step|reset))?$/.exec(url.pathname);
    const app = match && apps.get(match[1]);
    if (!app) return response(res,404,{error:'unknown fixture'});
    const verb = match[2];
    if (!((req.method === 'GET' && !verb) || (req.method === 'POST' && verb))) {
      return response(res,405,{error:'unsupported method'});
    }
    if (req.method === 'POST' && (req.headers['transfer-encoding'] ||
        Number(req.headers['content-length'] || 0) !== 0)) {
      return response(res,400,{error:'fixture operations take no body'});
    }
    const sessions = url.searchParams.getAll('session');
    const sid = sessions.length ? sessions[0] : 'default';
    if (sessions.length > 1 || !sessionPattern.test(sid)) return response(res,400,{error:'bad session'});
    const key = app.id + ':' + sid;
    let state = states.get(key) ?? initial();
    if (verb) {
      if (verb === 'reset') {
        states.delete(key);
        state = initial();
      } else if (state.step < app.steps.length) {
        if (!states.has(key) && states.size === maxSessions) states.delete(states.keys().next().value);
        const name = app.steps[state.step++];
        state.events.push({n:++state.seq,label:name,result:state.step === app.steps.length ? 'verified fixture' : 'ok'});
        states.set(key,state);
      }
    }
    return response(res,200,{app,simulation:true,...state,
      state:state.step >= app.steps.length ? 'complete' : state.step ? 'running' : 'ready',
      next:app.steps[state.step] ?? null});
  };
}

async function createServer() {
  const catalog = JSON.parse(await fs.readFile(path.join(pages,'fixtures','interfaces.json'),'utf8'));
  return http.createServer(createHandler(catalog));
}
module.exports = {createHandler,createServer,normalizeCatalog};

if (require.main === module) {
  const rawPort = process.env.PORT ?? '4090';
  const port = Number(rawPort);
  if (!/^\d+$/.test(rawPort) || !Number.isInteger(port) || port < 0 || port > 65535) {
    console.error('PORT must be an integer from 0 to 65535');
    process.exitCode = 1;
  } else createServer().then(server => {
    server.once('error', err => {
      console.error('Could not start mock backend:',err.message);
      process.exitCode = 1;
    });
    server.listen(port,loopback,() => {
      console.log('4090 mock fixture backend: http://' + loopback + ':' + server.address().port + '/');
    });
  }).catch(err => {
    console.error('Could not load mock catalog:',err.message);
    process.exitCode = 1;
  });
}

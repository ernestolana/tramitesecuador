const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3000;
const BASE_DIR = __dirname;
const DATA_PATH = path.join(BASE_DIR, 'tasks.json');

function getContentType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case '.js': return 'application/javascript';
    case '.css': return 'text/css';
    case '.png': return 'image/png';
    case '.jpg':
    case '.jpeg': return 'image/jpeg';
    case '.svg': return 'image/svg+xml';
    case '.json': return 'application/json';
    default: return 'text/html';
  }
}

function readTasks() {
  try {
    const data = fs.readFileSync(DATA_PATH, 'utf-8');
    return JSON.parse(data);
  } catch (err) {
    return [];
  }
}

function writeTasks(tasks) {
  fs.writeFileSync(DATA_PATH, JSON.stringify(tasks, null, 2), 'utf-8');
}

function serveStatic(res, filePath) {
  const contentType = getContentType(filePath);
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(data);
  });
}

function parseBody(req, callback) {
  let body = '';
  req.on('data', chunk => {
    body += chunk;
  });
  req.on('end', () => {
    try {
      const data = JSON.parse(body);
      callback(null, data);
    } catch (err) {
      callback(err);
    }
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = url.pathname;

  // API routes
  if (pathname.startsWith('/api/tasks')) {
    const tasks = readTasks();
    // GET /api/tasks or /api/tasks/:id
    if (req.method === 'GET') {
      const parts = pathname.split('/').filter(Boolean);
      if (parts.length === 2) {
        // return all tasks
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(tasks));
      } else if (parts.length === 3) {
        const id = parseInt(parts[2], 10);
        const task = tasks.find(t => t.id === id);
        if (task) {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(task));
        } else {
          res.writeHead(404);
          res.end('Not found');
        }
      } else {
        res.writeHead(404);
        res.end('Not found');
      }
      return;
    }
    // POST /api/tasks -> create
    if (req.method === 'POST' && pathname === '/api/tasks') {
      parseBody(req, (err, data) => {
        if (err) {
          res.writeHead(400);
          res.end('Invalid JSON');
          return;
        }
        const nextId = tasks.reduce((max, item) => Math.max(max, item.id), 0) + 1;
        const newTask = {
          id: nextId,
          nombre: data.nombre,
          categoria: data.categoria,
          descripcion: data.descripcion,
          url: data.url
        };
        tasks.push(newTask);
        writeTasks(tasks);
        res.writeHead(201, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(newTask));
      });
      return;
    }
    // PUT /api/tasks/:id -> update
    if (req.method === 'PUT') {
      const parts = pathname.split('/');
      const id = parseInt(parts[3], 10);
      parseBody(req, (err, data) => {
        if (err) {
          res.writeHead(400);
          res.end('Invalid JSON');
          return;
        }
        const idx = tasks.findIndex(t => t.id === id);
        if (idx === -1) {
          res.writeHead(404);
          res.end('Not found');
          return;
        }
        tasks[idx] = Object.assign({}, tasks[idx], data, { id: id });
        writeTasks(tasks);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(tasks[idx]));
      });
      return;
    }
    // DELETE /api/tasks/:id -> delete
    if (req.method === 'DELETE') {
      const parts = pathname.split('/');
      const id = parseInt(parts[3], 10);
      const filtered = tasks.filter(t => t.id !== id);
      if (filtered.length === tasks.length) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      writeTasks(filtered);
      res.writeHead(204);
      res.end();
      return;
    }
    res.writeHead(405);
    res.end('Method not allowed');
    return;
  }

  // Serve pages
  // Map root and known html files
  let filePath;
  if (pathname === '/') {
    filePath = path.join(BASE_DIR, 'public', 'index.html');
  } else {
    // Remove leading slash and decode URI
    filePath = path.join(BASE_DIR, 'public', decodeURIComponent(pathname));
  }

  // Security: prevent path traversal
  if (!filePath.startsWith(path.join(BASE_DIR, 'public'))) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    serveStatic(res, filePath);
  });
});

server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
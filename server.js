const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const db = require('./db');

const PORT = 3000;
const PUBLIC_FOLDER = path.join(__dirname, 'public');

const FILES = {
  '/': 'index.html',
  '/index.html': 'index.html',
  '/login.html': 'login.html',
  '/style.css': 'style.css',
  '/app.js': 'app.js'
};

let sessions = {};

function sendJson(res, code, data) {
  res.writeHead(code, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

function sendError(res, message) {
  sendJson(res, 400, { error: message });
}

function sendFile(res, fileName) {
  let fullPath = path.join(PUBLIC_FOLDER, fileName);
  let type = 'text/plain';

  if (fileName.endsWith('.html')) type = 'text/html';
  if (fileName.endsWith('.css')) type = 'text/css';
  if (fileName.endsWith('.js')) type = 'text/javascript';

  let content = fs.readFileSync(fullPath);
  res.writeHead(200, { 'Content-Type': type });
  res.end(content);
}

function readBody(req) {
  return new Promise(function (resolve) {
    let data = '';

    req.on('data', function (chunk) {
      data = data + chunk;
      if (data.length > 100000) {
        req.destroy();
      }
    });

    req.on('end', function () {
      if (data === '') {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(data));
      } catch (err) {
        resolve({});
      }
    });
  });
}

function getCookie(req, name) {
  let header = req.headers.cookie || '';
  let pieces = header.split(';');

  for (let piece of pieces) {
    let parts = piece.trim().split('=');
    if (parts[0] === name) return parts[1];
  }
  return '';
}

function currentUser(req) {
  let token = getCookie(req, 'token');
  if (token === '') return null;
  return sessions[token] || null;
}

async function handleApi(req, res, url) {
  let route = url.pathname;
  let method = req.method;
  let id = Number(url.pathname.split('/')[3]);

  if (route === '/api/login' && method === 'POST') {
    let body = await readBody(req);
    let rows = await db.query(
      'SELECT * FROM users WHERE username = ? AND password = ?',
      [body.username, body.password]
    );

    if (rows[0].length === 0) {
      sendError(res, 'Wrong username or password');
      return;
    }

    let token = crypto.randomBytes(16).toString('hex');
    sessions[token] = rows[0][0].username;

    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Set-Cookie': 'token=' + token + '; HttpOnly; Path=/'
    });
    res.end(JSON.stringify({ message: 'Login ok', username: rows[0][0].username }));
    return;
  }

  if (route === '/api/logout' && method === 'POST') {
    let token = getCookie(req, 'token');
    delete sessions[token];
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Set-Cookie': 'token=; HttpOnly; Path=/; Max-Age=0'
    });
    res.end(JSON.stringify({ message: 'Logout ok' }));
    return;
  }

  if (route === '/api/whoami' && method === 'GET') {
    sendJson(res, 200, { username: currentUser(req) });
    return;
  }

  if (currentUser(req) === null) {
    sendError(res, 'Please login first');
    return;
  }

  if (route === '/api/classes' && method === 'GET') {
    let rows = await db.query(
      'SELECT c.id, c.name, COUNT(s.id) AS student_count ' +
      'FROM classes c ' +
      'LEFT JOIN students s ON s.class_id = c.id ' +
      'GROUP BY c.id, c.name ORDER BY c.name'
    );
    sendJson(res, 200, rows[0]);
    return;
  }

  if (route === '/api/classes' && method === 'POST') {
    let body = await readBody(req);
    if (!body.name) {
      sendError(res, 'Class name is required');
      return;
    }
    await db.query('INSERT INTO classes (name) VALUES (?)', [body.name]);
    sendJson(res, 200, { message: 'Class added' });
    return;
  }

  if (route.startsWith('/api/classes/') && method === 'DELETE') {
    await db.query('DELETE FROM classes WHERE id = ?', [id]);
    sendJson(res, 200, { message: 'Class deleted' });
    return;
  }

  if (route === '/api/students' && method === 'GET') {
    let rows = await db.query(
      'SELECT s.id, s.roll_no, s.name, s.class_id, c.name AS class_name ' +
      'FROM students s ' +
      'JOIN classes c ON c.id = s.class_id ' +
      'WHERE (? IS NULL OR s.class_id = ?) ' +
      'ORDER BY s.roll_no',
      [url.searchParams.get('class_id'), url.searchParams.get('class_id')]
    );
    sendJson(res, 200, rows[0]);
    return;
  }

  if (route === '/api/students' && method === 'POST') {
    let body = await readBody(req);
    if (!body.roll_no || !body.name || !body.class_id) {
      sendError(res, 'Roll number, name and class are required');
      return;
    }
    await db.query(
      'INSERT INTO students (roll_no, name, class_id) VALUES (?, ?, ?)',
      [body.roll_no, body.name, body.class_id]
    );
    sendJson(res, 200, { message: 'Student added' });
    return;
  }

  if (route.startsWith('/api/students/') && method === 'PUT') {
    let body = await readBody(req);
    await db.query(
      'UPDATE students SET roll_no = ?, name = ?, class_id = ? WHERE id = ?',
      [body.roll_no, body.name, body.class_id, id]
    );
    sendJson(res, 200, { message: 'Student updated' });
    return;
  }

  if (route.startsWith('/api/students/') && method === 'DELETE') {
    await db.query('DELETE FROM students WHERE id = ?', [id]);
    sendJson(res, 200, { message: 'Student deleted' });
    return;
  }

  if (route === '/api/attendance' && method === 'GET') {
    let rows = await db.query(
      'SELECT a.student_id, a.status FROM attendance a ' +
      'WHERE a.class_id = ? AND a.attend_date = ?',
      [url.searchParams.get('class_id'), url.searchParams.get('date')]
    );
    sendJson(res, 200, rows[0]);
    return;
  }

  if (route === '/api/attendance' && method === 'POST') {
    let body = await readBody(req);
    let classId = body.class_id;
    let date = body.date;

    if (!classId || !date || !body.records || body.records.length === 0) {
      sendError(res, 'Class, date and at least one student are required');
      return;
    }

    for (let record of body.records) {
      await db.query(
        'INSERT INTO attendance (student_id, class_id, attend_date, status) ' +
        'VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE status = ?',
        [record.student_id, classId, date, record.status, record.status]
      );
    }
    sendJson(res, 200, { message: 'Attendance saved' });
    return;
  }

  if (route === '/api/attendance' && method === 'DELETE') {
    await db.query(
      'DELETE FROM attendance WHERE class_id = ? AND attend_date = ?',
      [url.searchParams.get('class_id'), url.searchParams.get('date')]
    );
    sendJson(res, 200, { message: 'Attendance cleared' });
    return;
  }

  if (route === '/api/register' && method === 'GET') {
    let rows = await db.query(
      'SELECT student_id, DATE_FORMAT(attend_date, \'%Y-%m-%d\') AS attend_date, status ' +
      'FROM attendance ' +
      'WHERE class_id = ? AND attend_date BETWEEN ? AND ?',
      [
        url.searchParams.get('class_id'),
        url.searchParams.get('from'),
        url.searchParams.get('to')
      ]
    );
    sendJson(res, 200, rows[0]);
    return;
  }

  if (route === '/api/report' && method === 'GET') {
    let classId = url.searchParams.get('class_id');
    let from = url.searchParams.get('from');
    let to = url.searchParams.get('to');

    let rows = await db.query(
      'SELECT s.id, s.roll_no, s.name, ' +
      'COUNT(a.id) AS total, ' +
      'SUM(CASE WHEN a.status = ? THEN 1 ELSE 0 END) AS present, ' +
      'SUM(CASE WHEN a.status = ? THEN 1 ELSE 0 END) AS absent, ' +
      'SUM(CASE WHEN a.status = ? THEN 1 ELSE 0 END) AS late ' +
      'FROM students s ' +
      'LEFT JOIN attendance a ON a.student_id = s.id AND a.attend_date BETWEEN ? AND ? ' +
      'WHERE s.class_id = ? ' +
      'GROUP BY s.id, s.roll_no, s.name ORDER BY s.roll_no',
      ['P', 'A', 'L', from, to, classId]
    );
    sendJson(res, 200, rows[0]);
    return;
  }

  sendError(res, 'Unknown link: ' + route);
}

const server = http.createServer(function (req, res) {
  let url = new URL(req.url, 'http://localhost');

  try {
    if (url.pathname.startsWith('/api/')) {
      handleApi(req, res, url).catch(function (err) {
        console.log('SQL problem:', err.message);
        sendJson(res, 500, { error: err.message });
      });
      return;
    }

    let fileName = FILES[url.pathname];
    if (fileName === undefined) {
      sendJson(res, 404, { error: 'Page not found' });
      return;
    }
    sendFile(res, fileName);
  } catch (err) {
    console.log('Problem:', err.message);
    sendJson(res, 500, { error: err.message });
  }
});

async function start() {
  try {
    let check = await db.query('SELECT id FROM users WHERE username = ?', ['admin']);

    if (check[0].length === 0) {
      await db.query('INSERT INTO users (username, password) VALUES (?, ?)', ['admin', 'admin123']);
      console.log('Default user created -> username: admin, password: admin123');
    }
  } catch (err) {
    console.log('\nCould not use the database.');
    console.log('Reason: ' + err.message);
    console.log('Check db.js and make sure you ran schema.sql first.\n');
    process.exit(1);
  }

  server.listen(PORT, function () {
    console.log('Attendance system is running at http://localhost:' + PORT);
  });
}

start();
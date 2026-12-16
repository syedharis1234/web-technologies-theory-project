const mysql = require('mysql2/promise');

const connection = mysql.createPool({
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'attendance_db',
  connectionLimit: 5
});

module.exports = connection;
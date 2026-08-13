// config/db.js
// MySQL connection pool. Point this at your XAMPP MySQL instance via .env.
require('dotenv').config();
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: process.env.DB_PORT || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'local_finds',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Fail loudly on boot if XAMPP's MySQL isn't running / creds are wrong,
// instead of silently failing on the first request.
async function verifyConnection() {
  try {
    const conn = await pool.getConnection();
    console.log('[db] Connected to MySQL (%s) as %s', process.env.DB_NAME, process.env.DB_USER);
    conn.release();
  } catch (err) {
    console.error('[db] Could not connect to MySQL. Is XAMPP\'s MySQL service running?');
    console.error('[db] ' + err.message);
  }
}

verifyConnection();

module.exports = pool;

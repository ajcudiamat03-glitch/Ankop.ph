// scripts/run_migration_004.js
// One-shot script to apply migration 004 via the app's own DB connection pool.
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

async function main() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: parseInt(process.env.DB_PORT || '3306'),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'local_finds',
    multipleStatements: true
  });

  const sql = fs.readFileSync(path.join(__dirname, '../migrations/004_pos_and_kyc.sql'), 'utf8');

  try {
    await conn.query(sql);
    console.log('[migration] 004_pos_and_kyc.sql applied successfully.');
  } catch (err) {
    // Duplicate column errors (1060) and table-already-exists (1050) are safe to ignore on re-run
    if (err.code === 'ER_DUP_FIELDNAME' || err.code === 'ER_TABLE_EXISTS_ERROR') {
      console.log('[migration] Already applied (column/table exists). Skipping. OK.');
    } else {
      console.error('[migration] ERROR:', err.message);
      process.exit(1);
    }
  } finally {
    await conn.end();
  }
}

main();

// scripts/create_test_user.js
require('dotenv').config();
const bcrypt = require('bcryptjs');
const db = require('../config/db');

async function createTestUser() {
  try {
    const email = 'testuser@example.com';
    const password = 'password123';
    const name = 'Test Buyer';
    const role = 'buyer';

    const hash = await bcrypt.hash(password, 10);
    const [existing] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
    let userId;

    if (existing.length > 0) {
      userId = existing[0].id;
      await db.query('UPDATE users SET name = ?, password_hash = ?, role = ? WHERE id = ?', [name, hash, role, userId]);
      console.log(`[seed] Updated existing buyer account (ID: ${userId}).`);
    } else {
      const [res] = await db.query(
        'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
        [name, email, hash, role]
      );
      userId = res.insertId;
      console.log(`[seed] Created new buyer account (ID: ${userId}).`);
    }

    console.log(`\n==========================================`);
    console.log(`Buyer Test Account Ready:`);
    console.log(`Email:    ${email}`);
    console.log(`Password: ${password}`);
    console.log(`==========================================\n`);

    process.exit(0);
  } catch (err) {
    console.error('[seed] Error creating test user:', err);
    process.exit(1);
  }
}

createTestUser();

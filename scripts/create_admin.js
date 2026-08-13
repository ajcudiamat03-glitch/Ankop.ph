// scripts/create_admin.js
// Utility script to create or promote an admin account in MySQL.
// Usage:
//   node scripts/create_admin.js
//   node scripts/create_admin.js --email=myadmin@ankop.ph --password=mysecurepass --name="Super Admin"

require('dotenv').config();
const UserModel = require('../models/userModel');
const db = require('../config/db');

async function main() {
  const args = process.argv.slice(2).reduce((acc, arg) => {
    const [key, val] = arg.replace(/^--/, '').split('=');
    if (key && val) acc[key] = val;
    return acc;
  }, {});

  const email    = (args.email || 'admin@ankop.ph').trim().toLowerCase();
  const password = args.password || 'password123';
  const name     = args.name || 'Platform Administrator';

  try {
    const existing = await UserModel.findByEmail(email);

    if (existing) {
      if (existing.role === 'admin') {
        console.log(`[admin-setup] Account "${email}" already exists as role: admin.`);
      } else {
        await db.query(`UPDATE users SET role = 'admin' WHERE id = ?`, [existing.id]);
        console.log(`[admin-setup] Promoted existing account "${email}" (ID: ${existing.id}) to role: admin.`);
      }
    } else {
      const user = await UserModel.create({ name, email, password, role: 'admin' });
      console.log(`[admin-setup] Successfully created new Admin account!`);
      console.log(`  - Name:     ${name}`);
      console.log(`  - Email:    ${email}`);
      console.log(`  - Password: ${password}`);
      console.log(`  - Role:     admin (ID: ${user.id})`);
    }
  } catch (err) {
    console.error('[admin-setup] Failed:', err.message);
    process.exit(1);
  } finally {
    process.exit(0);
  }
}

main();

// scripts/seed_dummy_accounts.js
// Script to create/reset dummy buyer and seller test accounts on Ankop.

require('dotenv').config();
const bcrypt = require('bcryptjs');
const db = require('../config/db');

async function seedDummyAccounts() {
  console.log('==============================================');
  console.log('  ANKOP — Seeding Dummy Accounts...');
  console.log('==============================================');

  try {
    const password = 'password123';
    const hash = await bcrypt.hash(password, 10);

    // 1. DUMMY BUYER ACCOUNT
    const buyerEmail = 'buyer@ankop.ph';
    const buyerName = 'Juan Dela Cruz (Buyer)';
    const buyerRole = 'buyer';

    const [existingBuyer] = await db.query('SELECT id FROM users WHERE email = ?', [buyerEmail]);
    let buyerId;
    if (existingBuyer.length > 0) {
      buyerId = existingBuyer[0].id;
      await db.query('UPDATE users SET name = ?, password_hash = ?, role = ? WHERE id = ?', [buyerName, hash, buyerRole, buyerId]);
      console.log(`[✓] Updated existing buyer account (ID: ${buyerId})`);
    } else {
      const [res] = await db.query(
        'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
        [buyerName, buyerEmail, hash, buyerRole]
      );
      buyerId = res.insertId;
      console.log(`[✓] Created new buyer account (ID: ${buyerId})`);
    }

    // Also update legacy testuser@example.com for fallback
    const legacyBuyerEmail = 'testuser@example.com';
    const [existingLegacy] = await db.query('SELECT id FROM users WHERE email = ?', [legacyBuyerEmail]);
    if (existingLegacy.length > 0) {
      await db.query('UPDATE users SET password_hash = ? WHERE email = ?', [hash, legacyBuyerEmail]);
    } else {
      await db.query('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)', ['Test Buyer', legacyBuyerEmail, hash, 'buyer']);
    }

    // 2. DUMMY SELLER ACCOUNT
    const sellerEmail = 'seller@ankop.ph';
    const sellerName = 'Maria Santos (Seller Owner)';
    const storeName = 'Highminds Local Apparel';
    const storeSlug = 'highminds-local';
    const sellerRole = 'seller';

    const [existingSeller] = await db.query('SELECT id FROM users WHERE email = ?', [sellerEmail]);
    let sellerId;
    if (existingSeller.length > 0) {
      sellerId = existingSeller[0].id;
      await db.query('UPDATE users SET name = ?, password_hash = ?, role = ? WHERE id = ?', [sellerName, hash, sellerRole, sellerId]);
      console.log(`[✓] Updated existing seller account (ID: ${sellerId})`);
    } else {
      const [res] = await db.query(
        'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
        [sellerName, sellerEmail, hash, sellerRole]
      );
      sellerId = res.insertId;
      console.log(`[✓] Created new seller account (ID: ${sellerId})`);
    }

    // Ensure seller profile exists
    await db.query(
      `INSERT INTO seller_profiles (user_id, store_name, store_slug, kyc_status, rating)
       VALUES (?, ?, ?, 'verified', 4.9)
       ON DUPLICATE KEY UPDATE store_name = VALUES(store_name), kyc_status = 'verified'`,
      [sellerId, storeName, storeSlug]
    );

    // Also update legacy seller@example.com for fallback
    const legacySellerEmail = 'seller@example.com';
    const [existingLegacySeller] = await db.query('SELECT id FROM users WHERE email = ?', [legacySellerEmail]);
    if (existingLegacySeller.length > 0) {
      await db.query('UPDATE users SET password_hash = ? WHERE email = ?', [hash, legacySellerEmail]);
    } else {
      const [lRes] = await db.query('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)', ['Manila Weaves Owner', legacySellerEmail, hash, 'seller']);
      await db.query(`INSERT INTO seller_profiles (user_id, store_name, store_slug, kyc_status, rating) VALUES (?, 'Manila Weaves', 'manila-weaves', 'verified', 4.9) ON DUPLICATE KEY UPDATE kyc_status='verified'`, [lRes.insertId]);
    }

    console.log('\n==============================================');
    console.log('       DUMMY ACCOUNTS READY TO USE            ');
    console.log('==============================================');
    console.log(' 🛒 BUYER DUMMY ACCOUNT:');
    console.log(`    Email:    buyer@ankop.ph  (or testuser@example.com)`);
    console.log(`    Password: password123`);
    console.log('----------------------------------------------');
    console.log(' 🏪 SELLER DUMMY ACCOUNT:');
    console.log(`    Email:    seller@ankop.ph (or seller@example.com)`);
    console.log(`    Password: password123`);
    console.log('==============================================\n');

    process.exit(0);
  } catch (err) {
    console.error('[!] Error seeding dummy accounts:', err.message);
    process.exit(1);
  }
}

seedDummyAccounts();

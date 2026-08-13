// scripts/create_seller_account.js
require('dotenv').config();
const bcrypt = require('bcryptjs');
const db = require('../config/db');

async function createSellerAccount() {
  try {
    const email = 'seller@example.com';
    const password = 'password123';
    const name = 'Manila Weaves Owner';
    const storeName = 'Manila Weaves';
    const storeSlug = 'manila-weaves';
    const role = 'seller';

    const hash = await bcrypt.hash(password, 10);
    const [existing] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
    let sellerId;

    if (existing.length > 0) {
      sellerId = existing[0].id;
      await db.query('UPDATE users SET name = ?, password_hash = ?, role = ? WHERE id = ?', [name, hash, role, sellerId]);
      console.log(`[seed] Updated existing seller account (ID: ${sellerId}).`);
    } else {
      const [res] = await db.query(
        'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
        [name, email, hash, role]
      );
      sellerId = res.insertId;
      console.log(`[seed] Created new seller account (ID: ${sellerId}).`);
    }

    // Insert or update seller profile
    await db.query(
      `INSERT INTO seller_profiles (user_id, store_name, store_slug, kyc_status, rating)
       VALUES (?, ?, ?, 'verified', 4.9)
       ON DUPLICATE KEY UPDATE store_name = VALUES(store_name), kyc_status = 'verified'`,
      [sellerId, storeName, storeSlug]
    );

    // Create demo product drops with variants and images
    const [catRows] = await db.query('SELECT id FROM categories LIMIT 1');
    const categoryId = catRows.length > 0 ? catRows[0].id : 1;

    const [pRes] = await db.query(
      `INSERT INTO products (seller_id, category_id, title, base_price, original_price, description)
       VALUES (?, ?, 'Handcrafted Inabel Tote', 850.00, 1200.00, 'Handwoven Inabel fabric tote bag made by Ilocos artisans.')`,
      [sellerId, categoryId]
    );
    const productId = pRes.insertId;

    await db.query(
      `INSERT INTO product_variants (product_id, sku, size, color, price, stock_qty, weight_kg)
       VALUES (?, 'MW-TOT-BEIGE', 'Standard', 'Natural Beige', 850.00, 45, 0.4)
       ON DUPLICATE KEY UPDATE stock_qty = VALUES(stock_qty)`,
      [productId]
    );

    await db.query(
      `INSERT INTO product_images (product_id, url, sort_order)
       VALUES (?, 'https://picsum.photos/seed/tote/400/500', 0)`,
      [productId]
    );

    console.log(`\n==========================================`);
    console.log(`Seller Account Ready:`);
    console.log(`Email:    ${email}`);
    console.log(`Password: ${password}`);
    console.log(`Store:    ${storeName}`);
    console.log(`==========================================\n`);

    process.exit(0);
  } catch (err) {
    console.error('[seed] Error creating seller account:', err);
    process.exit(1);
  }
}

createSellerAccount();

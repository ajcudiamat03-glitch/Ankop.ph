// models/userModel.js
const db = require('../config/db');
const bcrypt = require('bcryptjs');

const UserModel = {
  async findById(id) {
    const [rows] = await db.query(
      `SELECT u.id, u.name, u.email, u.phone, u.role, u.created_at,
              sp.id AS seller_profile_id, sp.store_name, sp.store_slug,
              sp.kyc_status, sp.onboarding_status, sp.kyc_rejection_reason,
              sp.business_address, sp.business_description,
              sp.logo_url, sp.banner_url, sp.payout_account, sp.rating
       FROM users u
       LEFT JOIN seller_profiles sp ON sp.user_id = u.id
       WHERE u.id = ?`,
      [id]
    );
    return rows[0] || null;
  },

  async findByEmail(email) {
    const [rows] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
    return rows[0] || null;
  },

  async create({ name, email, password, role = 'buyer', phone = null, store_name = null }) {
    const hash = await bcrypt.hash(password, 10);
    const conn = await db.getConnection();

    try {
      await conn.beginTransaction();

      const [result] = await conn.query(
        'INSERT INTO users (name, email, password_hash, role, phone) VALUES (?, ?, ?, ?, ?)',
        [name, email, hash, role, phone]
      );
      const userId = result.insertId;

      if (role === 'seller') {
        const storeName = store_name || `${name}'s Shop`;
        const storeSlug = storeName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
        await conn.query(
          `INSERT INTO seller_profiles (user_id, store_name, store_slug, kyc_status, onboarding_status)
           VALUES (?, ?, ?, 'pending', 'profile_incomplete')`,
          [userId, storeName, storeSlug]
        );
      }

      await conn.commit();
      return this.findById(userId);
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  },

  async verifyPassword(user, password) {
    return bcrypt.compare(password, user.password_hash);
  },

  // Address book methods
  async getAddresses(userId) {
    const [rows] = await db.query('SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC', [userId]);
    return rows;
  },

  async addAddress(userId, { recipient, phone, line1, city, province, postal_code, is_default = false }) {
    if (is_default) {
      await db.query('UPDATE addresses SET is_default = FALSE WHERE user_id = ?', [userId]);
    }
    const [res] = await db.query(
      `INSERT INTO addresses (user_id, recipient, phone, line1, city, province, postal_code, is_default)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [userId, recipient, phone, line1, city, province, postal_code, is_default]
    );
    return res.insertId;
  }
};

module.exports = UserModel;

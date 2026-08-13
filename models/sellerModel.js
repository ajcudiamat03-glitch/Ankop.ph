// models/sellerModel.js
const db = require('../config/db');

const SellerModel = {
  // ─── KYC / Onboarding helpers ──────────────────────────────────────────────

  /**
   * Fetch the raw seller_profiles row for a given user_id.
   * Used by requireSellerVerified middleware.
   */
  async getProfile(userId) {
    const [rows] = await db.query(
      `SELECT sp.*, u.name, u.email
       FROM seller_profiles sp
       JOIN users u ON u.id = sp.user_id
       WHERE sp.user_id = ?`,
      [userId]
    );
    return rows[0] || null;
  },

  /**
   * Returns onboarding_status + kyc_rejection_reason for a seller.
   * Consumed by GET /api/seller/onboarding-status.
   */
  async getOnboardingStatus(userId) {
    const [rows] = await db.query(
      `SELECT onboarding_status, kyc_rejection_reason, kyc_doc_url,
              logo_url, banner_url, payout_account,
              store_name, business_address, business_description
       FROM seller_profiles WHERE user_id = ?`,
      [userId]
    );
    return rows[0] || null;
  },

  /**
   * Update the seller's store profile fields.
   * Auto-promotes onboarding_status from 'profile_incomplete' → 'kyc_pending'
   * once store_name, business_description, AND business_address are all present.
   */
  async updateProfile(userId, { store_name, business_description, business_address, logo_url, banner_url }) {
    // Build the SET clause dynamically so only provided fields are written
    const fields = [];
    const params = [];

    if (store_name !== undefined)           { fields.push('store_name = ?');           params.push(store_name); }
    if (business_description !== undefined) { fields.push('business_description = ?'); params.push(business_description); }
    if (business_address !== undefined)     { fields.push('business_address = ?');     params.push(business_address); }
    if (logo_url !== undefined)             { fields.push('logo_url = ?');             params.push(logo_url); }
    if (banner_url !== undefined)           { fields.push('banner_url = ?');           params.push(banner_url); }

    if (!fields.length) throw new Error('No profile fields provided to update.');

    params.push(userId);
    await db.query(`UPDATE seller_profiles SET ${fields.join(', ')} WHERE user_id = ?`, params);

    // Check if the seller now qualifies to move from profile_incomplete → kyc_pending
    const [rows] = await db.query(
      `SELECT store_name, business_description, business_address, onboarding_status
       FROM seller_profiles WHERE user_id = ?`,
      [userId]
    );
    const profile = rows[0];

    if (
      profile &&
      profile.onboarding_status === 'profile_incomplete' &&
      profile.store_name && profile.store_name.trim() &&
      profile.business_description && profile.business_description.trim() &&
      profile.business_address && profile.business_address.trim()
    ) {
      await db.query(
        `UPDATE seller_profiles SET onboarding_status = 'kyc_pending' WHERE user_id = ?`,
        [userId]
      );
      return { promoted: true, onboarding_status: 'kyc_pending' };
    }

    return { promoted: false, onboarding_status: profile ? profile.onboarding_status : null };
  },

  /**
   * Attach a KYC document URL to the seller's profile.
   * If the seller is still at profile_incomplete (they uploaded doc but didn't fill
   * profile fields yet) we stay at profile_incomplete. Otherwise ensure at least kyc_pending.
   */
  async submitKycDocument(userId, docUrl) {
    const [rows] = await db.query(
      'SELECT onboarding_status FROM seller_profiles WHERE user_id = ?',
      [userId]
    );
    const status = rows[0] ? rows[0].onboarding_status : null;

    const bump =
      status === 'profile_incomplete'
        ? '' // can't gate-jump; profile fields must be filled first
        : (status === 'kyc_rejected')
          ? `, onboarding_status = 'kyc_pending'`  // allow resubmission after rejection
          : '';

    await db.query(
      `UPDATE seller_profiles SET kyc_doc_url = ?${bump}, kyc_status = 'pending' WHERE user_id = ?`,
      [docUrl, userId]
    );
    return { ok: true };
  },

  /**
   * Write payout account JSON. Only allowed for fully verified sellers.
   * The caller (controller) is responsible for the onboarding_status check
   * since requireSellerVerified already gates the route.
   */
  async updatePayoutAccount(userId, payoutJson) {
    await db.query(
      `UPDATE seller_profiles SET payout_account = ? WHERE user_id = ?`,
      [JSON.stringify(payoutJson), userId]
    );
    return { ok: true };
  },

  // ─── Stats / Orders ────────────────────────────────────────────────────────

  async getSellerStats(sellerId) {
    const [salesRows] = await db.query(
      `SELECT COALESCE(SUM(oi.subtotal), 0) AS total_revenue,
              COALESCE(SUM(oi.qty), 0) AS total_units_sold
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE oi.seller_id = ? AND o.status IN ('placed', 'confirmed', 'packed', 'shipped', 'delivered')`,
      [sellerId]
    );

    const [pendingRows] = await db.query(
      `SELECT COUNT(DISTINCT o.id) AS pending_orders
       FROM orders o
       JOIN order_items oi ON o.id = oi.order_id
       WHERE oi.seller_id = ? AND o.status IN ('placed', 'confirmed', 'packed')`,
      [sellerId]
    );

    const [productRows] = await db.query(
      `SELECT COUNT(id) AS active_listings FROM products WHERE seller_id = ?`,
      [sellerId]
    );

    // POS revenue from pos_transactions (may not exist yet — catch gracefully)
    let posRevenue = 0;
    let posTransactions = 0;
    try {
      const [posRows] = await db.query(
        `SELECT COALESCE(SUM(total), 0) AS pos_revenue, COUNT(id) AS pos_count
         FROM pos_transactions
         WHERE seller_id = ? AND status IN ('completed', 'partially_refunded')`,
        [sellerId]
      );
      posRevenue = Number(posRows[0].pos_revenue || 0);
      posTransactions = Number(posRows[0].pos_count || 0);
    } catch (_) {}

    return {
      totalRevenue: Number(salesRows[0].total_revenue || 0),
      totalUnitsSold: Number(salesRows[0].total_units_sold || 0),
      pendingOrders: Number(pendingRows[0].pending_orders || 0),
      activeListings: Number(productRows[0].active_listings || 0),
      posRevenue,
      posTransactions
    };
  },

  async getSellerOrders(sellerId) {
    const [rows] = await db.query(
      `SELECT o.id AS order_id, o.order_number, o.status AS order_status, o.created_at, o.address_json,
              oi.id AS item_id, oi.variant_id, oi.unit_price, oi.qty, oi.subtotal AS item_subtotal,
              pv.size, pv.color, pv.sku, p.title,
              (SELECT url FROM product_images pi WHERE pi.product_id = p.id ORDER BY sort_order ASC LIMIT 1) AS image_url
       FROM orders o
       JOIN order_items oi ON o.id = oi.order_id
       JOIN product_variants pv ON pv.id = oi.variant_id
       JOIN products p ON p.id = pv.product_id
       WHERE oi.seller_id = ?
       ORDER BY o.created_at DESC`,
      [sellerId]
    );

    const ordersMap = {};
    for (const row of rows) {
      if (!ordersMap[row.order_id]) {
        let address = {};
        try { address = typeof row.address_json === 'string' ? JSON.parse(row.address_json) : row.address_json; } catch(e) {}
        ordersMap[row.order_id] = {
          order_id: row.order_id,
          order_number: row.order_number,
          order_status: row.order_status,
          created_at: row.created_at,
          shipping_name: address.recipient || address.shipping_name || 'Buyer',
          shipping_address: address.line1 || address.shipping_address || '',
          shipping_city: address.city || address.shipping_city || '',
          items: [],
          seller_total: 0
        };
      }
      ordersMap[row.order_id].items.push({
        item_id: row.item_id,
        variant_id: row.variant_id,
        title: row.title,
        size: row.size,
        color: row.color,
        unit_price: row.unit_price,
        qty: row.qty,
        subtotal: row.item_subtotal,
        image_url: row.image_url
      });
      ordersMap[row.order_id].seller_total += Number(row.item_subtotal);
    }
    return Object.values(ordersMap);
  },

  // ─── Product CRUD (unchanged) ──────────────────────────────────────────────

  async createProduct(sellerId, { title, base_price, original_price, category_id, description, image_url, variants = [] }) {
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      const [pRes] = await conn.query(
        `INSERT INTO products (seller_id, category_id, title, base_price, original_price, description)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [sellerId, category_id, title, base_price, original_price || null, description || '']
      );

      const productId = pRes.insertId;

      if (image_url) {
        await conn.query('INSERT INTO product_images (product_id, url, sort_order) VALUES (?, ?, 0)', [productId, image_url]);
      }

      const variantList = variants.length ? variants : [
        { sku: `SKU-${productId}-STD`, size: 'Standard', color: 'Default', price: base_price, stock_qty: 50, weight_kg: 0.25 }
      ];

      for (const v of variantList) {
        await conn.query(
          `INSERT INTO product_variants (product_id, sku, size, color, price, stock_qty, weight_kg)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [productId, v.sku, v.size || 'Standard', v.color || 'Default', v.price || base_price, v.stock_qty || 50, v.weight_kg || 0.25]
        );
      }

      await conn.commit();
      return productId;
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  },

  async updateProduct(sellerId, productId, { title, base_price, original_price, category_id, description, image_url }) {
    const [result] = await db.query(
      `UPDATE products
       SET title = COALESCE(?, title),
           base_price = COALESCE(?, base_price),
           original_price = ?,
           category_id = COALESCE(?, category_id),
           description = COALESCE(?, description)
       WHERE id = ? AND seller_id = ?`,
      [title, base_price, original_price || null, category_id, description, productId, sellerId]
    );

    if (image_url) {
      await db.query('INSERT INTO product_images (product_id, url, sort_order) VALUES (?, ?, 0)', [productId, image_url]);
    }

    return result.affectedRows > 0;
  },

  async deleteProduct(sellerId, productId) {
    const [result] = await db.query('DELETE FROM products WHERE id = ? AND seller_id = ?', [productId, sellerId]);
    return result.affectedRows > 0;
  },

  async shipOrder(sellerId, orderId, carrier, trackingNumber) {
    const [items] = await db.query('SELECT id FROM order_items WHERE order_id = ? AND seller_id = ?', [orderId, sellerId]);
    if (!items.length) throw new Error('Order not found for your shop.');

    await db.query('UPDATE orders SET status = "shipped" WHERE id = ?', [orderId]);
    return { success: true, orderId, status: 'shipped', carrier, trackingNumber };
  }
};

module.exports = SellerModel;

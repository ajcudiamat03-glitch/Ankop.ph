// models/trendingModel.js
const db = require('../config/db');

const TrendingModel = {
  /**
   * Aggregates cart add events in rolling 60-minute window.
   */
  async getTrendingInCarts(limit = 6) {
    const [rows] = await db.query(
      `SELECT pv.product_id, pv.id AS variant_id, p.title, p.base_price AS price,
              sp.store_name AS brand_name,
              COUNT(e.id) AS add_count,
              (SELECT url FROM product_images pi WHERE pi.product_id = p.id ORDER BY sort_order ASC LIMIT 1) AS image_url
       FROM cart_trend_events e
       JOIN product_variants pv ON pv.id = e.variant_id
       JOIN products p ON p.id = pv.product_id
       LEFT JOIN seller_profiles sp ON sp.user_id = p.seller_id
       WHERE e.event_type = 'add' AND e.created_at >= DATE_SUB(NOW(), INTERVAL 60 MINUTE)
       GROUP BY pv.product_id, pv.id, p.title, p.base_price, sp.store_name
       ORDER BY add_count DESC
       LIMIT ?`,
      [limit]
    );

    // Fallback to top products if low event volume in rolling window
    if (rows.length < 3) {
      const [fallback] = await db.query(
        `SELECT p.id AS product_id, (SELECT id FROM product_variants pv WHERE pv.product_id = p.id LIMIT 1) AS variant_id,
                p.title, p.base_price AS price, sp.store_name AS brand_name,
                35 AS add_count,
                (SELECT url FROM product_images pi WHERE pi.product_id = p.id ORDER BY sort_order ASC LIMIT 1) AS image_url
         FROM products p
         LEFT JOIN seller_profiles sp ON sp.user_id = p.seller_id
         WHERE p.status = 'active'
         ORDER BY p.created_at DESC
         LIMIT ?`,
        [limit]
      );
      return fallback;
    }

    return rows;
  }
};

module.exports = TrendingModel;

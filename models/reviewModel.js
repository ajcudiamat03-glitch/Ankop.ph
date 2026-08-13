// models/reviewModel.js
const db = require('../config/db');

const ReviewModel = {
  async addReview({ orderItemId, userId, productId, rating, body, mediaUrls = [] }) {
    // Verify verified purchase
    const [itemRows] = await db.query(
      `SELECT oi.id 
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       JOIN product_variants pv ON pv.id = oi.variant_id
       WHERE oi.id = ? AND o.buyer_id = ? AND pv.product_id = ? AND o.status = 'delivered'`,
      [orderItemId, userId, productId]
    );

    if (!itemRows.length) {
      throw new Error('Review requires a delivered order for this product.');
    }

    const [res] = await db.query(
      `INSERT INTO reviews (order_item_id, user_id, product_id, rating, body, media_urls)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [orderItemId, userId, productId, rating, body || '', JSON.stringify(mediaUrls)]
    );

    return res.insertId;
  },

  async getProductReviews(productId) {
    const [rows] = await db.query(
      `SELECT r.id, r.rating, r.body, r.media_urls, r.created_at,
              u.name AS reviewer_name
       FROM reviews r
       JOIN users u ON u.id = r.user_id
       WHERE r.product_id = ?
       ORDER BY r.created_at DESC`,
      [productId]
    );

    return rows.map(r => {
      try { r.media_urls = typeof r.media_urls === 'string' ? JSON.parse(r.media_urls) : r.media_urls; } catch (e) {}
      return r;
    });
  }
};

module.exports = ReviewModel;

// models/wishlistModel.js
const db = require('../config/db');

const WishlistModel = {
  async toggleWishlist(userId, variantId) {
    const [existing] = await db.query(
      'SELECT id FROM wishlists WHERE user_id = ? AND variant_id = ?',
      [userId, variantId]
    );

    if (existing.length > 0) {
      await db.query('DELETE FROM wishlists WHERE id = ?', [existing[0].id]);
      return { saved: false, message: 'Removed from wishlist.' };
    } else {
      await db.query('INSERT INTO wishlists (user_id, variant_id) VALUES (?, ?)', [userId, variantId]);
      return { saved: true, message: 'Added to wishlist!' };
    }
  },

  async getUserWishlist(userId) {
    const [rows] = await db.query(
      `SELECT w.id AS wishlist_id, w.created_at AS saved_at,
              pv.id AS variant_id, pv.sku, pv.size, pv.color, pv.price, pv.stock_qty,
              p.id AS product_id, p.title, p.original_price,
              sp.store_name AS brand_name,
              (SELECT url FROM product_images pi WHERE pi.product_id = p.id ORDER BY sort_order ASC LIMIT 1) AS image_url
       FROM wishlists w
       JOIN product_variants pv ON pv.id = w.variant_id
       JOIN products p ON p.id = pv.product_id
       LEFT JOIN seller_profiles sp ON sp.user_id = p.seller_id
       WHERE w.user_id = ?
       ORDER BY w.created_at DESC`,
      [userId]
    );
    return rows;
  }
};

module.exports = WishlistModel;

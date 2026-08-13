// models/cartModel.js
const db = require('../config/db');

const CartModel = {
  async getOrCreateCartId(userId, sessionId) {
    if (userId) {
      const [rows] = await db.query('SELECT id FROM carts WHERE user_id = ?', [userId]);
      if (rows.length > 0) return rows[0].id;
      const [result] = await db.query('INSERT INTO carts (user_id) VALUES (?)', [userId]);
      return result.insertId;
    } else if (sessionId) {
      const [rows] = await db.query('SELECT id FROM carts WHERE session_id = ?', [sessionId]);
      if (rows.length > 0) return rows[0].id;
      const [result] = await db.query('INSERT INTO carts (session_id) VALUES (?)', [sessionId]);
      return result.insertId;
    }
    throw new Error('Neither userId nor sessionId provided for cart.');
  },

  async getCartItems(userId, sessionId) {
    const cartId = await this.getOrCreateCartId(userId, sessionId);
    const [items] = await db.query(
      `SELECT ci.id AS item_id, ci.variant_id, ci.qty AS quantity,
              pv.product_id, pv.sku, pv.size, pv.color, pv.price, pv.stock_qty, pv.weight_kg,
              p.title, p.original_price, p.seller_id,
              sp.store_name AS brand_name,
              (SELECT url FROM product_images pi WHERE pi.product_id = p.id ORDER BY sort_order ASC LIMIT 1) AS image_url
       FROM cart_items ci
       JOIN product_variants pv ON pv.id = ci.variant_id
       JOIN products p ON p.id = pv.product_id
       LEFT JOIN seller_profiles sp ON sp.user_id = p.seller_id
       WHERE ci.cart_id = ?
       ORDER BY ci.created_at DESC`,
      [cartId]
    );

    // Validate real-time stock and flag out-of-stock items
    const validatedItems = items.map(item => ({
      ...item,
      is_available: item.stock_qty >= item.quantity,
      max_available: item.stock_qty
    }));

    const subtotal = validatedItems
      .filter(item => item.is_available)
      .reduce((sum, item) => sum + (Number(item.price) * item.quantity), 0);

    const cartCount = validatedItems.reduce((sum, item) => sum + item.quantity, 0);

    return { cartId, items: validatedItems, subtotal, cartCount };
  },

  async addItem(userId, sessionId, variantId, qty = 1) {
    const cartId = await this.getOrCreateCartId(userId, sessionId);

    // Verify variant stock
    const [varRows] = await db.query('SELECT id, stock_qty FROM product_variants WHERE id = ?', [variantId]);
    if (!varRows.length) {
      throw new Error('Selected variant was not found.');
    }
    if (varRows[0].stock_qty < qty) {
      throw new Error(`Insufficient stock. Only ${varRows[0].stock_qty} remaining.`);
    }

    const [existing] = await db.query(
      'SELECT id, qty FROM cart_items WHERE cart_id = ? AND variant_id = ?',
      [cartId, variantId]
    );

    if (existing.length > 0) {
      await db.query('UPDATE cart_items SET qty = qty + ? WHERE id = ?', [qty, existing[0].id]);
    } else {
      await db.query(
        'INSERT INTO cart_items (cart_id, variant_id, qty) VALUES (?, ?, ?)',
        [cartId, variantId, qty]
      );
    }

    // Log cart trend event (feeds the real-time "Trending in Carts" aggregator)
    await db.query(
      'INSERT INTO cart_trend_events (variant_id, event_type) VALUES (?, "add")',
      [variantId]
    );

    return this.getCartItems(userId, sessionId);
  },

  async updateQuantity(userId, sessionId, variantId, qty) {
    const cartId = await this.getOrCreateCartId(userId, sessionId);

    if (qty <= 0) {
      await db.query('DELETE FROM cart_items WHERE cart_id = ? AND variant_id = ?', [cartId, variantId]);
      await db.query('INSERT INTO cart_trend_events (variant_id, event_type) VALUES (?, "remove")', [variantId]);
    } else {
      await db.query(
        'UPDATE cart_items SET qty = ? WHERE cart_id = ? AND variant_id = ?',
        [qty, cartId, variantId]
      );
    }

    return this.getCartItems(userId, sessionId);
  },

  async removeItem(userId, sessionId, variantId) {
    const cartId = await this.getOrCreateCartId(userId, sessionId);
    await db.query('DELETE FROM cart_items WHERE cart_id = ? AND variant_id = ?', [cartId, variantId]);
    await db.query('INSERT INTO cart_trend_events (variant_id, event_type) VALUES (?, "remove")', [variantId]);
    return this.getCartItems(userId, sessionId);
  },

  async mergeSessionCartToUser(userId, sessionId) {
    if (!sessionId || !userId) return;

    const [guestCart] = await db.query('SELECT id FROM carts WHERE session_id = ?', [sessionId]);
    if (!guestCart.length) return;

    const guestCartId = guestCart[0].id;
    const userCartId = await this.getOrCreateCartId(userId, null);

    const [guestItems] = await db.query('SELECT variant_id, qty FROM cart_items WHERE cart_id = ?', [guestCartId]);

    for (const item of guestItems) {
      await db.query(
        `INSERT INTO cart_items (cart_id, variant_id, qty)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE qty = qty + VALUES(qty)`,
        [userCartId, item.variant_id, item.qty]
      );
    }

    await db.query('DELETE FROM carts WHERE id = ?', [guestCartId]);
  }
};

module.exports = CartModel;

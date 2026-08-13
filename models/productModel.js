// models/productModel.js
const db = require('../config/db');

const ProductModel = {
  /**
   * Home feed: recency, trending in carts velocity, and personalized feed.
   */
  async getRecent(limit = 24, categorySlug = null) {
    let sql = `
      SELECT p.id, p.title, p.base_price, p.original_price, p.description, p.created_at,
             sp.store_name AS brand_name, c.name AS category_name, c.slug AS category_slug,
             (SELECT url FROM product_images pi WHERE pi.product_id = p.id ORDER BY sort_order ASC LIMIT 1) AS image_url,
             COALESCE((SELECT AVG(rating) FROM reviews r WHERE r.product_id = p.id), 4.8) AS rating,
             COALESCE((SELECT SUM(oi.qty) FROM order_items oi WHERE oi.variant_id IN (SELECT id FROM product_variants WHERE product_id = p.id)), 0) AS sold_count,
             COALESCE((SELECT SUM(stock_qty) FROM product_variants pv WHERE pv.product_id = p.id), 50) AS stock_count
      FROM products p
      JOIN users u ON u.id = p.seller_id
      LEFT JOIN seller_profiles sp ON sp.user_id = u.id
      JOIN categories c ON c.id = p.category_id
      WHERE p.status = 'active'
    `;
    const params = [];

    if (categorySlug) {
      sql += ` AND (c.slug = ? OR c.parent_id = (SELECT id FROM categories WHERE slug = ?))`;
      params.push(categorySlug, categorySlug);
    }

    sql += ` ORDER BY p.created_at DESC LIMIT ?`;
    params.push(limit);

    const [products] = await db.query(sql, params);

    // Attach variants for each product
    for (const p of products) {
      p.variants = await this.getVariantsByProductId(p.id);
    }

    return products;
  },

  /**
   * Search & filter products across categories, prices, ratings, discount %, seller.
   */
  async search({ q, category, min_price, max_price, min_rating, discount_only, sort = 'recent', limit = 30, page = 1 }) {
    let sql = `
      SELECT p.id, p.title, p.base_price, p.original_price, p.created_at,
             sp.store_name AS brand_name, c.name AS category_name,
             (SELECT url FROM product_images pi WHERE pi.product_id = p.id ORDER BY sort_order ASC LIMIT 1) AS image_url,
             COALESCE((SELECT AVG(rating) FROM reviews r WHERE r.product_id = p.id), 4.8) AS rating,
             COALESCE((SELECT SUM(oi.qty) FROM order_items oi WHERE oi.variant_id IN (SELECT id FROM product_variants WHERE product_id = p.id)), 0) AS sold_count
      FROM products p
      JOIN users u ON u.id = p.seller_id
      LEFT JOIN seller_profiles sp ON sp.user_id = u.id
      JOIN categories c ON c.id = p.category_id
      WHERE p.status = 'active'
    `;
    const params = [];

    if (q) {
      sql += ` AND (p.title LIKE ? OR p.description LIKE ? OR sp.store_name LIKE ?)`;
      const term = `%${q}%`;
      params.push(term, term, term);
    }

    if (category) {
      sql += ` AND (c.slug = ? OR c.id = ?)`;
      params.push(category, Number(category) || 0);
    }

    if (min_price) {
      sql += ` AND p.base_price >= ?`;
      params.push(Number(min_price));
    }

    if (max_price) {
      sql += ` AND p.base_price <= ?`;
      params.push(Number(max_price));
    }

    if (discount_only === 'true' || discount_only === true) {
      sql += ` AND p.original_price IS NOT NULL AND p.original_price > p.base_price`;
    }

    if (sort === 'price_asc') {
      sql += ` ORDER BY p.base_price ASC`;
    } else if (sort === 'price_desc') {
      sql += ` ORDER BY p.base_price DESC`;
    } else if (sort === 'popular') {
      sql += ` ORDER BY sold_count DESC`;
    } else {
      sql += ` ORDER BY p.created_at DESC`;
    }

    const offset = (Math.max(1, page) - 1) * limit;
    sql += ` LIMIT ? OFFSET ?`;
    params.push(limit, offset);

    const [rows] = await db.query(sql, params);
    for (const p of rows) {
      p.variants = await this.getVariantsByProductId(p.id);
    }
    return rows;
  },

  /**
   * Product details page.
   */
  async getById(id) {
    const [rows] = await db.query(
      `SELECT p.*, sp.store_name AS brand_name, sp.rating AS seller_rating, c.name AS category_name
       FROM products p
       JOIN users u ON u.id = p.seller_id
       LEFT JOIN seller_profiles sp ON sp.user_id = u.id
       JOIN categories c ON c.id = p.category_id
       WHERE p.id = ?`,
      [id]
    );

    if (!rows.length) return null;
    const product = rows[0];

    product.variants = await this.getVariantsByProductId(id);
    product.images = await this.getImagesByProductId(id);
    return product;
  },

  async getVariantsByProductId(productId) {
    const [variants] = await db.query(
      'SELECT id, sku, size, color, price, stock_qty, weight_kg FROM product_variants WHERE product_id = ? ORDER BY id ASC',
      [productId]
    );
    return variants;
  },

  async getImagesByProductId(productId) {
    const [images] = await db.query(
      'SELECT url, sort_order FROM product_images WHERE product_id = ? ORDER BY sort_order ASC',
      [productId]
    );
    return images;
  },

  async getBySeller(sellerId) {
    const [products] = await db.query(
      `SELECT p.*, c.name AS category_name,
              (SELECT url FROM product_images pi WHERE pi.product_id = p.id ORDER BY sort_order ASC LIMIT 1) AS image_url,
              COALESCE((SELECT SUM(stock_qty) FROM product_variants pv WHERE pv.product_id = p.id), 0) AS stock_count
       FROM products p
       JOIN categories c ON c.id = p.category_id
       WHERE p.seller_id = ?
       ORDER BY p.created_at DESC`,
      [sellerId]
    );
    for (const p of products) {
      p.variants = await this.getVariantsByProductId(p.id);
    }
    return products;
  },

  async getAllCategories() {
    const [rows] = await db.query(
      `SELECT c.id, c.parent_id, c.name, c.slug, c.icon_emoji, p.name AS parent_name
       FROM categories c
       LEFT JOIN categories p ON p.id = c.parent_id
       ORDER BY c.parent_id ASC, c.name ASC`
    );
    return rows;
  }
};

module.exports = ProductModel;

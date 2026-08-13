// models/flashSaleModel.js
const db = require('../config/db');

const FlashSaleModel = {
  async getActiveFlashSale() {
    const [sales] = await db.query(
      `SELECT * FROM flash_sales 
       WHERE status = 'active' OR (starts_at <= NOW() AND ends_at >= NOW())
       ORDER BY starts_at ASC LIMIT 1`
    );

    if (!sales.length) return null;
    const sale = sales[0];

    const [items] = await db.query(
      `SELECT fsi.id AS flash_item_id, fsi.sale_price, fsi.allocated_qty, fsi.sold_qty, fsi.user_max_limit,
              pv.id AS variant_id, pv.size, pv.color,
              p.id AS product_id, p.title, p.base_price AS original_price,
              (SELECT url FROM product_images pi WHERE pi.product_id = p.id ORDER BY sort_order ASC LIMIT 1) AS image_url
       FROM flash_sale_items fsi
       JOIN product_variants pv ON pv.id = fsi.variant_id
       JOIN products p ON p.id = pv.product_id
       WHERE fsi.flash_sale_id = ?`,
      [sale.id]
    );

    sale.items = items;
    return sale;
  },

  /**
   * Atomic Reservation for high-concurrency drop purchases:
   * UPDATE flash_sale_items SET sold_qty = sold_qty + :qty WHERE id = :id AND (allocated_qty - sold_qty) >= :qty
   */
  async reserveItem(flashItemId, qty = 1) {
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      const [res] = await conn.query(
        `UPDATE flash_sale_items 
         SET sold_qty = sold_qty + ? 
         WHERE id = ? AND (allocated_qty - sold_qty) >= ?`,
        [qty, flashItemId, qty]
      );

      if (res.affectedRows === 0) {
        throw new Error('Flash sale drop item sold out!');
      }

      await conn.commit();
      return { success: true, reserved_qty: qty };
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }
};

module.exports = FlashSaleModel;

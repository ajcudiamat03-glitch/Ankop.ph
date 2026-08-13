// models/posModel.js
// POS (Point of Sale) — in-store cash/card transactions for verified sellers.
// Stock is decremented from the same product_variants table as online orders,
// so the two channels can never oversell the same inventory row.

const db = require('../config/db');
const { generateRef } = require('../utils/generateReference');

const PosModel = {
  /**
   * Create a POS transaction in a single ACID transaction.
   *
   * Design mirrors orderModel.createOrder():
   * - Prices are looked up from product_variants.price (never trusted from client)
   * - Stock is decremented atomically: UPDATE … WHERE stock_qty >= qty
   * - affectedRows === 0 → throw, which rolls back the whole transaction
   *
   * @param {number} sellerId
   * @param {{ items: Array<{variant_id, qty}>, paymentMethod: 'cash'|'card', discount?: number }} param1
   */
  async createTransaction(sellerId, { items, paymentMethod = 'cash', discount = 0 }) {
    if (!items || items.length === 0) throw new Error('Cart is empty.');

    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      const lineItems = [];
      let subtotal = 0;

      // 1. Look up price server-side and do atomic stock decrement for each line
      for (const item of items) {
        const qty = Number(item.qty);
        if (!qty || qty < 1) throw new Error('Invalid quantity.');

        // Get authoritative price from DB — never trust client-sent price
        const [variantRows] = await conn.query(
          `SELECT pv.id, pv.price, pv.stock_qty, pv.sku, pv.size, pv.color,
                  p.title, p.seller_id
           FROM product_variants pv
           JOIN products p ON p.id = pv.product_id
           WHERE pv.id = ? AND p.seller_id = ?`,
          [item.variant_id, sellerId]
        );

        if (!variantRows.length) {
          throw new Error(`Variant ${item.variant_id} not found or does not belong to your store.`);
        }

        const variant = variantRows[0];
        const unitPrice = Number(variant.price);
        const itemSubtotal = Number((unitPrice * qty).toFixed(2));

        // Atomic stock decrement — same pattern as orderModel.createOrder
        const [updateResult] = await conn.query(
          `UPDATE product_variants
           SET stock_qty = stock_qty - ?
           WHERE id = ? AND stock_qty >= ?`,
          [qty, item.variant_id, qty]
        );

        if (updateResult.affectedRows === 0) {
          throw new Error(
            `"${variant.title} (${variant.size || 'Standard'})" has insufficient stock. ` +
            `Available: ${variant.stock_qty}, Requested: ${qty}.`
          );
        }

        lineItems.push({
          variant_id: item.variant_id,
          unit_price: unitPrice,
          qty,
          subtotal: itemSubtotal,
          title: variant.title,
          size: variant.size,
          color: variant.color
        });

        subtotal += itemSubtotal;
      }

      subtotal = Number(subtotal.toFixed(2));
      const discountAmt = Number(Math.min(Number(discount) || 0, subtotal).toFixed(2));
      const total = Number((subtotal - discountAmt).toFixed(2));

      // 2. Generate transaction number: POS-YYYYMMDD-XXXX
      const transactionNumber = generateRef('POS');

      // 3. Insert pos_transactions header
      const [txResult] = await conn.query(
        `INSERT INTO pos_transactions
           (transaction_number, seller_id, subtotal, discount, total, payment_method, status)
         VALUES (?, ?, ?, ?, ?, ?, 'completed')`,
        [transactionNumber, sellerId, subtotal, discountAmt, total, paymentMethod]
      );

      const transactionId = txResult.insertId;

      // 4. Insert line items
      for (const li of lineItems) {
        await conn.query(
          `INSERT INTO pos_transaction_items
             (transaction_id, variant_id, unit_price, qty, subtotal)
           VALUES (?, ?, ?, ?, ?)`,
          [transactionId, li.variant_id, li.unit_price, li.qty, li.subtotal]
        );
      }

      await conn.commit();

      return {
        transactionId,
        transactionNumber,
        subtotal,
        discount: discountAmt,
        total,
        paymentMethod,
        status: 'completed',
        items: lineItems
      };
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  },

  /**
   * List transactions for a seller, optionally filtered by date range.
   * @param {number} sellerId
   * @param {{ from?: string, to?: string }} filters  ISO date strings
   */
  async getTransactionsBySeller(sellerId, { from, to } = {}) {
    let sql = `
      SELECT pt.id, pt.transaction_number, pt.subtotal, pt.discount, pt.total,
             pt.payment_method, pt.status, pt.created_at,
             COUNT(pti.id) AS line_count
      FROM pos_transactions pt
      LEFT JOIN pos_transaction_items pti ON pti.transaction_id = pt.id
      WHERE pt.seller_id = ?`;
    const params = [sellerId];

    if (from) { sql += ' AND pt.created_at >= ?'; params.push(from); }
    if (to)   { sql += ' AND pt.created_at <= ?'; params.push(to + ' 23:59:59'); }

    sql += ' GROUP BY pt.id ORDER BY pt.created_at DESC';

    const [rows] = await db.query(sql, params);
    return rows;
  },

  /**
   * Get full detail of a single transaction, scoped to owning seller.
   */
  async getTransactionById(transactionId, sellerId) {
    const [txRows] = await db.query(
      `SELECT * FROM pos_transactions WHERE id = ? AND seller_id = ?`,
      [transactionId, sellerId]
    );
    if (!txRows.length) return null;

    const tx = txRows[0];

    const [items] = await db.query(
      `SELECT pti.*, pv.sku, pv.size, pv.color, p.title,
              (SELECT url FROM product_images pi WHERE pi.product_id = p.id ORDER BY sort_order ASC LIMIT 1) AS image_url
       FROM pos_transaction_items pti
       JOIN product_variants pv ON pv.id = pti.variant_id
       JOIN products p ON p.id = pv.product_id
       WHERE pti.transaction_id = ?`,
      [transactionId]
    );

    tx.items = items;
    return tx;
  },

  /**
   * Refund specific items from a transaction.
   * Restores stock, updates refunded_qty on line items, sets tx status.
   * @param {number} transactionId
   * @param {number} sellerId
   * @param {Array<{item_id, qty}>} items  Line items to refund + qty to refund
   */
  async refundTransaction(transactionId, sellerId, { items }) {
    if (!items || items.length === 0) throw new Error('No items specified for refund.');

    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      // Verify ownership and that the tx is in a refundable state
      const [txRows] = await conn.query(
        `SELECT * FROM pos_transactions WHERE id = ? AND seller_id = ?`,
        [transactionId, sellerId]
      );
      if (!txRows.length) throw new Error('Transaction not found.');
      const tx = txRows[0];
      if (tx.status === 'voided') throw new Error('Cannot refund a voided transaction.');

      let totalRefunded = 0;

      for (const refund of items) {
        const qtyToRefund = Number(refund.qty);
        if (!qtyToRefund || qtyToRefund < 1) continue;

        // Get current line item state
        const [liRows] = await conn.query(
          `SELECT * FROM pos_transaction_items WHERE id = ? AND transaction_id = ?`,
          [refund.item_id, transactionId]
        );
        if (!liRows.length) throw new Error(`Line item ${refund.item_id} not found in this transaction.`);
        const li = liRows[0];

        const maxRefundable = li.qty - li.refunded_qty;
        if (qtyToRefund > maxRefundable) {
          throw new Error(`Cannot refund ${qtyToRefund} of item — only ${maxRefundable} remaining.`);
        }

        // Restore stock
        await conn.query(
          `UPDATE product_variants SET stock_qty = stock_qty + ? WHERE id = ?`,
          [qtyToRefund, li.variant_id]
        );

        // Mark refunded qty on line item
        await conn.query(
          `UPDATE pos_transaction_items SET refunded_qty = refunded_qty + ? WHERE id = ?`,
          [qtyToRefund, li.id]
        );

        totalRefunded += Number((li.unit_price * qtyToRefund).toFixed(2));
      }

      // Determine whether this is a full or partial refund
      const [allItems] = await conn.query(
        `SELECT SUM(qty) AS total_qty, SUM(refunded_qty) AS total_refunded
         FROM pos_transaction_items WHERE transaction_id = ?`,
        [transactionId]
      );
      const isFullRefund = allItems[0].total_qty === allItems[0].total_refunded;
      const newStatus = isFullRefund ? 'refunded' : 'partially_refunded';

      await conn.query(
        `UPDATE pos_transactions SET status = ? WHERE id = ?`,
        [newStatus, transactionId]
      );

      await conn.commit();
      return { ok: true, status: newStatus, totalRefunded };
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  },

  /**
   * Void a transaction — only allowed same-day. Restores ALL stock.
   */
  async voidTransaction(transactionId, sellerId) {
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      const [txRows] = await conn.query(
        `SELECT * FROM pos_transactions WHERE id = ? AND seller_id = ?`,
        [transactionId, sellerId]
      );
      if (!txRows.length) throw new Error('Transaction not found.');
      const tx = txRows[0];

      if (tx.status === 'voided') throw new Error('Transaction is already voided.');
      if (tx.status === 'refunded') throw new Error('Cannot void a fully refunded transaction. Use refund instead.');

      // Same-day check — compare date portions in local server time
      const txDate = new Date(tx.created_at).toDateString();
      const today  = new Date().toDateString();
      if (txDate !== today) {
        throw new Error('Transactions can only be voided on the same day they were created.');
      }

      // Restore full stock for every line item
      const [items] = await conn.query(
        `SELECT * FROM pos_transaction_items WHERE transaction_id = ?`,
        [transactionId]
      );

      for (const item of items) {
        const refundable = item.qty - item.refunded_qty;
        if (refundable > 0) {
          await conn.query(
            `UPDATE product_variants SET stock_qty = stock_qty + ? WHERE id = ?`,
            [refundable, item.variant_id]
          );
        }
      }

      await conn.query(
        `UPDATE pos_transactions SET status = 'voided' WHERE id = ?`,
        [transactionId]
      );

      await conn.commit();
      return { ok: true, status: 'voided' };
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }
};

module.exports = PosModel;

// models/orderModel.js
const db = require('../config/db');

const PayMongoAdapter = require('../adapters/PayMongoAdapter');
const CODAdapter = require('../adapters/CODAdapter');
const JTExpressAdapter = require('../adapters/JTExpressAdapter');

const paymongo = new PayMongoAdapter();
const cod = new CODAdapter();
const jtexpress = new JTExpressAdapter();

const OrderModel = {
  /**
   * Create order in an ACID transaction with ATOMIC stock decrement:
   * UPDATE product_variants SET stock_qty = stock_qty - :qty WHERE id = :id AND stock_qty >= :qty
   */
  async createOrder({ buyerId, addressInfo, cartData, paymentMethod = 'cod', promoCode = null }) {
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      const { items, subtotal } = cartData;
      if (!items || items.length === 0) {
        throw new Error('Your cart is empty.');
      }

      // Calculate weight for shipping calculation
      const totalWeightKg = items.reduce((sum, item) => sum + ((item.weight_kg || 0.25) * item.quantity), 0);
      const shippingCalc = await jtexpress.calculateFee({
        city: addressInfo.city,
        province: addressInfo.province,
        weightKg: totalWeightKg
      });

      let shippingFee = shippingCalc.fee;
      let discountAmount = 0.00;

      // Validate promo code if applied
      if (promoCode) {
        const [promoRows] = await conn.query(
          `SELECT * FROM promo_codes WHERE code = ? AND starts_at <= NOW() AND ends_at >= NOW()`,
          [promoCode]
        );
        if (promoRows.length > 0) {
          const promo = promoRows[0];
          if (subtotal >= promo.min_spend) {
            if (promo.type === 'fixed') discountAmount = Number(promo.value);
            else if (promo.type === 'percentage') discountAmount = Number(((subtotal * promo.value) / 100).toFixed(2));
            else if (promo.type === 'free_shipping') shippingFee = 0.00;

            await conn.query('UPDATE promo_codes SET used_count = used_count + 1 WHERE id = ?', [promo.id]);
          }
        }
      }

      const total = Number((Math.max(0, subtotal - discountAmount) + shippingFee).toFixed(2));

      // Order number format: PLT-YYYYMMDD-XXXX
      const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const randomHex = Math.random().toString(36).substring(2, 6).toUpperCase();
      const orderNumber = `PLT-${dateStr}-${randomHex}`;

      // 1. ATOMIC Stock Decrement for each item variant
      for (const item of items) {
        const [updateResult] = await conn.query(
          `UPDATE product_variants 
           SET stock_qty = stock_qty - ? 
           WHERE id = ? AND stock_qty >= ?`,
          [item.quantity, item.variant_id, item.quantity]
        );

        if (updateResult.affectedRows === 0) {
          throw new Error(`Item "${item.title} (${item.size || 'Standard'})" just sold out or has insufficient stock!`);
        }
      }

      // 2. Insert order header
      const [orderResult] = await conn.query(
        `INSERT INTO orders (
          order_number, buyer_id, status, subtotal, shipping_fee, discount, total, address_json
        ) VALUES (?, ?, 'placed', ?, ?, ?, ?, ?)`,
        [
          orderNumber,
          buyerId || null,
          subtotal,
          shippingFee,
          discountAmount,
          total,
          JSON.stringify(addressInfo)
        ]
      );

      const orderId = orderResult.insertId;

      // 3. Insert order items snapshot
      for (const item of items) {
        const itemSubtotal = Number((item.price * item.quantity).toFixed(2));
        await conn.query(
          `INSERT INTO order_items (order_id, variant_id, seller_id, unit_price, qty, subtotal)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [orderId, item.variant_id, item.seller_id, item.price, item.quantity, itemSubtotal]
        );
      }

      // 4. Initiate payment charge via payment provider adapter
      const adapter = paymentMethod === 'cod' ? cod : paymongo;
      const charge = await adapter.createCharge({
        orderId,
        orderNumber,
        amount: total,
        buyerEmail: addressInfo.email
      });

      await conn.query(
        `INSERT INTO payments (order_id, method, status, provider_ref, amount)
         VALUES (?, ?, ?, ?, ?)`,
        [orderId, paymentMethod, charge.status === 'completed' ? 'completed' : 'pending', charge.transactionId, total]
      );

      // 5. Generate shipping label via shipping provider adapter
      const shipment = await jtexpress.createShipmentLabel({
        orderNumber,
        recipient: addressInfo
      });

      // 6. Clear cart
      await conn.query('DELETE FROM cart_items WHERE cart_id = ?', [cartData.cartId]);

      // 7. Log trend event checkout
      for (const item of items) {
        await conn.query(
          'INSERT INTO cart_trend_events (variant_id, event_type) VALUES (?, "checkout")',
          [item.variant_id]
        );
      }

      await conn.commit();

      return {
        orderId,
        orderNumber,
        status: 'placed',
        subtotal,
        shippingFee,
        discount: discountAmount,
        total,
        paymentUrl: charge.paymentUrl,
        trackingNumber: shipment.trackingNumber
      };
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  },

  async getOrderById(orderId) {
    const [orders] = await db.query('SELECT * FROM orders WHERE id = ?', [orderId]);
    if (!orders.length) return null;

    const order = orders[0];
    try { order.address = typeof order.address_json === 'string' ? JSON.parse(order.address_json) : order.address_json; } catch (e) {}

    const [items] = await db.query(
      `SELECT oi.*, pv.sku, pv.size, pv.color, p.title, sp.store_name AS brand_name,
              (SELECT url FROM product_images pi WHERE pi.product_id = p.id ORDER BY sort_order ASC LIMIT 1) AS image_url
       FROM order_items oi
       JOIN product_variants pv ON pv.id = oi.variant_id
       JOIN products p ON p.id = pv.product_id
       LEFT JOIN seller_profiles sp ON sp.user_id = oi.seller_id
       WHERE oi.order_id = ?`,
      [orderId]
    );

    const [payments] = await db.query('SELECT * FROM payments WHERE order_id = ?', [orderId]);
    order.items = items;
    order.payment = payments[0] || null;

    return order;
  },

  async getOrdersByBuyer(buyerId) {
    const [orders] = await db.query('SELECT * FROM orders WHERE buyer_id = ? ORDER BY created_at DESC', [buyerId]);
    for (const order of orders) {
      try { order.address = typeof order.address_json === 'string' ? JSON.parse(order.address_json) : order.address_json; } catch (e) {}
    }
    return orders;
  },

  async updateOrderStatus(orderId, status) {
    await db.query('UPDATE orders SET status = ? WHERE id = ?', [status, orderId]);
    return this.getOrderById(orderId);
  }
};

module.exports = OrderModel;

// controllers/orderController.js
const OrderModel = require('../models/orderModel');

const OrderController = {
  async getMyOrders(req, res) {
    try {
      const buyerId = req.session ? req.session.userId : null;
      if (!buyerId) {
        return res.status(401).json({ ok: false, message: 'Please sign in to view orders.' });
      }
      const orders = await OrderModel.getOrdersByBuyer(buyerId);
      return res.json({ ok: true, orders });
    } catch (err) {
      console.error('[orderController.getMyOrders]', err);
      return res.status(500).json({ ok: false, message: 'Could not fetch orders.' });
    }
  },

  async getOrderTracking(req, res) {
    try {
      const orderId = Number(req.params.id);
      const order = await OrderModel.getOrderById(orderId);
      if (!order) {
        return res.status(404).json({ ok: false, message: 'Order not found.' });
      }
      return res.json({ ok: true, order });
    } catch (err) {
      console.error('[orderController.getOrderTracking]', err);
      return res.status(500).json({ ok: false, message: 'Could not load order tracking.' });
    }
  }
};

module.exports = OrderController;

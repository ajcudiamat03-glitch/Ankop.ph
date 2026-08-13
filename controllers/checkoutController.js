// controllers/checkoutController.js
const CartModel = require('../models/cartModel');
const OrderModel = require('../models/orderModel');
const UserModel = require('../models/userModel');

const CheckoutController = {
  async getCheckoutSummary(req, res) {
    try {
      const userId = req.session ? req.session.userId : null;
      const sessionId = req.sessionID;
      const cartData = await CartModel.getCartItems(userId, sessionId);
      const addresses = userId ? await UserModel.getAddresses(userId) : [];

      return res.json({
        ok: true,
        cart: cartData,
        addresses
      });
    } catch (err) {
      console.error('[checkoutController.getCheckoutSummary]', err);
      return res.status(500).json({ ok: false, message: 'Could not load checkout data.' });
    }
  },

  async processCheckout(req, res) {
    try {
      const userId = req.session ? req.session.userId : null;
      const sessionId = req.sessionID;
      const { shipping_name, shipping_phone, shipping_address, shipping_city, shipping_zip, payment_method, promo_code } = req.body;

      const cartData = await CartModel.getCartItems(userId, sessionId);
      if (!cartData.items || cartData.items.length === 0) {
        return res.status(400).json({ ok: false, message: 'Your cart is empty.' });
      }

      // Check stock availability
      const outOfStock = cartData.items.filter(item => !item.is_available);
      if (outOfStock.length > 0) {
        return res.status(400).json({
          ok: false,
          message: `Some items in your cart sold out: ${outOfStock.map(i => i.title).join(', ')}`
        });
      }

      const addressInfo = {
        recipient: shipping_name || 'Buyer',
        phone: shipping_phone || '09170000000',
        line1: shipping_address || 'Sample Street',
        city: shipping_city || 'Metro Manila',
        province: shipping_city || 'Metro Manila',
        postal_code: shipping_zip || '1000'
      };

      const orderResult = await OrderModel.createOrder({
        buyerId: userId,
        addressInfo,
        cartData,
        paymentMethod: payment_method || 'cod',
        promoCode: promo_code || null
      });

      return res.json({
        ok: true,
        message: 'Order placed successfully!',
        order: orderResult
      });
    } catch (err) {
      console.error('[checkoutController.processCheckout]', err);
      return res.status(400).json({ ok: false, message: err.message || 'Checkout failed.' });
    }
  }
};

module.exports = CheckoutController;

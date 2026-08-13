// controllers/cartController.js
const CartModel = require('../models/cartModel');

const CartController = {
  async getCart(req, res) {
    try {
      const userId = req.session ? req.session.userId : null;
      const sessionId = req.sessionID;
      const cart = await CartModel.getCartItems(userId, sessionId);
      return res.json({ ok: true, cart });
    } catch (err) {
      console.error('[cartController.getCart]', err);
      return res.status(500).json({ ok: false, message: 'Could not fetch cart.' });
    }
  },

  async addItem(req, res) {
    try {
      const { variantId, productId, quantity = 1 } = req.body;
      const userId = req.session ? req.session.userId : null;
      const sessionId = req.sessionID;

      // Handle product ID fallback by picking its first variant
      let targetVariantId = variantId;
      if (!targetVariantId && productId) {
        const ProductModel = require('../models/productModel');
        const variants = await ProductModel.getVariantsByProductId(productId);
        if (variants.length > 0) targetVariantId = variants[0].id;
      }

      if (!targetVariantId) {
        return res.status(400).json({ ok: false, message: 'Please specify item variant.' });
      }

      const updatedCart = await CartModel.addItem(userId, sessionId, targetVariantId, Number(quantity));
      return res.json({ ok: true, message: 'Added to cart!', cart: updatedCart });
    } catch (err) {
      console.error('[cartController.addItem]', err);
      return res.status(400).json({ ok: false, message: err.message || 'Could not add item to cart.' });
    }
  },

  async updateItem(req, res) {
    try {
      const { variantId, quantity } = req.body;
      const userId = req.session ? req.session.userId : null;
      const sessionId = req.sessionID;

      const updatedCart = await CartModel.updateQuantity(userId, sessionId, variantId, Number(quantity));
      return res.json({ ok: true, cart: updatedCart });
    } catch (err) {
      console.error('[cartController.updateItem]', err);
      return res.status(500).json({ ok: false, message: 'Could not update cart.' });
    }
  },

  async removeItem(req, res) {
    try {
      const { variantId } = req.body;
      const userId = req.session ? req.session.userId : null;
      const sessionId = req.sessionID;

      const updatedCart = await CartModel.removeItem(userId, sessionId, variantId);
      return res.json({ ok: true, message: 'Item removed.', cart: updatedCart });
    } catch (err) {
      console.error('[cartController.removeItem]', err);
      return res.status(500).json({ ok: false, message: 'Could not remove item.' });
    }
  }
};

module.exports = CartController;

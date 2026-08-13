// controllers/wishlistController.js
const WishlistModel = require('../models/wishlistModel');

const WishlistController = {
  async toggle(req, res) {
    try {
      const userId = req.session ? req.session.userId : null;
      const { variantId, productId } = req.body;

      if (!userId) {
        return res.status(401).json({ ok: false, message: 'Please sign in to save items.' });
      }

      let targetVariantId = variantId;
      if (!targetVariantId && productId) {
        const ProductModel = require('../models/productModel');
        const variants = await ProductModel.getVariantsByProductId(productId);
        if (variants.length > 0) targetVariantId = variants[0].id;
      }

      const result = await WishlistModel.toggleWishlist(userId, targetVariantId);
      return res.json({ ok: true, ...result });
    } catch (err) {
      console.error('[wishlistController.toggle]', err);
      return res.status(500).json({ ok: false, message: 'Wishlist update failed.' });
    }
  },

  async getWishlist(req, res) {
    try {
      const userId = req.session ? req.session.userId : null;
      if (!userId) {
        return res.status(401).json({ ok: false, message: 'Please sign in.' });
      }
      const items = await WishlistModel.getUserWishlist(userId);
      return res.json({ ok: true, items });
    } catch (err) {
      console.error('[wishlistController.getWishlist]', err);
      return res.status(500).json({ ok: false, message: 'Could not fetch wishlist.' });
    }
  }
};

module.exports = WishlistController;

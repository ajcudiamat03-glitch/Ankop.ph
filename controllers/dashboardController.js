// controllers/dashboardController.js
const UserModel = require('../models/userModel');
const ProductModel = require('../models/productModel');

const DashboardController = {
  /**
   * Returns everything the dashboard view needs in one call:
   * the logged-in user (or null for a guest), category list, a
   * role-appropriate feed, and current cart/wishlist counts.
   *
   * This endpoint is intentionally PUBLIC (no requireAuth) — guests can
   * browse the whole feed. The only things that require an account are
   * the actions gated in cartRoutes.js / wishlistRoutes.js.
   */
  async getData(req, res) {
    try {
      const isLoggedIn = Boolean(req.session.userId);
      const user = isLoggedIn ? await UserModel.findById(req.session.userId) : null;

      const categories = await ProductModel.getAllCategories();

      let listings = [];
      if (user && user.user_type === 'seller') {
        listings = await ProductModel.getBySeller(user.id);
      } else {
        // Guests and buyers both see the same public discovery feed —
        // products from every seller/brand on the platform.
        listings = await ProductModel.getRecent(24);
      }

      const cart = req.session.cart || {};
      const cartCount = Object.values(cart).reduce((a, b) => a + b, 0);
      const wishlistCount = (req.session.wishlist || []).length;

      return res.json({
        ok: true,
        user,           // null when browsing as a guest
        isLoggedIn,
        categories,
        listings,
        cartCount,
        wishlistCount
      });
    } catch (err) {
      console.error('[dashboardController.getData]', err);
      return res.status(500).json({ ok: false, message: 'Could not load the feed right now.' });
    }
  }
};

module.exports = DashboardController;

// controllers/reviewController.js
const ReviewModel = require('../models/reviewModel');

const ReviewController = {
  async addReview(req, res) {
    try {
      const userId = req.session ? req.session.userId : null;
      if (!userId) {
        return res.status(401).json({ ok: false, message: 'Sign in to review items.' });
      }

      const { orderItemId, productId, rating, body, mediaUrls } = req.body;
      const reviewId = await ReviewModel.addReview({
        orderItemId: Number(orderItemId),
        userId,
        productId: Number(productId),
        rating: Number(rating),
        body,
        mediaUrls
      });

      return res.status(201).json({ ok: true, message: 'Review submitted!', reviewId });
    } catch (err) {
      console.error('[reviewController.addReview]', err);
      return res.status(400).json({ ok: false, message: err.message || 'Could not post review.' });
    }
  },

  async getProductReviews(req, res) {
    try {
      const productId = Number(req.params.productId);
      const reviews = await ReviewModel.getProductReviews(productId);
      return res.json({ ok: true, reviews });
    } catch (err) {
      console.error('[reviewController.getProductReviews]', err);
      return res.status(500).json({ ok: false, message: 'Could not load reviews.' });
    }
  }
};

module.exports = ReviewController;

// controllers/trendingController.js
const TrendingModel = require('../models/trendingModel');

const TrendingController = {
  async getTrending(req, res) {
    try {
      const items = await TrendingModel.getTrendingInCarts(6);
      return res.json({ ok: true, data: items });
    } catch (err) {
      console.error('[trendingController.getTrending]', err);
      return res.status(500).json({ ok: false, message: 'Could not load trending items.' });
    }
  }
};

module.exports = TrendingController;

// controllers/searchController.js
const ProductModel = require('../models/productModel');

const SearchController = {
  async search(req, res) {
    try {
      const { q, category, min_price, max_price, min_rating, discount_only, sort, limit, page } = req.query;
      const items = await ProductModel.search({ q, category, min_price, max_price, min_rating, discount_only, sort, limit, page });
      return res.json({
        ok: true,
        query: q || '',
        total: items.length,
        items
      });
    } catch (err) {
      console.error('[searchController.search]', err);
      return res.status(500).json({ ok: false, message: 'Search failed.' });
    }
  }
};

module.exports = SearchController;

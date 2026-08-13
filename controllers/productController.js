// controllers/productController.js
const ProductModel = require('../models/productModel');

const ProductController = {
  async getFeed(req, res) {
    try {
      const category = req.query.category || null;
      const products = await ProductModel.getRecent(30, category);
      return res.json({ ok: true, data: products });
    } catch (err) {
      console.error('[productController.getFeed]', err);
      return res.status(500).json({ ok: false, message: 'Could not load products.' });
    }
  },

  async getDetails(req, res) {
    try {
      const productId = Number(req.params.id);
      const product = await ProductModel.getById(productId);
      if (!product) {
        return res.status(404).json({ ok: false, message: 'Product not found.' });
      }
      return res.json({ ok: true, data: product });
    } catch (err) {
      console.error('[productController.getDetails]', err);
      return res.status(500).json({ ok: false, message: 'Could not load product details.' });
    }
  },

  async getCategories(req, res) {
    try {
      const categories = await ProductModel.getAllCategories();
      return res.json({ ok: true, data: categories });
    } catch (err) {
      console.error('[productController.getCategories]', err);
      return res.status(500).json({ ok: false, message: 'Could not load categories.' });
    }
  }
};

module.exports = ProductController;

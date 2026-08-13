// controllers/flashSaleController.js
const FlashSaleModel = require('../models/flashSaleModel');

const FlashSaleController = {
  async getActiveSale(req, res) {
    try {
      const sale = await FlashSaleModel.getActiveSale();
      return res.json({ ok: true, sale });
    } catch (err) {
      console.error('[flashSaleController.getActiveSale]', err);
      return res.status(500).json({ ok: false, message: 'Could not fetch flash sale.' });
    }
  },

  async reserveItem(req, res) {
    try {
      const { flashItemId, qty = 1 } = req.body;
      const result = await FlashSaleModel.reserveItem(Number(flashItemId), Number(qty));
      return res.json({ ok: true, ...result });
    } catch (err) {
      console.error('[flashSaleController.reserveItem]', err);
      return res.status(400).json({ ok: false, message: err.message || 'Reservation failed.' });
    }
  }
};

module.exports = FlashSaleController;

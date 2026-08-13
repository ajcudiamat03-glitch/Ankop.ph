// controllers/promoController.js
const PromoModel = require('../models/promoModel');

const PromoController = {
  async validate(req, res) {
    try {
      const { code, subtotal } = req.body;
      if (!code) {
        return res.status(400).json({ ok: false, message: 'Promo code required.' });
      }

      const result = await PromoModel.validateCode(code, Number(subtotal) || 0);
      return res.json({ ok: true, ...result });
    } catch (err) {
      console.error('[promoController.validate]', err);
      return res.status(500).json({ ok: false, message: 'Could not validate promo code.' });
    }
  }
};

module.exports = PromoController;
